import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { withEmptyDatabase } from './database/test-database.js';

const MIGRATION = '20270102120000_words_sentences_lessons';
const directory = path.resolve(import.meta.dirname, '../prisma/migrations');

const id = (last: number) =>
  `0190a5b0-0000-7000-8000-${String(last).padStart(12, '0')}`;
const [USER, PATH, STAGE, TOPIC, FIRST, SECOND, OWN] = [
  1, 2, 3, 4, 5, 6, 7,
].map(id);

async function apply(client: pg.Client, migrations: readonly string[]) {
  for (const name of migrations) {
    await client.query(
      await readFile(path.join(directory, name, 'migration.sql'), 'utf8'),
    );
  }
}

const sentence = (english: string) => ({ english, meaning: `${english} (vi)` });

/** What a backend before the migration stored. */
async function addOldRows(client: pg.Client) {
  await client.query(
    `INSERT INTO "User" ("id", "email", "passwordHash", "learningPath", "updatedAt")
     VALUES ('${USER}', 'ada@example.test', 'x', 'gone', now());
     INSERT INTO "LearningPath" ("id", "slug", "title", "audience", "kind", "position")
     VALUES ('${PATH}', 'work', 'Công việc', 'Ai', 'main', 0);
     INSERT INTO "PathStage" ("id", "pathId", "title", "intro", "support", "position")
     VALUES ('${STAGE}', '${PATH}', 'Chặng', 'Vào', 1, 0);
     INSERT INTO "PathTopic" ("id", "stageId", "title", "position")
     VALUES ('${TOPIC}', '${STAGE}', 'Chủ đề', 0);
     INSERT INTO "UserLesson" ("id", "userId", "content") VALUES ('${OWN}', '${USER}', '{}');`,
  );
  for (const [lessonId, sentences] of [
    [FIRST, ['Hello.', 'Goodbye.', 'Thanks.']],
    [SECOND, ['Thanks.', 'Please.', 'Hello.']],
  ] as const) {
    await client.query(
      `INSERT INTO "CatalogLesson" ("id", "topicId", "kind", "title", "goal", "sentences", "position", "updatedAt")
       VALUES ($1, $2, 'lesson', 'Bài', 'Nói', $3, 0, now())`,
      [lessonId, TOPIC, JSON.stringify(sentences.map(sentence))],
    );
  }
  for (const [roomName, lessonId] of [
    ['lesson', FIRST],
    ['test', `test-${TOPIC}`],
    ['own', `mine-${OWN}`],
    ['gone', 'office-01'],
    ['free', null],
  ]) {
    await client.query(
      `INSERT INTO "Conversation" ("id", "userId", "roomName", "lessonId")
       VALUES (gen_random_uuid(), $1, $2, $3)`,
      [USER, roomName, lessonId],
    );
  }
  await client.query(
    `INSERT INTO "LessonMilestone" ("userId", "lessonId", "kind", "reachedAt") VALUES
     ('${USER}', '${FIRST}', 'learned', '2027-01-01'),
     ('${USER}', 'test-${TOPIC}', 'mastered', '2027-01-02'),
     ('${USER}', 'office-01', 'learned', '2027-01-03')`,
  );
}

describe('the migration to words, sentences and lessons', () => {
  it('keeps what a User did, and stores each sentence once', async () => {
    await withEmptyDatabase(async (client) => {
      const before = (await readdir(directory, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory() && entry.name < MIGRATION)
        .map(({ name }) => name)
        .sort((one, other) => one.localeCompare(other));
      await apply(client, before);
      await addOldRows(client);

      await apply(client, [MIGRATION]);

      const rows = async (statement: string) =>
        (await client.query({ text: statement, rowMode: 'array' })).rows;
      expect(await rows('SELECT count(*)::int FROM "Sentence"')).toEqual([[4]]);
      expect(
        await rows(
          `SELECT array_agg("english" ORDER BY "position") FROM "LessonSentence"
           JOIN "Sentence" ON "id" = "sentenceId"
           GROUP BY "lessonId" ORDER BY "lessonId"`,
        ),
      ).toEqual([
        [['Hello.', 'Goodbye.', 'Thanks.']],
        [['Thanks.', 'Please.', 'Hello.']],
      ]);
      expect(
        await rows(
          `SELECT "roomName", "catalogLessonId", "testTopicId", "userLessonId"
           FROM "Conversation" ORDER BY "roomName"`,
        ),
      ).toEqual([
        ['free', null, null, null],
        ['gone', null, null, null],
        ['lesson', FIRST, null, null],
        ['own', null, null, OWN],
        ['test', null, TOPIC, null],
      ]);
      expect(
        await rows('SELECT "lessonId", "kind" FROM "LessonAchievement"'),
      ).toEqual([[FIRST, 'learned']]);
      expect(await rows('SELECT "topicId" FROM "TopicTestPass"')).toEqual([
        [TOPIC],
      ]);
      expect(await rows('SELECT "learningPath" FROM "User"')).toEqual([[null]]);
    });
  });
});
