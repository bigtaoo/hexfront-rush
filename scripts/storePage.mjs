// What storeShots.mjs runs inside the game's page (D322): window.__shop, a handle on the running
// game (window.Hexfront.game) that stops its clock and steps it a tick at a time, scouts a match
// for its moments, and points the camera. Kept apart from the driving script so each file is about
// one side of the protocol.

import { readFileSync } from 'node:fs';

/** The troops' keys, read from the rules (src/sim/rules.ts UNIT_KEYS) so a new troop is in the codex. */
export function unitKeys() {
  const src = readFileSync(new URL('../src/sim/rules.ts', import.meta.url), 'utf8');
  const m = /export const UNIT_KEYS = \[([^\]]*)\]/.exec(src);
  if (!m) throw new Error('UNIT_KEYS not found in src/sim/rules.ts');
  return [...m[1].matchAll(/'([a-z]+)'/g)].map((x) => x[1]);
}

/** The page's side, evaluated once the menu is up. */
export const PAGE_KIT = (healer) => `(() => {
  /** The healer's place in the codex's troops (its card first in the codex picture). */
  const HEALER = ${healer};
  const g = window.Hexfront.game;
  /** One frame at 30 a second: the sim's own rate, a tick a frame. */
  const STEP = 1000 / 30;
  /** The camera goes to a moment this many ticks before it (1.5 s: it glides there and settles). */
  const LEAD = 45;
  const PHASE_PLAY = 1;
  /** The opening picture this many ticks into the play (25 s: the first buildings are up). */
  const OPENING = 750;
  /** The moments' pictures at least this many ticks apart (10 s). */
  const APART = 300;
  /** The page's ticker, stepped by hand once frozen: its own time, STEP a frame. Every listener
   *  runs as in play (Game.frame behind the art gate, the late pages' GPU upload, the dev bars). */
  const clock = { at: 0, update: null };
  const frame = () => (clock.update ? clock.update((clock.at += STEP)) : g.frame({ deltaMS: STEP }));
  /** A frame of the game alone, nothing drawn: running on to a moment, ~20x quicker than frame(). */
  const step = () => g.frame({ deltaMS: STEP });
  /** A picture's frame: the "new troop" card (overlays.ts) taken down first, it covers the field. */
  const render = () => {
    const ov = g.renderer.overlays;
    if (ov && ov.card) {
      ov.card = null;
      ov.cardView.root.visible = false;
    }
    g.app.render();
  };
  const live = (e) => e.units.filter((u) => u.hp > 0);
  /** Two tiles' reach, in the sim's fixed point (from the map's own tile spacing). */
  const reach = (e) => {
    const t = e.tiles;
    let d = Infinity;
    for (let i = 1; i < Math.min(t.length, 40); i++) d = Math.min(d, Math.hypot(t[i].x - t[0].x, t[i].y - t[0].y) || Infinity);
    return 2 * d;
  };
  /** Troops with an enemy within reach of them, and where they stand on average. */
  const clash = (e, r) => {
    const us = live(e);
    let n = 0, x = 0, y = 0;
    for (const a of us) {
      if (us.some((b) => b.team !== a.team && Math.hypot(a.x - b.x, a.y - b.y) < r)) { n++; x += a.x; y += a.y; }
    }
    return n ? { n, x: Math.round(x / n), y: Math.round(y / n) } : { n: 0, x: 0, y: 0 };
  };
  /** Troops within reach of a point. */
  const near = (e, x, y, r) => live(e).filter((u) => Math.hypot(u.x - x, u.y - y) < r).length;
  const aim = (at) => {
    const cam = g.renderer.cam;
    cam.camGoal = at ? cam.view(at.x, at.y) : null;
  };
  const kit = {
    /** Every atlas page in (the late ones come in behind the menu). */
    artIn() {
      const got = performance.getEntriesByType('resource').filter((r) => /atlas-\\d/.test(r.name) && r.responseEnd > 0);
      return new Set(got.map((r) => r.name)).size >= 3;
    },
    freeze() {
      const tk = g.app.ticker;
      tk.stop();
      // the page's own frame loop (view/qualityRuntime.ts) drives the ticker by hand at the wall
      // clock: with it running, a slow screenshot lets the match run on between two frames. Its
      // calls go nowhere from here on; ours carry the ticker's time on by STEP each.
      clock.update = tk.update.bind(tk);
      clock.at = Math.max(0, tk.lastTime);
      tk.update = () => {};
      // a desktop browser's scroll bars, which a phone does not draw, off the pictures
      const css = document.createElement('style');
      css.textContent = '*::-webkit-scrollbar{display:none}*{scrollbar-width:none}';
      document.head.appendChild(css);
      for (let i = 0; i < 10; i++) frame();
      render();
    },
    frames(n) {
      for (let i = 0; i < n; i++) frame();
      render();
      return g.state;
    },
    /** A quick match on the URL's seed, both sides on autoplay. */
    begin() {
      g.onTick = null;
      g.beginMatch({ kind: 'quick' });
      frame();
      render();
      return g.state;
    },
    /** One tick on (or one frame, once the match is decided); false once the match is over. */
    tickOnce() {
      const t = g.eng.tick;
      for (let i = 0; i < 3 && g.eng.tick === t && !g.eng.result; i++) frame();
      if (g.eng.result) frame();
      render();
      return g.state === 'match';
    },
    /** On to tick \`tick\`, the camera sent to \`at\` LEAD ticks before it (lead -1: back to its own). */
    toTick(tick, at, lead = LEAD) {
      if (lead < 0) aim(null);
      let aimed = lead < 0 || !at;
      for (let i = 0; i < 40000 && g.eng.tick < tick && g.state === 'match'; i++) {
        if (!aimed && g.eng.tick >= tick - lead) { aim(at); aimed = true; }
        step();
      }
      if (!aimed) aim(at);
      frame();
      render();
      return g.eng.tick;
    },
    /** On to the result screen. */
    toEnd() {
      for (let i = 0; i < 40000 && g.state === 'match'; i++) step();
      for (let i = 0; i < 30; i++) frame();
      render();
      return g.state;
    },
    /** The menu's codex, every entry lit (the save the page opened on). */
    codex() {
      g.toMenu();
      for (let i = 0; i < 30; i++) frame();
      document.getElementById('codexBtn').click();
      for (let i = 0; i < 30; i++) frame();
      // the new troops at the top: the healer's card, the breaker's below it
      const grid = document.getElementById('codexGrid');
      const card = grid && grid.children[HEALER];
      if (card) grid.scrollTop += card.getBoundingClientRect().top - grid.getBoundingClientRect().top - 8;
      render();
      return g.state;
    },
    /** Plays the match out and notes its moments (ticks, and where in the sim's fixed point). */
    scout() {
      const s = { start: -1, heals: [], rams: [], crowd: [], last: null };
      let r = 0;
      kit.begin();
      g.onTick = (e) => {
        if (!r) r = reach(e);
        if (s.start < 0 && e.phase === PHASE_PLAY) s.start = e.tick;
        for (const ev of e.events) {
          // the last blow on a building: since D343 a match ends where the last one falls
          if (ev.kind === 'bld' && typeof ev.x === 'number') s.last = { x: ev.x, y: ev.y };
          if (ev.type === 'heal') s.heals.push({ tick: e.tick, x: ev.sx, y: ev.sy, n: near(e, ev.sx, ev.sy, 1.5 * r), team: ev.team });
          if (ev.type === 'melee' && ev.unit === 'breaker' && ev.kind === 'bld') s.rams.push({ tick: e.tick, x: ev.x, y: ev.y, n: near(e, ev.x, ev.y, 1.5 * r), team: ev.team });
        }
        if (e.tick % 10 === 0) s.crowd.push({ tick: e.tick, ...clash(e, r) });
      };
      for (let i = 0; i < 40000 && g.state === 'match' && !g.eng.result; i++) step();
      g.onTick = null;
      const end = g.eng.tick;
      const res = g.eng.result;
      const loser = res ? (res.winner === 1 ? 2 : 1) : 0;
      const castle = g.eng.blds.find((b) => b.type === 'base' && b.team === loser) || g.eng.blds.find((b) => b.type === 'base');
      const span = end - s.start;
      // each moment from the first two thirds of the play (the board still readable, not yet
      // crowded to the cap), the most troops around it, and the three apart from each other
      const inPlay = (c) => c.tick > s.start + span * 0.15 && c.tick < s.start + span * 0.65;
      const apart = (c, taken) => taken.every((t) => !t || Math.abs(c.tick - t.tick) > APART);
      const best = (list, taken) => {
        const ok = list.filter((c) => apart(c, taken));
        const pick = (l) => l.reduce((a, b) => (b.n > a.n ? b : a), l[0]) || null;
        return pick(ok.filter(inPlay)) || pick(ok) || pick(list);
      };
      // the player's own healer and ram (blue): the store shows the side the player will hold
      const ours = (c) => c.team === 1;
      const ram = best(s.rams.filter(ours), []);
      const heal = best(s.heals.filter(ours), [ram]);
      const front = best(s.crowd, [ram, heal]) || { tick: Math.round(s.start + span / 2), x: 0, y: 0, n: 0 };
      return {
        opening: s.start + OPENING,
        front,
        heal,
        ram,
        end,
        endAt: s.last || (castle ? { x: castle.x, y: castle.y } : null),
        winner: res ? res.winner : 0,
        heals: s.heals.length,
        rams: s.rams.length,
      };
    },
  };
  window.__shop = kit;
  return true;
})()`;
