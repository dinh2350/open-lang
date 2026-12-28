import {
  type ChatReply,
  type ChatRequest,
  chatRequestSchema,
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
import { CHAT_TUTOR, type ChatTutor } from './chat-tutor.js';

/** A written question to the tutor, outside a lesson. Nothing is stored. */
@Controller('chat')
export class ChatController {
  private readonly logger = new Logger(ChatController.name);

  constructor(@Inject(CHAT_TUTOR) private readonly tutor: ChatTutor) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async chat(
    @Body({ schema: chatRequestSchema }) request: ChatRequest,
  ): Promise<ChatReply> {
    try {
      return { reply: await this.tutor.reply(request.messages) };
    } catch (error) {
      this.logger.warn(`Could not answer in the chat: ${messageOf(error)}`);
      throw new BadGatewayException('The tutor could not answer.');
    }
  }
}
