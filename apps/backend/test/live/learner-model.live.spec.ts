// Live tier (`pnpm test:live`): talks to the real OpenAI and Google APIs and
// costs money. Each block is skipped when its key is absent from the
// environment and from apps/backend/.env.
import { describe, expect, it } from 'vitest';
import { createLearnerModel } from '../../src/learner/create-learner-model.js';
import type { LearnerJudgeInput } from '../../src/learner/learner-model.js';
import { hasWords } from '../../src/learner/true-mistakes.js';

/** What a learner says wrong, and the kind of mistake it is. */
const WRONG = [
  ['Yesterday I go to the office and meet my boss.', 'tense'],
  ['She have a meeting every Monday.', 'agreement'],
  ['I need to buy new laptop.', 'article'],
  ['We have two meeting today.', 'plural'],
  ['We discussed about the plan last week.', 'preposition'],
  ['I very like this design.', 'word-order'],
  ['I am interesting in this project.', 'word-form'],
  ['Why you are late today?', 'question'],
] as const;

/** What is said right, some of it informal, short or broken off. */
const RIGHT = [
  'I finished the report this morning.',
  'Yeah, sounds good to me.',
  "I'm gonna send it later.",
  'Um, I think, I think we should wait.',
  'Not yet, maybe tomorrow.',
  'My manager is on leave until Friday.',
  'Could we move the call to three?',
  'Because the client changed the, uh, the scope.',
  'There are a few things I want to check.',
  "I've been working here for two years.",
  'Sorry, could you say that again?',
  'The build failed, so I rolled it back.',
  'Me too.',
  'Nguyen will cover for me next week.',
  'It depends on the budget.',
];

const input: LearnerJudgeInput = {
  transcript: [
    { role: 'agent', text: 'Chào bạn! Hôm nay bạn có việc gì cần xử lý?' },
    { role: 'user', text: "I'd like to reschedule the meeting." },
    { role: 'agent', text: 'Được rồi. Còn dự án của bạn thì sao?' },
    { role: 'user', text: 'I want reschedule the deadline' },
    { role: 'agent', text: 'Gần đúng rồi. Ta tiếp tục nhé.' },
  ],
  notes: [],
  items: [
    {
      id: 'i-1',
      english: "I'd like to reschedule the meeting.",
      meaning: 'Tôi muốn dời cuộc họp.',
    },
    {
      id: 'i-2',
      english: 'We need to extend the deadline.',
      meaning: 'Chúng ta cần gia hạn thời hạn.',
    },
  ],
};

const providers = [
  { provider: 'openai', keyName: 'OPENAI_API_KEY' },
  { provider: 'google', keyName: 'GOOGLE_API_KEY' },
] as const;

describe.each(providers)('The $provider learner model (live)', (target) => {
  it.skipIf(!process.env[target.keyName])(
    'judges an item the User used on their own as recalled, and names only the items it was given',
    async () => {
      const model = createLearnerModel({
        // The Provider's default model: one LEARNER_MODEL cannot suit both.
        LEARNER_MODEL: undefined,
        OPENAI_API_KEY: process.env.OPENAI_API_KEY,
        GOOGLE_API_KEY: process.env.GOOGLE_API_KEY,
        LEARNER_PROVIDER: target.provider,
      });

      const { matches, outcomes } = await model.judge(input);

      const known = new Set(input.items.map((item) => item.id));
      for (const { itemId } of [...matches, ...outcomes]) {
        expect(known).toContain(itemId);
      }
      expect(outcomes).toContainEqual({ itemId: 'i-1', outcome: 'recalled' });
    },
  );

  it.skipIf(!process.env[target.keyName])(
    'finds most mistakes in their group, and none in what was said right',
    async () => {
      const model = createLearnerModel({
        LEARNER_MODEL: undefined,
        OPENAI_API_KEY: process.env.OPENAI_API_KEY,
        GOOGLE_API_KEY: process.env.GOOGLE_API_KEY,
        LEARNER_PROVIDER: target.provider,
      });
      // Three Conversations at once: one asks for five mistakes at most.
      const judged = await Promise.all(
        [WRONG.slice(0, 4), WRONG.slice(4), []].map((wrong, index) => {
          const right = RIGHT.slice(index * 5, index * 5 + 5);
          const texts = [...right, ...wrong.map(([text]) => text)];
          return model.judge({
            transcript: texts.flatMap((text) => [
              { role: 'agent' as const, text: 'Tell me more.' },
              { role: 'user' as const, text },
            ]),
            notes: [],
            items: [],
          });
        }),
      );

      const found = judged.flatMap(({ mistakes }) => mistakes ?? []);
      const falseAlarms = found.filter(({ said }) =>
        RIGHT.some((text) => hasWords(text, said)),
      );
      const caught = WRONG.filter(([text, group]) =>
        found.some((one) => one.group === group && hasWords(text, one.said)),
      );
      console.info({
        provider: target.provider,
        caught: `${String(caught.length)}/${String(WRONG.length)}`,
        falseAlarms,
        found,
      });
      expect(falseAlarms).toEqual([]);
      expect(caught.length).toBeGreaterThanOrEqual(6);
    },
  );
});
