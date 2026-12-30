import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { PASSWORD, renderApp, submitCredentials } from './app';
import {
  authRequestsReceived,
  authTokensIssued,
  backendHasUser,
  registeredEmails,
} from './auth-backend';
import { backend, roomTokenRequestAuthorizations } from './backend';
import { findStatusMessage } from './status-message';
import { startButton } from './start-button';

describe('Registering', () => {
  it('registers a new person, who is signed in and lands on the Conversation page', async () => {
    renderApp('/');
    await userEvent.click(await screen.findByRole('link', { name: 'Đăng ký' }));

    await submitCredentials('ada@example.test', PASSWORD, 'Đăng ký');

    expect(
      await screen.findByRole('heading', { name: 'Gia sư tiếng Anh của bạn' }),
    ).toBeVisible();
    expect(registeredEmails()).toEqual(['ada@example.test']);

    await userEvent.click(await startButton());
    await findStatusMessage();
    expect(roomTokenRequestAuthorizations().at(-1)).toBe(
      `Bearer ${authTokensIssued()[0]}`,
    );
  });

  it('asks for a password of at least 12 characters before sending anything', async () => {
    renderApp('/register');

    await submitCredentials('ada@example.test', 'abcdefghijk', 'Đăng ký');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Mật khẩu cần ít nhất 12 ký tự.',
    );
    expect(authRequestsReceived()).toEqual([]);
  });

  it('asks for a valid email before sending anything', async () => {
    renderApp('/register');

    await submitCredentials('ada.example.test', PASSWORD, 'Đăng ký');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Hãy nhập đúng địa chỉ email.',
    );
    expect(authRequestsReceived()).toEqual([]);
  });

  it('says when the email already has an account', async () => {
    backendHasUser('ada@example.test', PASSWORD);
    renderApp('/register');

    await submitCredentials('ada@example.test', PASSWORD, 'Đăng ký');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Email này đã có tài khoản.',
    );
    expect(screen.getByRole('heading', { name: 'Đăng ký' })).toBeVisible();
  });

  it('disables the Register button while the request is pending, so a second click sends nothing', async () => {
    let registerRequests = 0;
    let answer = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    backend.use(
      http.post('/api/auth/register', async () => {
        registerRequests += 1;
        await held;
        return HttpResponse.json(
          {
            statusCode: 409,
            message: 'Email này đã có tài khoản.',
          },
          { status: 409 },
        );
      }),
    );
    renderApp('/register');
    await submitCredentials('ada@example.test', PASSWORD, 'Đăng ký');
    const button = screen.getByRole('button', { name: 'Đăng ký' });

    await waitFor(() => {
      expect(button).toHaveAttribute('aria-disabled', 'true');
    });
    await userEvent.click(button);
    expect(registerRequests).toBe(1);

    answer();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Email này đã có tài khoản.',
    );
    expect(registerRequests).toBe(1);
    expect(button).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('links back to sign-in', async () => {
    renderApp('/register');

    await userEvent.click(screen.getByRole('link', { name: 'Đăng nhập' }));

    expect(
      await screen.findByRole('heading', { name: 'Đăng nhập' }),
    ).toBeVisible();
  });

  it('has no invite code field unless a code is required', () => {
    renderApp('/register');

    expect(screen.queryByLabelText('Mã mời')).not.toBeInTheDocument();
  });

  describe('when an invite code is required', () => {
    function openRegister(): void {
      renderApp('/register', undefined, { isInviteRequired: true });
    }

    it('asks for the code before sending anything', async () => {
      openRegister();

      await submitCredentials('ada@example.test', PASSWORD, 'Đăng ký');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Hãy nhập mã mời.',
      );
      expect(authRequestsReceived()).toEqual([]);
    });

    it('sends the code with the email and password', async () => {
      const bodies: unknown[] = [];
      backend.use(
        http.post('/api/auth/register', async ({ request }) => {
          bodies.push(await request.json());
          return HttpResponse.json(
            { statusCode: 403, message: 'Mã mời không đúng.' },
            { status: 403 },
          );
        }),
      );
      openRegister();

      await userEvent.type(screen.getByLabelText('Mã mời'), ' ma-moi-cua-ban ');
      await submitCredentials('ada@example.test', PASSWORD, 'Đăng ký');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Mã mời không đúng.',
      );
      expect(bodies).toEqual([
        {
          email: 'ada@example.test',
          password: PASSWORD,
          inviteCode: 'ma-moi-cua-ban',
        },
      ]);
    });

    it('does not ask for the code on the sign-in page', async () => {
      renderApp('/sign-in', undefined, { isInviteRequired: true });

      expect(
        await screen.findByRole('heading', { name: 'Đăng nhập' }),
      ).toBeVisible();
      expect(screen.queryByLabelText('Mã mời')).not.toBeInTheDocument();
    });
  });
});
