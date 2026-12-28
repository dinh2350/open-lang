import {
  type User,
  USER_LESSON_ID,
  type UserLesson,
  type UserLessonList,
  type WriteLessonRequest,
  writeLessonRequestSchema,
} from '@open-lang/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { UserLessonsService } from './user-lessons.service.js';

const idSchema = z.string().regex(USER_LESSON_ID);

/** The lessons written for the signed-in User. */
@Controller('lessons/mine')
export class UserLessonsController {
  constructor(private readonly lessons: UserLessonsService) {}

  @Get()
  async list(@CurrentUser() user: User): Promise<UserLessonList> {
    return { lessons: await this.lessons.listFor(user.id) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  write(
    @Body({ schema: writeLessonRequestSchema }) request: WriteLessonRequest,
    @CurrentUser() user: User,
  ): Promise<UserLesson> {
    return this.lessons.write(user.id, request.goal);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.lessons.remove(user.id, id);
  }
}
