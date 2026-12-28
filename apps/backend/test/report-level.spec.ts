import { describe, expect, it } from 'vitest';
import { FakeReportModel } from '../src/reports/fake-report-model.js';
import { parseReportDraft } from '../src/reports/report-model.js';
import { buildReportPrompt } from '../src/reports/report-prompt.js';

const transcript = [{ role: 'user' as const, text: 'I fix the bug.' }];
const level = { expression: 2, vocabulary: 3, grammar: 4 };
const assessment = { overview: 'Ổn.', strengths: [], improvements: [] };
const answer = (extra: object) => JSON.stringify({ ...assessment, ...extra });

describe('The level of a level check', () => {
  it('is asked for in the prompt of a level check only', () => {
    const lesson = buildReportPrompt({ transcript, notes: [] });
    const check = buildReportPrompt({
      transcript,
      notes: [],
      assessLevel: true,
    });

    expect(lesson.system).not.toContain('"level"');
    expect(check.system).toContain(
      '"level":{"expression":1,"vocabulary":1,"grammar":1}',
    );
  });

  it("is read from the model's answer", () => {
    expect(parseReportDraft(answer({ level })).level).toEqual(level);
  });

  it.each([
    ['is missing', {}],
    ['is out of range', { level: { ...level, grammar: 9 } }],
    ['is not a number', { level: { ...level, grammar: 'B1' } }],
  ])('is left out, and the assessment kept, when it %s', (_why, extra) => {
    const draft = parseReportDraft(answer(extra));

    expect(draft.level).toBeUndefined();
    expect(draft.assessment).toEqual(assessment);
  });

  it('is 3, 3, 3 from the fake model, for a level check only', async () => {
    const model = new FakeReportModel();

    const check = await model.draft({
      transcript,
      notes: [],
      assessLevel: true,
    });
    const lesson = await model.draft({ transcript, notes: [] });

    expect(check.level).toEqual({ expression: 3, vocabulary: 3, grammar: 3 });
    expect(lesson.level).toBeUndefined();
  });
});
