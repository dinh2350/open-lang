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
  await page.getByRole('link', { name: 'Ghi chép', exact: true }).click();
  await page.getByRole('button', { name: 'Bắt đầu ghi' }).click();
  await expect(page.getByText('Đang nghe', { exact: true })).toBeVisible();
}

test('a Meeting is listened to, kept over a reload, and ends in notes', async ({
  page,
}) => {
  await enterRoom(page);
  await page
    .getByRole('textbox', { name: 'Ghi chú của bạn' })
    .fill('khách chê giá cao');
  await page.getByRole('button', { name: 'Tôi vừa lỡ gì?' }).click();
  await expect(page.getByText('Trả lời thử: Tôi vừa lỡ gì?')).toBeVisible();
  await page.getByRole('button', { name: 'Đóng' }).click();
  await saveScreen(page, 'notes-room');
  await page.getByRole('button', { name: 'Lời đã nói' }).click();
  await expect(page.getByText(/^Anh Nam gửi lại báo giá/)).toBeVisible();
  await page.waitForResponse(
    (response) => response.url().endsWith('/lines') && response.ok(),
  );

  await page.reload();
  await expect(
    page.getByRole('textbox', { name: 'Ghi chú của bạn' }),
  ).toHaveValue('khách chê giá cao');
  await page.getByRole('button', { name: 'Xong', exact: true }).click();

  await expect(
    page.getByRole('heading', { level: 1, name: 'Cuộc họp thử nghiệm' }),
  ).toBeVisible();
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
    .getByRole('button', { name: 'Câu gốc của: Khách muốn giảm 10%' })
    .click();
  await expect(page.getByText(/Chào mọi người, hôm nay/)).toBeVisible();
});

test('two sides take turns, and the talk becomes minutes when asked', async ({
  page,
}) => {
  await registerAndOpenStart(page);
  await page.getByRole('link', { name: 'Phiên dịch', exact: true }).click();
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
      .getByRole('group', { name: 'Điều khiển việc nghe' })
      .getByRole('button')
      .all()) {
      await expect(button).toBeInViewport({ ratio: 1 });
    }
  }
});
