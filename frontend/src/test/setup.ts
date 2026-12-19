import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, beforeEach } from 'vitest';
import { startSignedIn } from './session';

// Every test starts signed in, unless it asks otherwise with startSignedOut().
beforeEach(() => {
  startSignedIn();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  // Messages live in one store for the whole run: clear them so none shows in the next test.
  toast.dismiss();
  // So a test that switched to dark mode doesn't leave it on for the next.
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

// jsdom lacks these, and Radix UI and Recharts use them.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => {};
window.scrollTo = () => {};
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => {};
