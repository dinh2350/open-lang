import { screen, within } from '@testing-library/react';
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

const talk = (overrides = {}) =>
  backendHasMeeting({
    meeting: meetingOf({ kind: 'interpret', ...overrides }),
  });

function openRoom(): void {
  browserIsSignedInAs('ada@example.test', PASSWORD);
  renderApp(`/interpret/${MEETING_ID}`);
}

const press = async (name: string) => {
  await userEvent.click(await screen.findByRole('button', { name }));
};

const half = (name: string) => within(screen.getByRole('region', { name }));

describe('The screen between two sides', () => {
  beforeEach(() => {
    browserHasAudio();
    browserHasDialogs();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('asks the customer in their language, and listens to nobody yet', async () => {
    const server = talk();
    openRoom();

    expect(
      await screen.findByText(/^May I use an AI interpreter/),
    ).toBeVisible();
    expect(screen.getByRole('region', { name: 'Phía khách' })).toHaveAttribute(
      'lang',
      'en',
    );
    expect(
      half('Phía khách').getByRole('button', { name: 'Tap to speak' }),
    ).toBeVisible();
    expect(server.calls).not.toContain('POST /interpreter');
  });

  it('takes turns: each side presses, speaks, and presses again', async () => {
    const server = talk();
    openRoom();

    await press('Bấm để nói');
    expect(
      screen.getByRole('button', { name: 'Bấm khi nói xong' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      await half('Phía khách').findByText(
        'The price is fifty thousand dollars.',
      ),
    ).toBeVisible();
    expect(
      half('Phía bạn').getByText('Giá là năm mươi nghìn đô.'),
    ).toBeVisible();

    await press('Tap to speak');
    expect(screen.getByRole('button', { name: 'Bấm để nói' })).toBeVisible();
    expect(
      await half('Phía bạn').findByText('Xin chào, cảm ơn đã gặp chúng tôi.'),
    ).toBeVisible();
    await press('Tap when you finish');

    expect(screen.getByRole('button', { name: 'Tap to speak' })).toBeVisible();
    expect(
      server.calls.filter((call) => call === 'POST /interpreter'),
    ).toHaveLength(1);
  });

  it('listens by itself to both sides, and stops', async () => {
    talk();
    openRoom();

    await press('Tự nghe');
    expect(screen.queryByRole('button', { name: 'Bấm để nói' })).toBeNull();
    expect(half('Phía khách').getByText('Listening…')).toBeVisible();

    await press('Ngừng nghe');
    expect(screen.getByRole('button', { name: 'Bấm để nói' })).toBeVisible();
  });

  it('turns the customer’s half to people on the same side, and the voice off', async () => {
    talk();
    openRoom();

    await press('Cùng chiều');
    expect(screen.getByRole('main')).toHaveAttribute('data-facing', 'false');
    await press('Đối diện');
    expect(screen.getByRole('main')).toHaveAttribute('data-facing', 'true');

    await press('Tắt đọc');
    await press('Đọc to');
    expect(screen.getByRole('button', { name: 'Tắt đọc' })).toBeVisible();
  });

  it('ends with what was said, and writes minutes only when asked', async () => {
    const server = talk({ lines: [lineOf()] });
    openRoom();

    await press('Xong');
    await press('Kết thúc');

    expect(await screen.findByText('Ba phần trăm nhé.')).toBeVisible();
    expect(server.calls).toContain('POST /end');
    expect(server.calls).not.toContain('POST /minutes');

    await press('Viết biên bản');
    expect(
      await screen.findByRole('heading', { name: 'Tóm tắt' }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Viết biên bản' })).toBeNull();
  });

  it('says when the minutes cannot be written', async () => {
    talk({
      lines: [lineOf()],
      endedAt: '2027-01-01T03:00:00.000Z',
    }).broken.add('POST /minutes');
    openRoom();

    await press('Viết biên bản');

    expect(
      await screen.findByText('Chưa viết được biên bản. Hãy thử lại.'),
    ).toBeVisible();
  });

  it('goes on when the Member does not mean to end it', async () => {
    const server = talk({ lines: [lineOf()] });
    openRoom();

    await press('Xong');
    await press('Dịch tiếp');

    expect(screen.getByRole('button', { name: 'Bấm để nói' })).toBeVisible();
    expect(server.calls).not.toContain('POST /end');
  });

  it('keeps nothing of a talk in which nothing was said', async () => {
    const server = talk();
    openRoom();

    await press('Xong');

    expect(
      await screen.findByRole('button', { name: 'Bắt đầu phiên dịch' }),
    ).toBeVisible();
    expect(server.calls).toContain('DELETE');
  });

  it('says why when it cannot connect, and lets them press again', async () => {
    const server = talk();
    server.broken.add('POST /interpreter');
    openRoom();
    await press('Bấm để nói');
    expect(
      await screen.findByText(/^Mất kết nối với phiên dịch/),
    ).toBeVisible();

    server.broken.clear();
    await press('Bấm để nói');

    expect(await screen.findByText('Giá là năm mươi nghìn đô.')).toBeVisible();
    expect(screen.queryByText(/^Mất kết nối với phiên dịch/)).toBeNull();
  });

  it('stays when the end fails, and ends on the next press', async () => {
    const server = talk({ lines: [lineOf()] });
    server.broken.add('POST /end');
    openRoom();
    await press('Xong');
    await press('Kết thúc');
    expect(await screen.findByText(/^Chưa kết thúc được/)).toBeVisible();

    server.broken.clear();
    await press('Xong');
    await press('Kết thúc');

    expect(
      await screen.findByRole('button', { name: 'Viết biên bản' }),
    ).toBeVisible();
  });

  it('warns while what was said is not saved', async () => {
    talk().broken.add('PUT /lines');
    openRoom();

    await press('Bấm để nói');

    expect(
      await screen.findByText(/^Chưa lưu được câu mới nhất/),
    ).toBeVisible();
  });
});
