import { expect, type Page, test } from '@playwright/test';
import {
  expectNoSidewaysScroll,
  registerAndOpenStart,
  saveScreen,
} from './lesson.ts';

async function enterRoom(page: Page): Promise<void> {
  await registerAndOpenStart(page);
  await page.getByRole('link', { name: 'Họp', exact: true }).click();
  await page.getByLabel('Họp về việc gì?').fill('Báo giá');
  await page.getByRole('button', { name: 'Vào phòng họp' }).click();
  await page.getByRole('button', { name: 'Khách đã đồng ý, bắt đầu' }).click();
  await expect(
    page.getByText('Vui lòng gửi báo giá trước thứ sáu.'),
  ).toBeVisible();
}

test('a Meeting is interpreted, kept over a reload, and ends in minutes', async ({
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

test('the room fits every screen, with all its controls in sight', async ({
  page,
}) => {
  await enterRoom(page);
  await page.getByRole('button', { name: 'Đối diện' }).click();
  for (const size of [
    { width: 320, height: 568 },
    { width: 390, height: 844 },
    { width: 844, height: 390 },
    { width: 1280, height: 800 },
  ]) {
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
