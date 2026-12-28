import { Client } from 'pg';

/**
 * Moves the review of a learner item to yesterday, as a day passing would. The
 * app sets review times from when a Conversation happened, so no request can
 * make an item overdue.
 */
export async function makeOverdue(english: string): Promise<void> {
  const connectionString = process.env.E2E_DATABASE_URL;
  if (connectionString === undefined) {
    throw new Error(
      'E2E_DATABASE_URL is not set; playwright.config.ts sets it.',
    );
  }
  const client = new Client({ connectionString });
  await client.connect();
  try {
    const { rowCount } = await client.query(
      `UPDATE "LearnerItem" SET "dueAt" = now() - interval '1 day' WHERE english = $1`,
      [english],
    );
    if (rowCount !== 1) {
      throw new Error(
        `Expected one item "${english}", found ${String(rowCount)}`,
      );
    }
  } finally {
    await client.end();
  }
}
