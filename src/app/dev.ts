// Dev switches, read from the URL on local hosts only (a portal page never gets them):
//   ?autoplay  the blue side plays itself (no tutorial)
//   ?speed=4   the simulation runs 4x (at most 16x)
//   ?seed=123  every match uses this map/AI seed
//   ?meta=2    the meta game's phases up to this one are on, whatever the build's META_LEVEL (0: off),
//              and window.HexfrontMeta has its tools (meta/core/metaDev.ts)
//   ?upload    solo matches send their replays to the dev relay (replayUpload.ts), as a build does

import { META_LEVEL_MAX } from './meta/core/metaGate';

export interface DevSwitches {
  autoplay: boolean;
  speed: number;
  seed: number | null;
  upload: boolean;
  /** Left out: the build's own META_LEVEL. */
  meta?: number;
}

export const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])$/;

export function devSwitches(hostname: string, search: string): DevSwitches {
  const d: DevSwitches = { autoplay: false, speed: 1, seed: null, upload: false };
  if (!LOCAL_HOST.test(hostname)) return d;
  const q = new URLSearchParams(search);
  d.autoplay = q.has('autoplay');
  d.upload = q.has('upload');
  const sp = parseFloat(q.get('speed') ?? '');
  if (sp > 0) d.speed = Math.min(16, sp);
  const sd = parseInt(q.get('seed') ?? '', 10);
  if (Number.isFinite(sd)) d.seed = sd;
  const mt = parseInt(q.get('meta') ?? '', 10);
  if (Number.isFinite(mt)) d.meta = Math.max(0, Math.min(META_LEVEL_MAX, mt));
  return d;
}
