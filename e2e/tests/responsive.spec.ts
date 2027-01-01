import { expect, type Locator, type Page, test } from '@playwright/test';
import { roomNameOfNextConversation } from './agent-ingest.ts';
import { makeAdmin } from './database.ts';
import {
  AGENT_JOIN_TIMEOUT,
  expectNoSidewaysScroll,
  registerAndOpenStart,
  saveScreen,
  statusLine,
  transcriptButton,
} from './lesson.ts';
import { joinAsStandInTutor } from './stand-in-tutor.ts';
import { PASSWORD, registerNewUser, submitSignIn } from './users.ts';

/** From the smallest phone still in use to a large desktop screen. */
const SCREENS = [
  { width: 320, height: 568 },
  { width: 375, height: 667 },
  { width: 430, height: 932 },
  { width: 844, height: 390 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
] as const;

const nameOf = ({ width, height }: { width: number; height: number }) =>
  `${String(width)}x${String(height)}`;

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (box === null) throw new Error(`${String(locator)} has no box`);
  return box;
}

/** The five controls are whole, in one row, and large enough for a thumb. */
async function expectOneRowOfControls(page: Page, at: string): Promise<void> {
  const buttons = page.locator('.controls-dock').getByRole('button');
  await expect(buttons).toHaveCount(5);
  const middles: number[] = [];
  for (const button of await buttons.all()) {
    await expect(button, at).toBeInViewport({ ratio: 1 });
    const { y, width, height } = await boxOf(button);
    expect(width, at).toBeGreaterThanOrEqual(44);
    expect(height, at).toBeGreaterThanOrEqual(44);
    middles.push(y + height / 2);
  }
  expect(Math.max(...middles) - Math.min(...middles), at).toBeLessThan(8);
}

/** Everything in the box is in sight. */
async function expectNothingToScroll(box: Locator, at: string): Promise<void> {
  await expect(box, at).toBeInViewport({ ratio: 1 });
  const hidden = await box.evaluate(
    (element) => element.scrollHeight - element.clientHeight,
  );
  expect(hidden, at).toBeLessThanOrEqual(1);
}

/**
 * The first few Users only: the end-to-end database keeps every User of every
 * run, and thousands of rows take longer to draw than this test waits.
 */
async function listFewUsers(page: Page): Promise<void> {
  await page.route('**/api/admin/users', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { users: unknown[] };
    await route.fulfill({
      response,
      json: { ...body, users: body.users.slice(0, 5) },
    });
  });
}

test('the room fits every screen, with the panel closed and open', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await registerAndOpenStart(page);
  await page.goto('/lessons');
  await page.getByRole('link', { name: 'Học tiếp: Gặp lần đầu' }).click();
  const room = roomNameOfNextConversation(page);
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(
    statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
  ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });
  const tutor = await joinAsStandInTutor(await room);
  const tasks = page.locator('.lesson-tasks');
  const lines = page.locator('.transcript-scroll');
  try {
    await tutor.says("Hi there! I'm Anna. Nice to meet you!");
    for (const screen of SCREENS) {
      const at = nameOf(screen);
      await page.setViewportSize(screen);
      await expectOneRowOfControls(page, at);
      await expectNothingToScroll(tasks, at);
      // The tutor has most of the screen.
      const stage = await boxOf(page.locator('.conversation-stage'));
      expect(stage.width, at).toBeGreaterThanOrEqual(screen.width * 0.9);
      expect(stage.height, at).toBeGreaterThanOrEqual(screen.height * 0.6);
      await saveScreen(page, `room-${at}`);

      await transcriptButton(page).click();
      await expect(lines, at).toBeVisible();
      await expectOneRowOfControls(page, at);
      await expectNothingToScroll(tasks, at);
      // Room for more than the one line of before.
      expect((await boxOf(lines)).height, at).toBeGreaterThanOrEqual(90);
      const panel = await boxOf(page.locator('.side-panel'));
      const besides = await boxOf(page.locator('.conversation-stage'));
      expect(
        besides.x + besides.width <= panel.x ||
          besides.y + besides.height <= panel.y,
        `${at}: the tutor is beside or above the panel`,
      ).toBe(true);
      await saveScreen(page, `room-panel-${at}`);
      await transcriptButton(page).click();
      await expect(lines, at).toBeHidden();
    }
  } finally {
    await tutor.leave();
  }
});

test('no page is wider than the screen', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const email = await registerNewUser(page);
  await page.getByRole('button', { name: 'Để sau' }).click();
  await expect(page.getByText(/^Bài tiếp theo/)).toBeVisible();
  // The new role holds from the next sign-in.
  await makeAdmin(email);
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await submitSignIn(page, email, PASSWORD);
  await expect(page.getByText(/^Bài tiếp theo/)).toBeVisible();

  await listFewUsers(page);
  for (const path of [
    '/',
    '/lessons',
    '/lessons/grammar',
    '/conversations',
    '/progress',
    '/quiz',
    '/words',
    '/listening',
    '/chat',
    '/admin/content',
    '/admin/users',
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    if (path === '/admin/users') {
      await expect(page.getByRole('table')).toBeVisible();
    }
    for (const screen of SCREENS) {
      await page.setViewportSize(screen);
      await test.step(`${path} at ${nameOf(screen)}`, () =>
        expectNoSidewaysScroll(page));
    }
  }
});

test('the header is one row on the smallest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await registerAndOpenStart(page);
  expect((await boxOf(page.getByRole('banner'))).height).toBeLessThanOrEqual(
    60,
  );
});

test('on a phone held sideways the pages of the nav are at the side', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await registerAndOpenStart(page);
  const nav = await boxOf(page.getByRole('navigation', { name: 'Chính' }));
  const main = await boxOf(page.getByRole('main'));
  expect(nav.width).toBeLessThanOrEqual(100);
  expect(main.x).toBeGreaterThanOrEqual(nav.x + nav.width);
  for (const link of await page
    .getByRole('navigation', { name: 'Chính' })
    .getByRole('link')
    .all()) {
    await expect(link).toBeInViewport({ ratio: 1 });
  }
});
