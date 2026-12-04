import {
  noteEditRequestSchema,
  noteKeySchema,
  noteSchema,
  turnIngestSchema,
  type Note,
  type NoteEditRequest,
  type NoteKey,
  type TurnIngest,
} from '@open-lang/shared';
import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { AgentOnly } from '../auth/decorators/agent-only.decorator.js';
import { ConversationsService } from './conversations.service.js';
import { IngestQueue } from './ingest-queue.js';

/**
 * Where the Agent reports what happens in a Conversation, found by its room.
 * Notes, their deletes and changes, and the end go on the ingest queue and are
 * answered `202`: the worker does them in order, and drops a job for a room
 * with no Conversation. `503` when the queue cannot take a job.
 */
@AgentOnly()
@Controller('agent/conversations')
export class AgentIngestController {
  constructor(
    private readonly conversations: ConversationsService,
    private readonly queue: IngestQueue,
  ) {}

  /** A finished turn. The Agent may send one again; the latest values win. */
  @Post(':roomName/turns')
  @HttpCode(HttpStatus.NO_CONTENT)
  recordTurn(
    @Param('roomName') roomName: string,
    @Body({ schema: turnIngestSchema }) turn: TurnIngest,
  ): Promise<void> {
    return this.conversations.recordTurn(roomName, turn);
  }

  /**
   * A Note the tutor wrote down. The Agent may send one again, and a
   * Conversation keeps only its first `MAX_NOTES_PER_CONVERSATION` Notes:
   * either way, nothing changes.
   *
   * Order is the Agent's job: the queue keeps the order it receives, but a
   * job that got a `503` may still land later, and a retry adds it again. A
   * late `saveNote` after a `deleteNote` or `editNote` of the same Note brings
   * it back. So the Agent must send a room's Note commands one at a time,
   * each awaited through all its retries (see `IngestQueue.add`).
   */
  @Post(':roomName/notes')
  @HttpCode(HttpStatus.ACCEPTED)
  recordNote(
    @Param('roomName') roomName: string,
    @Body({ schema: noteSchema }) note: Note,
  ): Promise<void> {
    return this.queue.add({ type: 'saveNote', roomName, note });
  }

  /**
   * The tutor takes a Note back. The route checks the shape only: the worker
   * finds the Note by its kind and English, and a Note it does not find, or
   * cannot tell from another, stays as it is.
   *
   * Like a new Note, this is a Note command: the Agent must send a room's Note
   * commands one at a time, each awaited through all its retries (see
   * `IngestQueue.add`).
   */
  @Delete(':roomName/notes')
  @HttpCode(HttpStatus.ACCEPTED)
  deleteNote(
    @Param('roomName') roomName: string,
    @Body({ schema: noteKeySchema }) key: NoteKey,
  ): Promise<void> {
    return this.queue.add({ type: 'deleteNote', roomName, key });
  }

  /**
   * The tutor changes a Note, found by its kind and English. A change the
   * worker refuses, such as one that gives the Note the English of another
   * Note of its kind, leaves every Note as it was; the route still answers
   * `202`.
   *
   * Like a new Note, this is a Note command: the Agent must send a room's Note
   * commands one at a time, each awaited through all its retries (see
   * `IngestQueue.add`).
   */
  @Patch(':roomName/notes')
  @HttpCode(HttpStatus.ACCEPTED)
  editNote(
    @Param('roomName') roomName: string,
    @Body({ schema: noteEditRequestSchema }) { key, changes }: NoteEditRequest,
  ): Promise<void> {
    return this.queue.add({ type: 'editNote', roomName, key, changes });
  }

  /**
   * The end marker: the Agent has sent every turn and Note of the
   * Conversation, so its Report may be written. A repeat keeps the first time.
   * Like a Note, the Agent sends it only after the room's earlier Note
   * commands have answered or given up, so it runs after them (see
   * `IngestQueue.add`).
   */
  @Post(':roomName/end')
  @HttpCode(HttpStatus.ACCEPTED)
  recordEnd(@Param('roomName') roomName: string): Promise<void> {
    return this.queue.add({ type: 'end', roomName });
  }
}
