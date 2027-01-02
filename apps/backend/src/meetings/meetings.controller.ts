import {
  type AskMeetingRequest,
  askMeetingRequestSchema,
  type AskMeetingResponse,
  type CreateMeetingRequest,
  createMeetingRequestSchema,
  type InterpreterAccess,
  type MeetingDetail,
  type MeetingKind,
  meetingKindSchema,
  type MeetingList,
  type MeetingSummary,
  type SaveLinesRequest,
  saveLinesRequestSchema,
  type SaveMinutesRequest,
  saveMinutesRequestSchema,
  type TickTaskRequest,
  tickTaskRequestSchema,
  type UpdateMeetingRequest,
  updateMeetingRequestSchema,
  type User,
} from '@open-lang/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { MeetingsService } from './meetings.service.js';

const idSchema = z.uuid();

/** The signed-in User's Meetings with customers. */
@Controller('meetings')
export class MeetingsController {
  constructor(private readonly meetings: MeetingsService) {}

  /** `next` of a page is the `before` of the one after. */
  @Get()
  list(
    @CurrentUser() user: User,
    @Query('kind', { schema: meetingKindSchema.optional() })
    kind?: MeetingKind,
    @Query('before', { schema: idSchema.optional() }) before?: string,
  ): Promise<MeetingList> {
    return this.meetings.list(user.id, { kind, before });
  }

  @Post()
  create(
    @Body({ schema: createMeetingRequestSchema }) request: CreateMeetingRequest,
    @CurrentUser() user: User,
  ): Promise<MeetingSummary> {
    return this.meetings.create(user.id, request);
  }

  @Get(':id')
  get(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentUser() user: User,
  ): Promise<MeetingDetail> {
    return this.meetings.get(user.id, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.meetings.remove(user.id, id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  update(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateMeetingRequestSchema }) request: UpdateMeetingRequest,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.meetings.update(user.id, id, request);
  }

  /** What the browser opens the interpreter with; asked for again to reconnect. */
  @Post(':id/interpreter')
  open(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentUser() user: User,
  ): Promise<InterpreterAccess> {
    return this.meetings.open(user.id, id);
  }

  @Put(':id/lines')
  @HttpCode(HttpStatus.NO_CONTENT)
  saveLines(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: saveLinesRequestSchema }) { lines }: SaveLinesRequest,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.meetings.saveLines(user.id, id, lines);
  }

  /** Ends the Meeting; poll it for its minutes. */
  @Post(':id/end')
  @HttpCode(HttpStatus.ACCEPTED)
  end(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.meetings.end(user.id, id);
  }

  /** Goes on with a Meeting that ended; its minutes are written anew after. */
  @Post(':id/resume')
  @HttpCode(HttpStatus.NO_CONTENT)
  resume(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.meetings.resume(user.id, id);
  }

  /** Saves the minutes as the User edited them. */
  @Put(':id/minutes')
  @HttpCode(HttpStatus.NO_CONTENT)
  saveMinutes(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: saveMinutesRequestSchema }) minutes: SaveMinutesRequest,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.meetings.saveMinutes(user.id, id, minutes);
  }

  /** Writes the minutes, or writes them again. */
  @Post(':id/minutes')
  @HttpCode(HttpStatus.ACCEPTED)
  startMinutes(
    @Param('id', { schema: idSchema }) id: string,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.meetings.startMinutes(user.id, id);
  }

  @Patch(':id/tasks/:taskId')
  @HttpCode(HttpStatus.NO_CONTENT)
  tickTask(
    @Param('id', { schema: idSchema }) id: string,
    @Param('taskId') taskId: string,
    @Body({ schema: tickTaskRequestSchema }) { done }: TickTaskRequest,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.meetings.tickTask(user.id, id, taskId, done);
  }

  @Post(':id/ask')
  @HttpCode(HttpStatus.OK)
  async ask(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: askMeetingRequestSchema }) { question }: AskMeetingRequest,
    @CurrentUser() user: User,
  ): Promise<AskMeetingResponse> {
    return { answer: await this.meetings.ask(user.id, id, question) };
  }
}
