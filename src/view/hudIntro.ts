// The top bar's first-match labels (ui-fix B): a badge is a coloured disc with a number on it and
// the tug bar two numbers on a strip, and nothing said what either counted. The icons on them
// (hudTop.ts: a helmet chip on each badge, a tile with a pennant at each end of the bar) say it from
// then on; the first time a match is played they also get a word each, hung under the rail for a
// few seconds of play, and never again.
//
// Whether they have been seen is the save's to keep (app side): it sets `hudIntro.seen` from the
// save before the match and `hudIntro.onSeen` to write it back (introSeen.ts). Until it does, the flag lives in
// memory and the labels come back once per page load.

import { T } from '../shared/i18n';
import { introAlpha, introVeil, INTRO_S, type TopLayout } from './hudFx';
import { DrawSig } from './drawSig';
import { HUD_MIN_PX, liveGraphics } from './pen';
import { hudIntro } from './introSeen';
import type { Slots } from './hudTop';

export { hudIntro };

/** The pill a label sits on: dark, so it reads over any board. */
const PILL = 'rgba(20,11,4,0.86)', PILL_RIM = 'rgba(243,214,164,0.55)';
const KEYS = ['introA', 'introB', 'introL'] as const;
/** The room the overview button takes at the right-hand edge under the rail (overview.ts: a 22 px
 *  disc 10 px in, with its shadow, and 4 px of air): the right badge's label stays left of it. */
export const OVERVIEW_CLEAR = 60;

export class IntroTags {
  private age = 0;
  /** 0..1: how far the labels stand out from under the card popup. It hangs under the bar right
   *  where they do, and the first barracks of the first match rolls it about five seconds in, so
   *  it hid them for most of their only showing; now they fade under it and keep their seconds. */
  private veil = 1;
  /** The pills, on their own so they are redrawn only while they fade or move (drawSig.ts): after
   *  the first match they are never drawn again, and an empty context is never rebuilt. */
  private pills = liveGraphics();
  private sig = new DrawSig();
  /** Each pill's x, width and notch x as last worked out (three per pill). */
  private at = new Float64Array(KEYS.length * 3);
  /** What the top bar adds to its root (over the bar, under the land marks). */
  readonly g = this.pills.g;

  /** A new match: the labels start over (unless they have been seen). */
  reset(): void {
    this.age = 0;
    this.veil = 1;
  }

  /** Ages the labels by the frame's dt while the match is in play, and draws them under a rail
   *  `top` tall. Paused (dt 0) they hold. `right` is how far in from the right-hand edge the
   *  right badge's label must stop (OVERVIEW_CLEAR while the overview button is up). While
   *  `covered` (the card popup is up) they fade out and their time stands still. */
  draw(s: Slots, L: TopLayout, W: number, top: number, dt: number, playing: boolean, right = 4, covered = false): void {
    let a = 0;
    if (!hudIntro.seen && playing) {
      this.veil = introVeil(this.veil, dt, covered);
      if (!covered) this.age += Math.max(0, dt);
      a = introAlpha(this.age) * this.veil;
      if (this.age >= INTRO_S) {
        hudIntro.seen = true;
        hudIntro.onSeen?.();
      }
    }
    const show = a > 0.01;
    if (!show) {
      for (const key of KEYS) s.text(key, '', 0, 0, { size: HUD_MIN_PX, color: '#f6e7cf' }, false);
      if (this.sig.start().add(0).changed()) this.pills.p.clear();
      return;
    }
    const size = Math.max(HUD_MIN_PX, top * 0.24);
    const y = top + 6 + size * 0.85, h = size * 1.7;
    const troops = T('hudTroops'), at = this.at;
    const sig = this.sig.start().add(a).add(y).add(size);
    KEYS.forEach((key, i) => {
      const x0 = i === 0 ? L.la : i === 1 ? L.ra : L.bar.x + L.bar.w / 2;
      const t = s.text(key, i < 2 ? troops : T('hudLand'), x0, y, { size, color: '#f6e7cf', weight: 800 });
      t.scale.set(1);
      const w = t.width + size * 1.1;
      // kept whole on screen: under a badge at the edge the pill would hang off it
      // (and the right badge's clear of the overview button under it)
      const x = Math.max(4 + w / 2, Math.min(W - (i === 1 ? right : 4) - w / 2, x0));
      t.position.set(x, y);
      t.alpha = a;
      // a little notch pointing up at what it names
      const nx = Math.max(x - w / 2 + h / 2, Math.min(x + w / 2 - h / 2, x0));
      at[i * 3] = x;
      at[i * 3 + 1] = w;
      at[i * 3 + 2] = nx;
      sig.add(x).add(w).add(nx);
    });
    if (!sig.changed()) return;
    const p = this.pills.p.clear();
    p.a = a;
    for (let i = 0; i < KEYS.length; i++) {
      const x = at[i * 3]!, w = at[i * 3 + 1]!, nx = at[i * 3 + 2]!;
      p.rrect(x - w / 2, y - h / 2, w, h, h / 2, PILL, PILL_RIM, 1.2);
      p.poly([nx - size * 0.35, y - h / 2 + 0.5, nx + size * 0.35, y - h / 2 + 0.5, nx, y - h / 2 - size * 0.4], PILL);
    }
    p.a = 1;
  }
}
