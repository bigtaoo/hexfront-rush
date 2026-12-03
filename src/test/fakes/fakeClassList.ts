// One of the DOM fakes (domFakes.ts): an element's classList.

export class Classes {
  readonly on = new Set<string>();
  toggle(c: string, force?: boolean): boolean {
    const want = force === undefined ? !this.on.has(c) : force;
    if (want) this.on.add(c);
    else this.on.delete(c);
    return want;
  }
  contains(c: string): boolean {
    return this.on.has(c);
  }
  add(c: string): void {
    this.on.add(c);
  }
  remove(c: string): void {
    this.on.delete(c);
  }
}
