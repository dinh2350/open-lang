import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CatalogModule } from '../catalog/catalog.module.js';
import type { BackendEnv } from '../config/env.schema.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ConversationMeasures } from './conversation-measures.service.js';
import { createLearnerModel } from './create-learner-model.js';
import { LEARNER_MODEL, type LearnerModel } from './learner-model.js';
import { LearnerController } from './learner.controller.js';
import { LearnerService } from './learner.service.js';
import { LessonProgressService } from './lesson-progress.service.js';
import {
  createLessonWriter,
  LESSON_WRITER,
  type LessonWriter,
} from './lesson-writer.js';
import { ChatController } from './chat.controller.js';
import { CHAT_TUTOR, type ChatTutor, createChatTutor } from './chat-tutor.js';
import { PracticeController } from './practice.controller.js';
import { PracticeService } from './practice.service.js';
import { TranslateController } from './translate.controller.js';
import { createTranslator, TRANSLATOR, type Translator } from './translator.js';
import { UserLessonsController } from './user-lessons.controller.js';
import { UserLessonsService } from './user-lessons.service.js';

/** Keeps the learner profile, judged by the model `LEARNER_PROVIDER` names. */
@Module({
  imports: [CatalogModule, PrismaModule],
  controllers: [
    LearnerController,
    PracticeController,
    UserLessonsController,
    TranslateController,
    ChatController,
  ],
  providers: [
    {
      provide: LEARNER_MODEL,
      inject: [ConfigService],
      useFactory: (config: ConfigService<BackendEnv, true>): LearnerModel =>
        createLearnerModel({
          LEARNER_PROVIDER: config.getOrThrow('LEARNER_PROVIDER', {
            infer: true,
          }),
          LEARNER_MODEL: config.get('LEARNER_MODEL', { infer: true }),
          OPENAI_API_KEY: config.get('OPENAI_API_KEY', { infer: true }),
          GOOGLE_API_KEY: config.get('GOOGLE_API_KEY', { infer: true }),
        }),
    },
    {
      provide: LESSON_WRITER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<BackendEnv, true>): LessonWriter =>
        createLessonWriter({
          LEARNER_PROVIDER: config.getOrThrow('LEARNER_PROVIDER', {
            infer: true,
          }),
          LEARNER_MODEL: config.get('LEARNER_MODEL', { infer: true }),
          OPENAI_API_KEY: config.get('OPENAI_API_KEY', { infer: true }),
          GOOGLE_API_KEY: config.get('GOOGLE_API_KEY', { infer: true }),
        }),
    },
    {
      provide: TRANSLATOR,
      inject: [ConfigService],
      useFactory: (config: ConfigService<BackendEnv, true>): Translator =>
        createTranslator({
          LEARNER_PROVIDER: config.getOrThrow('LEARNER_PROVIDER', {
            infer: true,
          }),
          LEARNER_MODEL: config.get('LEARNER_MODEL', { infer: true }),
          OPENAI_API_KEY: config.get('OPENAI_API_KEY', { infer: true }),
          GOOGLE_API_KEY: config.get('GOOGLE_API_KEY', { infer: true }),
        }),
    },
    {
      provide: CHAT_TUTOR,
      inject: [ConfigService],
      useFactory: (config: ConfigService<BackendEnv, true>): ChatTutor =>
        createChatTutor({
          LEARNER_PROVIDER: config.getOrThrow('LEARNER_PROVIDER', {
            infer: true,
          }),
          LEARNER_MODEL: config.get('LEARNER_MODEL', { infer: true }),
          OPENAI_API_KEY: config.get('OPENAI_API_KEY', { infer: true }),
          GOOGLE_API_KEY: config.get('GOOGLE_API_KEY', { infer: true }),
        }),
    },
    ConversationMeasures,
    LearnerService,
    LessonProgressService,
    PracticeService,
    UserLessonsService,
  ],
  exports: [
    ConversationMeasures,
    LearnerService,
    LessonProgressService,
    UserLessonsService,
  ],
})
export class LearnerModule {}
