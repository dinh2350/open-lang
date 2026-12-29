import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PASSWORD, reloadApp, renderApp, submitCredentials } from './app';
import { backendHasUser } from './auth-backend';
import { deviceUses } from './device-mode';

describe('The mode toggle', () => {
  it('the sign-in page has a Dark mode switch, off when the device prefers light', async () => {
    deviceUses('light');
    renderApp('/sign-in');
    expect(
      await screen.findByRole('switch', { name: 'Nền tối' }),
    ).not.toBeChecked();
  });

  it('turning Dark mode on sets the page to dark', async () => {
    renderApp('/sign-in');
    await userEvent.click(
      await screen.findByRole('switch', { name: 'Nền tối' }),
    );
    expect(screen.getByRole('switch', { name: 'Nền tối' })).toBeChecked();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('the choice survives a reload', async () => {
    renderApp('/sign-in');
    await userEvent.click(
      await screen.findByRole('switch', { name: 'Nền tối' }),
    );
    reloadApp('/sign-in');
    expect(
      await screen.findByRole('switch', { name: 'Nền tối' }),
    ).toBeChecked();
  });

  it('the first visit follows a dark device', async () => {
    deviceUses('dark');
    renderApp('/sign-in');
    expect(
      await screen.findByRole('switch', { name: 'Nền tối' }),
    ).toBeChecked();
  });

  it('the switch is reached and toggled with the keyboard', async () => {
    const user = userEvent.setup();
    renderApp('/sign-in');
    await screen.findByRole('switch', { name: 'Nền tối' });
    await user.tab();
    // The logo, at the start of the header, comes first.
    expect(screen.getByRole('link', { name: 'Open Lang' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('switch', { name: 'Nền tối' })).toHaveFocus();
    await user.keyboard(' ');
    expect(screen.getByRole('switch', { name: 'Nền tối' })).toBeChecked();
  });

  it('the choice stays when a User signs in', async () => {
    renderApp('/sign-in');
    await userEvent.click(
      await screen.findByRole('switch', { name: 'Nền tối' }),
    );
    backendHasUser('ada@example.test', PASSWORD);
    await submitCredentials('ada@example.test', PASSWORD, 'Đăng nhập');
    await screen.findByRole('heading', { name: 'Gia sư tiếng Anh của bạn' });
    expect(screen.getByRole('switch', { name: 'Nền tối' })).toBeChecked();
  });

  it('a validation error on the register page is still one alert beside the toggle', async () => {
    renderApp('/register');
    await submitCredentials('', '', 'Đăng ký');
    expect(await screen.findByRole('alert')).toBeVisible(); // findByRole throws when two match
  });
});
