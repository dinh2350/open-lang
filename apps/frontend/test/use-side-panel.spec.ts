import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSidePanel } from '@/conversation/use-side-panel';

describe('useSidePanel', () => {
  it('starts closed', () => {
    const { result } = renderHook(() => useSidePanel());

    expect(result.current.panel).toBeNull();
  });

  it('show opens the panel it is given and leaves an open one open', () => {
    const { result } = renderHook(() => useSidePanel());

    act(() => {
      result.current.show('transcript');
    });
    expect(result.current.panel).toBe('transcript');

    // Unlike toggle, asking again for the open panel does not close it.
    act(() => {
      result.current.show('transcript');
    });
    expect(result.current.panel).toBe('transcript');
  });

  it('show switches to the other panel', () => {
    const { result } = renderHook(() => useSidePanel());
    act(() => {
      result.current.show('transcript');
    });

    act(() => {
      result.current.show('notes');
    });

    expect(result.current.panel).toBe('notes');
  });

  it('close hides an open panel and keeps a closed one closed', () => {
    const { result } = renderHook(() => useSidePanel());
    act(() => {
      result.current.show('notes');
    });

    act(() => {
      result.current.close();
    });
    expect(result.current.panel).toBeNull();

    act(() => {
      result.current.close();
    });
    expect(result.current.panel).toBeNull();
  });
});
