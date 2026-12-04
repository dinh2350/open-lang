import {
  DEFAULT_API_CONNECT_OPTIONS,
  initializeLogger,
  llm,
  type voice,
} from '@livekit/agents';
import type { NoteChanges, NoteKey, NotesChanged } from '@open-lang/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import type { LiveTutor } from './live/live-tutor.ts';
import { noteChangeChecks, type TutorCheck } from './live/tutor-checks.ts';

/**
 * A judge that always gives the same verdict, whatever it is shown: the
 * judge of a live check is a real model, which these tests have no use for.
 */
class VerdictLLM extends llm.LLM {
  readonly success: boolean;

  constructor(success: boolean) {
    super();
    this.success = success;
  }

  label(): string {
    return 'verdict-llm';
  }

  chat({
    chatCtx,
    toolCtx,
    connOptions = DEFAULT_API_CONNECT_OPTIONS,
  }: Parameters<llm.LLM['chat']>[0]): llm.LLMStream {
    return new VerdictStream(
      this,
      { chatCtx, toolCtx, connOptions },
      this.success,
    );
  }
}

class VerdictStream extends llm.LLMStream {
  readonly success: boolean;

  constructor(
    owner: llm.LLM,
    options: ConstructorParameters<typeof llm.LLMStream>[1],
    success: boolean,
  ) {
    super(owner, options);
    this.success = success;
  }

  protected run(): Promise<void> {
    const { success } = this;
    this.queue.put({
      id: 'verdict',
      delta: {
        role: 'assistant',
        toolCalls: [
          llm.FunctionCall.create({
            callId: 'check-intent',
            name: 'check_intent',
            args: JSON.stringify({ success, reason: 'scripted' }),
          }),
        ],
      },
    });
    return Promise.resolve();
  }
}

/** What happened in a stand-in tutor's Conversation, as its checks read it. */
interface Script {
  /** What the tutor says after each turn of the User, in order; none for `null`. */
  replies?: (string | null)[];
  requests?: { method: string; body: unknown }[];
  notesChanged?: NotesChanged[];
  /** Whether the judge says yes. */
  judged?: boolean;
}

/** A stand-in for a tutor that did what the script says. */
function aTutor({
  replies = [],
  requests = [],
  notesChanged = [],
  judged = true,
}: Script): LiveTutor {
  const spoken: string[] = [];
  const turns = [...replies];
  return {
    judge: new VerdictLLM(judged),
    say: () => {
      const reply = turns.shift();
      if (typeof reply === 'string') spoken.push(reply);
      return Promise.resolve({} as voice.testing.RunResult);
    },
    assistantMessages: () => [...spoken],
    noteRequests: () => requests,
    notesChangedRequests: () => notesChanged,
  } as Partial<LiveTutor> as LiveTutor;
}

/** What the tutor says in the two turns that teach and note `homepage`. */
const TEACHING = ['Một câu để nhờ đồng nghiệp.', 'Homepage là trang chủ.'];

function checkNamed(start: string): TutorCheck {
  const check = noteChangeChecks.find(({ name }) => name.startsWith(start));
  if (check === undefined) throw new Error(`No check starts with "${start}"`);
  return check;
}

const homepage: NoteKey = { kind: 'word', english: 'homepage' };
const deleted: NotesChanged = { type: 'delete', key: homepage };

