import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from './app';

describe('an address the app does not have', () => {
  it('says so and leads back to the lessons', async () => {
    renderApp('/no-such-page');

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Không có trang này',
      }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Về trang Học' })).toHaveAttribute(
      'href',
      '/',
    );
  });
});
