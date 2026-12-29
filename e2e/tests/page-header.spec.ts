import { expect, type Locator, type Page, test } from '@playwright/test';
import { expectNoSidewaysScroll, registerAndOpenStart } from './lesson.ts';

const WIDE = { width: 1280, height: 800 };
const PHONE = { width: 375, height: 667 };

/** The box of an element on the page, which must be there. */
async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (box === null) {
    throw new Error(`${String(locator)} has no box`);
  }
  return box;
}

/** The page's H1 is under the header, or beside it when it is a column. */
async function expectHeadingClearOfHeader(page: Page): Promise<void> {
  const header = await boxOf(page.getByRole('banner'));
  const heading = await boxOf(page.getByRole('heading', { level: 1 }));
  expect(
    heading.y >= header.y + header.height ||
      heading.x >= header.x + header.width,
    `the H1 at ${JSON.stringify(heading)}, the header at ${JSON.stringify(header)}`,
  ).toBe(true);
}

/** The page is no taller than the window, so it does not scroll. */
async function expectNoPageScroll(page: Page): Promise<void> {
  const { scrollHeight, innerHeight } = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
  }));
  expect(scrollHeight, 'the page height').toBeLessThanOrEqual(innerHeight);
}

test('the header covers no part of the sign-in, Start and History pages', async ({
  page,
}) => {
  for (const viewport of [WIDE, PHONE]) {
    await page.setViewportSize(viewport);
    await page.goto('/sign-in');
    await expect(
      page.getByRole('heading', { name: 'Đăng nhập' }),
    ).toBeVisible();
    await expectHeadingClearOfHeader(page);
    await expectNoPageScroll(page);
  }

  await page.setViewportSize(WIDE);
  await registerAndOpenStart(page);

  for (const viewport of [WIDE, PHONE]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Gia sư tiếng Anh của bạn' }),
    ).toBeVisible();
    // The screen is at its full height once the next lesson has loaded.
    await expect(page.getByText(/^Bài tiếp theo/)).toBeVisible();
    await expectHeadingClearOfHeader(page);
    await expectNoSidewaysScroll(page);
    await expect(page.getByRole('button', { name: 'Bắt đầu' })).toBeInViewport({
      ratio: 1,
    });

    await page.goto('/conversations');
    await expect(
      page.getByRole('heading', { name: 'Lịch sử học', level: 1 }),
    ).toBeVisible();
    await expectHeadingClearOfHeader(page);
  }
});
