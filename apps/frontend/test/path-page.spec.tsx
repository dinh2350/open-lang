import { learningPath, LESSONS, lessonsOfPath } from '@open-lang/shared';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp, signInAs, PASSWORD } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { roomTokenChoices, roomTokenLessons } from './backend';
import { didLessons, hadLessons, saidAloneOf } from './lessons-backend';
import { createUnconnectedRoom } from './unconnected-room';
import { startButton } from './start-button';

const ADA = 'ada@example.test';
const first = LESSONS[0];

function openPath(): void {
  browserIsSignedInAs(ADA, PASSWORD);
  renderApp('/lessons');
}

const card = (title: string) => screen.findByRole('listitem', { name: title });

/** The row of a lesson, with its topic unfolded. */
async function shownCard(title: string): Promise<HTMLElement> {
  const row = await card(title);
  const topic = row.closest('details');
  if (topic?.open === false) {
    await userEvent.click(within(topic).getByRole('heading', { level: 3 }));
  }
  return row;
}

describe('The office path', () => {
  it('shows the four stages, from basic to advanced', async () => {
    openPath();

    await screen.findByRole('region', { name: 'Chặng 1: Nền tảng' });
    expect(
      screen
        .getAllByRole('heading', { level: 2, name: /^Chặng/ })
        .map(({ textContent }) => textContent),
    ).toEqual([
      'Chặng 1: Nền tảng',
      'Chặng 2: Việc hằng ngày',
      'Chặng 3: Phối hợp',
      'Chặng 4: Tự tin',
    ]);
  });

  it('counts the lessons learned and mastered in a stage', async () => {
    didLessons(['greetings-first-meeting']);

    openPath();

    const stage = await screen.findByRole('region', {
      name: 'Chặng 1: Nền tảng',
    });
    expect(
      await within(stage).findByText('1/18 bài đã học · 1 thành thạo'),
    ).toBeVisible();
  });

  it('opens every topic of a stage', async () => {
    openPath();

    const stage = await screen.findByRole('region', {
      name: 'Chặng 2: Việc hằng ngày',
    });
    expect(
      within(stage)
        .getAllByRole('heading', { level: 3 })
        .map(({ textContent }) => textContent),
    ).toEqual([
      'Nhắn tin với đồng nghiệp',
      'Gọi điện',
      'Email lịch sự',
      'Báo cáo tiến độ',
      'Nghỉ phép, ốm, đi trễ',
      'Sự cố máy tính',
    ]);
    expect(screen.queryByText('Đang soạn')).toBeNull();
  });

  it('credits the sources of the sentences', async () => {
    openPath();

    const credits = await screen.findByRole('region', {
      name: 'Nguồn nội dung',
    });
    expect(
      within(credits).getByRole('link', { name: 'VOA Learning English' }),
    ).toHaveAttribute('href', 'https://learningenglish.voanews.com/');
    expect(within(credits).getAllByRole('link')).toHaveLength(3);
  });
});

