import type { InterpreterAccess } from '@open-lang/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { HeardWords } from './heard-words';
import { Listener } from './listener';
import { MicLevel } from './mic-level';
import type { RoomStatus } from './use-interpreter';

/** Starts, pauses and stops listening to a Meeting. */
export function useListener({
  words,
  requestAccess,
}: {
  readonly words: HeardWords;
  readonly requestAccess: () => Promise<InterpreterAccess>;
}) {
  const [status, setStatus] = useState<RoomStatus>('idle');
  const [level] = useState(() => new MicLevel());
  const listener = useRef<Listener | undefined>(undefined);

  // Leaving the page closes the microphone.
  useEffect(
    () => () => {
      listener.current?.stop();
      listener.current = undefined;
    },
    [],
  );

  const start = useCallback(() => {
    if (listener.current !== undefined) return;
    const started = new Listener({
      words,
      level,
      requestAccess,
      onStatus: (reached) => {
        setStatus(reached);
        if (reached === 'failed' || reached === 'no-microphone') {
          listener.current = undefined;
        }
      },
    });
    listener.current = started;
    void started.start();
  }, [words, level, requestAccess]);

  /** Closes the microphone now; done once the last words are written down. */
  const pause = useCallback(async () => {
    const running = listener.current;
    listener.current = undefined;
    setStatus('paused');
    await running?.finish();
  }, []);

  /** Done once what was said until now is written down. */
  const catchUp = useCallback(async () => {
    await listener.current?.catchUp();
  }, []);

  return { status, level, start, pause, catchUp };
}
