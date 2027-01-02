import type { TalkTime, User } from '@open-lang/shared';
import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { TalkTimeService } from './talk-time.service.js';

/** How long the signed-in User may still talk with the tutor today. */
@Controller('talk-time')
export class TalkTimeController {
  constructor(private readonly talkTime: TalkTimeService) {}

  @Get()
  left(@CurrentUser() user: User): Promise<TalkTime> {
    return this.talkTime.leftOf(user);
  }
}
