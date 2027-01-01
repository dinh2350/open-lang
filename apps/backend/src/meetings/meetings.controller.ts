import {
  type AskMeetingRequest,
  askMeetingRequestSchema,
  type AskMeetingResponse,
  type CreateMeetingRequest,
  createMeetingRequestSchema,
  type InterpreterAccess,
  type MeetingDetail,
  type MeetingList,
  type MeetingSummary,
  type SaveLinesRequest,
  saveLinesRequestSchema,
  type SaveNotesRequest,
  saveNotesRequestSchema,
  type TickTaskRequest,
  tickTaskRequestSchema,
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
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { MeetingsService } from './meetings.service.js';

const idSchema = z.uuid();

/** The signed-in User's Meetings with customers. */
@Controller('meetings')
export class MeetingsController {
  constructor(private readonly meetings: MeetingsService) {}

  @Get()
  list(@CurrentUser() user: User): Promise<MeetingList> {
    return this.meetings.list(user.id);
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
  saveNotes(
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: saveNotesRequestSchema }) { notes }: SaveNotesRequest,
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.meetings.saveNotes(user.id, id, notes);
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

  /** Writes the minutes again after a failure. */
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
