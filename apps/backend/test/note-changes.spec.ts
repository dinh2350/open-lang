import {
  MAX_NOTES_PER_CONVERSATION,
  type AuthResponse,
  type Note,
} from '@open-lang/shared';
import { NotFoundException, type INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConversationsService } from '../src/conversations/conversations.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { listNotes, startConversation } from './support/conversations.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

const ROOM_NAME = 'room-under-test';
const OTHER_ROOM_NAME = 'another-room';

const phrase = (english: string, meaning = 'Một câu nên nhớ.'): Note => ({
  kind: 'phrase',
  english,
  meaning,
  said: null,
});

const word = (english: string): Note => ({
  kind: 'word',
  english,
  meaning: 'Một từ nên nhớ.',
  said: null,
});

const correction = (english: string): Note => ({
  kind: 'correction',
  english,
  meaning: 'Chuyện đã xong dùng thì quá khứ: finished.',
  said: 'I finish the report yesterday.',
});

describe('Deleting and editing a Note of a Conversation', () => {
  let app: INestApplication<App>;
  let signedIn: AuthResponse;
  let conversations: ConversationsService;

  beforeEach(async () => {
    app = await startTestApp();
    signedIn = await registerUser(app);
    conversations = app.get(ConversationsService);
    await startConversation(app, signedIn.user, ROOM_NAME);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await stopTestApp(app);
  });

  /** Writes the Notes into the room, in order, as the Agent does. */
  async function seed(notes: readonly Note[], roomName = ROOM_NAME) {
    for (const note of notes) {
      await conversations.recordNote(roomName, note);
    }
  }

  const notesOf = (roomName = ROOM_NAME) =>
    listNotes(app, signedIn.authToken, roomName);

  /** The Notes with only what the Agent writes, not `id` and `createdAt`. */
  const written = async (roomName = ROOM_NAME) =>
    (await notesOf(roomName)).map(({ kind, english, meaning, said }): Note => ({
      kind,
      english,
      meaning,
      said,
    }));

  describe('deleteNote', () => {
    it('removes the Note and leaves the others', async () => {
      await seed([
        phrase('I finished the report yesterday.'),
        phrase('Could you share your screen?'),
        word('deadline'),
      ]);

      const outcome = await conversations.deleteNote(ROOM_NAME, {
        kind: 'phrase',
        english: 'Could you share your screen?',
      });

      expect(outcome).toBe('done');
      expect(await written()).toEqual([
        phrase('I finished the report yesterday.'),
        word('deadline'),
      ]);
    });

    it('finds a Note by its normalized English', async () => {
      await seed([phrase('I finished the report yesterday.')]);

      const outcome = await conversations.deleteNote(ROOM_NAME, {
        kind: 'phrase',
        english: '"i finished the  report yesterday"',
      });

      expect(outcome).toBe('done');
      expect(await notesOf()).toEqual([]);
    });

    it('of an unknown Note changes nothing', async () => {
      await seed([phrase('I finished the report yesterday.')]);
      const before = await notesOf();

      const unknownEnglish = await conversations.deleteNote(ROOM_NAME, {
        kind: 'phrase',
        english: 'I started the report yesterday.',
      });
      // The English is a phrase's, but the key names a word.
      const otherKind = await conversations.deleteNote(ROOM_NAME, {
        kind: 'word',
        english: 'I finished the report yesterday.',
      });

      expect([unknownEnglish, otherKind]).toEqual(['not-found', 'not-found']);
      expect(await notesOf()).toEqual(before);
    });

    it('answers ambiguous and removes nothing', async () => {
      await seed([phrase('Good morning'), phrase('good morning!')]);
      const before = await notesOf();

      const outcome = await conversations.deleteNote(ROOM_NAME, {
        kind: 'phrase',
        english: 'GOOD MORNING.',
      });

      expect(outcome).toBe('ambiguous');
      expect(await notesOf()).toEqual(before);
    });

    it('leaves the Notes of another room alone', async () => {
      await startConversation(app, signedIn.user, OTHER_ROOM_NAME);
      const same = phrase('I finished the report yesterday.');
      await seed([same]);
      await seed([same], OTHER_ROOM_NAME);
      const other = await notesOf(OTHER_ROOM_NAME);

      const outcome = await conversations.deleteNote(ROOM_NAME, {
        kind: 'phrase',
        english: same.english,
      });

      expect(outcome).toBe('done');
      expect(await notesOf()).toEqual([]);
      expect(await notesOf(OTHER_ROOM_NAME)).toEqual(other);
    });

    it('throws NotFoundException for a room with no Conversation', async () => {
      await expect(
        conversations.deleteNote('no-such-room', {
          kind: 'phrase',
          english: 'Anything.',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('editNote', () => {
    const key = {
      kind: 'phrase',
      english: 'Could you share your screen?',
    } as const;

    it('changes the meaning in place', async () => {
      await seed([
        phrase('I finished the report yesterday.'),
        phrase(key.english),
        word('deadline'),
      ]);
      const before = await notesOf();

      const outcome = await conversations.editNote(ROOM_NAME, key, {
        meaning: 'Bạn có thể chia sẻ màn hình không?',
      });

      expect(outcome).toBe('done');
      const after = await notesOf();
      // The same Notes in the same order: only the meaning of the second changed.
      expect(after).toEqual([
        before[0],
        { ...before[1], meaning: 'Bạn có thể chia sẻ màn hình không?' },
        before[2],
      ]);
    });

    it('changes the English', async () => {
      await seed([phrase(key.english)]);
      const [before] = await notesOf();

      const outcome = await conversations.editNote(ROOM_NAME, key, {
        english: 'Could you share your screen, please?',
      });

      expect(outcome).toBe('done');
      expect(await notesOf()).toEqual([
        { ...before, english: 'Could you share your screen, please?' },
      ]);
    });

    it('finds the Note by its normalized English', async () => {
      await seed([phrase(key.english)]);

      const outcome = await conversations.editNote(
        ROOM_NAME,
        { kind: 'phrase', english: 'could you share your screen' },
        { meaning: 'Chia sẻ màn hình.' },
      );

      expect(outcome).toBe('done');
      expect((await notesOf())[0]).toMatchObject({
        english: key.english,
        meaning: 'Chia sẻ màn hình.',
      });
    });

    it('moves a Note to another kind', async () => {
      await seed([phrase(key.english)]);
      const [before] = await notesOf();

      const toWord = await conversations.editNote(ROOM_NAME, key, {
        kind: 'word',
      });

      expect(toWord).toBe('done');
      expect(await notesOf()).toEqual([{ ...before, kind: 'word' }]);

      const toCorrection = await conversations.editNote(
        ROOM_NAME,
        { kind: 'word', english: key.english },
        { kind: 'correction', said: 'Can you sharing screen?' },
      );

      expect(toCorrection).toBe('done');
      expect(await notesOf()).toEqual([
        { ...before, kind: 'correction', said: 'Can you sharing screen?' },
      ]);
    });

    it('clears what the Member said when a correction moves to another kind', async () => {
      await seed([correction('I finished the report yesterday.')]);
      const [before] = await notesOf();

      const outcome = await conversations.editNote(
        ROOM_NAME,
        { kind: 'correction', english: 'I finished the report yesterday.' },
        { kind: 'phrase' },
      );

      expect(outcome).toBe('done');
      expect(await notesOf()).toEqual([
        { ...before, kind: 'phrase', said: null },
      ]);
    });

    it('refuses a move to correction without said', async () => {
      await seed([phrase(key.english)]);
      const before = await notesOf();

      const outcome = await conversations.editNote(ROOM_NAME, key, {
        kind: 'correction',
      });

      expect(outcome).toBe('invalid');
      expect(await notesOf()).toEqual(before);
    });

    it('refuses a collision and changes nothing', async () => {
      await seed([phrase('Good morning.'), phrase('Good evening.')]);
      const before = await notesOf();

      const outcome = await conversations.editNote(
        ROOM_NAME,
        { kind: 'phrase', english: 'Good morning.' },
        { english: 'good evening' },
      );

      expect(outcome).toBe('collision');
      expect(await notesOf()).toEqual(before);
    });

    it('answers collision when Postgres refuses the key', async () => {
      // A twin written after the Notes were read: the rules cannot see it, the unique key can.
      await seed([phrase('Good morning.'), phrase('Good evening.')]);
      const prisma = app.get(PrismaService);
      const [first] = await prisma.note.findMany({
        orderBy: { createdAt: 'asc' },
      });
      vi.spyOn(prisma.note, 'findMany').mockResolvedValueOnce([first]);

      const outcome = await conversations.editNote(
        ROOM_NAME,
        { kind: 'phrase', english: 'Good morning.' },
        { english: 'Good evening.' },
      );

      expect(outcome).toBe('collision');
      expect((await written()).map(({ english }) => english)).toEqual([
        'Good morning.',
        'Good evening.',
      ]);
    });

    it('of an unknown or an ambiguous Note changes nothing', async () => {
      await seed([phrase('Good morning'), phrase('good morning!')]);
      const before = await notesOf();

      const unknown = await conversations.editNote(
        ROOM_NAME,
        { kind: 'phrase', english: 'Good night.' },
        { meaning: 'Chúc ngủ ngon.' },
      );
      const ambiguous = await conversations.editNote(
        ROOM_NAME,
        { kind: 'phrase', english: 'GOOD MORNING.' },
        { meaning: 'Chào buổi sáng.' },
      );

      expect([unknown, ambiguous]).toEqual(['not-found', 'ambiguous']);
      expect(await notesOf()).toEqual(before);
    });

    it('is done and changes nothing when the change matches the Note', async () => {
      await seed([phrase(key.english)]);
      const before = await notesOf();

      const outcome = await conversations.editNote(ROOM_NAME, key, {
        english: key.english,
        meaning: before[0].meaning,
      });

      expect(outcome).toBe('done');
      expect(await notesOf()).toEqual(before);
    });

    it('edits a Note when the Conversation holds 50 Notes', async () => {
      const full = Array.from(
        { length: MAX_NOTES_PER_CONVERSATION },
        (_, index) => phrase(`Sentence number ${String(index)}.`),
      );
      await seed(full);
      expect(await notesOf()).toHaveLength(MAX_NOTES_PER_CONVERSATION);

      const outcome = await conversations.editNote(
        ROOM_NAME,
        { kind: 'phrase', english: 'Sentence number 49.' },
        { english: 'The last sentence.' },
      );

      expect(outcome).toBe('done');
      const after = await notesOf();
      expect(after).toHaveLength(MAX_NOTES_PER_CONVERSATION);
      expect(after.at(-1)?.english).toBe('The last sentence.');
    });

    it('leaves the Notes of another room alone', async () => {
      await startConversation(app, signedIn.user, OTHER_ROOM_NAME);
      await seed([phrase(key.english)]);
      await seed(
        [phrase(key.english), phrase('Good evening.')],
        OTHER_ROOM_NAME,
      );
      const other = await notesOf(OTHER_ROOM_NAME);

      // Another room holds this English, and "Good evening." too: neither is a collision.
      const outcome = await conversations.editNote(ROOM_NAME, key, {
        english: 'Good evening.',
        meaning: 'Chào buổi tối.',
      });

      expect(outcome).toBe('done');
      expect((await notesOf())[0]).toMatchObject({
        english: 'Good evening.',
        meaning: 'Chào buổi tối.',
      });
      expect(await notesOf(OTHER_ROOM_NAME)).toEqual(other);
    });

    it('throws NotFoundException for a room with no Conversation', async () => {
      await expect(
        conversations.editNote('no-such-room', key, { meaning: 'Nghĩa.' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
