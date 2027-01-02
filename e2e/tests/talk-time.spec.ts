import { expect, test } from '@playwright/test';
import { addTalkTime } from './database.ts';
import {
  AGENT_JOIN_TIMEOUT,
  registerAndOpenStart,
  saveScreen,
  statusLine,
} from './lesson.ts';

/** The limit of the stack is 10 minutes (playwright.config.ts). */
const LIMIT_SECONDS = 600;

test('a lesson ends by itself when the talk time of the day is used up', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const email = await registerAndOpenStart(page);
  await expect(page.getByText('Hôm nay còn 10 phút nói chuyện.')).toBeVisible();

  await addTalkTime(email, LIMIT_SECONDS - 35);
  await page.reload();
  await expect(
    page.getByText('Hôm nay còn dưới 1 phút nói chuyện.'),
  ).toBeVisible();
  await saveScreen(page, 'talk-time-start');
  await page.getByRole('button', { name: 'Nói chuyện tự do' }).click();
  await expect(
    statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
  ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });
  await expect(page.getByText(/^Sắp hết giờ nói hôm nay/)).toBeVisible();
  await saveScreen(page, 'talk-time-ending');

  // Nobody presses Kết thúc: the Agent ends it.
  await expect(page).toHaveURL(/\/conversations\/conversation-[\w-]+$/, {
    timeout: 60_000,
  });
});

test('once the talk time of the day is used up, no lesson starts', async ({
  page,
}) => {
  const email = await registerAndOpenStart(page);
  await addTalkTime(email, LIMIT_SECONDS);

  // The page still shows the time from before: the backend refuses.
  await page.getByRole('button', { name: 'Nói chuyện tự do' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Bạn đã nói hết giờ hôm nay. Mai quay lại nhé.',
  );

  await expect(
    page.getByText(/Bạn vẫn nghe và chép, học từ và làm đố được/),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Nói chuyện tự do' }),
  ).toBeDisabled();
  await expect(page.getByRole('link', { name: 'Nghe và chép' })).toBeVisible();
  await saveScreen(page, 'talk-time-used-up');
});
