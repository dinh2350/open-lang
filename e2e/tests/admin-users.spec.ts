import { type Browser, expect, type Page, test } from '@playwright/test';
import { makeAdmin } from './database.ts';
import { registerAndOpenStart } from './lesson.ts';
import { PASSWORD, registerNewUser, submitSignIn } from './users.ts';

function startScreen(page: Page) {
  return page.getByRole('heading', { name: 'Gia sư tiếng Anh của bạn' });
}

/** The page of a new Member, in a browser session of its own. */
async function openAsMember(browser: Browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/');
  const email = await registerNewUser(page);
  await expect(startScreen(page)).toBeVisible();
  return { page, email, close: () => context.close() };
}

/** Makes this page's new User an Admin and opens the Users page. */
async function openUsersAsAdmin(page: Page): Promise<void> {
  await page.goto('/');
  const email = await registerNewUser(page);
  await expect(startScreen(page)).toBeVisible();
  await makeAdmin(email);
  // The reload signs the User in again, with their new Role.
  await page.reload();
  await page.getByRole('link', { name: 'Người dùng' }).click();
  await expect(page.getByRole('heading', { name: 'Người dùng' })).toBeVisible();
}

test('a Member sees no admin link, and the Users page sends them to Start', async ({
  page,
}) => {
  await registerAndOpenStart(page);
  await expect(page.getByRole('link', { name: 'Người dùng' })).toHaveCount(0);

  await page.goto('/admin/users');

  await expect(startScreen(page)).toBeVisible();
  await expect(page).toHaveURL('/');
});

test('an Admin makes a Member an Admin', async ({ page, browser }) => {
  const member = await openAsMember(browser);
  await openUsersAsAdmin(page);

  const role = page.getByRole('combobox', {
    name: `Vai trò của ${member.email}`,
  });
  await role.click();
  await page.getByRole('option', { name: 'Admin' }).click();
  await expect(role).toContainText('Admin');
  await expect(role).toBeEnabled();

  await member.page.reload();
  await expect(
    member.page.getByRole('link', { name: 'Người dùng' }),
  ).toBeVisible();
  await member.close();
});

test('a User an Admin locks is kept out until they are unlocked', async ({
  page,
  browser,
}) => {
  const member = await openAsMember(browser);
  await openUsersAsAdmin(page);
  const lock = page.getByRole('button', {
    name: `Khoá ${member.email}`,
    exact: true,
  });
  const unlock = page.getByRole('button', {
    name: `Mở khoá ${member.email}`,
    exact: true,
  });

  await lock.click();
  await expect(unlock).toBeVisible();

  // The session they had open ends too.
  await member.page.reload();
  await submitSignIn(member.page, member.email, PASSWORD);
  await expect(member.page.getByRole('alert')).toContainText(
    'Tài khoản của bạn đang bị khoá.',
  );

  await unlock.click();
  await expect(lock).toBeVisible();
  await submitSignIn(member.page, member.email, PASSWORD);
  await expect(startScreen(member.page)).toBeVisible();
  await member.close();
});

test('a new password from an Admin signs the User out, and replaces the old one', async ({
  page,
  browser,
}) => {
  const newPassword = 'a brand new password';
  const member = await openAsMember(browser);
  await openUsersAsAdmin(page);

  await page
    .getByRole('button', { name: `Đặt mật khẩu mới cho ${member.email}` })
    .click();
  await page
    .getByRole('textbox', { name: `Mật khẩu mới cho ${member.email}` })
    .fill(newPassword);
  await page.getByRole('button', { name: 'Lưu mật khẩu' }).click();
  await expect(
    page.getByText(`${member.email} bị đăng xuất ở mọi nơi.`),
  ).toBeVisible();

  await member.page.reload();
  await submitSignIn(member.page, member.email, PASSWORD);
  await expect(member.page.getByRole('alert')).toContainText(
    'Sai email hoặc mật khẩu.',
  );
  await submitSignIn(member.page, member.email, newPassword);
  await expect(startScreen(member.page)).toBeVisible();
  await member.close();
});
