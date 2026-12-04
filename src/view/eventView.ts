// A map event's picture on its tile (split out of sprites.ts, one class to a file).

import { Container, Graphics, type Sprite } from 'pixi.js';
import { EVENT_LIST } from '../sim/rules';
import { artH, artSprite, atlas, TILE_FOOT } from './art';
import { dotCtx } from './gait';
import { Pen } from './pen';

/** A map event waiting on its tile. On free ground it stands full size; once the local team has a
 *  card on the tile it shrinks to a badge on the card's top right corner (sprites draw above the
 *  cards, so it never hides the card's price).
 *
 *  It stands in a pool of warm light (D167), not a dark shadow: the board is teal and green and the
 *  events' bodies are mid browns at about the ground's own brightness (1.2-1.5:1, the warband darker
 *  than the ground), so a shadow sank them into it. The pool, the sprites' straw plinth and their
 *  cream rim (tools/art3d/sprite.py) make the one warm, light patch on the board where a reward is. */
export class EventView {
  readonly root = new Container();
  private body: Sprite;
  private pool = new Graphics(EventView.poolCtx());
  private spark = new Graphics(dotCtx('rgba(255,250,225,0.95)'));
  private top: number;

  constructor(readonly ev: number) {
    const t = atlas.eventTex(EVENT_LIST[ev]!.key);
    this.body = artSprite(t, TILE_FOOT);
    this.top = TILE_FOOT - artH(t);
    this.pool.position.set(0, TILE_FOOT - 0.06);
    this.root.addChild(this.pool, this.body, this.spark);
  }

  /** The light pool: three soft gold rings, widest faintest, shared by every event. */
  private static poolCtx() {
    return Pen.shared('eventPool', (p) => {
      for (const [rx, a] of POOL) p.ellipse(0, 0, rx, rx * 0.42, `rgba(255,214,128,${a})`);
    });
  }

  update(i: number, time: number, vx: number, vy: number, badge: boolean): void {
    const bob = Math.sin(time * 3 + i) * 0.04 - 0.04;
    this.root.position.set(badge ? vx + 0.32 : vx, badge ? vy - 0.75 : vy + 0.01);
    this.root.scale.set(badge ? 0.5 : 1);
    this.root.zIndex = vy + 0.01;
    this.pool.visible = !badge;
    // it breathes slowly, out of step with the bob so the two do not read as one motion
    this.pool.alpha = 0.8 + 0.2 * Math.sin(time * 1.6 + i * 1.7);
    this.body.position.set(0, TILE_FOOT + bob);
    const sp = (Math.sin(time * 5 + i) + 1) / 2;
    this.spark.position.set(0.3, this.top + bob + 0.15);
    this.spark.scale.set(0.065 + sp * 0.05);
  }
}

/** The pool's rings [half-width, alpha], outermost first: the outer edge reaches the hex's sides. */
const POOL: readonly (readonly [number, number])[] = [[0.8, 0.12], [0.64, 0.14], [0.48, 0.18]];
