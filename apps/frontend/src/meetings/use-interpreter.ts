import type { InterpreterAccess, MeetingLanguage } from '@open-lang/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type Hearing,
  Interpreter,
  type InterpreterStatus,
} from './interpreter';
import { MicLevel } from './mic-level';
import type { Transcript } from './transcript';

/** `idle` before the first start, `paused` after the Member paused it. */
export type RoomStatus = InterpreterStatus | 'idle' | 'paused';

const hasGivenUp = (status: InterpreterStatus) =>
  status === 'failed' || status === 'no-microphone';

/** Starts, pauses and stops the interpreter of a Meeting. */
export function useInterpreter({
  transcript,
  language,
  speaksFirst,
  requestAccess,
}: {
  readonly transcript: Transcript;
  readonly language: MeetingLanguage;
  /** Whether translations are read aloud until the Member says otherwise. */
  readonly speaksFirst: boolean;
  readonly requestAccess: () => Promise<InterpreterAccess>;
}) {
  const [status, setStatus] = useState<RoomStatus>('idle');
  const [hearing, setHearing] = useState<Hearing>('nobody');
  const [level] = useState(() => new MicLevel());
  const [isVoiceOn, setIsVoiceOn] = useState(speaksFirst);
  const interpreter = useRef<Interpreter | undefined>(undefined);

  // Leaving the page closes the microphone.
  useEffect(
    () => () => {
      interpreter.current?.stop();
    },
    [],
  );

  /** Listens to one side, both or nobody; starts the interpreter if need be. */
  const hear = useCallback(
    (next: Hearing) => {
      setHearing(next);
      if (interpreter.current !== undefined) {
        interpreter.current.hear(next);
        return;
      }
      if (next === 'nobody') return;
      const started = new Interpreter({
        transcript,
        language,
        hearing: next,
        isVoiceOn,
        level,
        requestAccess,
        onStatus: (reached) => {
          setStatus(reached);
          if (!hasGivenUp(reached)) return;
          interpreter.current = undefined;
          setHearing('nobody');
        },
      });
      interpreter.current = started;
      void started.start();
    },
    [transcript, language, isVoiceOn, level, requestAccess],
  );

  /** Closes the microphone now; done once the last words are translated. */
  const pause = useCallback(async () => {
    const running = interpreter.current;
    interpreter.current = undefined;
    setHearing('nobody');
    setStatus('paused');
    await running?.finish();
  }, []);

  const turnVoice = useCallback((isOn: boolean) => {
    setIsVoiceOn(isOn);
    interpreter.current?.turnVoice(isOn);
  }, []);

  return { status, hearing, level, isVoiceOn, hear, pause, turnVoice };
}
