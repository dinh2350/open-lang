import type { AuthResponse, Note } from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FakeLearnerModel } from '../src/learner/fake-learner-model.js';
import {
  type FoundMistake,
  LEARNER_MODEL,
} from '../src/learner/learner-model.js';
import { LearnerService } from '../src/learner/learner.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { day, endedConversation, learnerItemData } from './support/learner.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

const SAID = 'Yesterday I go to the office';
const TENSE: FoundMistake = {
  group: 'tense',
  said: SAID,
  english: 'Yesterday I went to the office.',
  meaning: 'Chuyện hôm qua dùng quá khứ: went.',
};
const TURNS = [
  { role: 'agent', text: 'What did you do yesterday?' },
  { role: 'user', text: `Um, ${SAID}, and I met my boss.` },
] as const;

describe('The mistakes of an ended Conversation', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let service: LearnerService;
  let model: FakeLearnerModel;
  let ada: AuthResponse;

  beforeEach(async () => {
    model = new FakeLearnerModel();
    app = await startTestApp({}, (builder) =>
      builder.overrideProvider(LEARNER_MODEL).useValue(model),
    );
    prisma = app.get(PrismaService);
    service = app.get(LearnerService);
    ada = await registerUser(app, 'ada@example.test');
  });

  afterEach(async () => {
    await stopTestApp(app);
  });

  /** Has the model find these in a Conversation of day 0, processed on day 1. */
  async function found(
    mistakes: readonly FoundMistake[],
    notes: readonly Note[] = [],
  ): Promise<void> {
    model.script = () => ({ matches: [], outcomes: [], mistakes });
    await endedConversation(app, ada.user, {
      room: 'r1',
      at: day(0),
      notes,
      turns: TURNS,
    });
    await service.processPending(ada.user.id, day(1));
  }

  it('are kept with their group, and the right sentence comes back for review', async () => {
    await found([TENSE]);

    expect(await prisma.mistake.findMany()).toEqual([
      expect.objectContaining({
        ...TENSE,
        userId: ada.user.id,
        at: day(0),
        practisedAt: null,
      }),
    ]);
    expect(await prisma.learnerItem.findMany()).toEqual([
      expect.objectContaining({
        kind: 'phrase',
        english: TENSE.english,
        meaning: TENSE.meaning,
        fromMistake: true,
        intervalDays: 1,
        dueAt: day(1),
      }),
    ]);
  });

  it('are dropped when the User never said them, or nothing was changed', async () => {
    await found([
      { ...TENSE, said: 'I goed to the moon' },
      { ...TENSE, said: 'What did you do yesterday' },
      { ...TENSE, english: 'yesterday, I go to the office!' },
      { ...TENSE, said: 'go' },
    ]);

    expect(await prisma.mistake.count()).toBe(0);
    expect(await prisma.learnerItem.count()).toBe(0);
  });

  it('are kept once each, and five at most', async () => {
    const parts = ['I go to the', 'go to the', 'to the', 'the office', 'I met'];
    await found([
      TENSE,
      TENSE,
      ...parts.map((said) => ({ ...TENSE, said, english: `${said} fixed` })),
    ]);

    expect(await prisma.mistake.count()).toBe(5);
  });

  it('make no second item of what the tutor already corrected', async () => {
    await found(
      [TENSE],
      [
        {
          kind: 'correction',
          said: SAID,
          english: 'I went to the office yesterday.',
          meaning: 'Quá khứ của go là went.',
        },
      ],
    );

    expect(await prisma.mistake.count()).toBe(1);
    expect(await prisma.learnerItem.findMany()).toEqual([
      expect.objectContaining({
        english: 'I went to the office yesterday.',
        fromMistake: true,
      }),
    ]);
  });

  it('bring a sentence the User once knew back to the start', async () => {
    await prisma.learnerItem.create({
      data: learnerItemData(ada.user.id, {
        key: 'yesterday i went to the office',
        english: TENSE.english,
        lastSeenAt: day(-9),
        intervalDays: 8,
        dueAt: day(9),
      }),
    });

    await found([TENSE]);

    expect(await prisma.learnerItem.findMany()).toEqual([
      expect.objectContaining({
        fromMistake: true,
        intervalDays: 1,
        dueAt: day(1),
        lastSeenAt: day(0),
      }),
    ]);
  });

  it('go with the Conversation', async () => {
    await found([TENSE]);

    await prisma.conversation.deleteMany();

    expect(await prisma.mistake.count()).toBe(0);
  });

  describe('at the start of the next lesson', () => {
    const items = (count: number, overrides: object = {}) =>
      prisma.learnerItem.createMany({
        data: Array.from({ length: count }, (_, index) =>
          learnerItemData(ada.user.id, {
            key: `item ${String(index)}`,
            english: `item ${String(index)}`,
            fromMistake: true,
            lapses: index,
            ...overrides,
          }),
        ),
      });

    it('are the two due ones missed most', async () => {
      await items(3);

      const { warmUp } = await service.briefFor(ada.user.id, day(2));

      expect(warmUp).toEqual([
        { english: 'item 2', meaning: 'hạn chót' },
        { english: 'item 1', meaning: 'hạn chót' },
      ]);
    });

    it.each([
      ['not due yet', { dueAt: day(5) }],
      ['not from a mistake', { fromMistake: false }],
    ])('are none that are %s', async (_why, overrides) => {
      await items(2, overrides);

      const brief = await service.briefFor(ada.user.id, day(2));

      expect(brief).not.toHaveProperty('warmUp');
    });

    it('are left out of a review', async () => {
      await items(2);

      const brief = await service.briefFor(ada.user.id, day(2), 'review');

      expect(brief).not.toHaveProperty('warmUp');
    });
  });
});
