import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { postEnd, postNote } from './agent-ingest.ts';
import { saveScreen, startConversation, transcriptButton } from './lesson.ts';
import { joinAsStandInTutor } from './stand-in-tutor.ts';

/** The learner profile is updated in the background after the end marker. */
const PROFILE_TIMEOUT = 20_000;

test('Dịch shows the meaning under a line, and the card lights up as it is read', async ({
  page,
}) => {
  const tutor = await joinAsStandInTutor(await startConversation(page));
  try {
    await transcriptButton(page).click();
    await tutor.says('Could you help me?');

    await page.getByRole('button', { name: 'Dịch' }).click();

    await expect(
      page.getByText('Bản dịch thử: Could you help me?'),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Tập câu này' }).click();
    const card = page.getByRole('region', { name: 'Đọc câu này' });
    await tutor.hears('Could you');

    await expect(card.locator('[data-said="true"]')).toHaveText([
      'Could',
      'you',
    ]);
    await saveScreen(page, 'sentence-card');
  } finally {
    await tutor.leave();
  }
});

test('Ghép cặp pairs every phrase with its meaning', async ({ page }) => {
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
  await expect(async () => {
    await page.goto('/quiz');
    await expect(page.getByTestId('quiz-prompt')).toBeVisible({
      timeout: 2000,
    });
  }).toPass({ timeout: PROFILE_TIMEOUT });

  await page.getByRole('button', { name: 'Ghép cặp' }).click();
  for (const word of words) {
    await page.getByRole('button', { name: word, exact: true }).click();
    await page
      .getByRole('button', { name: `Nghĩa của ${word}`, exact: true })
      .click();
  }

  await expect(page.getByText('Ghép đúng hết rồi!')).toBeVisible();
  await saveScreen(page, 'matching');
});
