import { describe, expect, it } from 'vitest';
import {
  changeNote,
  findNote,
  normalizeKey,
  noteChangesSchema,
  noteEditRequestSchema,
  noteKeySchema,
} from '../src/note-changes.ts';
import type { StoredNote } from '../src/note.ts';

let counter = 0;
/** A stored Note; each call gets its own id. */
function stored(
  fields: Pick<StoredNote, 'english'> & Partial<StoredNote>,
): StoredNote {
  counter++;
  return {
    id: `note-${String(counter)}`,
    createdAt: '2026-12-04T09:30:00.000Z',
    kind: 'word',
    meaning: 'Nghĩa',
    said: null,
    ...fields,
  };
}

const LONG = 'a'.repeat(121);

describe('normalizeKey', () => {
  it.each([
    [
      "  I'd like to Reschedule the meeting. ",
      "i'd like to reschedule the meeting",
    ],
    ['Deadline!', 'deadline'],
    ['a   b\nc', 'a b c'],
    ['Hello, world ... ', 'hello, world'],
    ['Really?!', 'really'],
    [
      'I’d like to reschedule the meeting',
      "i'd like to reschedule the meeting",
    ],
    [
      "I'd like to reschedule the meeting.",
      "i'd like to reschedule the meeting",
    ],
    ['“Deadline”', 'deadline'],
    ['"Deadline."', 'deadline'],
    ["'agenda'", 'agenda'],
    ['wait…', 'wait'],
    ['as follows:', 'as follows'],
    ['see you then;', 'see you then'],
    ['Don’t worry', "don't worry"],
    ['Ａgenda', 'agenda'],
    ['?!… "', ''],
  ])('normalizeKey(%j) is %j', (english, key) => {
    expect(normalizeKey(english)).toBe(key);
  });
});

describe('findNote', () => {
  it('finds an exact match before a normalized twin', () => {
    const upper = stored({ english: 'Homepage' });
    const lower = stored({ english: 'homepage' });

    expect(
      findNote([upper, lower], { kind: 'word', english: 'homepage' }),
    ).toEqual({ status: 'found', note: lower });
  });

  it('finds a Note whose English differs only in case, quotes or a final period', () => {
    const note = stored({ english: "don't worry", kind: 'phrase' });

    expect(
      findNote([stored({ english: 'deadline' }), note], {
        kind: 'phrase',
        english: 'Don’t worry.',
      }),
    ).toEqual({ status: 'found', note });
  });

  it('answers ambiguous when two Notes match only after normalizing', () => {
    const notes = [
      stored({ english: 'Homepage' }),
      stored({ english: 'HOMEPAGE' }),
    ];

    expect(findNote(notes, { kind: 'word', english: 'homepage' })).toEqual({
      status: 'ambiguous',
    });
  });

  it('answers not-found for English no Note has', () => {
    expect(
      findNote([stored({ english: 'deadline' })], {
        kind: 'word',
        english: 'agenda',
      }),
    ).toEqual({ status: 'not-found' });
    expect(findNote([], { kind: 'word', english: 'agenda' })).toEqual({
      status: 'not-found',
    });
  });

  it('answers not-found for the same English in another kind', () => {
    const notes = [stored({ english: 'deadline', kind: 'word' })];

    expect(findNote(notes, { kind: 'phrase', english: 'deadline' })).toEqual({
      status: 'not-found',
    });
  });
});

