// When a guide shows and how it goes (D414). It never holds the player: a tap beside it does what it
// does without one, the back key takes the guide away and nothing else. One for each time the player
// comes to the home, so what opened together does not come as a queue; each is shown once ever.
//
// guide_show {key} and guide_end {key, how, ms} (D653) tell what each came to: `target`, the player
// took the thing it meant; `elsewhere`, a tap or a key past it, its words, another screen; `covered`,
// something came over the thing by itself, or it went.

import { UNIT_KEYS } from '../../../sim/rules';
import { STAGES_PER_CHAPTER } from '../../campaign';
import { backKey } from '../../panelKeys';
import type { MetaHub } from '../core/metaHub';
import type { SystemId } from '../core/systems';
import type { MetaShell } from '../ui/MetaShell';
import { PAGE_PANEL } from '../ui/panelList';
import { GuideMark } from './GuideMark';
import { GUIDE_STEPS, type GuideFacts, type GuideStep } from './guideSteps';

/** From coming to the home to the guide (ms): what comes over the page by itself comes first, and the
 *  results' "next" goes through the home in no time. */
export const ARRIVE_MS = 700;
/** From a page turned or a panel opened to the guide on it (ms): it has come in by then. */
export const TURN_MS = 400;
/** More than this many new at once for a player past the first chapter: they were there all along. Only
 *  the first is pointed out. */
const MANY = 3;
/** guide_show sent in one session, the ones that gave way and came again among them. */
export const MAX_GUIDES = 12;

type How = 'target' | 'elsewhere' | 'covered';

export class HomeGuide implements GuideFacts {
  private up: GuideMark | null = null;
  /** What the one that is up was noted down as. */
  private noted: string[] = [];
  /** Its key and since when it is up, for guide_end; null: none was told of. */
  private told: { key: string; since: number } | null = null;
  private shows = 0;
  /** The home's one guide for this time was shown. */
  private spent = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  readonly fresh = new Set<SystemId>();

  /** To be made before the shell is first up: on the window the first listener has the key first, and
   *  the shell's (MetaKeys) begins to listen as it comes up. */
  constructor(
    private readonly host: HTMLElement,
    private readonly shell: Pick<MetaShell, 'shown' | 'current'> & { readonly stack: Pick<MetaShell['stack'], 'top'> },
    readonly hub: MetaHub,
    private readonly steps: readonly GuideStep[] = GUIDE_STEPS,
  ) {
    hub.bus.on('unlock', ({ id }) => this.fresh.add(id as SystemId));
    window.addEventListener('keydown', this.key, true);
    window.addEventListener('pointerdown', this.tapped, true);
    window.addEventListener('resize', this.moved);
    host.addEventListener('scroll', this.moved, true);
  }

  /** The pages have come up. */
  arrive(): void {
    this.spent = false;
    this.later(ARRIVE_MS);
  }

  /** Another page. */
  turned(): void {
    this.drop('elsewhere');
    this.later(TURN_MS);
  }

  /** A panel came or went. One that came by itself lies over what the guide points at: the guide gives
   *  way, and as the player had no say in it, it may come again. */
  over(): void {
    if (!this.shell.shown) return;
    if (this.up && !this.up.place()) this.unsay();
    if (!this.up) this.later(TURN_MS);
  }

  /** The pages have gone. */
  leave(): void {
    this.drop('elsewhere');
    this.stop();
  }

  /** Something changed: a guide that is up keeps to its thing, one that has become due may come. */
  look(): void {
    if (this.up) this.moved();
    else if (this.timer === null) this.next();
  }

  /** A troop can be raised and the player was never shown where: the way on from the tutorial leads
   *  through the home (pageWiring.ts). */
  get lesson(): boolean {
    return !this.saw('home.units') && this.unit >= 0;
  }

  /** The militia where it can be: it is in every match from the first. */
  get unit(): number {
    const units = this.hub.registry.get('units');
    return this.hub.gate.open('units') ? UNIT_KEYS.findIndex((_, u) => units.ready(u)) : -1;
  }

  private next(): void {
    if (this.up || !this.shell.shown) return;
    const on = this.shell.stack.top?.id ?? PAGE_PANEL[this.shell.current], home = on === 'home';
    if (home && this.spent) return;
    const due = this.steps.filter((s) => s.on === on && !this.saw(s.key) && s.due(this));
    for (const step of due) {
      const mark = new GuideMark(this.host, () => step.find(this.host, this), () => step.say(), () => this.drop('elsewhere'));
      if (!mark.place()) {
        mark.remove();
        continue;
      }
      this.up = mark;
      this.spent ||= home;
      const hints = due.filter((s) => !s.sys && s !== step);
      const old = home && !step.sys && hints.length >= MANY && !!this.hub.save.stages[STAGES_PER_CHAPTER - 1];
      this.noted = [step, ...(old ? hints : [])].map((s) => s.key);
      for (const key of this.noted) this.hub.save.meta.seen[key] = 1;
      this.tell(step.key);
      return this.hub.persist();
    }
  }

  private unsay(): void {
    this.drop('covered');
    this.spent = false;
    for (const key of this.noted) delete this.hub.save.meta.seen[key];
    this.hub.persist();
  }

  private saw(key: string): boolean {
    return !!this.hub.save.meta.seen[key];
  }

  private later(ms: number): void {
    this.stop();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.next();
    }, ms);
  }

  private stop(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  private tell(key: string): void {
    if (this.shows >= MAX_GUIDES) return;
    this.shows++;
    this.told = { key, since: performance.now() };
    this.hub.track('guide_show', { key });
  }

  private drop(how: How): void {
    this.up?.remove();
    this.up = null;
    const { told } = this;
    this.told = null;
    if (told) this.hub.track('guide_end', { key: told.key, how, ms: Math.round(performance.now() - told.since) });
  }

  /** The tap or the key takes the thing the guide means. */
  private hits(e: Event): boolean {
    const key = (e as Partial<KeyboardEvent>).key;
    return !!this.up?.target?.contains(e.target as Node | null) && (key === undefined || key === 'Enter' || key === ' ');
  }

  private readonly moved = (): void => {
    if (this.up && !this.up.place()) this.drop('covered');
  };

  /** The tap goes on to what is under it, which may open a panel with a guide of its own. One on the
   *  words waits for its click: with them gone by then, it would press what they lay over. */
  private readonly tapped = (e: Event): void => {
    if (this.up?.holds(e.target)) return;
    this.drop(this.hits(e) ? 'target' : 'elsewhere');
    if (this.shell.shown) this.later(TURN_MS);
  };

  private readonly key = (e: KeyboardEvent): void => {
    if (this.up && e.code === backKey()) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return this.drop('elsewhere');
    }
    // Tab goes looking for the thing; any other key does what a tap does
    if (e.key !== 'Tab' && e.key !== 'Shift') this.tapped(e);
  };
}
