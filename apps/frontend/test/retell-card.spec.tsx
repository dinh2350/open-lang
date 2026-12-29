import { RoomContext } from '@livekit/components-react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RetellCard } from '@/conversation/retell-card';
import { createUnconnectedRoom } from './unconnected-room';

/** The card in a room with the tutor, whose voice can be switched. */
function renderCard({ isReady = true } = {}) {
  const liveKit = createUnconnectedRoom();
  liveKit.joins();
  liveKit.agentJoins();
  const voice = { setEnabled: vi.fn() };
  const { unmount } = render(
    <RoomContext value={liveKit.room}>
      <RetellCard voice={voice} isReady={isReady} />
    </RoomContext>,
  );
  return { liveKit, voice, unmount };
}

const button = (name: string) => screen.getByRole('button', { name });
const press = async (name: string) => {
  await act(async () => {
    fireEvent.click(button(name));
    await vi.advanceTimersByTimeAsync(0);
  });
};
const pass = async (seconds: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(seconds * 1000);
  });
};

/** Something is said, and it reaches the page. */
const happens = async (action: () => void) => {
  await act(async () => {
    action();
    await vi.advanceTimersByTimeAsync(0);
  });
};

describe('Nói lại 3 lần', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts down two minutes, then a minute and a half, then one', async () => {
    renderCard();

    for (const time of ['2:00', '1:30', '1:00']) {
      expect(screen.getByRole('timer')).toHaveTextContent(time);
      await press('Bắt đầu kể');
      await press('Kể xong');
    }

    expect(screen.queryByRole('button', { name: 'Bắt đầu kể' })).toBeNull();
    expect(
      screen.getByText('Xong ba lượt. Nghe gia sư nhận xét nhé.'),
    ).toBeVisible();
  });

  it('can be told in four, three and two minutes, chosen before the first round', async () => {
    renderCard();

    await press('4 – 3 – 2 phút');
    expect(screen.getByRole('timer')).toHaveTextContent('4:00');
    await press('Bắt đầu kể');
    await pass(65);

    expect(screen.getByRole('timer')).toHaveTextContent('2:55');
    expect(screen.queryByRole('button', { name: '4 – 3 – 2 phút' })).toBeNull();
  });

  it('ends the round by itself when the time is up, once', async () => {
    const { liveKit } = renderCard();

    await press('Bắt đầu kể');
    await pass(121);

    expect(button('Bắt đầu kể')).toBeVisible();
    expect(screen.getByRole('timer')).toHaveTextContent('1:30');
    expect(liveKit.sentTexts()).toEqual([
      { topic: 'lk.chat', text: 'Mình kể xong lượt 1 rồi.' },
    ]);
  });

  it('keeps the tutor silent only while the Member tells it', async () => {
    const { voice } = renderCard();
    expect(voice.setEnabled).not.toHaveBeenCalled();

    await press('Bắt đầu kể');
    expect(voice.setEnabled.mock.calls).toEqual([[false]]);
    await press('Kể xong');

    expect(voice.setEnabled.mock.calls).toEqual([[false], [true]]);
  });

  it('gives the tutor its voice back when the card goes away', async () => {
    const { voice, unmount } = renderCard();

    await press('Bắt đầu kể');
    unmount();

    expect(voice.setEnabled).toHaveBeenLastCalledWith(true);
  });

  it('counts the words of the round, the ones written down after it too', async () => {
    const { liveKit } = renderCard();
    await happens(() => {
      liveKit.memberSays('before', 'I want to talk about lunch.');
    });

    await press('Bắt đầu kể');
    await happens(() => {
      liveKit.memberSays('one', 'Yesterday I had lunch with my team.');
    });
    await happens(() => {
      liveKit.agentSays('mm', 'Mm-hm.');
    });
    await pass(60);
    await press('Kể xong');
    await happens(() => {
      liveKit.memberSays('two', 'It was great.');
    });
    await happens(() => {
      liveKit.agentSays('reply', 'Good! Say "had lunch".');
    });
    await happens(() => {
      liveKit.memberSays('three', 'Thank you very much.');
    });

    expect(screen.getByText('Lượt 1: 10 từ · 10 từ/phút')).toBeVisible();
  });

  it('shows a dash when nothing was heard', async () => {
    renderCard();

    await press('Bắt đầu kể');
    await pass(10);
    await press('Kể xong');

    expect(screen.getByText('Lượt 1: —')).toBeVisible();
  });

  it('says what to do when the tutor could not be told', async () => {
    const { liveKit } = renderCard();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    liveKit.failSendingTexts();

    await press('Bắt đầu kể');
    await press('Kể xong');

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Chưa báo được cho gia sư. Bạn hãy nói: “Mình kể xong rồi.”',
    );
  });

  it('waits for the tutor before the first round', () => {
    renderCard({ isReady: false });

    expect(button('Bắt đầu kể')).toHaveAttribute('aria-disabled', 'true');
  });
});
