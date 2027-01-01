import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PASSWORD, renderApp } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { browserHasAudio } from './fake-audio';
import {
  backendHasMeeting,
  heardLine,
  MEETING_ID,
  meetingOf,
} from './meetings-backend';

const FIRST = 'Chào mọi người, hôm nay mình họp về báo giá cho ABC Trading.';

function openRoom(overrides = {}) {
  const server = backendHasMeeting({
    meeting: meetingOf({ title: '', ...overrides }),
  });
  browserIsSignedInAs('ada@example.test', PASSWORD);
  renderApp(`/meetings/${MEETING_ID}`);
  return server;
}

const press = async (name: string) => {
  await userEvent.click(await screen.findByRole('button', { name }));
};

const notes = () => screen.findByRole('textbox', { name: 'Ghi chú của bạn' });

describe('The room in which the AI only listens', () => {
  beforeEach(() => {
    browserHasAudio();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('writes down what is said beside the notes, and ends with all of it saved', async () => {
    const server = openRoom();
    await userEvent.type(await notes(), 'hỏi giá');
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Tên cuộc họp' }),
      'ABC',
    );
    await press('Bắt đầu nghe');
    await press('Lời đã nói');
    expect(await screen.findByText(FIRST)).toBeVisible();

    await press('Xong');

    expect(await screen.findByRole('region', { name: 'Giá' })).toBeVisible();
    expect(server.state.meeting).toMatchObject({
      title: 'ABC',
      notes: 'hỏi giá',
    });
    expect(server.state.meeting?.lines[0]).toMatchObject({
      original: FIRST,
      speaker: null,
    });
    expect(server.calls.lastIndexOf('PUT /lines')).toBeLessThan(
      server.calls.indexOf('POST /end'),
    );
  });

  it('does not listen after a reload until it is told to', async () => {
    const server = openRoom({ lines: [heardLine()] });

    expect(
      await screen.findByRole('button', { name: 'Nghe tiếp' }),
    ).toBeVisible();
    expect(server.calls).not.toContain('POST /interpreter');
  });

  it('pauses and goes on', async () => {
    const server = openRoom();
    await press('Bắt đầu nghe');

    await press('Tạm dừng');
    expect(screen.getByText('Tạm dừng, mic đã tắt')).toBeVisible();
    await press('Nghe tiếp');

    expect(await screen.findByText('Đang nghe')).toBeVisible();
    expect(
      server.calls.filter((call) => call === 'POST /interpreter'),
    ).toHaveLength(2);
  });

  it('marks the moment in the notes with the last thing said', async () => {
    openRoom({
      lines: [
        heardLine({ original: `Chào chị. ${'Giá cao quá '.repeat(20)}` }),
      ],
      notes: 'ABC',
    });

    await press('Đánh dấu');

    expect((await notes()).textContent).toMatch(
      /^ABC\n★ \d\d:\d\d “Giá cao quá .+…”\n$/,
    );
  });

  it('marks a moment in which nothing was said yet', async () => {
    openRoom();

    await press('Đánh dấu');

    expect((await notes()).textContent).toMatch(/^★ \d\d:\d\d\s*$/);
  });

  it('answers during the Meeting from what was said until now', async () => {
    const server = openRoom();
    await press('Bắt đầu nghe');
    await press('Lời đã nói');
    await screen.findByText(FIRST);

    await press('Tôi vừa lỡ gì?');

    expect(await screen.findByText('Trước thứ tư.')).toBeVisible();
    expect(server.calls.indexOf('PUT /lines')).toBeLessThan(
      server.calls.indexOf('POST /ask'),
    );
  });

  it('answers from what is saved when the newest cannot be', async () => {
    openRoom({ lines: [heardLine()] }).broken.add('PATCH');
    await userEvent.type(await notes(), 'giá');

    await press('Đã chốt gì rồi?');

    expect(await screen.findByText('Trước thứ tư.')).toBeVisible();
  });

  it('offers the way back down to who scrolled up', async () => {
    openRoom({ lines: [heardLine()] });
    await press('Lời đã nói');
    const box = (await screen.findByRole('list', { name: 'Lời đã nói' }))
      .parentElement;
    if (box === null) throw new Error('What was said has no box.');
    Object.defineProperties(box, {
      scrollHeight: { value: 900 },
      clientHeight: { value: 300 },
    });

    fireEvent.scroll(box, { target: { scrollTop: 0 } });
    await press('Câu mới nhất');

    expect(box.scrollTop).toBe(900);
  });

  it('says why when it cannot listen, and lets them try again', async () => {
    const server = openRoom();
    server.broken.add('POST /interpreter');
    await press('Bắt đầu nghe');
    expect(
      await screen.findByText(/^Không nối được với máy chủ/, undefined, {
        timeout: 4000,
      }),
    ).toBeVisible();

    server.broken.clear();
    await press('Nghe tiếp');

    expect(await screen.findByText('Đang nghe')).toBeVisible();
  }, 10_000);

  it('stays when the end fails, and ends on the next press', async () => {
    const server = openRoom({ lines: [heardLine()] });
    server.broken.add('POST /end');
    await press('Xong');
    expect(await screen.findByText(/^Chưa lưu xong/)).toBeVisible();

    server.broken.clear();
    await press('Xong');

    expect(await screen.findByRole('region', { name: 'Giá' })).toBeVisible();
  });

  it('goes back to the list with what was typed saved', async () => {
    const server = openRoom();
    await userEvent.type(await notes(), 'giá');

    await press('Về danh sách, dừng nghe');

    expect(await screen.findByText('Đang ghi dở')).toBeVisible();
    expect(server.state.meeting?.notes).toBe('giá');
  });

  it('warns while what was said is not saved, and saves it later', async () => {
    const server = openRoom();
    server.broken.add('PUT /lines');
    await press('Bắt đầu nghe');
    expect(
      await screen.findByText(/^Chưa lưu được phần mới nhất/, undefined, {
        timeout: 4000,
      }),
    ).toBeVisible();

    server.broken.clear();

    await waitFor(
      () => {
        expect(screen.queryByText(/^Chưa lưu được phần mới nhất/)).toBeNull();
      },
      { timeout: 4000 },
    );
    expect(server.state.meeting?.lines.length).toBeGreaterThan(0);
  }, 10_000);
});
