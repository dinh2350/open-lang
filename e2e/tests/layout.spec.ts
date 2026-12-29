import { expect, type Locator, test } from '@playwright/test';
import { saveScreen } from './lesson.ts';
import { registerNewUser } from './users.ts';

/** Whether the element shows all of its text, with none of it cut off. */
async function showsAllItsText(element: Locator): Promise<boolean> {
  return element.evaluate((node) =>
    [node, ...node.querySelectorAll('*')].every(
      (part) =>
        part.scrollWidth <= part.clientWidth + 1 || part.clientWidth === 0,
    ),
  );
}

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

test('on a phone the four pages of the nav share one row', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/');
  await registerNewUser(page);
  await expect(
    page.getByRole('heading', { name: 'Gia sư tiếng Anh của bạn' }),
  ).toBeVisible();

  const links = page
    .getByRole('navigation', { name: 'Chính' })
    .getByRole('link');
  await expect(links).toHaveCount(4);
  const tops = await links.evaluateAll((all) =>
    all.map((link) => link.getBoundingClientRect().top),
  );
  expect(new Set(tops).size).toBe(1);
  const boxes = await links.evaluateAll((all) =>
    all.map((link) => link.getBoundingClientRect().width),
  );
  // They spread over the width rather than huddle at one end.
  const header = await page
    .getByRole('navigation', { name: 'Chính' })
    .boundingBox();
  expect(header?.width).toBeGreaterThanOrEqual(340);
  expect(boxes.every((width) => width >= 60)).toBe(true);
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
    .getByRole('button', { name: 'Sign out' })
    .boundingBox();
  const middle = (signOut?.y ?? 0) + (signOut?.height ?? 0) / 2;
  expect(middle).toBeGreaterThan(logo?.y ?? 0);
  expect(middle).toBeLessThan((logo?.y ?? 0) + (logo?.height ?? 0));
});

test('on a phone every character can be pressed, and Bắt đầu shows without scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/');
  await registerNewUser(page);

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
  await saveScreen(page, 'start-375');
});
