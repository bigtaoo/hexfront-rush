// The pieces EliteScreens.ts puts into the campaign's screens. They stand in the game's own cards
// (index.html), so each carries its own `m-root` for the kit's colours.

import type { Reward } from '../core/reward';
import { el } from '../ui/el';
import { MetaButton } from '../ui/MetaButton';
import { M, metaLang } from '../ui/MetaLang';
import { RewardRow } from '../ui/RewardRow';
import { RewardTile } from '../ui/RewardTile';
import '../ui/kit.css';
import '../ui/parts.css';
import '../commander/commander.css';
import './elite.css';

export const ready = (): Promise<void> => metaLang.load();

const goods = (list: readonly Reward[], taken = false): HTMLElement => {
  const row = new RewardRow(list, { size: 's', state: taken ? 'taken' : 'plain' }).el;
  for (const c of ['m-root', 'm-elite-goods']) row.classList.add(c);
  return row;
};
const grow = (onGrow: () => void): HTMLElement =>
  el('div', 'm-root m-elite-grow', new MetaButton({ label: M('elite.grow'), kind: 'wood', size: 's', onTap: onGrow }).el);
/** Puts `line` right after `after`; what an earlier showing left there goes. */
function place(after: HTMLElement, cls: string, line: HTMLElement | null): void {
  const next = after.nextElementSibling;
  if (next?.classList.contains(cls)) next.remove();
  if (line) after.parentElement!.insertBefore(line, after.nextElementSibling);
}

/** The map without its line of the day. */
export function clear(grid: HTMLElement): void {
  place(grid, 'm-elite-day', null);
}

/** A stage's button: its power, dimmed once the player's is there (as commander/powerMarks.ts does),
 *  and the troop whose card it gives, pale while there is none to be had. */
export function stage(b: HTMLElement, power: number, mine: number, card: Reward, waits: boolean): void {
  const { el: tile } = new RewardTile(card, { size: 's' });
  tile.classList.add('m-elite-card');
  tile.classList.toggle('off', !waits);
  b.append(el('span', `m-commander-pw${mine >= power ? ' met' : ''}`, String(power)), el('span', 'm-root m-elite-corner', tile));
  b.setAttribute('aria-label', `${b.getAttribute('aria-label') ?? ''}, ${M('commander.rec', { n: power })}${waits ? `, ${tile.getAttribute('aria-label') ?? ''}` : ''}`);
}

/** Under the map: how its stages are opened (`open` false: none of this chapter is), or the day's
 *  repeat, waiting or had. Nothing before the first stage is won. */
export function day(grid: HTMLElement, open: boolean, waits: boolean, done: boolean): void {
  const says = !open ? M('elite.locked') : waits ? M('elite.again') : done ? M('elite.againDone') : '';
  place(grid, 'm-elite-day', says ? el('div', 'm-elite-day', says) : null);
}

/** The brief's two powers, and under them the way on where the player's is the lower. */
export function powers(after: HTMLElement, power: number, mine: number, onGrow: (() => void) | null): void {
  const weak = mine < power;
  place(after, 'm-commander-line', el('div', 'm-commander-line m-elite-powers',
    el('b', '', M('commander.rec', { n: power })), el('span', '', M('commander.mine', { n: mine })), weak && onGrow && grow(onGrow)));
}

/** What a goal of the brief pays, under its words. */
export function goal(li: HTMLElement, pays: readonly Reward[], paid: boolean): void {
  li.append(goods(pays, paid));
}

/** The day's repeat on a stage won before. */
export function again(goals: HTMLElement, pays: readonly Reward[]): void {
  goals.append(el('li', 'm-elite-again', M('elite.today'), goods(pays)));
}

/** After a loss: how far the player is from the stage's power, and the way on. */
export function lost(tip: HTMLElement, power: number, mine: number, onGrow: (() => void) | null): void {
  if (mine < power) tip.append(el('div', 'm-elite-short', M('elite.short', { n: power, m: mine })));
  if (onGrow) tip.append(grow(onGrow));
}
