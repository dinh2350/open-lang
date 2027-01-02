import { describe, expect, it } from 'vitest';
import { habitSchema, wordDraftSchema } from '../src/index.ts';

const WORD = { english: 'report', partOfSpeech: 'noun', meaning: 'báo cáo' };

describe('wordDraftSchema', () => {
  it('needs the word, what it is and its meaning, and no more', () => {
    expect(wordDraftSchema.parse({ ...WORD, english: ' report ' })).toEqual(
      WORD,
    );
    expect(
      wordDraftSchema.safeParse({ ...WORD, partOfSpeech: 'article' }).success,
    ).toBe(false);
  });

  it('wants both halves of an example', () => {
    const example = { english: 'Read the report.', meaning: '' };
    const { error } = wordDraftSchema.safeParse({ ...WORD, example });
    expect(error?.issues).toMatchObject([
      { path: ['example', 'meaning'], message: 'Không được để trống.' },
    ]);
  });
});

describe('habitSchema', () => {
  it('has whole seconds, as the days and points are counted from them', () => {
    const habit = (durationSeconds: number) => ({
      hasStarted: true,
      lessons: [{ createdAt: '2027-01-02T03:00:00.000Z', durationSeconds }],
    });
    expect(habitSchema.safeParse(habit(180)).success).toBe(true);
    expect(habitSchema.safeParse(habit(180.5)).success).toBe(false);
  });
});
