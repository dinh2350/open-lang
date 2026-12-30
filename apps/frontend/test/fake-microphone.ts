import { onTestFinished, vi } from 'vitest';

/**
 * Gives jsdom a microphone for the current test, or one the Member refuses.
 * `open` is how many of its streams are still listening.
 */
export function browserHasMicrophone({ isRefused = false } = {}): {
  open: () => number;
} {
  let open = 0;
  const getUserMedia = () => {
    if (isRefused) {
      return Promise.reject(new DOMException('No', 'NotAllowedError'));
    }
    open += 1;
    const stop = vi.fn(() => {
      open -= 1;
    });
    return Promise.resolve({ getTracks: () => [{ stop }] });
  };
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia },
  });
  onTestFinished(() => {
    Reflect.deleteProperty(navigator, 'mediaDevices');
  });
  return { open: () => open };
}
