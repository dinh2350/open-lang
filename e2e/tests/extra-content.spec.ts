import { expect, test } from '@playwright/test';
import { dispatchMetadataOfToken, nextRoomToken } from './agent-ingest.ts';
import { registerAndOpenStart, saveScreen, shownLesson } from './lesson.ts';

const ROLE_PLAY = 'Nhập vai: Cà phê với người mới';

test('a role play is given to the tutor', async ({ page }) => {
  await registerAndOpenStart(page);
  await page.getByRole('link', { name: 'Lộ trình' }).click();
  await (
    await shownLesson(page, 'Chào hỏi, giới thiệu', ROLE_PLAY)
  )
    .getByRole('link', { name: 'Học bài này' })
    .click();
  await expect(page.getByText(`Bài: ${ROLE_PLAY}`)).toBeVisible();

  const token = nextRoomToken(page);
  await page.getByRole('button', { name: 'Bắt đầu' }).click();

  expect(
    JSON.parse(dispatchMetadataOfToken(await token) ?? 'null') as unknown,
  ).toMatchObject({
    lesson: {
      kind: 'role_play',
      title: ROLE_PLAY,
      role: { character: 'a friendly new colleague' },
    },
  });
});

test("a pack's quiz marks a right answer", async ({ page }) => {
  await registerAndOpenStart(page);
  await page.getByRole('link', { name: 'Kho từ' }).click();
  await page.getByRole('button', { name: 'Tiến độ', exact: true }).click();
  await expect(
    page.getByRole('list', { name: 'Tiến độ' }).getByRole('listitem'),
  ).toHaveCount(20);
  await saveScreen(page, 'words');

  await page.getByRole('button', { name: 'Đố gói này' }).click();
  const asked = await page.getByTestId('quiz-prompt').textContent();
  const meanings: Readonly<Record<string, string>> = {
    deadline: 'hạn chót',
    milestone: 'mốc quan trọng',
    blocker: 'điều gây tắc',
    'on track': 'đúng tiến độ',
    'behind schedule': 'chậm tiến độ',
    estimate: 'ước lượng',
    scope: 'phạm vi',
    deliverable: 'sản phẩm bàn giao',
    priority: 'mức ưu tiên',
    backlog: 'việc tồn đọng',
    sprint: 'chu kỳ làm việc',
    roadmap: 'lộ trình',
    delay: 'sự trì hoãn',
    progress: 'tiến độ',
    complete: 'hoàn thành',
    assign: 'giao việc',
    handover: 'bàn giao',
    workload: 'khối lượng việc',
    capacity: 'sức làm được',
    launch: 'ra mắt',
  };
  await page
    .getByRole('button', { name: meanings[asked ?? ''], exact: true })
    .click();

  await expect(page.getByText('Đúng rồi!')).toBeVisible();
});

test('a written question gets an answer', async ({ page }) => {
  await registerAndOpenStart(page);
  await page.getByRole('link', { name: 'Hỏi gia sư' }).click();

  const field = page.getByRole('textbox', { name: 'Câu hỏi của bạn' });
  await field.fill('since là gì?');
  await field.press('Enter');

  await expect(
    page.getByRole('list', { name: 'Trò chuyện' }).getByRole('listitem'),
  ).toHaveText(['Bạn: since là gì?', 'Gia sư: Trả lời thử: since là gì?']);
  await saveScreen(page, 'chat');
});
