import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { useWakeLock } from '@/conversation/use-wake-lock';

/** A browser that can keep the screen on; counts the locks held. */
function browserCanStayAwake() {
  let held = 0;
  const request = vi.fn(() => {
    held += 1;
    return Promise.resolve({
      release: () => {
        held -= 1;
        return Promise.resolve();
      },
    });
  });
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: { request },
  });
  onTestFinished(() => {
    Reflect.deleteProperty(navigator, 'wakeLock');
  });
  return { held: () => held, request };
}

const settle = () => act(() => Promise.resolve());

describe('useWakeLock', () => {
  it('keeps the screen on while mounted, and no longer', async () => {
    const browser = browserCanStayAwake();
    const { unmount } = renderHook(() => {
      useWakeLock();
    });
    await settle();
    expect(browser.held()).toBe(1);

    unmount();
    await settle();

    expect(browser.held()).toBe(0);
  });

  it('asks again when the page is looked at again: hiding it drops the lock', async () => {
    const browser = browserCanStayAwake();
    renderHook(() => {
      useWakeLock();
    });
    await settle();

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await settle();

    expect(browser.request).toHaveBeenCalledTimes(2);
    expect(browser.held()).toBe(1);
  });

  it('does nothing in a browser that cannot, or that refuses', async () => {
    renderHook(() => {
      useWakeLock();
    });
    const browser = browserCanStayAwake();
    browser.request.mockRejectedValue(new Error('Low battery'));
    renderHook(() => {
      useWakeLock();
    });

    await settle();

    expect(browser.held()).toBe(0);
  });
});
