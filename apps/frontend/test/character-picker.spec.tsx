import { CHARACTERS } from '@open-lang/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { reloadApp, signInAs } from './app';
import { charactersSaved } from './auth-backend';
import { backend, roomTokenCharacters } from './backend';
import { startButton } from './start-button';

const face = (name: string) => screen.getByRole('radio', { name });

describe('Choosing who teaches', () => {
  it('shows every character on the Start screen, with Maya chosen', async () => {
    await signInAs('ada@example.test');

    expect(
      screen.getByRole('group', { name: 'Chọn người dạy bạn' }),
    ).toBeVisible();
    expect(screen.getAllByRole('radio')).toHaveLength(CHARACTERS.length);
    expect(face('Maya')).toBeChecked();
  });

  it('keeps the choice with the account', async () => {
    await signInAs('ada@example.test');

    await userEvent.click(face('Kenji'));

    expect(face('Kenji')).toBeChecked();
    await vi.waitFor(() => {
      expect(charactersSaved()).toEqual(['kenji']);
    });
    reloadApp('/');
    expect(await screen.findByRole('radio', { name: 'Kenji' })).toBeChecked();
  });

  it('starts with the character just chosen, saved or not', async () => {
    await signInAs('ada@example.test');
    const endSave: ((response: Response) => void)[] = [];
    const save = new Promise<Response>((resolve) => {
      endSave.push(resolve);
    });
    backend.use(http.patch('/api/auth/me', () => save));

    await userEvent.click(face('Zuri'));
    await userEvent.click(await startButton());

    await vi.waitFor(() => {
      expect(roomTokenCharacters()).toEqual(['zuri']);
    });
    endSave[0]?.(HttpResponse.error());
  });

  it('saves quick choices in order, so the last one stays', async () => {
    await signInAs('ada@example.test');

    await userEvent.click(face('Freya'));
    await userEvent.click(face('Omar'));

    await vi.waitFor(() => {
      expect(charactersSaved()).toEqual(['freya', 'omar']);
    });
    expect(face('Omar')).toBeChecked();
  });

  it('says so when the choice could not be saved, and still uses it', async () => {
    await signInAs('ada@example.test');
    backend.use(http.patch('/api/auth/me', () => HttpResponse.error()));

    await userEvent.click(face('Sofia'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa lưu được lựa chọn này',
    );
    expect(face('Sofia')).toBeChecked();
    backend.resetHandlers();
    await userEvent.click(face('Arjun'));
    await vi.waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });
});
