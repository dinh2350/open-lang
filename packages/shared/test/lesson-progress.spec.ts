import { describe, expect, it } from 'vitest';
import {
  type Lesson,
  isLessonMastered,
  LESSONS,
  saidAlone,
  sentencesLeft,
  sentencesToSay,
  TOPIC_TESTS,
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

const lessonWith = (count: number): Lesson => ({
  ...LESSONS[0],
  role: undefined,
  sentences: Array.from({ length: count }, (_, index) => ({
    english: `Sentence ${String(index)}.`,
    meaning: 'Câu.',
  })),
});
const saidOf = (lesson: Lesson, count: number) =>
  lesson.sentences.slice(0, count).map(({ english }) => english);

const rolePlay = LESSONS.find(({ role }) => role !== undefined);

describe('isLessonMastered', () => {
  it.each([
    [3, 2],
    [4, 3],
    [5, 4],
    [6, 4],
  ])('of a lesson of %i sentences wants %i said alone', (sentences, enough) => {
    const lesson = lessonWith(sentences);

    expect(sentencesToSay(lesson)).toBe(enough);
    expect(isLessonMastered(lesson, saidOf(lesson, enough))).toBe(true);
    expect(isLessonMastered(lesson, saidOf(lesson, enough - 1))).toBe(false);
  });

  it('wants six in the test of a topic, which asks for eight', () => {
    expect(sentencesToSay(TOPIC_TESTS[0])).toBe(6);
  });

  it('is never so of a role play, whose sentences only help', () => {
    if (rolePlay === undefined) throw new Error('No role play.');

    expect(sentencesToSay(rolePlay)).toBeNull();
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
    if (rolePlay === undefined) throw new Error('No role play.');

    expect(sentencesLeft(rolePlay, [])).toEqual([]);
    expect(sentencesLeft(TOPIC_TESTS[0], [])).toEqual([]);
  });
});
