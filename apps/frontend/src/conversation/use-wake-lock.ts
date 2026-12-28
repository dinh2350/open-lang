import { useEffect } from 'react';

/**
 * Keeps the screen on while the component is mounted, so a phone does not
 * lock in the middle of a lesson. The browser drops the lock when the page is
 * hidden, so it is asked for again when the page is looked at. A browser that
 * cannot, or refuses, leaves the screen as it is.
 */
export function useWakeLock(): void {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let isOver = false;

    async function stayAwake(): Promise<void> {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        await lock?.release();
        lock = next;
        if (isOver) await next.release();
      } catch (error) {
        console.warn('The screen may turn off during the lesson:', error);
      }
    }

    const onVisible = () => void stayAwake();
    document.addEventListener('visibilitychange', onVisible);
    void stayAwake();
    return () => {
      isOver = true;
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release();
    };
  }, []);
}
