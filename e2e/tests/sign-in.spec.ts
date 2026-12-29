import { expect, test } from '@playwright/test';
import { PASSWORD, registerNewUser, submitSignIn } from './users.ts';

test('a User who signed out signs in again with their password, and not with a wrong one', async ({
  page,
}) => {
  const startScreen = page.getByRole('heading', {
    name: 'Gia sư tiếng Anh của bạn',
  });
  await page.goto('/');
  const email = await registerNewUser(page);
  await expect(startScreen).toBeVisible();
  await page.getByRole('button', { name: 'Đăng xuất' }).click();

  await submitSignIn(page, email, 'not the right password');

  await expect(page.getByRole('alert')).toContainText(
    'Sai email hoặc mật khẩu.',
  );
  await expect(startScreen).toBeHidden();

  await submitSignIn(page, email, PASSWORD);

  await expect(startScreen).toBeVisible();
});
