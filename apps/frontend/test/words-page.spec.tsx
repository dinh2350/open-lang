import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { WORD_PACKS } from '@/words/word-packs';
import { PASSWORD, renderApp } from './app';
import { browserIsSignedInAs } from './auth-backend';

describe('Kho từ', () => {
  it('has 200 different words in packs of 20', () => {
    expect(WORD_PACKS).toHaveLength(10);
    for (const pack of WORD_PACKS) {
      expect(pack.words).toHaveLength(20);
      expect(new Set(pack.words.map(([, meaning]) => meaning)).size).toBe(20);
    }
    const english = WORD_PACKS.flatMap((pack) =>
      pack.words.map(([word]) => word),
    );
    expect(new Set(english).size).toBe(200);
  });

  it('opens a pack, shows its words and quizzes them', async () => {
    browserIsSignedInAs('ada@example.test', PASSWORD);
    renderApp('/words');
    const pack = WORD_PACKS[0];
    const first = pack.words[0];

    await userEvent.click(
      await screen.findByRole('button', { name: pack.title }),
    );
    const list = screen.getByRole('list', { name: pack.title });
    expect(within(list).getAllByRole('listitem')).toHaveLength(20);
    expect(list).toHaveTextContent(first[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Đố gói này' }));

    const asked = screen.getByTestId('quiz-prompt').textContent;
    const meaning =
      pack.words.find(([word]) => word === asked)?.[1] ?? 'missing';
    await userEvent.click(screen.getByRole('button', { name: meaning }));
    expect(screen.getByText('Đúng rồi!')).toBeVisible();
  });
});
