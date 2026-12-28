import { expect, type Locator, type Page, test } from '@playwright/test';
import { roomNameOfNextConversation } from './agent-ingest.ts';
import {
  AGENT_JOIN_TIMEOUT,
  pretendToHaveAGpu,
  registerAndOpenStart,
  saveScreen,
  statusLine,
} from './lesson.ts';

// Last of all the files: drawing a moving character under software WebGL loads
// the CPU, and a test after it would wait too long for the Agent.

/** The tutor, as the Aura or as the character. */
function tutor(page: Page): Locator {
  return page.getByRole('img', { name: 'Giọng nói của Gia sư' });
}

for (const [lesson, backdrop, model] of [
  ['meetings-progress', 'study', 'woman'],
  ['role-coffee', 'cafe', 'man'],
] as const) {
  test(`the ${model} is drawn in the ${backdrop} for ${lesson}`, async ({
    page,
  }) => {
    await pretendToHaveAGpu(page);
    await registerAndOpenStart(page);
    await page.goto(`/?lesson=${lesson}`);
    const loaded = page.waitForResponse(`**/avatars/${model}.glb`);
    const roomName = roomNameOfNextConversation(page);
    await page.getByRole('button', { name: 'Bắt đầu' }).click();
    await expect(
      statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
    ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });

    expect((await loaded).ok()).toBe(true);
    await expect(tutor(page)).toHaveAttribute('data-backdrop', backdrop, {
      timeout: AGENT_JOIN_TIMEOUT,
    });
    // The character plays the voice, so the room's own player is silent.
    await expect
      .poll(() =>
        page
          .locator('audio')
          .evaluateAll((players) =>
            players.map((player) => (player as HTMLAudioElement).volume),
          ),
      )
      .toEqual([0]);
    await saveScreen(page, `avatar-${model}`);
    // Ends at once, so the character stops being drawn and the CPU settles.
    await page.getByRole('button', { name: 'Kết thúc' }).click();
    await expect(page).toHaveURL(`/conversations/${await roomName}`);
  });
}
