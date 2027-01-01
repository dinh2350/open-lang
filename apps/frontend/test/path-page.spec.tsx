import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp, signInAs, PASSWORD } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { backend, roomTokenChoices, roomTokenLessons } from './backend';
import { http, HttpResponse } from 'msw';
import { FIRST_LESSON as first, lessonTitled } from './catalog-backend';
import { didLessons, hadLessons, saidAloneOf } from './lessons-backend';
import { createUnconnectedRoom } from './unconnected-room';
import { startButton } from './start-button';

const ADA = 'ada@example.test';

function openPath(): void {
  browserIsSignedInAs(ADA, PASSWORD);
  renderApp('/lessons');
}

const card = (title: string) => screen.findByRole('listitem', { name: title });

const unfold = async (region: HTMLElement, level: number) => {
  await userEvent.click(within(region).getAllByRole('heading', { level })[0]);
};

/** The row of a lesson, with its topic unfolded; its stage is open. */
async function shownCard(title: string): Promise<HTMLElement> {
  const row = await card(title);
  const topic = row.closest('details');
  if (topic?.open === false) {
    await userEvent.click(within(topic).getByRole('heading', { level: 3 }));
  }
  return row;
}

describe('The stages of the path', () => {
  const stage = (name: string) => screen.findByRole('region', { name });

  it('come in order, each with how much of it is done', async () => {
    didLessons([first.id]);
    openPath();

    await stage('Chặng 1: Ngày đầu');
    expect(
      screen
        .getAllByRole('heading', { level: 2, name: /^Chặng/ })
        .map(({ textContent }) => textContent),
    ).toEqual([
      'Chặng 1: Ngày đầu',
      'Chặng 2: Việc hằng ngày',
      'Chặng 3: Phối hợp',
    ]);
    expect(
      await within(await stage('Chặng 1: Ngày đầu')).findByText(
        '1/4 bài đã học · 1 thành thạo',
      ),
    ).toBeVisible();
  });

  it('are folded but the one with the next lesson, and open on a press', async () => {
    openPath();

    await card('Gặp lần đầu');
    expect(screen.queryByText('Xin nói trong cuộc họp')).toBeNull();

    await unfold(await stage('Chặng 3: Phối hợp'), 2);

    expect(await shownCard('Xin nói trong cuộc họp')).toBeVisible();
  });

  it('say of a topic that no teacher has read its lessons', async () => {
    const NOTE = 'Có bài mới viết, chưa có giáo viên duyệt.';
    openPath();

    await shownCard('Gặp lần đầu');
    expect(screen.queryByText(NOTE)).toBeNull();
    await unfold(await stage('Chặng 3: Phối hợp'), 2);
    await shownCard('Xin nói trong cuộc họp');

    expect(screen.getByText(NOTE)).toBeVisible();
  });
});

describe('The paths to dip into', () => {
  it('have a page of their own', async () => {
    openPath();

    await userEvent.click(
      within(await card('Ngữ pháp')).getByRole('link', { name: 'Xem bài' }),
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ngữ pháp' }),
    ).toBeVisible();
    const row = await shownCard('Việc thường làm');
    expect(
      within(row).getByRole('link', { name: 'Học bài này' }),
    ).toHaveAttribute('href', `/?lesson=${lessonTitled('Việc thường làm').id}`);
  });

  it('have none at an address nothing has', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    renderApp('/lessons/pirate');

    expect(
      await screen.findByRole('heading', { name: 'Không có trang này' }),
    ).toBeVisible();
  });
});

describe('Lessons that are not there', () => {
  it('are said to be in preparation while nothing is published', async () => {
    backend.use(
      http.get('/api/catalog/paths', () => HttpResponse.json({ paths: [] })),
    );
    openPath();

    expect(
      await screen.findByText(
        'Nội dung đang được chuẩn bị. Bạn quay lại sau nhé.',
      ),
    ).toBeVisible();
  });

  it('can be loaded again after a failure', async () => {
    backend.use(
      http.get(
        '/api/catalog/paths',
        () => HttpResponse.json({}, { status: 500 }),
        { once: true },
      ),
    );
    openPath();

    await userEvent.click(
      await screen.findByRole('button', { name: 'Thử lại' }),
    );

    expect(await card('Gặp lần đầu')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

const GREETINGS = 'Chào hỏi, giới thiệu';

describe('Lộ trình page', () => {
  it('lists the lessons under their topics', async () => {
    openPath();

    const greetings = await screen.findByRole('region', { name: GREETINGS });
    expect(within(greetings).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByRole('region', { name: 'Việc của mình' })).toBeVisible();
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
    const rolePlay = lessonTitled('Nhập vai: Người mới');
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

    const greetings = await screen.findByRole('region', { name: GREETINGS });
    expect(await within(greetings).findByText('1/3 bài đã học')).toBeVisible();
    expect(
      within(screen.getByRole('region', { name: 'Việc của mình' })).getByText(
        '0/1 bài đã học',
      ),
    ).toBeVisible();
  });

  it('shows how much is mastered within how much is learned', async () => {
    didLessons([first.id]);

    openPath();

    const greetings = await screen.findByRole('region', { name: GREETINGS });
    await within(greetings).findByText('1/3 bài đã học · 1 thành thạo');
    expect(within(greetings).getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '1',
    );
    expect(within(greetings).getByTestId('mastered-part')).toHaveStyle({
      width: `${String(100 / 3)}%`,
    });
  });

  it('opens any lesson of the path, the last one too, and starts it', async () => {
    const last = lessonTitled('Xin nói trong cuộc họp');
    openPath();
    await unfold(
      await screen.findByRole('region', { name: 'Chặng 3: Phối hợp' }),
      2,
    );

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
    const test = lessonTitled(`Kiểm tra: ${GREETINGS}`);
    didLessons([test.id]);
    openPath();

    const greetings = await screen.findByRole('region', { name: GREETINGS });
    await userEvent.click(within(greetings).getByRole('heading', { level: 3 }));
    expect(await within(greetings).findByText('Đã kiểm tra')).toBeVisible();
    await userEvent.click(
      within(greetings).getByRole('link', { name: 'Kiểm tra chủ đề' }),
    );
    expect(await screen.findByText(`Bài: ${test.title}`)).toBeVisible();
    await userEvent.click(await startButton());

    await vi.waitFor(() => {
      expect(roomTokenLessons()).toEqual([test.id]);
    });
  });

  it('opens the topic of the next lesson, and folds the others', async () => {
    didLessons([first.id]);
    openPath();

    const row = await card('Ngày đầu đi làm');
    await vi.waitFor(() => {
      expect(row).toBeVisible();
    });
    expect(row).toHaveTextContent('Bài tiếp theo');
    const other = screen.getByRole('region', { name: 'Việc của mình' });
    expect(other.querySelector('details')).not.toHaveAttribute('open');

    await userEvent.click(within(other).getByRole('heading', { level: 3 }));

    expect(other.querySelector('details')).toHaveAttribute('open');
  });

  it('goes on with the next lesson from the top of the page', async () => {
    didLessons([first.id]);
    openPath();

    expect(
      await screen.findByRole('link', { name: 'Học tiếp: Ngày đầu đi làm' }),
    ).toHaveAttribute('href', `/?lesson=${lessonTitled('Ngày đầu đi làm').id}`);
  });

  it('skips a topic whose test the Member passed, without calling it learned', async () => {
    didLessons([lessonTitled(`Kiểm tra: ${GREETINGS}`).id]);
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
