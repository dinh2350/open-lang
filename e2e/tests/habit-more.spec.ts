import { expect, test } from '@playwright/test';
import {
  nextRoomToken,
  postEnd,
  postTurn,
  roomNameOfToken,
  secondsAgo,
} from './agent-ingest.ts';
import { moveDaysBack } from './database.ts';
import {
  AGENT_JOIN_TIMEOUT,
  registerAndOpenStart,
  saveScreen,
  statusLine,
} from './lesson.ts';

test('a new User is told to check their level, and a streak survives a missed day', async ({
  page,
}) => {
  await registerAndOpenStart(page);
  await expect(
    page.getByText('Mới bắt đầu? Hãy kiểm tra trình độ trước.'),
  ).toBeVisible();

  const rooms: string[] = [];
  for (let lesson = 0; lesson < 2; lesson += 1) {
    const token = nextRoomToken(page);
    await page.getByRole('button', { name: 'Bắt đầu' }).click();
    const roomName = roomNameOfToken(await token);
    rooms.push(roomName);
    await expect(
      statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
    ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });
    await postTurn(roomName, {
      role: 'user',
      text: 'I fixed the login bug.',
      startedAt: secondsAgo(200),
      endedAt: secondsAgo(1),
    });
    await postEnd(roomName);
    await page.getByRole('button', { name: 'Kết thúc' }).click();
    await expect(page).toHaveURL(`/conversations/${roomName}`);
    await page.getByRole('link', { name: 'Học', exact: true }).click();
  }
  // Two days ago: yesterday is the missed day.
  await moveDaysBack(rooms[0] ?? '', 2);
  await page.reload();

  await expect(page.getByText('Chuỗi ngày học: 2 ngày · 26 XP')).toBeVisible();
  await saveScreen(page, 'streak-freeze');
});
