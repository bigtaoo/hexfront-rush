// Part of the small DOM the kit's tests run on (fakeDom.ts): an element that holds others. It does what
// the kit asks of the real one and no more; what it cannot do (measure, draw, animate) is for
// showcase/measure.mjs, which asks a real browser.

import { Classes } from '../../../../test/fakes/fakeClassList';
import { FakeText } from './fakeText';

type Kid = FakeNode | FakeText;
type Listener = { f: (e: unknown) => void; once: boolean };
interface FakeEvent {
  type: string;
  target?: FakeNode;
  [more: string]: unknown;
}

const kebab = (s: string): string => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
/** One step of a selector in its parts: tag, .class, #id, [attr="v"], :not(...), :is(...), :disabled, :focus-visible. */
const PART = /^(?:([a-z][a-z0-9]*|\*)|\.([\w-]+)|#([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]|:(not|is)\(([^()]*)\)|:(disabled|focus-visible))/i;

export class FakeNode {
  /** What has the focus, by the document it is in: set by the root that `focus` finds. */
  focused: FakeNode | null = null;
  readonly classList = new Classes();
  readonly childNodes: Kid[] = [];
  readonly attrs = new Map<string, string>();
  readonly style: Record<string, string> & { removeProperty(name: string): void };
  readonly dataset: Record<string, string>;
  parentElement: FakeNode | null = null;
  disabled = false;
  tabIndex = 0;
  type = '';
  src = '';
  innerHTML = '';
  private readonly listeners = new Map<string, Listener[]>();

  constructor(readonly tagName: string, private readonly isRoot = false) {
    const style = {} as FakeNode['style'];
    Object.defineProperty(style, 'removeProperty', { value: (name: string) => delete style[name], enumerable: false });
    this.style = style;
    this.dataset = new Proxy({} as Record<string, string>, {
      get: (_, k) => this.attrs.get(`data-${kebab(String(k))}`),
      set: (_, k, v) => !!this.attrs.set(`data-${kebab(String(k))}`, String(v)),
    });
  }

  get className(): string {
    return [...this.classList.on].join(' ');
  }
  set className(s: string) {
    this.classList.on.clear();
    for (const c of s.split(/\s+/).filter(Boolean)) this.classList.add(c);
  }

  get id(): string {
    return this.attrs.get('id') ?? '';
  }
  set id(s: string) {
    this.attrs.set('id', s);
  }

  get children(): FakeNode[] {
    return this.childNodes.filter((k): k is FakeNode => k instanceof FakeNode);
  }
  get firstElementChild(): FakeNode | null {
    return this.children[0] ?? null;
  }
  get nextElementSibling(): FakeNode | null {
    const all = this.parentElement?.children ?? [];
    return all[all.indexOf(this) + 1] ?? null;
  }
  get textContent(): string {
    return this.childNodes.map((k) => k.textContent).join('');
  }
  set textContent(s: string) {
    this.replaceChildren(...(s ? [s] : []));
  }
  get isConnected(): boolean {
    return this.root().isRoot;
  }

  append(...kids: Array<Kid | string>): void {
    for (const k of kids) this.put(k, this.childNodes.length);
  }
  replaceChildren(...kids: Array<Kid | string>): void {
    for (const k of [...this.childNodes]) this.drop(k);
    this.append(...kids);
  }
  insertBefore(kid: FakeNode, before: Kid | null): void {
    if (kid === before) return;
    kid.remove();
    this.put(kid, before ? this.childNodes.indexOf(before) : this.childNodes.length);
  }
  remove(): void {
    this.parentElement?.drop(this);
  }
  /** Lets go of one of its own. What had the focus in it has it no more, as in a browser. */
  drop(kid: Kid): void {
    const root = this.root();
    if (kid instanceof FakeNode && root.focused && kid.contains(root.focused)) root.focused = null;
    this.childNodes.splice(this.childNodes.indexOf(kid), 1);
    kid.parentElement = null;
  }

  contains(e: FakeNode | null): boolean {
    for (let at = e; at; at = at.parentElement) if (at === this) return true;
    return false;
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }
  hasAttribute(name: string): boolean {
    return this.attrs.has(name);
  }
  removeAttribute(name: string): void {
    this.attrs.delete(name);
  }
  toggleAttribute(name: string, on = !this.attrs.has(name)): boolean {
    if (on) this.attrs.set(name, '');
    else this.attrs.delete(name);
    return on;
  }

  addEventListener(type: string, f: (e: never) => void, o?: { once?: boolean } | boolean): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), { f: f as Listener['f'], once: typeof o === 'object' && !!o.once }]);
  }
  removeEventListener(type: string, f: (e: never) => void): void {
    this.listeners.set(type, (this.listeners.get(type) ?? []).filter((l) => l.f !== f));
  }
  /** Tells this element and those it is in. */
  fire(e: FakeEvent): void {
    e.target ??= this;
    for (const l of this.listeners.get(e.type) ?? []) {
      if (l.once) this.removeEventListener(e.type, l.f as (e: never) => void);
      l.f(e);
    }
    this.parentElement?.fire(e);
  }
  click(): void {
    if (!this.disabled) this.fire({ type: 'click' });
  }
  focus(): void {
    const root = this.root();
    if (root.isRoot && !this.disabled) root.focused = this;
  }

  matches(sel: string): boolean {
    return sel.split(/,(?![^(]*\))/).some((one) => this.fits(one.trim().split(/\s+(?![^(]*\))/)));
  }
  closest(sel: string): FakeNode | null {
    for (let at: FakeNode | null = this; at; at = at.parentElement) if (at.matches(sel)) return at;
    return null;
  }
  querySelectorAll(sel: string): FakeNode[] {
    return this.children.flatMap((k) => [...(k.matches(sel) ? [k] : []), ...k.querySelectorAll(sel)]);
  }
  querySelector(sel: string): FakeNode | null {
    return this.querySelectorAll(sel)[0] ?? null;
  }
  getClientRects(): unknown[] {
    return this.isConnected && !this.closest('.hidden') ? [{}] : [];
  }

  private root(): FakeNode {
    let at: FakeNode = this;
    while (at.parentElement) at = at.parentElement;
    return at;
  }

  private put(kid: Kid | string, at: number): void {
    const k = typeof kid === 'string' ? new FakeText(kid) : kid;
    k.remove();
    this.childNodes.splice(at, 0, k);
    k.parentElement = this;
  }

  /** `steps`: a selector cut at its spaces; the last one is this element, the rest are around it. */
  private fits(steps: string[]): boolean {
    const own = steps[steps.length - 1]!;
    if (!this.is(own)) return false;
    if (steps.length === 1) return true;
    for (let at = this.parentElement; at; at = at.parentElement) if (at.fits(steps.slice(0, -1))) return true;
    return false;
  }

  private is(step: string): boolean {
    for (let rest = step; rest;) {
      const m = PART.exec(rest);
      if (!m) throw new Error(`the fake DOM cannot read the selector '${step}'`);
      const [all, tag, cls, id, attr, value, how, inner, off] = m;
      const ok = tag ? tag === '*' || tag === this.tagName
        : cls ? this.classList.contains(cls)
        : id ? this.id === id
        : attr ? this.attrs.has(attr) && (value === undefined || this.attrs.get(attr) === value)
        : how ? this.matches(inner!) === (how === 'is')
        : off === 'disabled' ? this.disabled : off ? this.root().focused === this : false;
      if (!ok) return false;
      rest = rest.slice(all.length);
    }
    return true;
  }
}
