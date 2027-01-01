import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PASSWORD, renderApp } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { backendHasMeeting, MEETING_ID, meetingOf } from './meetings-backend';

function openMeetings(path = '/meetings'): void {
  browserIsSignedInAs('ada@example.test', PASSWORD);
  renderApp(path);
}

describe('Phiên dịch page', () => {
  it('prepares a Meeting and opens its room', async () => {
    const server = backendHasMeeting();
    openMeetings();
    const enter = await screen.findByRole('button', { name: 'Vào phòng họp' });
    expect(enter).toHaveAttribute('aria-disabled', 'true');

    await userEvent.type(screen.getByLabelText('Họp về việc gì?'), 'Báo giá');
    await userEvent.type(screen.getByLabelText(/^Bối cảnh/), 'Khách Mỹ');
    await userEvent.type(screen.getByLabelText(/^Tên riêng/), 'Linh');
    await userEvent.click(enter);

    expect(
      await screen.findByRole('heading', { name: 'Xin phép khách trước' }),
    ).toBeVisible();
    expect(server.state.created).toEqual([
      { title: 'Báo giá', language: 'en', context: 'Khách Mỹ', terms: 'Linh' },
    ]);
  });

  it('keeps what was typed when the Meeting cannot be made', async () => {
    backendHasMeeting().broken.add('POST /');
    openMeetings();
    const title = await screen.findByLabelText('Họp về việc gì?');

    await userEvent.type(title, 'Báo giá{Enter}');

    expect(
      await screen.findByText('Chưa tạo được cuộc họp. Hãy thử lại.'),
    ).toBeVisible();
    expect(title).toHaveValue('Báo giá');
  });

  it.each([
    [{}, 'Đang họp'],
    [
      { endedAt: '2027-01-01T03:00:00.000Z', minutesStatus: 'generating' },
      'Đang viết biên bản',
    ],
    [
      { endedAt: '2027-01-01T03:00:00.000Z', minutesStatus: 'failed' },
      'Chưa có biên bản',
    ],
  ] as const)('lists a Meeting with where it is: %o', async (state, badge) => {
    backendHasMeeting({ meeting: meetingOf(state) });
    openMeetings();

    expect(await screen.findByText(badge)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Báo giá' })).toHaveAttribute(
      'href',
      `/meetings/${MEETING_ID}`,
    );
  });

  it('says when the interpreter is the fake one, or off', async () => {
    backendHasMeeting();
    openMeetings();
    expect(await screen.findByText(/^Chế độ thử/)).toBeVisible();
  });

  it('offers no new Meeting while the interpreter is off', async () => {
    backendHasMeeting({ interpreter: 'off' });
    openMeetings();

    expect(
      await screen.findByText('Phiên dịch chưa được bật trên máy chủ này.'),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Vào phòng họp' }),
    ).not.toBeInTheDocument();
  });

  it('says when the Meetings cannot be loaded', async () => {
    backendHasMeeting().broken.add('GET /');
    openMeetings();

    expect(
      await screen.findByText('Không tải được các cuộc họp. Hãy thử lại sau.'),
    ).toBeVisible();
  });
});

describe('The page of one Meeting', () => {
  it('says when there is none', async () => {
    backendHasMeeting();
    openMeetings(`/meetings/${MEETING_ID}`);

    expect(await screen.findByText('Không có cuộc họp này.')).toBeVisible();
  });

  it('says when it cannot be loaded', async () => {
    backendHasMeeting({ meeting: meetingOf() }).broken.add('GET');
    openMeetings(`/meetings/${MEETING_ID}`);

    expect(
      await screen.findByText('Không tải được cuộc họp. Hãy thử lại sau.'),
    ).toBeVisible();
  });
});
