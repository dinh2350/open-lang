import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { withTestDatabase } from './database/test-database.js';

const namesOf = async (
  client: pg.Client,
  statement: string,
): Promise<string[]> => {
  const { rows } = await client.query<{ name: string }>(statement);
  return rows.map(({ name }) => name);
};

/** The rules of docs/database.md that Postgres can tell by itself. */
describe('the database', () => {
  it.each([
    [
      'has a primary key in every table',
      `SELECT one.relname AS name FROM pg_class AS one
       WHERE one.relkind = 'r' AND one.relnamespace = 'public'::regnamespace
         AND NOT EXISTS (SELECT 1 FROM pg_constraint AS key
           WHERE key.conrelid = one.oid AND key.contype = 'p')`,
    ],
    [
      // Without it, deleting what is pointed at reads the whole table.
      'has an index that begins with each foreign key',
      `SELECT link.conname AS name FROM pg_constraint AS link
       WHERE link.contype = 'f' AND NOT EXISTS (
         SELECT 1 FROM pg_index AS index
         WHERE index.indrelid = link.conrelid
           AND (index.indkey::int2[])[0:cardinality(link.conkey) - 1] @> link.conkey)`,
    ],
    [
      // The driver reads a timestamptz of a session outside UTC wrong.
      'keeps every time in one type',
      `SELECT table_name || '.' || column_name AS name
       FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name <> '_prisma_migrations'
         AND (data_type IN ('date', 'timestamp with time zone')
           OR (data_type = 'timestamp without time zone' AND datetime_precision <> 3))`,
    ],
    [
      'has an id of the type uuid, unless a browser or an owner names it',
      `SELECT table_name || '.' || column_name AS name
       FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name <> '_prisma_migrations'
         AND (column_name = 'id' OR column_name LIKE '%Id')
         AND data_type <> 'uuid'
         AND (table_name, column_name) NOT IN (
           ('Turn', 'itemId'), ('Conversation', 'lessonId'), ('LessonMilestone', 'lessonId'))`,
    ],
  ])('%s', async (_rule, breaking) => {
    expect(
      await withTestDatabase((client) => namesOf(client, breaking)),
    ).toEqual([]);
  });

  it.each([
    [
      'Conversation_measures_check',
      `UPDATE "Conversation" SET "userTurns" = -1`,
    ],
    [
      'Conversation_one_lesson_check',
      `UPDATE "Conversation" SET "testTopicId" = gen_random_uuid(), "catalogLessonId" = gen_random_uuid()`,
    ],
  ])('refuses what breaks %s', async (constraint, change) => {
    await withTestDatabase(async (client) => {
      await client.query(
        `INSERT INTO "User" ("id", "email", "passwordHash", "updatedAt")
         VALUES (gen_random_uuid(), 'ada@example.test', 'x', now())`,
      );
      await client.query(
        `INSERT INTO "Conversation" ("id", "userId", "roomName")
         SELECT gen_random_uuid(), "id", 'room' FROM "User"`,
      );
      await expect(client.query(change)).rejects.toMatchObject({ constraint });
    });
  });
});
