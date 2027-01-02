import { randomUUID } from 'node:crypto';
import type { ImportFile } from '@open-lang/shared';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { dispatchMetadataOfToken, nextRoomToken } from './agent-ingest.ts';
import { makeAdmin } from './database.ts';
import {
  AGENT_JOIN_TIMEOUT,
  expectNoSidewaysScroll,
  registerAndOpenStart,
  saveScreen,
  statusLine,
} from './lesson.ts';
import { PASSWORD, registerNewUser, submitSignIn } from './users.ts';

/** A file with a path of its own, so every run brings in something new. */
function newFile(): ImportFile {
  const run = randomUUID().slice(0, 8);
  const sentences = [
    { english: `Train ${run} leaves at noon.`, meaning: 'Tàu chạy lúc trưa.' },
    { english: `Is this train ${run}?`, meaning: 'Đây đúng tàu chưa?' },
    { english: `I missed train ${run}.`, meaning: 'Mình lỡ tàu.' },
  ];
  return {
    path: {
      slug: `travel-${run}`,
      title: `Du lịch ${run}`,
      audience: 'Người hay đi xa',
      kind: 'extra',
    },
    stages: [
      {
        key: `station-${run}`,
        title: `Ở nhà ga ${run}`,
        intro: 'Mua vé và lên tàu.',
        support: 2,
        topics: [
          {
            key: `trains-${run}`,
            title: `Đi tàu ${run}`,
            words: [
              {
                key: `platform-${run}`,
                english: `platform ${run}`,
                partOfSpeech: 'noun',
                meaning: 'sân ga',
              },
            ],
            lessons: ['a', 'b'].map((part) => ({
              key: `trains-${run}-${part}`,
              kind: 'lesson',
              title: `Hỏi giờ tàu ${part}`,
              goal: 'Hỏi được giờ tàu và sân ga.',
              sentences,
              tasks: ['Hỏi giờ tàu', 'Hỏi sân ga'],
            })),
          },
        ],
      },
    ],
  };
}

