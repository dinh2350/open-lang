import { expect, type Page, test } from '@playwright/test';
import {
  dispatchMetadataOfToken,
  nextRoomToken,
  roomNameOfToken,
} from './agent-ingest.ts';
import {
  AGENT_JOIN_TIMEOUT,
  registerAndOpenStart,
  saveScreen,
  statusLine,
} from './lesson.ts';
import { joinAsStandInTutor } from './stand-in-tutor.ts';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

test('a talk is told three times, each in less time, with the words counted', async ({
  page,
}) => {
  await registerAndOpenStart(page);
  const asked = nextRoomToken(page);
  await button(page, 'Nói lại 3 lần').click();
  const token = await asked;
  expect(
    JSON.parse(dispatchMetadataOfToken(token) ?? 'null') as unknown,
  ).toMatchObject({ focus: 'retell' });
  await expect(
    statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
  ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });
  const tutor = await joinAsStandInTutor(roomNameOfToken(token));
  try {
    await expect(page.getByRole('timer')).toHaveText('2:00');
    await saveScreen(page, 'retell-start');
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(button(page, 'Bắt đầu kể')).toBeInViewport({ ratio: 1 });
    await saveScreen(page, 'retell-start-375');

    for (const [index, time] of ['2:00', '1:30', '1:00'].entries()) {
      const round = String(index + 1);
      await expect(page.getByRole('timer')).toHaveText(time);
      await button(page, 'Bắt đầu kể').click();
      await expect(
        page.getByText('Gia sư đang im lặng nghe bạn kể.'),
      ).toBeVisible();
      await tutor.hears('Yesterday I had lunch with my team.');
      await expect(page.getByRole('timer')).not.toHaveText(time);
      if (index === 0) await saveScreen(page, 'retell-running-375');
      await button(page, 'Kể xong').click();
      await expect(
        page.getByText(new RegExp(`^Lượt ${round}: 7 từ · \\d+ từ/phút$`)),
      ).toBeVisible();
      await tutor.says('Good. Tell it again.');
    }

    await expect(
      page.getByText('Xong ba lượt. Nghe gia sư nhận xét nhé.'),
    ).toBeVisible();
    await expect
      .poll(() => tutor.asked())
      .toEqual([
        'Mình kể xong lượt 1 rồi.',
        'Mình kể xong lượt 2 rồi.',
        'Mình kể xong lượt 3 rồi.',
      ]);
    await saveScreen(page, 'retell-done-375');
    await page.setViewportSize({ width: 1280, height: 720 });
    await saveScreen(page, 'retell-done');
  } finally {
    await tutor.leave();
  }
});

test('a dictation marks the word that was missed', async ({ page }) => {
  // Headless Chromium has no voice; what it is asked to say is written down.
  await page.addInitScript(() => {
    speechSynthesis.speak = ({ text }) => {
      document.documentElement.dataset.said = text;
    };
  });
  await registerAndOpenStart(page);
  await page.getByRole('link', { name: 'Nghe và chép' }).click();
  await expect(
    page.getByRole('heading', { name: 'Nghe và chép lại' }),
  ).toBeVisible();

  await button(page, 'Nghe').click();
  const said =
    (await page.locator('html').getAttribute('data-said')) ?? 'nothing said';
  await expect(page.getByText(said)).toHaveCount(0);
  const [first = '', ...rest] = said.split(' ');
  await page
    .getByRole('textbox', { name: 'Bạn nghe được gì?' })
    .fill(rest.join(' ').toLowerCase());
  await button(page, 'Kiểm tra').click();

  await expect(page.getByText('Bạn nghe sót 1 từ.')).toBeVisible();
  await expect(page.locator('mark')).toHaveText([first]);
  await saveScreen(page, 'dictation');
  await page.setViewportSize({ width: 375, height: 667 });
  await saveScreen(page, 'dictation-375');
  await button(page, 'Câu tiếp').click();
  await expect(page.getByText('Câu 2/8')).toBeVisible();
});
