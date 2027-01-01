import type { MeetingDetail } from '@open-lang/shared';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { SavedLines } from './saved-lines';
import { Transcript } from './transcript';
import { useMeetingsApi } from './use-meetings-api';

/** How often what is new is saved. */
const SAVE_MILLISECONDS = 3000;

/** What is said in a Meeting that goes on, saved as it grows. */
export function useSavedTranscript({ id, lines: before }: MeetingDetail) {
  const { api } = useMeetingsApi();
  const [transcript] = useState(() => new Transcript(before));
  const [savedLines] = useState(
    () =>
      new SavedLines(before, transcript.current, (lines) =>
        api.saveLines(id, lines),
      ),
  );
  const [hasSaveFailed, setHasSaveFailed] = useState(false);
  const lines = useSyncExternalStore(transcript.subscribe, transcript.current);

  useEffect(() => {
    const timer = setInterval(() => {
      savedLines.save().then(
        () => {
          setHasSaveFailed(false);
        },
        (error: unknown) => {
          console.warn('The lines are not saved yet:', error);
          setHasSaveFailed(true);
        },
      );
    }, SAVE_MILLISECONDS);
    return () => {
      clearInterval(timer);
    };
  }, [savedLines]);

  return { transcript, lines, savedLines, hasSaveFailed };
}
