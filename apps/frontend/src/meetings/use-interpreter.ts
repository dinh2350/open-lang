import type { InterpreterAccess, MeetingLanguage } from '@open-lang/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Interpreter, type InterpreterStatus } from './interpreter';
import { MicLevel } from './mic-level';
import type { Transcript } from './transcript';

/** `idle` before the first start, `paused` after the Member paused it. */
export type RoomStatus = InterpreterStatus | 'idle' | 'paused';

/** Starts, pauses and stops the interpreter of a Meeting. */
export function useInterpreter(
  transcript: Transcript,
  language: MeetingLanguage,
  requestAccess: () => Promise<InterpreterAccess>,
) {
  const [status, setStatus] = useState<RoomStatus>('idle');
  const [level] = useState(() => new MicLevel());
  const [isVoiceOn, setIsVoiceOn] = useState(true);
  const interpreter = useRef<Interpreter | undefined>(undefined);

  // Leaving the page closes the microphone.
  useEffect(
    () => () => {
      interpreter.current?.stop();
    },
    [],
  );

  const start = useCallback(() => {
    interpreter.current?.stop();
    const next = new Interpreter({
      transcript,
      language,
      isVoiceOn,
      level,
      requestAccess,
      onStatus: setStatus,
    });
    interpreter.current = next;
    void next.start();
  }, [transcript, language, isVoiceOn, level, requestAccess]);

  /** Closes the microphone now; done once the last words are translated. */
  const pause = useCallback(async () => {
    const running = interpreter.current;
    interpreter.current = undefined;
    setStatus('paused');
    await running?.finish();
  }, []);

  const turnVoice = useCallback((isOn: boolean) => {
    setIsVoiceOn(isOn);
    interpreter.current?.turnVoice(isOn);
  }, []);

  return { status, level, isVoiceOn, start, pause, turnVoice };
}
