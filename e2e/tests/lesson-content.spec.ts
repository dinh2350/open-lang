import { randomUUID } from 'node:crypto';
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
import {
  AGENT_JOIN_TIMEOUT,
  registerAndOpenStart,
  saveScreen,
  shownLesson,
  startConversation,
  statusLine,
  transcriptButton,
} from './lesson.ts';
import { joinAsStandInTutor } from './stand-in-tutor.ts';

/** The learner profile is updated in the background after the end marker. */
const PROFILE_TIMEOUT = 20_000;
const LESSON = 'Báo tiến độ';

/** Opens the lesson from the path, starts it and gives the Room Token. */
async function startLessonOfPath(page: Page): Promise<string> {
  await page.getByRole('link', { name: 'Lộ trình' }).click();
  await (
    await shownLesson(page, LESSON)
  )
    .getByRole('link', { name: 'Học bài này' })
    .click();
  const token = nextRoomToken(page);
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(
    statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
  ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });
  return token;
}

test('a lesson of the path is named to the tutor and ticked after it', async ({
  page,
}) => {
  await registerAndOpenStart(page);

  const token = await startLessonOfPath(page);

  expect(
    JSON.parse(dispatchMetadataOfToken(token) ?? 'null') as unknown,
  ).toMatchObject({ lessonId: 'meetings-progress' });
  await expect(
    page.getByRole('checkbox', { name: 'Nói bạn đang vướng gì' }),
  ).toBeVisible();
  await saveScreen(page, 'lesson-tasks');
  await page.setViewportSize({ width: 375, height: 667 });
  await saveScreen(page, 'lesson-tasks-375');
  await page.setViewportSize({ width: 1280, height: 720 });

  const roomName = roomNameOfToken(token);
  await postTurn(roomName, {
    role: 'user',
    text: "I finished the login page yesterday. I'm working on the payment screen today. I should be done by Friday.",
    startedAt: secondsAgo(200),
    endedAt: secondsAgo(1),
  });
  await postEnd(roomName);
  await page.getByRole('button', { name: 'Kết thúc' }).click();
  await expect(page).toHaveURL(`/conversations/${roomName}`);
  await page.getByRole('link', { name: 'Lộ trình' }).click();

  await expect(
    (await shownLesson(page, LESSON)).getByText('Thành thạo', { exact: true }),
  ).toBeVisible();
  await saveScreen(page, 'path');
});

test('a line typed to the tutor reaches it', async ({ page }) => {
  const tutor = await joinAsStandInTutor(await startConversation(page));
  try {
    await transcriptButton(page).click();
    const field = page.getByRole('textbox', { name: 'Gõ cho gia sư' });
    await field.fill('I am on leave next week.');
    await field.press('Enter');

    await expect
      .poll(() => tutor.asked())
      .toEqual(['I am on leave next week.']);
    await expect(field).toHaveValue('');
    await saveScreen(page, 'typed');
  } finally {
    await tutor.leave();
  }
});

test('a right answer of the quiz is marked right', async ({ page }) => {
  const roomName = await startConversation(page);
  // The database is shared by the tests of a run, so the words are unique.
  const run = randomUUID().slice(0, 8);
  const words = ['deadline', 'blocker', 'release', 'invite'].map(
    (word) => `${word} ${run}`,
  );
  for (const word of words) {
    await postNote(roomName, {
      kind: 'word',
      english: word,
      meaning: `Nghĩa của ${word}`,
      said: null,
    });
  }
  await postEnd(roomName);
  await page.getByRole('button', { name: 'Kết thúc' }).click();
  await expect(page).toHaveURL(`/conversations/${roomName}`);

  // The profile is updated in the background, so the page is opened until the
  // words are there.
  const prompt = page.getByTestId('quiz-prompt');
  await expect(async () => {
    await page.goto('/quiz');
    await expect(prompt).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: PROFILE_TIMEOUT });
  const asked = await prompt.textContent();
  await page
    .getByRole('button', { name: `Nghĩa của ${asked ?? ''}`, exact: true })
    .click();

  await expect(page.getByText('Đúng rồi!')).toBeVisible();
  await saveScreen(page, 'quiz');
});

test('the test that ends a topic is named to the tutor', async ({ page }) => {
  await registerAndOpenStart(page);
  await page.getByRole('link', { name: 'Lộ trình' }).click();
  const topic = page.getByRole('region', { name: 'Họp', exact: true });
  await topic.getByRole('heading', { name: 'Họp' }).click();
  await topic.getByRole('link', { name: 'Kiểm tra chủ đề' }).click();
  await expect(page.getByText('Bài: Kiểm tra: Họp')).toBeVisible();

  const token = nextRoomToken(page);
  await page.getByRole('button', { name: 'Bắt đầu' }).click();

  expect(
    JSON.parse(dispatchMetadataOfToken(await token) ?? 'null') as unknown,
  ).toMatchObject({ lessonId: 'test-meetings' });
});
