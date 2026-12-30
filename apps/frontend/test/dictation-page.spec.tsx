import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PASSWORD, renderApp } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { browserSpeaks, type Spoken } from './browser-speech';
import { browserHasMicrophone } from './fake-microphone';
import { browserCanRecord } from './fake-recorder';

const SENTENCES = 8;

function openDictation(): void {
  browserIsSignedInAs('ada@example.test', PASSWORD);
  renderApp('/listening');
}

const press = async (name: string) => {
  await userEvent.click(await screen.findByRole('button', { name }));
};
const field = () => screen.getByRole('textbox', { name: 'Bạn nghe được gì?' });

/** Listens to the sentence on screen, writes it down (or not) and checks. */
async function answer(said: readonly Spoken[], isRight: boolean) {
  await press('Nghe');
  const text = said.at(-1)?.text ?? '';
  await userEvent.type(field(), isRight ? text : 'xyz');
  await press('Kiểm tra');
  return text;
}

describe('Nghe và chép lại', () => {
  it('says a sentence without showing it, then marks what was missed', async () => {
    const said = browserSpeaks();
    openDictation();

    await press('Nghe');
    const [{ text }] = said;
    expect(document.body).not.toHaveTextContent(text);
    const words = text.split(' ');
    await userEvent.type(field(), words.slice(1).join(' '));
    await press('Kiểm tra');

    const checked = screen.getByTestId('dictation-answer');
    expect(checked).toHaveTextContent(text);
    expect(checked.querySelectorAll('mark')).toHaveLength(1);
    expect(checked.querySelector('mark')).toHaveTextContent(words[0]);
    expect(screen.getByText('Bạn nghe sót 1 từ.')).toBeVisible();
  });

  it('reads slower, with another voice for the next sentence', async () => {
    const said = browserSpeaks([
      ['Samantha', 'en-US'],
      ['Daniel', 'en-GB'],
    ]);
    openDictation();

    await press('Nghe chậm');
    expect(said[0]).toMatchObject({ rate: 0.7, voice: 'Samantha' });
    await answer(said, true);
    expect(screen.getByText('Bạn nghe đúng hết!')).toBeVisible();
    await press('Câu tiếp');
    await press('Nghe');

    expect(said.at(-1)).toMatchObject({ rate: 1, voice: 'Daniel' });
  });

  it('asks a missed sentence again at the end, and gives the score', async () => {
    const said = browserSpeaks();
    openDictation();

    const missed = await answer(said, false);
    for (let index = 1; index < SENTENCES; index += 1) {
      await press('Câu tiếp');
      expect(
        screen.getByText(`Câu ${String(index + 1)}/${String(SENTENCES)}`),
      ).toBeVisible();
      await answer(said, true);
    }
    await press('Câu tiếp');

    expect(screen.getByText('Nghe lại câu bạn sót')).toBeVisible();
    expect(await answer(said, true)).toBe(missed);
    await press('Xem kết quả');
    expect(
      screen.getByText('Bạn nghe đúng 7/8 câu ngay lần đầu.'),
    ).toBeVisible();

    await press('Nghe 8 câu khác');
    expect(screen.getByText('Câu 1/8')).toBeVisible();
  });

  it('offers to read the sentence aloud once it is checked', async () => {
    const said = browserSpeaks();
    browserCanRecord();
    browserHasMicrophone();
    openDictation();

    await press('Nghe');
    expect(screen.queryByRole('button', { name: 'Ghi giọng tôi' })).toBeNull();
    const text = await answer(said, true);
    expect(screen.getByRole('button', { name: 'Ghi giọng tôi' })).toBeVisible();
    await press('Nghe mẫu');

    expect(said.at(-1)?.text).toBe(text);
  });

  it('says so when the browser cannot read aloud', async () => {
    openDictation();

    expect(
      await screen.findByText(
        'Trình duyệt này không đọc được tiếng Anh. Hãy mở trang bằng Chrome hoặc Safari.',
      ),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Nghe' })).toBeNull();
  });
});
