import { randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';
import { standInForGoogle } from './google.ts';
import { PASSWORD, registerNewUser } from './users.ts';

const { E2E_INVITE_CODE = '', E2E_INVITED_FRONTEND_URL } = process.env;

// The app as it is deployed: a production build that takes an invite code.
test.use({ baseURL: E2E_INVITED_FRONTEND_URL });

const startScreen = (page: Page) =>
  page.getByRole('heading', { name: 'Gia sư tiếng Anh của bạn' });

async function continueWithGoogle(page: Page, email: string): Promise<void> {
  await page.getByRole('link', { name: 'Tiếp tục với Google' }).click();
  await page.getByRole('link', { name: email }).click();
}

const signOut = (page: Page) =>
  page.getByRole('button', { name: 'Đăng xuất' }).click();

test('a new person comes in with Google and the invite code, and the next time with Google alone', async ({
  page,
}) => {
  const email = `e2e-${randomUUID()}@example.test`;
  await standInForGoogle(page, { sub: randomUUID(), email });
  await page.goto('/');
  await expect(
    page.getByRole('link', { name: 'Tiếp tục với Facebook' }),
  ).toBeHidden();

  await continueWithGoogle(page, email);
  await expect(page.getByText(email)).toBeVisible();
  await page.getByLabel('Mã mời').fill('not-the-invite-code');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(page.getByRole('alert')).toContainText('Mã mời không đúng.');
  await page.getByLabel('Mã mời').fill(E2E_INVITE_CODE);
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(startScreen(page)).toBeVisible();

  await signOut(page);
  await continueWithGoogle(page, email);
  await expect(startScreen(page)).toBeVisible();

  await page.reload();
  await expect(startScreen(page)).toBeVisible();
});

/** Registers a person with a password, and signs them out; gives their email. */
async function registerWithPassword(page: Page): Promise<string> {
  await page.goto('/');
  const email = await registerNewUser(page);
  await page.getByLabel('Mã mời').fill(E2E_INVITE_CODE);
  await page.getByRole('button', { name: 'Đăng ký' }).click();
  await expect(startScreen(page)).toBeVisible();
  await signOut(page);
  return email;
}

test('a person with a password links Google with it once', async ({ page }) => {
  const email = await registerWithPassword(page);
  await standInForGoogle(page, { sub: randomUUID(), email });

  await continueWithGoogle(page, email);
  await expect(page.getByText('Email này đã có tài khoản.')).toBeVisible();
  await page.getByLabel('Mật khẩu').fill(PASSWORD);
  await page.getByRole('button', { name: 'Liên kết' }).click();
  await expect(startScreen(page)).toBeVisible();

  await signOut(page);
  await continueWithGoogle(page, email);
  await expect(startScreen(page)).toBeVisible();
});

test('a person whose address Google hosts goes straight to the app, without the password', async ({
  page,
}) => {
  const email = await registerWithPassword(page);
  await standInForGoogle(page, {
    sub: randomUUID(),
    email,
    hd: 'example.test',
  });

  await continueWithGoogle(page, email);
  await expect(startScreen(page)).toBeVisible();
});
