import { randomUUID } from 'node:crypto';
import {
  type CharacterId,
  type CatalogLesson,
  DEFAULT_CHARACTER,
  LEARNER_BRIEF_LIMITS,
  LEARNER_BRIEF_VERSION,
  type LearnerBrief,
  lessonBriefSchema,
  type LessonMode,
  type LiveKitEnv,
  type RoomTokenResponse,
  type User,
  TALK_TIME_USED_UP,
  USER_LESSON_ID,
} from '@open-lang/shared';
import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AccessToken,
  RoomAgentDispatch,
  RoomConfiguration,
} from 'livekit-server-sdk';
import { CatalogService } from '../catalog/catalog.service.js';
import { ConversationsService } from '../conversations/conversations.service.js';
import { TalkTimeService } from '../conversations/talk-time.service.js';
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

/** The lesson of a Conversation, and what is to be remembered and told of it. */
interface ChosenLesson {
  readonly brief: LearnerBrief['lesson'];
  /** None when an Admin tries a draft: that counts for nothing. */
  readonly storedId?: string;
  /** None for a lesson written for the User: nothing is counted of it. */
  readonly inCatalog?: CatalogLesson;
}

@Injectable()
export class RoomTokenService {
  private readonly logger = new Logger(RoomTokenService.name);

  constructor(
    private readonly config: ConfigService<LiveKitEnv, true>,
    private readonly conversations: ConversationsService,
    private readonly talkTime: TalkTimeService,
    private readonly learner: LearnerService,
    private readonly lessons: UserLessonsService,
    private readonly lessonProgress: LessonProgressService,
    private readonly catalog: CatalogService,
  ) {}

  /**
   * Issues a Room Token for a new Conversation of the User: a new room, the
   * User id as the participant identity, and a dispatch of the Agent whose
   * metadata is the User's learner brief, when there is something to tell. The
   * client chooses only the `mode`, the lesson and the character, so it can't join another
   * room, pose as someone else, dispatch another agent or write the metadata.
   * The Conversation is recorded before the token is returned. A User's
   * earlier Conversations that were not processed yet are taken in the
   * background, so a missed end marker is made up for at the next one. `429`
   * once the User's talk time of the day is used up; the Agent ends the
   * Conversation when what is left of it has passed.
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
    // Both come first: a refusal leaves no Conversation behind.
    const { leftSeconds } = await this.talkTime.leftOf(user);
    if (leftSeconds === 0) {
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          errorCode: TALK_TIME_USED_UP,
          message: 'Bạn đã nói hết giờ hôm nay. Mai quay lại nhé.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const lesson =
      lessonId === undefined ? undefined : await this.lessonOf(user, lessonId);
    const roomName = `conversation-${randomUUID()}`;
    await this.conversations.create(user, roomName, mode, lesson?.storedId);
    const metadata = await this.briefMetadataOf(
      user,
      mode,
      {
        // The Agent takes the default one when it is told of none.
        ...(character !== DEFAULT_CHARACTER && { character }),
        ...(leftSeconds !== null && { talkSeconds: leftSeconds }),
      },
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

  /** `404` for one that is not published, unless an Admin tries it. */
  private async lessonOf(user: User, id: string): Promise<ChosenLesson> {
    if (USER_LESSON_ID.test(id)) {
      const written = await this.lessons.find(user.id, id);
      return { brief: lessonBriefSchema.parse(written), storedId: id };
    }
    const { lesson, isDraft } = await this.catalog.lessonFor(user, id);
    // The schema drops what is the app's business, such as the ids.
    const brief = lessonBriefSchema.parse(lesson);
    return isDraft
      ? { brief, inCatalog: lesson }
      : { brief, inCatalog: lesson, storedId: id };
  }

  /**
   * The User's brief as the dispatch metadata, or undefined when it says
   * nothing (no items, no focus, no lesson, no character and no limit). When
   * what the User learned can't be read, the Conversation goes ahead with the
   * lesson, the character and the limit alone. Only the User id and the error's
   * message (a database error, which carries nothing the User learned) are
   * logged, never the items.
   */
  private async briefMetadataOf(
    user: User,
    mode: LessonMode,
    settings: Pick<LearnerBrief, 'character' | 'talkSeconds'>,
    lesson: ChosenLesson | undefined,
    onlyMissing: boolean,
  ): Promise<string | undefined> {
    const chosen = { ...settings, ...(lesson && { lesson: lesson.brief }) };
    const hasChoice = Object.keys(chosen).length > 0;
    try {
      const focus = mode === 'lesson' ? undefined : mode;
      const learnt = await this.learner.briefFor(user.id, new Date(), focus);
      const left =
        onlyMissing && lesson?.inCatalog !== undefined
          ? await this.lessonProgress.leftOf(user.id, lesson.inCatalog)
          : [];
      const says =
        learnt.items.length > 0 ||
        // A review of nothing is an ordinary lesson; the others are not.
        learnt.focus === 'assessment' ||
        learnt.focus === 'retell' ||
        hasChoice;
      return says
        ? fitted({
            ...learnt,
            ...chosen,
            // With none left, the User has the whole lesson again.
            ...(left.length > 0 && { onlySentences: left }),
          })
        : undefined;
    } catch (error) {
      this.logger.warn({
        message: 'Could not build the learner brief; dispatching without it',
        userId: user.id,
        error: messageOf(error),
      });
      return hasChoice
        ? fitted({ version: LEARNER_BRIEF_VERSION, items: [], ...chosen })
        : undefined;
    }
  }
}

/**
 * The brief as JSON. The oldest items make room for the lesson, as the Room
 * Token carries it all in the address the browser connects to.
 */
function fitted(brief: LearnerBrief): string {
  const items = [...brief.items];
  let json = JSON.stringify(brief);
  while (
    items.length > 0 &&
    Buffer.byteLength(json) > LEARNER_BRIEF_LIMITS.bytes
  ) {
    items.pop();
    json = JSON.stringify({ ...brief, items });
  }
  return json;
}
