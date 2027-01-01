import { lessonsOf } from '@open-lang/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { ConversationPage } from '@/conversation/conversation-page';
import type { ChosenLesson } from '@/lessons/use-chosen-lesson';
import {
  backend,
  roomTokenChoices,
  roomTokenLessons,
  roomTokenModes,
} from './backend';
import { FIRST_LESSON, lessonTitled, outlineTitled } from './catalog-backend';
import { summaryOf } from './conversations-backend';
import { didLessons, hadLessons, saidAloneOf } from './lessons-backend';
import { withQueryClient } from './query-client';
import { createUnconnectedRoom } from './unconnected-room';
import { startButton } from './start-button';

function renderPage(lesson?: ChosenLesson) {
  render(
    withQueryClient(
      <ConversationPage
        room={createUnconnectedRoom().room}
        lesson={lesson}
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

function scored(score: number): void {
  const level = { expression: score, vocabulary: score, grammar: score };
  backend.use(
    http.get('/api/learner/progress', () =>
      HttpResponse.json({ lessons: [], missed: [], level }),
    ),
  );
}

describe('The next lesson on the Start screen', () => {
  const nextTitle = () => screen.findByText(/^Bài tiếp theo/);

  it('is the first one not learned', async () => {
    didLessons([FIRST_LESSON.id]);
    renderPage();

    expect(await nextTitle()).toHaveTextContent('Ngày đầu đi làm');
    await userEvent.click(await startButton());

    await vi.waitFor(() => {
      expect(roomTokenLessons()).toEqual([lessonTitled('Ngày đầu đi làm').id]);
    });
  });

  it('stays the same after a short try, and says how far it is', async () => {
    saidAloneOf({ [FIRST_LESSON.id]: 1 });
    renderPage();

    expect(await nextTitle()).toHaveTextContent('Gặp lần đầu');
    expect(
      screen.getByText('Bạn đã tự nói được 1/4 câu. Học tiếp nhé.'),
    ).toBeVisible();
  });

  it('moves on once the lesson is learned, before it is mastered', async () => {
    hadLessons([FIRST_LESSON.id], 1);
    renderPage();

    expect(await nextTitle()).toHaveTextContent('Ngày đầu đi làm');
  });

  it('is left out when what was said cannot be loaded', async () => {
    hasDueItem();
    hadLessons([]);
    backend.use(
      http.get('/api/learner/lessons', () =>
        HttpResponse.json({}, { status: 500 }),
      ),
    );
    renderPage();

    await screen.findByRole('button', { name: 'Ôn lại' });
    expect(screen.queryByText(/^Bài tiếp theo/)).toBeNull();
  });

  it('starts from the stage the level check suggests', async () => {
    didLessons([]);
    scored(4);
    renderPage();

    expect(await nextTitle()).toHaveTextContent('Xin nói trong cuộc họp');
  });

  it('counts from the first stage when the level cannot be loaded', async () => {
    didLessons([]);
    backend.use(
      http.get('/api/learner/progress', () =>
        HttpResponse.json({}, { status: 500 }),
      ),
    );
    renderPage();

    expect(await nextTitle()).toHaveTextContent('Gặp lần đầu');
  });

  it('gives way to the path once every lesson is learned', async () => {
    hadLessons(lessonsOf(outlineTitled('Công việc')).map(({ id }) => id));
    renderPage();

    expect(
      await screen.findByRole('link', {
        name: 'Bạn đã học hết lộ trình. Chọn lộ trình tiếp theo',
      }),
    ).toHaveAttribute('href', '/lessons');
  });

  it('is not offered when a lesson was opened', async () => {
    didLessons([]);
    renderPage(FIRST_LESSON);

    // This shows once the history has loaded.
    await screen.findByText('Mới bắt đầu? Làm bài này trước');
    expect(screen.queryByText(/^Bài tiếp theo/)).toBeNull();
  });
});

describe('A practice of what is left of a lesson', () => {
  const first = FIRST_LESSON;

  it('is the whole lesson again when nothing is left', async () => {
    didLessons([first.id]);
    renderPage({ ...first, onlyMissing: true });

    expect(await screen.findByText(`Bài: ${first.title}`)).toBeVisible();
    await userEvent.click(await startButton());

    await vi.waitFor(() => {
      expect(roomTokenLessons()).toEqual([first.id]);
    });
    expect(roomTokenChoices()).toEqual([]);
  });

  it('has no tasks on screen, for the tutor asks for none', async () => {
    hadLessons([first.id], 1);
    renderPage({ ...first, onlyMissing: true });

    await screen.findByText(`Học nốt: ${first.title}`);
    await userEvent.click(await startButton());

    await vi.waitFor(() => {
      expect(roomTokenChoices()).toEqual(['missing']);
    });
    expect(screen.queryByRole('checkbox')).toBeNull();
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

  it('starts a talk told three times, with its card on screen', async () => {
    renderPage();
    await startButton();

    await userEvent.click(
      screen.getByRole('button', { name: 'Nói lại 3 lần' }),
    );

    expect(await screen.findByRole('timer')).toHaveTextContent('2:00');
    expect(roomTokenModes()).toEqual(['retell']);
    expect(roomTokenLessons()).toEqual([]);
  });

  it('names no lesson for a free talk', async () => {
    didLessons([]);
    renderPage();
    await startButton();

    await userEvent.click(
      screen.getByRole('button', { name: 'Nói chuyện tự do' }),
    );

    await vi.waitFor(() => {
      expect(roomTokenModes()).toEqual(['lesson']);
    });
    expect(roomTokenLessons()).toEqual([]);
  });

  it('asks for a lesson with Bắt đầu', async () => {
    renderPage();

    await userEvent.click(await startButton());

    await vi.waitFor(() => {
      expect(roomTokenModes()).toEqual(['lesson']);
    });
  });
});
