import { learningPath, LESSONS, lessonsOfPath } from '@open-lang/shared';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { renderApp, signInAs, PASSWORD } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { backend, roomTokenLessons } from './backend';
import { summaryOf } from './conversations-backend';
import { createUnconnectedRoom } from './unconnected-room';
import { startButton } from './start-button';

const ADA = 'ada@example.test';
const first = LESSONS[0];

function openPath(): void {
  browserIsSignedInAs(ADA, PASSWORD);
  renderApp('/lessons');
}

function didLesson(lessonId: string, durationSeconds: number): void {
  backend.use(
    http.get('/api/conversations', () =>
      HttpResponse.json({
        conversations: [
          summaryOf('conversation-1', { lessonId, durationSeconds }),
        ],
      }),
    ),
  );
}

const card = (title: string) => screen.findByRole('listitem', { name: title });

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

  it('counts the lessons done in a stage', async () => {
    didLesson('greetings-first-meeting', 180);

    openPath();

    const stage = await screen.findByRole('region', {
      name: 'Chặng 1: Nền tảng',
    });
    expect(await within(stage).findByText('1/18 bài đã xong')).toBeVisible();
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
    expect(screen.queryByText('Đã xong')).toBeNull();
  });

  it('marks a lesson done after three minutes of it', async () => {
    didLesson(first.id, 180);

    openPath();

    expect(
      await within(await card(first.title)).findByText('Đã xong'),
    ).toBeVisible();
    expect(screen.getAllByText('Đã xong')).toHaveLength(1);
  });

  it('does not mark a lesson done that was cut short', async () => {
    didLesson(first.id, 179);

    openPath();

    await card(first.title);
    expect(screen.queryByText('Đã xong')).toBeNull();
  });

  it('counts the lessons done in each topic', async () => {
    didLesson(first.id, 180);

    openPath();

    const meetings = await screen.findByRole('region', { name: 'Họp' });
    expect(await within(meetings).findByText('1/4 bài đã xong')).toBeVisible();
    expect(
      within(screen.getByRole('region', { name: 'Trò chuyện' })).getByText(
        '0/4 bài đã xong',
      ),
    ).toBeVisible();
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
  });

  it('ends each topic with a test by voice, marked once taken', async () => {
    didLesson('test-meetings', 180);
    openPath();

    const meetings = await screen.findByRole('region', { name: 'Họp' });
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
});
