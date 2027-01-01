import {
  type CharacterId,
  characterIdSchema,
  type LessonMode,
  lessonModeSchema,
  lessonIdSchema,
  USER_LESSON_ID,
  roomTokenRequestSchema,
  type RoomTokenRequest,
  type RoomTokenResponse,
  type User,
} from '@open-lang/shared';
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { RoomTokenService } from './room-token.service.js';

/**
 * The id of a lesson of the catalog or of one written for the User: never a
 * text of the client's for the Agent.
 */
const anyLessonIdSchema = z.union([
  lessonIdSchema,
  z.string().regex(USER_LESSON_ID),
]);

/** Only the sentences of the lesson the User has not said alone yet. */
const onlySchema = z.literal('missing');

@Controller('token')
export class RoomTokenController {
  constructor(private readonly roomTokens: RoomTokenService) {}

  /**
   * LiveKit's standard token endpoint, called by the frontend's token source
   * with the Auth Token of a signed-in User. The body must have the standard
   * request shape, but no field of it is read: the backend chooses them all.
   * The `mode`, `lessonId`, `only` and `character` queries are the User's choices,
   * each of a fixed set of values or an id. Without a `character`, it is the one
   * saved. `404` for a lesson the User may not have.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  issueRoomToken(
    @Body({ schema: roomTokenRequestSchema }) request: RoomTokenRequest,
    @CurrentUser() user: User,
    @Query('mode', { schema: lessonModeSchema.optional() }) mode?: LessonMode,
    @Query('lessonId', { schema: anyLessonIdSchema.optional() })
    lessonId?: string,
    @Query('character', { schema: characterIdSchema.optional() })
    character?: CharacterId,
    @Query('only', { schema: onlySchema.optional() }) only?: 'missing',
  ): Promise<RoomTokenResponse> {
    return this.roomTokens.issueRoomToken(user, {
      mode,
      lessonId,
      character,
      onlyMissing: only === 'missing',
    });
  }
}
