/** Whether the browser can read text aloud. */
export function canSpeak(): boolean {
  return 'speechSynthesis' in globalThis;
}

/**
 * The names of voices that speak clearly. A Mac also has joke voices for
 * English, such as Bells, and nothing in the browser tells them apart.
 */
const CLEAR_VOICES =
  /^(Google|Microsoft|Samantha|Alex|Daniel|Karen|Moira|Tessa|Rishi)\b/;

/** The voices to read English with, each with its own accent. */
export function clearVoices<
  Voice extends { readonly name: string; readonly lang: string },
>(voices: readonly Voice[]): Voice[] {
  return voices.filter(
    ({ name, lang }) => /^en\b/i.test(lang) && CLEAR_VOICES.test(name),
  );
}

/**
 * Reads English aloud with the browser's own voice, not the tutor's, and stops
 * what it was reading. `turn` picks another clear voice each time it is another
 * number, when the browser has several.
 */
export function speak(
  english: string,
  { rate = 1, turn }: { readonly rate?: number; readonly turn?: number } = {},
): void {
  const utterance = new SpeechSynthesisUtterance(english);
  utterance.lang = 'en-US';
  utterance.rate = rate;
  if (turn !== undefined) {
    const voices = clearVoices(speechSynthesis.getVoices());
    if (voices.length > 0) {
      const voice = voices[turn % voices.length];
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
  }
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}
