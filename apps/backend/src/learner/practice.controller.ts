import {
  type PracticeRequest,
  practiceRequestSchema,
  type PracticeResponse,
  type User,
  type UserLesson,
} from '@open-lang/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { PracticeService } from './practice.service.js';

/** Practice of what the signed-in User keeps getting wrong. */
@Controller('learner/practice')
export class PracticeController {
  constructor(private readonly practice: PracticeService) {}

  /** The kind of mistake worth a practice now, if any. */
  @Get()
  async suggestion(@CurrentUser() user: User): Promise<PracticeResponse> {
    return { suggestion: await this.practice.suggestionFor(user.id) };
  }

  /** The lesson that practises a kind of mistake, written when there is none. */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  lesson(
    @Body({ schema: practiceRequestSchema }) { group }: PracticeRequest,
    @CurrentUser() user: User,
  ): Promise<UserLesson> {
    return this.practice.lessonFor(user.id, group);
  }
}
