// What opened to the player since the home was last up, and the commander's levels (D649).
import { expect, it } from 'vitest';
import { metaRig } from '../../../test/metaRig';
import { xpAt } from '../core/economy/commander';
import { GateTele } from './GateTele';
import { played } from './test/homeRig';

const rig = (save = played(1), level = 5) => {
  const r = metaRig({ level, save }), tele = new GateTele(r.hub), unlock = r.hear('unlock');
  tele.wire();
  r.hub.start();
  const said = () => r.sent.filter(([n]) => n === 'system_unlock').map(([, d]) => d.id);
  return { ...r, r, tele, unlock, said };
};

it('tells of what a win opened, once, and lets the game hear it', () => {
  const r = rig();
  r.tele.look();
  expect([r.said(), r.unlock]).toEqual([[], []]);
  r.save.stages[1] = r.save.stages[2] = 1;
  r.tele.look();
  r.tele.look();
  expect(r.said().sort()).toEqual(['city', 'idle', 'shop']);
  expect(r.unlock.map((e) => e.id).sort()).toEqual(['city', 'idle', 'shop']);
});

it('says nothing to a player who had it all before this version, nor of a save that comes in late', () => {
  const r = rig(played(20));
  r.tele.look();
  expect(r.said()).toEqual([]);
  r.save.meta.xp = xpAt(20);
  r.hub.reopen();
  r.tele.look();
  expect(r.said()).toEqual([]);
});

it('tells of the commander\'s levels', () => {
  const r = rig();
  r.hub.bus.emit('level', { lv: 4, was: 2 });
  expect(r.sent.filter(([n]) => n === 'commander_up')).toEqual([['commander_up', { lv: 4 }]]);
});
