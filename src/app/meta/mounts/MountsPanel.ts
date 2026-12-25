// The stable: the three that ride along on top, the grid of twenty below, and one card between them
// that says what is in hand, what would come of putting it down and what that does to the power.
//
// A mount is moved by dragging it or by two taps (choose, then where to); keys do the same as taps, and
// the arrows go from place to place. Two taps never change two places by mistake: a tap on one of
// another grade chooses that one instead. Every way ends in the same `Deed`, tried on a copy of the
// save for the card and done on the real one when the player lets go.

import type { MetaDeps } from '../core/metaDeps';
import { MOUNTS_ECONOMY as E } from '../core/economy/mounts';
import { CompareBlock } from '../ui/CompareBlock';
import { el, fill, text } from '../ui/el';
import { MetaButton } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { MetaPanel, PanelCtx } from '../ui/panel';
import { SecondClock } from '../ui/SecondClock';
import { Subs } from '../ui/Subs';
import { bonusOf, teamBonus } from './bonus';
import { DragBoard, type DragHost } from './DragBoard';
import { MountCell } from './MountCell';
import { gifts, mountTitle, postName } from './mountText';
import { POSTS, Stable, type Drop, type Mount } from './Stable';
import './mounts.css';

const COLUMNS = 5;
const STEP: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Bringing one place onto another, or having one ride at a post. */
type Deed = { k: 'bring'; from: number; to: number; what: Drop } | { k: 'ride'; place: number; post: number };

/** What the card says. */
interface Card {
  title: string;
  gifts: HTMLElement[];
  note: string;
  power: number;
  after?: number;
}

export class MountsPanel implements MetaPanel, DragHost {
  private readonly subs = new Subs();
  private ctx!: PanelCtx;
  private cells: MountCell[] = [];
  private posts: MountCell[] = [];
  private board!: DragBoard;
  private heading!: HTMLElement;
  private gives!: HTMLElement;
  private note!: HTMLElement;
  private power!: CompareBlock;
  private nests!: MetaButton;
  private best!: MetaButton;
  /** The place of the mount in hand, by a tap or a drag; -1: none. */
  private held = -1;
  /** Which spot the arrows are at. */
  private focus = 0;
  /** The last thing done, said until the next is begun. */
  private last: Card | null = null;

  constructor(private readonly deps: Pick<MetaDeps, 'hub'>) {}

  build(ctx: PanelCtx): void {
    const { hub } = this.deps, { size } = this.stable;
    hub.registry.get('mounts').begin();
    this.ctx = ctx;
    this.held = -1;
    this.last = null;
    this.cells = Array.from({ length: size }, (_, i) => new MountCell('', () => this.tapped(i)));
    this.posts = Array.from({ length: POSTS }, (_, p) => new MountCell(postName(p), () => this.tapped(size + p)));
    this.heading = el('h3', 'm-mounts-title');
    this.gives = el('div', 'm-mounts-gifts');
    this.note = el('p', 'm-hint');
    this.power = new CompareBlock([]);
    const card = el('div', 'm-mounts-card', this.heading, this.gives, this.note, this.power.el);
    card.setAttribute('aria-live', 'polite');
    const root = el(
      'div', 'm-mounts',
      el('div', 'm-mounts-side', el('div', 'm-mounts-team', ...this.posts.map((c) => c.el)), card),
      el('div', 'm-mounts-grid', ...this.cells.map((c) => c.el)),
    );
    this.board = new DragBoard(root, ctx.body, [...this.cells, ...this.posts].map((c) => c.el), this);
    this.nests = new MetaButton({ label: M('mounts.nests'), kind: 'wood', icon: 'rw_egg', onTap: () => ctx.open('mounts.eggs') });
    this.best = new MetaButton({ label: M('mounts.best'), onTap: () => this.takeBest() });
    ctx.body.append(root);
    ctx.foot.append(this.nests.el, this.best.el);
    this.rove(this.stable.taken[0] ?? 0);
    this.draw();

    const { bus } = hub, again = (): void => {
      // the save may be another one now (a cloud save come late): what was in hand is not in it
      this.board.stop();
      this.held = -1;
      this.last = null;
      this.draw();
    };
    this.subs.on(bus, ['open', 'hatched'], again).on(bus, ['grant', 'spend'], () => this.draw());
    window.addEventListener('keydown', this.key, true);
    this.subs.add(() => window.removeEventListener('keydown', this.key, true));
    this.subs.add(SecondClock.page.each(() => this.foot())); // an egg's time may end while this is up
  }