describe('changeNote', () => {
  const key = { kind: 'word', english: 'deadline' } as const;

  it('changes the meaning and keeps id, createdAt and the other fields', () => {
    const original = stored({ english: 'deadline', meaning: 'hạn chót' });
    const copy = structuredClone(original);

    const result = changeNote([original], key, { meaning: 'thời hạn' });

    expect(result).toEqual({
      status: 'changed',
      note: { ...original, meaning: 'thời hạn' },
    });
    expect(original).toEqual(copy);
  });

  it('lets a Note change the case of its own English', () => {
    const original = stored({ english: 'Homepage' });

    expect(
      changeNote(
        [original],
        { kind: 'word', english: 'Homepage' },
        {
          english: 'homepage',
        },
      ),
    ).toEqual({
      status: 'changed',
      note: { ...original, english: 'homepage' },
    });
  });

  it('moves a word to a phrase', () => {
    const original = stored({ english: 'deadline' });

    expect(changeNote([original], key, { kind: 'phrase' })).toEqual({
      status: 'changed',
      note: { ...original, kind: 'phrase', said: null },
    });
  });

  it('refuses a move to correction without said', () => {
    expect(
      changeNote([stored({ english: 'deadline' })], key, {
        kind: 'correction',
      }),
    ).toEqual({ status: 'invalid' });
  });

  it('moves a Note to correction with said', () => {
    const original = stored({ english: 'deadline' });

    expect(
      changeNote([original], key, {
        kind: 'correction',
        said: 'dead line',
      }),
    ).toEqual({
      status: 'changed',
      note: { ...original, kind: 'correction', said: 'dead line' },
    });
  });

  it('keeps the said of a correction that changes something else', () => {
    const original = stored({
      english: 'I finished yesterday.',
      kind: 'correction',
      said: 'I finish yesterday',
    });
    const correction = {
      kind: 'correction',
      english: original.english,
    } as const;

    expect(changeNote([original], correction, { meaning: 'x' })).toEqual({
      status: 'changed',
      note: { ...original, meaning: 'x' },
    });
    expect(changeNote([original], correction, { said: 'I finishing' })).toEqual(
      {
        status: 'changed',
        note: { ...original, said: 'I finishing' },
      },
    );
  });

  it('clears said when a correction moves to another kind', () => {
    const original = stored({
      english: 'I finished yesterday.',
      kind: 'correction',
      said: 'I finish yesterday',
    });

    expect(
      changeNote(
        [original],
        { kind: 'correction', english: original.english },
        { kind: 'phrase' },
      ),
    ).toEqual({
      status: 'changed',
      note: { ...original, kind: 'phrase', said: null },
    });
  });

  it('ignores said for a Note that is not a correction', () => {
    const original = stored({ english: 'deadline' });

    expect(changeNote([original], key, { meaning: 'x', said: 'dead' })).toEqual(
      { status: 'changed', note: { ...original, meaning: 'x', said: null } },
    );
    expect(
      changeNote([original], key, { kind: 'phrase', said: 'dead' }),
    ).toEqual({
      status: 'changed',
      note: { ...original, kind: 'phrase', said: null },
    });
  });

  it('refuses an English another Note of the target kind already has', () => {
    const notes = [
      stored({ english: 'deadline' }),
      stored({ english: 'Agenda' }),
    ];

    expect(changeNote(notes, key, { english: 'Agenda' })).toEqual({
      status: 'collision',
    });
    expect(changeNote(notes, key, { english: '“agenda.”' })).toEqual({
      status: 'collision',
    });
  });

  it('refuses a move to a kind that already has the English', () => {
    const notes = [
      stored({ english: 'deadline', kind: 'word' }),
      stored({ english: 'Deadline.', kind: 'phrase' }),
    ];

    expect(changeNote(notes, key, { kind: 'phrase' })).toEqual({
      status: 'collision',
    });
  });

  describe('a Note with a case-twin of the same kind', () => {
    const upper = stored({ english: 'Homepage' });
    const lower = stored({ english: 'homepage' });
    const twins = [upper, lower];
    const upperKey = { kind: 'word', english: 'Homepage' } as const;
    const lowerKey = { kind: 'word', english: 'homepage' } as const;

    it('can still change its meaning', () => {
      expect(changeNote(twins, upperKey, { meaning: 'trang chủ' })).toEqual({
        status: 'changed',
        note: { ...upper, meaning: 'trang chủ' },
      });
      expect(changeNote(twins, lowerKey, { meaning: 'trang chủ' })).toEqual({
        status: 'changed',
        note: { ...lower, meaning: 'trang chủ' },
      });
    });

    it('still cannot take the English of its twin', () => {
      expect(changeNote(twins, upperKey, { english: 'homepage' })).toEqual({
        status: 'collision',
      });
      expect(changeNote(twins, lowerKey, { english: 'Homepage' })).toEqual({
        status: 'collision',
      });
    });
  });

  it('does not count an English of another kind as a collision', () => {
    const notes = [
      stored({ english: 'deadline', kind: 'word' }),
      stored({ english: 'agenda', kind: 'phrase' }),
    ];

    expect(changeNote(notes, key, { english: 'agenda' }).status).toBe(
      'changed',
    );
  });

  it.each([
    ['english', { english: LONG }],
    ['meaning', { meaning: LONG }],
    ['said', { kind: 'correction', said: LONG }],
  ] as const)('refuses %s over the limit', (_field, changes) => {
    expect(changeNote([stored({ english: 'deadline' })], key, changes)).toEqual(
      { status: 'invalid' },
    );
  });

  it('refuses empty text', () => {
    const notes = [stored({ english: 'deadline' })];

    expect(changeNote(notes, key, { english: '' })).toEqual({
      status: 'invalid',
    });
    expect(changeNote(notes, key, { meaning: '' })).toEqual({
      status: 'invalid',
    });
  });

  it('passes not-found and ambiguous through', () => {
    const twins = [
      stored({ english: 'Homepage' }),
      stored({ english: 'HOMEPAGE' }),
    ];

    expect(
      changeNote([stored({ english: 'agenda' })], key, { meaning: 'x' }),
    ).toEqual({ status: 'not-found' });
    expect(
      changeNote(
        twins,
        { kind: 'word', english: 'homepage' },
        { meaning: 'x' },
      ),
    ).toEqual({ status: 'ambiguous' });
  });
});

