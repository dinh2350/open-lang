import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PASSWORD, renderApp } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { browserHasAudio } from './fake-audio';
import { browserHasDialogs } from './fake-dialog';
import {
  backendHasMeeting,
  lineOf,
  MEETING_ID,
  meetingOf,
} from './meetings-backend';

const START = 'Khách đã đồng ý, bắt đầu';

function openRoom(): void {
  browserIsSignedInAs('ada@example.test', PASSWORD);
  renderApp(`/meetings/${MEETING_ID}`);
}

const press = async (name: string) => {
  await userEvent.click(await screen.findByRole('button', { name }));
};

const end = async () => {
  await press('Kết thúc');
  await press('Kết thúc và viết biên bản');
};

describe('The room of a Meeting', () => {
  beforeEach(() => {
    browserHasAudio();
    browserHasDialogs();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('shows the customer the consent in their language before the mic opens', async () => {
    const server = backendHasMeeting({ meeting: meetingOf() });
    openRoom();

    const consent = await screen.findByText(/^May I use an AI interpreter/);

    expect(consent).toHaveAttribute('lang', 'en');
    expect(screen.queryByRole('button', { name: 'Kết thúc' })).toBeNull();
    expect(server.calls).not.toContain('POST /interpreter');
  });

  it('shows what is said, then the minutes once it ends, with all of it saved', async () => {
    const server = backendHasMeeting({ meeting: meetingOf() });
    openRoom();
    await press(START);
    expect(await screen.findByText('Giá là năm mươi nghìn đô.')).toBeVisible();

    await press('Ghi chú');
    await userEvent.type(
      screen.getByRole('textbox', { name: /^Ghi chú của bạn/ }),
      'hỏi giá',
    );
    await end();

    expect(
      await screen.findByRole('heading', { name: 'Tóm tắt' }),
    ).toBeVisible();
    expect(server.state.meeting?.notes).toBe('hỏi giá');
    expect(
      server.state.meeting?.lines.map(({ original }) => original),
    ).toContain('Giá là năm mươi nghìn đô.');
    expect(server.calls.indexOf('PUT /lines')).toBeLessThan(
      server.calls.indexOf('POST /end'),
    );
  });

  it('pauses and goes on', async () => {
    const server = backendHasMeeting({ meeting: meetingOf() });
    openRoom();
    await press(START);

    await press('Tạm dừng');
    expect(screen.getByText('Đang tạm dừng, mic đã tắt')).toBeVisible();
    await press('Dịch tiếp');

    expect(await screen.findByText('Đang nghe và dịch')).toBeVisible();
    expect(
      server.calls.filter((call) => call === 'POST /interpreter'),
    ).toHaveLength(2);
  });

  it('comes back to what was said after a reload', async () => {
    backendHasMeeting({ meeting: meetingOf({ lines: [lineOf()] }) });
    openRoom();

    expect(await screen.findByText('Ba phần trăm nhé.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Dịch tiếp' })).toBeVisible();
  });

  it('gives each side a half in its own language', async () => {
    backendHasMeeting({
      meeting: meetingOf({
        lines: [
          lineOf(),
          lineOf({
            id: '0197a3c8-7c1e-7d4e-8a55-0d6f0f3c9b13',
            speaker: 'me',
            original: 'Dạ được.',
            translated: 'Yes, we can.',
          }),
        ],
      }),
    });
    openRoom();

    await press('Đối diện');

    const textsOf = (name: string) =>
      [...screen.getByRole('region', { name }).children].map(
        ({ textContent }) => textContent,
      );
    expect(textsOf('Phía khách')).toEqual([
      'Three percent, please.',
      'Yes, we can.',
    ]);
    expect(textsOf('Phía bạn')).toEqual(['Ba phần trăm nhé.', 'Dạ được.']);
    await press('Song ngữ');
    expect(screen.getByRole('list', { name: 'Lời đã nói' })).toBeVisible();
  });

  it('turns the voice off and on', async () => {
    backendHasMeeting({ meeting: meetingOf({ lines: [lineOf()] }) });
    openRoom();

    await press('Tắt đọc');
    await press('Đọc to');

    expect(screen.getByRole('button', { name: 'Tắt đọc' })).toBeVisible();
  });

  it('says why when the interpreter cannot start, and lets them try again', async () => {
    const server = backendHasMeeting({ meeting: meetingOf() });
    server.broken.add('POST /interpreter');
    openRoom();
    await press(START);
    expect(
      await screen.findByText(/^Không nối được với phiên dịch/),
    ).toBeVisible();

    server.broken.clear();
    await press('Dịch tiếp');

    expect(await screen.findByText('Đang nghe và dịch')).toBeVisible();
  });

  it('stays in the room when the end fails, and ends on the next press', async () => {
    const server = backendHasMeeting({
      meeting: meetingOf({ lines: [lineOf()] }),
    });
    server.broken.add('POST /end');
    openRoom();
    await end();
    expect(await screen.findByText(/^Chưa kết thúc được/)).toBeVisible();

    server.broken.clear();
    await end();

    expect(
      await screen.findByRole('heading', { name: 'Tóm tắt' }),
    ).toBeVisible();
  });

  it('warns while lines are not saved, and saves them later', async () => {
    const server = backendHasMeeting({ meeting: meetingOf() });
    server.broken.add('PUT /lines');
    openRoom();
    await press(START);
    const warning = await screen.findByText(/^Chưa lưu được phần mới nhất/, {
      exact: false,
    });
    expect(warning).toBeVisible();

    server.broken.clear();

    await waitFor(
      () => {
        expect(screen.queryByText(/^Chưa lưu được phần mới nhất/)).toBeNull();
      },
      { timeout: 4000 },
    );
    expect(server.state.meeting?.lines.length).toBeGreaterThan(0);
  }, 10_000);

  it('goes on when the Member does not mean to end it', async () => {
    const server = backendHasMeeting({
      meeting: meetingOf({ lines: [lineOf()] }),
    });
    openRoom();

    await press('Kết thúc');
    await press('Họp tiếp');

    expect(screen.getByRole('button', { name: 'Dịch tiếp' })).toBeVisible();
    expect(server.calls).not.toContain('POST /end');
  });

  it('names its controls as one group', async () => {
    backendHasMeeting({ meeting: meetingOf({ lines: [lineOf()] }) });
    openRoom();

    const controls = await screen.findByRole('group', {
      name: 'Điều khiển cuộc họp',
    });

    expect(within(controls).getAllByRole('button')).toHaveLength(5);
  });
});