  drop(): void {
    this.board.stop();
    this.subs.drop();
  }

  // ---------------- dragging ----------------

  lift(spot: number): HTMLElement | null {
    const place = this.placeOf(spot), m = this.stable.at(place);
    if (!m) return null;
    this.held = place;
    this.last = null;
    this.draw();
    this.spot(spot).classList.add('lifted');
    return MountCell.ghost(m);
  }

  over(from: number, to: number): void {
    this.each((e, i) => e.classList.toggle('over', i === to));
    const deed = to < 0 ? null : this.deed(from, to);
    this.say(deed ? this.foretold(deed) : this.inHand());
  }

  land(from: number, to: number): boolean {
    const deed = this.deed(from, to);
    return !!deed && this.run(deed);
  }

  done(): void {
    this.held = -1;
    this.each((e) => e.classList.remove('over', 'lifted'));
    this.draw();
  }

  // ---------------- taps and keys ----------------

  private tapped(spot: number): void {
    if (!this.board.clicked) return;
    this.rove(spot);
    const { size } = this.stable, place = this.placeOf(spot), { held } = this, m = this.stable.at(place);
    this.last = null;
    if (held < 0 || held === place) {
      this.held = held < 0 && m ? place : -1;
      if (this.held >= 0) this.ctx.sound('tap');
      return this.draw();
    }
    const deed = this.deed(held, spot);
    if (spot < size && deed?.k === 'bring' && deed.what === 'swapped') {
      this.held = place;
      this.ctx.sound('tap');
      return this.draw();
    }
    this.held = -1;
    if (deed) this.run(deed);
    this.draw();
  }

  /** The arrows on the board; what else a key does is the shell's (ui/MetaKeys.ts). */
  private readonly key = (e: KeyboardEvent): void => {
    const step = STEP[e.code], { size } = this.stable;
    const at = [...this.cells, ...this.posts].findIndex((c) => c.el === e.target);
    if (!step || at < 0) return;
    e.preventDefault();
    const [dx, dy] = step, x = at % COLUMNS, y = Math.floor(at / COLUMNS);
    let to: number;
    if (at >= size) to = dy ? (dy > 0 ? at - size : at) : size + within(at - size + dx, POSTS - 1);
    else if (dy < 0 && y === 0) to = size + Math.min(POSTS - 1, x);
    else to = within(y + dy, size / COLUMNS - 1) * COLUMNS + within(x + dx, COLUMNS - 1);
    this.rove(to);
    this.spot(to).focus();
  };

  /** The one spot Tab stops at: the board is one stop, the arrows go on from there. */
  private rove(spot: number): void {
    this.focus = spot;
    this.each((e, i) => void (e.tabIndex = i === this.focus ? 0 : -1));
  }

  private takeBest(): void {
    const was = this.deps.hub.power();
    this.held = -1;
    if (!this.deps.hub.registry.get('mounts').rideBest()) return;
    this.ctx.sound('build');
    this.last = { ...this.team(), power: was, after: this.deps.hub.power() };
    this.posts.forEach((c) => this.hop(c.el));
    this.draw();
  }

  // ---------------- what is done ----------------

  /** What bringing the mount of one spot to another comes to; null: nothing. */
  private deed(from: number, to: number): Deed | null {
    const { stable } = this, { size } = stable, a = this.placeOf(from), b = this.placeOf(to);
    if (to >= size) return a === b ? null : { k: 'ride', place: a, post: to - size };
    // from a post onto the grid: that one is to ride there instead
    if (from >= size) return a === b || !stable.at(b) ? null : { k: 'ride', place: b, post: from - size };
    const what = stable.drop(a, b);
    return what === 'none' ? null : { k: 'bring', from: a, to: b, what };
  }

  /** The card before it is done, with the power there would be. */
  private foretold(deed: Deed): Card {
    const { hub } = this.deps, now = hub.power();
    if (deed.k === 'bring' && deed.what !== 'merged') {
      const m = this.stable.at(deed.from)!, note = deed.what === 'top' ? M('mounts.top', { n: E.gradeMax }) : deed.what === 'swapped' ? M('mounts.swap') : M('mounts.move');
      return { ...this.about(m, deed.from), note, power: now };
    }
    const then = hub.trial((meta) => {
      const s = new Stable(meta.mounts);
      if (deed.k === 'bring') s.bring(deed.from, deed.to);
      else s.ride(deed.place, deed.post);
    });
    const place = deed.k === 'bring' ? deed.to : deed.place, stable = new Stable(then.meta.mounts);
    return { ...this.about(stable.at(place)!, place, stable), power: now, after: hub.power(then) };
  }

