import { lessonsOf } from '@open-lang/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { PASSWORD, reloadApp, renderApp } from './app';
import { browserIsSignedInAs, hasNoPath, settingsSaved } from './auth-backend';
import { backend, roomTokenLessons, roomTokenModes } from './backend';
import { lessonTitled, outlineTitled } from './catalog-backend';
import { didLessons } from './lessons-backend';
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

describe('The questions that lead to a path', () => {
  it('lead a beginner to the first lesson for beginners', async () => {
    openAsNewUser();

    await heading('Bạn học tiếng Anh để làm gì?');
    expect(screen.queryByRole('button', { name: 'Bắt đầu' })).toBeNull();
    await press('Giao tiếp hằng ngày');
    await heading('Hiện bạn nói được tới đâu?');
    await press('Gần như chưa nói được');
    expect(await heading('Hợp với bạn: Nền tảng')).toHaveFocus();
    await press('Học lộ trình này');

    expect(await nextTitle()).toHaveTextContent('Chào hàng xóm');
    expect(settingsSaved()).toEqual([
      { learningPath: 'foundation', selfLevel: 'none' },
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
      expect(roomTokenLessons()).toEqual([lessonTitled('Buổi sáng').id]);
    });
  });

  it('suggest the path for work, from further on for who can chat', async () => {
    openAsNewUser();

    await press('Dùng trong công việc');
    await press('Trò chuyện được, còn lúng túng');
    await heading('Hợp với bạn: Công việc');
    await press('Học lộ trình này');

    expect(await nextTitle()).toHaveTextContent('Xin nói trong cuộc họp');
  });

  it('let the User take another path than the one suggested', async () => {
    openAsNewUser();

    await press('Dùng trong công việc');
    await press('Nói được vài câu đơn giản');
    await press('Chọn lộ trình khác');
    await press('Nền tảng');

    expect(await nextTitle()).toHaveTextContent('Buổi sáng');
    expect(settingsSaved()).toEqual([
      { learningPath: 'foundation', selfLevel: 'some' },
    ]);
  });

  it('go back a question', async () => {
    openAsNewUser();

    await press('Giao tiếp hằng ngày');
    await press('Quay lại');

    expect(await heading('Bạn học tiếng Anh để làm gì?')).toBeVisible();
  });

  it('are not asked again after Để sau, which keeps the path for work', async () => {
    openAsNewUser();

    await press('Để sau');
    expect(await nextTitle()).toHaveTextContent('Gặp lần đầu');
    expect(settingsSaved()).toEqual([{ learningPath: 'work' }]);

    reloadApp('/');
    expect(await nextTitle()).toBeVisible();
    expect(screen.queryByText('Bạn học tiếng Anh để làm gì?')).toBeNull();
  });

  it('suggest the path there is while the one that suits is not out', async () => {
    const work = outlineTitled('Công việc');
    backend.use(
      http.get('/api/catalog/paths', () =>
        HttpResponse.json({ paths: [work] }),
      ),
    );
    openAsNewUser();

    await press('Giao tiếp hằng ngày');
    await press('Nói được vài câu đơn giản');

    await heading('Hợp với bạn: Công việc');
    expect(
      screen.queryByRole('button', { name: 'Chọn lộ trình khác' }),
    ).toBeNull();
  });

  it('come again when the path the User followed was hidden', async () => {
    browserIsSignedInAs(ADA, PASSWORD);
    backend.use(
      http.get('/api/catalog/paths', () =>
        HttpResponse.json({ paths: [outlineTitled('Nền tảng')] }),
      ),
    );
    renderApp('/');

    expect(await heading('Bạn học tiếng Anh để làm gì?')).toBeVisible();
  });

  it('are not asked while nothing is published: the User can talk freely', async () => {
    backend.use(
      http.get('/api/catalog/paths', () => HttpResponse.json({ paths: [] })),
    );
    openAsNewUser();

    await userEvent.click(await startButton());

    await vi.waitFor(() => {
      expect(roomTokenModes()).toEqual(['lesson']);
    });
    expect(roomTokenLessons()).toEqual([]);
  });

  it('wait when a lesson was opened by its address', async () => {
    openAsNewUser(`/?lesson=${lessonTitled('Buổi sáng').id}`);

    expect(await screen.findByText('Bài: Buổi sáng')).toBeVisible();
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
    didLessons([lessonTitled('Buổi sáng').id]);
    browserIsSignedInAs(ADA, PASSWORD);
    renderApp('/lessons');
    const work = await path('Công việc');
    expect(within(work).getByText('Đang học')).toBeVisible();
    expect(within(work).queryByRole('button')).toBeNull();
    const foundation = await path('Nền tảng');
    expect(
      await within(foundation).findByText('1/3 bài đã học · 1 thành thạo'),
    ).toBeVisible();

    await userEvent.click(
      within(foundation).getByRole('button', { name: switchTo }),
    );

    const stage = await screen.findByRole('region', {
      name: 'Chặng 2: Chuyện hằng ngày',
    });
    expect(
      within(stage).getByText('1/1 bài đã học · 1 thành thạo'),
    ).toBeVisible();
    expect(within(await path('Nền tảng')).getByText('Đang học')).toBeVisible();
    expect(settingsSaved()).toEqual([{ learningPath: 'foundation' }]);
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
    didLessons(lessonsOf(outlineTitled('Nền tảng')).map(({ id }) => id));
    openAsNewUser();
    await press('Giao tiếp hằng ngày');
    await press('Gần như chưa nói được');
    await press('Học lộ trình này');

    expect(
      await screen.findByRole('link', {
        name: 'Bạn đã học hết lộ trình. Chọn lộ trình tiếp theo',
      }),
    ).toHaveAttribute('href', '/lessons');
  });
});
