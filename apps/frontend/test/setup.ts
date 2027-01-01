import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeAll, vi } from 'vitest';
import { allRequestsAnswered, backend, resetBackend } from './backend';

// `findBy…` gives up after 1 s by default, and a busy CI runner can need longer
// to draw a large page. A test that passes waits no longer than before. This
// stays under Vitest's 5 s for a test, so a failure still names what is missing.
configure({ asyncUtilTimeout: 4000 });

// The backend stays up until the test process exits, without `close()`:
// the page sends some requests in the background, and one can outlive the last
// test.
beforeAll(() => {
  backend.listen({ onUnhandledFrame: 'error' });
});

// jsdom has no canvas: its `getContext` prints "Not implemented" and returns
// null. Every test gets the null without the noise, as a browser without
// WebGL would answer; a test that needs a context stubs `getContext` itself.
// This is a plain assignment, not a `vi` spy, so no reset of mocks undoes it.
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = () => null;
});

// jsdom lays nothing out, so nothing changes size; a test that turns the
// screen stubs this itself.
beforeAll(() => {
  globalThis.ResizeObserver = class {
    readonly observe = () => undefined;
    readonly unobserve = () => undefined;
    readonly disconnect = () => undefined;
  };
});

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  await allRequestsAnswered();
  resetBackend();
});
