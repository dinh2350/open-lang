import { useRoomContext } from '@livekit/components-react';
import { useCallback, useState } from 'react';

/** The topic the Agent reads what the User types on. */
const CHAT_TOPIC = 'lk.chat';

/**
 * Sends the tutor what the User asks in text. The Agent takes it as something
 * said to it, so it stops talking and answers.
 */
export function useAskTutor(): (text: string) => Promise<void> {
  const room = useRoomContext();
  return useCallback(
    async (text: string) => {
      await room.localParticipant.sendText(text, { topic: CHAT_TOPIC });
    },
    [room],
  );
}

/**
 * `ask` sends the tutor a request from a button. `failure` says it was not
 * sent, until a later one is.
 */
export function useTutorRequest(): {
  readonly ask: (text: string) => void;
  readonly failure: string | null;
} {
  const askTutor = useAskTutor();
  const [failure, setFailure] = useState<string | null>(null);
  const ask = useCallback(
    (text: string) => {
      askTutor(text).then(
        () => {
          setFailure(null);
        },
        (error: unknown) => {
          console.error('The request could not be sent:', error);
          setFailure('Không gửi được. Hãy thử lại.');
        },
      );
    },
    [askTutor],
  );
  return { ask, failure };
}
