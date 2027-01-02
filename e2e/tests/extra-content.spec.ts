import { expect, test } from '@playwright/test';
import { dispatchMetadataOfToken, nextRoomToken } from './agent-ingest.ts';
import { MESSAGE_WORDS } from './catalog.ts';
import {
  expectNoSidewaysScroll,
  registerAndOpenStart,
  saveScreen,
  shownLesson,
} from './lesson.ts';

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

test('a Member reads the words of a topic, and is quizzed on them', async ({
  page,
}) => {
  await registerAndOpenStart(page);
  await page.getByRole('link', { name: 'Kho từ' }).click();
  // The path they follow is shown; one without words is not there.
  const paths = page.getByRole('group', { name: 'Lộ trình' });
  await expect(
    paths.getByRole('button', { name: 'Công việc' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(paths.getByRole('button', { name: 'Nền tảng' })).toHaveCount(0);
  await saveScreen(page, 'words');
  await page.getByRole('link', { name: 'Nhắn tin' }).click();

  const list = page.getByRole('list', { name: 'Các từ' });
  await expect(list.getByRole('listitem')).toHaveCount(MESSAGE_WORDS.length);
  await expect(list.getByRole('listitem').first()).toContainText(
    'message /ˈmɛsɪdʒ/ danh từ',
  );
  await expect(list).toContainText('I got your message.');
  await saveScreen(page, 'topic-words');
  await page.setViewportSize({ width: 320, height: 568 });
  await expectNoSidewaysScroll(page);
  await saveScreen(page, 'topic-words-320');

  await page.getByRole('button', { name: 'Đố các từ này' }).click();
  const asked = await page.getByTestId('quiz-prompt').textContent();
  const meaning = MESSAGE_WORDS.find(
    ({ english }) => english === asked,
  )?.meaning;
  await page
    .getByRole('button', { name: meaning ?? 'missing', exact: true })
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
