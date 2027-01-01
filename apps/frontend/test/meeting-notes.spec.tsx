import type { MeetingDetail } from '@open-lang/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { editedPoints } from '@/meetings/minutes-editor';
import { minutesText } from '@/meetings/minutes-text';
import { PASSWORD, renderApp } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { backend } from './backend';
import { browserHasAudio } from './fake-audio';
import { browserHasDialogs } from './fake-dialog';
import {
  backendHasMeeting,
  heardLine,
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
    lines: [heardLine()],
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
  it("tells the Member's words from the AI's, and shows what was said for a point", async () => {
    const { user } = openNotes();
    const section = within(await part('Giá'));
    const [mine, added] = section.getAllByRole('listitem');
    expect(mine).toHaveAttribute('data-mine', 'true');
    expect(added).toHaveAttribute('data-mine', 'false');
    expect(within(mine).queryByRole('button')).toBeNull();

    const source = section.getByRole('button', {
      name: 'Câu gốc của: Khách muốn giảm 3%.',
    });
    await user.click(source);
    expect(section.getByText(/Khách muốn giảm ba phần trăm/)).toBeVisible();
    await user.click(source);
    expect(section.queryByText(/Khách muốn giảm ba phần trăm/)).toBeNull();
  });

  it('shows what the Member wrote, the AI version and what was said, in turn', async () => {
    const { server, user } = openNotes({ notes: 'hỏi giá' });
    await part('Giá');

    await user.click(screen.getByRole('button', { name: 'Của tôi' }));
    expect(screen.queryByRole('region', { name: 'Giá' })).toBeNull();
    await user.type(screen.getByLabelText(/^Ghi chú của bạn/), ' ship');
    await user.click(screen.getByRole('button', { name: 'Lời đã nói' }));

    expect(screen.getByText('Khách muốn giảm ba phần trăm.')).toBeVisible();
    await waitFor(() => {
      expect(server.state.meeting?.notes).toBe('hỏi giá ship');
    });
  });

  it('says when the notes are not saved', async () => {
    const { server, user } = openNotes();
    server.broken.add('PATCH');
    await user.click(await screen.findByRole('button', { name: 'Của tôi' }));

    await user.type(screen.getByLabelText(/^Ghi chú của bạn/), 'giá');
    await user.tab();

    expect(await screen.findByText(/^Chưa lưu được ghi chú/)).toBeVisible();
  });

  it('shows an interpreted talk with its two sides', async () => {
    openNotes({ kind: 'interpret', language: 'en', lines: [lineOf()] });

    await userEvent.click(
      await screen.findByRole('button', { name: 'Lời đã nói' }),
    );

    expect(screen.getByText('Khách')).toBeVisible();
    expect(screen.getByText('Ba phần trăm nhé.')).toBeVisible();
    expect(screen.getByText(/Khách nói tiếng Anh/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Của tôi' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ghi tiếp' })).toBeNull();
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

  it('opens the email to the customer in the mail app', async () => {
    openNotes();

    expect(
      await screen.findByRole('link', { name: 'Mở trong app email' }),
    ).toHaveAttribute(
      'href',
      'mailto:?subject=Contract&body=Hi%20John%2C%0AThank%20you.',
    );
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

  it('says so when nobody has a task and there is nothing to send', async () => {
    openNotes({ minutes: { ...MINUTES, tasks: [], email: null } });

    expect(await part('Việc cần làm')).toHaveTextContent('Không ai nhận việc');
    expect(screen.queryByRole('region', { name: 'Email gửi đi' })).toBeNull();
  });

  it('copies the minutes and the email', async () => {
    const { user } = openNotes();

    await user.click(await screen.findByRole('button', { name: 'Chép email' }));
    expect(await navigator.clipboard.readText()).toBe(
      'Contract\n\nHi John,\nThank you.',
    );
    await user.click(screen.getByRole('button', { name: 'Chép' }));
    expect(await navigator.clipboard.readText()).toContain(
      'Việc cần làm\n- Gửi hợp đồng (Ai làm: Bạn · Hạn: thứ tư)\n- Xem lại',
    );
    expect(
      await screen.findAllByRole('button', { name: 'Đã chép' }),
    ).toHaveLength(2);
  });

  it('answers each question, keeps the answers, and puts them away', async () => {
    const { server, user } = openNotes();
    await user.click(
      await screen.findByRole('button', { name: 'Tôi cần làm gì?' }),
    );
    expect(await screen.findByText('Trước thứ tư.')).toBeVisible();

    const field = screen.getByRole('textbox', { name: 'Hỏi AI về cuộc họp' });
    await user.type(field, 'Khi nào?{Enter}');
    await waitFor(() => {
      expect(screen.getAllByText('Trước thứ tư.')).toHaveLength(2);
    });
    expect(field).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Đóng' }));
    expect(screen.getByRole('log', { hidden: true })).not.toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Xem câu trả lời' }));
    expect(screen.getByRole('log')).toBeVisible();

    server.broken.add('POST /ask');
    await user.type(field, 'Ai?{Enter}');
    expect(
      await screen.findByText('Chưa trả lời được. Hãy hỏi lại.'),
    ).toBeVisible();
    expect(field).toHaveValue('Ai?');
  });

  it('lets the Member put the AI version right, and add to it', async () => {
    const { server, user } = openNotes();
    await user.click(await screen.findByRole('button', { name: 'Sửa' }));
    const type = async (name: string, text: string) => {
      const field = screen.getByRole('textbox', { name });
      await user.clear(field);
      await user.type(field, text);
    };

    await type('Tên cuộc họp', 'Giá tháng 3');
    await type('Mục 1', 'Giá bán');
    await type(
      'Các ý của mục 1, mỗi dòng một ý',
      'khách chê giá cao\nKhách muốn giảm 5%.',
    );
    await user.click(screen.getByRole('button', { name: 'Thêm mục' }));
    await type('Các ý của mục 2, mỗi dòng một ý', '- giao hàng');
    await type('Việc 1: ai làm', 'Nam');
    await user.click(screen.getByRole('button', { name: 'Bỏ việc 2' }));
    await user.click(screen.getByRole('button', { name: 'Thêm việc' }));
    await type('Việc 2', 'Gọi John');
    await type('Việc 2: hạn', 'mai');
    server.broken.add('PUT /minutes');
    await user.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText(/^Chưa lưu được/)).toBeVisible();
    server.broken.clear();
    await user.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Giá tháng 3' }),
    ).toBeVisible();
    expect(server.state.meeting?.minutes).toMatchObject({
      summary: MINUTES.summary,
      sections: [
        {
          heading: 'Giá bán',
          points: [
            { text: 'khách chê giá cao', isMine: true },
            {
              text: 'Khách muốn giảm 5%.',
              isMine: true,
              lineIds: [heardLine().id],
            },
          ],
        },
        { heading: 'Khác', points: [{ text: 'giao hàng', isMine: true }] },
      ],
      tasks: [
        { id: 'task-1', isMine: false, owner: 'Nam', due: 'thứ tư' },
        { text: 'Gọi John', isMine: true, owner: null, due: 'mai' },
      ],
    });
  });

  it('leaves the AI version alone when the Member thinks better of it', async () => {
    const { server, user } = openNotes();
    await user.click(await screen.findByRole('button', { name: 'Sửa' }));
    await user.click(screen.getByRole('button', { name: 'Thôi' }));

    expect(await part('Giá')).toBeVisible();
    expect(server.calls).not.toContain('PUT /minutes');
  });

  it('has the AI write again from newer notes, after asking', async () => {
    browserHasDialogs();
    const { server, user } = openNotes();
    await user.click(await screen.findByRole('button', { name: 'Của tôi' }));
    await user.type(screen.getByLabelText(/^Ghi chú của bạn/), 'giá');
    await user.click(screen.getByRole('button', { name: 'Bản AI' }));

    await user.click(screen.getByRole('button', { name: 'Viết lại' }));
    expect(server.calls).not.toContain('POST /minutes');
    server.broken.add('POST /minutes');
    await user.click(screen.getByRole('button', { name: 'Viết lại từ đầu' }));
    expect(await screen.findByText(/^Chưa viết lại được/)).toBeVisible();
    server.broken.clear();
    await user.click(screen.getByRole('button', { name: 'Viết lại' }));
    await user.click(screen.getByRole('button', { name: 'Viết lại từ đầu' }));

    await waitFor(() => {
      expect(screen.queryByText(/^Chưa viết lại được/)).toBeNull();
    });
    expect(server.calls.indexOf('PATCH')).toBeLessThan(
      server.calls.indexOf('POST /minutes'),
    );
  });

  it('goes back to listen when the Meeting was not over', async () => {
    browserHasAudio();
    browserHasDialogs();
    const { server, user } = openNotes();

    await user.click(await screen.findByRole('button', { name: 'Ghi tiếp' }));
    server.broken.add('POST /resume');
    await user.click(
      screen.getByRole('button', { name: 'Mở mic và ghi tiếp' }),
    );
    expect(await screen.findByText(/^Chưa ghi tiếp được/)).toBeVisible();
    server.broken.clear();
    await user.click(screen.getByRole('button', { name: 'Ghi tiếp' }));
    await user.click(
      screen.getByRole('button', { name: 'Mở mic và ghi tiếp' }),
    );

    expect(await screen.findByText('Đang nghe')).toBeVisible();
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
      name: 'Soạn bài tiếng Anh',
    });

    await user.click(write);
    expect(await screen.findByText(/^Chưa soạn được bài/)).toBeVisible();
    await user.click(write);

    expect(
      await screen.findByRole('link', { name: 'Học bài: Chốt giá' }),
    ).toHaveAttribute('href', '/?lesson=mine-1');
    expect(goals[0]).toBe('Cuộc họp: Báo giá. Hai bên bàn giá.');
  });

  it('offers no English lesson after a talk in another language', async () => {
    openNotes({ kind: 'interpret', language: 'ja', lines: [lineOf()] });

    await part('Giá');

    expect(screen.queryByRole('button', { name: /^Soạn bài/ })).toBeNull();
  });

  it('waits while the AI writes', async () => {
    openNotes({ minutesStatus: 'generating', minutes: null });

    expect(await screen.findByText(/^AI đang viết/)).toBeVisible();
  });

  it('has the AI try again after a failure', async () => {
    const { user } = openNotes({ minutesStatus: 'failed', minutes: null });

    await user.click(
      await screen.findByRole('button', { name: 'Cho AI viết lại' }),
    );

    expect(await part('Giá')).toBeVisible();
  });

  it('says when nothing was said, and goes on without asking', async () => {
    browserHasAudio();
    const { user } = openNotes({
      lines: [],
      minutes: { ...MINUTES, summary: '' },
    });
    expect(await screen.findByText(/chưa có lời nào/)).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Hỏi AI' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Ghi tiếp' }));

    expect(await screen.findByText('Đang nghe')).toBeVisible();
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
      await screen.findByRole('heading', { level: 1, name: 'Ghi chép' }),
    ).toBeVisible();
    expect(server.state.meeting).toBeUndefined();
  });
});

describe('editedPoints', () => {
  const before = MINUTES.sections[0]?.points ?? [];

  it('knows a line left alone wherever it moved, and a new one has no source', () => {
    expect(
      editedPoints('Khách muốn giảm 3%.\n\n • mới\nkhách chê giá cao', before),
    ).toEqual([
      before[1],
      { text: 'mới', isMine: true, lineIds: [] },
      before[0],
    ]);
  });
});

describe('minutesText', () => {
  it('leaves out what there is none of', () => {
    const text = minutesText(
      meetingOf({ title: '', minutes: { ...MINUTES, tasks: [] } }),
    );

    expect(text).toMatch(/^Cuộc họp chưa đặt tên/);
    expect(text).toContain('Giá\n- khách chê giá cao\n- Khách muốn giảm 3%.');
    expect(text).not.toContain('Việc cần làm');
    expect(minutesText(meetingOf())).toBe('');
  });
});
