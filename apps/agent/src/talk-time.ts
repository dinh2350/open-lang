import { type JobContext, log, voice } from '@livekit/agents';

/** How long before the end the tutor says goodbye, so it is done by then. */
const GOODBYE_SECONDS = 20;

/** Tells the tutor to end the lesson, as the User's time of the day is over. */
export const GOODBYE_INSTRUCTIONS =
  "The User's talk time for today is over. In Vietnamese, in one or two short sentences, say that today's time is up, praise one thing they did well, and say you will see them tomorrow. Do not ask a question and do not call a tool.";

/**
 * Ends the Conversation once it has lasted `seconds`: the tutor says goodbye
 * shortly before, then the room is deleted, which ends the lesson in the
 * browser too, and the job ends. Does nothing when the Conversation ends first.
 */
export function limitTalkTime(
  ctx: JobContext,
  session: voice.AgentSession,
  seconds: number,
): void {
  const logger = log();
  const sayGoodbye = async () => {
    try {
      await session
        .generateReply({ instructions: GOODBYE_INSTRUCTIONS })
        .waitForPlayout();
    } catch (error) {
      // The end does not wait for it.
      logger.warn({ error }, 'The tutor could not say goodbye');
    }
  };
  const goodbye = setTimeout(
    () => {
      void sayGoodbye();
    },
    Math.max(0, seconds - GOODBYE_SECONDS) * 1000,
  );
  const end = setTimeout(() => {
    logger.info({ seconds }, 'Talk time used up');
    // It never rejects: a failure is logged, and the job ends all the same.
    void ctx.deleteRoom().then(() => {
      ctx.shutdown('talk time used up');
    });
  }, seconds * 1000);
  session.once(voice.AgentSessionEventTypes.Close, () => {
    clearTimeout(goodbye);
    clearTimeout(end);
  });
}
