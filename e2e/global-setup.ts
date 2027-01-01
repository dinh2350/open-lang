import { randomUUID } from 'node:crypto';
import {
  adminCatalogSchema,
  authResponseSchema,
  importResultSchema,
} from '@open-lang/shared';
import { BACKEND_URL } from './tests/agent-ingest.ts';
import { IMPORT_FILES } from './tests/catalog.ts';
import { emptyCatalog, makeAdmin } from './tests/database.ts';
import { PASSWORD, randomClientAddress } from './tests/users.ts';

async function send(
  path: string,
  method: 'GET' | 'POST' | 'PUT',
  body?: object,
  token?: string,
): Promise<unknown> {
  const response = await fetch(`${BACKEND_URL}/api${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': randomClientAddress(),
      ...(token !== undefined && { authorization: `Bearer ${token}` }),
    },
    ...(body && { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    throw new Error(`${method} ${path}: status ${String(response.status)}`);
  }
  return response.json();
}

/**
 * Brings in the lessons the tests learn with, as an Admin does, in place of
 * what the last run left.
 */
export default async function bringInLessons(): Promise<void> {
  await emptyCatalog();
  const credentials = {
    email: `e2e-${randomUUID()}@example.test`,
    password: PASSWORD,
  };
  await send('/auth/register', 'POST', credentials);
  await makeAdmin(credentials.email);
  // The new role holds from the next sign-in.
  const { authToken } = authResponseSchema.parse(
    await send('/auth/sign-in', 'POST', credentials),
  );
  for (const file of IMPORT_FILES) {
    const request = { isDryRun: false, file };
    const { problems } = importResultSchema.parse(
      await send('/admin/catalog/import', 'POST', request, authToken),
    );
    if (problems.length > 0) throw new Error(problems.join('\n'));
  }
  const { paths } = adminCatalogSchema.parse(
    await send('/admin/catalog', 'GET', undefined, authToken),
  );
  for (const { id } of paths) {
    const request = { level: 'path', id, status: 'published' };
    await send('/admin/catalog/status', 'PUT', request, authToken);
  }
}
