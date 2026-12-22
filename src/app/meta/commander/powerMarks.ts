// The recommended power on the campaign's screens (campaignUi.ts): a number under each stage of the
// chapter map, the player's own over them, and a line in the brief with both. Nothing is coloured as
// a warning: a power below the recommended one is a harder match, not a lost one. Their look is in
// commander.css, which comes with the meta screens, as their words do: without them, or with no power
// to compare (`mine` 0: the meta game is off), nothing is shown and the screens are what they were.

import { el } from '../ui/el';
import { M } from '../ui/MetaLang';
import { stagePower } from './stagePower';

const says = (key: 'commander.rec' | 'commander.mine', n: number): string => M(key, { n });
const on = (mine: number): boolean => mine > 0 && says('commander.rec', mine) !== 'commander.rec';

/** The stage's number on its button, dimmed once the player's power is there, and after the stage's
 *  own name for a screen reader. */
export function markStage(b: HTMLElement, id: number, hard: boolean, mine: number): void {
  if (!on(mine)) return;
  const n = stagePower(id, hard);
  b.append(el('span', `m-commander-pw${mine >= n ? ' met' : ''}`, String(n)));
  b.setAttribute('aria-label', `${b.getAttribute('aria-label') ?? ''}, ${says('commander.rec', n)}`);
}

/** Puts `line` right after `after`, in place of the one an earlier showing left there. */
function place(after: HTMLElement, line: HTMLElement | null): void {
  const next = after.nextElementSibling;
  if (next?.classList.contains('m-commander-line')) next.remove();
  if (line) after.parentElement!.insertBefore(line, after.nextElementSibling);
}

const yours = (mine: number): HTMLElement => el('span', '', says('commander.mine', mine));

/** The chapter map's line: the player's power. */
export function placeMine(after: HTMLElement, mine: number): void {
  place(after, on(mine) ? el('div', 'm-commander-line', yours(mine)) : null);
}

/** The brief's: the stage's power and the player's; none for a match that is no stage (`id` null). */
export function placeBoth(after: HTMLElement, id: number | null, hard: boolean, mine: number): void {
  place(after, id !== null && on(mine) ? el('div', 'm-commander-line', el('b', '', says('commander.rec', stagePower(id, hard))), yours(mine)) : null);
}
