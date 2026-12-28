import type { LearnerItemList, User } from '@open-lang/shared';
import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { LearnerService } from './learner.service.js';

/** The signed-in User's own learner items. */
@Controller('learner')
export class LearnerController {
  constructor(private readonly learner: LearnerService) {}

  /** The User's items, the ones due soonest first. */
  @Get('items')
  async items(@CurrentUser() user: User): Promise<LearnerItemList> {
    return { items: await this.learner.itemsFor(user.id) };
  }
}
