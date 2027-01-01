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
  shownLesson,
  statusLine,
  unfolded,
} from './lesson.ts';

const nextTitle = (page: Page) => page.getByText(/^Bài tiếp theo/);

/** Three of the four sentences of the first lesson. */
const MOST_OF_FIRST_LESSON =
  "Hi there! I'm Anna. Nice to meet you! Where are you from?";

/**
 * Presses `button`, says `text` over `seconds`, ends, and gives
 * the token.
 */
async function haveConversation(
  page: Page,
  button: string,
  text = MOST_OF_FIRST_LESSON,
  seconds = 200,
): Promise<string> {
  const asked = nextRoomToken(page);
  await page.getByRole('button', { name: button }).click();
  const token = await asked;
  await expect(
    statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
  ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });
  const roomName = roomNameOfToken(token);
  await postTurn(roomName, {
    role: 'user',
    text,
    startedAt: secondsAgo(seconds),
    endedAt: secondsAgo(1),
  });
  await postEnd(roomName);
  await page.getByRole('button', { name: 'Kết thúc' }).click();
  await expect(page).toHaveURL(`/conversations/${roomName}`);
  return token;
}

test('the path shows its stages, unfolds the topic of the next lesson, and any other', async ({
  page,
}) => {
  await registerAndOpenStart(page);
  await page.getByRole('link', { name: 'Lộ trình' }).click();

  await expect(
    page.getByRole('heading', { level: 2, name: /^Chặng/ }),
  ).toHaveText(['Chặng 1: Ngày đầu', 'Chặng 2: Việc hằng ngày']);
  await expect(
    page.getByRole('region', { name: 'Chặng 2: Việc hằng ngày' }),
  ).toContainText('0/1 bài đã học');
  // The stage and topic of the next lesson are open; the others open when
  // pressed.
  await expect(
    page.getByRole('listitem', { name: 'Gặp lần đầu', exact: true }),
  ).toContainText('Bài tiếp theo');
  await expect(page.locator('details[open]')).toHaveCount(2);
  await unfolded(page, 'Chặng 2: Việc hằng ngày');
  await expect(
    await shownLesson(page, 'Nhắn tin', 'Nhắn hỏi nhanh'),
  ).toBeVisible();
  await saveScreen(page, 'path-work');
  await page.setViewportSize({ width: 375, height: 667 });
  await saveScreen(page, 'path-work-375');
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
  ).toMatchObject({ lesson: { title: 'Gặp lần đầu' } });
  await page.goto('/');
  await expect(nextTitle(page)).toHaveText('Bài tiếp theo: Ngày đầu đi làm');
  await saveScreen(page, 'next-lesson-after');
});

test('a lesson cut short stays the next one, and the pages say how far it is', async ({
  page,
}) => {
  await registerAndOpenStart(page);

  await haveConversation(page, 'Bắt đầu', 'Nice to meet you!', 60);

  const sentences = page.getByRole('region', { name: 'Câu mẫu của bài' });
  await expect(sentences).toContainText(
    'Bạn đã tự nói được 1/4 câu. Tự nói được 3 câu là thành thạo.',
  );
  await expect(sentences.getByText('Đã tự nói', { exact: true })).toHaveCount(
    1,
  );
  await saveScreen(page, 'report-sentences');
  await page.setViewportSize({ width: 375, height: 667 });
  await saveScreen(page, 'report-sentences-375');
  await page.goto('/');
  await expect(nextTitle(page)).toHaveText('Bài tiếp theo: Gặp lần đầu');
  await expect(
    page.getByText('Bạn đã tự nói được 1/4 câu. Học tiếp nhé.'),
  ).toBeVisible();
  await saveScreen(page, 'start-said-375');
  await page.goto('/lessons');
  await expect(
    page.getByRole('listitem', { name: 'Gặp lần đầu', exact: true }),
  ).toContainText('Đã tự nói 1/4 câu');
});

test('a lesson learned but not mastered moves on, and offers its other sentences', async ({
  page,
}) => {
  await registerAndOpenStart(page);
  await haveConversation(page, 'Bắt đầu', 'Nice to meet you!');
  await page.goto('/');
  await expect(nextTitle(page)).toHaveText('Bài tiếp theo: Ngày đầu đi làm');

  await page.goto('/lessons');
  const row = page.getByRole('listitem', { name: 'Gặp lần đầu', exact: true });
  await expect(row).toContainText('Đã học');
  await expect(row).toContainText('Đã tự nói 1/4 câu');
  await saveScreen(page, 'path-learned');
  await page.setViewportSize({ width: 375, height: 667 });
  await row.scrollIntoViewIfNeeded();
  await saveScreen(page, 'path-learned-375');
  await row.getByRole('link', { name: 'Học nốt 3 câu còn thiếu' }).click();
  await expect(page.getByText('Học nốt: Gặp lần đầu')).toBeVisible();
  await expect(page.getByText('Còn 3 câu bạn chưa tự nói được.')).toBeVisible();
  await saveScreen(page, 'practice-left-375');
  await page.setViewportSize({ width: 1280, height: 720 });

  // The rest in a short sitting: with what was said before, it is mastered.
  const token = await haveConversation(
    page,
    'Bắt đầu',
    "Hi there! I'm Anna. Where are you from?",
    30,
  );

  const brief = JSON.parse(dispatchMetadataOfToken(token) ?? 'null') as {
    onlySentences?: string[];
  };
  expect(brief).toMatchObject({ lesson: { title: 'Gặp lần đầu' } });
  expect(brief.onlySentences).toHaveLength(3);
  expect(brief.onlySentences).not.toContain('Nice to meet you!');
  await page.goto('/lessons');
  await expect(row).toContainText('Thành thạo');
  await saveScreen(page, 'path-mastered');
});

test('Nói chuyện tự do gives no lesson of the path', async ({ page }) => {
  await registerAndOpenStart(page);

  const token = await haveConversation(page, 'Nói chuyện tự do');

  expect(dispatchMetadataOfToken(token) ?? '').not.toContain('"lesson"');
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
