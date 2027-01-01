import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import {
  ADA,
  GRACE,
  openUsersPageAsAdmin,
  rowOf,
  signInAs,
} from './admin-page';
import { PASSWORD, renderApp } from './app';
import {
  backendHasUser,
  changeLockedOnBackend,
  isLockedOnBackend,
} from './auth-backend';
import { allRequestsAnswered, backend } from './backend';

describe('Admin Users page: locking Users', () => {
  it('shows whether each User is locked', async () => {
    backendHasUser(GRACE, PASSWORD, 'admin');
    const ada = backendHasUser(ADA, PASSWORD);
    changeLockedOnBackend(ada.id, true);
    renderApp('/sign-in');
    await signInAs(GRACE);

    await userEvent.click(screen.getByRole('link', { name: 'Người dùng' }));

    expect(
      within(await rowOf(GRACE)).getByRole('cell', { name: /^Đang hoạt động/ }),
    ).toBeVisible();
    expect(
      within(await rowOf(ADA)).getByRole('cell', { name: /^Đang khoá/ }),
    ).toBeVisible();
  });

  it('locks another User', async () => {
    await openUsersPageAsAdmin();
    const adaRow = await rowOf(ADA);

    await userEvent.click(
      within(adaRow).getByRole('button', { name: `Khoá ${ADA}` }),
    );

    await vi.waitFor(() => {
      expect(isLockedOnBackend(ADA)).toBe(true);
    });
    expect(
      await within(adaRow).findByRole('button', { name: `Mở khoá ${ADA}` }),
    ).toBeVisible();
    expect(
      within(adaRow).getByRole('cell', { name: /^Đang khoá/ }),
    ).toBeVisible();
  });

  it('unlocks a Locked User', async () => {
    await openUsersPageAsAdmin();
    const adaRow = await rowOf(ADA);
    await userEvent.click(
      within(adaRow).getByRole('button', { name: `Khoá ${ADA}` }),
    );

    await userEvent.click(
      await within(adaRow).findByRole('button', { name: `Mở khoá ${ADA}` }),
    );

    await vi.waitFor(() => {
      expect(isLockedOnBackend(ADA)).toBe(false);
    });
    expect(
      await within(adaRow).findByRole('button', { name: `Khoá ${ADA}` }),
    ).toBeVisible();
  });

  it("doesn't let an Admin lock themselves", async () => {
    await openUsersPageAsAdmin();

    const lockSelf = within(await rowOf(GRACE)).getByRole('button', {
      name: `Khoá ${GRACE}`,
    });

    // Astryx keeps a disabled Button focusable, so it is aria-disabled.
    expect(lockSelf).toHaveAttribute('aria-disabled', 'true');
    expect(lockSelf).toHaveAccessibleDescription(
      'Bạn không tự khoá mình được.',
    );
    let lockRequests = 0;
    const countLockRequests = ({ request }: { request: Request }): void => {
      if (new URL(request.url).pathname.endsWith('/locked')) {
        lockRequests += 1;
      }
    };
    backend.events.on('request:start', countLockRequests);
    await userEvent.click(lockSelf);
    await allRequestsAnswered();
    backend.events.removeListener('request:start', countLockRequests);
    expect(lockRequests).toBe(0);
    expect(isLockedOnBackend(GRACE)).toBe(false);
  });

  it('shows a 409 inline, next to that User, and keeps them unlocked', async () => {
    backend.use(
      http.put('/api/admin/users/:id/locked', () =>
        HttpResponse.json(
          {
            statusCode: 409,
            message: 'Phải còn ít nhất một Admin đang hoạt động.',
          },
          { status: 409 },
        ),
      ),
    );
    await openUsersPageAsAdmin();
    const adaRow = await rowOf(ADA);
    const lockAda = within(adaRow).getByRole('button', { name: `Khoá ${ADA}` });

    await userEvent.click(lockAda);

    expect(await within(adaRow).findByRole('alert')).toHaveTextContent(
      'Phải còn ít nhất một Admin đang hoạt động.',
    );
    expect(lockAda).toHaveAccessibleDescription(
      'Phải còn ít nhất một Admin đang hoạt động.',
    );
    expect(
      within(adaRow).getByRole('cell', { name: /^Đang hoạt động/ }),
    ).toBeVisible();
    expect(within(await rowOf(GRACE)).queryByRole('alert')).toBeNull();
  });
});
