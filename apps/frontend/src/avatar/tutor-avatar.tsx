import type { TalkingAvatar } from '@interviewflowai/talking-avatar';
import type { CharacterId } from '@open-lang/shared';
import type { AgentState, TrackReference } from '@livekit/components-react';
import {
  type ReactElement,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import { AgentAura } from '@/aura/agent-aura';
import { isSoftwareRenderer } from '@/aura/webgl-program';
import { backdropOf, modelOf } from './look';
import './tutor-avatar.css';

/** Whether this machine can draw a moving character without labouring. */
function hasGraphicsHardware(): boolean {
  const gl = document.createElement('canvas').getContext('webgl');
  return gl !== null && !isSoftwareRenderer(gl);
}

/**
 * The tutor as a 3D character who talks, blinks and leans, in the place the
 * lesson happens. The Aura stands in while the character loads, and for good
 * where it cannot be drawn: without graphics hardware, or when it fails.
 */
export function TutorAvatar({
  state,
  audioTrack,
  character: chosen,
  scene,
  onVoiceTaken,
}: {
  readonly state: AgentState;
  readonly audioTrack: TrackReference | undefined;
  /** Who teaches. */
  readonly character: CharacterId;
  /** Where a role play is set, in English. */
  readonly scene: string | undefined;
  /**
   * Called with true once the character plays the voice itself, a moment late
   * so its lips are on time: the room must then be silent, or the Member hears
   * the voice twice. Called with false when the voice is the room's again.
   */
  readonly onVoiceTaken: (isTaken: boolean) => void;
}): ReactElement {
  const [canDraw] = useState(hasGraphicsHardware);
  const [character, setCharacter] = useState<TalkingAvatar | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const model = modelOf(chosen);

  useEffect(() => {
    const element = container.current;
    if (element === null) return;
    let shown: TalkingAvatar | null = null;
    let isGone = false;
    async function show(target: HTMLElement): Promise<void> {
      // The 3D libraries are large: they load only where they are used.
      const { createTalkingCharacter } = await import('./talking-character');
      const loaded = await createTalkingCharacter(target, model);
      if (isGone) {
        loaded.dispose();
        return;
      }
      shown = loaded;
      setCharacter(loaded);
    }
    show(element).catch((error: unknown) => {
      console.error('The character could not be drawn:', error);
      setHasFailed(true);
    });
    return () => {
      isGone = true;
      shown?.dispose();
      setCharacter(null);
    };
  }, [model]);

  useEffect(() => {
    character?.setStatus(state === 'thinking' ? 'thinking' : 'listening');
  }, [character, state]);

  const tellVoiceTaken = useEffectEvent(onVoiceTaken);
  const voice = audioTrack?.publication.track?.mediaStreamTrack;
  useEffect(() => {
    if (character === null || voice === undefined) return;
    let isGone = false;
    character.attachStream(new MediaStream([voice])).then(
      () => {
        if (!isGone) tellVoiceTaken(true);
      },
      (error: unknown) => {
        console.error('The character could not play the voice:', error);
      },
    );
    return () => {
      isGone = true;
      character.detachStream();
      tellVoiceTaken(false);
    };
  }, [character, voice]);

  const isShown = canDraw && character !== null;
  return (
    <>
      {!isShown && <AgentAura state={state} audioTrack={audioTrack} />}
      {canDraw && !hasFailed && (
        <div
          className={isShown ? 'tutor-avatar' : 'tutor-avatar-loading'}
          data-state={state}
          {...(isShown && {
            role: 'img',
            'aria-label': 'Giọng nói của Gia sư',
            'data-backdrop': backdropOf(scene),
          })}
        >
          <div ref={container} className="tutor-avatar-figure" />
        </div>
      )}
    </>
  );
}
