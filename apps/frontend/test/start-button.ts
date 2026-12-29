import { screen, waitFor } from '@testing-library/react';
import { expect } from 'vitest';

/** The Bắt đầu button, once it is known which lesson it starts. */
export async function startButton(): Promise<HTMLElement> {
  await waitFor(() => {
    // A disabled button of Astryx keeps its focus, so it is only marked.
    expect(screen.getByRole('button', { name: 'Bắt đầu' })).not.toHaveAttribute(
      'aria-disabled',
    );
  });
  return screen.getByRole('button', { name: 'Bắt đầu' });
}
