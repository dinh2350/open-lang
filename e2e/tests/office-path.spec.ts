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

const nextLink = (page: Page) =>
  page.getByRole('link', { name: /^Bài tiếp theo/ });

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

test('the path shows four stages, and what is still being written', async ({
  page,
}) => {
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
  const drafts = page.getByRole('list', { name: 'Đang soạn ở chặng 2' });
  await expect(drafts.getByRole('listitem')).toHaveCount(5);
  await expect(drafts.getByRole('link')).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: 'Nguồn nội dung' }).getByRole('link'),
  ).toHaveCount(4);
  await saveScreen(page, 'office-path');
  await page.setViewportSize({ width: 375, height: 667 });
  await saveScreen(page, 'office-path-375');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});

test('finishing the next lesson moves the Start screen to the one after', async ({
  page,
}) => {
  await registerAndOpenStart(page);
  await expect(nextLink(page)).toHaveText('Bài tiếp theo: Gặp lần đầu');
  await saveScreen(page, 'next-lesson');
  await nextLink(page).click();
  await expect(page.getByText('Bài: Gặp lần đầu')).toBeVisible();

  const token = await haveConversation(page, 'Bắt đầu');

  expect(
    JSON.parse(dispatchMetadataOfToken(token) ?? 'null') as unknown,
  ).toMatchObject({ lessonId: 'greetings-first-meeting' });
  await page.goto('/');
  await expect(nextLink(page)).toHaveText('Bài tiếp theo: Ngày đầu đi làm');
  await saveScreen(page, 'next-lesson-after');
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

  await expect(nextLink(page)).toHaveText('Bài tiếp theo: Nhờ việc qua email');
  await saveScreen(page, 'next-lesson-level');
});
