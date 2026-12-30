import { LEARNING_PATHS } from '@open-lang/shared';
import { describe, expect, it } from 'vitest';
import targets from '@/generated/pronunciation-targets.json?raw';
import { suitableSentences } from '@/lessons/dictation';

describe('pronunciation targets', () => {
  // Run scripts/pronunciation-targets again when this fails.
  it('every sentence a dictation can ask has one', () => {
    const made = new Set(Object.keys(JSON.parse(targets) as object));
    const asked = LEARNING_PATHS.flatMap(({ stages }) =>
      stages.flatMap((stage) =>
        suitableSentences(stage).map(({ english }) => english),
      ),
    );

    expect(asked.length).toBeGreaterThan(100);
    expect(asked.filter((english) => !made.has(english))).toEqual([]);
  });
});
