import {
  type TranslateRequest,
  translateRequestSchema,
  type Translation,
} from '@open-lang/shared';
import {
  BadGatewayException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Logger,
  Post,
} from '@nestjs/common';
import { messageOf } from '../message-of.js';
import { TRANSLATOR, type Translator } from './translator.js';

/** Translates a line of the lesson for the signed-in User. */
@Controller('translate')
export class TranslateController {
  private readonly logger = new Logger(TranslateController.name);

  constructor(@Inject(TRANSLATOR) private readonly translator: Translator) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async translate(
    @Body({ schema: translateRequestSchema }) request: TranslateRequest,
  ): Promise<Translation> {
    try {
      return { meaning: await this.translator.translate(request.text) };
    } catch (error) {
      this.logger.warn(`Could not translate a line: ${messageOf(error)}`);
      throw new BadGatewayException('The line could not be translated.');
    }
  }
}
