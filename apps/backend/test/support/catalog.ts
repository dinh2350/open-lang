import type { ImportFile, LessonDraft } from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { CatalogImporter } from '../../src/catalog/catalog-importer.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';

/** A lesson about the thing, with sentences no other lesson has. */
export const lessonAbout = (thing: string): LessonDraft => ({
  kind: 'lesson',
  title: `Bài ${thing}`,
  goal: `Nói về ${thing}.`,
  sentences: [
    { english: `I need the ${thing} today.`, meaning: `Tôi cần ${thing}.` },
    { english: `Where did they put the ${thing}?`, meaning: 'Ở đâu?' },
    { english: `My manager bought a ${thing}.`, meaning: 'Sếp đã mua.' },
    { english: `Please clean the ${thing} tonight.`, meaning: 'Lau nhé.' },
  ],
  tasks: ['Hỏi', 'Trả lời'],
});

export const rolePlayAbout = (thing: string): LessonDraft => ({
  ...lessonAbout(thing),
  kind: 'role_play',
  title: `Nhập vai ${thing}`,
  role: { character: 'a shop owner', scene: `You sell a ${thing}.` },
});

/** The path `work`: two stages, three topics and four lessons. */
export const workFile = (): ImportFile => ({
  path: {
    slug: 'work',
    title: 'Công việc',
    audience: 'Người đi làm',
    kind: 'main',
  },
  stages: [
    {
      key: 'one',
      title: 'Chặng một',
      intro: 'Bắt đầu.',
      support: 2,
      topics: [
        {
          key: 'desk',
          title: 'Bàn làm việc',
          reference: 'Quyển 1, bài 1',
          words: [
            {
              key: 'printer',
              english: 'printer',
              partOfSpeech: 'noun',
              ipa: 'ˈprɪntər',
              meaning: 'máy in',
              example: lessonAbout('printer').sentences[0],
            },
            {
              key: 'lamp',
              english: 'lamp',
              partOfSpeech: 'noun',
              meaning: 'đèn bàn',
            },
          ],
          lessons: [
            { key: 'desk-a', ...lessonAbout('printer') },
            { key: 'desk-r', ...rolePlayAbout('lamp') },
          ],
        },
        {
          key: 'travel',
          title: 'Đi lại',
          words: [
            {
              key: 'ticket',
              english: 'ticket',
              partOfSpeech: 'noun',
              meaning: 'vé',
              example: { english: 'Keep your ticket.', meaning: 'Giữ vé nhé.' },
            },
          ],
          lessons: [{ key: 'travel-a', ...lessonAbout('ticket') }],
        },
      ],
    },
    {
      key: 'two',
      title: 'Chặng hai',
      intro: 'Đi tiếp.',
      support: 3,
      topics: [
        {
          key: 'money',
          title: 'Tiền bạc',
          words: [],
          lessons: [{ key: 'money-a', ...lessonAbout('wallet') }],
        },
      ],
    },
  ],
});

/** The id of the lesson with this title, and of its topic and stage. */
export async function idsOf(app: INestApplication<App>, title: string) {
  const { id, topicId, topic } = await app
    .get(PrismaService)
    .catalogLesson.findFirstOrThrow({
      where: { title },
      include: { topic: { select: { stageId: true } } },
    });
  return { id, topicId, stageId: topic.stageId, testId: `test-${topicId}` };
}

/** Brings the path `work` in, and publishes all of it unless told not to. */
export async function addWorkPath(
  app: INestApplication<App>,
  status: 'draft' | 'published' = 'published',
): Promise<void> {
  await app.get(CatalogImporter).import(workFile(), false);
  await app.get(PrismaService).catalogLesson.updateMany({ data: { status } });
}
