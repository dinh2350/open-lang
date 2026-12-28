import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { PASSWORD, renderApp } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { backend } from './backend';

const ADA = 'ada@example.test';
const WORDS = ['deadline', 'blocker', 'release', 'invite'];

function backendHasWords(words: readonly string[]): void {
  backend.use(
    http.get('/api/learner/items', () =>
      HttpResponse.json({
        items: words.map((english) => ({
          english,
          meaning: `Nghĩa ${english}`,
          group: 'learning',
          dueAt: '2026-12-28T00:00:00.000Z',
        })),
      }),
    ),
  );
}

function openQuiz(): void {
  browserIsSignedInAs(ADA, PASSWORD);
  renderApp('/quiz');
}

/** A browser that can read text aloud; gives what it was asked to say. */
function browserSpeaks(): string[] {
  const said: string[] = [];
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      lang = '';
      constructor(readonly text: string) {}
    },
  );
  vi.stubGlobal('speechSynthesis', {
    cancel: () => undefined,
    speak: (utterance: { text: string }) => said.push(utterance.text),
  });
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  return said;
}

/** The word the question on screen is about. */
function askedWord(): string {
  return screen.getByTestId('quiz-prompt').textContent;
}

const press = (name: string) =>
  userEvent.click(screen.getByRole('button', { name }));

describe('Đố page', () => {
  it('says how many items are missing for a quiz', async () => {
    backendHasWords(WORDS.slice(0, 1));

    openQuiz();

    expect(
      await screen.findByText(
        'Cần 4 mục đã học để làm đố. Bạn còn thiếu 3 mục.',
      ),
    ).toBeVisible();
  });

  it('marks a right answer right, a wrong one wrong, and counts', async () => {
    backendHasWords(WORDS);
    openQuiz();
    await screen.findByTestId('quiz-prompt');

    await press(`Nghĩa ${askedWord()}`);
    expect(screen.getByText('Đúng rồi!')).toBeVisible();
    await press('Câu tiếp');

    const word = askedWord();
    const wrong = WORDS.find((other) => other !== word) ?? '';
    await press(`Nghĩa ${wrong}`);
    expect(screen.getByText(`Chưa đúng. Đáp án: Nghĩa ${word}`)).toBeVisible();

    for (let left = 0; left < 2; left += 1) {
      await press('Câu tiếp');
      await press(`Nghĩa ${askedWord()}`);
    }
    await press('Xem kết quả');
    expect(screen.getByText('Bạn đúng 3/4 câu.')).toBeVisible();
  });

  it('reads the English aloud in the listening quiz, without showing it', async () => {
    const said = browserSpeaks();
    backendHasWords(WORDS);
    openQuiz();
    await screen.findByTestId('quiz-prompt');

    await press('Đố nghe');
    await press('Nghe');

    expect(said).toHaveLength(1);
    expect(WORDS).toContain(said[0]);
    expect(screen.queryByText(said[0] ?? '')).toBeNull();
    await press(`Nghĩa ${said[0] ?? ''}`);
    expect(screen.getByText('Đúng rồi!')).toBeVisible();
  });

  it('offers no listening quiz in a browser that cannot speak', async () => {
    backendHasWords(WORDS);
    openQuiz();

    await screen.findByTestId('quiz-prompt');

    expect(screen.queryByRole('button', { name: 'Đố nghe' })).toBeNull();
  });

  it('Ghép cặp ends once every phrase has its meaning', async () => {
    backendHasWords(WORDS);
    openQuiz();
    await screen.findByTestId('quiz-prompt');
    await press('Ghép cặp');

    await press('deadline');
    await press('Nghĩa blocker');
    expect(screen.getByText('Chưa khớp, thử lại.')).toBeVisible();

    for (const word of WORDS) {
      await press(word);
      await press(`Nghĩa ${word}`);
    }

    expect(screen.getByText('Ghép đúng hết rồi!')).toBeVisible();
  });
});
