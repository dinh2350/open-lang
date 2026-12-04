import { setTimeout as sleep } from 'node:timers/promises';
import type { NoteKey } from '@open-lang/shared';
import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  deleteNote,
  editNote,
  type PostedNote,
  postEnd,
  postNote,
} from './agent-ingest.ts';
import { notesButton, saveScreen, startConversation } from './lesson.ts';
import { joinAsStandInTutor, type StandInTutor } from './stand-in-tutor.ts';

/** The notes panel asks the backend for the Notes every 2 s. */
const NOTES_TIMEOUT = 10_000;
/** The Report is written in the background, and the page looks every 2 s. */
const REPORT_TIMEOUT = 30_000;
/**
 * A change the tutor announces shows within this time of the browser's
 * answer: well before the next 2 s poll could show it.
 */
const AT_ONCE = 1000;
/** Long enough for two polls of the panel. */
const TWO_POLLS = 5000;
/** Long enough for one poll of the panel, and less than two. */
const ONE_POLL = 3000;
/** A change the backend refused goes 10 s after it arrived; 2 s of slack. */
const REFUSED_TIMEOUT = 12_000;
/** How often a "stays hidden" check looks again. */
const LOOK_AGAIN = 200;

const DEADLINE: PostedNote = {
  kind: 'word',
  english: 'deadline',
  meaning: 'hạn chót',
  said: null,
};
const STAKEHOLDER: PostedNote = {
  kind: 'word',
  english: 'stakeholder',
  meaning: 'người liên quan',
  said: null,
};
const ROADMAP: PostedNote = {
  kind: 'word',
  english: 'roadmap',
  meaning: 'lộ trình',
  said: null,
};
const PHRASE: PostedNote = {
  kind: 'phrase',
  english: 'Yesterday I finished the login page.',
  meaning: 'Hôm qua tôi đã làm xong trang đăng nhập.',
  said: null,
};
const MISSED: PostedNote = {
  kind: 'missed',
  english: 'We pushed the release to Friday because of the outage.',
  meaning: 'Chúng tôi dời bản phát hành sang thứ Sáu vì sự cố.',
  said: null,
};

/** The key the tutor names a Note by. */
function keyOf(note: PostedNote): NoteKey {
  return { kind: note.kind, english: note.english };
}

/** The Ghi chú tab of the side panel. */
function notesPanel(page: Page): Locator {
  return page.getByRole('tabpanel', { name: 'Ghi chú' });
}

/** The group of Notes titled `title`, whatever its count. */
function noteGroup(scope: Page | Locator, title: string): Locator {
  return scope.getByRole('region', {
    name: new RegExp(`^${title} \\(\\d+\\)$`),
  });
}

/** The English of `note` in the Ghi chú tab. */
function englishOf(page: Page, note: PostedNote | string): Locator {
  const english = typeof note === 'string' ? note : note.english;
  return notesPanel(page).getByText(english, { exact: true });
}

/** The count on the Ghi chú button, whatever its colour. */
function noteCountBadge(page: Page): Locator {
  return notesButton(page).locator('[data-variant]');
}

/** The Note the tutor keeps changing, as a list item of the panel. */
function noteItem(page: Page, note: PostedNote): Locator {
  // A `has` locator is looked up inside each item, so it starts at the page,
  // not at the panel.
  return notesPanel(page)
    .getByRole('listitem')
    .filter({ has: page.getByText(note.english, { exact: true }) });
}

/** Posts `notes`, opens Ghi chú, and waits until it shows each of them. */
async function showNotes(
  page: Page,
  roomName: string,
  notes: readonly PostedNote[],
): Promise<void> {
  for (const note of notes) {
    await postNote(roomName, note);
  }
  await notesButton(page).click();
  for (const note of notes) {
    await expect(englishOf(page, note)).toBeVisible({
      timeout: NOTES_TIMEOUT,
    });
  }
}

/** Checks `holds` again and again for `milliseconds`: it must never fail. */
async function holdsFor(
  milliseconds: number,
  holds: () => Promise<void>,
): Promise<void> {
  const end = Date.now() + milliseconds;
  do {
    await holds();
    await sleep(LOOK_AGAIN);
  } while (Date.now() < end);
  await holds();
}

/** Checks that `locator` stays hidden for `milliseconds`. */
async function expectHiddenFor(
  locator: Locator,
  milliseconds: number,
  what: string,
): Promise<void> {
  await holdsFor(milliseconds, async () => {
    expect(await locator.isVisible(), what).toBe(false);
  });
}

/** Checks that the items of `list` keep showing `texts` for `milliseconds`. */
async function expectTextsFor(
  list: Locator,
  texts: readonly RegExp[],
  milliseconds: number,
): Promise<void> {
  await holdsFor(milliseconds, async () => {
    const shown = await list.allInnerTexts();
    expect(shown).toHaveLength(texts.length);
    texts.forEach((text, index) => {
      expect(shown[index]).toMatch(text);
    });
  });
}

