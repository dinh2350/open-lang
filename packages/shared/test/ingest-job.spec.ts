import { describe, expect, it } from 'vitest';
import { ingestJobSchema } from '../src/ingest-job.ts';

const ROOM = 'room-1';
const KEY = { kind: 'word', english: 'deadline' } as const;

describe('ingestJobSchema', () => {
  it.each([
    [
      'saveNote',
      {
        type: 'saveNote',
        roomName: ROOM,
        note: {
          kind: 'word',
          english: 'deadline',
          meaning: 'Hạn chót',
          said: null,
        },
      },
    ],
    [
      'editNote',
      {
        type: 'editNote',
        roomName: ROOM,
        key: KEY,
        changes: { meaning: 'Hạn cuối' },
      },
    ],
    ['deleteNote', { type: 'deleteNote', roomName: ROOM, key: KEY }],
    ['end', { type: 'end', roomName: ROOM }],
  ])('accepts a %s job', (_type, job) => {
    expect(ingestJobSchema.parse(job)).toEqual(job);
  });

  it.each([
    ['an empty room name', { type: 'end', roomName: '' }],
    ['no room name', { type: 'end' }],
    ['an unknown type', { type: 'turn', roomName: ROOM }],
    ['no type', { roomName: ROOM }],
    ['a saveNote without a Note', { type: 'saveNote', roomName: ROOM }],
    [
      'a saveNote with a correction that has no said',
      {
        type: 'saveNote',
        roomName: ROOM,
        note: { kind: 'correction', english: 'a', meaning: 'b', said: null },
      },
    ],
    [
      'an editNote with empty changes',
      { type: 'editNote', roomName: ROOM, key: KEY, changes: {} },
    ],
    ['a deleteNote without a key', { type: 'deleteNote', roomName: ROOM }],
    ['text that is not an object', 'end'],
  ])('refuses %s', (_name, input) => {
    expect(ingestJobSchema.safeParse(input).success).toBe(false);
  });
});
