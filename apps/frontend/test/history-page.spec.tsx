import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { PASSWORD, renderApp } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { backend } from './backend';
import {
  backendHasConversation,
  backendHasNotes,
  conversationRequestAuthorizations,
  noteOf,
  reportOf,
  summaryOf,
} from './conversations-backend';

const ADA = 'ada@example.test';

describe('HistoryPage', () => {
  it('lists past Conversations, newest first', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    backendHasConversation(
      summaryOf('conversation-1', {
        createdAt: '2026-11-21T12:00:00.000Z',
        durationSeconds: 300,
        reportStatus: 'ready',
      }),
    );
    backendHasConversation(
      summaryOf('conversation-2', {
        createdAt: '2026-11-23T12:00:00.000Z',
        durationSeconds: 754,
        reportStatus: 'generating',
        lessonId: 'a-lesson-of-a-path',
        lessonTitle: 'Gặp lần đầu',
      }),
    );
    backendHasConversation(
      summaryOf('conversation-3', {
        createdAt: '2026-11-22T12:00:00.000Z',
        durationSeconds: null,
        lessonId: 'mine-2f1f5a0e-6f0b-4a3e-9d58-0a5d0c1f7a11',
        reportStatus: null,
      }),
    );

    renderApp('/conversations');

    expect(
      await screen.findByRole('heading', { name: 'Lịch sử học' }),
    ).toBeVisible();
    const rows = within(await screen.findByRole('table')).getAllByRole('row');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Buổi họcGhi chúThời lượngBáo cáo',
      'Gặp lần đầu23 thg 11, 2026013 phútĐang tạo',
      'Bài của tôi22 thg 11, 20260—Chưa có',
      'Buổi nói21 thg 11, 202605 phútSẵn sàng',
    ]);
    expect(conversationRequestAuthorizations()).toEqual([
      expect.stringMatching(/^Bearer /),
    ]);
  });

  it('shows note counts under Ghi chú', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    backendHasConversation(
      summaryOf('conversation-1', {
        createdAt: '2026-11-21T12:00:00.000Z',
        noteCount: 12,
      }),
    );
    backendHasConversation(
      summaryOf('conversation-2', {
        createdAt: '2026-11-22T12:00:00.000Z',
        noteCount: 0,
      }),
    );
    backendHasConversation(
      summaryOf('conversation-3', {
        createdAt: '2026-11-23T12:00:00.000Z',
        noteCount: 3,
      }),
    );

    renderApp('/conversations');

    const table = await screen.findByRole('table');
    const header = within(table).getByRole('columnheader', { name: 'Ghi chú' });
    // The icon is decoration: the column is still named by its text alone.
    expect(header.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Buổi học', 'Ghi chú', 'Thời lượng', 'Báo cáo']);
    const counts = within(table)
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[0]?.textContent);
    expect(counts).toEqual(['3', '0', '12']);
  });

  it('has no Tình huống column', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    backendHasConversation(summaryOf('conversation-1', { noteCount: 2 }));

    renderApp('/conversations');

    const table = await screen.findByRole('table');
    expect(
      within(table).queryByRole('columnheader', { name: 'Tình huống' }),
    ).not.toBeInTheDocument();
    expect(within(table).getAllByRole('columnheader')).toHaveLength(4);
  });

  it('names the table, and the region it scrolls in, by its caption', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    backendHasConversation(summaryOf('conversation-1'));

    renderApp('/conversations');

    expect(
      await screen.findByRole('table', {
        name: 'Các buổi học của bạn, mới nhất trước.',
      }),
    ).toBeVisible();
    expect(
      screen.getByRole('group', {
        name: 'Các buổi học của bạn, mới nhất trước.',
      }),
    ).toBeVisible();
  });

  it('shows the empty state', async () => {
    browserIsSignedInAs(ADA, PASSWORD);

    renderApp('/conversations');

    expect(await screen.findByText('Bạn chưa có buổi học nào.')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Học bài đầu tiên' }),
    ).toHaveAttribute('href', '/');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('says so when the history cannot be loaded', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    backend.use(
      http.get(
        '/api/conversations',
        () => new HttpResponse(null, { status: 500 }),
      ),
    );

    renderApp('/conversations');

    expect(
      await screen.findByText('Không tải được lịch sử. Hãy thử lại sau.'),
    ).toBeVisible();
  });

  it('brings in the older ones when asked, and says so when it cannot', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    let isBroken = true;
    backend.use(
      http.get('/api/conversations', ({ request }) => {
        const before = new URL(request.url).searchParams.get('before');
        if (before === null) {
          return HttpResponse.json({
            conversations: [summaryOf('conversation-2')],
            next: 'conversation-2',
          });
        }
        expect(before).toBe('conversation-2');
        return isBroken
          ? new HttpResponse(null, { status: 500 })
          : HttpResponse.json({ conversations: [summaryOf('conversation-1')] });
      }),
    );
    renderApp('/conversations');
    const rows = () => within(screen.getByRole('table')).getAllByRole('link');
    const more = await screen.findByRole('button', { name: 'Xem thêm' });
    expect(rows()).toHaveLength(1);

    await userEvent.click(more);
    expect(
      await screen.findByText('Không tải thêm được. Hãy thử lại.'),
    ).toBeVisible();
    expect(rows()).toHaveLength(1);

    isBroken = false;
    await userEvent.click(screen.getByRole('button', { name: 'Xem thêm' }));
    await expect.poll(() => rows().length).toBe(2);
    expect(screen.queryByRole('button', { name: 'Xem thêm' })).toBeNull();
  });

  it('links each row to its Report', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    backendHasConversation(
      summaryOf('conversation-7', { reportStatus: 'ready' }),
      {
        report: reportOf(),
      },
    );
    backendHasNotes('conversation-7', [noteOf('phrase', 'I went')]);
    renderApp('/conversations');
    const row = (await screen.findByText('Sẵn sàng')).closest('tr');
    expect(row).not.toBeNull();

    await userEvent.click(
      within(row as HTMLElement).getByRole('link', { name: /23/ }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Hôm nay bạn học được gì' }),
    ).toBeVisible();
    expect(await screen.findByText(/13 phút/)).toBeVisible();
    expect(await screen.findByText('I went')).toBeVisible();
  });
});
