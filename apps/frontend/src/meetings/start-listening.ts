/** What the press that opens a room hands it, so it listens at once. */
export const START_LISTENING = { startsListening: true } as const;

/** Whether the page was opened by such a press. */
export function startsListening(state: unknown): boolean {
  return (
    typeof state === 'object' && state !== null && 'startsListening' in state
  );
}
