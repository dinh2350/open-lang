import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { PASSWORD, renderApp, submitCredentials } from './app';
import {
  authRequestsReceived,
  authTokensIssued,
  backendHasUser,
} from './auth-backend';
import { backend, roomTokenRequestAuthorizations } from './backend';
import { createUnconnectedRoom } from './unconnected-room';
import { findStatusMessage } from './status-message';
import { startButton } from './start-button';

describe('Signing in', () => {
  it('sends a signed-out person who opens the Conversation page to sign-in', async () => {
    renderApp('/');

    expect(
      await screen.findByRole('heading', { name: 'Đăng nhập' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Bắt đầu' }),
    ).not.toBeInTheDocument();
  });

  it('signs in a User, who lands on the Conversation page', async () => {
    backendHasUser('ada@example.test', PASSWORD);
    renderApp('/');

    await submitCredentials('ada@example.test', PASSWORD, 'Đăng nhập');

    expect(
      await screen.findByRole('heading', { name: 'Gia sư tiếng Anh của bạn' }),
    ).toBeVisible();
  });

  it('sends the Auth Token with every Room Token request', async () => {
    backendHasUser('ada@example.test', PASSWORD);
    const liveKit = createUnconnectedRoom();
    renderApp('/sign-in', liveKit.room);
    await submitCredentials('ada@example.test', PASSWORD, 'Đăng nhập');

    await userEvent.click(await startButton());
    await findStatusMessage();

    expect(roomTokenRequestAuthorizations()).not.toHaveLength(0);
    expect(new Set(roomTokenRequestAuthorizations())).toEqual(
      new Set([`Bearer ${authTokensIssued()[0]}`]),
    );
  });

  it('shows one generic error for a wrong password and stays on sign-in', async () => {
    backendHasUser('ada@example.test', PASSWORD);
    renderApp('/sign-in');

    await submitCredentials(
      'ada@example.test',
      'not the right password',
      'Đăng nhập',
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sai email hoặc mật khẩu.',
    );
    expect(screen.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible();
  });

  it('disables the Sign in button while the request is pending, so a second click sends nothing', async () => {
    let signInRequests = 0;
    let answer = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    backend.use(
      http.post('/api/auth/sign-in', async () => {
        signInRequests += 1;
        await held;
        return HttpResponse.json(
          { statusCode: 401, message: 'Sai email hoặc mật khẩu.' },
          { status: 401 },
        );
      }),
    );
    renderApp('/sign-in');
    await submitCredentials('ada@example.test', PASSWORD, 'Đăng nhập');
    const button = screen.getByRole('button', { name: 'Đăng nhập' });

    await waitFor(() => {
      expect(button).toHaveAttribute('aria-disabled', 'true');
    });
    await userEvent.click(button);
    expect(signInRequests).toBe(1);

    answer();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sai email hoặc mật khẩu.',
    );
    expect(signInRequests).toBe(1);
    expect(button).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('asks for the password before sending anything', async () => {
    renderApp('/sign-in');

    await submitCredentials('ada@example.test', '', 'Đăng nhập');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Hãy nhập mật khẩu.',
    );
    expect(authRequestsReceived()).toEqual([]);
  });

  it("shows the backend's message after too many attempts", async () => {
    backend.use(
      http.post('/api/auth/sign-in', () =>
        HttpResponse.json(
          {
            statusCode: 429,
            message: 'Bạn thử quá nhiều lần. Hãy đợi một phút rồi thử lại.',
          },
          { status: 429 },
        ),
      ),
    );
    renderApp('/sign-in');

    await submitCredentials('ada@example.test', PASSWORD, 'Đăng nhập');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Bạn thử quá nhiều lần. Hãy đợi một phút rồi thử lại.',
    );
  });

  it.each([
    ["can't be reached", () => HttpResponse.error()],
    ['fails', () => new HttpResponse(null, { status: 500 })],
  ])('shows a general error when the backend %s', async (_case, answer) => {
    backend.use(http.post('/api/auth/sign-in', answer));
    renderApp('/sign-in');

    await submitCredentials('ada@example.test', PASSWORD, 'Đăng nhập');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Có lỗi xảy ra. Hãy thử lại.',
    );
  });
});
