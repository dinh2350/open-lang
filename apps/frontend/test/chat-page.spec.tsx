import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { PASSWORD, renderApp } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { backend } from './backend';

/** A backend that answers each question and records what it was sent. */
function backendChats() {
  const sent: { role: string; text: string }[][] = [];
  backend.use(
    http.post('/api/chat', async ({ request }) => {
      const { messages } = (await request.json()) as {
        messages: { role: string; text: string }[];
      };
      sent.push(messages);
      return HttpResponse.json({ reply: `Trả lời ${String(sent.length)}` });
    }),
  );
  return { sent };
}

function openChat(): void {
  browserIsSignedInAs('ada@example.test', PASSWORD);
  renderApp('/chat');
}

const ask = async (question: string) => {
  await userEvent.type(
    await screen.findByRole('textbox', { name: 'Câu hỏi của bạn' }),
    `${question}{Enter}`,
  );
};

const said = () =>
  within(screen.getByRole('list', { name: 'Trò chuyện' }))
    .getAllByRole('listitem')
    .map((line) => line.textContent);

describe('Hỏi gia sư page', () => {
  it('shows the question and the answer, and sends what came before', async () => {
    const server = backendChats();
    openChat();

    await ask('since là gì?');
    await screen.findByText('Gia sư: Trả lời 1');
    await ask('ví dụ?');
    await screen.findByText('Gia sư: Trả lời 2');

    expect(said()).toEqual([
      'Bạn: since là gì?',
      'Gia sư: Trả lời 1',
      'Bạn: ví dụ?',
      'Gia sư: Trả lời 2',
    ]);
    expect(server.sent[1]?.map(({ role }) => role)).toEqual([
      'user',
      'tutor',
      'user',
    ]);
  });

  it('keeps the question and says so when there is no answer', async () => {
    backend.use(
      http.post('/api/chat', () => HttpResponse.json({}, { status: 502 })),
    );
    openChat();

    await ask('hello');

    expect(
      await screen.findByText('Gia sư chưa trả lời được. Hãy thử lại.'),
    ).toBeVisible();
    expect(
      screen.getByRole('textbox', { name: 'Câu hỏi của bạn' }),
    ).toHaveValue('hello');
  });
});
