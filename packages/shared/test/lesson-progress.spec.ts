import { describe, expect, it } from 'vitest';
import {
  type CatalogLesson,
  countLeft,
  isLessonMastered,
  saidAlone,
  sentencesLeft,
  sentencesToSay,
} from '../src/index.ts';

const ASK = 'Could you say that again?';
const THANKS = 'Thanks for your help.';
const agent = (text: string) => ({ role: 'agent' as const, text });
const user = (text: string) => ({ role: 'user' as const, text });

describe('saidAlone', () => {
  it('counts a sentence said from its meaning', () => {
    expect(
      saidAlone(
        [ASK, THANKS],
        [agent('Bạn muốn nhờ họ nói lại, bạn nói sao?'), user(ASK)],
      ),
    ).toEqual([ASK]);
  });

  it('does not count one repeated after the tutor', () => {
    expect(
      saidAlone([ASK], [agent(`Nói theo mình: ${ASK}`), user(ASK)]),
    ).toEqual([]);
  });

  it('counts it once the tutor has gone on to something else', () => {
    expect(
      saidAlone(
        [ASK],
        [
          agent(`Nói theo mình: ${ASK}`),
          user(ASK),
          agent('Tốt lắm. Giờ nói lại câu nhờ nhắc lại, không nhìn nhé.'),
          user('Could you say that again'),
        ],
      ),
    ).toEqual([ASK]);
  });

  it('goes by the last thing the tutor said, over several turns of the User', () => {
    expect(saidAlone([ASK], [agent(ASK), user('Um'), user(ASK)])).toEqual([]);
  });

  it('counts what the User says before the tutor speaks', () => {
    expect(saidAlone([ASK], [user(ASK)])).toEqual([ASK]);
  });
});

type Taught = Pick<CatalogLesson, 'kind' | 'sentences'>;

const lessonWith = (
  count: number,
  kind: CatalogLesson['kind'] = 'lesson',
): Taught => ({
  kind,
  sentences: Array.from({ length: count }, (_, index) => ({
    english: `Sentence ${String(index)}.`,
    meaning: 'Câu.',
  })),
});
const saidOf = (lesson: Taught, count: number) =>
  lesson.sentences.slice(0, count).map(({ english }) => english);

const rolePlay = lessonWith(4, 'role_play');

describe('isLessonMastered', () => {
  it.each([
    [3, 2],
    [4, 3],
    [5, 4],
    [6, 4],
  ])('of a lesson of %i sentences wants %i said alone', (sentences, enough) => {
    const lesson = lessonWith(sentences);

    expect(sentencesToSay({ kind: 'lesson', sentenceCount: sentences })).toBe(
      enough,
    );
    expect(isLessonMastered(lesson, saidOf(lesson, enough))).toBe(true);
    expect(isLessonMastered(lesson, saidOf(lesson, enough - 1))).toBe(false);
  });

  it('wants six in the test of a topic, which asks for eight', () => {
    expect(sentencesToSay({ kind: 'test', sentenceCount: 16 })).toBe(6);
    expect(sentencesToSay({ kind: 'test', sentenceCount: 6 })).toBe(4);
  });

  it('is never so of a role play, whose sentences only help', () => {
    expect(sentencesToSay({ kind: 'role_play', sentenceCount: 4 })).toBeNull();
    expect(isLessonMastered(rolePlay, saidOf(rolePlay, 4))).toBe(false);
  });

  it('ignores a sentence the lesson does not have', () => {
    expect(isLessonMastered(lessonWith(3), ['Other.', 'Another.'])).toBe(false);
  });
});

describe('sentencesLeft', () => {
  it('are the ones not said alone yet, in the order of the lesson', () => {
    const lesson = lessonWith(4);

    expect(
      sentencesLeft(lesson, ['Sentence 2.', 'Sentence 0.']).map(
        ({ english }) => english,
      ),
    ).toEqual(['Sentence 1.', 'Sentence 3.']);
  });

  it('are none of a role play or a topic test', () => {
    expect(sentencesLeft(rolePlay, [])).toEqual([]);
    expect(sentencesLeft(lessonWith(8, 'test'), [])).toEqual([]);
  });
});

describe('countLeft', () => {
  const begun = {
    lessonId: 'a',
    kind: 'lesson' as const,
    title: 'Báo trễ',
    pathSlug: 'work',
    topicId: 'topic',
    sentenceCount: 4,
    said: ['Sentence 0.'],
  };

  it('is what is not said yet, of a lesson that is not mastered', () => {
    expect(countLeft(begun)).toBe(3);
    expect(countLeft({ ...begun, masteredAt: '2026-12-01T08:00:00Z' })).toBe(0);
    expect(countLeft({ ...begun, kind: 'test' })).toBe(0);
  });
});
