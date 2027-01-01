import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clockOf, Elapsed, spokenSeconds } from '@/meetings/elapsed';
import { lineOf } from './meetings-backend';

describe('The clock of a Meeting', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    [5, '0:05'],
    [245, '4:05'],
    [3845, '1:04:05'],
  ])('shows %i seconds as %s', (seconds, clock) => {
    expect(clockOf(seconds)).toBe(clock);
  });

  it('counts from the first line to the last', () => {
    expect(spokenSeconds([])).toBe(0);
    expect(
      spokenSeconds([
        lineOf(),
        lineOf({ startedAt: '2027-01-01T02:01:30.000Z' }),
      ]),
    ).toBe(90);
  });

  it('runs on while the app listens and stands still in a pause', () => {
    const { rerender } = render(<Elapsed from={60} isRunning />);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText('1:02')).toBeVisible();

    rerender(<Elapsed from={60} isRunning={false} />);
    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(screen.getByText('1:02')).toBeVisible();
  });
});