async function openContentAsAdmin(page: Page): Promise<void> {
  await page.goto('/');
  const email = await registerNewUser(page);
  await page.getByRole('button', { name: 'Để sau' }).click();
  await expect(page.getByText(/^Bài tiếp theo/)).toBeVisible();
  await makeAdmin(email);
  // The new role holds from the next sign-in.
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await submitSignIn(page, email, PASSWORD);
  await page.getByRole('link', { name: 'Nội dung' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nội dung');
}

/** Chooses files on the import panel, and waits for what they would do. */
async function chooseFile(page: Page, file: unknown): Promise<void> {
  const panel = page.getByRole('region', { name: 'Nhập bài từ file' });
  if (!(await panel.isVisible())) {
    await page.getByRole('button', { name: 'Nhập bài từ file' }).click();
  }
  await panel.locator('input[type="file"]').setInputFiles({
    name: 'lessons.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  });
}

/** A Member's page, in a browser session of its own. */
async function openAsMember(browser: Browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await registerAndOpenStart(page);
  return { page, close: () => context.close() };
}

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name });

test('an Admin imports, edits, tries and publishes a lesson, and Members get it at once', async ({
  page,
  browser,
}) => {
  test.slow();
  const file = newFile();
  const [stage] = file.stages;
  const [topic] = stage.topics;
  const pathTitle = file.path.title;
  const member = await openAsMember(browser);
  await openContentAsAdmin(page);

  await chooseFile(page, file);
  await expect(
    page.getByText('Thêm 1 chặng, 1 chủ đề, 2 bài, 1 từ.'),
  ).toBeVisible();
  await saveScreen(page, 'admin-import');
  await button(page, 'Nhập 1 file').click();
  await expect(page.getByText(/^Đã nhập xong/)).toBeVisible();
  await button(page, 'Đóng').click();

  // A draft: no Member sees it, at its address either.
  await member.page.goto(`/lessons/${file.path.slug}`);
  await expect(
    member.page.getByRole('heading', { name: 'Không có trang này' }),
  ).toBeVisible();

  await button(page, new RegExp(`^${pathTitle}`)).click();
  await button(page, new RegExp(`^${stage.title}`)).click();
  await page.getByRole('link', { name: new RegExp(`^${topic.title}`) }).click();
  await button(page, 'Sửa Hỏi giờ tàu a').click();
  await page
    .getByRole('textbox', { name: 'Câu 1, tiếng Anh' })
    .fill('The last train leaves at ten.');
  // Both lessons have the sentence; the other one keeps it.
  await page
    .getByRole('checkbox', { name: /^Chỉ sửa câu 1 ở bài này/ })
    .check();
  await saveScreen(page, 'admin-lesson-editor');
  await button(page, 'Lưu').click();
  await expect(page.getByText('Đã lưu “Hỏi giờ tàu a”.')).toBeVisible();
  const topicAddress = page.url();
  const tryIt = page.getByRole('link', { name: 'Học thử Hỏi giờ tàu a' });
  const lessonAddress = (await tryIt.getAttribute('href')) ?? '';

  await member.page.goto(lessonAddress);
  await expect(member.page.getByText('Bài: Hỏi giờ tàu a')).toHaveCount(0);

  await tryIt.click();
  await expect(page.getByText('Bài: Hỏi giờ tàu a')).toBeVisible();
  const token = nextRoomToken(page);
  await button(page, 'Bắt đầu').click();
  const brief = JSON.parse(dispatchMetadataOfToken(await token) ?? 'null') as {
    lesson?: { sentences: { english: string }[] };
  };
  expect(brief.lesson?.sentences.map(({ english }) => english)).toEqual([
    'The last train leaves at ten.',
    ...topic.lessons[0].sentences.slice(1).map(({ english }) => english),
  ]);
  await expect(
    statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
  ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });
  await button(page, 'Kết thúc').click();
  await expect(page).toHaveURL(/\/conversations\/conversation-/);

  await page.goto(topicAddress);
  await button(page, `Thao tác với ${topic.title}`).click();
  await page.getByRole('menuitem', { name: 'Xuất bản tất cả' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText('2 bài Nháp sẽ hiện với người học.');
  await saveScreen(page, 'admin-publish');
  await question.getByRole('button', { name: 'Xuất bản' }).click();
  await expect(page.getByText('Đã xuất bản', { exact: true })).toHaveCount(2);
  await saveScreen(page, 'admin-topic');
  await page.setViewportSize({ width: 320, height: 568 });
  await expectNoSidewaysScroll(page);
  await saveScreen(page, 'admin-topic-320');
  await page.setViewportSize({ width: 1280, height: 720 });

  await member.page.goto('/lessons');
  await member.page
    .getByRole('listitem', { name: pathTitle })
    .getByRole('link', { name: 'Xem bài' })
    .click();
  await expect(
    member.page.getByRole('heading', { name: pathTitle }),
  ).toBeVisible();
  await expect(
    member.page.getByRole('heading', { name: topic.title }),
  ).toBeVisible();

  // The same file again adds nothing, and the change is still there.
  await chooseFile(page, file);
  await expect(page.getByText(/Bỏ qua 2 bài đã có\.$/)).toBeVisible();
  await button(page, 'Nhập 1 file').click();
  await expect(page.getByText(/^Đã nhập xong/)).toBeVisible();
  await expect(page.getByText('The last train leaves at ten.')).toBeVisible();

  await button(page, `Thao tác với ${topic.title}`).click();
  await page.getByRole('menuitem', { name: 'Ẩn tất cả' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Ẩn' })
    .click();
  await expect(page.getByText('Nháp', { exact: true })).toHaveCount(2);
  await member.page.reload();
  await expect(
    member.page.getByRole('heading', { name: 'Không có trang này' }),
  ).toBeVisible();
  await member.close();
});

test('an Admin corrects a sentence of two lessons at once, and the words of a topic', async ({
  page,
  browser,
}) => {
  const file = newFile();
  const [topic] = file.stages[0].topics;
  const [platform] = topic.words;
  const card = (title: string) => page.getByRole('listitem', { name: title });
  await openContentAsAdmin(page);
  await chooseFile(page, file);
  await button(page, 'Nhập 1 file').click();
  await expect(page.getByText(/^Đã nhập xong/)).toBeVisible();
  await button(page, 'Đóng').click();
  await button(page, new RegExp(`^${file.path.title}`)).click();
  await button(page, new RegExp(`^${file.stages[0].title}`)).click();
  await page.getByRole('link', { name: new RegExp(`^${topic.title}`) }).click();

  await button(page, 'Sửa Hỏi giờ tàu a').click();
  await expect(page.getByText('Câu này đang dùng ở 2 bài.')).toHaveCount(3);
  await page
    .getByRole('textbox', { name: 'Câu 3, tiếng Anh' })
    .fill(`I have lost my ticket ${file.path.slug}.`);
  await saveScreen(page, 'admin-shared-sentence');
  await button(page, 'Lưu').click();
  await expect(page.getByText('Đã lưu “Hỏi giờ tàu a”.')).toBeVisible();
  for (const title of ['Hỏi giờ tàu a', 'Hỏi giờ tàu b']) {
    await expect(card(title)).toContainText(
      `I have lost my ticket ${file.path.slug}.`,
    );
  }

  await button(page, `Sửa từ ${platform.english}`).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Nghĩa', { exact: true }).fill('sân ga, ke ga');
  await form.getByLabel(/^Câu ví dụ/).fill('Which platform is it?');
  await form.getByLabel('Nghĩa của câu ví dụ').fill('Sân ga nào vậy?');
  await saveScreen(page, 'admin-word-form');
  await button(page, 'Lưu').click();
  await expect(page.getByText('sân ga, ke ga')).toBeVisible();
  await button(page, 'Thêm từ').click();
  await form.getByLabel('Tiếng Anh').fill(`ticket ${file.path.slug}`);
  await form.getByLabel('Nghĩa', { exact: true }).fill('vé');
  await button(page, 'Lưu').click();
  await expect(button(page, `Bỏ từ ticket ${file.path.slug}`)).toBeVisible();
  await saveScreen(page, 'admin-words');

  await button(page, `Thao tác với ${topic.title}`).click();
  await page.getByRole('menuitem', { name: 'Xuất bản tất cả' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Xuất bản' })
    .click();
  await expect(page.getByText('Đã xuất bản', { exact: true })).toHaveCount(2);

  const member = await openAsMember(browser);
  await member.page.getByRole('link', { name: 'Kho từ' }).click();
  await button(member.page, file.path.title).click();
  await member.page.getByRole('link', { name: topic.title }).click();
  const words = member.page.getByRole('list', { name: 'Các từ' });
  await expect(words.getByRole('listitem')).toHaveCount(2);
  await expect(words).toContainText('Which platform is it?');
  await member.close();
});

test('a file with one bad lesson brings in nothing, and the lesson is named', async ({
  page,
}) => {
  const file = newFile();
  const [bad] = file.stages[0].topics[0].lessons;
  await openContentAsAdmin(page);

  await chooseFile(page, {
    ...file,
    stages: file.stages.map((stage) => ({
      ...stage,
      topics: stage.topics.map((topic) => ({
        ...topic,
        lessons: topic.lessons.map((lesson) =>
          lesson.key === bad.key ? { ...lesson, title: '' } : lesson,
        ),
      })),
    })),
  });

  await expect(
    page.getByText(`${bad.key}, title: Không được để trống.`),
  ).toBeVisible();
  await expect(button(page, /^Nhập \d+ file/)).toHaveCount(0);
  await expect(button(page, new RegExp(`^${file.path.title}`))).toHaveCount(0);
});

test('a Member is kept out of the lessons an Admin manages', async ({
  page,
}) => {
  await registerAndOpenStart(page);
  await expect(page.getByRole('link', { name: 'Nội dung' })).toHaveCount(0);

  const refusal = page.waitForResponse('**/api/auth/refresh');
  await page.goto('/admin/content');
  const { authToken } = (await (await refusal).json()) as {
    authToken: string;
  };

  await expect(page).toHaveURL('/');
  const response = await page.request.get('/api/admin/catalog', {
    headers: { authorization: `Bearer ${authToken}` },
  });
  expect(response.status()).toBe(403);
});
