import { expect, type Locator, type Page, test } from '@playwright/test';
import { roomNameOfNextConversation } from './agent-ingest.ts';
import {
  AGENT_JOIN_TIMEOUT,
  pretendToHaveAGpu,
  registerAndOpenStart,
  saveScreen,
  shownLesson,
  statusLine,
  transcriptButton,
} from './lesson.ts';

// Last of all the files: drawing a moving character under software WebGL loads
// the CPU, and a test after it would wait too long for the Agent.

/** The tutor, as the Aura or as the character. */
function tutor(page: Page): Locator {
  return page.getByRole('img', { name: 'Giọng nói của Gia sư' });
}

const start = (page: Page) => page.getByRole('button', { name: 'Bắt đầu' });

test('the character chosen on the Start screen is kept, and teaches a role play too', async ({
  page,
}) => {
  await pretendToHaveAGpu(page);
  await registerAndOpenStart(page);
  await expect(page.getByRole('radio', { name: 'Maya' })).toBeChecked();
  const saved = page.waitForResponse('**/api/auth/me');
  await page.getByRole('radio', { name: 'Zuri' }).click();
  expect((await saved).ok()).toBe(true);
  await saveScreen(page, 'character-chosen');

  // Another page load: only the account remembers.
  await page.goto('/lessons');
  await (
    await shownLesson(
      page,
      'Chào hỏi, giới thiệu',
      'Nhập vai: Cà phê với người mới',
    )
  )
    .getByRole('link', { name: 'Học bài này' })
    .click();
  await expect(page.getByRole('radio', { name: 'Zuri' })).toBeChecked();
  await teaches(page, 'zuri', 'cafe');
});

test('Maya teaches in the study when nobody was chosen', async ({ page }) => {
  await pretendToHaveAGpu(page);
  await registerAndOpenStart(page);
  await teaches(page, 'maya', 'study');
});

/** Starts the Conversation, sees the character in its place, and ends it. */
async function teaches(
  page: Page,
  character: string,
  backdrop: string,
): Promise<void> {
  const loaded = page.waitForResponse(`**/avatars/${character}.glb`);
  const roomName = roomNameOfNextConversation(page);
  await start(page).click();
  await expect(
    statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
  ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });

  expect((await loaded).ok()).toBe(true);
  await expect(tutor(page)).toHaveAttribute('data-backdrop', backdrop, {
    timeout: AGENT_JOIN_TIMEOUT,
  });
  // The character plays the voice, so the room's own player is silent.
  await expect
    .poll(
      () =>
        page
          .locator('audio')
          .evaluateAll((players) =>
            players.map((player) => (player as HTMLAudioElement).volume),
          ),
      // The character loads slowly on a small machine that draws in software.
      { timeout: AGENT_JOIN_TIMEOUT },
    )
    .toEqual([0]);
  await saveScreen(page, `avatar-${character}`);
  // On a phone with the panel open the character is small, and still there.
  await page.setViewportSize({ width: 375, height: 667 });
  await transcriptButton(page).click();
  await expect
    .poll(
      async () => (await tutor(page).locator('canvas').boundingBox())?.width,
    )
    .toBeGreaterThan(100);
  await saveScreen(page, `avatar-${character}-panel-375`);
  // Ends at once, so the character stops being drawn and the CPU settles.
  await page.getByRole('button', { name: 'Kết thúc' }).click();
  await expect(page).toHaveURL(`/conversations/${await roomName}`);
}
