import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ComponentProps } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { lessonsOf } from '@open-lang/shared';
import { StartPanel } from '@/conversation/start-panel';
import { outlineTitled } from './catalog-backend';

const LESSONS = lessonsOf(outlineTitled('Công việc'));

function renderStartPanel(
  props: Partial<ComponentProps<typeof StartPanel>> = {},
) {
  const onStart = vi.fn();
  render(
    <MemoryRouter>
      <StartPanel
        onStart={onStart}
        tutor={{ character: 'maya', choose: vi.fn(), hasSaveFailed: false }}
        {...props}
      />
    </MemoryRouter>,
  );
  return { onStart };
}

const press = (name: string) =>
  userEvent.click(screen.getByRole('button', { name }));

describe('StartPanel', () => {
  it('StartPanel shows Bắt đầu, and no picker but the one of the character', () => {
    renderStartPanel();

    expect(
      screen.getByRole('heading', { name: 'Gia sư tiếng Anh của bạn' }),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Bấm Bắt đầu, rồi nói điều bạn cần: một từ, một câu, hay cả đoạn.',
      ),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Bắt đầu' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Ôn lại' })).toBeNull();
    expect(screen.queryByText(/Chuỗi ngày học/)).toBeNull();
    expect(screen.getAllByRole('group')).toHaveLength(1);
    expect(screen.queryByText(/Tình huống/i)).toBeNull();
    expect(screen.queryByText(/tốc độ/i)).toBeNull();
  });

  it('asks for a lesson, a review or a level check, by the button pressed', async () => {
    const { onStart } = renderStartPanel({ canReview: true });

    await press('Bắt đầu');
    await press('Ôn lại');
    await press('Kiểm tra trình độ');
    await press('Nói lại 3 lần');

    expect(onStart.mock.calls).toEqual([
      ['lesson', undefined],
      ['review'],
      ['assessment'],
      ['retell'],
    ]);
    expect(screen.getByRole('link', { name: 'Nghe và chép' })).toHaveAttribute(
      'href',
      '/listening',
    );
  });

  it('starts the next lesson with Bắt đầu, and none with Nói chuyện tự do', async () => {
    const [next] = LESSONS;
    const { onStart } = renderStartPanel({ next });

    expect(screen.getByText(`Bài tiếp theo: ${next.title}`)).toBeVisible();
    await press('Bắt đầu');
    await press('Nói chuyện tự do');

    expect(onStart.mock.calls).toEqual([['lesson', next], ['lesson']]);
  });

  it('starts the opened lesson before the next one', async () => {
    const [next, opened] = LESSONS;
    const { onStart } = renderStartPanel({ next, lesson: opened });

    expect(screen.getByText(`Bài: ${opened.title}`)).toBeVisible();
    expect(screen.queryByText(/^Bài tiếp theo/)).toBeNull();
    await press('Bắt đầu');

    expect(onStart.mock.calls).toEqual([['lesson', opened]]);
  });

  it('waits with Bắt đầu until the lesson is known, but not with Nói chuyện tự do', async () => {
    const { onStart } = renderStartPanel({ isLoading: true });

    await press('Bắt đầu');
    expect(onStart).not.toHaveBeenCalled();

    await press('Nói chuyện tự do');
    expect(onStart.mock.calls).toEqual([['lesson']]);
  });

  it('has no second button for a free talk when there is no lesson to start', () => {
    renderStartPanel();

    expect(
      screen.queryByRole('button', { name: 'Nói chuyện tự do' }),
    ).toBeNull();
  });

  it('shows the streak once there is one', () => {
    renderStartPanel({ streak: 2 });

    expect(screen.getByText('Chuỗi ngày học: 2 ngày')).toBeVisible();
  });

  it('suggests a review after a break of three days or more', () => {
    renderStartPanel({ canReview: true, daysAway: 3 });

    expect(
      screen.getByText('Bạn nghỉ 3 ngày rồi. Ôn lại một chút trước nhé.'),
    ).toBeVisible();
  });

  it('suggests nothing after a short break, or with nothing to review', () => {
    renderStartPanel({ canReview: true, daysAway: 2 });
    renderStartPanel({ canReview: false, daysAway: 9 });

    expect(screen.queryByText(/Bạn nghỉ/)).toBeNull();
  });

  it('downloads a daily reminder at the chosen time', async () => {
    const files: Blob[] = [];
    // jsdom has no object URLs.
    vi.stubGlobal(
      'URL',
      class extends URL {
        static createObjectURL(file: Blob): string {
          files.push(file);
          return 'blob:reminder';
        }

        static revokeObjectURL(): void {
          // Nothing was made to free.
        }
      },
    );
    const clicked: string[] = [];
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        clicked.push(this.download);
      });
    onTestFinished(() => {
      vi.unstubAllGlobals();
      click.mockRestore();
    });
    renderStartPanel();

    await press('Đặt lịch nhắc');
    await press('Tải file lịch');

    expect(clicked).toEqual(['nhac-hoc-open-lang.ics']);
    expect(await files[0]?.text()).toContain('RRULE:FREQ=DAILY');
  });

  it('suggests a level check to someone who has had no lesson', () => {
    renderStartPanel({ isNew: true });

    expect(screen.getByText('Mới bắt đầu? Làm bài này trước')).toBeVisible();
  });

  it('shows the points earned', () => {
    renderStartPanel({ streak: 2, xp: 33 });

    expect(screen.getByText('Chuỗi ngày học: 2 ngày · 33 XP')).toBeVisible();
    expect(screen.queryByText(/Mới bắt đầu/)).toBeNull();
  });

  it('links to what can be done without speaking', () => {
    renderStartPanel();

    const others = screen.getByRole('region', { name: 'Thực hành thêm' });
    expect(
      within(others)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/listening', '/words', '/quiz', '/chat']);
  });

  it('shows the days of this week with a lesson', () => {
    renderStartPanel({
      week: [
        { label: 'T2', isStudied: true, isToday: false },
        { label: 'T3', isStudied: false, isToday: true },
      ],
    });

    const days = within(
      screen.getByRole('list', { name: 'Tuần này' }),
    ).getAllByRole('listitem');
    expect(days.map((day) => day.textContent)).toEqual([
      'T2: đã học',
      'T3: chưa học',
    ]);
  });

  it('shows how far the path is', () => {
    renderStartPanel({
      pathProgress: {
        title: 'Tiếng Anh văn phòng',
        learned: 3,
        mastered: 1,
        skipped: 2,
        of: 72,
      },
    });

    const path = screen.getByRole('region', { name: 'Tiếng Anh văn phòng' });
    expect(
      within(path).getByText('3/72 bài đã học · 1 thành thạo · 2 bài học vượt'),
    ).toBeVisible();
    expect(
      within(path).getByRole('link', { name: 'Xem tất cả bài' }),
    ).toHaveAttribute('href', '/lessons');
  });
});
