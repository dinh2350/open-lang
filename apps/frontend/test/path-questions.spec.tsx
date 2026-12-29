import { lessonsOfPath, learningPath } from '@open-lang/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { PASSWORD, reloadApp, renderApp } from './app';
import { browserIsSignedInAs, hasNoPath, settingsSaved } from './auth-backend';
import { backend, roomTokenLessons } from './backend';
import { summaryOf } from './conversations-backend';
import { startButton } from './start-button';

const ADA = 'ada@example.test';

function openAsNewUser(address = '/'): void {
  browserIsSignedInAs(ADA, PASSWORD);
  hasNoPath(ADA);
  renderApp(address);
}

const press = async (name: string) => {
  await userEvent.click(await screen.findByRole('button', { name }));
};
const heading = (name: string) => screen.findByRole('heading', { name });
const nextTitle = () => screen.findByText(/^Bài tiếp theo/);

function didLessons(ids: readonly string[]): void {
  backend.use(
    http.get('/api/conversations', () =>
      HttpResponse.json({
        conversations: ids.map((lessonId) =>
          summaryOf(`conversation-${lessonId}`, {
            lessonId,
            durationSeconds: 200,
          }),
        ),
      }),
    ),
  );
}

describe('The questions that lead to a path', () => {
  it('lead a beginner to the first lesson for beginners', async () => {
    openAsNewUser();

    await heading('Bạn học tiếng Anh để làm gì?');
    expect(screen.queryByRole('button', { name: 'Bắt đầu' })).toBeNull();
    await press('Giao tiếp hằng ngày');
    await heading('Hiện bạn nói được tới đâu?');
    await press('Gần như chưa nói được');
    expect(await heading('Hợp với bạn: Bắt đầu lại từ đầu')).toHaveFocus();
    await press('Học lộ trình này');

    expect(await nextTitle()).toHaveTextContent('Gặp lần đầu');
    expect(settingsSaved()).toEqual([
      { learningPath: 'beginner', selfLevel: 'none' },
    ]);
  });

  it('start further on for someone who says a little', async () => {
    openAsNewUser();

    await press('Giao tiếp hằng ngày');
    await press('Nói được vài câu đơn giản');
    await press('Học lộ trình này');

    expect(await nextTitle()).toHaveTextContent('Buổi sáng');
    await userEvent.click(await startButton());
    await vi.waitFor(() => {
      expect(roomTokenLessons()).toEqual(['routine-morning']);
    });
  });

  it('suggest the path to talk with confidence to who can chat', async () => {
    openAsNewUser();

    await press('Giao tiếp hằng ngày');
    await press('Trò chuyện được, còn lúng túng');
    await heading('Hợp với bạn: Giao tiếp tự tin');
    expect(
      screen.getByText(
        'Bạn đã nói chuyện được, nên mình tập kể chuyện, nêu ý kiến và nói những chuyện khó.',
      ),
    ).toBeVisible();
    await press('Học lộ trình này');

    expect(await nextTitle()).toHaveTextContent('Hỏi thêm một câu');
    expect(settingsSaved()).toEqual([
      { learningPath: 'confident', selfLevel: 'chat' },
    ]);
  });

  it('suggest the office path for work', async () => {
    openAsNewUser();

    await press('Dùng trong công việc');
    await press('Trò chuyện được, còn lúng túng');
    await heading('Hợp với bạn: Tiếng Anh văn phòng');
    await press('Học lộ trình này');

    expect(await nextTitle()).toHaveTextContent('Nhắn hỏi nhanh');
  });

  it('let the User take another path than the one suggested', async () => {
    openAsNewUser();

    await press('Dùng trong công việc');
    await press('Nói được vài câu đơn giản');
    await press('Chọn lộ trình khác');
    await press('Bắt đầu lại từ đầu');

    expect(await nextTitle()).toHaveTextContent('Buổi sáng');
    expect(settingsSaved()).toEqual([
      { learningPath: 'beginner', selfLevel: 'some' },
    ]);
  });

  it('go back a question', async () => {
    openAsNewUser();

    await press('Giao tiếp hằng ngày');
    await press('Quay lại');

    expect(await heading('Bạn học tiếng Anh để làm gì?')).toBeVisible();
  });

  it('are not asked again after Để sau, which keeps the office path', async () => {
    openAsNewUser();

    await press('Để sau');
    expect(await nextTitle()).toHaveTextContent('Gặp lần đầu');
    expect(settingsSaved()).toEqual([{ learningPath: 'office' }]);

    reloadApp('/');
    expect(await nextTitle()).toBeVisible();
    expect(screen.queryByText('Bạn học tiếng Anh để làm gì?')).toBeNull();
  });

  it('wait when a lesson was opened by its address', async () => {
    openAsNewUser('/?lesson=weather-ask');

    expect(await screen.findByText('Bài: Hỏi thời tiết')).toBeVisible();
    expect(await startButton()).toBeVisible();
    expect(screen.queryByText('Bạn học tiếng Anh để làm gì?')).toBeNull();
  });

  it('say so when the choice could not be saved, and still use it', async () => {
    backend.use(
      http.patch('/api/auth/me', () => HttpResponse.json({}, { status: 500 })),
    );
    openAsNewUser();

    await press('Giao tiếp hằng ngày');
    await press('Nói được vài câu đơn giản');
    await press('Học lộ trình này');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa lưu được lộ trình này.',
    );
    expect(await nextTitle()).toHaveTextContent('Buổi sáng');
  });
});

