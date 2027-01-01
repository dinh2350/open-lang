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

/** Takes away every path and its lessons. */
export async function emptyCatalog(): Promise<void> {
  await run('TRUNCATE "LearningPath" CASCADE');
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
