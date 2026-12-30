import { Client } from 'pg';

/** Changes exactly one row of the end-to-end database. */
async function changeOneRow(sql: string, value: string): Promise<void> {
  const connectionString = process.env.E2E_DATABASE_URL;
  if (connectionString === undefined) {
    throw new Error(
      'E2E_DATABASE_URL is not set; playwright.config.ts sets it.',
    );
  }
  const client = new Client({ connectionString });
  await client.connect();
  try {
    const { rowCount } = await client.query(sql, [value]);
    if (rowCount !== 1) {
      throw new Error(
        `Expected one row for "${value}", found ${String(rowCount)}`,
      );
    }
  } finally {
    await client.end();
  }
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
