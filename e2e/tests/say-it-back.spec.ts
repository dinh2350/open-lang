import { expect, type Page, test } from '@playwright/test';
import { registerAndOpenStart, saveScreen } from './lesson.ts';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

test('a sentence is read aloud, recorded and played, also when the hint cannot load', async ({
  page,
}) => {
  await page.addInitScript(() => {
    // Headless Chromium has no voice; what it is asked to say is written down.
    speechSynthesis.speak = ({ text }) => {
      document.documentElement.dataset.said = text;
    };
    globalThis.Audio = class extends Audio {
      constructor(src?: string) {
        super(src);
        this.addEventListener('playing', () => {
          document.documentElement.dataset.played = this.src;
        });
      }
    };
  });
  // The model is a 45 MB download from another site: the test never makes it.
  await page.route('https://huggingface.co/**', (route) => route.abort());
  await registerAndOpenStart(page);
  await page.goto('/listening');
  await button(page, 'Nghe').click();
  const said =
    (await page.locator('html').getAttribute('data-said')) ?? 'nothing said';
  await page.getByRole('textbox', { name: 'Bạn nghe được gì?' }).fill(said);
  await button(page, 'Kiểm tra').click();

  await button(page, 'Ghi giọng tôi').click();
  await expect(page.getByText('Đang ghi.')).toBeVisible();
  await saveScreen(page, 'say-it-back-recording');
  // Stopped sooner, there may be no sound in it yet.
  const now = () => page.evaluate(() => performance.now());
  const started = await now();
  await expect.poll(now).toBeGreaterThan(started + 1500);
  await button(page, 'Dừng ghi').click();
  await button(page, 'Nghe lại tôi').click();
  await expect(page.locator('html')).toHaveAttribute('data-played', /^blob:/);

  await page.getByRole('switch', { name: 'Gợi ý từ nên nghe lại' }).click();
  await expect(page.getByText('Chưa gợi ý được cho câu này.')).toBeVisible({
    timeout: 20_000,
  });
  await expect(button(page, 'Nghe lại tôi')).toBeEnabled();
  await saveScreen(page, 'say-it-back-no-hint');
  await page.setViewportSize({ width: 375, height: 667 });
  await saveScreen(page, 'say-it-back-no-hint-375');
  await button(page, 'Câu tiếp').click();
  await expect(page.getByText('Câu 2/8')).toBeVisible();
  await expect(button(page, 'Ghi giọng tôi')).toHaveCount(0);
});
