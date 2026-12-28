import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { LearnerItemView } from '@open-lang/shared';
import { PASSWORD, renderApp } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { backend } from './backend';

const ADA = 'ada@example.test';

const item = (
  english: string,
  group: LearnerItemView['group'],
): LearnerItemView => ({
  english,
  meaning: `Nghĩa của ${english}`,
  group,
  dueAt: '2026-12-28T00:00:00.000Z',
});

function backendHasItems(items: LearnerItemView[]): void {
  backend.use(
    http.get('/api/learner/items', () => HttpResponse.json({ items })),
  );
}

describe('Đã học page', () => {
  it('shows the items in their groups with their meaning', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    backendHasItems([
      item('deadline', 'due'),
      item('follow up', 'learning'),
      item('on track', 'mastered'),
    ]);

    renderApp('/progress');

    for (const [name, english] of [
      ['Đến hạn ôn (1)', 'deadline'],
      ['Đang học (1)', 'follow up'],
      ['Đã thạo (1)', 'on track'],
    ] as const) {
      const group = await screen.findByRole('region', { name });
      expect(within(group).getByText(english)).toBeVisible();
      expect(within(group).getByText(`Nghĩa của ${english}`)).toBeVisible();
    }
  });

  it('leaves out a group with no item', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    backendHasItems([item('deadline', 'due')]);

    renderApp('/progress');

    await screen.findByRole('region', { name: 'Đến hạn ôn (1)' });
    expect(screen.queryByRole('region', { name: /Đã thạo/ })).toBeNull();
  });

  it('says why the page is empty', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    backendHasItems([]);

    renderApp('/progress');

    expect(await screen.findByText('Chưa có gì để ôn.')).toBeVisible();
  });

  it('says so when the items cannot be loaded', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    backend.use(
      http.get('/api/learner/items', () =>
        HttpResponse.json({}, { status: 500 }),
      ),
    );

    renderApp('/progress');

    const message = await screen.findByText('Không tải được. Hãy thử lại sau.');
    // By its text: a toast region of an earlier test leaves an empty alert.
    expect(message.closest('[role="alert"]')).not.toBeNull();
  });

  it('is reached from the nav', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    backendHasItems([]);
    renderApp('/');

    const nav = await screen.findByRole('navigation', { name: 'Chính' });
    await userEvent.click(within(nav).getByRole('link', { name: 'Đã học' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Đã học' }),
    ).toBeVisible();
  });

  it('shows the lessons of each week and what is forgotten most', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    backendHasItems([item('deadline', 'due')]);
    // Monday and Wednesday of one week, and the week before.
    const at = (day: number) => new Date(2026, 11, day, 9).toISOString();
    backend.use(
      http.get('/api/learner/progress', () =>
        HttpResponse.json({
          lessons: [
            { at: at(14), spokenSeconds: 60 },
            { at: at(21), spokenSeconds: 90 },
            { at: at(23), spokenSeconds: null },
          ],
          missed: [{ english: 'follow up', meaning: 'theo dõi', lapses: 3 }],
          level: null,
        }),
      ),
    );

    renderApp('/progress');

    const weeks = await screen.findByRole('region', { name: 'Theo tuần' });
    expect(
      within(weeks)
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual([
      'Tuần 21/12: 2 buổi · nói 2 phút',
      'Tuần 14/12: 1 buổi · nói 1 phút',
    ]);
    const missed = screen.getByRole('region', { name: 'Hay quên' });
    expect(missed).toHaveTextContent('follow up');
    expect(missed).toHaveTextContent('quên 3 lần');
  });
});
