import { useLocalParticipant, useRoomContext } from '@livekit/components-react';
import { type Participant, RoomEvent, Track } from 'livekit-client';
import { useCallback, useEffect, useRef, useState } from 'react';

/** How often a new recording is begun while the User is quiet. */
const QUIET_ROTATE_MILLISECONDS = 2000;
/** The same while they speak: a clip holds at most twice this. */
const SPEAKING_ROTATE_MILLISECONDS = 15_000;
/** A pause this long ends the turn. */
const TURN_END_MILLISECONDS = 1500;

interface Take {
  readonly recorder: MediaRecorder;
  readonly chunks: Blob[];
}

/**
 * Records the microphone's `track` turn by turn and hands each finished turn
 * to `onTurn`. A recording cannot be cut at its start, so two overlap: a new
 * one begins at times and the one before the last is dropped. The older of the
 * two is then what is kept, and it began before the User started to speak.
 */
function recordTurns(
  track: MediaStreamTrack,
  onTurn: (turn: Blob) => void,
): { speaking: (isSpeaking: boolean) => void; stop: () => void } {
  let takes: Take[] = [];
  let isSpeaking = false;
  let rotation: ReturnType<typeof setTimeout> | undefined;
  let ending: ReturnType<typeof setTimeout> | undefined;

  function begin(): void {
    const recorder = new MediaRecorder(new MediaStream([track]));
    const chunks: Blob[] = [];
    recorder.addEventListener('dataavailable', ({ data }) => {
      chunks.push(data);
    });
    recorder.start();
    takes.push({ recorder, chunks });
    while (takes.length > 2) {
      takes.shift()?.recorder.stop();
    }
  }

  function rotate(): void {
    clearTimeout(rotation);
    rotation = setTimeout(
      () => {
        begin();
        rotate();
      },
      isSpeaking ? SPEAKING_ROTATE_MILLISECONDS : QUIET_ROTATE_MILLISECONDS,
    );
  }

  /**
   * Stops every recording; the oldest is the turn, when one was being said.
   * There is always one: `begin` runs before any call.
   */
  function finish(): void {
    const [oldest, ...others] = takes;
    takes = [];
    for (const { recorder } of others) recorder.stop();
    if (isSpeaking) {
      const { recorder, chunks } = oldest;
      recorder.addEventListener('stop', () => {
        onTurn(new Blob(chunks, { type: recorder.mimeType }));
      });
    }
    oldest.recorder.stop();
  }

  function restart(): void {
    finish();
    isSpeaking = false;
    begin();
    rotate();
  }

  begin();
  rotate();
  return {
    speaking(now) {
      clearTimeout(ending);
      if (!now) {
        if (isSpeaking) ending = setTimeout(restart, TURN_END_MILLISECONDS);
        return;
      }
      if (!isSpeaking) {
        isSpeaking = true;
        rotate();
      }
    },
    stop() {
      clearTimeout(rotation);
      clearTimeout(ending);
      finish();
    },
  };
}

/**
 * The User's last turn as a recording in this browser, while `isOn`. It is
 * held in memory only: it is never sent anywhere, and it is freed when the
 * next turn replaces it, when recording is switched off and when the lesson
 * is left.
 */
export function useMyRecording(isOn: boolean): {
  readonly url: string | null;
  readonly isSupported: boolean;
} {
  const room = useRoomContext();
  const { isMicrophoneEnabled } = useLocalParticipant();
  const isSupported = typeof MediaRecorder !== 'undefined';
  const [url, setUrl] = useState<string | null>(null);
  const kept = useRef<string | null>(null);
  const isAllowed = useRef(false);

  const keep = useCallback((next: string | null) => {
    if (kept.current !== null) URL.revokeObjectURL(kept.current);
    kept.current = next;
    setUrl(next);
  }, []);

  // Before the recording's effect: its cleanup then sees that no turn may be
  // kept any more.
  useEffect(() => {
    isAllowed.current = isOn;
    return () => {
      isAllowed.current = false;
      keep(null);
    };
  }, [isOn, keep]);

  useEffect(() => {
    if (!isOn || !isSupported || !isMicrophoneEnabled) return;
    const track = room.localParticipant.getTrackPublication(
      Track.Source.Microphone,
    )?.track?.mediaStreamTrack;
    if (track === undefined) return;
    const recording = recordTurns(track, (turn) => {
      if (isAllowed.current) keep(URL.createObjectURL(turn));
    });
    const onSpeakers = (speakers: Participant[]) => {
      recording.speaking(speakers.includes(room.localParticipant));
    };
    room.on(RoomEvent.ActiveSpeakersChanged, onSpeakers);
    return () => {
      room.off(RoomEvent.ActiveSpeakersChanged, onSpeakers);
      // Turning the mic off ends the turn being said.
      recording.stop();
    };
  }, [room, isOn, isSupported, isMicrophoneEnabled, keep]);

  return { url, isSupported };
}
