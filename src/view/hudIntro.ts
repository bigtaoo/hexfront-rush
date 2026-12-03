// The top bar's first-match labels (ui-fix B): a badge is a coloured disc with a number on it and
// the tug bar two numbers on a strip, and nothing said what either counted. The icons on them
// (hudTop.ts: a helmet chip on each badge, a tile with a pennant at each end of the bar) say it from
// then on; the first time a match is played they also get a word each, hung under the rail for a
// few seconds of play, and never again.
//
// Whether they have been seen is the save's to keep (app side): it sets `hudIntro.seen` from the
// save before the match and `hudIntro.onSeen` to write it back. Until it does, the flag lives in
// memory and the labels come back once per page load.

import { T } from '../app/i18n';
import { introAlpha, INTRO_S, type TopLayout } from './hudFx';
import { HUD_MIN_PX, type Pen } from './pen';
import type { Slots } from './hudTop';

export const hudIntro = {
  seen: false,
  /** Called once, when the labels have had their time. */
  onSeen: null as (() => void) | null,
};

/** The pill a label sits on: dark, so it reads over any board. */
const PILL = 'rgba(20,11,4,0.86)', PILL_RIM = 'rgba(243,214,164,0.55)';
const KEYS = ['introA', 'introB', 'introL'] as const;
/** The room the overview button takes at the right-hand edge under the rail (overview.ts: a 22 px
 *  disc 10 px in, with its shadow, and 4 px of air): the right badge's label stays left of it. */
export const OVERVIEW_CLEAR = 60;

export class IntroTags {
  private age = 0;

  /** A new match: the labels start over (unless they have been seen). */
  reset(): void {
    this.age = 0;
  }

  /** Ages the labels by the frame's dt while the match is in play, and draws them on `p` under a
   *  rail `top` tall. Paused (dt 0) they hold. `right` is how far in from the right-hand edge the
   *  right badge's label must stop (OVERVIEW_CLEAR while the overview button is up). */
  draw(p: Pen, s: Slots, L: TopLayout, W: number, top: number, dt: number, playing: boolean, right = 4): void {
    let a = 0;
    if (!hudIntro.seen && playing) {
      this.age += Math.max(0, dt);
      a = introAlpha(this.age);
      if (this.age >= INTRO_S) {
        hudIntro.seen = true;
        hudIntro.onSeen?.();
      }
    }
    const show = a > 0.01;
    const size = Math.max(HUD_MIN_PX, top * 0.24);
    const y = top + 6 + size * 0.85;
    const troops = T('hudTroops');
    const spots: [string, number][] = [[troops, L.la], [troops, L.ra], [T('hudLand'), L.bar.x + L.bar.w / 2]];
    KEYS.forEach((key, i) => {
      const [txt, x0] = spots[i]!;
      const t = s.text(key, txt, x0, y, { size, color: '#f6e7cf', weight: 800 }, show);
      if (!show) return;
      t.scale.set(1);
      const w = t.width + size * 1.1, h = size * 1.7;
      // kept whole on screen: under a badge at the edge the pill would hang off it
      // (and the right badge's clear of the overview button under it)
      const x = Math.max(4 + w / 2, Math.min(W - (i === 1 ? right : 4) - w / 2, x0));
      t.position.set(x, y);
      t.alpha = a;
      p.a = a;
      p.rrect(x - w / 2, y - h / 2, w, h, h / 2, PILL, PILL_RIM, 1.2);
      // a little notch pointing up at what it names
      const nx = Math.max(x - w / 2 + h / 2, Math.min(x + w / 2 - h / 2, x0));
      p.poly([nx - size * 0.35, y - h / 2 + 0.5, nx + size * 0.35, y - h / 2 + 0.5, nx, y - h / 2 - size * 0.4], PILL);
      p.a = 1;
    });
  }
}
