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
  registerAndOpenStart,
  saveScreen,
  statusLine,
} from './lesson.ts';

const nextTitle = (page: Page) => page.getByText(/^Bài tiếp theo/);

/** Presses `button`, speaks for over three minutes, ends, and gives the token. */
async function haveConversation(page: Page, button: string): Promise<string> {
  const asked = nextRoomToken(page);
  await page.getByRole('button', { name: button }).click();
  const token = await asked;
  await expect(
    statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
  ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });
  const roomName = roomNameOfToken(token);
  await postTurn(roomName, {
    role: 'user',
    text: 'Nice to meet you!',
    startedAt: secondsAgo(200),
    endedAt: secondsAgo(1),
  });
  await postEnd(roomName);
  await page.getByRole('button', { name: 'Kết thúc' }).click();
  await expect(page).toHaveURL(`/conversations/${roomName}`);
  return token;
}

test('the path shows four stages, with every topic open', async ({ page }) => {
  await registerAndOpenStart(page);
  await page.getByRole('link', { name: 'Lộ trình' }).click();

  await expect(
    page.getByRole('heading', { level: 2, name: /^Chặng/ }),
  ).toHaveText([
    'Chặng 1: Nền tảng',
    'Chặng 2: Việc hằng ngày',
    'Chặng 3: Phối hợp',
    'Chặng 4: Tự tin',
  ]);
  await expect(page.getByText('Đang soạn')).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: 'Chặng 2: Việc hằng ngày' }),
  ).toContainText('0/18 bài đã xong');
  await expect(
    page.getByRole('region', { name: 'Nguồn nội dung' }).getByRole('link'),
  ).toHaveCount(3);
  await saveScreen(page, 'office-path');
  await page.setViewportSize({ width: 375, height: 667 });
  await saveScreen(page, 'office-path-375');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});

test('Bắt đầu gives the next lesson, and finishing it moves the Start screen to the one after', async ({
  page,
}) => {
  await registerAndOpenStart(page);
  await expect(nextTitle(page)).toHaveText('Bài tiếp theo: Gặp lần đầu');
  await saveScreen(page, 'next-lesson');

  const token = await haveConversation(page, 'Bắt đầu');

  expect(
    JSON.parse(dispatchMetadataOfToken(token) ?? 'null') as unknown,
  ).toMatchObject({ lessonId: 'greetings-first-meeting' });
  await page.goto('/');
  await expect(nextTitle(page)).toHaveText('Bài tiếp theo: Ngày đầu đi làm');
  await saveScreen(page, 'next-lesson-after');
});

test('Nói chuyện tự do gives no lesson of the path', async ({ page }) => {
  await registerAndOpenStart(page);

  const token = await haveConversation(page, 'Nói chuyện tự do');

  expect(dispatchMetadataOfToken(token) ?? '').not.toContain('lessonId');
  await page.goto('/');
  await expect(nextTitle(page)).toHaveText('Bài tiếp theo: Gặp lần đầu');
});

test('a level check moves the next lesson to the stage it suggests', async ({
  page,
}) => {
  await registerAndOpenStart(page);
  await haveConversation(page, 'Kiểm tra trình độ');

  // The Report, with 3 of 5 for each score here, is written in the background.
  await page.getByRole('tab', { name: 'Gia sư đánh giá' }).click();
  await expect(page.getByRole('region', { name: 'Trình độ' })).toBeVisible({
    timeout: 20_000,
  });
  await page.goto('/');

  await expect(nextTitle(page)).toHaveText('Bài tiếp theo: Nhắn hỏi nhanh');
  await saveScreen(page, 'next-lesson-level');
});
