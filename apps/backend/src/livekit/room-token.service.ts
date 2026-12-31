import { randomUUID } from 'node:crypto';
import {
  type CharacterId,
  DEFAULT_CHARACTER,
  LEARNER_BRIEF_VERSION,
  type LearnerBrief,
  lessonContentSchema,
  type LessonMode,
  type LiveKitEnv,
  type RoomTokenResponse,
  type User,
  USER_LESSON_ID,
  type UserLesson,
} from '@open-lang/shared';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AccessToken,
  RoomAgentDispatch,
  RoomConfiguration,
} from 'livekit-server-sdk';
import { ConversationsService } from '../conversations/conversations.service.js';
import { LearnerService } from '../learner/learner.service.js';
import { LessonProgressService } from '../learner/lesson-progress.service.js';
import { UserLessonsService } from '../learner/user-lessons.service.js';
import { messageOf } from '../message-of.js';

const ROOM_TOKEN_TTL = '10m';

/** What the User chose of the Conversation, each of a fixed set of values. */
interface ConversationChoice {
  readonly mode?: LessonMode;
  readonly lessonId?: string;
  readonly character?: CharacterId;
  /** Only the sentences of the lesson the User has not said alone yet. */
  readonly onlyMissing?: boolean;
}

@Injectable()
export class RoomTokenService {
  private readonly logger = new Logger(RoomTokenService.name);

  constructor(
    private readonly config: ConfigService<LiveKitEnv, true>,
    private readonly conversations: ConversationsService,
    private readonly learner: LearnerService,
    private readonly lessons: UserLessonsService,
    private readonly lessonProgress: LessonProgressService,
  ) {}

  /**
   * Issues a Room Token for a new Conversation of the User: a new room, the
   * User id as the participant identity, and a dispatch of the Agent whose
   * metadata is the User's learner brief, when there is something to tell. The
   * client chooses only the `mode`, the lesson and the character, so it can't join another
   * room, pose as someone else, dispatch another agent or write the metadata.
   * The Conversation is recorded before the token is returned. A User's
   * earlier Conversations that were not processed yet are taken in the
   * background, so a missed end marker is made up for at the next one.
   */
  async issueRoomToken(
    user: User,
    {
      mode = 'lesson',
      lessonId,
      character = user.character,
      onlyMissing = false,
    }: ConversationChoice = {},
  ): Promise<RoomTokenResponse> {
    // A written lesson is read first: `404` leaves no Conversation behind.
    const lesson =
      lessonId !== undefined && USER_LESSON_ID.test(lessonId)
        ? await this.lessons.find(user.id, lessonId)
        : undefined;
    const roomName = `conversation-${randomUUID()}`;
    await this.conversations.create(user, roomName, mode, lessonId);
    const metadata = await this.briefMetadataOf(
      user,
      mode,
      // The Agent takes the default one when it is told of none.
      character === DEFAULT_CHARACTER ? {} : { character },
      lessonId,
      lesson,
      onlyMissing,
    );
    // Not awaited: the User does not wait for the model; it never rejects.
    void this.learner.processPending(user.id);

    const roomToken = new AccessToken(
      this.config.getOrThrow('LIVEKIT_API_KEY', { infer: true }),
      this.config.getOrThrow('LIVEKIT_API_SECRET', { infer: true }),
      { identity: user.id, ttl: ROOM_TOKEN_TTL },
    );
    roomToken.addGrant({
      room: roomName,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
    });
    roomToken.roomConfig = new RoomConfiguration({
      agents: [
        new RoomAgentDispatch({
          agentName: this.config.getOrThrow('AGENT_NAME', { infer: true }),
          metadata,
        }),
      ],
    });

    this.logger.log({
      message: 'Issued Room Token',
      userId: user.id,
      roomName,
    });
    return {
      server_url: this.config.getOrThrow('LIVEKIT_URL', { infer: true }),
      participant_token: await roomToken.toJwt(),
    };
  }

  /**
   * The User's brief as the dispatch metadata, or undefined when it says
   * nothing (no items, no focus and no character). When it could not be built,
   * the Conversation goes ahead with the character alone, or without a brief. Only the User id and the error's message (a database error,
   * which carries nothing the User learned) are logged, never the items.
   */
  private async briefMetadataOf(
    user: User,
    mode: LessonMode,
    chosen: Pick<LearnerBrief, 'character'>,
    lessonId: string | undefined,
    lesson: UserLesson | undefined,
    onlyMissing: boolean,
  ): Promise<string | undefined> {
    const hasCharacter = chosen.character !== undefined;
    try {
      const focus = mode === 'lesson' ? undefined : mode;
      const brief = await this.learner.briefFor(user.id, new Date(), focus);
      const left =
        onlyMissing && lessonId !== undefined
          ? await this.lessonProgress.leftOf(user.id, lessonId)
          : [];
      const says =
        brief.items.length > 0 ||
        // A review of nothing is an ordinary lesson; the others are not.
        brief.focus === 'assessment' ||
        brief.focus === 'retell' ||
        hasCharacter ||
        lessonId !== undefined;
      return says
        ? JSON.stringify({
            ...brief,
            ...chosen,
            ...(lessonId && { lessonId }),
            // With none left, the User has the whole lesson again.
            ...(left.length > 0 && { onlySentences: left }),
            // The schema drops the id, which `lessonId` already carries.
            ...(lesson && { lesson: lessonContentSchema.parse(lesson) }),
          })
        : undefined;
    } catch (error) {
      this.logger.warn({
        message: 'Could not build the learner brief; dispatching without it',
        userId: user.id,
        error: messageOf(error),
      });
      return hasCharacter
        ? JSON.stringify({
            version: LEARNER_BRIEF_VERSION,
            items: [],
            ...chosen,
          } satisfies LearnerBrief)
        : undefined;
    }
  }
}