describe('Changing the path', () => {
  const switchTo = 'Chuyển sang lộ trình này';
  const path = (name: string) => screen.findByRole('listitem', { name });

  it('shows the stages of the new path and keeps what was done', async () => {
    didLessons(['greetings-first-meeting']);
    browserIsSignedInAs(ADA, PASSWORD);
    renderApp('/lessons');
    const office = await path('Tiếng Anh văn phòng');
    expect(within(office).getByText('Đang học')).toBeVisible();
    expect(within(office).queryByRole('button')).toBeNull();
    const beginner = await path('Bắt đầu lại từ đầu');
    expect(await within(beginner).findByText('1/60 bài đã xong')).toBeVisible();

    await userEvent.click(
      within(beginner).getByRole('button', { name: switchTo }),
    );

    const stage = await screen.findByRole('region', {
      name: 'Chặng 1: Những câu đầu tiên',
    });
    expect(within(stage).getByText('1/15 bài đã xong')).toBeVisible();
    expect(within(beginner).getByText('Đang học')).toBeVisible();
    expect(settingsSaved()).toEqual([{ learningPath: 'beginner' }]);
  });

  it('names where the book treats a topic, and nothing where it does not', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    renderApp('/lessons');
    await userEvent.click(
      within(await path('Bắt đầu lại từ đầu')).getByRole('button', {
        name: switchTo,
      }),
    );

    const topic = (name: string) => screen.findByRole('region', { name });
    expect(
      within(await topic('Thời tiết')).getByText(
        'Học kèm sách English for Everyone cấp 2, bài 12 và 13, nếu bạn có sách.',
      ),
    ).toBeVisible();
    expect(
      within(await topic('Nghe không kịp, hỏi lại')).queryByText(/Học kèm/),
    ).toBeNull();
  });

  it('can start from the questions again', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    renderApp('/lessons');

    await press('Trả lời lại hai câu hỏi');
    await press('Giao tiếp hằng ngày');
    await press('Gần như chưa nói được');
    await press('Học lộ trình này');

    expect(
      await screen.findByRole('region', {
        name: 'Chặng 1: Những câu đầu tiên',
      }),
    ).toBeVisible();
    expect(screen.queryByText('Học lộ trình này')).toBeNull();
  });

  it('offers to choose another path once this one is done', async () => {
    didLessons(lessonsOfPath(learningPath('beginner')).map(({ id }) => id));
    openAsNewUser();
    await press('Giao tiếp hằng ngày');
    await press('Gần như chưa nói được');
    await press('Học lộ trình này');

    expect(
      await screen.findByRole('link', {
        name: 'Bạn đã xong lộ trình. Chọn lộ trình tiếp theo',
      }),
    ).toHaveAttribute('href', '/lessons');
  });
});
