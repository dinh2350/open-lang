import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PASSWORD, renderApp } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { backendHasMeeting, MEETING_ID, meetingOf } from './meetings-backend';

function openMeetings(path = '/interpret'): void {
  browserIsSignedInAs('ada@example.test', PASSWORD);
  renderApp(path);
}

/** The page the menu says you are on. */
const pageInMenu = () =>
  within(screen.getByRole('navigation', { name: 'Chính' }))
    .getAllByRole('link')
    .find((link) => link.getAttribute('aria-current') === 'page')?.textContent;

describe('Phiên dịch page', () => {
  it('opens the screen between the two sides with one press', async () => {
    const server = backendHasMeeting();
    openMeetings();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Bắt đầu phiên dịch' }),
    );

    expect(
      await screen.findByRole('button', { name: 'Bấm để nói' }),
    ).toBeVisible();
    expect(server.state.created).toEqual([
      {
        kind: 'interpret',
        title: 'Phiên dịch tiếng Anh',
        language: 'en',
        context: '',
        terms: '',
      },
    ]);
  });

  it('stands beside Ghi chép in the menu, and lists only its own kind', async () => {
    backendHasMeeting({ meeting: meetingOf() });
    openMeetings();
    await screen.findByRole('list', { name: 'Cách dùng' });
    expect(screen.queryByRole('link', { name: 'Báo giá' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Họp' })).toBeNull();
    expect(pageInMenu()).toBe('Phiên dịch');

    await userEvent.click(screen.getByRole('link', { name: 'Ghi chép' }));

    expect(await screen.findByRole('link', { name: 'Báo giá' })).toBeVisible();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Ghi chép' }),
    ).toBeVisible();
    expect(pageInMenu()).toBe('Ghi chép');
  });

  it('stays lit in the menu after a talk', async () => {
    backendHasMeeting({
      meeting: meetingOf({
        kind: 'interpret',
        endedAt: '2027-01-01T03:00:00.000Z',
      }),
    });
    openMeetings();

    await userEvent.click(await screen.findByRole('link', { name: 'Báo giá' }));

    await screen.findByRole('heading', { level: 1, name: 'Báo giá' });
    expect(pageInMenu()).toBe('Phiên dịch');
  });

  it.each([
    [{}, 'Đang dịch'],
    [{ endedAt: '2027-01-01T03:00:00.000Z' }, undefined],
  ])('lists a talk with where it is: %o', async (state, badge) => {
    backendHasMeeting({ meeting: meetingOf({ kind: 'interpret', ...state }) });
    openMeetings();

    const row = (await screen.findByRole('link', { name: 'Báo giá' })).closest(
      'li',
    );
    expect(row?.querySelector('.astryx-badge')?.textContent).toBe(badge);
  });
});

describe('Ghi chép page', () => {
  it('prepares a Meeting and opens its room', async () => {
    const server = backendHasMeeting();
    openMeetings('/meetings');
    const enter = await screen.findByRole('button', { name: 'Vào phòng họp' });
    await userEvent.click(screen.getByRole('radio', { name: 'Tiếng Nhật' }));
    await userEvent.type(screen.getByLabelText(/^Họp về việc gì/), 'Báo giá');
    await userEvent.type(screen.getByLabelText(/^Bối cảnh/), 'Khách Mỹ');
    await userEvent.type(screen.getByLabelText(/^Tên riêng/), 'Linh');
    await userEvent.click(enter);

    expect(
      await screen.findByRole('heading', { name: 'Xin phép khách trước' }),
    ).toBeVisible();
    expect(server.state.created).toEqual([
      {
        kind: 'notes',
        title: 'Báo giá',
        language: 'ja',
        context: 'Khách Mỹ',
        terms: 'Linh',
      },
    ]);
  });

  it('opens a room with one press, named after the customer', async () => {
    const server = backendHasMeeting();
    openMeetings('/meetings');

    await userEvent.click(
      await screen.findByRole('button', { name: 'Vào phòng họp' }),
    );

    await screen.findByRole('heading', { name: 'Xin phép khách trước' });
    expect(server.state.created).toEqual([
      {
        kind: 'notes',
        title: 'Họp với khách nói tiếng Anh',
        language: 'en',
        context: '',
        terms: '',
      },
    ]);
  });

  it('starts with the language of the last Meeting', async () => {
    backendHasMeeting({ meeting: meetingOf({ language: 'ko' }) });
    openMeetings('/meetings');

    await screen.findByRole('link', { name: 'Báo giá' });

    expect(screen.getByRole('radio', { name: 'Tiếng Hàn' })).toBeChecked();
  });

  it('shows how it works until there is a Meeting', async () => {
    backendHasMeeting();
    openMeetings('/meetings');

    expect(
      await screen.findByRole('list', { name: 'Cách dùng' }),
    ).toBeVisible();
  });

  it('keeps what was typed when the Meeting cannot be made', async () => {
    backendHasMeeting().broken.add('POST /');
    openMeetings('/meetings');
    const title = await screen.findByLabelText(/^Họp về việc gì/);

    await userEvent.type(title, 'Báo giá{Enter}');

    expect(
      await screen.findByText('Chưa bắt đầu được. Hãy thử lại.'),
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
    [
      {
        endedAt: '2027-01-01T03:00:00.000Z',
        minutesStatus: 'ready',
        openTasks: 2,
      },
      'Còn 2 việc',
    ],
  ] as const)('lists a Meeting with where it is: %o', async (state, badge) => {
    backendHasMeeting({ meeting: meetingOf(state) });
    openMeetings('/meetings');

    expect(await screen.findByText(badge)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Báo giá' })).toHaveAttribute(
      'href',
      `/meetings/${MEETING_ID}`,
    );
  });

  it('says when the interpreter is the fake one, or off', async () => {
    backendHasMeeting();
    openMeetings('/meetings');
    expect(await screen.findByText(/^Chế độ thử/)).toBeVisible();
  });

  it('offers no new Meeting while the interpreter is off', async () => {
    backendHasMeeting({ interpreter: 'off' });
    openMeetings('/meetings');

    expect(
      await screen.findByText('Phiên dịch chưa được bật trên máy chủ này.'),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Vào phòng họp' }),
    ).not.toBeInTheDocument();
  });

  it('says when the Meetings cannot be loaded', async () => {
    backendHasMeeting().broken.add('GET /');
    openMeetings('/meetings');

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
