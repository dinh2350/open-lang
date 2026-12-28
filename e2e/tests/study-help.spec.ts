import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { postEnd, postNote, postTurn, secondsAgo } from './agent-ingest.ts';
import { makeOverdue } from './database.ts';
import { saveScreen, startConversation, transcriptButton } from './lesson.ts';
import { joinAsStandInTutor } from './stand-in-tutor.ts';

/** The learner profile is updated in the background after the end marker. */
const PROFILE_TIMEOUT = 20_000;

test('the Report shows how much the User said, and Đã học lists what they were taught', async ({
  page,
}) => {
  const roomName = await startConversation(page);
  // The database is shared by the tests of a run, so the sentence is unique.
  const sentence = `Could you walk me through step ${randomUUID()}?`;

  await postTurn(roomName, {
    role: 'user',
    text: 'Could you walk me through the timeline?',
    startedAt: secondsAgo(20),
    endedAt: secondsAgo(14),
  });
  await postNote(roomName, {
    kind: 'phrase',
    english: sentence,
    meaning: 'Bạn giải thích lịch trình giúp mình được không?',
    said: null,
  });
  await postEnd(roomName);
  await page.getByRole('button', { name: 'Kết thúc' }).click();

  await expect(page.getByText(/1 lượt nói \(6 giây\)/)).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Chính' })
    .getByRole('link', { name: 'Đã học' })
    .click();
  // The page asks once when it opens, so it is reloaded until the profile is in.
  await expect(async () => {
    await page.reload();
    await expect(
      page.getByRole('region', { name: 'Đang học (1)' }).getByText(sentence),
    ).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: PROFILE_TIMEOUT });

  await makeOverdue(sentence);
  await page.reload();

  await expect(
    page.getByRole('region', { name: 'Đến hạn ôn (1)' }).getByText(sentence),
  ).toBeVisible();
});

test('Ẩn chữ blurs what was said, and Hiện chữ brings it back', async ({
  page,
}) => {
  const tutor = await joinAsStandInTutor(await startConversation(page));
  try {
    await transcriptButton(page).click();
    await tutor.says('Could you walk me through the timeline?');
    const lines = page
      .getByRole('group', { name: 'Các lượt nói' })
      .locator('ol');
    await expect(lines).toContainText('walk me through');

    await page.getByRole('button', { name: 'Ẩn chữ' }).click();

    await expect(lines).toHaveCSS('filter', 'blur(6px)');
    await saveScreen(page, 'transcript-hidden');

    await page.getByRole('button', { name: 'Hiện chữ' }).click();

    await expect(lines).toHaveCSS('filter', 'none');
  } finally {
    await tutor.leave();
  }
});

test('tapping a word and Nói chậm lại ask the tutor in text', async ({
  page,
}) => {
  const tutor = await joinAsStandInTutor(await startConversation(page));
  try {
    await transcriptButton(page).click();
    await tutor.says('Can you meet the deadline, Lan?');

    await page.getByRole('button', { name: 'deadline', exact: true }).click();
    await page.getByRole('button', { name: 'Nói chậm lại' }).click();

    await expect
      .poll(() => tutor.asked())
      .toEqual([
        'Từ "deadline" nghĩa là gì?',
        'Bạn nói lại câu vừa rồi chậm hơn nhé.',
      ]);
    await saveScreen(page, 'tap-a-word');
  } finally {
    await tutor.leave();
  }
});
