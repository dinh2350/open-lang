import {
  type AdminCatalog,
  adminCatalogSchema,
  type AdminLesson,
  adminLessonSchema,
  type AdminTopic,
  adminTopicSchema,
  type CatalogLevel,
  createdSchema,
  type ImportRequest,
  type ImportResult,
  importResultSchema,
  type LessonDraft,
  type NewPath,
  type OrderRequest,
  type PathDraft,
  type SaveLessonRequest,
  type SetStatusRequest,
  type StageDraft,
  type TopicDraft,
} from '@open-lang/shared';
import type { AuthorizedFetch } from '@/auth/auth-context';

/** An answer that isn't successful, with its status to tell the reasons apart. */
export class ContentError extends Error {
  constructor(
    path: string,
    readonly status: number,
  ) {
    super(`${path} failed with status ${String(status)}`);
  }
}

async function send(
  authorizedFetch: AuthorizedFetch,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  part: string,
  body?: object,
): Promise<unknown> {
  const path = `/api/admin/catalog${part}`;
  const response = await authorizedFetch(path, {
    method,
    ...(body && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok) throw new ContentError(path, response.status);
  return response.status === 204 ? undefined : response.json();
}

/** Every path with its stages and topics, drafts too. */
export async function fetchContent(
  authorizedFetch: AuthorizedFetch,
): Promise<AdminCatalog> {
  return adminCatalogSchema.parse(await send(authorizedFetch, 'GET', ''));
}

/** A topic with its lessons, whole. */
export async function fetchTopic(
  authorizedFetch: AuthorizedFetch,
  id: string,
): Promise<AdminTopic> {
  return adminTopicSchema.parse(
    await send(authorizedFetch, 'GET', `/topics/${encodeURIComponent(id)}`),
  );
}

/** What is written of each part. */
interface Drafts {
  readonly path: NewPath;
  readonly stage: StageDraft;
  readonly topic: TopicDraft;
  readonly lesson: LessonDraft;
}

/** What is added, and the part it goes into; a path goes into none. */
export type Addition =
  | { readonly level: 'path'; readonly draft: Drafts['path'] }
  | {
      [Level in Exclude<CatalogLevel, 'path'>]: {
        readonly level: Level;
        readonly parentId: string;
        readonly draft: Drafts[Level];
      };
    }[Exclude<CatalogLevel, 'path'>];

function placeOf(addition: Addition): string {
  switch (addition.level) {
    case 'path':
      return '/paths';
    case 'stage':
      return `/paths/${addition.parentId}/stages`;
    case 'topic':
      return `/stages/${addition.parentId}/topics`;
    case 'lesson':
      return `/topics/${addition.parentId}/lessons`;
  }
}

/** Adds a part after its siblings, and says its id. */
export async function addPart(
  authorizedFetch: AuthorizedFetch,
  addition: Addition,
): Promise<string> {
  const body = await send(
    authorizedFetch,
    'POST',
    placeOf(addition),
    addition.draft,
  );
  return createdSchema.parse(body).id;
}

export type PartChange = { readonly id: string } & (
  | { readonly level: 'path'; readonly draft: PathDraft }
  | { readonly level: 'stage'; readonly draft: StageDraft }
  | { readonly level: 'topic'; readonly draft: TopicDraft }
);

/** Saves what is said of a path, a stage or a topic. */
export async function savePart(
  authorizedFetch: AuthorizedFetch,
  { level, id, draft }: PartChange,
): Promise<void> {
  await send(authorizedFetch, 'PUT', `/${level}s/${id}`, draft);
}

/** Saves a lesson; a `409` when someone saved it since it was read. */
export async function saveLesson(
  authorizedFetch: AuthorizedFetch,
  id: string,
  request: SaveLessonRequest,
): Promise<AdminLesson> {
  return adminLessonSchema.parse(
    await send(authorizedFetch, 'PUT', `/lessons/${id}`, request),
  );
}

export async function orderParts(
  authorizedFetch: AuthorizedFetch,
  request: OrderRequest,
): Promise<void> {
  await send(authorizedFetch, 'PUT', '/order', request);
}

/** Publishes or hides every lesson of a part. */
export async function setStatus(
  authorizedFetch: AuthorizedFetch,
  request: SetStatusRequest,
): Promise<void> {
  await send(authorizedFetch, 'PUT', '/status', request);
}

export async function removePart(
  authorizedFetch: AuthorizedFetch,
  level: CatalogLevel,
  id: string,
): Promise<void> {
  await send(authorizedFetch, 'DELETE', `/${level}/${id}`);
}

/** Brings in a file of lessons, or only says what that would do. */
export async function importFile(
  authorizedFetch: AuthorizedFetch,
  request: ImportRequest,
): Promise<ImportResult> {
  return importResultSchema.parse(
    await send(authorizedFetch, 'POST', '/import', request),
  );
}
