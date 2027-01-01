import type { PracticeSuggestion, UserLesson } from '@open-lang/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { FIRST_LESSON } from './catalog-backend';
import { ConversationPage } from '@/conversation/conversation-page';
import { backend, roomTokenLessons } from './backend';
import { hadLessons } from './lessons-backend';
import { withQueryClient } from './query-client';
import { createUnconnectedRoom } from './unconnected-room';
import { startButton } from './start-button';

const suggestion: PracticeSuggestion = {
  group: 'tense',
  conversations: 3,
  examples: [{ said: 'Yesterday I go home', english: 'Yesterday I went home' }],
};

const practice: UserLesson = {
  id: 'mine-01a2b246-0000-7000-8000-000000000001',
  title: 'Học riêng: Thì của động từ',
  goal: 'Chuyện đã qua dùng quá khứ.',
  sentences: [
    { english: 'I went home.', meaning: 'Mình về nhà.' },
    { english: 'I sent it.', meaning: 'Mình gửi rồi.' },
    { english: 'We met him.', meaning: 'Bọn mình gặp anh ấy.' },
  ],
  tasks: ['Kể chuyện hôm qua', 'Kể chuyện tuần trước'],
};

function suggests(): void {
  backend.use(
    http.get('/api/learner/practice', () => HttpResponse.json({ suggestion })),
  );
}

function renderPage(): void {
  render(
    withQueryClient(
      <ConversationPage
        room={createUnconnectedRoom().room}
        agentJoinTimeoutMilliseconds={15_000}
        onEnded={vi.fn()}
      />,
    ),
  );
}

const card = () =>
  screen.findByRole('region', { name: 'Học riêng: Thì của động từ' });

describe('The practice of a mistake that keeps coming back', () => {
  it('says what the mistake is, and starts the lesson on it', async () => {
    suggests();
    const asked: unknown[] = [];
    backend.use(
      http.post('/api/learner/practice', async ({ request }) => {
        asked.push(await request.json());
        return HttpResponse.json(practice, { status: 201 });
      }),
    );
    renderPage();

    expect(await card()).toHaveTextContent(
      'Bạn gặp lỗi này trong 3 buổi gần đây.',
    );
    expect(screen.getByText('Yesterday I go home')).toBeVisible();
    expect(screen.getByText('Yesterday I went home')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Học ngay' }));

    await vi.waitFor(() => {
      expect(roomTokenLessons()).toEqual([practice.id]);
    });
    expect(asked).toEqual([{ group: 'tense' }]);
  });

  it('can be passed over: Bắt đầu still gives the next lesson', async () => {
    suggests();
    hadLessons([]);
    renderPage();

    await card();
    await userEvent.click(await startButton());

    await vi.waitFor(() => {
      expect(roomTokenLessons()).toEqual([FIRST_LESSON.id]);
    });
  });

  it('says so when the lesson could not be written', async () => {
    suggests();
    backend.use(
      http.post('/api/learner/practice', () =>
        HttpResponse.json({}, { status: 502 }),
      ),
    );
    renderPage();

    await card();
    await userEvent.click(screen.getByRole('button', { name: 'Học ngay' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa soạn được bài học. Hãy thử lại sau.',
    );
    expect(roomTokenLessons()).toEqual([]);
  });

  it('is not there without a mistake that keeps coming back', async () => {
    renderPage();

    await startButton();
    expect(screen.queryByRole('button', { name: 'Học ngay' })).toBeNull();
  });

  it('is left out when it cannot be loaded', async () => {
    backend.use(
      http.get('/api/learner/practice', () =>
        HttpResponse.json({}, { status: 500 }),
      ),
    );
    renderPage();

    await startButton();
    expect(screen.queryByRole('button', { name: 'Học ngay' })).toBeNull();
  });
});
