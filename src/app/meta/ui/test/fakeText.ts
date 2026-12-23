// Part of the small DOM the kit's tests run on (fakeDom.ts): a piece of text in an element.

import type { FakeNode } from './fakeNode';

export class FakeText {
  parentElement: FakeNode | null = null;

  constructor(public textContent: string) {}

  remove(): void {
    this.parentElement?.drop(this);
  }
}
