// A small DOM for the kit's tests: vitest runs in node here, with no browser and no jsdom. `fakeDom()`
// puts it where the components look for the real one; vi.unstubAllGlobals() takes it away again.

import { vi } from 'vitest';
import { FakeNode } from './fakeNode';
import { FakeText } from './fakeText';

export interface FakePage {
  body: FakeNode;
  /** What has the focus. */
  readonly active: FakeNode;
  /** A key on what has the focus: its window listeners are told first, as they listen on the way down. */
  key(code: string, more?: Record<string, unknown>): { prevented: boolean; stopped: boolean };
}

/** The element as the tests want to look at it. */
export const node = (e: unknown): FakeNode => e as FakeNode;

export function fakeDom(): FakePage {
  const body = new FakeNode('body', true);
  const win = new FakeNode('window');
  const page: FakePage = {
    body,
    get active() {
      return body.focused ?? body;
    },
    key(code, more = {}) {
      const did = { prevented: false, stopped: false };
      win.fire({
        type: 'keydown', code, key: code === 'Space' ? ' ' : code, repeat: false, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
        preventDefault: () => (did.prevented = true), stopPropagation: () => (did.stopped = true),
        ...more, target: page.active,
      });
      return did;
    },
  };
  vi.stubGlobal('Element', FakeNode);
  vi.stubGlobal('HTMLElement', FakeNode);
  vi.stubGlobal('Node', FakeNode);
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', {
    body,
    documentElement: body,
    get activeElement() {
      return page.active;
    },
    createElement: (tag: string) => new FakeNode(tag),
    createTextNode: (s: string) => new FakeText(s),
    getElementById: (id: string) => body.querySelector(`#${id}`),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => setTimeout(f, 16));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
  return page;
}
