import type {
  NoteChanges,
  NoteKind,
  NotesChanged,
  StoredNote,
} from '@open-lang/shared';
import { describe, expect, it } from 'vitest';
import {
  applyPendingChanges,
  PENDING_NOTE_CHANGE_TTL_MILLISECONDS,
  type PendingNoteChange,
  stillPending,
} from '@/conversation/pending-note-changes';
import { noteOf } from './conversations-backend';

const RECEIVED_AT = 1_000;

/** The Agent deleted the Note of this kind and English. */
function deleted(kind: NoteKind, english: string): NotesChanged {
  return { type: 'delete', key: { kind, english } };
}

/** The Agent changed the Note of this kind and English. */
function edited(
  kind: NoteKind,
  english: string,
  changes: NoteChanges,
): NotesChanged {
  return { type: 'edit', key: { kind, english }, changes };
}

/** A change the browser received at `receivedAt`. */
function pendingOf(
  change: NotesChanged,
  receivedAt = RECEIVED_AT,
): PendingNoteChange {
  return { change, receivedAt };
}

describe('applyPendingChanges', () => {
  it('removes a deleted Note', () => {
    const notes = [
      noteOf('phrase', 'That makes sense.'),
      noteOf('word', 'run by'),
      noteOf('phrase', 'See you soon.'),
    ];

    const shown = applyPendingChanges(notes, [
      pendingOf(deleted('word', 'run by')),
    ]);

    expect(shown).toEqual([notes[0], notes[2]]);
  });

  it('edits a Note in place', () => {
    const notes = [
      noteOf('phrase', 'That makes sense.'),
      noteOf('word', 'run by', { createdAt: '2026-11-24T12:05:00.000Z' }),
      noteOf('phrase', 'See you soon.'),
    ];

    const shown = applyPendingChanges(notes, [
      pendingOf(
        edited('word', 'run by', { english: 'run it by', meaning: 'Hỏi ý' }),
      ),
    ]);

    expect(shown).toEqual([
      notes[0],
      {
        ...notes[1],
        english: 'run it by',
        meaning: 'Hỏi ý',
      },
      notes[2],
    ]);
    // The Note stays the same Note: same id, same time, same place.
    expect(shown[1]).toMatchObject({
      id: notes[1].id,
      createdAt: '2026-11-24T12:05:00.000Z',
    });
  });

  it('moves a Note to another group', () => {
    const notes = [
      noteOf('phrase', 'That makes sense.'),
      noteOf('word', 'run by'),
    ];

    const shown = applyPendingChanges(notes, [
      pendingOf(edited('word', 'run by', { kind: 'phrase' })),
    ]);

    expect(shown).toEqual([notes[0], { ...notes[1], kind: 'phrase' }]);
  });

  it('applies changes in the order received', () => {
    const notes = [noteOf('phrase', 'See you.'), noteOf('word', 'run by')];

    // The delete names the Note by the English the edit gave it.
    const shown = applyPendingChanges(notes, [
      pendingOf(edited('phrase', 'See you.', { english: 'See you soon.' })),
      pendingOf(deleted('phrase', 'See you soon.')),
    ]);

    expect(shown).toEqual([notes[1]]);
  });

  it('shows the Notes as they are when nothing is pending', () => {
    const notes = [noteOf('phrase', 'See you.')];

    expect(applyPendingChanges(notes, [])).toEqual(notes);
  });

  it('does not change the Notes it is given', () => {
    const notes = [noteOf('phrase', 'See you.'), noteOf('word', 'run by')];
    const before = structuredClone(notes);

    applyPendingChanges(notes, [
      pendingOf(edited('word', 'run by', { meaning: 'Hỏi ý' })),
      pendingOf(deleted('phrase', 'See you.')),
    ]);

    expect(notes).toEqual(before);
  });

  describe('skips a change that', () => {
    const notes = [
      noteOf('phrase', 'Run by'),
      noteOf('phrase', 'run by.'),
      noteOf('word', 'See you'),
      noteOf('word', 'see off'),
      noteOf('phrase', 'That makes sense.'),
    ];
    const laterChange = pendingOf(
      edited('phrase', 'That makes sense.', { meaning: 'Nghe hợp lý' }),
    );
    const afterLaterChange = [
      ...notes.slice(0, 4),
      { ...notes[4], meaning: 'Nghe hợp lý' },
    ];

    it.each<[string, NotesChanged]>([
      ['finds no Note to delete', deleted('word', 'give up')],
      [
        'finds no Note to edit',
        edited('word', 'give up', { meaning: 'Bỏ cuộc' }),
      ],
      ['is ambiguous', deleted('phrase', 'RUN BY')],
      [
        'collides with another Note',
        edited('word', 'see off', { english: 'See You!' }),
      ],
      // A correction is what the Member said, so it needs the words.
      ['is not valid', edited('word', 'see off', { kind: 'correction' })],
    ])('%s, and goes on with the next one', (_reason, change) => {
      const shown = applyPendingChanges(notes, [
        pendingOf(change),
        laterChange,
      ]);

      expect(shown).toEqual(afterLaterChange);
    });
  });
});

