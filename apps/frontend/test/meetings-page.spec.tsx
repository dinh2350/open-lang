import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { PASSWORD, renderApp } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { backend } from './backend';
import { browserHasAudio } from './fake-audio';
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

  it('takes what is filled in, and starts with the language of the last talk', async () => {
    const server = backendHasMeeting({
      meeting: meetingOf({ kind: 'interpret', language: 'ko' }),
    });
    openMeetings();
    await screen.findByRole('link', { name: 'Báo giá' });
    expect(screen.getByRole('radio', { name: 'Tiếng Hàn' })).toBeChecked();

    await userEvent.click(screen.getByRole('radio', { name: 'Tiếng Nhật' }));
    await userEvent.type(screen.getByLabelText(/^Bối cảnh/), 'Khách Nhật');
    await userEvent.type(screen.getByLabelText(/^Tên riêng/), 'Linh{Enter}');
    await userEvent.click(
      screen.getByRole('button', { name: 'Bắt đầu phiên dịch' }),
    );

    await waitFor(() => {
      expect(server.state.created).toEqual([
        {
          kind: 'interpret',
          title: 'Phiên dịch tiếng Nhật',
          language: 'ja',
          context: 'Khách Nhật',
          terms: 'Linh',
        },
      ]);
    });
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

  it('brings in the older ones when asked', async () => {
    backendHasMeeting();
    backend.use(
      http.get('/api/meetings', ({ request }) => {
        const { searchParams } = new URL(request.url);
        expect(searchParams.get('kind')).toBe('interpret');
        const isFirst = searchParams.get('before') === null;
        return HttpResponse.json({
          interpreter: 'fake',
          meetings: [
            meetingOf({
              id: isFirst ? MEETING_ID : MEETING_ID.replace('0197', '0196'),
              kind: 'interpret',
              title: isFirst ? 'Buổi mới' : 'Buổi cũ',
            }),
          ],
          ...(isFirst && { next: MEETING_ID }),
        });
      }),
    );
    openMeetings();
    await screen.findByRole('link', { name: 'Buổi mới' });

    await userEvent.click(screen.getByRole('button', { name: 'Xem thêm' }));

    expect(await screen.findByRole('link', { name: 'Buổi cũ' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Buổi mới' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Xem thêm' })).toBeNull();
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
  it('starts to listen with one press, and not again on a reload', async () => {
    browserHasAudio();
    const server = backendHasMeeting();
    openMeetings('/meetings');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Bắt đầu ghi' }),
    );

    expect(await screen.findByText('Đang nghe')).toBeVisible();
    expect(server.state.created).toEqual([{ kind: 'notes' }]);
    expect(
      server.calls.filter((call) => call === 'POST /interpreter'),
    ).toHaveLength(1);
  });

  it('calls a Meeting without a name by what it is', async () => {
    backendHasMeeting({ meeting: meetingOf({ title: '' }) });
    openMeetings('/meetings');

    expect(
      await screen.findByRole('link', { name: 'Cuộc họp chưa đặt tên' }),
    ).toBeVisible();
  });

  it('shows how it works until there is a Meeting', async () => {
    backendHasMeeting();
    openMeetings('/meetings');

    expect(
      await screen.findByRole('list', { name: 'Cách dùng' }),
    ).toBeVisible();
  });

  it('says when the Meeting cannot be made', async () => {
    backendHasMeeting().broken.add('POST /');
    openMeetings('/meetings');

    await userEvent.click(
      await screen.findByRole('button', { name: 'Bắt đầu ghi' }),
    );

    expect(
      await screen.findByText('Chưa bắt đầu được. Hãy thử lại.'),
    ).toBeVisible();
  });

  it.each([
    [{}, 'Đang ghi dở'],
    [
      { endedAt: '2027-01-01T03:00:00.000Z', minutesStatus: 'generating' },
      'AI đang viết',
    ],
    [
      { endedAt: '2027-01-01T03:00:00.000Z', minutesStatus: 'failed' },
      'Chưa có Bản AI',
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
      await screen.findByText('Tính năng này chưa được bật trên máy chủ này.'),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Bắt đầu ghi' }),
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
