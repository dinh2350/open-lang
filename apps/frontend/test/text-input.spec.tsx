import { RoomContext } from '@livekit/components-react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { TextInput } from '@/conversation/text-input';
import { createUnconnectedRoom } from './unconnected-room';

function renderTextInput() {
  const liveKit = createUnconnectedRoom();
  liveKit.joins();
  render(
    <RoomContext value={liveKit.room}>
      <TextInput />
    </RoomContext>,
  );
  const field = () => screen.getByRole('textbox', { name: 'Gõ cho gia sư' });
  return { liveKit, field };
}

describe('TextInput', () => {
  it('sends what was typed on Enter, and empties the field', async () => {
    const { liveKit, field } = renderTextInput();

    await userEvent.type(field(), 'I am on leave next week.{Enter}');

    expect(liveKit.sentTexts()).toEqual([
      { topic: 'lk.chat', text: 'I am on leave next week.' },
    ]);
    expect(field()).toHaveValue('');
  });

  it('sends nothing for an empty line', async () => {
    const { liveKit, field } = renderTextInput();

    await userEvent.type(field(), '   {Enter}');
    await userEvent.click(screen.getByRole('button', { name: 'Gửi' }));

    expect(liveKit.sentTexts()).toEqual([]);
  });

  it('keeps the line and says so when it cannot be sent', async () => {
    const { liveKit, field } = renderTextInput();
    liveKit.failSendingTexts();

    await userEvent.type(field(), 'Hello{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không gửi được. Hãy thử lại.',
    );
    expect(field()).toHaveValue('Hello');
  });
});
