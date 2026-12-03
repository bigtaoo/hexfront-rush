// A stand-in for the handful of DOM things the panels touch (dom.ts `$`), for the node test
// environment: there is no jsdom here. Only what the code under test reads and writes -- classes,
// `disabled`, text, and one child looked up by tag. The element is FakeEl (fakes/fakeEl.ts); this
// file puts a document holding them in place.

import { FakeEl } from './fakes/fakeEl';

/** Put a document holding these elements where `$` looks for them. Call from beforeEach. */
export function installDom(...ids: string[]): Map<string, FakeEl> {
  const by = new Map(ids.map((id) => [id, new FakeEl(id)]));
  (globalThis as unknown as { document: unknown }).document = {
    getElementById: (id: string) => by.get(id) ?? null,
  };
  return by;
}