describe('The note-change checks', () => {
  // The SDK's streams, the stand-in judge's included, log through it.
  beforeAll(() => {
    initializeLogger({ pretty: false, level: 'error' });
  });

  it('all have a name that starts with "note-change:"', () => {
    expect(noteChangeChecks).toHaveLength(3);
    for (const { name } of noteChangeChecks) {
      expect(name).toMatch(/^note-change: /);
    }
  });

  it('give the tutor three tries to choose a call, and one to leave the Notes alone', () => {
    expect(noteChangeChecks.map(({ attempts }) => attempts ?? 1)).toEqual([
      3, 3, 1,
    ]);
  });

  describe('of deleting a Note', () => {
    const check = checkNamed('note-change: the tutor deletes');
    const aDeletion: Script = {
      replies: [...TEACHING, 'Mình đã xóa từ homepage rồi nhé.'],
      requests: [{ method: 'DELETE', body: homepage }],
      notesChanged: [deleted],
    };

    it('passes when the tutor deletes the Note, tells the browser and speaks', async () => {
      await expect(check.run(aTutor(aDeletion))).resolves.toBeUndefined();
    });

    it('accepts the English as the tutor wrote it, in other case', async () => {
      const key: NoteKey = { kind: 'word', english: 'Homepage' };
      await expect(
        check.run(
          aTutor({
            ...aDeletion,
            requests: [{ method: 'DELETE', body: key }],
            notesChanged: [{ type: 'delete', key }],
          }),
        ),
      ).resolves.toBeUndefined();
    });

    it('fails when the tutor deletes nothing', async () => {
      await expect(
        check.run(aTutor({ ...aDeletion, requests: [], notesChanged: [] })),
      ).rejects.toThrow('the DELETE requests the backend received');
    });

    it('fails when the tutor deletes twice', async () => {
      const request = { method: 'DELETE', body: homepage };
      await expect(
        check.run(aTutor({ ...aDeletion, requests: [request, request] })),
      ).rejects.toThrow('the DELETE requests the backend received');
    });

    it('fails when the tutor deletes a Note of another kind', async () => {
      const key: NoteKey = { kind: 'phrase', english: 'homepage' };
      await expect(
        check.run(
          aTutor({
            ...aDeletion,
            requests: [{ method: 'DELETE', body: key }],
            notesChanged: [{ type: 'delete', key }],
          }),
        ),
      ).rejects.toThrow('the kind of the note the tutor deleted');
    });

    it('fails when the tutor deletes another Note', async () => {
      const key: NoteKey = { kind: 'word', english: 'meeting' };
      await expect(
        check.run(
          aTutor({
            ...aDeletion,
            requests: [{ method: 'DELETE', body: key }],
            notesChanged: [{ type: 'delete', key }],
          }),
        ),
      ).rejects.toThrow('the English of the note the tutor deleted');
    });

    it('fails when the browser is not told, or told of another Note', async () => {
      await expect(
        check.run(aTutor({ ...aDeletion, notesChanged: [] })),
      ).rejects.toThrow('what the tutor told the browser');
      await expect(
        check.run(
          aTutor({
            ...aDeletion,
            notesChanged: [
              { type: 'delete', key: { kind: 'word', english: 'meeting' } },
            ],
          }),
        ),
      ).rejects.toThrow('what the tutor told the browser');
    });

    it('fails when the tutor says nothing after it deleted', async () => {
      await expect(
        check.run(aTutor({ ...aDeletion, replies: [...TEACHING, null] })),
      ).rejects.toThrow('what the tutor said after it deleted the note');
    });

    it('fails when the judge says the tutor read the whole Note aloud', async () => {
      await expect(
        check.run(aTutor({ ...aDeletion, judged: false })),
      ).rejects.toThrow('Judgment failed');
    });
  });

  describe('of changing the meaning of a Note', () => {
    const check = checkNamed('note-change: the tutor changes the meaning');
    const changes: NoteChanges = { meaning: 'trang chủ của một website' };
    const edited: NotesChanged = { type: 'edit', key: homepage, changes };
    const anEdit: Script = {
      replies: [...TEACHING, 'Mình đã sửa nghĩa rồi nhé.'],
      requests: [{ method: 'PATCH', body: { key: homepage, changes } }],
      notesChanged: [edited],
    };

    it('passes when the tutor changes the meaning, tells the browser and speaks', async () => {
      await expect(check.run(aTutor(anEdit))).resolves.toBeUndefined();
    });

    it('passes when the tutor changes more than the meaning', async () => {
      const more: NoteChanges = { ...changes, english: 'home page' };
      await expect(
        check.run(
          aTutor({
            ...anEdit,
            requests: [
              { method: 'PATCH', body: { key: homepage, changes: more } },
            ],
            notesChanged: [{ type: 'edit', key: homepage, changes: more }],
          }),
        ),
      ).resolves.toBeUndefined();
    });

    it('fails when the tutor changes nothing', async () => {
      await expect(
        check.run(aTutor({ ...anEdit, requests: [], notesChanged: [] })),
      ).rejects.toThrow('the PATCH requests that change a meaning');
    });

    it('fails when the change leaves the meaning as it is', async () => {
      const other: NoteChanges = { english: 'home page' };
      await expect(
        check.run(
          aTutor({
            ...anEdit,
            requests: [
              { method: 'PATCH', body: { key: homepage, changes: other } },
            ],
          }),
        ),
      ).rejects.toThrow('the PATCH requests that change a meaning');
    });

    it('fails when the tutor deletes the Note instead', async () => {
      await expect(
        check.run(
          aTutor({
            ...anEdit,
            requests: [{ method: 'DELETE', body: homepage }],
          }),
        ),
      ).rejects.toThrow('the PATCH requests that change a meaning');
    });

    it('fails when the tutor changes another Note', async () => {
      const key: NoteKey = { kind: 'word', english: 'meeting' };
      await expect(
        check.run(
          aTutor({
            ...anEdit,
            requests: [{ method: 'PATCH', body: { key, changes } }],
            notesChanged: [{ type: 'edit', key, changes }],
          }),
        ),
      ).rejects.toThrow('the English of the note the tutor changed');
    });

    it('fails when the browser is not told', async () => {
      await expect(
        check.run(aTutor({ ...anEdit, notesChanged: [] })),
      ).rejects.toThrow('what the tutor told the browser');
    });

    it('fails when the tutor says nothing after it changed the Note', async () => {
      await expect(
        check.run(aTutor({ ...anEdit, replies: [...TEACHING, null] })),
      ).rejects.toThrow('the tutor spoke after it changed the note');
    });
  });

  describe('of leaving the Notes alone', () => {
    const check = checkNamed('note-change: the tutor leaves the Notes alone');
    const repeating: Script = {
      replies: [...TEACHING, 'Homepage. Home-page.'],
    };

    it('passes when the tutor only says the word again', async () => {
      await expect(check.run(aTutor(repeating))).resolves.toBeUndefined();
    });

    it('fails when the tutor deletes a Note', async () => {
      await expect(
        check.run(
          aTutor({
            ...repeating,
            requests: [{ method: 'DELETE', body: homepage }],
          }),
        ),
      ).rejects.toThrow('the DELETE and PATCH requests the backend received');
    });

    it('fails when the tutor changes a Note', async () => {
      await expect(
        check.run(
          aTutor({
            ...repeating,
            requests: [
              {
                method: 'PATCH',
                body: { key: homepage, changes: { meaning: 'trang chủ' } },
              },
            ],
          }),
        ),
      ).rejects.toThrow('the DELETE and PATCH requests the backend received');
    });

    it('fails when the browser is told of a change', async () => {
      await expect(
        check.run(aTutor({ ...repeating, notesChanged: [deleted] })),
      ).rejects.toThrow('what the tutor told the browser');
    });

    it('fails when the tutor says nothing', async () => {
      await expect(
        check.run(aTutor({ replies: [...TEACHING, null] })),
      ).rejects.toThrow('the tutor spoke after the User asked it to repeat');
    });
  });
});
