import { TALK_TIME_USED_UP } from '@open-lang/shared';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { ConversationPage } from '@/conversation/conversation-page';
import { backend, roomTokensIssued } from './backend';
import { withQueryClient } from './query-client';
import { startButton } from './start-button';
import { createUnconnectedRoom } from './unconnected-room';

function hasLeft(leftSeconds: number | null): void {
  backend.use(
    http.get('/api/talk-time', () => HttpResponse.json({ leftSeconds })),
  );
}

function renderPage() {
  const liveKit = createUnconnectedRoom();
  const onEnded = vi.fn();
  render(
    withQueryClient(
      <ConversationPage
        room={liveKit.room}
        agentJoinTimeoutMilliseconds={15_000}
        onEnded={onEnded}
      />,
    ),
  );
  return { liveKit, onEnded };
}

describe('The talk time of the day on the Start screen', () => {
  it.each([
    [600, 'Hôm nay còn 10 phút nói chuyện.'],
    [479, 'Hôm nay còn 7 phút nói chuyện.'],
    [45, 'Hôm nay còn dưới 1 phút nói chuyện.'],
  ])('says what is left of it: %i seconds', async (left, line) => {
    hasLeft(left);
    renderPage();

    expect(await screen.findByText(line)).toBeVisible();
    expect(await startButton()).toBeEnabled();
  });

  it('is not mentioned without a limit', async () => {
    renderPage();

    expect(await startButton()).toBeEnabled();
    expect(screen.queryByText(/phút nói chuyện/)).toBeNull();
  });

  it('once used up, turns off what talks with the tutor and leaves the rest', async () => {
    hasLeft(0);
    renderPage();

    expect(
      await screen.findByText(/^Bạn đã nói hết giờ hôm nay\. Mai quay lại nhé/),
    ).toBeVisible();
    for (const name of ['Bắt đầu', 'Nói lại 3 lần', 'Kiểm tra trình độ']) {
      await userEvent.click(screen.getByRole('button', { name }));
    }
    expect(screen.getByRole('button', { name: 'Bắt đầu' })).toBeVisible();
    expect(roomTokensIssued()).toHaveLength(0);
    for (const name of ['Nghe và chép', 'Kho từ', 'Làm đố']) {
      expect(screen.getByRole('link', { name })).toBeVisible();
    }
  });

  it('says so when the backend refuses, such as after a lesson in another tab', async () => {
    backend.use(
      http.post('/api/token', () =>
        HttpResponse.json(
          { errorCode: TALK_TIME_USED_UP, message: 'Hết giờ.' },
          { status: 429 },
        ),
      ),
    );
    renderPage();

    await userEvent.click(await startButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Bạn đã nói hết giờ hôm nay. Mai quay lại nhé.',
    );
    expect(roomTokensIssued()).toHaveLength(0);
  });
});

describe('The talk time of the day in a lesson', () => {
  const NOTICE = 'Sắp hết giờ nói hôm nay: còn khoảng 1 phút.';

  async function startLesson(leftSeconds: number | null) {
    hasLeft(leftSeconds);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const page = renderPage();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(await startButton());
    act(() => {
      page.liveKit.agentJoins();
    });
    await screen.findByRole('button', { name: 'Tắt mic' });
    return page;
  }

  it('is mentioned a minute before its end, which ends the lesson', async () => {
    const { liveKit, onEnded } = await startLesson(300);

    await act(() => vi.advanceTimersByTimeAsync(235_000));
    expect(screen.queryByText(NOTICE)).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(6_000));
    expect(screen.getByText(NOTICE)).toBeVisible();

    act(() => {
      liveKit.serverDeletesRoom();
    });
    await vi.waitFor(() => {
      expect(onEnded).toHaveBeenCalledTimes(1);
    });
  });

  it('is not mentioned without a limit', async () => {
    await startLesson(null);

    await act(() => vi.advanceTimersByTimeAsync(300_000));

    expect(screen.queryByText(NOTICE)).toBeNull();
  });
});