/** Counts the polls of the room's Notes that the page receives from now on. */
function countNotesPolls(page: Page, roomName: string): () => number {
  const notesPath = `/api/conversations/${roomName}/notes`;
  let polls = 0;
  page.on('response', (response) => {
    if (new URL(response.url()).pathname === notesPath && response.ok()) {
      polls += 1;
    }
  });
  return () => polls;
}

/** Joins the stand-in tutor, runs `body`, and always leaves. */
async function withTutor(
  roomName: string,
  body: (tutor: StandInTutor) => Promise<void>,
): Promise<void> {
  const tutor = await joinAsStandInTutor(roomName);
  try {
    await body(tutor);
  } finally {
    await tutor.leave();
  }
}

/** Presses Kết thúc and waits for the Conversation's Report page. */
async function endConversation(page: Page, roomName: string): Promise<void> {
  await page.getByRole('button', { name: 'Kết thúc' }).click();
  await expect(page).toHaveURL(`/conversations/${roomName}`);
  await expect(
    page.getByRole('heading', { name: 'Hôm nay bạn học được gì' }),
  ).toBeVisible();
}

test('the tutor deletes a Note: it goes at once', async ({ page }) => {
  const roomName = await startConversation(page);
  await showNotes(page, roomName, [DEADLINE, PHRASE]);
  await expect(noteCountBadge(page)).toHaveText('2');
  await saveScreen(page, 'voice-note-edit-delete-before');

  await withTutor(roomName, async (tutor) => {
    await expect(
      tutor.notesChanged({ type: 'delete', key: keyOf(DEADLINE) }),
    ).resolves.toBe('ok');
    await expect(englishOf(page, DEADLINE)).toBeHidden({ timeout: AT_ONCE });
    await saveScreen(page, 'voice-note-edit-delete-at-once');
  });

  await deleteNote(roomName, keyOf(DEADLINE));
  await expectHiddenFor(
    englishOf(page, DEADLINE),
    TWO_POLLS,
    'the deleted Note stays hidden through two polls',
  );
  await expect(englishOf(page, PHRASE)).toBeVisible();
  await expect(noteGroup(page, 'Từ / cụm')).toHaveCount(0);
  await expect(noteCountBadge(page)).toHaveText('1');
  await saveScreen(page, 'voice-note-edit-delete-after-polls');
});

test('a deletion stays hidden while the backend is slow', async ({ page }) => {
  const roomName = await startConversation(page);
  await showNotes(page, roomName, [DEADLINE, PHRASE]);
  const polls = countNotesPolls(page, roomName);

  await withTutor(roomName, async (tutor) => {
    await expect(
      tutor.notesChanged({ type: 'delete', key: keyOf(DEADLINE) }),
    ).resolves.toBe('ok');
    await expect(englishOf(page, DEADLINE)).toBeHidden({ timeout: AT_ONCE });
  });

  // Only the RPC was sent, so every poll in this time still lists the Note.
  const pollsBefore = polls();
  await expectHiddenFor(
    englishOf(page, DEADLINE),
    ONE_POLL,
    'the Note stays hidden while the backend still lists it',
  );
  expect(polls(), 'a poll that still lists the Note').toBeGreaterThan(
    pollsBefore,
  );
  await saveScreen(page, 'voice-note-edit-slow-backend-hidden');

  await deleteNote(roomName, keyOf(DEADLINE));
  await expectHiddenFor(
    englishOf(page, DEADLINE),
    TWO_POLLS,
    'the Note stays hidden once the backend deletes it',
  );
  await expect(englishOf(page, PHRASE)).toBeVisible();
  await saveScreen(page, 'voice-note-edit-slow-backend-deleted');
});

