import {
  askMeetingResponseSchema,
  type InterpreterAccess,
  interpreterAccessSchema,
  type MeetingDetail,
  type MeetingKind,
  meetingDetailSchema,
  type MeetingLine,
  type MeetingList,
  meetingListSchema,
  type MeetingSummary,
  type SaveLinesRequest,
  type SaveMinutesRequest,
  type TickTaskRequest,
  type UpdateMeetingRequest,
} from '@open-lang/shared';
import { z } from 'zod';
import type { AuthorizedFetch } from '@/auth/auth-context';

const PATH = '/api/meetings';

/** What is known of a Meeting before it starts; only its kind must be. */
export type NewMeeting = Pick<MeetingSummary, 'kind'> &
  Partial<Pick<MeetingDetail, 'title' | 'language' | 'context' | 'terms'>>;

/** The backend has no such Meeting for the signed-in User. */
export class MeetingNotFoundError extends Error {
  override readonly name = 'MeetingNotFoundError';
}

const pathOf = (id: string) => `${PATH}/${encodeURIComponent(id)}`;

async function send(
  authorizedFetch: AuthorizedFetch,
  method: string,
  path: string,
  body?: object,
): Promise<Response> {
  const response = await authorizedFetch(path, {
    method,
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  if (response.status === 404) throw new MeetingNotFoundError(path);
  if (!response.ok) {
    throw new Error(`${path} failed with status ${String(response.status)}`);
  }
  return response;
}

/** What the pages ask the backend about Meetings. */
export function meetingsApi(authorizedFetch: AuthorizedFetch) {
  const call = (method: string, path: string, body?: object) =>
    send(authorizedFetch, method, path, body);
  return {
    /** A page of one kind, newest first: those before this one, or the newest. */
    async list(kind: MeetingKind, before?: string): Promise<MeetingList> {
      const query = new URLSearchParams({ kind, ...(before && { before }) });
      const response = await call('GET', `${PATH}?${query.toString()}`);
      return meetingListSchema.parse(await response.json());
    },
    /** Prepares a Meeting and gives its id. */
    async create(request: NewMeeting): Promise<string> {
      const response = await call('POST', PATH, request);
      return z.object({ id: z.string() }).parse(await response.json()).id;
    },
    async get(id: string): Promise<MeetingDetail> {
      return meetingDetailSchema.parse(
        await (await call('GET', pathOf(id))).json(),
      );
    },
    async remove(id: string): Promise<void> {
      await call('DELETE', pathOf(id));
    },
    async openInterpreter(id: string): Promise<InterpreterAccess> {
      const response = await call('POST', `${pathOf(id)}/interpreter`);
      return interpreterAccessSchema.parse(await response.json());
    },
    async saveLines(id: string, lines: MeetingLine[]): Promise<void> {
      const body: SaveLinesRequest = { lines };
      await call('PUT', `${pathOf(id)}/lines`, body);
    },
    async update(id: string, body: UpdateMeetingRequest): Promise<void> {
      await call('PATCH', pathOf(id), body);
    },
    async end(id: string): Promise<void> {
      await call('POST', `${pathOf(id)}/end`);
    },
    async writeMinutes(id: string): Promise<void> {
      await call('POST', `${pathOf(id)}/minutes`);
    },
    async saveMinutes(id: string, body: SaveMinutesRequest): Promise<void> {
      await call('PUT', `${pathOf(id)}/minutes`, body);
    },
    /** Goes on with a Meeting that ended. */
    async resume(id: string): Promise<void> {
      await call('POST', `${pathOf(id)}/resume`);
    },
    async tickTask(id: string, taskId: string, done: boolean): Promise<void> {
      const body: TickTaskRequest = { done };
      await call(
        'PATCH',
        `${pathOf(id)}/tasks/${encodeURIComponent(taskId)}`,
        body,
      );
    },
    async ask(id: string, question: string): Promise<string> {
      const response = await call('POST', `${pathOf(id)}/ask`, { question });
      return askMeetingResponseSchema.parse(await response.json()).answer;
    },
  };
}
