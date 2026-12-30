import { useCallback, useEffect, useRef, useState } from 'react';

/** A sentence takes a few seconds; this ends a recording that was forgotten. */
const LONGEST_MILLISECONDS = 20_000;

/** What was recorded, and where the page can play it from. */
export interface VoiceRecording {
  readonly blob: Blob;
  readonly url: string;
}

/** Whether the browser can record from a microphone. */
export function canRecord(): boolean {
  return typeof MediaRecorder !== 'undefined' && 'mediaDevices' in navigator;
}

/** Records until it is stopped; the microphone is then turned off. */
function record(stream: MediaStream, onDone: (blob: Blob) => void) {
  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  const stop = () => {
    clearTimeout(timer);
    if (recorder.state !== 'inactive') recorder.stop();
  };
  const timer = setTimeout(stop, LONGEST_MILLISECONDS);
  recorder.addEventListener('dataavailable', ({ data }) => {
    chunks.push(data);
  });
  // Also when the browser ends it, as when the microphone is unplugged.
  recorder.addEventListener('stop', () => {
    clearTimeout(timer);
    for (const track of stream.getTracks()) track.stop();
    onDone(new Blob(chunks, { type: recorder.mimeType }));
  });
  recorder.start();
  return stop;
}

/**
 * One recording of the Member's voice, held in this page's memory only: it is
 * freed when the next one starts and when the page is left.
 */
export function useVoiceRecording() {
  const [status, setStatus] = useState<'idle' | 'asking' | 'recording'>('idle');
  const [problem, setProblem] = useState<'refused' | 'empty' | null>(null);
  const [recording, setRecording] = useState<VoiceRecording | null>(null);
  const url = useRef<string | null>(null);
  const stopRecorder = useRef<(() => void) | null>(null);
  const isHere = useRef(false);

  const free = useCallback(() => {
    if (url.current !== null) URL.revokeObjectURL(url.current);
    url.current = null;
  }, []);

  useEffect(() => {
    isHere.current = true;
    return () => {
      isHere.current = false;
      stopRecorder.current?.();
      free();
    };
  }, [free]);

  async function start(): Promise<void> {
    free();
    setRecording(null);
    setProblem(null);
    setStatus('asking');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const stop = record(stream, (blob) => {
        stopRecorder.current = null;
        if (!isHere.current) return;
        setStatus('idle');
        // Stopped before the microphone gave any sound.
        if (blob.size === 0) {
          setProblem('empty');
          return;
        }
        url.current = URL.createObjectURL(blob);
        setRecording({ blob, url: url.current });
      });
      stopRecorder.current = stop;
      // The page was left while the browser asked for the microphone.
      if (isHere.current) setStatus('recording');
      else stop();
    } catch (error) {
      console.warn('The microphone could not be used:', error);
      setProblem('refused');
      setStatus('idle');
    }
  }

  return {
    status,
    problem,
    recording,
    start,
    stop: () => stopRecorder.current?.(),
  };
}
