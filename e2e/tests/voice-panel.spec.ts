import { expect, type Page, test } from '@playwright/test';
import { type PostedNote, postNote } from './agent-ingest.ts';
import {
  notesButton,
  saveScreen,
  startConversation,
  transcriptButton,
} from './lesson.ts';
import { joinAsStandInTutor } from './stand-in-tutor.ts';

/** The notes panel asks the backend for the Notes every 2 s. */
const NOTES_TIMEOUT = 10_000;

const PHRASE: PostedNote = {
  kind: 'phrase',
  english: 'Yesterday I finished the login page.',
  meaning: 'Hôm qua tôi đã làm xong trang đăng nhập.',
  said: null,
};

/** The side panel, found whether it is shown or hidden. */
function sidePanel(page: Page) {
  return page.locator('aside[aria-label="Cuộc nói và ghi chú"]');
}

test('the tutor opens Cuộc nói when the User cannot hear', async ({ page }) => {
  const roomName = await startConversation(page);
  await expect(sidePanel(page)).toBeHidden();
  const tutor = await joinAsStandInTutor(roomName);
  try {
    await expect(tutor.setPanel('transcript')).resolves.toBe('ok');

    await expect(sidePanel(page)).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Cuộc nói' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(transcriptButton(page)).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await saveScreen(page, 'voice-panel-transcript-opened');

    // The User's own button agrees with the tutor: it closes the panel.
    await transcriptButton(page).click();
    await expect(sidePanel(page)).toBeHidden();
  } finally {
    await tutor.leave();
  }
});

test('the tutor opens Ghi chú, then closes the panel', async ({ page }) => {
  const roomName = await startConversation(page);
  const tutor = await joinAsStandInTutor(roomName);
  try {
    await tutor.setPanel('transcript');
    await expect(sidePanel(page)).toBeVisible();

    // Asked for Ghi chú, the open panel switches tab and stays open.
    await expect(tutor.setPanel('notes')).resolves.toBe('ok');
    await expect(sidePanel(page)).toBeVisible();
    await expect(page.getByRole('tab', { name: /^Ghi chú/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(notesButton(page)).toHaveAttribute('aria-expanded', 'true');
    await saveScreen(page, 'voice-panel-notes-opened');

    await expect(tutor.setPanel('closed')).resolves.toBe('ok');
    await expect(sidePanel(page)).toBeHidden();
    await expect(notesButton(page)).toHaveAttribute('aria-expanded', 'false');

    // Asking to close a closed panel changes nothing.
    await expect(tutor.setPanel('closed')).resolves.toBe('ok');
    await expect(sidePanel(page)).toBeHidden();
    await saveScreen(page, 'voice-panel-closed');
  } finally {
    await tutor.leave();
  }
});

test('a Note does not open Ghi chú', async ({ page }) => {
  const roomName = await startConversation(page);

  await postNote(roomName, PHRASE);

  // The badge on the Ghi chú button counts the Note, in blue, and the panel
  // stays shut.
  await expect(notesButton(page)).toContainText('1', {
    timeout: NOTES_TIMEOUT,
  });
  await expect(
    notesButton(page).locator('[data-variant="blue"]'),
  ).toBeVisible();
  await expect(sidePanel(page)).toBeHidden();
  await saveScreen(page, 'voice-panel-note-badge-only');
});
