import { expect, test } from '@playwright/test';
import { registerNewUser } from './users.ts';

test('the nav marks the page you are on, and only that one', async ({
  page,
}) => {
  await page.goto('/');
  await registerNewUser(page);
  await expect(
    page.getByRole('heading', { name: 'Gia sư tiếng Anh của bạn' }),
  ).toBeVisible();
  // The pointer is over no link, so none shows its hover ground.
  await page.mouse.move(600, 600);

  const nav = page.getByRole('navigation', { name: 'Chính' });
  const current = nav.getByRole('link', { name: 'Học', exact: true });
  const other = nav.getByRole('link', { name: 'Lịch sử' });
  const none = 'rgba(0, 0, 0, 0)';

  await expect(current).toHaveAttribute('aria-current', 'page');
  await expect(current).not.toHaveCSS('background-color', none);
  await expect(other).not.toHaveAttribute('aria-current');
  await expect(other).toHaveCSS('background-color', none);
});
