import { Client } from 'pg';

/** Runs one statement on the end-to-end database, and counts the rows. */
async function run(sql: string, values: string[] = []): Promise<number> {
  const connectionString = process.env.E2E_DATABASE_URL;
  if (connectionString === undefined) {
    throw new Error(
      'E2E_DATABASE_URL is not set; playwright.config.ts sets it.',
    );
  }
  const client = new Client({ connectionString });
  await client.connect();
  try {
    const { rowCount } = await client.query(sql, values);
    return rowCount ?? 0;
  } finally {
    await client.end();
  }
}

/** Changes exactly one row of the end-to-end database. */
async function changeOneRow(sql: string, value: string): Promise<void> {
  const rowCount = await run(sql, [value]);
  if (rowCount !== 1) {
    throw new Error(
      `Expected one row for "${value}", found ${String(rowCount)}`,
    );
  }
}

/** Takes away every path with its lessons and words, and what Users did there. */
export async function emptyCatalog(): Promise<void> {
  await run(
    `DELETE FROM "Conversation"
     WHERE "catalogLessonId" IS NOT NULL OR "testTopicId" IS NOT NULL`,
  );
  // What points at a table goes before it.
  for (const table of [
    'LessonAchievement',
    'TopicTestPass',
    'CatalogLesson',
    'PathTopic',
    'PathStage',
    'LearningPath',
    'Word',
    'Sentence',
  ]) {
    await run(`DELETE FROM "${table}"`);
  }
}

/** Gives a User this many Conversations of one minute, one a day till today. */
export async function addConversations(
  email: string,
  count: number,
): Promise<void> {
  await run(
    `WITH had AS (
       INSERT INTO "Conversation" (id, "userId", "roomName", "createdAt")
       SELECT gen_random_uuid(), "User".id, 'conversation-' || gen_random_uuid(),
         now() - make_interval(days => day)
       FROM "User", generate_series(1, ${String(Math.trunc(count))}) AS day
       WHERE email = $1
       RETURNING id, "createdAt")
     INSERT INTO "Turn" (id, "conversationId", "itemId", role, text, "startedAt", "endedAt")
     SELECT gen_random_uuid(), id, 'item-1', 'user', 'Hello.', "createdAt",
       "createdAt" + interval '1 minute'
     FROM had`,
    [email],
  );
}

/** Gives a User a Conversation of this many seconds that ended just now. */
export async function addTalkTime(
  email: string,
  seconds: number,
): Promise<void> {
  await run(
    `WITH had AS (
       INSERT INTO "Conversation" (id, "userId", "roomName", "endedAt")
       SELECT gen_random_uuid(), id, 'conversation-' || gen_random_uuid(), now()
       FROM "User" WHERE email = $1
       RETURNING id)
     INSERT INTO "Turn" (id, "conversationId", "itemId", role, text, "startedAt", "endedAt")
     SELECT gen_random_uuid(), id, 'item-1', 'agent', 'Chào bạn!',
       now() - make_interval(secs => ${String(Math.trunc(seconds))}), now()
     FROM had`,
    [email],
  );
}

/**
 * Moves the review of a learner item to yesterday, as a day passing would. The
 * app sets review times from when a Conversation happened, so no request can
 * make an item overdue.
 */
export async function makeOverdue(english: string): Promise<void> {
  await changeOneRow(
    `UPDATE "LearnerItem" SET "dueAt" = now() - interval '1 day' WHERE english = $1`,
    english,
  );
}

/** Moves a Conversation `days` back, for what counts days. */
export async function moveDaysBack(
  roomName: string,
  days: number,
): Promise<void> {
  await changeOneRow(
    `UPDATE "Conversation" SET "createdAt" = "createdAt" - make_interval(days => ${String(Math.trunc(days))}) WHERE "roomName" = $1`,
    roomName,
  );
}

export function moveToYesterday(roomName: string): Promise<void> {
  return moveDaysBack(roomName, 1);
}

/**
 * Makes a User an Admin. Only another Admin can do that in the app, and the
 * seed makes one only in a database that has none.
 */
export async function makeAdmin(email: string): Promise<void> {
  await changeOneRow(
    `UPDATE "User" SET role = 'admin' WHERE email = $1`,
    email,
  );
}

/**
 * Records a mistake of the User in the Conversation of `roomName`. The stack
 * has no real model to find one in what the User said.
 */
export async function addMistake(
  roomName: string,
  said: string,
  english: string,
): Promise<void> {
  await changeOneRow(
    `INSERT INTO "Mistake" (id, "userId", "conversationId", "group", said, english, meaning, at)
     SELECT gen_random_uuid(), "userId", id, 'tense', '${said}', '${english}', 'Chuyện đã qua dùng quá khứ.', "createdAt"
     FROM "Conversation" WHERE "roomName" = $1`,
    roomName,
  );
}
