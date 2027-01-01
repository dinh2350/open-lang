import type { MeetingDetail } from '@open-lang/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { minutesText } from '@/meetings/minutes-text';
import { PASSWORD, renderApp } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { backend } from './backend';
import { browserHasDialogs } from './fake-dialog';
import {
  backendHasMeeting,
  lineOf,
  MEETING_ID,
  meetingOf,
  MINUTES,
} from './meetings-backend';

const ended = (overrides: Partial<MeetingDetail> = {}) =>
  meetingOf({
    endedAt: '2027-01-01T03:00:00.000Z',
    minutesStatus: 'ready',
    minutes: MINUTES,
    lines: [lineOf()],
    ...overrides,
  });

function openNotes(overrides: Partial<MeetingDetail> = {}) {
  const server = backendHasMeeting({ meeting: ended(overrides) });
  const user = userEvent.setup();
  browserIsSignedInAs('ada@example.test', PASSWORD);
  renderApp(`/meetings/${MEETING_ID}`);
  return { server, user };
}

const part = (name: string) => screen.findByRole('region', { name });

describe('The notes of a Meeting', () => {
  it('shows each part, and the line a point comes from', async () => {
    openNotes({ notes: 'nhớ hỏi giá' });

    expect(await part('Tóm tắt')).toHaveTextContent('Hai bên bàn giá.');
    expect(await part('Ý chính')).toHaveTextContent('Khách chê giá cao.');
    expect(await part('Còn bỏ ngỏ')).toHaveTextContent('Ngày giao hàng?');
    expect(await part('Ghi chú của bạn')).toHaveTextContent('nhớ hỏi giá');
    expect(await part('Email gửi khách')).toHaveTextContent('Contract');
    const source = within(await part('Đã quyết định')).getByRole('link');
    const line = within(await part('Toàn bộ lời đã nói')).getByRole('listitem');
    expect(source).toHaveAttribute('href', `#${line.id}`);
  });

  it('shows who does a task and by when, and ticks it off', async () => {
    const { server, user } = openNotes();
    const tasks = within(await part('Việc cần làm'));
    expect(tasks.getByText('Bạn')).toBeVisible();
    expect(tasks.getByText('Hạn: thứ tư')).toBeVisible();
    expect(tasks.getByText('Chưa rõ ai làm')).toBeVisible();
    expect(tasks.getByText('Chưa có hạn')).toBeVisible();
    expect(tasks.getByText('Xong 0/2')).toBeVisible();

    await user.click(tasks.getByRole('checkbox', { name: /^Gửi hợp đồng/ }));

    await waitFor(() => {
      expect(server.state.meeting?.doneTasks).toEqual(['task-1']);
    });
    expect(
      tasks.getByRole('checkbox', { name: /^Gửi hợp đồng/ }),
    ).toBeChecked();
    expect(tasks.getByText('Xong 1/2')).toBeVisible();
  });

  it("puts the Member's own tasks first", async () => {
    openNotes({
      minutes: { ...MINUTES, tasks: MINUTES.tasks.toReversed() },
    });

    const [first] = within(await part('Việc cần làm')).getAllByRole('listitem');

    expect(first).toHaveTextContent('Gửi hợp đồng');
  });

  it('turns to what was said when a point is traced to it', async () => {
    const { user } = openNotes();
    const said = await screen.findByRole('button', { name: 'Lời đã nói (1)' });
    const minutes = screen.getByRole('button', { name: 'Biên bản' });
    expect(minutes).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(await part('Đã quyết định')).getByRole('link'));
    expect(said).toHaveAttribute('aria-pressed', 'true');

    await user.click(minutes);
    expect(minutes).toHaveAttribute('aria-pressed', 'true');
    await user.click(said);
    expect(said).toHaveAttribute('aria-pressed', 'true');
  });

  it('opens the email to the customer in the mail app', async () => {
    openNotes();

    expect(
      await screen.findByRole('link', { name: 'Mở trong app email' }),
    ).toHaveAttribute(
      'href',
      'mailto:?subject=Contract&body=Hi%20John%2C%0AThank%20you.',
    );
  });

  it('asks a suggested question with one press', async () => {
    const { user } = openNotes();

    await user.click(
      await screen.findByRole('button', { name: 'Tôi đã hứa những gì?' }),
    );

    expect(await screen.findByText('Trước thứ tư.')).toBeVisible();
  });

  it('shows each tick at once, before the backend has it', async () => {
    openNotes();
    await screen.findAllByRole('checkbox');
    const all = screen.getAllByRole('checkbox');

    for (const checkbox of all) {
      fireEvent.click(checkbox);
      expect(checkbox).toBeChecked();
    }

    expect(all).toHaveLength(2);
    for (const checkbox of all) expect(checkbox).toBeChecked();
  });

  it('says when a tick is not saved', async () => {
    const { server, user } = openNotes();
    server.broken.add('PATCH /tasks');

    await user.click(await screen.findByRole('checkbox', { name: /^Gửi/ }));

    expect(
      await screen.findByText('Chưa lưu được. Hãy đánh dấu lại.'),
    ).toBeVisible();
    expect(screen.getByRole('checkbox', { name: /^Gửi/ })).not.toBeChecked();
  });

  it('says so when nothing was decided and nobody has a task', async () => {
    openNotes({
      minutes: {
        ...MINUTES,
        tasks: [],
        decisions: [],
        openQuestions: [],
        email: null,
      },
    });

    expect(await part('Việc cần làm')).toHaveTextContent('Không ai nhận việc');
    expect(await part('Đã quyết định')).toHaveTextContent('Chưa chốt điều gì.');
    expect(screen.queryByRole('region', { name: 'Còn bỏ ngỏ' })).toBeNull();
    expect(
      screen.queryByRole('region', { name: 'Email gửi khách' }),
    ).toBeNull();
  });

  it('copies the minutes and the email', async () => {
    const { user } = openNotes();

    await user.click(await screen.findByRole('button', { name: 'Chép email' }));
    expect(await navigator.clipboard.readText()).toBe(
      'Contract\n\nHi John,\nThank you.',
    );
    await user.click(screen.getByRole('button', { name: 'Chép biên bản' }));
    expect(await navigator.clipboard.readText()).toContain(
      'Việc cần làm\n- Gửi hợp đồng (Ai làm: Bạn · Hạn: thứ tư)',
    );
    expect(
      await screen.findAllByRole('button', { name: 'Đã chép' }),
    ).toHaveLength(2);
  });

  it('answers a question, or says it cannot', async () => {
    const { server, user } = openNotes();
    const field = await screen.findByRole('textbox', { name: 'Câu hỏi' });

    await user.type(field, 'Khi nào?{Enter}');
    expect(await screen.findByText('Trước thứ tư.')).toBeVisible();

    server.broken.add('POST /ask');
    await user.type(field, '{Enter}');
    expect(
      await screen.findByText('Chưa trả lời được. Hãy hỏi lại.'),
    ).toBeVisible();
  });

  it('has a lesson written from the Meeting', async () => {
    const goals: string[] = [];
    backend.use(
      http.post('/api/lessons/mine', async ({ request }) => {
        goals.push(((await request.json()) as { goal: string }).goal);
        return goals.length === 1
          ? new HttpResponse(null, { status: 409 })
          : HttpResponse.json(
              {
                id: 'mine-1',
                title: 'Chốt giá',
                goal: 'Chốt giá với khách.',
                sentences: Array.from({ length: 3 }, () => ({
                  english: 'Deal.',
                  meaning: 'Chốt.',
                })),
                tasks: ['Một', 'Hai'],
              },
              { status: 201 },
            );
      }),
    );
    const { user } = openNotes();
    const write = await screen.findByRole('button', {
      name: 'Soạn bài tiếng Anh từ cuộc họp',
    });

    await user.click(write);
    expect(await screen.findByText(/^Chưa soạn được bài/)).toBeVisible();
    await user.click(write);

    expect(
      await screen.findByRole('link', { name: 'Học bài: Chốt giá' }),
    ).toHaveAttribute('href', '/?lesson=mine-1');
    expect(goals[0]).toBe('Họp với khách: Báo giá. Hai bên bàn giá.');
  });

  it('offers an English lesson only after a Meeting in English', async () => {
    openNotes({ language: 'ja' });

    await part('Tóm tắt');

    expect(screen.queryByRole('button', { name: /^Soạn bài/ })).toBeNull();
  });

  it('waits while the minutes are written', async () => {
    openNotes({ minutesStatus: 'generating', minutes: null });

    expect(await screen.findByText(/^Đang viết biên bản/)).toBeVisible();
    expect(screen.getByText('Ba phần trăm nhé.')).toBeVisible();
  });

  it('writes failed minutes again', async () => {
    const { user } = openNotes({ minutesStatus: 'failed', minutes: null });

    await user.click(
      await screen.findByRole('button', { name: 'Viết lại biên bản' }),
    );

    expect(await part('Tóm tắt')).toBeVisible();
  });

  it('says when nothing was said', async () => {
    openNotes({ lines: [], minutes: { ...MINUTES, summary: '' } });

    expect(await screen.findByText(/chưa có lời nào/)).toBeVisible();
    expect(
      screen.queryByRole('region', { name: 'Hỏi về cuộc họp' }),
    ).toBeNull();
  });

  it('deletes the Meeting only after asking', async () => {
    browserHasDialogs();
    const { server, user } = openNotes();
    await user.click(
      await screen.findByRole('button', { name: 'Xoá cuộc họp' }),
    );
    expect(server.state.meeting).toBeDefined();

    server.broken.add('DELETE');
    await user.click(screen.getByRole('button', { name: 'Xoá hẳn' }));
    expect(
      await screen.findByText('Chưa xoá được. Hãy thử lại.'),
    ).toBeVisible();

    server.broken.clear();
    await user.click(screen.getByRole('button', { name: 'Xoá cuộc họp' }));
    await user.click(screen.getByRole('button', { name: 'Xoá hẳn' }));

    expect(
      await screen.findByRole('heading', { name: 'Phiên dịch cuộc họp' }),
    ).toBeVisible();
    expect(server.state.meeting).toBeUndefined();
  });
});

describe('minutesText', () => {
  it('leaves out the parts with nothing in them', () => {
    const text = minutesText(
      meetingOf({
        minutes: { ...MINUTES, tasks: [], keyPoints: [], openQuestions: [] },
      }),
    );

    expect(text).toContain('Đã quyết định\n- Giá tăng 3%.');
    expect(text).not.toMatch(/Việc cần làm|Ý chính|Còn bỏ ngỏ/);
    expect(minutesText(meetingOf())).toBe('');
  });
});
