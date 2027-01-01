import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { BackendEnv } from '../config/env.schema.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import {
  createInterpreter,
  INTERPRETER,
  type Interpreter,
  type MeetingEnv,
} from './interpreter.js';
import { MeetingsController } from './meetings.controller.js';
import { MeetingsService } from './meetings.service.js';
import {
  createMinutesWriter,
  MINUTES_WRITER,
  type MinutesWriter,
} from './minutes-writer.js';

function meetingEnv(config: ConfigService<BackendEnv, true>): MeetingEnv {
  return {
    MEETING_PROVIDER: config.getOrThrow('MEETING_PROVIDER', { infer: true }),
    MEETING_MODEL: config.get('MEETING_MODEL', { infer: true }),
    MEETING_GOOGLE_API_KEY: config.get('MEETING_GOOGLE_API_KEY', {
      infer: true,
    }),
    GOOGLE_API_KEY: config.get('GOOGLE_API_KEY', { infer: true }),
  };
}

/** Interprets Meetings with foreign customers and writes their minutes. */
@Module({
  imports: [PrismaModule],
  controllers: [MeetingsController],
  providers: [
    {
      provide: INTERPRETER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<BackendEnv, true>): Interpreter =>
        createInterpreter(meetingEnv(config)),
    },
    {
      provide: MINUTES_WRITER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<BackendEnv, true>): MinutesWriter =>
        createMinutesWriter(meetingEnv(config)),
    },
    MeetingsService,
  ],
})
export class MeetingsModule {}