describe('stillPending', () => {
  describe('drops a change once the server Notes reflect it', () => {
    it('for a delete, when the Note is gone', () => {
      const server = [noteOf('phrase', 'See you.')];

      expect(
        stillPending(
          server,
          [pendingOf(deleted('word', 'run by'))],
          RECEIVED_AT,
        ),
      ).toEqual([]);
    });

    it('for a rename, when no Note has the old English any more', () => {
      const server = [noteOf('word', 'run it by', { id: 'note-1' })];

      expect(
        stillPending(
          server,
          [pendingOf(edited('word', 'run by', { english: 'run it by' }))],
          RECEIVED_AT,
        ),
      ).toEqual([]);
    });

    it('for an edit of the meaning, when the Note has it', () => {
      const server = [noteOf('word', 'run by', { meaning: 'Hỏi ý' })];

      expect(
        stillPending(
          server,
          [pendingOf(edited('word', 'run by', { meaning: 'Hỏi ý' }))],
          RECEIVED_AT,
        ),
      ).toEqual([]);
    });

    it('for an edit of a Note that is gone', () => {
      const server = [noteOf('phrase', 'See you.')];

      expect(
        stillPending(
          server,
          [pendingOf(edited('word', 'run by', { meaning: 'Hỏi ý' }))],
          RECEIVED_AT,
        ),
      ).toEqual([]);
    });

    it('for a move to another group, when the Note is no longer in the old one', () => {
      const server = [noteOf('phrase', 'run by')];

      expect(
        stillPending(
          server,
          [pendingOf(edited('word', 'run by', { kind: 'phrase' }))],
          RECEIVED_AT,
        ),
      ).toEqual([]);
    });
  });

  it('keeps a change the server Notes do not reflect yet', () => {
    const server = [
      noteOf('word', 'run by'),
      noteOf('word', 'see off'),
      noteOf('word', 'give up'),
      noteOf('phrase', 'See you.'),
    ];
    const notDeletedYet = pendingOf(deleted('word', 'run by'));
    const notRenamedYet = pendingOf(
      edited('word', 'see off', { english: 'see them off' }),
    );
    const notReworded = pendingOf(
      edited('phrase', 'See you.', { meaning: 'Hẹn gặp lại' }),
    );
    const notMoved = pendingOf(edited('word', 'give up', { kind: 'phrase' }));

    expect(
      stillPending(
        server,
        [notDeletedYet, notRenamedYet, notReworded, notMoved],
        RECEIVED_AT,
      ),
    ).toEqual([notDeletedYet, notRenamedYet, notReworded, notMoved]);
  });

  it('keeps a change whose Note the server Notes cannot tell from another', () => {
    // Both are "run by" once case and the full stop are ignored.
    const server = [noteOf('word', 'Run by'), noteOf('word', 'run by.')];
    const change = pendingOf(deleted('word', 'RUN BY'));

    expect(stillPending(server, [change], RECEIVED_AT)).toEqual([change]);
  });

  it('keeps a change that finds the Note an earlier change renames', () => {
    // The delete names the Note by the English the edit gives it, so the
    // server Notes alone cannot show it until they show the edit.
    const server = [noteOf('phrase', 'See you.')];
    const rename = pendingOf(
      edited('phrase', 'See you.', { english: 'See you soon.' }),
    );
    const remove = pendingOf(deleted('phrase', 'See you soon.'));

    expect(stillPending(server, [rename, remove], RECEIVED_AT)).toEqual([
      rename,
      remove,
    ]);
  });

  it('keeps the delete when the server Notes show the rename but not the delete', () => {
    const server = [noteOf('phrase', 'See you soon.')];
    const rename = pendingOf(
      edited('phrase', 'See you.', { english: 'See you soon.' }),
    );
    const remove = pendingOf(deleted('phrase', 'See you soon.'));

    expect(stillPending(server, [rename, remove], RECEIVED_AT)).toEqual([
      remove,
    ]);
  });

  it('drops a change that finds no Note even after the earlier changes', () => {
    const server = [noteOf('phrase', 'See you.')];
    const rename = pendingOf(
      edited('phrase', 'See you.', { english: 'See you soon.' }),
    );
    const removeOther = pendingOf(deleted('word', 'run by'));

    expect(stillPending(server, [rename, removeOther], RECEIVED_AT)).toEqual([
      rename,
    ]);
  });

  describe('keeps a change the backend refuses until 10 seconds pass', () => {
    const server = [noteOf('word', 'run by'), noteOf('word', 'see off')];

    it.each<[string, NotesChanged]>([
      [
        'an edit that collides with another Note',
        edited('word', 'see off', { english: 'Run by!' }),
      ],
      // A correction is what the Member said, so it needs the words.
      [
        'an edit that is not valid',
        edited('word', 'see off', { kind: 'correction' }),
      ],
    ])('%s', (_reason, refused) => {
      const change = pendingOf(refused);

      expect(
        stillPending(
          server,
          [change],
          RECEIVED_AT + PENDING_NOTE_CHANGE_TTL_MILLISECONDS - 1,
        ),
      ).toEqual([change]);
      expect(
        stillPending(
          server,
          [change],
          RECEIVED_AT + PENDING_NOTE_CHANGE_TTL_MILLISECONDS,
        ),
      ).toEqual([]);
    });
  });

  it('keeps the changes the server Notes do not reflect, and drops the others', () => {
    const server = [noteOf('word', 'run by', { meaning: 'Hỏi ý' })];
    const reflected = pendingOf(deleted('phrase', 'See you.'));
    const notYet = pendingOf(edited('word', 'run by', { meaning: 'Hỏi lại' }));

    expect(stillPending(server, [reflected, notYet], RECEIVED_AT)).toEqual([
      notYet,
    ]);
  });

  it('drops a change after 10 seconds', () => {
    const server = [noteOf('word', 'run by')];
    const change = pendingOf(deleted('word', 'run by'));

    expect(PENDING_NOTE_CHANGE_TTL_MILLISECONDS).toBe(10_000);
    expect(
      stillPending(
        server,
        [change],
        RECEIVED_AT + PENDING_NOTE_CHANGE_TTL_MILLISECONDS - 1,
      ),
    ).toEqual([change]);
    expect(
      stillPending(
        server,
        [change],
        RECEIVED_AT + PENDING_NOTE_CHANGE_TTL_MILLISECONDS,
      ),
    ).toEqual([]);
  });

  it('measures the 10 seconds from when each change arrived', () => {
    const server: StoredNote[] = [
      noteOf('word', 'run by'),
      noteOf('word', 'see off'),
    ];
    const older = pendingOf(deleted('word', 'run by'), RECEIVED_AT);
    const newer = pendingOf(deleted('word', 'see off'), RECEIVED_AT + 4_000);

    expect(stillPending(server, [older, newer], RECEIVED_AT + 12_000)).toEqual([
      newer,
    ]);
  });
});
