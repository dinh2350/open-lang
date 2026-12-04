import { describe, expect, it } from 'vitest';
import { NOTES_RPC_METHOD, notesChangedSchema } from '../src/notes-rpc.ts';

const KEY = { kind: 'word', english: 'deadline' } as const;

describe('NOTES_RPC_METHOD', () => {
  it('is notesChanged', () => {
    expect(NOTES_RPC_METHOD).toBe('notesChanged');
  });
});

describe('notesChangedSchema', () => {
  it('accepts an edit', () => {
    const edit = {
      type: 'edit',
      key: KEY,
      changes: { kind: 'phrase', meaning: 'Hạn chót' },
    };
    expect(notesChangedSchema.parse(edit)).toEqual(edit);
  });

  it('accepts a delete', () => {
    const removal = { type: 'delete', key: KEY };
    expect(notesChangedSchema.parse(removal)).toEqual(removal);
  });

  it.each([
    ['an unknown type', { type: 'rename', key: KEY }],
    ['no type', { key: KEY, changes: { meaning: 'x' } }],
    ['an edit without a key', { type: 'edit', changes: { meaning: 'x' } }],
    ['a delete without a key', { type: 'delete' }],
    ['an edit with empty changes', { type: 'edit', key: KEY, changes: {} }],
    ['an edit without changes', { type: 'edit', key: KEY }],
    [
      'a key of an unknown kind',
      { type: 'delete', key: { kind: 'idiom', english: 'deadline' } },
    ],
    ['text that is not an object', 'delete'],
  ])('refuses %s', (_name, input) => {
    expect(notesChangedSchema.safeParse(input).success).toBe(false);
  });
});