describe('noteKeySchema', () => {
  it('accepts a kind with English of 1 to 120 characters', () => {
    expect(
      noteKeySchema.safeParse({ kind: 'word', english: 'a' }).success,
    ).toBe(true);
    expect(
      noteKeySchema.safeParse({ kind: 'word', english: 'a'.repeat(120) })
        .success,
    ).toBe(true);
  });

  it('refuses empty English, English over 120 characters and an unknown kind', () => {
    expect(noteKeySchema.safeParse({ kind: 'word', english: '' }).success).toBe(
      false,
    );
    expect(
      noteKeySchema.safeParse({ kind: 'word', english: LONG }).success,
    ).toBe(false);
    expect(
      noteKeySchema.safeParse({ kind: 'idiom', english: 'a' }).success,
    ).toBe(false);
  });
});

describe('noteChangesSchema', () => {
  it('rejects {}', () => {
    expect(noteChangesSchema.safeParse({}).success).toBe(false);
  });

  it('rejects { english: "" }', () => {
    expect(noteChangesSchema.safeParse({ english: '' }).success).toBe(false);
  });

  it('accepts { meaning: "x" }', () => {
    expect(noteChangesSchema.safeParse({ meaning: 'x' }).success).toBe(true);
  });

  it('refuses text over 120 characters and an unknown kind', () => {
    expect(noteChangesSchema.safeParse({ meaning: LONG }).success).toBe(false);
    expect(noteChangesSchema.safeParse({ said: LONG }).success).toBe(false);
    expect(noteChangesSchema.safeParse({ kind: 'idiom' }).success).toBe(false);
  });
});

describe('noteEditRequestSchema', () => {
  const key = { kind: 'word', english: 'deadline' };

  it('accepts a key with changes', () => {
    const request = { key, changes: { meaning: 'Hạn chót' } };
    expect(noteEditRequestSchema.parse(request)).toEqual(request);
  });

  it('refuses empty changes', () => {
    expect(noteEditRequestSchema.safeParse({ key, changes: {} }).success).toBe(
      false,
    );
  });

  it('refuses a request without changes or without a key', () => {
    expect(noteEditRequestSchema.safeParse({ key }).success).toBe(false);
    expect(
      noteEditRequestSchema.safeParse({ changes: { meaning: 'x' } }).success,
    ).toBe(false);
  });
});
