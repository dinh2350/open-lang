import { RoomContext } from '@livekit/components-react';
import { lineSaying } from './line-text';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { TranscriptPanel } from '@/conversation/transcript-panel';
import { backend } from './backend';
import { browserCanRecord } from './fake-recorder';
import { layOutScrollBox } from './scroll-box';
import { createUnconnectedRoom } from './unconnected-room';

/**
 * TranscriptPanel in a room the Member and the Agent joined, shown unless
 * `isShown` is false. `show` shows it, as a layout that hid it does.
 */
function renderTranscriptPanel(isShown = true) {
  const liveKit = createUnconnectedRoom();
  liveKit.joins();
  liveKit.agentJoins();
  const panel = (shown: boolean) => (
    <RoomContext value={liveKit.room}>
      <TranscriptPanel isShown={shown} />
    </RoomContext>
  );
  const { rerender } = render(panel(isShown));
  return {
    liveKit,
    show: () => {
      rerender(panel(true));
    },
  };
}

/** The box the lines scroll in, laid out with `contentHeight` of content. */
function layOutLines(contentHeight: number) {
  return layOutScrollBox(
    screen.getByRole('group', { name: 'Các lượt nói' }),
    contentHeight,
  );
}

/** The button that scrolls to the newest line, if it is on screen. */
function scrollDownButton() {
  return screen.queryByRole('button', { name: 'Xuống cuối' });
}

/** Each line on screen as [who, what they said], top to bottom. */
function lines(): (string | null | undefined)[][] {
  return screen
    .getAllByRole('listitem')
    .map((line) => [
      within(line).getByText(/^(Gia sư|Bạn)$/).textContent,
      line.querySelector('p')?.textContent,
    ]);
}

