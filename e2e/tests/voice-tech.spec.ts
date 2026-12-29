import { expect, test } from '@playwright/test';
import { saveScreen, startConversation, transcriptButton } from './lesson.ts';
import { joinAsStandInTutor } from './stand-in-tutor.ts';

test('after speaking, Nghe lại tôi plays what was said', async ({ page }) => {
  // What the page plays, with how many bytes of sound it has.
  await page.addInitScript(() => {
    const played: number[] = [];
    Object.assign(globalThis, { playedBytes: played });
    const play = Reflect.get<HTMLMediaElement, 'play'>(
      HTMLMediaElement.prototype,
      'play',
    );
    HTMLMediaElement.prototype.play = async function () {
      if (this.src.startsWith('blob:')) {
        const sound = await (await fetch(this.src)).blob();
        await play.call(this);
        played.push(sound.size);
        return;
      }
      await play.call(this);
    };
  });
  const tutor = await joinAsStandInTutor(await startConversation(page));
  try {
    await transcriptButton(page).click();
    await page.getByRole('button', { name: 'Ghi giọng tôi' }).click();
    // Word that the User spoke can come from before the mic was last off, and
    // the mic then goes off again before anything is said: they say it again.
    await expect(async () => {
      // Off and on again, so the User starts to speak while all are listening.
      await page.getByRole('button', { name: 'Tắt mic' }).click();
      const speaking = tutor.hearsUserSpeak();
      await page.getByRole('button', { name: 'Bật mic' }).click();
      await speaking;

      // Turning the mic off ends the turn being said.
      await page.getByRole('button', { name: 'Tắt mic' }).click();
      const replay = page.getByRole('button', { name: 'Nghe lại tôi' });
      try {
        await expect(replay).toBeVisible({ timeout: 2000 });
      } catch (error) {
        await page.getByRole('button', { name: 'Bật mic' }).click();
        throw error;
      }
    }).toPass({ timeout: 40_000 });
  } finally {
    await tutor.leave();
  }
  await page.getByRole('button', { name: 'Nghe lại tôi' }).click();

  await expect
    .poll(() =>
      page.evaluate(
        () => (globalThis as unknown as { playedBytes: number[] }).playedBytes,
      ),
    )
    .toEqual([expect.any(Number)]);
  const [bytes = 0] = await page.evaluate(
    () => (globalThis as unknown as { playedBytes: number[] }).playedBytes,
  );
  expect(bytes).toBeGreaterThan(1000);
  await saveScreen(page, 'replay');
});
