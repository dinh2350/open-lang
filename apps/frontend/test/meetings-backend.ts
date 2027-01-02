import type {
  InterpreterKind,
  MeetingDetail,
  MeetingLine,
  Minutes,
  SaveLinesRequest,
  SaveMinutesRequest,
  TickTaskRequest,
  UpdateMeetingRequest,
} from '@open-lang/shared';
import { http, HttpResponse } from 'msw';
import type { NewMeeting } from '@/meetings/meetings-api';
import { backend } from './backend';

export const MEETING_ID = '0197a3c8-7c1e-7d4e-8a55-0d6f0f3c9b11';

export const lineOf = (overrides: Partial<MeetingLine> = {}): MeetingLine => ({
  id: '0197a3c8-7c1e-7d4e-8a55-0d6f0f3c9b12',
  speaker: 'them',
  original: 'Three percent, please.',
  translated: 'Ba phần trăm nhé.',
  startedAt: '2027-01-01T02:00:00.000Z',
  ...overrides,
});

/** A line of a Meeting that one microphone heard. */
export const heardLine = (overrides: Partial<MeetingLine> = {}): MeetingLine =>
  lineOf({
    speaker: null,
    original: 'Khách muốn giảm ba phần trăm.',
    translated: '',
    ...overrides,
  });

export const MINUTES: Minutes = {
  summary: 'Hai bên bàn giá.',
  sections: [
    {
      heading: 'Giá',
      points: [
        { text: 'khách chê giá cao', isMine: true, lineIds: [] },
        {
          text: 'Khách muốn giảm 3%.',
          isMine: false,
          lineIds: [lineOf().id],
        },
      ],
    },
  ],
  tasks: [
    {
      id: 'task-1',
      text: 'Gửi hợp đồng',
      isMine: false,
      lineIds: [lineOf().id],
      owner: 'Bạn',
      due: 'thứ tư',
    },
    {
      id: 'task-2',
      text: 'Xem lại',
      isMine: false,
      lineIds: [],
      owner: null,
      due: null,
    },
  ],
  email: { subject: 'Contract', body: 'Hi John,\nThank you.' },
};

export function meetingOf(
  overrides: Partial<MeetingDetail> = {},
): MeetingDetail {
  return {
    id: MEETING_ID,
    kind: 'notes',
    title: 'Báo giá',
    language: null,
    createdAt: '2027-01-01T02:00:00.000Z',
    endedAt: null,
    minutesStatus: null,
    openTasks: 0,
    context: '',
    terms: '',
    notes: '',
    lines: [],
    minutes: null,
    doneTasks: [],
    ...overrides,
  };
}

/**
 * A backend with one Meeting, if any, which changes as the page asks. A path
 * in `broken`, such as `PUT /lines`, answers 500 while it is there.
 */
export function backendHasMeeting({
  meeting,
  interpreter = 'fake',
}: {
  meeting?: MeetingDetail;
  interpreter?: InterpreterKind;
} = {}) {
  const broken = new Set<string>();
  const calls: string[] = [];
  const state = { meeting, created: [] as NewMeeting[] };
  const path = `/api/meetings/${MEETING_ID}`;
  const answer = (
    name: string,
    change: () => void | Promise<void>,
    response: () => Response = () => new HttpResponse(null, { status: 204 }),
  ) =>
    (async () => {
      calls.push(name);
      if (broken.has(name)) return new HttpResponse(null, { status: 500 });
      await change();
      return response();
    })();
  const update = (changes: Partial<MeetingDetail>) => {
    state.meeting = { ...(state.meeting ?? meetingOf()), ...changes };
  };
  const nothing = () => undefined;

  backend.use(
    http.get('/api/meetings', ({ request }) =>
      answer('GET /', nothing, () => {
        const { searchParams } = new URL(request.url);
        return HttpResponse.json({
          interpreter,
          meetings: [state.meeting].filter(
            (one) => one !== undefined && searchParams.has('kind', one.kind),
          ),
        });
      }),
    ),
    http.post('/api/meetings', ({ request }) =>
      answer(
        'POST /',
        async () => {
          const body = (await request.json()) as NewMeeting;
          state.created.push(body);
          update(meetingOf({ title: '', ...body }));
        },
        () => HttpResponse.json(state.meeting, { status: 201 }),
      ),
    ),
    http.get(path, () =>
      state.meeting === undefined
        ? new HttpResponse(null, { status: 404 })
        : answer('GET', nothing, () => HttpResponse.json(state.meeting)),
    ),
    http.delete(path, () =>
      answer('DELETE', () => {
        state.meeting = undefined;
      }),
    ),
    http.patch(path, ({ request }) =>
      answer('PATCH', async () => {
        const { title, notes } = (await request.json()) as UpdateMeetingRequest;
        update({
          ...(title !== undefined && { title }),
          ...(notes !== undefined && { notes }),
        });
      }),
    ),
    http.post(`${path}/interpreter`, () =>
      answer('POST /interpreter', nothing, () =>
        HttpResponse.json({ kind: 'fake' }, { status: 201 }),
      ),
    ),
    http.put(`${path}/lines`, ({ request }) =>
      answer('PUT /lines', async () => {
        const { lines } = (await request.json()) as SaveLinesRequest;
        const ids = new Set(lines.map(({ id }) => id));
        const others = state.meeting?.lines.filter(({ id }) => !ids.has(id));
        update({ lines: [...(others ?? []), ...lines] });
      }),
    ),
    http.post(`${path}/end`, () =>
      answer('POST /end', () => {
        update({
          endedAt: '2027-01-01T03:00:00.000Z',
          ...(state.meeting?.kind === 'notes' && {
            minutesStatus: 'ready',
            minutes: MINUTES,
          }),
        });
      }),
    ),
    http.post(`${path}/minutes`, () =>
      answer('POST /minutes', () => {
        update({ minutesStatus: 'ready', minutes: MINUTES });
      }),
    ),
    http.put(`${path}/minutes`, ({ request }) =>
      answer('PUT /minutes', async () => {
        const edited = (await request.json()) as SaveMinutesRequest;
        update({ minutes: { ...MINUTES, ...edited } });
      }),
    ),
    http.post(`${path}/resume`, () =>
      answer('POST /resume', () => {
        update({ endedAt: null, minutesStatus: null, minutes: null });
      }),
    ),
    http.patch(`${path}/tasks/:taskId`, ({ request, params }) =>
      answer('PATCH /tasks', async () => {
        const { done } = (await request.json()) as TickTaskRequest;
        update({ doneTasks: done ? [String(params.taskId)] : [] });
      }),
    ),
    http.post(`${path}/ask`, () =>
      answer('POST /ask', nothing, () =>
        HttpResponse.json({ answer: 'Trước thứ tư.' }),
      ),
    ),
  );
  return { broken, calls, state };
}
