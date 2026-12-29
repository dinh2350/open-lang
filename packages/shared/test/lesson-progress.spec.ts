import { describe, expect, it } from 'vitest';
import {
  type Lesson,
  isLessonDone,
  LESSONS,
  saidAlone,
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

describe('isLessonDone', () => {
  it.each([
    [3, 2],
    [4, 3],
    [5, 4],
    [6, 4],
  ])('of a lesson of %i sentences wants %i said alone', (sentences, enough) => {
    const lesson = lessonWith(sentences);

    expect(sentencesToSay(lesson)).toBe(enough);
    expect(isLessonDone(lesson, saidOf(lesson, enough), false)).toBe(true);
    expect(isLessonDone(lesson, saidOf(lesson, enough - 1), true)).toBe(false);
  });

  it('wants six in the test of a topic, which asks for eight', () => {
    expect(sentencesToSay(TOPIC_TESTS[0])).toBe(6);
  });

  it('goes by the time spent on a role play, whose sentences only help', () => {
    const rolePlay = LESSONS.find(({ role }) => role !== undefined);
    if (rolePlay === undefined) throw new Error('No role play.');

    expect(sentencesToSay(rolePlay)).toBeNull();
    expect(isLessonDone(rolePlay, [], true)).toBe(true);
    expect(isLessonDone(rolePlay, saidOf(rolePlay, 3), false)).toBe(false);
  });

  it('ignores a sentence the lesson does not have', () => {
    const lesson = lessonWith(3);

    expect(isLessonDone(lesson, ['Other.', 'Another.'], true)).toBe(false);
  });
});