describe('Lộ trình page', () => {
  it('lists the lessons under their topics', async () => {
    openPath();

    const meetings = await screen.findByRole('region', { name: 'Họp' });
    expect(within(meetings).getAllByRole('listitem')).toHaveLength(4);
    expect(
      screen.getByRole('region', { name: 'Nhắn tin công việc' }),
    ).toBeVisible();
    expect(screen.getByRole('region', { name: 'Trò chuyện' })).toBeVisible();
    expect(screen.queryByText('Thành thạo')).toBeNull();
    expect(within(screen.getByRole('main')).queryByText('Đã học')).toBeNull();
  });

  it('marks a lesson mastered once the Member said enough of it alone', async () => {
    didLessons([first.id]);

    openPath();

    expect(
      await within(await shownCard(first.title)).findByText('Thành thạo'),
    ).toBeVisible();
    expect(screen.getAllByText('Thành thạo')).toHaveLength(1);
    expect(within(screen.getByRole('main')).queryByText('Đã học')).toBeNull();
  });

  it('marks a long lesson learned, not mastered, and shows how far it is', async () => {
    hadLessons([first.id], 1);

    openPath();

    const row = await shownCard(first.title);
    expect(await within(row).findByText('Đã học')).toBeVisible();
    expect(
      within(row).getByText(
        `Đã tự nói 1/${String(first.sentences.length)} câu`,
      ),
    ).toBeVisible();
    expect(screen.queryByText('Thành thạo')).toBeNull();
  });

  it('does not mark a lesson learned that was cut short', async () => {
    saidAloneOf({ [first.id]: 1 });

    openPath();

    const row = await shownCard(first.title);
    await within(row).findByText(/^Đã tự nói 1/);
    expect(within(screen.getByRole('main')).queryByText('Đã học')).toBeNull();
  });

  it('marks a role play learned, with no sentences to say', async () => {
    const [rolePlay] = LESSONS.filter(({ role }) => role !== undefined);
    hadLessons([rolePlay.id]);

    openPath();

    const row = await shownCard(rolePlay.title);
    expect(await within(row).findByText('Đã học')).toBeVisible();
    expect(within(row).queryByText(/^Đã tự nói/)).toBeNull();
    expect(within(row).queryByRole('link', { name: /^Học nốt/ })).toBeNull();
  });

  it('starts a practice of only the sentences left', async () => {
    hadLessons([first.id], 1);
    openPath();

    const left = String(first.sentences.length - 1);
    await userEvent.click(
      await within(await shownCard(first.title)).findByRole('link', {
        name: `Học nốt ${left} câu còn thiếu`,
      }),
    );
    expect(await screen.findByText(`Học nốt: ${first.title}`)).toBeVisible();
    expect(
      await screen.findByText(`Còn ${left} câu bạn chưa tự nói được.`),
    ).toBeVisible();
    await userEvent.click(await startButton());

    await vi.waitFor(() => {
      expect(roomTokenLessons()).toEqual([first.id]);
    });
    expect(roomTokenChoices()).toEqual(['missing']);
  });

  it('offers no practice of a lesson not begun, or mastered', async () => {
    didLessons([first.id]);
    openPath();

    await within(await shownCard(first.title)).findByText('Thành thạo');
    expect(screen.queryByRole('link', { name: /^Học nốt/ })).toBeNull();
  });

  it('says when a lesson counts as learned and as mastered', async () => {
    openPath();

    expect(
      await screen.findByText(/Học đủ 3 phút là "Đã học".* là "Thành thạo"/),
    ).toBeVisible();
  });

  it('counts the lessons learned in each topic', async () => {
    hadLessons([first.id]);

    openPath();

    const meetings = await screen.findByRole('region', { name: 'Họp' });
    expect(await within(meetings).findByText('1/4 bài đã học')).toBeVisible();
    expect(
      within(screen.getByRole('region', { name: 'Trò chuyện' })).getByText(
        '0/4 bài đã học',
      ),
    ).toBeVisible();
  });

  it('shows how much is mastered within how much is learned', async () => {
    didLessons([first.id]);

    openPath();

    const meetings = await screen.findByRole('region', { name: 'Họp' });
    await within(meetings).findByText('1/4 bài đã học · 1 thành thạo');
    expect(within(meetings).getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '1',
    );
    expect(within(meetings).getByTestId('mastered-part')).toHaveStyle({
      width: '25%',
    });
  });

  it('opens any lesson of the path, the last one too, and starts it', async () => {
    const lessons = lessonsOfPath(learningPath('office'));
    const last = lessons[lessons.length - 1];
    openPath();

    await userEvent.click(
      within(await card(last.title)).getByRole('link', { name: 'Học bài này' }),
    );
    expect(await screen.findByText(`Bài: ${last.title}`)).toBeVisible();
    await userEvent.click(await startButton());

    await vi.waitFor(() => {
      expect(roomTokenLessons()).toEqual([last.id]);
    });
  });

  it('lists the tasks of the lesson to tick off during it', async () => {
    const liveKit = createUnconnectedRoom();
    await signInAs(ADA, liveKit.room);
    await userEvent.click(screen.getByRole('link', { name: 'Lộ trình' }));
    await userEvent.click(
      within(await card(first.title)).getByRole('link', {
        name: 'Học bài này',
      }),
    );
    await userEvent.click(await startButton());
    act(() => {
      liveKit.agentJoins();
    });

    for (const task of first.tasks) {
      expect(
        await screen.findByRole('checkbox', { name: task }),
      ).not.toBeChecked();
    }
    const [task] = first.tasks;
    await userEvent.click(screen.getByRole('checkbox', { name: task }));
    expect(screen.getByRole('checkbox', { name: task })).toBeChecked();
    expect(screen.getByText(`1/${String(first.tasks.length)}`)).toBeVisible();
  });

  it('ends each topic with a test by voice, marked once taken', async () => {
    didLessons(['test-meetings']);
    openPath();

    const meetings = await screen.findByRole('region', { name: 'Họp' });
    await userEvent.click(within(meetings).getByRole('heading', { level: 3 }));
    expect(await within(meetings).findByText('Đã kiểm tra')).toBeVisible();
    await userEvent.click(
      within(meetings).getByRole('link', { name: 'Kiểm tra chủ đề' }),
    );
    expect(await screen.findByText('Bài: Kiểm tra: Họp')).toBeVisible();
    await userEvent.click(await startButton());

    await vi.waitFor(() => {
      expect(roomTokenLessons()).toEqual(['test-meetings']);
    });
  });

  it('opens the topic of the next lesson, and folds the others', async () => {
    didLessons(['greetings-first-meeting']);
    openPath();

    const row = await card('Ngày đầu đi làm');
    await vi.waitFor(() => {
      expect(row).toBeVisible();
    });
    expect(row).toHaveTextContent('Bài tiếp theo');
    const meetings = screen.getByRole('region', { name: 'Họp' });
    expect(meetings.querySelector('details')).not.toHaveAttribute('open');

    await userEvent.click(within(meetings).getByRole('heading', { level: 3 }));

    expect(meetings.querySelector('details')).toHaveAttribute('open');
  });

  it('goes on with the next lesson from the top of the page', async () => {
    didLessons(['greetings-first-meeting']);
    openPath();

    expect(
      await screen.findByRole('link', { name: 'Học tiếp: Ngày đầu đi làm' }),
    ).toHaveAttribute('href', '/?lesson=greetings-first-day');
  });

  it('skips a topic whose test the Member passed, without calling it learned', async () => {
    didLessons(['test-greetings']);
    openPath();

    const greetings = await screen.findByRole('region', {
      name: 'Chào hỏi, giới thiệu',
    });
    expect(
      await within(greetings).findByText('0/3 bài đã học · 3 bài học vượt'),
    ).toBeVisible();
    await userEvent.click(within(greetings).getByRole('heading', { level: 3 }));
    expect(within(greetings).getAllByText('Học vượt')).toHaveLength(3);
    expect(within(greetings).queryByText('Đã học')).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Học tiếp: Hỏi về công việc' }),
    ).toBeVisible();
  });

  it('says that passing the test of a topic skips it', async () => {
    openPath();

    const greetings = await screen.findByRole('region', {
      name: 'Chào hỏi, giới thiệu',
    });
    // The topic unfolds once it is known to have the next lesson.
    await vi.waitFor(() => {
      expect(
        within(greetings).getByText(
          'Biết chủ đề này rồi? Qua bài kiểm tra là được học vượt.',
        ),
      ).toBeVisible();
    });
  });
});
