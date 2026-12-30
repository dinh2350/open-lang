import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ScorerOptions } from 'pronunciada';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SayItBack } from '@/lessons/say-it-back';
import { forgetScorer } from '@/speech/words-to-hear-again';
import { browserSpeaks } from './browser-speech';
import { browserHasMicrophone } from './fake-microphone';
import { browserCanRecord } from './fake-recorder';

const { createScorer, score } = vi.hoisted(() => ({
  createScorer: vi.fn<(options: ScorerOptions) => Promise<unknown>>(),
  score: vi.fn<(samples: Float32Array, target: object) => unknown>(),
}));
vi.mock('pronunciada', () => ({
  createScorer,
  to16k: () => Promise.resolve(new Float32Array(16)),
}));

const ENGLISH = 'Nice to meet you!';
const HINT = 'Gợi ý từ nên nghe lại';
const NO_WORDS =
  'Máy không có từ nào để gợi ý. Máy hay bỏ sót lỗi, nên bạn vẫn nghe lại và so với giọng mẫu nhé.';

const button = (name: string) => screen.findByRole('button', { name });
const press = async (name: string) => {
  await userEvent.click(await button(name));
};

/** Records one reading of the sentence. */
async function read(): Promise<void> {
  await press('Ghi giọng tôi');
  await press('Dừng ghi');
}

/** The scorer hears the words of the sentence this well. */
function hears(...probs: number[]): void {
  score.mockReturnValue({
    words: ENGLISH.replace('!', '')
      .split(' ')
      .map((text, index) => ({
        text,
        prob: probs[index],
        omitted: probs[index] === 0,
      })),
  });
}

function open() {
  const said = browserSpeaks();
  const recording = browserCanRecord();
  const microphone = browserHasMicrophone();
  const view = render(<SayItBack english={ENGLISH} turn={0} />);
  return { said, recording, microphone, view };
}

beforeEach(() => {
  forgetScorer();
  createScorer.mockReset().mockResolvedValue({ score });
  score.mockReset();
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      decodeAudioData = () => Promise.resolve({});
    },
  );
});

describe('Đọc to câu này', () => {
  it('records the Member and plays it beside the model voice', async () => {
    const { said, recording, microphone } = open();
    expect(screen.queryByRole('button', { name: 'Nghe lại tôi' })).toBeNull();

    await press('Ghi giọng tôi');
    expect(await button('Dừng ghi')).toBeVisible();
    expect(recording.running()).toBe(1);
    await press('Dừng ghi');
    expect(microphone.open()).toBe(0);

    await press('Nghe lại tôi');
    expect(recording.played).toEqual(recording.urls());
    await press('Nghe mẫu');
    expect(said).toMatchObject([{ text: ENGLISH }]);
  });

  it('keeps only the last recording, and none after leaving', async () => {
    const { recording, view } = open();
    await read();
    const [first] = recording.urls();

    await press('Ghi lại');
    await press('Dừng ghi');
    await button('Nghe lại tôi');
    expect(recording.urls()).toHaveLength(1);
    expect(recording.urls()).not.toContain(first);

    view.unmount();
    expect(recording.urls()).toEqual([]);
  });

  it('turns the microphone off when the page is left while recording', async () => {
    const { recording, microphone, view } = open();
    await press('Ghi giọng tôi');
    await button('Dừng ghi');

    view.unmount();

    expect(recording.running()).toBe(0);
    expect(microphone.open()).toBe(0);
    expect(recording.urls()).toEqual([]);
  });

  it('stops by itself after 20 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { recording } = open();
      await press('Ghi giọng tôi');
      await button('Dừng ghi');

      act(() => {
        vi.advanceTimersByTime(20_000);
      });

      expect(recording.running()).toBe(0);
      expect(await button('Nghe lại tôi')).toBeVisible();
    } finally {
      vi.useRealTimers();
    }
  });

  it('offers nothing to play when it was stopped before any sound', async () => {
    browserSpeaks();
    const recording = browserCanRecord('');
    browserHasMicrophone();
    render(<SayItBack english={ENGLISH} turn={0} />);

    await read();

    expect(
      await screen.findByText(
        'Chưa ghi được gì. Bấm ghi, đọc cả câu rồi mới dừng nhé.',
      ),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Nghe lại tôi' })).toBeNull();
    expect(recording.urls()).toEqual([]);
  });

  it('says how to go on when the microphone is refused', async () => {
    browserSpeaks();
    browserCanRecord();
    browserHasMicrophone({ isRefused: true });
    render(<SayItBack english={ENGLISH} turn={0} />);

    await press('Ghi giọng tôi');

    expect(
      await screen.findByText(
        'Chưa dùng được micro. Hãy cho phép trang này dùng micro rồi thử lại.',
      ),
    ).toBeVisible();
    expect(await button('Ghi giọng tôi')).toBeEnabled();
  });

  it('is not offered by a browser that cannot record', () => {
    const { container } = render(<SayItBack english={ENGLISH} turn={0} />);

    expect(container).toBeEmptyDOMElement();
  });
});

