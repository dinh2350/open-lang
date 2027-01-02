import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { PASSWORD, renderApp, submitCredentials } from './app';
import {
  backendHasUser,
  backendOffers,
  identitiesLinked,
  providerVouchesFor,
  registeredEmails,
} from './auth-backend';

const START = 'Gia sư tiếng Anh của bạn';
const FINISH = 'Hoàn tất đăng nhập';
const google = { name: 'Tiếp tục với Google' };
const facebook = { name: 'Tiếp tục với Facebook' };

describe('The buttons of Google and Facebook', () => {
  it.each(['/sign-in', '/register'])(
    'lead from %s to the provider, through the backend',
    async (page) => {
      backendOffers('google', 'facebook');
      renderApp(page);

      expect(await screen.findByRole('link', google)).toHaveAttribute(
        'href',
        '/api/auth/social/google',
      );
      expect(screen.getByRole('link', facebook)).toHaveAttribute(
        'href',
        '/api/auth/social/facebook',
      );
    },
  );

  it('show only for a provider the backend has keys for', async () => {
    backendOffers('google');
    renderApp('/sign-in');

    expect(await screen.findByRole('link', google)).toBeVisible();
    expect(screen.queryByRole('link', facebook)).not.toBeInTheDocument();
  });

  it.each([
    ['cancelled', 'Bạn đã huỷ đăng nhập.'],
    ['failed', 'Không đăng nhập được. Hãy thử lại.'],
    ['locked', 'Tài khoản của bạn đang bị khoá. Hãy nhờ Admin mở khoá.'],
  ])('say why when the person comes back %s', async (error, message) => {
    renderApp(`/sign-in?error=${error}`);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('say nothing about an error the app does not know', async () => {
    renderApp('/sign-in?error=whatever');

    await screen.findByRole('heading', { name: 'Đăng nhập' });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('Finishing a first sign-in with a provider', () => {
  beforeEach(() => {
    backendOffers('google', 'facebook');
  });

  const press = (name: string) =>
    userEvent.click(screen.getByRole('button', { name }));

  it('makes an account with the email the provider gave', async () => {
    providerVouchesFor({ provider: 'google', email: 'ada@example.test' });
    renderApp('/finish-sign-in');

    expect(await screen.findByText('ada@example.test')).toBeVisible();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Mã mời')).not.toBeInTheDocument();
    await press('Tạo tài khoản');

    expect(await screen.findByRole('heading', { name: START })).toBeVisible();
    expect(registeredEmails()).toEqual(['ada@example.test']);
  });

  it('asks for the invite code when one is needed', async () => {
    providerVouchesFor({ provider: 'google', email: 'ada@example.test' });
    renderApp('/finish-sign-in', undefined, { isInviteRequired: true });

    await screen.findByLabelText('Mã mời');
    await press('Tạo tài khoản');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Hãy nhập mã mời.',
    );
    expect(registeredEmails()).toEqual([]);
  });

  it('asks for the email when the provider gave none', async () => {
    providerVouchesFor({ provider: 'facebook', email: null });
    renderApp('/finish-sign-in');

    await userEvent.type(
      await screen.findByLabelText('Email'),
      'ada@example.test',
    );
    await press('Tạo tài khoản');

    expect(await screen.findByRole('heading', { name: START })).toBeVisible();
    expect(registeredEmails()).toEqual(['ada@example.test']);
  });

  it('asks for a typed email before sending anything', async () => {
    providerVouchesFor({ provider: 'facebook', email: null });
    renderApp('/finish-sign-in');

    await screen.findByLabelText('Email');
    await press('Tạo tài khoản');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Hãy nhập đúng địa chỉ email.',
    );
  });

  it('asks for the password of the account that has the email, and links it', async () => {
    backendHasUser('ada@example.test', PASSWORD);
    providerVouchesFor({ provider: 'google', email: 'ada@example.test' });
    renderApp('/finish-sign-in');

    expect(await screen.findByText(/Email này đã có tài khoản/)).toBeVisible();
    expect(screen.getByLabelText('Email')).toHaveValue('ada@example.test');
    await submitCredentials('', 'not the right password', 'Liên kết');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sai email hoặc mật khẩu.',
    );

    await userEvent.clear(screen.getByLabelText('Mật khẩu'));
    await submitCredentials('', PASSWORD, 'Liên kết');

    expect(await screen.findByRole('heading', { name: START })).toBeVisible();
    expect(identitiesLinked()).toEqual(['ada@example.test']);
  });

  it('lets a person link an account they have under another email', async () => {
    backendHasUser('ada.work@example.test', PASSWORD);
    providerVouchesFor({ provider: 'google', email: 'ada@example.test' });
    renderApp('/finish-sign-in');

    await screen.findByText('ada@example.test');
    await press('Tôi đã có tài khoản');
    await userEvent.clear(screen.getByLabelText('Email'));
    await submitCredentials('ada.work@example.test', PASSWORD, 'Liên kết');

    expect(await screen.findByRole('heading', { name: START })).toBeVisible();
    expect(identitiesLinked()).toEqual(['ada.work@example.test']);
  });

  it('sends a person who came in with the other provider there', async () => {
    providerVouchesFor({
      provider: 'facebook',
      email: 'ada@example.test',
      waysIn: ['google'],
    });
    renderApp('/finish-sign-in');

    const main = within(await screen.findByRole('main'));
    expect(
      await main.findByText(/Email này đã có tài khoản, đăng nhập bằng Google/),
    ).toBeVisible();
    expect(main.getByRole('link', google)).toBeVisible();
    expect(main.queryByRole('link', facebook)).not.toBeInTheDocument();
    expect(main.queryByRole('button')).not.toBeInTheDocument();
  });

  it('sends a person with nothing to finish back to sign-in', async () => {
    renderApp('/finish-sign-in');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Đã quá 10 phút. Hãy đăng nhập lại từ đầu.',
    );
    await userEvent.click(screen.getByRole('link', { name: 'Đăng nhập' }));
    expect(
      await screen.findByRole('heading', { name: 'Đăng nhập' }),
    ).toBeVisible();
  });

  it('has the same heading whatever there is to finish', async () => {
    providerVouchesFor({ provider: 'google', email: 'ada@example.test' });
    renderApp('/finish-sign-in');

    expect(await screen.findByRole('heading', { name: FINISH })).toBeVisible();
  });
});

describe('The privacy page', () => {
  it('opens from the sign-in page, and says how to have data deleted', async () => {
    renderApp('/sign-in');

    await userEvent.click(
      await screen.findByRole('link', { name: 'Quyền riêng tư' }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Quyền riêng tư' }),
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Xoá dữ liệu' })).toBeVisible();
    expect(screen.getByText(/nhắn cho người quản lý Open Lang/)).toBeVisible();
  });

  it('gives the address to write to, when there is one', async () => {
    renderApp('/privacy', undefined, { contactEmail: 'help@example.test' });

    expect(
      await screen.findByRole('link', { name: 'help@example.test' }),
    ).toHaveAttribute('href', 'mailto:help@example.test');
  });
});
