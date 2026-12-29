import { type Lesson, LESSONS } from '@open-lang/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { ConversationPage } from '@/conversation/conversation-page';
import { backend, roomTokenModes } from './backend';
import { summaryOf } from './conversations-backend';
import { withQueryClient } from './query-client';
import { createUnconnectedRoom } from './unconnected-room';

function renderPage(lesson?: Lesson) {
  render(
    withQueryClient(
      <MemoryRouter>
        <ConversationPage
          room={createUnconnectedRoom().room}
          lesson={lesson}
          agentJoinTimeoutMilliseconds={15_000}
          onEnded={vi.fn()}
        />
      </MemoryRouter>,
    ),
  );
}

function hasDueItem(): void {
  backend.use(
    http.get('/api/learner/items', () =>
      HttpResponse.json({
        items: [
          {
            english: 'deadline',
            meaning: 'hạn chót',
            group: 'due',
            dueAt: '2026-12-01T00:00:00.000Z',
          },
        ],
      }),
    ),
  );
}

/** A lesson of over three minutes that began `daysAgo` days before now. */
function lesson(daysAgo: number) {
  const at = new Date();
  at.setDate(at.getDate() - daysAgo);
  return summaryOf(`conversation-${String(daysAgo)}`, {
    createdAt: at.toISOString(),
    durationSeconds: 200,
  });
}

function didLessons(ids: readonly string[]): void {
  backend.use(
    http.get('/api/conversations', () =>
      HttpResponse.json({
        conversations: ids.map((lessonId) =>
          summaryOf(`conversation-${lessonId}`, {
            lessonId,
            durationSeconds: 200,
          }),
        ),
      }),
    ),
  );
}

function scored(score: number): void {
  const level = { expression: score, vocabulary: score, grammar: score };
  backend.use(
    http.get('/api/learner/progress', () =>
      HttpResponse.json({ lessons: [], missed: [], level }),
    ),
  );
}

describe('The next lesson on the Start screen', () => {
  const nextLink = () => screen.findByRole('link', { name: /^Bài tiếp theo/ });

  it('is the first one not done', async () => {
    didLessons(['greetings-first-meeting']);
    renderPage();

    const link = await nextLink();
    expect(link).toHaveTextContent('Ngày đầu đi làm');
    expect(link).toHaveAttribute('href', '/?lesson=greetings-first-day');
  });

  it('starts from the stage the level check suggests', async () => {
    didLessons([]);
    scored(4);
    renderPage();

    expect(await nextLink()).toHaveTextContent('Xin nói trong cuộc họp');
  });

  it('counts from the first stage when the level cannot be loaded', async () => {
    didLessons([]);
    backend.use(
      http.get('/api/learner/progress', () =>
        HttpResponse.json({}, { status: 500 }),
      ),
    );
    renderPage();

    expect(await nextLink()).toHaveTextContent('Gặp lần đầu');
  });

  it('is left out when the history cannot be loaded', async () => {
    hasDueItem();
    backend.use(
      http.get('/api/conversations', () =>
        HttpResponse.json({}, { status: 500 }),
      ),
    );
    renderPage();

    // The due item shows once the rest of the panel has loaded.
    await screen.findByRole('button', { name: 'Ôn lại' });
    expect(screen.queryByRole('link', { name: /^Bài tiếp theo/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Bắt đầu' })).toBeEnabled();
  });

  it('gives way to the path once every lesson is done', async () => {
    didLessons(
      LESSONS.filter(({ stage }) => stage !== undefined).map(({ id }) => id),
    );
    renderPage();

    expect(
      await screen.findByRole('link', {
        name: 'Bạn đã xong lộ trình. Chọn bài để ôn lại',
      }),
    ).toHaveAttribute('href', '/lessons');
  });

  it('is not offered when a lesson was opened', async () => {
    didLessons([]);
    renderPage(LESSONS[0]);

    // This shows once the history has loaded.
    await screen.findByText('Mới bắt đầu? Hãy kiểm tra trình độ trước.');
    expect(screen.queryByRole('link', { name: /^Bài tiếp theo/ })).toBeNull();
  });
});

describe('Start screen', () => {
  it('shows the streak from the history', async () => {
    backend.use(
      http.get('/api/conversations', () =>
        HttpResponse.json({ conversations: [lesson(0), lesson(1)] }),
      ),
    );

    renderPage();

    expect(
      await screen.findByText('Chuỗi ngày học: 2 ngày · 26 XP'),
    ).toBeVisible();
  });

  it('offers Ôn lại when an item is due, and asks for a review', async () => {
    hasDueItem();
    renderPage();

    await userEvent.click(
      await screen.findByRole('button', { name: 'Ôn lại' }),
    );

    await vi.waitFor(() => {
      expect(roomTokenModes()).toEqual(['review']);
    });
  });

  it('asks for a lesson with Bắt đầu', async () => {
    renderPage();

    await userEvent.click(screen.getByRole('button', { name: 'Bắt đầu' }));

    await vi.waitFor(() => {
      expect(roomTokenModes()).toEqual(['lesson']);
    });
  });
});
