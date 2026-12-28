import type { AuthResponse, Note } from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { REPORT_END_WAIT, type EndWait } from '../src/reports/end-wait.js';
import { FakeReportModel } from '../src/reports/fake-report-model.js';
import {
  REPORT_MODEL,
  ReportModelError,
  type ReportDraft,
  type ReportInput,
  type ReportModel,
} from '../src/reports/report-model.js';
import {
  at,
  endConversation,
  getConversation,
  ingestNote,
  ingestTurn,
  listNotes,
  readConversation,
  requestReport,
  startConversation,
} from './support/conversations.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

const ROOM = 'room-under-test';

/** The Fake model, recording what it was asked. */
class SpyModel implements ReportModel {
  readonly inputs: ReportInput[] = [];
  private readonly fake: ReportModel = new FakeReportModel();

  draft(input: ReportInput): Promise<ReportDraft> {
    this.inputs.push(input);
    return this.fake.draft(input);
  }
}

describe('Report generation', () => {
  let app: INestApplication<App>;
  let ada: AuthResponse;

  /**
   * Starts the app, with `model` in place of the configured ReportModel and
   * `endWait` in place of the wait for the end marker, and Ada's Conversation.
   */
  async function start(model?: ReportModel, endWait?: EndWait): Promise<void> {
    app = await startTestApp({}, (builder) => {
      const withModel =
        model === undefined
          ? builder
          : builder.overrideProvider(REPORT_MODEL).useValue(model);
      return endWait === undefined
        ? withModel
        : withModel.overrideProvider(REPORT_END_WAIT).useValue(endWait);
    });
    ada = await registerUser(app, 'ada@example.test');
    await startConversation(app, ada.user, ROOM);
  }

  afterEach(async () => {
    await stopTestApp(app);
  });

  /** Waits until the Report is no longer being written. */
  function settled() {
    return vi.waitFor(async () => {
      const detail = await readConversation(app, ada.authToken, ROOM);
      expect(detail.reportStatus).not.toBe('generating');
      return detail;
    });
  }

  /**
   * The Agent ends the Conversation, then Ada asks for the Report; waits
   * until it is no longer being written.
   */
  async function reportOf() {
    await endConversation(app, ROOM);
    await requestReport(app, ada.authToken, ROOM).expect(202);
    return settled();
  }

  /** The Report's stored row, read straight from the database. */
  async function storedReport() {
    const prisma = app.get(PrismaService);
    const conversation = await prisma.conversation.findUniqueOrThrow({
      where: { roomName: ROOM },
      select: { id: true },
    });
    return prisma.report.findUnique({
      where: { conversationId: conversation.id },
    });
  }

  const agentTurn = (itemId: string, text: string, from: number, to: number) =>
    ingestTurn(app, ROOM, {
      itemId,
      role: 'agent',
      text,
      startedAt: at(from),
      endedAt: at(to),
    });

  const correction: Note = {
    kind: 'correction',
    english: 'I have no blockers.',
    meaning: 'Dùng "have no" thay cho "am no".',
    said: 'I am no blocker.',
  };

  it('writes the Report from stored notes and turns after the end marker', async () => {
    const model = new SpyModel();
    await start(model);
    await agentTurn('a1', 'Any blockers today?', 0, 4);
    await ingestTurn(app, ROOM, {
      itemId: 'u1',
      role: 'user',
      text: 'I am no blocker.',
      startedAt: at(5),
      endedAt: at(8),
    });
    await ingestNote(app, ROOM, correction);

    const detail = await reportOf();

    expect(detail.reportStatus).toBe('ready');
    expect(detail.report?.assessment).toEqual({
      overview: 'Nhận xét thử nghiệm.',
      strengths: ['Điểm mạnh thử nghiệm.'],
      improvements: ['Điểm cần cải thiện thử nghiệm.'],
    });
    expect(detail.report?.fluency.longestTurnSeconds).toBe(3);
    expect(Object.keys(detail.report ?? {})).toEqual(['assessment', 'fluency']);
    expect(model.inputs).toEqual([
      {
        transcript: [
          { role: 'agent', text: 'Any blockers today?' },
          { role: 'user', text: 'I am no blocker.' },
        ],
        notes: [correction],
      },
    ]);
  });

  it('notes endpoint still lists the notes when the Report failed', async () => {
    await start({
      draft: () => Promise.reject(new ReportModelError('The model is down.')),
    });
    await agentTurn('a1', 'Any blockers today?', 0, 4);
    await ingestNote(app, ROOM, correction);

    const detail = await reportOf();

    expect(detail.reportStatus).toBe('failed');
    expect(await listNotes(app, ada.authToken, ROOM)).toMatchObject([
      correction,
    ]);
  });

  it('orders turns by start time even when they arrived late', async () => {
    const model = new SpyModel();
    await start(model);
    await agentTurn('a2', 'Great, thanks.', 9, 12);
    await ingestTurn(app, ROOM, {
      itemId: 'u1',
      role: 'user',
      text: 'Fine.',
      startedAt: at(5),
      endedAt: at(8),
    });
    await agentTurn('a1', 'Any blockers today?', 0, 4);

    await reportOf();

    expect(model.inputs).toHaveLength(1);
    expect(model.inputs[0]?.transcript.map((turn) => turn.text)).toEqual([
      'Any blockers today?',
      'Fine.',
      'Great, thanks.',
    ]);
  });

  it('a Conversation never ended still produces a Report from its stored turns', async () => {
    await start();
    await ingestTurn(app, ROOM, {
      itemId: 'a1',
      role: 'agent',
      text: 'Any blockers today?',
      startedAt: at(0),
    });
    await ingestTurn(app, ROOM, {
      itemId: 'u1',
      role: 'user',
      text: 'No blockers.',
      startedAt: at(4),
    });

    const detail = await reportOf();

    expect(detail.reportStatus).toBe('ready');
    expect(detail.report?.assessment.overview).toBe('Nhận xét thử nghiệm.');
  });

  it('an empty Conversation gets an empty ready Report and the model is never called', async () => {
    const model = new SpyModel();
    await start(model);

    const detail = await reportOf();

    expect(detail.reportStatus).toBe('ready');
    expect(detail.report).toEqual({
      assessment: { overview: '', strengths: [], improvements: [] },
      fluency: {
        wordsPerMinute: null,
        talkRatio: null,
        fillerWordsEstimate: 0,
        longestTurnSeconds: null,
      },
    });
    expect(model.inputs).toHaveLength(0);
  });

  it('a model error marks the Report failed, keeps the turns, and asking again makes it ready', async () => {
    const fake: ReportModel = new FakeReportModel();
    let calls = 0;
    await start({
      draft: (input) => {
        calls += 1;
        return calls === 1
          ? Promise.reject(new Error('The model is down.'))
          : fake.draft(input);
      },
    });
    await agentTurn('a1', 'Any blockers today?', 0, 4);

    const failed = await reportOf();

    expect(failed.reportStatus).toBe('failed');
    expect(failed.report).toBeNull();
    expect(await app.get(PrismaService).turn.count()).toBe(1);

    const again = await reportOf();

    expect(again.reportStatus).toBe('ready');
    expect(calls).toBe(2);
  });

  it('invalid model output marks the Report failed', async () => {
    await start({
      draft: () => Promise.reject(new ReportModelError('Not JSON.')),
    });
    await agentTurn('a1', 'Any blockers today?', 0, 4);

    const detail = await reportOf();

    expect(detail.reportStatus).toBe('failed');
    expect(detail.report).toBeNull();
  });

  it('a Report that is generating and younger than two minutes is not started again', async () => {
    const fake: ReportModel = new FakeReportModel();
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const draft = vi.fn(async (input: ReportInput) => {
      await gate;
      return fake.draft(input);
    });
    await start({ draft });
    await agentTurn('a1', 'Any blockers today?', 0, 4);
    await endConversation(app, ROOM);

    const first = await requestReport(app, ada.authToken, ROOM);
    const second = await requestReport(app, ada.authToken, ROOM);

    expect(first.status).toBe(202);
    expect(second.status).toBe(202);
    expect(second.body).toEqual({ status: 'generating' });
    await vi.waitFor(() => {
      expect(draft).toHaveBeenCalledTimes(1);
    });
    release();
    const detail = await settled();
    expect(detail.reportStatus).toBe('ready');
    expect(draft).toHaveBeenCalledTimes(1);
  });

  it('a Report that has been generating for over two minutes is started again', async () => {
    const model = new SpyModel();
    await start(model);
    await agentTurn('a1', 'Any blockers today?', 0, 4);
    const prisma = app.get(PrismaService);
    const conversation = await prisma.conversation.findUniqueOrThrow({
      where: { roomName: ROOM },
    });
    await prisma.report.create({
      data: {
        conversationId: conversation.id,
        status: 'generating',
        startedAt: new Date(Date.now() - 121_000),
      },
    });

    const detail = await reportOf();

    expect(detail.reportStatus).toBe('ready');
    expect(model.inputs).toHaveLength(1);
  });

  it('a ready Report is returned as it is, without a second model call', async () => {
    const model = new SpyModel();
    await start(model);
    await agentTurn('a1', 'Any blockers today?', 0, 4);
    await reportOf();

    const again = await requestReport(app, ada.authToken, ROOM);

    expect(again.status).toBe(202);
    expect(again.body).toEqual({ status: 'ready' });
    expect(model.inputs).toHaveLength(1);
  });

  it("POST report for another User's room answers 404", async () => {
    const model = new SpyModel();
    await start(model);
    const grace = await registerUser(app, 'grace@example.test');

    const response = await requestReport(app, grace.authToken, ROOM);

    expect(response.status).toBe(404);
    expect(model.inputs).toHaveLength(0);
    expect(await app.get(PrismaService).report.count()).toBe(0);
  });

  it('a turn or note that arrives after the Report is requested but before the end marker still reaches the model', async () => {
    const model = new SpyModel();
    await start(model);
    await agentTurn('a1', 'Any blockers today?', 0, 4);
    await requestReport(app, ada.authToken, ROOM).expect(202);

    // What the Agent sends while the room closes: the last sentence and the
    // last note.
    await agentTurn('a2', 'Then let us wrap up.', 5, 8);
    await ingestNote(app, ROOM, correction);
    await endConversation(app, ROOM);
    const detail = await settled();

    expect(detail.reportStatus).toBe('ready');
    expect(model.inputs[0]?.transcript.map((turn) => turn.text)).toEqual([
      'Any blockers today?',
      'Then let us wrap up.',
    ]);
    expect(model.inputs[0]?.notes).toEqual([correction]);
  });

  it('generation waits for the end marker', async () => {
    const model = new SpyModel();
    await start(model);
    await agentTurn('a1', 'Any blockers today?', 0, 4);

    await requestReport(app, ada.authToken, ROOM).expect(202);
    await new Promise((resolve) => setTimeout(resolve, 600));

    expect(model.inputs).toHaveLength(0);
    expect((await storedReport())?.status).toBe('generating');

    await endConversation(app, ROOM);
    const detail = await settled();

    expect(detail.reportStatus).toBe('ready');
    expect(model.inputs).toHaveLength(1);
  });

  it('generation proceeds after the bounded wait when no end marker arrives', async () => {
    const model = new SpyModel();
    await start(model, { timeoutMs: 50, pollMs: 10 });
    await agentTurn('a1', 'Any blockers today?', 0, 4);

    await requestReport(app, ada.authToken, ROOM).expect(202);
    const detail = await settled();

    expect(detail.reportStatus).toBe('ready');
    expect(model.inputs).toHaveLength(1);
  });

  it('an over-long draft with an emoji across the cut is stored ready', async () => {
    const overview = `${'x'.repeat(158)}😀${'x'.repeat(20)}`;
    await start({
      draft: () =>
        Promise.resolve({
          assessment: {
            overview,
            strengths: [`${'s'.repeat(88)}😀${'s'.repeat(20)}`],
            improvements: [],
          },
        }),
    });
    await agentTurn('a1', 'Any blockers today?', 0, 4);

    const detail = await reportOf();

    expect(detail.reportStatus).toBe('ready');
    expect((await storedReport())?.status).toBe('ready');
    expect(detail.report?.assessment.overview).toBe(`${'x'.repeat(158)}…`);
    expect(detail.report?.assessment.strengths).toEqual([`${'s'.repeat(88)}…`]);
  });

  it('a Report that fails validation is stored as failed and asking again retries', async () => {
    const fake: ReportModel = new FakeReportModel();
    let calls = 0;
    await start({
      draft: async (input) => {
        calls += 1;
        const draft = await fake.draft(input);
        if (calls > 1) return draft;
        // A draft that is too long is clamped; an overview that is not text
        // is not, and only the Report's contract catches it.
        return {
          assessment: {
            ...draft.assessment,
            overview: 42 as unknown as string,
          },
        };
      },
    });
    await ingestTurn(app, ROOM, {
      itemId: 'u1',
      role: 'user',
      text: 'I am no blocker.',
      startedAt: at(5),
      endedAt: at(8),
    });

    const failed = await reportOf();

    expect(failed.reportStatus).toBe('failed');
    expect(failed.report).toBeNull();
    expect((await storedReport())?.content).toBeNull();

    const again = await reportOf();

    expect(again.reportStatus).toBe('ready');
    expect(calls).toBe(2);
  });

  it('stored content that fails validation reads as a failed Report, not a 500, and asking again regenerates it', async () => {
    const model = new SpyModel();
    await start(model);
    await agentTurn('a1', 'Any blockers today?', 0, 4);
    const prisma = app.get(PrismaService);
    const conversation = await prisma.conversation.findUniqueOrThrow({
      where: { roomName: ROOM },
    });
    await prisma.report.create({
      data: {
        conversationId: conversation.id,
        status: 'ready',
        // A Report of the old shape.
        content: {
          listeningMisses: [],
          grammarIssues: [],
          fluency: {
            wordsPerMinute: null,
            talkRatio: null,
            fillerWordsEstimate: 0,
            longestTurnSeconds: null,
          },
        },
      },
    });

    const response = await getConversation(app, ada.authToken, ROOM);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      reportStatus: 'failed',
      report: null,
    });

    const again = await reportOf();

    expect(again.reportStatus).toBe('ready');
    expect(model.inputs).toHaveLength(1);
  });

  const userTurn = () =>
    ingestTurn(app, ROOM, {
      itemId: 'u1',
      role: 'user',
      text: 'I fix the bug.',
      startedAt: at(5),
      endedAt: at(8),
    });

  it('asks the model for a level of a level check, and keeps it', async () => {
    const model = new SpyModel();
    await start(model);
    await app.get(PrismaService).conversation.update({
      where: { roomName: ROOM },
      data: { mode: 'assessment' },
    });
    await userTurn();

    const detail = await reportOf();

    expect(model.inputs[0]?.assessLevel).toBe(true);
    expect(detail.report?.level).toEqual({
      expression: 3,
      vocabulary: 3,
      grammar: 3,
    });
  });

  it('gives a lesson no level', async () => {
    const model = new SpyModel();
    await start(model);
    await userTurn();

    const detail = await reportOf();

    expect(model.inputs[0]?.assessLevel).toBeUndefined();
    expect(detail.report?.level).toBeUndefined();
  });
});
