import type { NoteKind, NotesChanged } from '@open-lang/shared';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  NOTES_POLL_MILLISECONDS,
  NotesPanel,
  useNoteCount,
} from '@/conversation/notes-panel';
import { usePendingNoteChanges } from '@/conversation/use-pending-note-changes';
import {
  backendHasNotes,
  noteOf,
  notesRequestsFail,
  notesRequestsReceived,
} from './conversations-backend';
import { withQueryClient } from './query-client';

const ROOM = 'conversation-1';

function renderNotesPanel(): void {
  render(withQueryClient(<NotesPanel roomName={ROOM} />));
}

/** The next poll: two seconds pass, and the backend answers. */
async function nextPoll(): Promise<void> {
  const requestsBefore = notesRequestsReceived().length;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(NOTES_POLL_MILLISECONDS);
  });
  await waitFor(() => {
    expect(notesRequestsReceived()).toHaveLength(requestsBefore + 1);
  });
}

/** What the tutor tells the browser about a Note it changed. */
type Tutor = (change: NotesChanged) => void;

/**
 * The panel and the count of the Notes as the Conversation page wires them:
 * the changes the tutor announced feed both.
 */
function PendingNotes({
  onReady,
}: {
  readonly onReady: (tutor: Tutor) => void;
}) {
  const { pending, add } = usePendingNoteChanges();
  const noteCount = useNoteCount(ROOM, pending);
  useEffect(() => {
    onReady(add);
  }, [add, onReady]);
  return (
    <>
      <output aria-label="Số ghi chú">{noteCount}</output>
      <NotesPanel roomName={ROOM} pending={pending} />
    </>
  );
}

/**
 * Renders the panel with the changes the tutor announces, and gives the way
 * the tutor announces one: the browser gets it at once, before the backend
 * has applied it.
 */
function renderPendingNotes(): { readonly tutorChanges: Tutor } {
  let tutor: Tutor | undefined;
  render(
    withQueryClient(
      <PendingNotes
        onReady={(add) => {
          tutor = add;
        }}
      />,
    ),
  );
  return {
    tutorChanges: (change) => {
      if (tutor === undefined) {
        throw new Error('The panel is not ready for a change');
      }
      const tell = tutor;
      act(() => {
        tell(change);
      });
    },
  };
}

/** The tutor deleted the Note of this kind and English. */
function deleted(kind: NoteKind, english: string): NotesChanged {
  return { type: 'delete', key: { kind, english } };
}

/** The tutor changed the Note of this kind and English. */
function edited(
  kind: NoteKind,
  english: string,
  changes: Extract<NotesChanged, { type: 'edit' }>['changes'],
): NotesChanged {
  return { type: 'edit', key: { kind, english }, changes };
}

/** The text of every group heading, in order. */
function groupHeadings(): (string | null)[] {
  return screen.getAllByRole('heading').map((heading) => heading.textContent);
}

/** The number the badge shows. */
function shownNoteCount(): string | null {
  return screen.getByRole('status', { name: 'Số ghi chú' }).textContent;
}

/** The list item that shows this English. */
function noteItem(english: string): HTMLElement {
  const item = screen.getByText(english).closest('li');
  if (item === null) {
    throw new Error(`${english} is not in a list item`);
  }
  return item;
}

describe('NotesPanel', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows notes from the backend', async () => {
    backendHasNotes(ROOM, [
      noteOf('phrase', 'That makes sense.'),
      noteOf('word', 'run by'),
    ]);

    renderNotesPanel();

    expect(await screen.findByText('That makes sense.')).toBeVisible();
    expect(screen.getByText('run by')).toBeVisible();
    expect(notesRequestsReceived()).toEqual([ROOM]);
  });

  it('asks again every 2 seconds and shows a new note with Mới', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    backendHasNotes(ROOM, [noteOf('phrase', 'That makes sense.')]);
    renderNotesPanel();
    await screen.findByText('That makes sense.');
    expect(NOTES_POLL_MILLISECONDS).toBe(2000);

    backendHasNotes(ROOM, [
      noteOf('phrase', 'That makes sense.'),
      noteOf('word', 'run by'),
    ]);
    await nextPoll();

    expect(await screen.findByText('run by')).toBeVisible();
    expect(within(noteItem('run by')).getByText('Mới')).toBeVisible();
    expect(
      within(noteItem('That makes sense.')).queryByText('Mới'),
    ).not.toBeInTheDocument();

    // The badge lasts until the poll after the one that brought the note.
    await nextPoll();
    await waitFor(() => {
      expect(screen.queryByText('Mới')).not.toBeInTheDocument();
    });
    expect(screen.getByText('run by')).toBeVisible();
  });

  it('keeps the notes it has when a poll fails', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    backendHasNotes(ROOM, [noteOf('phrase', 'That makes sense.')]);
    renderNotesPanel();
    await screen.findByText('That makes sense.');

    notesRequestsFail();
    await nextPoll();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(screen.getByText('That makes sense.')).toBeVisible();
  });

  it('says Gia sư sẽ ghi những điều đáng nhớ ở đây. when empty', async () => {
    renderNotesPanel();

    expect(
      await screen.findByText('Gia sư sẽ ghi những điều đáng nhớ ở đây.'),
    ).toBeVisible();
    await waitFor(() => {
      expect(notesRequestsReceived()).toEqual([ROOM]);
    });
  });
});

