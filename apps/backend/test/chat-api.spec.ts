import { type AuthResponse, chatReplySchema } from '@open-lang/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHAT_TUTOR,
  ChatTutorError,
  FakeChatTutor,
} from '../src/learner/chat-tutor.js';
import { startTestApp, stopTestApp } from './support/test-app.js';
import { registerUser } from './support/users.js';

describe('POST /api/chat', () => {
  let app: INestApplication<App>;
  let ada: AuthResponse;
  const tutor = new FakeChatTutor();

  beforeEach(async () => {
    app = await startTestApp({}, (builder) =>
      builder.overrideProvider(CHAT_TUTOR).useValue(tutor),
    );
    ada = await registerUser(app);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await stopTestApp(app);
  });

  const chat = (messages: object[]) =>
    request(app.getHttpServer())
      .post('/api/chat')
      .auth(ada.authToken, { type: 'bearer' })
      .send({ messages });

  const user = (text: string) => ({ role: 'user', text });

  it('answers the last question', async () => {
    const response = await chat([user('Hi')]);

    expect(response.status).toBe(200);
    expect(chatReplySchema.parse(response.body).reply).toBe('Trả lời thử: Hi');
  });

  it('refuses no message, too many, too long, and one not ending with the User', async () => {
    const statuses = await Promise.all(
      [
        [],
        Array.from({ length: 21 }, () => user('a')),
        [user('a'.repeat(501))],
        [{ role: 'tutor', text: 'Hi' }],
      ].map(async (messages) => (await chat(messages)).status),
    );

    expect(statuses).toEqual([400, 400, 400, 400]);
  });

  it('says 502 when the model fails', async () => {
    vi.spyOn(tutor, 'reply').mockRejectedValue(new ChatTutorError('down'));

    const response = await chat([user('Hi')]);

    expect(response.status).toBe(502);
  });
});
