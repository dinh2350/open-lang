import { type AuthResponse, translationSchema } from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FakeTranslator,
  TRANSLATOR,
  TranslatorError,
} from '../src/learner/translator.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

describe('POST /api/translate', () => {
  let app: INestApplication<App>;
  let ada: AuthResponse;
  const translator = new FakeTranslator();

  beforeEach(async () => {
    app = await startTestApp({}, (builder) =>
      builder.overrideProvider(TRANSLATOR).useValue(translator),
    );
    ada = await registerUser(app);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await stopTestApp(app);
  });

  const translate = (body: object) =>
    request(app.getHttpServer())
      .post('/api/translate')
      .auth(ada.authToken, { type: 'bearer' })
      .send(body);

  it('answers with the Vietnamese of the line', async () => {
    const response = await translate({ text: 'How are you?' });

    expect(response.status).toBe(200);
    expect(translationSchema.parse(response.body).meaning).toBe(
      'Bản dịch thử: How are you?',
    );
  });

  it('refuses an empty line and one over 600 characters', async () => {
    const empty = await translate({ text: ' ' });
    const long = await translate({ text: 'a'.repeat(601) });

    expect([empty.status, long.status]).toEqual([400, 400]);
  });

  it('says 502 when the model fails', async () => {
    vi.spyOn(translator, 'translate').mockRejectedValue(
      new TranslatorError('down'),
    );

    const response = await translate({ text: 'Hi' });

    expect(response.status).toBe(502);
  });

  it('needs a signed-in User', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/translate')
      .send({ text: 'Hi' });

    expect(response.status).toBe(401);
  });
});
