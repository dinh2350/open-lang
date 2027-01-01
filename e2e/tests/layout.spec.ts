import { expect, test } from '@playwright/test';
import { registerAndOpenStart, saveScreen, showsAllItsText } from './lesson.ts';
import { registerNewUser } from './users.ts';

test('the Gửi button of Hỏi gia sư shows its whole label', async ({ page }) => {
  await page.goto('/');
  await registerNewUser(page);
  await expect(
    page.getByRole('heading', { name: 'Gia sư tiếng Anh của bạn' }),
  ).toBeVisible();
  await page.goto('/chat');

  const send = page.getByRole('button', { name: 'Gửi' });
  await expect(send).toBeVisible();
  expect(await showsAllItsText(send)).toBe(true);
});

test('on a phone the six pages of the nav share one row at the foot of the screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/');
  await registerNewUser(page);
  await expect(
    page.getByRole('heading', { name: 'Gia sư tiếng Anh của bạn' }),
  ).toBeVisible();

  const links = page
    .getByRole('navigation', { name: 'Chính' })
    .getByRole('link');
  await expect(links).toHaveCount(6);
  const tops = await links.evaluateAll((all) =>
    all.map((link) => link.getBoundingClientRect().top),
  );
  expect(new Set(tops).size).toBe(1);
  const boxes = await links.evaluateAll((all) =>
    all.map((link) => link.getBoundingClientRect().width),
  );
  await expect(links.first()).toBeInViewport({ ratio: 1 });
  expect(Math.min(...tops)).toBeGreaterThan(600);
  // They spread over the width rather than huddle at one end.
  const header = await page
    .getByRole('navigation', { name: 'Chính' })
    .boundingBox();
  expect(header?.width).toBeGreaterThanOrEqual(340);
  expect(boxes.every((width) => width >= 56)).toBe(true);

  // Even the narrowest phone shows each name whole, on one line.
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(links.last()).toBeInViewport({ ratio: 1 });
  await expect(links.first()).toBeInViewport({ ratio: 1 });
  const heights = await links.evaluateAll((all) =>
    all.map((link) => link.getBoundingClientRect().height),
  );
  expect(new Set(heights).size).toBe(1);
});

test('on a phone Sign out shares the first row with the logo', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/');
  await registerNewUser(page);
  await expect(
    page.getByRole('heading', { name: 'Gia sư tiếng Anh của bạn' }),
  ).toBeVisible();

  const logo = await page
    .getByRole('link', { name: 'Open Lang' })
    .boundingBox();
  const signOut = await page
    .getByRole('button', { name: 'Đăng xuất' })
    .boundingBox();
  const middle = (signOut?.y ?? 0) + (signOut?.height ?? 0) / 2;
  expect(middle).toBeGreaterThan(logo?.y ?? 0);
  expect(middle).toBeLessThan((logo?.y ?? 0) + (logo?.height ?? 0));
});

test('on a phone every character can be pressed, and Bắt đầu shows without scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await registerAndOpenStart(page);
  // White on the blue card, whatever colour the page gives its paragraphs.
  await expect(page.locator('.start-title')).toHaveCSS(
    'color',
    'rgb(255, 255, 255)',
  );

  const faces = page.getByRole('radio');
  await expect(faces).toHaveCount(8);
  for (const face of await faces.all()) {
    const box = await face.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(375);
  }
  await expect(page.getByText(/^Bài tiếp theo/)).toBeVisible();
  for (const name of ['Bắt đầu', 'Nói chuyện tự do']) {
    await expect(page.getByRole('button', { name })).toBeInViewport({
      ratio: 1,
    });
  }
  // The bar at the foot covers neither.
  const nav = await page
    .getByRole('navigation', { name: 'Chính' })
    .boundingBox();
  const free = await page
    .getByRole('button', { name: 'Nói chuyện tự do' })
    .boundingBox();
  expect((free?.y ?? 0) + (free?.height ?? 0)).toBeLessThanOrEqual(nav?.y ?? 0);
  await saveScreen(page, 'start-375');
});
