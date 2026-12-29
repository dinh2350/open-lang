import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { PASSWORD, renderApp } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { backend, roomTokenLessons } from './backend';
import { startButton } from './start-button';

const ADA = 'ada@example.test';
const ID = 'mine-00000000-0000-0000-0000-000000000001';

const written = (id: string, title: string) => ({
  id,
  title,
  goal: 'Xin nghỉ và bàn giao.',
  sentences: [
    { english: 'I need Friday off.', meaning: 'Mình nghỉ thứ Sáu.' },
    { english: 'Lan will cover.', meaning: 'Lan làm thay.' },
    { english: 'See you Monday.', meaning: 'Hẹn thứ Hai.' },
  ],
  tasks: ['Xin nghỉ', 'Bàn giao'],
});

/** A backend that keeps written lessons, and records the goals it was given. */
function backendKeepsLessons(titles: readonly string[] = []) {
  let lessons = titles.map((title) => written(ID, title));
  const goals: string[] = [];
  backend.use(
    http.get('/api/lessons/mine', () => HttpResponse.json({ lessons })),
    http.post('/api/lessons/mine', async ({ request }) => {
      const { goal } = (await request.json()) as { goal: string };
      goals.push(goal);
      const lesson = written(ID, `Bài về ${goal}`);
      lessons = [lesson, ...lessons];
      return HttpResponse.json(lesson, { status: 201 });
    }),
    http.delete('/api/lessons/mine/:id', () => {
      lessons = [];
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return { goals };
}

async function openPath(): Promise<HTMLElement> {
  browserIsSignedInAs(ADA, PASSWORD);
  renderApp('/lessons');
  return screen.findByRole('region', { name: 'Bài của tôi' });
}

describe('Bài của tôi', () => {
  it('writes a lesson for the goal typed and shows its sentences', async () => {
    const server = backendKeepsLessons();
    const mine = await openPath();

    await userEvent.type(
      within(mine).getByRole('textbox', { name: 'Bạn muốn học gì?' }),
      'nghỉ phép',
    );
    await userEvent.click(
      within(mine).getByRole('button', { name: 'Soạn bài' }),
    );

    const card = await within(mine).findByRole('listitem', {
      name: 'Bài về nghỉ phép',
    });
    expect(within(card).getByText('I need Friday off.')).toBeVisible();
    expect(server.goals).toEqual(['nghỉ phép']);
  });

  it('deletes a lesson', async () => {
    backendKeepsLessons(['Bài cũ']);
    const mine = await openPath();

    await userEvent.click(
      await within(mine).findByRole('button', { name: 'Xoá Bài cũ' }),
    );

    await vi.waitFor(() => {
      expect(within(mine).queryByRole('listitem')).toBeNull();
    });
  });

  it('says so when a lesson cannot be written', async () => {
    backendKeepsLessons();
    backend.use(
      http.post('/api/lessons/mine', () =>
        HttpResponse.json({}, { status: 502 }),
      ),
    );
    const mine = await openPath();

    await userEvent.click(
      within(mine).getByRole('button', { name: 'Soạn bài' }),
    );

    expect(
      await within(mine).findByText('Không soạn được bài. Hãy thử lại sau.'),
    ).toBeVisible();
  });

  it('starts a written lesson', async () => {
    backendKeepsLessons(['Bài cũ']);
    const mine = await openPath();

    await userEvent.click(
      await within(mine).findByRole('link', { name: 'Học bài này' }),
    );
    expect(await screen.findByText('Bài: Bài cũ')).toBeVisible();
    await userEvent.click(await startButton());

    await vi.waitFor(() => {
      expect(roomTokenLessons()).toEqual([ID]);
    });
  });

  it('waits with Bắt đầu until a written lesson in the address has loaded', async () => {
    const answers: ((response: Response) => void)[] = [];
    backend.use(
      http.get(
        '/api/lessons/mine',
        () =>
          new Promise<Response>((resolve) => {
            answers.push(resolve);
          }),
      ),
    );
    browserIsSignedInAs(ADA, PASSWORD);
    renderApp(`/?lesson=${ID}`);
    await screen.findByRole('button', { name: 'Nói chuyện tự do' });
    await vi.waitFor(() => {
      expect(answers).toHaveLength(1);
    });

    expect(screen.getByRole('button', { name: 'Bắt đầu' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    answers[0]?.(HttpResponse.json({}, { status: 500 }));
    // Without it, the next lesson of the path is the one to start.
    expect(await screen.findByText(/^Bài tiếp theo/)).toBeVisible();
    expect(await startButton()).toBeVisible();
  });
});
