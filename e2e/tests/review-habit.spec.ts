import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import {
  dispatchMetadataOfToken,
  nextRoomToken,
  postEnd,
  postNote,
  postTurn,
  roomNameOfToken,
  secondsAgo,
} from './agent-ingest.ts';
import { makeOverdue, moveToYesterday } from './database.ts';
import {
  AGENT_JOIN_TIMEOUT,
  registerAndOpenStart,
  saveScreen,
  startConversation,
  statusLine,
} from './lesson.ts';

/** The learner profile is updated in the background after the end marker. */
const PROFILE_TIMEOUT = 20_000;

/** The Member said something for over three minutes: a lesson that counts. */
async function saidALot(roomName: string): Promise<void> {
  await postTurn(roomName, {
    role: 'user',
    text: 'I fixed the login bug.',
    startedAt: secondsAgo(200),
    endedAt: secondsAgo(1),
  });
}

/** Ends the running lesson and goes back to the Start panel. */
async function endAndGoHome(page: Page, roomName: string): Promise<void> {
  await postEnd(roomName);
  await page.getByRole('button', { name: 'Kết thúc' }).click();
  await expect(page).toHaveURL(`/conversations/${roomName}`);
  await page.getByRole('link', { name: 'Học', exact: true }).click();
}

test('Ôn lại appears for an overdue item, and the tutor is told of it', async ({
  page,
}) => {
  const roomName = await startConversation(page);
  // The database is shared by the tests of a run, so the sentence is unique.
  const sentence = `Could you check item ${randomUUID()}?`;
  await saidALot(roomName);
  await postNote(roomName, {
    kind: 'phrase',
    english: sentence,
    meaning: 'Bạn kiểm tra giúp được không?',
    said: null,
  });
  await endAndGoHome(page, roomName);

  // The profile is updated in the background, so the page is reloaded until
  // the item is there to be made overdue.
  await expect(async () => {
    await page.goto('/progress');
    await expect(page.getByText(sentence)).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: PROFILE_TIMEOUT });
  await makeOverdue(sentence);
  await page.goto('/');

  const token = nextRoomToken(page);
  await page.getByRole('button', { name: 'Ôn lại' }).click();

  const brief: unknown = JSON.parse(
    dispatchMetadataOfToken(await token) ?? 'null',
  );
  expect(brief).toMatchObject({
    focus: 'review',
    items: [{ english: sentence }],
  });
});

test('lessons on two days in a row show a streak of 2', async ({ page }) => {
  const first = await startConversation(page);
  await saidALot(first);
  await endAndGoHome(page, first);
  await moveToYesterday(first);

  const token = nextRoomToken(page);
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  const second = roomNameOfToken(await token);
  await expect(
    statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
  ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });
  await saidALot(second);
  await endAndGoHome(page, second);
  await page.reload();

  await expect(page.getByText('Chuỗi ngày học: 2 ngày')).toBeVisible();
  await saveScreen(page, 'streak');
});

test('Đặt lịch nhắc downloads a calendar file that repeats daily', async ({
  page,
}) => {
  await registerAndOpenStart(page);
  await page.getByRole('button', { name: 'Đặt lịch nhắc' }).click();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải file lịch' }).click();

  const file = await download;
  expect(file.suggestedFilename()).toBe('nhac-hoc-open-lang.ics');
  const content = await readFile(await file.path(), 'utf8');
  expect(content).toContain('RRULE:FREQ=DAILY');
  expect(content).toMatch(/\r\nDTSTART:\d{8}T200000\r\n/);
});

test('a level check ends with three scores in the Report', async ({ page }) => {
  await registerAndOpenStart(page);
  const token = nextRoomToken(page);
  await page.getByRole('button', { name: 'Kiểm tra trình độ' }).click();
  const roomName = roomNameOfToken(await token);
  await expect(
    statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
  ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });
  await saidALot(roomName);
  await postEnd(roomName);
  await page.getByRole('button', { name: 'Kết thúc' }).click();

  await page.getByRole('tab', { name: 'Gia sư đánh giá' }).click();

  const level = page.getByRole('region', { name: 'Trình độ' });
  await expect(level).toContainText('Diễn đạt 3/5', { timeout: 20_000 });
  await expect(level).toContainText('Ngữ pháp 3/5');
  await saveScreen(page, 'level');
});