describe('TranscriptPanel', () => {
  it('shows both sides in order', async () => {
    const { liveKit } = renderTranscriptPanel();

    act(() => {
      liveKit.agentSays('segment-1', 'Hi! How was your weekend?');
    });
    act(() => {
      liveKit.memberSays('segment-2', 'It was great.');
    });
    act(() => {
      liveKit.agentSays('segment-3', 'What did you do?');
    });

    await waitFor(() => {
      expect(lines()).toEqual([
        ['Gia sư', 'Hi! How was your weekend?'],
        ['Bạn', 'It was great.'],
        ['Gia sư', 'What did you do?'],
      ]);
    });
  });

  it('does not mark a line as English: the tutor explains in Vietnamese', async () => {
    const { liveKit } = renderTranscriptPanel();

    act(() => {
      liveKit.agentSays(
        'segment-1',
        'Bạn nói "I fixed the bug." nhé, vì chuyện đã xảy ra rồi.',
      );
    });
    act(() => {
      liveKit.memberSays('segment-2', 'I fixed the bug.');
    });

    await screen.findByText('I fixed the bug.');
    const allLines = screen.getAllByRole('listitem');
    expect(allLines).toHaveLength(2);
    for (const line of allLines) {
      expect(line.querySelector('[lang]')).toBeNull();
      expect(line).not.toHaveAttribute('lang', 'en');
    }
  });

  it('marks the line being spoken as live', async () => {
    const { liveKit } = renderTranscriptPanel();
    act(() => {
      liveKit.agentIs('speaking');
      liveKit.agentSays('segment-1', 'Hi! How was');
    });
    const agentLine = await screen.findByText(lineSaying('Hi! How was'));
    expect(agentLine.closest('li')).toHaveTextContent('Đang nói');

    act(() => {
      liveKit.agentIs('listening');
      liveKit.memberSays('segment-2', 'It was', { final: false });
    });
    const memberLine = await screen.findByText('It was');
    expect(memberLine.closest('li')).toHaveTextContent('Đang nói');
    expect(agentLine.closest('li')).not.toHaveTextContent('Đang nói');

    act(() => {
      liveKit.memberSays('segment-2', 'It was great.');
    });
    await screen.findByText('It was great.');
    expect(screen.queryByText('Đang nói')).not.toBeInTheDocument();
    expect(lines()).toEqual([
      ['Gia sư', 'Hi! How was'],
      ['Bạn', 'It was great.'],
    ]);
  });

  it('says Chữ của cuộc nói sẽ hiện ở đây. when empty', () => {
    renderTranscriptPanel();

    expect(screen.getByText('Chữ của cuộc nói sẽ hiện ở đây.')).toBeVisible();
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('shows Xuống cuối only when there are lines and the Member is not at the bottom', async () => {
    const { liveKit } = renderTranscriptPanel();
    const box = layOutLines(1000);

    // Scrolled up, but with no lines there is nothing to go down to.
    box.scrollTo(100);
    expect(scrollDownButton()).not.toBeInTheDocument();

    act(() => {
      liveKit.agentSays('segment-1', 'Hi! How was your weekend?');
    });
    expect(
      await screen.findByText(lineSaying('Hi! How was your weekend?')),
    ).toBeVisible();
    expect(scrollDownButton()).toBeVisible();

    box.scrollTo(800);
    expect(scrollDownButton()).not.toBeInTheDocument();
  });

  it('keeps the view where the Member scrolled when a line arrives', async () => {
    const { liveKit } = renderTranscriptPanel();
    const box = layOutLines(1000);
    act(() => {
      liveKit.agentSays('segment-1', 'Hi! How was your weekend?');
    });
    await screen.findByText(lineSaying('Hi! How was your weekend?'));
    box.scrollTo(100);

    box.growTo(1300);
    act(() => {
      liveKit.memberSays('segment-2', 'It was great.');
    });
    await screen.findByText('It was great.');

    expect(box.scrollTop()).toBe(100);
    expect(scrollDownButton()).toBeVisible();
  });

  it('Xuống cuối brings back the newest line', async () => {
    const { liveKit } = renderTranscriptPanel();
    const box = layOutLines(1000);
    act(() => {
      liveKit.agentSays('segment-1', 'Hi! How was your weekend?');
    });
    await screen.findByText(lineSaying('Hi! How was your weekend?'));
    box.scrollTo(100);
    box.growTo(1300);
    act(() => {
      liveKit.memberSays('segment-2', 'It was great.');
    });
    await screen.findByText('It was great.');
    expect(box.scrollTop()).toBe(100);

    await userEvent.click(screen.getByRole('button', { name: 'Xuống cuối' }));

    expect(box.scrollTop()).toBe(1100);
    expect(scrollDownButton()).not.toBeInTheDocument();
  });

  it('follows the newest line while the Member stays at the bottom', async () => {
    const { liveKit } = renderTranscriptPanel();
    const box = layOutLines(1000);
    act(() => {
      liveKit.agentSays('segment-1', 'Hi! How was your weekend?');
    });
    await screen.findByText(lineSaying('Hi! How was your weekend?'));
    expect(box.scrollTop()).toBe(800);

    box.growTo(1300);
    act(() => {
      liveKit.memberSays('segment-2', 'It was great.');
    });
    await screen.findByText('It was great.');

    expect(box.scrollTop()).toBe(1100);
    expect(scrollDownButton()).not.toBeInTheDocument();
  });

  it('scrolls to the newest line when it is shown after lines arrived while it was hidden', async () => {
    const { liveKit, show } = renderTranscriptPanel(false);
    const box = layOutLines(1000);
    box.hide();
    box.growTo(1300);
    act(() => {
      liveKit.agentSays('segment-1', 'Hi! How was your weekend?');
    });
    await screen.findByText(lineSaying('Hi! How was your weekend?'));
    expect(box.scrollTop()).toBe(0);

    box.show();
    show();

    expect(box.scrollTop()).toBe(1100);
  });

  it('Ẩn chữ hides every line from view and from screen readers, and Hiện chữ brings them back', async () => {
    const { liveKit } = renderTranscriptPanel();
    act(() => {
      liveKit.agentSays('segment-1', 'Hi! How was your weekend?');
    });
    act(() => {
      liveKit.memberSays('segment-2', 'It was great.');
    });
    await screen.findByText('It was great.');

    await userEvent.click(screen.getByRole('button', { name: 'Ẩn chữ' }));

    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
    expect(screen.getByText('It was great.').closest('ol')).toHaveClass(
      'transcript-lines-hidden',
    );
    const show = screen.getByRole('button', { name: 'Hiện chữ' });
    expect(show).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(show);

    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('It was great.').closest('ol')).not.toHaveClass(
      'transcript-lines-hidden',
    );
    expect(screen.getByRole('button', { name: 'Ẩn chữ' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('hides a line that arrives while the text is hidden', async () => {
    const { liveKit } = renderTranscriptPanel();
    await userEvent.click(screen.getByRole('button', { name: 'Ẩn chữ' }));

    act(() => {
      liveKit.agentSays('segment-1', 'What did you do?');
    });

    const line = await screen.findByText(lineSaying('What did you do?'));
    expect(line.closest('ol')).toHaveClass('transcript-lines-hidden');
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('sends the word the Member taps in a line of the tutor, without its punctuation', async () => {
    const { liveKit } = renderTranscriptPanel();
    act(() => {
      liveKit.agentSays('segment-1', 'Can you meet the deadline, Lan?');
    });

    await userEvent.click(
      await screen.findByRole('button', { name: 'deadline' }),
    );

    expect(liveKit.sentTexts()).toEqual([
      { topic: 'lk.chat', text: 'Từ "deadline" nghĩa là gì?' },
    ]);
    expect(
      screen.getByText(lineSaying('Can you meet the deadline, Lan?')),
    ).toBeVisible();
  });

  it('gives every part of a line its own key, so React reports nothing', async () => {
    const errors = vi.spyOn(console, 'error');
    onTestFinished(() => {
      errors.mockRestore();
    });
    const { liveKit } = renderTranscriptPanel();

    act(() => {
      liveKit.agentSays('segment-1', 'Nearly there');
    });
    await screen.findByRole('button', { name: 'there' });

    expect(errors).not.toHaveBeenCalled();
  });

  it('keeps a contraction and a hyphenated word whole', async () => {
    const { liveKit } = renderTranscriptPanel();
    act(() => {
      liveKit.agentSays('segment-1', "Don't skip the follow-up.");
    });

    expect(await screen.findByRole('button', { name: "Don't" })).toBeVisible();
    expect(screen.getByRole('button', { name: 'follow-up' })).toBeVisible();
  });

  it('offers no word to tap in the Member lines, or while the text is hidden', async () => {
    const { liveKit } = renderTranscriptPanel();
    act(() => {
      liveKit.memberSays('segment-1', 'Yesterday I fix.');
    });
    act(() => {
      liveKit.agentSays('segment-2', 'Nearly.');
    });
    await screen.findByRole('button', { name: 'Nearly' });
    expect(
      screen.queryByRole('button', { name: 'Yesterday' }),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Ẩn chữ' }));

    expect(screen.queryByText('Nearly', { selector: 'button *' })).toBeNull();
  });

  it('says Không gửi được when a tapped word cannot be sent, until one can', async () => {
    const { liveKit } = renderTranscriptPanel();
    act(() => {
      liveKit.agentSays('segment-1', 'Nearly there.');
    });
    liveKit.failSendingTexts();

    await userEvent.click(
      await screen.findByRole('button', { name: 'Nearly' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không gửi được. Hãy thử lại.',
    );

    liveKit.failSendingTexts(false);
    await userEvent.click(screen.getByRole('button', { name: 'there' }));

    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  it('offers to record the Member only in a browser that can', () => {
    renderTranscriptPanel();

    expect(
      screen.queryByRole('button', { name: 'Ghi giọng tôi' }),
    ).not.toBeInTheDocument();
  });

  it('Nghe lại tôi plays the last turn, and the panel says it stays on this device', async () => {
    const browser = browserCanRecord();
    const { liveKit } = renderTranscriptPanel();
    await act(async () => {
      await liveKit.room.localParticipant.setMicrophoneEnabled(true);
    });
    await userEvent.click(
      screen.getByRole('button', { name: 'Ghi giọng tôi' }),
    );
    expect(
      screen.getByText(
        'Đang giữ lượt bạn vừa nói trên máy này, không gửi đi đâu. Rời buổi học là mất.',
      ),
    ).toBeVisible();

    act(() => {
      liveKit.memberSpeaking(true);
    });
    await act(async () => {
      await liveKit.room.localParticipant.setMicrophoneEnabled(false);
    });
    await userEvent.click(
      await screen.findByRole('button', { name: 'Nghe lại tôi' }),
    );

    expect(browser.played).toEqual(['blob:recording-1']);
  });

  it('Dịch shows the meaning under a line of the tutor', async () => {
    backend.use(
      http.post('/api/translate', () =>
        HttpResponse.json({ meaning: 'Bạn khoẻ không?' }),
      ),
    );
    const { liveKit } = renderTranscriptPanel();
    act(() => {
      liveKit.agentSays('segment-1', 'How are you?');
    });

    await userEvent.click(await screen.findByRole('button', { name: 'Dịch' }));

    expect(await screen.findByText('Bạn khoẻ không?')).toBeVisible();
  });

  it('says so when a line cannot be translated', async () => {
    backend.use(
      http.post('/api/translate', () => HttpResponse.json({}, { status: 502 })),
    );
    const { liveKit } = renderTranscriptPanel();
    act(() => {
      liveKit.agentSays('segment-1', 'How are you?');
    });

    await userEvent.click(await screen.findByRole('button', { name: 'Dịch' }));

    expect(await screen.findByText('Không dịch được.')).toBeVisible();
  });

  it('Tập câu này lights the words as the Member reads them', async () => {
    const { liveKit } = renderTranscriptPanel();
    act(() => {
      liveKit.agentSays('segment-1', 'Could you help me?');
    });
    await userEvent.click(
      await screen.findByRole('button', { name: 'Tập câu này' }),
    );
    const card = screen.getByRole('region', { name: 'Đọc câu này' });
    const lit = () =>
      [...card.querySelectorAll('[data-said="true"]')].map(
        (word) => word.textContent,
      );
    expect(lit()).toEqual([]);

    act(() => {
      liveKit.memberSays('segment-2', 'Could you', { final: false });
    });

    await waitFor(() => {
      expect(lit()).toEqual(['Could', 'you']);
    });
    act(() => {
      liveKit.memberSays('segment-2', 'Could you help me');
    });
    expect(await within(card).findByText('Đọc đủ câu rồi!')).toBeVisible();

    await userEvent.click(
      within(card).getByRole('button', { name: 'Đóng thẻ' }),
    );
    expect(
      screen.queryByRole('region', { name: 'Đọc câu này' }),
    ).not.toBeInTheDocument();
  });
});
