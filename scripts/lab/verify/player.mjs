// The player of the walks: what runs in the page (as its source text, `PLAYER`). It plays with the
// player's own input, InputCollector.flipTile, the call a tap on a card ends in (controls.ts), and
// thinks like the built-in opponent (sim/ai.ts valueOf), with the tutorial's hand first where there
// is one. Nothing of the result is made up: the match runs to its own end, only the frames come
// quicker, one after another without waiting for the screen (Game.frame, 50 ms of match a call).

function install() {
  const COST = [50, 100, 50, 100, 200, 35], KIND = ['mine', 'tower', 'bar1', 'bar2', 'bar3', 'mystery'];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const game = () => window.Hexfront?.game;

  const cube = (c, r) => ({ x: c - (r - (r & 1)) / 2, z: r });
  const dist = (a, b) => {
    const p = cube(a.c, a.r), q = cube(b.c, b.r), dx = p.x - q.x, dz = p.z - q.z;
    return Math.max(Math.abs(dx), Math.abs(dz), Math.abs(dx + dz));
  };

  /** The card to flip now, -1 for none. `skill` 0..1: how often it thinks rather than takes any card. */
  function choose(g, skill) {
    const eng = g.eng, me = g.localTeam, T = eng.team[me], foe = 3 - me;
    const hint = g.tut?.target?.();
    if (hint) return eng.tiles.indexOf(hint);
    const s = eng.economy.standingOf(me), el = eng.elapsed(), can = [];
    for (let i = 0; i < eng.tiles.length; i++) if (T.offers[i] >= 0 && !eng.tiles[i].bld) can.push(i);
    if (Math.random() > skill) {
      const pay = can.filter((i) => COST[T.offers[i]] <= T.gold);
      return pay.length ? pay[Math.floor(Math.random() * pay.length)] : -1;
    }
    const flow = eng.remnants.goalField(me);
    let threat = 0;
    for (const u of eng.units) if (u.alive && u.team !== me && u.tile >= 0 && flow[u.tile] <= 5) threat++;
    const value = (oi) => {
      if (oi === 0) return s.mine < 3 ? 95 : s.mine < 6 ? (el < 3600 ? 80 : 55) : s.mine < 9 ? 35 : 15;
      if (oi === 1) return s.tower >= 5 ? 15 : 20 + 25 * threat;
      if (oi === 2) return s.barracks < 4 ? 75 : 50;
      return oi === 3 ? 85 : oi === 4 ? 140 : T.gold >= 200 ? 55 : 30;
    };
    const events = eng.tiles.filter((t) => t.event && t.owner !== foe);
    const lure = (t) => events.reduce((a, b) => a + ((d) => (d <= 1 ? 45 : d <= 3 ? (45 * (5 - d)) / 6 : 0))(dist(t, b)), 0);
    const rows = Math.max(...eng.tiles.map((t) => t.r));
    const all = can.map((i) => ({ i, oi: T.offers[i], v: value(T.offers[i]) + lure(eng.tiles[i]) }));
    const top = Math.max(0, ...all.filter((o) => COST[o.oi] <= T.gold + (o.v >= 120 && !threat ? 200 : 40)).map((o) => o.v));
    let best = -1, score = 0;
    for (const o of all) {
      if (COST[o.oi] > T.gold || (o.v < 25 && T.gold < 150) || o.v * 10 < top * 7) continue;
      const r = eng.tiles[o.i].r, fwd = me === 1 ? rows - r : r;
      const n = o.v * (100 + (o.oi === 0 ? 3 * (rows - fwd) : el > 1800 ? 4 * fwd : fwd));
      if (n > score) [best, score] = [o.i, n];
    }
    return best;
  }

  window.HexPlayer = {
    KIND,
    choose,
    /** Plays the match that is on to its results. Returns what came of it; `castle`: percent
     *  of its hp the player's castle ended with. */
    async play({ skill = 1, online = false, every = 10, until = Infinity } = {}) {
      const g = game(), eng = g.eng;
      const began = performance.now(), seen = { flips: 0 };
      let n = 0;
      while (g.state === 'match' && g.eng === eng) {
        if (eng.phase === 1 && n % every === 0) {
          const i = choose(g, skill);
          if (i >= 0) {
            g.collector.flipTile(i);
            seen.flips++;
          }
        }
        n++;
        if (eng.elapsed() >= until) return { ...seen, cut: true };
        if (online) {
          await wait(60);
          continue;
        }
        g.frame({ deltaMS: 50 });
        if (n % 60 === 0) await wait(0);
        if (performance.now() - began > 300000) throw new Error('the match does not end');
      }
      const r = eng.result, base = eng.remnants.castleOf(g.localTeam);
      return { ...seen, winner: r?.winner, reason: r?.reason, secs: Math.floor(eng.elapsed() / 30), castle: base ? Math.ceil((100 * base.hp) / base.maxhp) : 0, me: g.localTeam, won: r ? r.winner === g.localTeam || (r.winner === 0 && r.reason === 'time') : null };
    },
    /** The visible node a selector names, and what it says. */
    see(sel) {
      return [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility({ opacityProperty: false, visibilityProperty: true }) && !e.closest('[inert]'));
    },
    find(sel, says) {
      return this.see(sel).find((x) => !x.disabled && (!says || x.textContent.includes(says))) ?? null;
    },
    /** Where a finger would go down on `e`, and what lies over it there (null: nothing does). */
    at(e) {
      if (!e) return null;
      const seen = () => {
        const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        return { x, y, r, hit: document.elementFromPoint(x, y) };
      };
      let s = seen();
      if (!s.hit || !e.contains(s.hit)) {
        e.scrollIntoView({ block: 'nearest' });
        s = seen();
      }
      const over = s.hit && (e.contains(s.hit) || s.hit.contains(e)) ? null : s.hit;
      return { x: s.x, y: s.y, over: over && (over.closest('.m-home-say') ? 'guide' : `${over.tagName}#${over.id}.${over.className}`) };
    },
    save: () => JSON.parse(localStorage.getItem('hexfront_save')),
  };
}

export const PLAYER = `(${install})()`;
