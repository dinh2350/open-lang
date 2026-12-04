import type { LearnerBrief } from '@open-lang/shared';
import { describe, expect, it, vi } from 'vitest';
import type { LiveTutor } from './live/live-tutor.ts';
import { runCheck, type TutorCheck } from './live/tutor-checks.ts';

/** A stand-in for a tutor: runCheck only hands it to the check. */
function aTutor(): LiveTutor {
  return {} as LiveTutor;
}

/** Starts a fresh stand-in tutor each time, as a live target does. */
function startTutors() {
  return vi.fn<(brief?: LearnerBrief) => Promise<LiveTutor>>(() =>
    Promise.resolve(aTutor()),
  );
}

describe('Running a live check', () => {
  it('runs a check once, with one tutor, when it names no attempts', async () => {
    const start = startTutors();
    const run = vi.fn(() => Promise.resolve());

    await runCheck({ name: 'once', run }, start);

    expect(start).toHaveBeenCalledOnce();
    expect(run).toHaveBeenCalledOnce();
  });

  it('fails with its own error when a check without attempts fails', async () => {
    const start = startTutors();
    const run = vi.fn(() => Promise.reject(new Error('the only attempt')));

    await expect(runCheck({ name: 'once', run }, start)).rejects.toThrow(
      'the only attempt',
    );
    expect(start).toHaveBeenCalledOnce();
  });

  it('tries again with a fresh tutor, and passes when one attempt passes', async () => {
    const start = startTutors();
    const run = vi
      .fn<TutorCheck['run']>()
      .mockRejectedValueOnce(new Error('attempt 1'))
      .mockRejectedValueOnce(new Error('attempt 2'))
      .mockResolvedValueOnce(undefined);

    await runCheck({ name: 'third time', attempts: 3, run }, start);

    expect(start).toHaveBeenCalledTimes(3);
    const tutors = run.mock.calls.map(([tutor]) => tutor);
    expect(new Set(tutors).size, 'a different tutor for each attempt').toBe(3);
  });

  it('stops at the first attempt that passes', async () => {
    const start = startTutors();
    const run = vi.fn(() => Promise.resolve());

    await runCheck({ name: 'first time', attempts: 3, run }, start);

    expect(start).toHaveBeenCalledOnce();
    expect(run).toHaveBeenCalledOnce();
  });

  it('fails with the error of the last attempt when none passes', async () => {
    const start = startTutors();
    const run = vi
      .fn<TutorCheck['run']>()
      .mockRejectedValueOnce(new Error('attempt 1'))
      .mockRejectedValueOnce(new Error('attempt 2'))
      .mockRejectedValueOnce(new Error('attempt 3'));

    await expect(
      runCheck({ name: 'never', attempts: 3, run }, start),
    ).rejects.toThrow('attempt 3');
    expect(start).toHaveBeenCalledTimes(3);
  });

  it("starts every tutor with the check's brief", async () => {
    const brief: LearnerBrief = {
      version: 1,
      items: [{ english: 'deadline', meaning: 'hạn chót', status: 'mastered' }],
    };
    const start = startTutors();
    const run = vi
      .fn<TutorCheck['run']>()
      .mockRejectedValueOnce(new Error('attempt 1'))
      .mockResolvedValueOnce(undefined);

    await runCheck({ name: 'with a brief', brief, attempts: 2, run }, start);

    expect(start.mock.calls).toEqual([[brief], [brief]]);
  });
});
