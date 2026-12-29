import { onTestFinished, vi } from 'vitest';

/** One thing the browser was asked to say, and how. */
export interface Spoken {
  readonly text: string;
  readonly rate: number;
  readonly voice: string | undefined;
}

/**
 * A browser that can read text aloud, with these voices, which are `[name,
 * language]`; gives what it was asked to say, oldest first.
 */
export function browserSpeaks(
  voices: readonly (readonly [string, string])[] = [],
): readonly Spoken[] {
  const said: Spoken[] = [];
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      lang = '';
      rate = 1;
      voice: { name: string } | null = null;
      constructor(readonly text: string) {}
    },
  );
  vi.stubGlobal('speechSynthesis', {
    cancel: () => undefined,
    getVoices: () => voices.map(([name, lang]) => ({ name, lang })),
    speak: ({
      text,
      rate,
      voice,
    }: {
      text: string;
      rate: number;
      voice: { name: string } | null;
    }) => said.push({ text, rate, voice: voice?.name }),
  });
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  return said;
}
