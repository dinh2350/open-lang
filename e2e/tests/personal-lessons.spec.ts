import { randomUUID } from 'node:crypto';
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

/** Types a goal on the path page and waits for the written lesson. */
async function writeLesson(page: Page, goal: string) {
  await page.getByRole('link', { name: 'Lộ trình' }).click();
  const mine = page.getByRole('region', { name: 'Bài của tôi' });
  await mine.getByRole('textbox', { name: 'Bạn muốn học gì?' }).fill(goal);
  await mine.getByRole('button', { name: 'Soạn bài' }).click();
  return mine.getByRole('listitem', { name: `Bài về ${goal}` });
}

test('a written lesson is listed, and its sentences reach the tutor', async ({
  page,
}) => {
  await registerAndOpenStart(page);
  const goal = `nghỉ phép ${randomUUID().slice(0, 8)}`;

  const card = await writeLesson(page, goal);

  await expect(card).toContainText('Could we talk for a minute?');
  await saveScreen(page, 'my-lessons');

  await card.getByRole('link', { name: 'Học bài này' }).click();
  await expect(page.getByText(`Bài: Bài về ${goal}`)).toBeVisible();
  const token = nextRoomToken(page);
  await page.getByRole('button', { name: 'Bắt đầu' }).click();

  const brief = JSON.parse(dispatchMetadataOfToken(await token) ?? 'null') as {
    lesson?: { sentences: { english: string }[] };
  };
  expect(brief.lesson?.sentences.map(({ english }) => english)).toContain(
    'Could we talk for a minute?',
  );
});

test('a written lesson can be deleted', async ({ page }) => {
  await registerAndOpenStart(page);
  const card = await writeLesson(page, 'họp');
  await expect(card).toBeVisible();

  await page.getByRole('button', { name: 'Xoá Bài về họp' }).click();

  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(card).toHaveCount(0);
});

test('Đã học shows the week of a lesson', async ({ page }) => {
  await registerAndOpenStart(page);
  const token = nextRoomToken(page);
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  const roomName = roomNameOfToken(await token);
  await expect(
    statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
  ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });
  await postTurn(roomName, {
    role: 'user',
    text: 'I finished the report.',
    startedAt: secondsAgo(120),
    endedAt: secondsAgo(1),
  });
  await postEnd(roomName);
  await page.getByRole('button', { name: 'Kết thúc' }).click();
  await expect(page).toHaveURL(`/conversations/${roomName}`);

  await page.getByRole('link', { name: 'Đã học' }).click();

  await expect(page.getByRole('region', { name: 'Theo tuần' })).toContainText(
    '1 buổi · nói 2 phút',
  );
  await saveScreen(page, 'progress');
});
