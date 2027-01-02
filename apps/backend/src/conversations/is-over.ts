/** A Conversation with no end marker is taken as ended this long after it started. */
const UNMARKED_END_MS = 6 * 3_600_000;

/** Whether nothing more is said in the Conversations this matches. */
export const isOverAt = (now: Date) => ({
  OR: [
    { endedAt: { not: null } },
    { createdAt: { lt: new Date(now.getTime() - UNMARKED_END_MS) } },
  ],
});
