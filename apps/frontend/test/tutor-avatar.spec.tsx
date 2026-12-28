import type { CharacterId } from '@open-lang/shared';
import type { AgentState, TrackReference } from '@livekit/components-react';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TutorAvatar } from '@/avatar/tutor-avatar';
import { ThemeModeProvider } from '@/theme/theme-mode-provider';
import { deviceUses } from './device-mode';
import { canvasesGet, fakeWebGl, stubAnimationFrames } from './fake-webgl';

/** The library's character, faked: jsdom neither draws nor plays. */
const character = vi.hoisted(() => ({
  create: vi.fn(),
  attachStream: vi.fn(),
  detachStream: vi.fn(),
  setStatus: vi.fn(),
  dispose: vi.fn(),
}));

vi.mock('@/avatar/talking-character', () => ({
  createTalkingCharacter: character.create,
}));

const onVoiceTaken = vi.fn();
const voice = { id: 'voice' } as MediaStreamTrack;
const voiceTrack = {
  publication: { track: { mediaStreamTrack: voice } },
} as unknown as TrackReference;

function avatar({
  character: chosen = 'maya',
  lessonId,
  state = 'listening',
  audioTrack,
}: {
  character?: CharacterId;
  lessonId?: string;
  state?: AgentState;
  audioTrack?: TrackReference;
} = {}) {
  return (
    <ThemeModeProvider>
      <TutorAvatar
        state={state}
        audioTrack={audioTrack}
        character={chosen}
        lessonId={lessonId}
        onVoiceTaken={onVoiceTaken}
      />
    </ThemeModeProvider>
  );
}

/** A browser whose WebGL draws on `renderer`. */
function browserDraws(renderer: string): void {
  canvasesGet(fakeWebGl({ renderer }).gl);
  stubAnimationFrames();
  deviceUses('light');
}

const figure = () => screen.getByRole('img', { name: 'Giọng nói của Gia sư' });

beforeEach(() => {
  vi.resetAllMocks();
  character.create.mockResolvedValue(character);
  character.attachStream.mockResolvedValue(undefined);
  vi.stubGlobal(
    'MediaStream',
    class {
      constructor(readonly tracks: MediaStreamTrack[]) {}
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('TutorAvatar', () => {
  it('draws Maya in the study for an ordinary Conversation', async () => {
    browserDraws('Apple M4');

    const view = render(avatar());

    await vi.waitFor(() => {
      expect(figure()).toHaveAttribute('data-backdrop', 'study');
    });
    expect(character.create).toHaveBeenCalledWith(
      expect.any(HTMLDivElement),
      '/avatars/maya.glb',
    );
    view.unmount();
    expect(character.dispose).toHaveBeenCalledOnce();
  });

  it('draws the chosen character in the café for the coffee role play', async () => {
    browserDraws('Apple M4');

    render(avatar({ character: 'kenji', lessonId: 'role-coffee' }));

    await vi.waitFor(() => {
      expect(figure()).toHaveAttribute('data-backdrop', 'cafe');
    });
    expect(character.create.mock.calls[0]?.[1]).toBe('/avatars/kenji.glb');
  });

  it('shows what the Agent is doing', async () => {
    browserDraws('Apple M4');

    const view = render(avatar({ state: 'thinking' }));

    await vi.waitFor(() => {
      expect(character.setStatus).toHaveBeenLastCalledWith('thinking');
    });
    expect(figure()).toHaveAttribute('data-state', 'thinking');
    view.rerender(avatar({ state: 'speaking' }));
    expect(character.setStatus).toHaveBeenLastCalledWith('listening');
    expect(figure()).toHaveAttribute('data-state', 'speaking');
  });

  it('plays the voice through the character, then gives it back', async () => {
    browserDraws('Apple M4');

    const view = render(avatar({ audioTrack: voiceTrack }));

    await vi.waitFor(() => {
      expect(onVoiceTaken).toHaveBeenLastCalledWith(true);
    });
    expect(character.attachStream).toHaveBeenCalledWith({ tracks: [voice] });
    view.unmount();
    expect(character.detachStream).toHaveBeenCalled();
    expect(onVoiceTaken).toHaveBeenLastCalledWith(false);
  });

  it('leaves the voice to the room when the character cannot play it', async () => {
    browserDraws('Apple M4');
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    character.attachStream.mockRejectedValue(new Error('no AudioWorklet'));

    render(avatar({ audioTrack: voiceTrack }));

    await vi.waitFor(() => {
      expect(log).toHaveBeenCalled();
    });
    expect(onVoiceTaken).not.toHaveBeenCalledWith(true);
  });

  it('keeps the Aura where WebGL is drawn in software', () => {
    browserDraws('Google SwiftShader');

    render(avatar());

    expect(figure()).not.toHaveAttribute('data-backdrop');
    expect(character.create).not.toHaveBeenCalled();
  });

  it('keeps the Aura when the character cannot be loaded', async () => {
    browserDraws('Apple M4');
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    character.create.mockRejectedValue(new Error('404'));

    render(avatar());

    await vi.waitFor(() => {
      expect(log).toHaveBeenCalled();
    });
    expect(figure()).not.toHaveAttribute('data-backdrop');
  });
});
