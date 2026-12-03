// The castle hit while the camera is somewhere else: a red glow on the field's edge facing it,
// with a chevron pointing at it (alerts.ts has the why, the field's edges and the curve).

import { FillGradient } from 'pixi.js';
import { CASTLE_CUE_GAP, EDGE_LIFE, edgeLook, edgePoint, edgeRelit, onField } from './alerts';
import type { Camera } from './camera';
import type { Frame } from './frame';
import { liveGraphics } from './pen';

export class CastleEdge {
  private live = liveGraphics();
  readonly root = this.live.g;
  /** The glow's radial fill, made at the first glow and kept. */
  private fill: FillGradient | null = null;
  private t = EDGE_LIFE;
  /** The castle, view units (the camera may pan while it glows). */
  private at: { x: number; y: number } | null = null;
  private cueAt = -Infinity;

  /** A hit on the local castle at view point (x, y). Glows if the castle is off the field; returns
   *  whether the cue may sound (off the field and CASTLE_CUE_GAP since the last). `now`: real
   *  seconds (renderer.ts wallTime), so a fast replay's siege does not beep on and on. */
  hit(cam: Camera, x: number, y: number, now: number): boolean {
    const s = cam.worldToScreen(x, y);
    if (onField(cam, s.x, s.y, -cam.scale * 0.3)) return false;
    this.at = { x, y };
    this.t = edgeRelit(this.t);
    if (now - this.cueAt < CASTLE_CUE_GAP) return false;
    this.cueAt = now;
    return true;
  }

  reset(): void {
    this.t = EDGE_LIFE;
    this.at = null;
    this.live.p.clear();
  }

  draw(f: Frame): void {
    const p = this.live.p.clear();
    this.t += f.dt;
    const k = edgeLook(this.t);
    if (!this.at || k <= 0 || f.ui.covered || f.ui.demo) return;
    const cam = f.cam;
    const s = cam.worldToScreen(this.at.x, this.at.y);
    // the camera came round to it: the castle is in sight and says it all itself
    if (onField(cam, s.x, s.y, -cam.scale * 0.3)) {
      this.t = Math.max(this.t, EDGE_LIFE - 0.15);
      return;
    }
    const e = edgePoint(cam, s.x, s.y);
    const R = Math.max(70, Math.min(cam.W, cam.H - cam.hudTop - cam.hudBot) * 0.3);
    p.a = k;
    p.ellipse(e.x, e.y, R, R * 0.8, this.glow());
    // a chevron a little in from the edge, pointing at the castle
    const c = edgePoint(cam, s.x, s.y, 22);
    const ca = Math.cos(e.a), sa = Math.sin(e.a), z = 9;
    const tip = [c.x + ca * z, c.y + sa * z];
    const l = [c.x - ca * z + sa * z * 1.1, c.y - sa * z - ca * z * 1.1];
    const r = [c.x - ca * z - sa * z * 1.1, c.y - sa * z + ca * z * 1.1];
    p.line([l[0]!, l[1]!, tip[0]!, tip[1]!, r[0]!, r[1]!], 'rgba(0,0,0,0.35)', 6, 'round');
    p.line([l[0]!, l[1]!, tip[0]!, tip[1]!, r[0]!, r[1]!], '#fecaca', 3.5, 'round');
    p.a = 1;
  }

  destroy(): void {
    this.live.g.destroy();
    this.fill?.destroy();
  }

  private glow(): FillGradient {
    return (this.fill ??= new FillGradient({
      type: 'radial',
      center: { x: 0.5, y: 0.5 },
      innerRadius: 0,
      outerCenter: { x: 0.5, y: 0.5 },
      outerRadius: 0.5,
      colorStops: [
        { offset: 0, color: 'rgba(239,68,68,0.62)' },
        { offset: 0.45, color: 'rgba(220,38,38,0.3)' },
        { offset: 1, color: 'rgba(185,28,28,0)' },
      ],
      textureSpace: 'local',
    }));
  }
}
