import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestApp, stopTestApp } from './support/test-app.js';

describe('GET /api/health', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await startTestApp();
  });

  afterAll(async () => {
    await stopTestApp(app);
  });

  it('reports that the backend is up', async () => {
    const response = await request(app.getHttpServer()).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('names the commit it was built from, so a deploy can wait for it', async () => {
    const deployed = await startTestApp({ RENDER_GIT_COMMIT: 'abc123' });
    try {
      const response = await request(deployed.getHttpServer()).get(
        '/api/health',
      );

      expect(response.body).toEqual({ status: 'ok', commit: 'abc123' });
    } finally {
      await stopTestApp(deployed);
    }
  });
});
