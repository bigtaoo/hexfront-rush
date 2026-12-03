// One of the DOM fakes (domFakes.ts): an element, with its classes, `disabled`, text, and one
// child looked up by tag.

import { Classes } from './fakeClassList';

export class FakeEl {
  readonly classList = new Classes();
  disabled = false;
  textContent = '';
  private readonly kids = new Map<string, FakeEl>();

  constructor(readonly id = '') {}

  querySelector(tag: string): FakeEl {
    let k = this.kids.get(tag);
    if (!k) {
      k = new FakeEl();
      this.kids.set(tag, k);
    }
    return k;
  }

  /** What the code wrote into the child it looked up by tag. */
  text(tag: string): string {
    return this.querySelector(tag).textContent;
  }
  get hidden(): boolean {
    return this.classList.contains('hidden');
  }
}