describe('NotesPanel with the changes the tutor announced', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('hides a deleted Note at once and keeps it hidden across a poll that still returns it', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    backendHasNotes(ROOM, [
      noteOf('phrase', 'That makes sense.'),
      noteOf('word', 'run by'),
    ]);
    const { tutorChanges } = renderPendingNotes();
    await screen.findByText('run by');

    tutorChanges(deleted('word', 'run by'));

    expect(screen.queryByText('run by')).not.toBeInTheDocument();
    expect(screen.getByText('That makes sense.')).toBeVisible();

    // The backend has not applied it yet: it still lists the Note, and it has
    // a new one, which shows that this poll reached the screen.
    backendHasNotes(ROOM, [
      noteOf('phrase', 'That makes sense.'),
      noteOf('word', 'run by'),
      noteOf('word', 'see off'),
    ]);
    await nextPoll();

    expect(await screen.findByText('see off')).toBeVisible();
    expect(screen.queryByText('run by')).not.toBeInTheDocument();
  });

  it('shows the Note again after 10 seconds when the backend never reflects the deletion', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    backendHasNotes(ROOM, [
      noteOf('phrase', 'That makes sense.'),
      noteOf('word', 'run by'),
    ]);
    const { tutorChanges } = renderPendingNotes();
    await screen.findByText('run by');
    tutorChanges(deleted('word', 'run by'));

    // Four polls, 8 seconds: the Note is still hidden.
    for (let poll = 0; poll < 4; poll += 1) {
      await nextPoll();
    }
    expect(screen.queryByText('run by')).not.toBeInTheDocument();

    // The fifth poll is the 10th second, and the Note is back.
    await nextPoll();
    expect(await screen.findByText('run by')).toBeVisible();
    expect(shownNoteCount()).toBe('2');
  });

  it('shows a refused change until it expires', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    backendHasNotes(ROOM, [
      noteOf('word', 'run by'),
      noteOf('word', 'see off'),
    ]);
    const { tutorChanges } = renderPendingNotes();
    await screen.findByText('run by');

    // The backend refuses it and never applies it.
    tutorChanges(edited('word', 'run by', { english: 'run it by' }));

    expect(screen.getByText('run it by')).toBeVisible();
    expect(screen.queryByText('run by')).not.toBeInTheDocument();
    for (let poll = 0; poll < 4; poll += 1) {
      await nextPoll();
    }
    expect(screen.getByText('run it by')).toBeVisible();

    await nextPoll();
    expect(await screen.findByText('run by')).toBeVisible();
    expect(screen.queryByText('run it by')).not.toBeInTheDocument();
  });

  it('expires a change without a poll when the polls fail', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    backendHasNotes(ROOM, [noteOf('word', 'run by')]);
    const { tutorChanges } = renderPendingNotes();
    await screen.findByText('run by');
    notesRequestsFail();
    tutorChanges(deleted('word', 'run by'));
    expect(
      screen.getByText('Gia sư sẽ ghi những điều đáng nhớ ở đây.'),
    ).toBeVisible();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });

    expect(await screen.findByText('run by')).toBeVisible();
  });

  it('stops tracking a change once the backend reflects it', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    backendHasNotes(ROOM, [
      noteOf('phrase', 'That makes sense.'),
      noteOf('word', 'run by'),
    ]);
    const { tutorChanges } = renderPendingNotes();
    await screen.findByText('run by');
    tutorChanges(deleted('word', 'run by'));

    // The backend applies the deletion.
    backendHasNotes(ROOM, [noteOf('phrase', 'That makes sense.')]);
    await nextPoll();
    expect(screen.queryByText('run by')).not.toBeInTheDocument();

    // The tutor writes a new Note with the same English before the 10 seconds
    // have passed: it is a new Note, and the old change is not about it.
    backendHasNotes(ROOM, [
      noteOf('phrase', 'That makes sense.'),
      noteOf('word', 'run by', { id: 'note-written-again' }),
    ]);
    await nextPoll();

    expect(await screen.findByText('run by')).toBeVisible();
    expect(shownNoteCount()).toBe('2');
  });

  it('edits a Note in place, without Mới and in the same place', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const runBy = noteOf('word', 'run by');
    backendHasNotes(ROOM, [runBy, noteOf('word', 'see off')]);
    const { tutorChanges } = renderPendingNotes();
    await screen.findByText('run by');

    tutorChanges(
      edited('word', 'run by', { english: 'run it by', meaning: 'Hỏi ý' }),
    );

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('run it by');
    expect(items[0]).toHaveTextContent('Hỏi ý');
    expect(items[1]).toHaveTextContent('see off');
    expect(screen.queryByText('Mới')).not.toBeInTheDocument();

    // The backend applies it: the same Note, with the same id, so not a new
    // one. Another Note is new, which shows that this poll reached the screen.
    backendHasNotes(ROOM, [
      { ...runBy, english: 'run it by', meaning: 'Hỏi ý' },
      noteOf('word', 'see off'),
      noteOf('word', 'give up'),
    ]);
    await nextPoll();

    expect(await screen.findByText('give up')).toBeVisible();
    const after = screen.getAllByRole('listitem');
    expect(after).toHaveLength(3);
    expect(after[0]).toHaveTextContent('run it by');
    expect(after[1]).toHaveTextContent('see off');
    expect(after[2]).toHaveTextContent('give up');
    expect(screen.getAllByText('Mới')).toHaveLength(1);
    expect(within(after[2]).getByText('Mới')).toBeVisible();
  });

  it('moves a Note to another group and updates the group counts', async () => {
    backendHasNotes(ROOM, [
      noteOf('phrase', 'That makes sense.'),
      noteOf('word', 'run by'),
      noteOf('word', 'see off'),
    ]);
    const { tutorChanges } = renderPendingNotes();
    await screen.findByText('run by');
    expect(groupHeadings()).toEqual(['Câu hay (1)', 'Từ / cụm (2)']);

    tutorChanges(edited('word', 'run by', { kind: 'phrase' }));

    expect(groupHeadings()).toEqual(['Câu hay (2)', 'Từ / cụm (1)']);
    const phrases = screen.getByRole('region', { name: 'Câu hay (2)' });
    expect(within(phrases).getByText('run by')).toBeVisible();
    const words = screen.getByRole('region', { name: 'Từ / cụm (1)' });
    expect(within(words).queryByText('run by')).not.toBeInTheDocument();
  });

  it('applies a change that arrived before the first fetch', async () => {
    backendHasNotes(ROOM, [
      noteOf('phrase', 'That makes sense.'),
      noteOf('word', 'run by'),
    ]);
    const { tutorChanges } = renderPendingNotes();

    tutorChanges(deleted('word', 'run by'));

    // The Notes arrive, and the one that was deleted never shows.
    expect(await screen.findByText('That makes sense.')).toBeVisible();
    expect(screen.queryByText('run by')).not.toBeInTheDocument();
    expect(shownNoteCount()).toBe('1');
  });

  it('useNoteCount counts the Notes the panel shows, pending changes included', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    backendHasNotes(ROOM, [
      noteOf('phrase', 'That makes sense.'),
      noteOf('word', 'run by'),
      noteOf('word', 'see off'),
    ]);
    const { tutorChanges } = renderPendingNotes();
    await screen.findByText('run by');
    expect(shownNoteCount()).toBe('3');

    tutorChanges(deleted('word', 'run by'));
    expect(shownNoteCount()).toBe('2');

    // A change that keeps the Note keeps the count.
    tutorChanges(edited('word', 'see off', { meaning: 'Tiễn' }));
    expect(shownNoteCount()).toBe('2');

    // The backend still lists all three, and a fourth.
    backendHasNotes(ROOM, [
      noteOf('phrase', 'That makes sense.'),
      noteOf('word', 'run by'),
      noteOf('word', 'see off'),
      noteOf('word', 'give up'),
    ]);
    await nextPoll();
    await screen.findByText('give up');
    expect(shownNoteCount()).toBe('3');
  });
});
