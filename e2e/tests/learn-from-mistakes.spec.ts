import { randomUUID } from 'node:crypto';
import { TOPIC_TESTS } from '@open-lang/shared';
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
import { addMistake, makeOverdue } from './database.ts';
import {
  AGENT_JOIN_TIMEOUT,
  expectNoSidewaysScroll,
  registerAndOpenStart,
  saveScreen,
  statusLine,
} from './lesson.ts';

interface Brief {
  readonly lessonId?: string;
  readonly warmUp?: readonly { english: string }[];
  readonly lesson?: { readonly title: string };
}

const briefOf = (token: string) =>
  JSON.parse(dispatchMetadataOfToken(token) ?? '{}') as Brief;

/** Presses `button`, says each text in a turn of its own, and ends. */
async function haveConversation(
  page: Page,
  button: string,
  texts: readonly string[],
  whileOpen: (roomName: string) => Promise<void> = () => Promise.resolve(),
): Promise<{ readonly brief: Brief; readonly roomName: string }> {
  const asked = nextRoomToken(page);
  await page.getByRole('button', { name: button }).click();
  const token = await asked;
  await expect(
    statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
  ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });
  const roomName = roomNameOfToken(token);
  for (const [index, text] of texts.entries()) {
    await postTurn(roomName, {
      role: 'user',
      text,
      startedAt: secondsAgo(60 - index),
      endedAt: secondsAgo(59 - index),
    });
  }
  await whileOpen(roomName);
  await postEnd(roomName);
  await page.getByRole('button', { name: 'Kết thúc' }).click();
  await expect(page).toHaveURL(`/conversations/${roomName}`);
  return { brief: briefOf(token), roomName };
}

test('a sentence the tutor corrected starts the next lesson', async ({
  page,
}) => {
  await registerAndOpenStart(page);
  const english = `I went to office ${randomUUID().slice(0, 8)}.`;
  await haveConversation(page, 'Nói chuyện tự do', ['I go.'], (roomName) =>
    postNote(roomName, {
      kind: 'correction',
      said: 'I go to office',
      english,
      meaning: 'Quá khứ của go là went.',
    }),
  );
  // Taken in a moment after the end, then a day goes by.
  await expect(async () => {
    await makeOverdue(english);
  }).toPass({ timeout: 15_000 });

  await page.goto('/');
  await expect(page.getByText(/^Bài tiếp theo/)).toBeVisible();
  const { brief } = await haveConversation(page, 'Bắt đầu', ['Hi there!']);

  expect(brief.lessonId).toBe('greetings-first-meeting');
  expect(brief.warmUp?.map((sentence) => sentence.english)).toEqual([english]);
});

test('a mistake of three Conversations offers a practice, which goes once it is had', async ({
  page,
}) => {
  test.slow();
  await registerAndOpenStart(page);
  const card = page.getByRole('region', {
    name: 'Học riêng: Thì của động từ',
  });
  for (const day of ['Monday', 'Tuesday', 'Friday']) {
    const { roomName } = await haveConversation(page, 'Nói chuyện tự do', [
      `Last ${day} I go home late.`,
    ]);
    await addMistake(
      roomName,
      `Last ${day} I go home late`,
      `Last ${day} I went home late`,
    );
    await page.goto('/');
    await expect(page.getByText(/^Bài tiếp theo/)).toBeVisible();
  }

  await expect(card).toContainText('Bạn gặp lỗi này trong 3 buổi gần đây.');
  await expect(card).toContainText('Last Friday I went home late');
  await saveScreen(page, 'practice-card');
  await page.setViewportSize({ width: 375, height: 667 });
  await expectNoSidewaysScroll(page);
  await saveScreen(page, 'practice-card-375');
  await page.setViewportSize({ width: 1280, height: 720 });

  const { brief } = await haveConversation(page, 'Học ngay', [
    'I went home.',
    'I sent the file.',
    'We met the client.',
  ]);

  expect(brief.lesson?.title).toBe('Học riêng: Thì của động từ');
  await expect(async () => {
    await page.goto('/');
    await expect(page.getByText(/^Bài tiếp theo/)).toBeVisible();
    await expect(card).toHaveCount(0);
  }).toPass({ timeout: 20_000 });
});

test('passing the test of a topic skips its lessons', async ({ page }) => {
  await registerAndOpenStart(page);
  const topicTest = TOPIC_TESTS.find(({ id }) => id === 'test-greetings');
  await page.goto('/?lesson=test-greetings');
  await expect(page.getByText(/^Bài: Kiểm tra/)).toBeVisible();

  await haveConversation(
    page,
    'Bắt đầu',
    (topicTest?.sentences ?? []).map(({ english }) => english),
  );

  await page.goto('/');
  await expect(page.getByText(/^Bài tiếp theo/)).toHaveText(
    'Bài tiếp theo: Hỏi về công việc',
  );
  await page.goto('/lessons');
  const greetings = page.getByRole('region', { name: 'Chào hỏi, giới thiệu' });
  await expect(greetings).toContainText('3 bài học vượt');
  await greetings.locator('summary').click();
  await expect(greetings.getByText('Học vượt', { exact: true })).toHaveCount(3);
  await saveScreen(page, 'topic-skipped');
});
