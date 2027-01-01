import type { Scorer, WordScore } from 'pronunciada';
import { sentenceTarget, type WordSounds } from './sentence-target';

/** Pinned to one commit, so the files are the ones that were measured. */
const FILES =
  'https://huggingface.co/spaces/kimitonatsu/pronunciada/resolve/b31e480ad6b7ed938b611e8b9dd6b7e602bfb031/models-2/';
const FILES_BYTES = 30_807_363 + 14_218_520;
/**
 * Below this a word is worth hearing again. Measured on four Vietnamese
 * speakers: 24% of dropped final sounds are found and 2% of correct words are
 * flagged. It misses too much to call a reading right, or to give a score.
 */
const WEAK = 0.5;
/** More than this at once is a list of failures, not a hint. */
const MOST_WORDS = 3;

export interface WordsToHearAgain {
  /** Whether most of the sentence was heard; if not, there are no words. */
  readonly isClear: boolean;
  readonly words: readonly string[];
}

const UNCLEAR: WordsToHearAgain = { isClear: false, words: [] };

/** The weakest words, in the order of the sentence. */
export function chooseWords(
  words: readonly Pick<WordScore, 'text' | 'prob' | 'omitted'>[],
): WordsToHearAgain {
  if (words.filter(({ omitted }) => !omitted).length <= words.length / 2) {
    return UNCLEAR;
  }
  const weak = new Map<string, number>();
  for (const { text, prob } of words) {
    const word = [...weak.keys()].find(
      (known) => known.toLowerCase() === text.toLowerCase(),
    );
    if (prob < WEAK) {
      weak.set(word ?? text, Math.min(prob, weak.get(word ?? text) ?? 1));
    }
  }
  const weakest = new Set(
    [...weak]
      .sort(([, one], [, other]) => one - other)
      .slice(0, MOST_WORDS)
      .map(([text]) => text),
  );
  return {
    isClear: true,
    words: [...weak.keys()].filter((text) => weakest.has(text)),
  };
}

let scorer: Promise<Scorer> | null = null;
/** Who is told about the download: the recording being looked at now. */
let onPercent: ((percent: number) => void) | null = null;

async function createEnglishScorer(): Promise<Scorer> {
  const { createScorer } = await import('pronunciada');
  const loaded = new Map<string, number>();
  return createScorer({
    lang: 'en',
    model: `${FILES}pronunciada.onnx`,
    bundle: `${FILES}pronunciada-en.bin`,
    onProgress: (file) => {
      loaded.set(file.url, file.loaded);
      const bytes = [...loaded.values()].reduce((sum, part) => sum + part, 0);
      onPercent?.(Math.floor((bytes / FILES_BYTES) * 100));
    },
  });
}

/** Drops the loaded scorer, so the next recording loads it again. */
export function forgetScorer(): void {
  scorer = null;
}

/** The scorer, loaded once for the page, and again after it failed. */
function loadScorer(): Promise<Scorer> {
  scorer ??= createEnglishScorer().catch((error: unknown) => {
    forgetScorer();
    throw error;
  });
  return scorer;
}

async function targetOf(english: string): Promise<object> {
  const { default: json } = await import('@/generated/word-sounds.json?raw');
  const target = sentenceTarget(english, JSON.parse(json) as WordSounds);
  if (target === undefined) {
    throw new Error(`No pronunciation target for: ${english}`);
  }
  return target;
}

/**
 * Which words of `english` the Member may want to hear again, worked out in
 * this browser: the recording is sent nowhere. The first call downloads the
 * scorer and tells `onDownload` how much of it is there.
 */
export async function wordsToHearAgain(
  recording: Blob,
  english: string,
  onDownload: (percent: number) => void,
): Promise<WordsToHearAgain> {
  onPercent = onDownload;
  const [samples, target, loaded] = await Promise.all([
    samplesOf(recording),
    targetOf(english),
    loadScorer(),
  ]);
  if (samples === null) return UNCLEAR;
  return chooseWords(loaded.score(samples, target).words);
}

/** One channel at 16 kHz, as the scorer takes it; null for a broken recording. */
async function samplesOf(recording: Blob): Promise<Float32Array | null> {
  const { to16k } = await import('pronunciada');
  const context = new OfflineAudioContext(1, 1, 16_000);
  const bytes = await recording.arrayBuffer();
  try {
    return await to16k(await context.decodeAudioData(bytes));
  } catch (error) {
    console.warn('The recording could not be read:', error);
    return null;
  }
}
