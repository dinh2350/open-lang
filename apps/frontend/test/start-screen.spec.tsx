import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { ConversationPage } from '@/conversation/conversation-page';
import { backend, roomTokenModes } from './backend';
import { summaryOf } from './conversations-backend';
import { withQueryClient } from './query-client';
import { createUnconnectedRoom } from './unconnected-room';

function renderPage() {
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
