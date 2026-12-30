import { expect, test } from '@playwright/test';
import { registerNewUser } from './users.ts';

const { E2E_INVITE_CODE, E2E_INVITED_FRONTEND_URL } = process.env;

test.use({ baseURL: E2E_INVITED_FRONTEND_URL });

test('only a person with the invite code can register', async ({ page }) => {
  if (E2E_INVITE_CODE === undefined) {
    throw new Error('playwright.config.ts sets E2E_INVITE_CODE');
  }
  const startScreen = page.getByRole('heading', {
    name: 'Gia sư tiếng Anh của bạn',
  });
  const inviteCode = page.getByLabel('Mã mời');
  const submit = page.getByRole('button', { name: 'Đăng ký' });

  await page.goto('/');
  await registerNewUser(page);
  await expect(page.getByText('Hãy nhập mã mời.')).toBeVisible();

  await inviteCode.fill('not-the-invite-code');
  await submit.click();
  await expect(page.getByRole('alert')).toContainText('Mã mời không đúng.');
  await expect(startScreen).toBeHidden();

  await inviteCode.fill(E2E_INVITE_CODE);
  await submit.click();
  await expect(startScreen).toBeVisible();
});