test('the tutor edits a Note in place', async ({ page }) => {
  const roomName = await startConversation(page);
  await showNotes(page, roomName, [DEADLINE, STAKEHOLDER, ROADMAP]);
  // The Notes came with a poll, so they are Mới until the next one.
  await expect(notesPanel(page).getByText('Mới')).toHaveCount(0, {
    timeout: NOTES_TIMEOUT,
  });
  const words = noteGroup(page, 'Từ / cụm').getByRole('listitem');
  const meaning = 'những người có quyền lợi trong dự án';
  const changes = { meaning };
  // In the same place in its group, with the new meaning.
  const edited = [
    /^deadline/,
    new RegExp(`^stakeholder[\\s\\S]*${meaning}`),
    /^roadmap/,
  ];

  await withTutor(roomName, async (tutor) => {
    await expect(
      tutor.notesChanged({ type: 'edit', key: keyOf(STAKEHOLDER), changes }),
    ).resolves.toBe('ok');
    await expect(notesPanel(page).getByText(meaning)).toBeVisible({
      timeout: AT_ONCE,
    });
  });
  await expect(words).toHaveText(edited);
  await expect(notesPanel(page).getByText(STAKEHOLDER.meaning)).toHaveCount(0);
  const edits = noteItem(page, STAKEHOLDER);
  await expect(edits).toHaveCount(1);
  await expect(edits.getByText('Mới')).toHaveCount(0);
  await saveScreen(page, 'voice-note-edit-edit-at-once');

  // From the RPC's change, through the backend's, and two polls on: the Note
  // keeps its place and its new meaning, and is never marked Mới.
  await Promise.all([
    holdsFor(TWO_POLLS, async () => {
      expect(await edits.count(), 'the edited Note').toBe(1);
      expect(await edits.getByText('Mới').count(), 'Mới on the edit').toBe(0);
    }),
    expectTextsFor(words, edited, TWO_POLLS),
    editNote(roomName, keyOf(STAKEHOLDER), changes),
  ]);
  await saveScreen(page, 'voice-note-edit-edit-after-polls');
});

test('the tutor moves a Note to another group', async ({ page }) => {
  const roomName = await startConversation(page);
  await showNotes(page, roomName, [DEADLINE, STAKEHOLDER, PHRASE]);
  const panel = notesPanel(page);
  await expect(
    panel.getByRole('region', { name: 'Từ / cụm (2)' }),
  ).toBeVisible();
  await expect(
    panel.getByRole('region', { name: 'Câu hay (1)' }),
  ).toBeVisible();
  await saveScreen(page, 'voice-note-edit-move-before');
  const changes = { kind: 'phrase' } as const;

  await withTutor(roomName, async (tutor) => {
    await expect(
      tutor.notesChanged({ type: 'edit', key: keyOf(STAKEHOLDER), changes }),
    ).resolves.toBe('ok');
    await expect(
      panel.getByRole('region', { name: 'Từ / cụm (1)' }),
    ).toBeVisible({ timeout: AT_ONCE });
  });
  const phrases = panel.getByRole('region', { name: 'Câu hay (2)' });
  await expect(phrases).toBeVisible();
  await expect(
    phrases.getByText(STAKEHOLDER.english, { exact: true }),
  ).toBeVisible();
  await saveScreen(page, 'voice-note-edit-move-at-once');

  await editNote(roomName, keyOf(STAKEHOLDER), changes);
  await expectTextsFor(
    noteGroup(panel, 'Từ / cụm').getByRole('listitem'),
    [/^deadline/],
    TWO_POLLS,
  );
  // A moved Note keeps when it was written, so it comes before the phrase
  // the tutor wrote after it.
  await expectTextsFor(
    phrases.getByRole('listitem'),
    [/^stakeholder/, /^Yesterday I finished/],
    TWO_POLLS,
  );
  await saveScreen(page, 'voice-note-edit-move-after-polls');
});

test('a refused change goes after 10 seconds', async ({ page }) => {
  const roomName = await startConversation(page);
  await showNotes(page, roomName, [DEADLINE, ROADMAP]);
  const changes = { english: DEADLINE.english };

  await withTutor(roomName, async (tutor) => {
    // The panel never shows a change that collides with a Note it shows, so
    // the tutor first deletes `deadline` by RPC only: the backend never
    // receives that deletion and keeps the Note. To the page, `roadmap` may
    // now take the English `deadline`; to the backend's worker, another Note
    // of the group has it, so it refuses the change.
    await expect(
      tutor.notesChanged({ type: 'delete', key: keyOf(DEADLINE) }),
    ).resolves.toBe('ok');
    await expect(
      tutor.notesChanged({ type: 'edit', key: keyOf(ROADMAP), changes }),
    ).resolves.toBe('ok');
  });
  const words = noteGroup(page, 'Từ / cụm').getByRole('listitem');
  await expect(words).toHaveText([/^deadline[\s\S]*lộ trình/], {
    timeout: AT_ONCE,
  });
  await saveScreen(page, 'voice-note-edit-refused-shown');

  await editNote(roomName, keyOf(ROADMAP), changes);
  await expect(words).toHaveText([/^deadline[\s\S]*hạn chót/, /^roadmap/], {
    timeout: REFUSED_TIMEOUT,
  });
  await expect(englishOf(page, ROADMAP)).toBeVisible();
  await expect(notesPanel(page).getByText(ROADMAP.meaning)).toBeVisible();
  await saveScreen(page, 'voice-note-edit-refused-reverted');

  // The server kept both Notes as they were.
  await expectTextsFor(
    words,
    [/^deadline[\s\S]*hạn chót/, /^roadmap[\s\S]*lộ trình/],
    TWO_POLLS,
  );
});

