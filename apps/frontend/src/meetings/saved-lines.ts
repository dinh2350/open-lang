import { MEETING_LIMITS, type MeetingLine } from '@open-lang/shared';

/** What of a line the backend has. */
const stateOf = ({ original, translated }: MeetingLine) =>
  JSON.stringify([original, translated]);

/** Saves the lines of a Meeting: the new ones, and those that grew since. */
export class SavedLines {
  private readonly saved = new Map<string, string>();
  private running = Promise.resolve();

  constructor(
    alreadySaved: readonly MeetingLine[],
    private readonly current: () => readonly MeetingLine[],
    private readonly send: (lines: MeetingLine[]) => Promise<void>,
  ) {
    for (const line of alreadySaved) this.saved.set(line.id, stateOf(line));
  }

  /**
   * Sends what the backend does not have yet. What fails to be sent stays for
   * the next time. Two at once would race, so the second waits for the first.
   */
  save(): Promise<void> {
    this.running = this.running
      .catch(() => undefined)
      .then(() => this.sendUnsaved());
    return this.running;
  }

  private async sendUnsaved(): Promise<void> {
    const unsaved = this.current().filter(
      (line) => this.saved.get(line.id) !== stateOf(line),
    );
    for (
      let from = 0;
      from < unsaved.length;
      from += MEETING_LIMITS.linesAtOnce
    ) {
      const batch = unsaved.slice(from, from + MEETING_LIMITS.linesAtOnce);
      await this.send(batch);
      for (const line of batch) this.saved.set(line.id, stateOf(line));
    }
  }
}