describe('Gợi ý từ nên nghe lại', () => {
  it('downloads nothing until it is switched on, and stays on', async () => {
    const { view } = open();
    await read();
    await button('Nghe lại tôi');
    expect(createScorer).not.toHaveBeenCalled();

    hears(0.9, 0.9, 0.9, 0.9);
    await userEvent.click(screen.getByRole('switch', { name: HINT }));
    await screen.findByText(NO_WORDS);
    view.unmount();
    render(<SayItBack english={ENGLISH} turn={1} />);

    expect(screen.getByRole('switch', { name: HINT })).toBeChecked();
    expect(createScorer).toHaveBeenCalledTimes(1);
  });

  it('offers the words to hear again, and says each when pressed', async () => {
    const { said } = open();
    hears(0.9, 0.6, 0.3, 0.9);
    await userEvent.click(screen.getByRole('switch', { name: HINT }));
    await read();

    expect(await screen.findByText('Nghe lại từ này nhé:')).toBeVisible();
    await press('meet');
    expect(said.at(-1)).toMatchObject({ text: 'meet' });
    expect(screen.queryByRole('button', { name: 'to' })).toBeNull();
    expect(score.mock.calls[0][1]).toMatchObject({ text: ENGLISH });
  });

  it('never says the reading was right', async () => {
    open();
    hears(0.9, 0.9, 0.9, 0.9);
    await userEvent.click(screen.getByRole('switch', { name: HINT }));
    await read();

    expect(await screen.findByText(NO_WORDS)).toBeVisible();
    expect(document.body).not.toHaveTextContent(/đọc đúng|%|điểm/);
  });

  it('asks for another recording when most words were not heard', async () => {
    open();
    hears(0, 0, 0, 0.9);
    await userEvent.click(screen.getByRole('switch', { name: HINT }));
    await read();

    expect(
      await screen.findByText(
        'Máy không nghe rõ câu này. Thử ghi lại, nói gần micro hơn nhé.',
      ),
    ).toBeVisible();
  });

  it('asks for another recording when this one cannot be read', async () => {
    open();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal(
      'OfflineAudioContext',
      class {
        decodeAudioData = () => Promise.reject(new Error('EncodingError'));
      },
    );
    await userEvent.click(screen.getByRole('switch', { name: HINT }));
    await read();

    expect(await screen.findByText(/^Máy không nghe rõ câu này/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull();
  });

  it('shows how much is downloaded', async () => {
    open();
    let onProgress: ScorerOptions['onProgress'];
    createScorer.mockImplementation((options) => {
      onProgress = options.onProgress;
      return new Promise(() => undefined);
    });
    await userEvent.click(screen.getByRole('switch', { name: HINT }));
    await read();
    await screen.findByText('Đang chuẩn bị gợi ý…');

    act(() => {
      onProgress?.({ url: 'model', loaded: 22_512_942, total: 30_807_363 });
    });

    expect(screen.getByText('Đang tải phần gợi ý: 50%')).toBeVisible();
  });

  it('leaves recording working when it cannot load, and can be tried again', async () => {
    const { recording } = open();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    createScorer.mockRejectedValueOnce(new Error('offline'));
    hears(0.9, 0.9, 0.3, 0.9);
    await userEvent.click(screen.getByRole('switch', { name: HINT }));
    await read();

    expect(
      await screen.findByText(
        'Chưa gợi ý được cho câu này. Bạn vẫn nghe lại và so với giọng mẫu được.',
      ),
    ).toBeVisible();
    await press('Nghe lại tôi');
    expect(recording.played).toHaveLength(1);
    await press('Thử lại');

    expect(await button('meet')).toBeVisible();
  });
});