test('a missing Note: nothing else changes', async ({ page }) => {
  const roomName = await startConversation(page);
  await showNotes(page, roomName, [DEADLINE, PHRASE]);
  const missing: NoteKey = { kind: 'word', english: 'synergy' };

  await withTutor(roomName, async (tutor) => {
    await expect(
      tutor.notesChanged({ type: 'delete', key: missing }),
    ).resolves.toBe('ok');
  });
  await deleteNote(roomName, missing);

  await expectTextsFor(
    noteGroup(page, 'Từ / cụm').getByRole('listitem'),
    [/^deadline/],
    TWO_POLLS,
  );
  await expect(englishOf(page, PHRASE)).toBeVisible();
  await expect(
    notesPanel(page).getByRole('region', { name: 'Từ / cụm (1)' }),
  ).toBeVisible();
  await expect(
    notesPanel(page).getByRole('region', { name: 'Câu hay (1)' }),
  ).toBeVisible();
  await expect(noteCountBadge(page)).toHaveText('2');
  await saveScreen(page, 'voice-note-edit-missing-note');
});

test('an edit then a delete ends deleted', async ({ page }) => {
  const roomName = await startConversation(page);
  await showNotes(page, roomName, [DEADLINE, ROADMAP]);
  const renamed = 'product roadmap';

  await editNote(roomName, keyOf(ROADMAP), { english: renamed });
  await deleteNote(roomName, { kind: 'word', english: renamed });

  // Neither the old English nor the new one: the edit alone is not enough.
  await expect(notesPanel(page).getByText(/roadmap/)).toHaveCount(0, {
    timeout: NOTES_TIMEOUT,
  });
  await expectHiddenFor(
    notesPanel(page).getByText(/roadmap/),
    TWO_POLLS,
    'the edited and deleted Note stays gone through two polls',
  );
  await expect(englishOf(page, DEADLINE)).toBeVisible();
  await expect(noteCountBadge(page)).toHaveText('1');
  await saveScreen(page, 'voice-note-edit-edit-then-delete');
});

test('the Report shows the changed Notes', async ({ page }) => {
  const roomName = await startConversation(page);
  await showNotes(page, roomName, [DEADLINE, PHRASE, MISSED]);
  const meaning = 'Hôm qua tôi đã hoàn thành trang đăng nhập.';

  await deleteNote(roomName, keyOf(MISSED));
  await editNote(roomName, keyOf(PHRASE), { meaning });
  // The panel shows what the backend lists: the worker has made both changes.
  await expect(notesPanel(page).getByText(meaning)).toBeVisible({
    timeout: NOTES_TIMEOUT,
  });
  await expect(englishOf(page, MISSED)).toBeHidden();
  await postEnd(roomName);

  await endConversation(page, roomName);

  await expect(page.getByRole('tab', { name: 'Đã học' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const learned = page.getByRole('tabpanel', { name: 'Đã học' });
  const phrases = noteGroup(learned, 'Câu hay');
  await expect(phrases).toBeVisible({ timeout: REPORT_TIMEOUT });
  await expect(phrases.getByText(meaning)).toBeVisible();
  await expect(phrases.getByText(PHRASE.meaning)).toHaveCount(0);
  await expect(
    noteGroup(learned, 'Từ / cụm').getByText(DEADLINE.english),
  ).toBeVisible();
  await expect(noteGroup(learned, 'Câu nghe sót')).toHaveCount(0);
  await expect(learned.getByText(MISSED.english)).toHaveCount(0);
  await expect(page.getByText(/^2 ghi chú · /)).toBeVisible({
    timeout: REPORT_TIMEOUT,
  });
  await saveScreen(page, 'voice-note-edit-report');
});

test('the badge still turns on after a deletion', async ({ page }) => {
  const roomName = await startConversation(page);
  await showNotes(page, roomName, [DEADLINE, PHRASE]);
  // Seen: the panel was open. Closed, the badge is not blue.
  await notesButton(page).click();
  await expect(notesButton(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(
    notesButton(page).locator('[data-variant="neutral"]'),
  ).toHaveText('2');

  await withTutor(roomName, async (tutor) => {
    await expect(
      tutor.notesChanged({ type: 'delete', key: keyOf(DEADLINE) }),
    ).resolves.toBe('ok');
  });
  await deleteNote(roomName, keyOf(DEADLINE));
  await expect(noteCountBadge(page)).toHaveText('1', {
    timeout: NOTES_TIMEOUT,
  });
  await expect(
    notesButton(page).locator('[data-variant="neutral"]'),
  ).toBeVisible();
  await saveScreen(page, 'voice-note-edit-badge-after-delete');

  await postNote(roomName, ROADMAP);
  await expect(notesButton(page).locator('[data-variant="blue"]')).toHaveText(
    '2',
    { timeout: NOTES_TIMEOUT },
  );
  await saveScreen(page, 'voice-note-edit-badge-blue');
});
