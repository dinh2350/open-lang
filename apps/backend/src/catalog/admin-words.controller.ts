import {
  type Created,
  type SaveWordRequest,
  saveWordRequestSchema,
  type WordDraft,
  wordDraftSchema,
} from '@open-lang/shared';
import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { AdminOnly } from '../auth/decorators/admin-only.decorator.js';
import { ADMIN_WORDS_PATH } from '../routes.js';
import { AdminWordsService } from './admin-words.service.js';

/** The Admin API for the words of the topics. Members get `403`. */
@AdminOnly()
@Controller(ADMIN_WORDS_PATH)
export class AdminWordsController {
  constructor(private readonly words: AdminWordsService) {}

  /** `409` when the topic has the word already. */
  @Post('topics/:id')
  add(
    @Param('id', ParseUUIDPipe) topicId: string,
    @Body({ schema: wordDraftSchema }) word: WordDraft,
  ): Promise<Created> {
    return this.words.add(topicId, word);
  }

  /** `409` when another word has this English, part of speech and meaning. */
  @Put(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  save(
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: saveWordRequestSchema }) request: SaveWordRequest,
  ): Promise<void> {
    return this.words.save(id, request);
  }

  @Delete('topics/:topicId/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param('topicId', ParseUUIDPipe) topicId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.words.remove(topicId, id);
  }
}
