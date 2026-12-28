import type { ReportDraft, ReportInput, ReportModel } from './report-model.js';

/** A canned ReportModel for tests and for running without a real model. */
export class FakeReportModel implements ReportModel {
  draft(input: ReportInput): Promise<ReportDraft> {
    return Promise.resolve({
      assessment: {
        overview: 'Nhận xét thử nghiệm.',
        strengths: ['Điểm mạnh thử nghiệm.'],
        improvements: ['Điểm cần cải thiện thử nghiệm.'],
      },
      ...(input.assessLevel === true && {
        level: { expression: 3, vocabulary: 3, grammar: 3 },
      }),
    });
  }
}
