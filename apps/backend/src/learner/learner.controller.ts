import type {
  Habit,
  LearnerItemList,
  LessonProgressList,
  Progress,
  User,
} from '@open-lang/shared';
import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { LearnerService } from './learner.service.js';
import { LessonProgressService } from './lesson-progress.service.js';

/** The signed-in User's own learner items. */
@Controller('learner')
export class LearnerController {
  constructor(
    private readonly learner: LearnerService,
    private readonly lessonProgress: LessonProgressService,
  ) {}

  /** The User's items, the ones due soonest first. */
  @Get('items')
  async items(@CurrentUser() user: User): Promise<LearnerItemList> {
    return { items: await this.learner.itemsFor(user.id) };
  }

  /** What the User did lately and what they forget most. */
  @Get('progress')
  progress(@CurrentUser() user: User): Promise<Progress> {
    return this.learner.progressFor(user.id);
  }

  /** When the User had a lesson that counts, and for how long. */
  @Get('habit')
  habit(@CurrentUser() user: User): Promise<Habit> {
    return this.learner.habitOf(user.id);
  }

  /** What the User has said alone of each lesson of the catalog. */
  @Get('lessons')
  async lessons(@CurrentUser() user: User): Promise<LessonProgressList> {
    return { lessons: await this.lessonProgress.of(user.id) };
  }
}
