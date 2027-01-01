import { expect, type Page, test } from '@playwright/test';
import {
  dispatchMetadataOfToken,
  nextRoomToken,
  postEnd,
  postTurn,
  roomNameOfToken,
  secondsAgo,
} from './agent-ingest.ts';
import {
  AGENT_JOIN_TIMEOUT,
  expectNoSidewaysScroll,
  registerAndOpenQuestions,
  saveScreen,
  showsAllItsText,
  statusLine,
} from './lesson.ts';

const nextTitle = (page: Page) => page.getByText(/^Bài tiếp theo/);
const button = (page: Page, name: string) => page.getByRole('button', { name });
const path = (page: Page, name: string) =>
  page.getByRole('listitem', { name, exact: true });

/** Nothing of the page is left to scroll to, on a small phone. */
async function expectNoScroll(page: Page): Promise<void> {
  const size = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
  }));
  expect(size.width).toBeLessThanOrEqual(375);
  expect(size.height).toBeLessThanOrEqual(667);
}

test('a beginner is led to the first lesson, and what they did still counts after a change of path', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await registerAndOpenQuestions(page);
  await expectNoScroll(page);
  await saveScreen(page, 'question-goal');
  await button(page, 'Giao tiếp hằng ngày').click();
  await expect(button(page, 'Gần như chưa nói được')).toBeVisible();
  await expectNoScroll(page);
  await saveScreen(page, 'question-level');
  await button(page, 'Gần như chưa nói được').click();
  await expect(
    page.getByRole('heading', { name: 'Hợp với bạn: Nền tảng' }),
  ).toBeVisible();
  await expectNoScroll(page);
  await saveScreen(page, 'suggestion');
  await button(page, 'Học lộ trình này').click();
  await expect(nextTitle(page)).toHaveText('Bài tiếp theo: Chào hàng xóm');
  await expect(button(page, 'Bắt đầu')).toBeInViewport({ ratio: 1 });
  await expectNoSidewaysScroll(page);

  const asked = nextRoomToken(page);
  await button(page, 'Bắt đầu').click();
  const token = await asked;
  await expect(
    statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
  ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });
  expect(
    JSON.parse(dispatchMetadataOfToken(token) ?? 'null') as unknown,
  ).toMatchObject({ lesson: { title: 'Chào hàng xóm', support: 1 } });
  const roomName = roomNameOfToken(token);
  await postTurn(roomName, {
    role: 'user',
    // Three of the four sentences of the first lesson, on their own.
    text: 'Hello, I live next door. Do you live here too? It is a quiet street.',
    startedAt: secondsAgo(200),
    endedAt: secondsAgo(1),
  });
  await postEnd(roomName);
  await button(page, 'Kết thúc').click();
  await expect(page).toHaveURL(`/conversations/${roomName}`);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/lessons');
  await expect(path(page, 'Nền tảng')).toContainText('Đang học');
  await expect(path(page, 'Nền tảng')).toContainText(
    '1/3 bài đã học · 1 thành thạo',
  );
  const card = path(page, 'Nền tảng');
  expect(await showsAllItsText(card.getByText('Đang học'))).toBe(true);
  // A short bar would say little of a path this long.
  const bar = await card.getByRole('progressbar').boundingBox();
  expect(bar?.width).toBeGreaterThanOrEqual(240);
  await saveScreen(page, 'beginner-path');
  await path(page, 'Công việc')
    .getByRole('button', { name: 'Chuyển sang lộ trình này' })
    .click();
  await expect(path(page, 'Công việc')).toContainText('Đang học');
  await expect(path(page, 'Nền tảng')).toContainText(
    '1/3 bài đã học · 1 thành thạo',
  );

  await page.reload();
  await expect(path(page, 'Công việc')).toContainText('Đang học');
  await page.setViewportSize({ width: 375, height: 667 });
  await saveScreen(page, 'paths-375');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});

test('someone who learns for work is suggested the path for work, and keeps it', async ({
  page,
}) => {
  await registerAndOpenQuestions(page);
  await button(page, 'Dùng trong công việc').click();
  await button(page, 'Nói được vài câu đơn giản').click();
  await expect(
    page.getByRole('heading', { name: 'Hợp với bạn: Công việc' }),
  ).toBeVisible();
  await button(page, 'Học lộ trình này').click();
  await expect(nextTitle(page)).toHaveText('Bài tiếp theo: Nhắn hỏi nhanh');

  await page.reload();

  await expect(nextTitle(page)).toHaveText('Bài tiếp theo: Nhắn hỏi nhanh');
  await expect(page.getByText('Bạn học tiếng Anh để làm gì?')).toHaveCount(0);
});

test('someone who speaks a little starts further on, with a lesson of that level', async ({
  page,
}) => {
  await registerAndOpenQuestions(page);
  await button(page, 'Giao tiếp hằng ngày').click();
  await button(page, 'Nói được vài câu đơn giản').click();
  await button(page, 'Học lộ trình này').click();
  await expect(nextTitle(page)).toHaveText('Bài tiếp theo: Buổi sáng');

  const asked = nextRoomToken(page);
  await button(page, 'Bắt đầu').click();

  expect(
    JSON.parse(dispatchMetadataOfToken(await asked) ?? 'null') as unknown,
  ).toMatchObject({ lesson: { title: 'Buổi sáng', support: 2 } });
  await expect(
    statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
  ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });
  await expect(page.getByText('Nói bạn dậy lúc mấy giờ')).toBeVisible();
  await saveScreen(page, 'beginner-lesson');
});

test('someone who can chat starts at the stage for that', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await registerAndOpenQuestions(page);
  await button(page, 'Giao tiếp hằng ngày').click();
  await button(page, 'Trò chuyện được, còn lúng túng').click();
  await expect(
    page.getByRole('heading', { name: 'Hợp với bạn: Nền tảng' }),
  ).toBeVisible();
  await expectNoScroll(page);
  await saveScreen(page, 'suggestion-confident');
  await button(page, 'Học lộ trình này').click();
  await expect(nextTitle(page)).toHaveText('Bài tiếp theo: Hỏi thêm một câu');

  const asked = nextRoomToken(page);
  await button(page, 'Bắt đầu').click();
  expect(
    JSON.parse(dispatchMetadataOfToken(await asked) ?? 'null') as unknown,
  ).toMatchObject({ lesson: { title: 'Hỏi thêm một câu', support: 3 } });
  await expect(
    statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
  ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });
  await button(page, 'Kết thúc').click();
  await expect(page).toHaveURL(/\/conversations\/conversation-/);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/lessons');
  await expect(path(page, 'Nền tảng')).toContainText('Đang học');
  await expect(path(page, 'Nền tảng')).toContainText('0/3 bài đã học');
  await saveScreen(page, 'confident-path');
});
