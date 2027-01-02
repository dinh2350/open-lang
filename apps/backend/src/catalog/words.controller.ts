import type { TopicWords, WordTopics } from '@open-lang/shared';
import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { WordsService } from './words.service.js';

/** Kho từ: the words of each topic. */
@Controller('words')
export class WordsController {
  constructor(private readonly words: WordsService) {}

  @Get('topics')
  topics(): Promise<WordTopics> {
    return this.words.topics();
  }

  @Get('topics/:id')
  ofTopic(@Param('id', ParseUUIDPipe) id: string): Promise<TopicWords> {
    return this.words.ofTopic(id);
  }
}