  private run(deed: Deed): boolean {
    const mounts = this.deps.hub.registry.get('mounts'), card = this.foretold(deed), { ctx } = this;
    if (deed.k === 'bring' && deed.what === 'top') {
      ctx.sound('error');
      ctx.toast(M('mounts.top', { n: E.gradeMax }), 'in_mounts');
      return false;
    }
    if (deed.k === 'ride' ? !mounts.ride(deed.place, deed.post) : mounts.bring(deed.from, deed.to) === 'none') return false;
    const merged = deed.k === 'bring' && deed.what === 'merged';
    ctx.sound(merged ? 'build' : 'tap');
    this.last = card;
    if (merged) this.rove(deed.to);
    this.hop(this.spot(deed.k === 'ride' ? this.stable.size + deed.post : deed.to));
    return true;
  }

  // ---------------- drawing ----------------

  private draw(): void {
    const { stable, held } = this, posts = stable.team(), m = stable.at(held);
    const look = (place: number, post: boolean) => ({
      on: held >= 0 && place === held,
      mate: held >= 0 && place !== held && !!m && stable.drop(held, place) === 'merged' && !post,
      rides: !post && posts.includes(place),
    });
    this.cells.forEach((c, i) => c.set(stable.at(i), look(i, false)));
    this.posts.forEach((c, p) => c.set(stable.at(posts[p]!), look(posts[p]!, true)));
    this.say(this.last ?? (m ? this.inHand() : this.team()));
    this.foot();
  }

  private foot(): void {
    const { hub } = this.deps, open = hub.gate.open('mounts'), { atBest } = this.stable;
    this.nests.set({ dot: open && hub.registry.get('mounts').waiting() > 0 });
    this.best.set({ off: !open || atBest });
  }

  private say({ title, gifts: given, note, power, after }: Card): void {
    text(this.heading, title);
    fill(this.gives, ...given);
    text(this.note, note);
    this.power.set([{ label: M('ui.power'), icon: 'st_power', now: String(power), after: after === undefined ? undefined : String(after) }]);
    this.power.el.classList.toggle('down', after !== undefined && after < power);
  }

  /** Nothing in hand: what the three give together, and what there is to do. */
  private team(): Card {
    const { stable } = this, { taken } = stable;
    // with nothing but the highest grade there is nothing to merge, full grid or not (D713)
    const top = taken.every((p) => stable.at(p)!.grade >= E.gradeMax);
    const note = !taken.length ? M('mounts.none') : top ? M('mounts.top', { n: E.gradeMax }) : M(stable.room < 0 ? 'mounts.full' : 'mounts.hint');
    return { title: M('mounts.team'), gifts: gifts(teamBonus(stable.team().map((p) => stable.at(p))), false), note, power: this.deps.hub.power() };
  }

  private inHand(): Card {
    const m = this.stable.at(this.held);
    return m ? { ...this.about(m, this.held), power: this.deps.hub.power() } : this.team();
  }

  /** One mount: what it gives where it rides, or would give as the main one. */
  private about(m: Mount, place: number, stable = this.stable): Omit<Card, 'power'> {
    const post = stable.team().indexOf(place);
    return { title: mountTitle(m), gifts: gifts(bonusOf(m, Math.max(0, post)), true), note: post < 0 ? M('mounts.idle') : postName(post) };
  }

  private hop(e: HTMLElement): void {
    e.classList.remove('hop');
    void e.offsetWidth; // so that a second one in a row hops again
    e.classList.add('hop');
  }

  private get stable(): Stable {
    return this.deps.hub.registry.get('mounts').stable();
  }

  /** The place on the grid a spot stands for: itself, or the one of the mount at that post. */
  private placeOf(spot: number): number {
    const { stable } = this;
    return spot < stable.size ? spot : (stable.team()[spot - stable.size] ?? -1);
  }

  private spot(i: number): HTMLElement {
    return (this.cells[i] ?? this.posts[i - this.cells.length]!).el;
  }

  private each(f: (e: HTMLElement, i: number) => void): void {
    [...this.cells, ...this.posts].forEach((c, i) => f(c.el, i));
  }
}

const within = (v: number, max: number): number => Math.max(0, Math.min(max, v));
