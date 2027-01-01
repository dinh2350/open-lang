import { expect, type Page, test } from '@playwright/test';
import {
  expectNoSidewaysScroll,
  registerAndOpenStart,
  saveScreen,
} from './lesson.ts';

const SCREENS = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
];

async function enterRoom(page: Page): Promise<void> {
  await registerAndOpenStart(page);
  await page.getByRole('link', { name: 'Họp', exact: true }).click();
  await page.getByRole('link', { name: 'Ghi chép', exact: true }).click();
  await page.getByLabel('Họp về việc gì?').fill('Báo giá');
  await page.getByRole('button', { name: 'Vào phòng họp' }).click();
  await page.getByRole('button', { name: 'Khách đã đồng ý, bắt đầu' }).click();
  await expect(
    page.getByText('Vui lòng gửi báo giá trước thứ sáu.'),
  ).toBeVisible();
}

test('a Meeting is written down, kept over a reload, and ends in minutes', async ({
  page,
}) => {
  await enterRoom(page);
  await saveScreen(page, 'meeting-room');
  await page.waitForResponse(
    (response) => response.url().endsWith('/lines') && response.ok(),
  );

  await page.reload();
  await expect(page.getByText('Giá là năm mươi nghìn đô.')).toBeVisible();
  await page.getByRole('button', { name: 'Kết thúc', exact: true }).click();
  await page.getByRole('button', { name: 'Kết thúc và viết biên bản' }).click();

  await expect(page.getByText('Tóm tắt thử nghiệm.')).toBeVisible();
  const ticked = page.waitForResponse(
    (response) => response.url().includes('/tasks/') && response.ok(),
  );
  await page.getByRole('checkbox', { name: /^Gửi báo giá/ }).check();
  await ticked;
  await page.reload();
  await expect(
    page.getByRole('checkbox', { name: /^Gửi báo giá/ }),
  ).toBeChecked();
  await saveScreen(page, 'meeting-notes');

  await page
    .getByRole('link', { name: 'Xem câu gốc của: Quyết định thử nghiệm.' })
    .click();
  await expect(
    page.getByText('Hello, thank you for meeting us.'),
  ).toBeInViewport();
});

test('two sides take turns, and the talk becomes minutes when asked', async ({
  page,
}) => {
  await registerAndOpenStart(page);
  await page.getByRole('link', { name: 'Họp', exact: true }).click();
  await page.getByRole('button', { name: 'Bắt đầu phiên dịch' }).click();

  await page.getByRole('button', { name: 'Bấm để nói' }).click();
  await expect(
    page.getByText('The price is fifty thousand dollars.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Tap to speak' }).click();
  await expect(
    page.getByText('Xin chào, cảm ơn đã gặp chúng tôi.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Tap when you finish' }).click();
  await saveScreen(page, 'interpret-room');

  for (const size of SCREENS) {
    await page.setViewportSize(size);
    await expectNoSidewaysScroll(page);
    for (const button of await page.getByRole('button').all()) {
      await expect(button).toBeInViewport({ ratio: 1 });
    }
  }

  await page.getByRole('button', { name: 'Xong' }).click();
  await page.getByRole('button', { name: 'Kết thúc' }).click();
  await page.getByRole('button', { name: 'Viết biên bản' }).click();
  await expect(page.getByText('Tóm tắt thử nghiệm.')).toBeVisible();
});

test('the room fits every screen, with all its controls in sight', async ({
  page,
}) => {
  await enterRoom(page);
  for (const size of SCREENS) {
    await page.setViewportSize(size);
    await expectNoSidewaysScroll(page);
    for (const button of await page
      .getByRole('group', { name: 'Điều khiển cuộc họp' })
      .getByRole('button')
      .all()) {
      await expect(button).toBeInViewport({ ratio: 1 });
    }
  }
});
