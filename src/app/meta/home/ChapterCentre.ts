// The campaign as the middle of the battle page: the chapter's name, its seven stages as beads, its
// stars. A tap opens the chapter map. The chapter's own picture is the board behind it.

import { CHAPTERS, chapterStars, GOAL_WIN, nextStage, STAGES_PER_CHAPTER, stageLabel } from '../../campaign';
import { T } from '../../../shared/i18n';
import type { MetaHub } from '../core/metaHub';
import { el, fill, tap } from '../ui/el';
import type { ButtonOpts } from '../ui/MetaButton';
import { M } from '../ui/MetaLang';
import type { HomeCentre } from './HomeCentre';
import type { HomeDoor } from './HomeDoor';

export class ChapterCentre implements HomeCentre {
  readonly el: HTMLButtonElement;

  constructor(private readonly hub: Pick<MetaHub, 'save'>, private readonly door: Pick<HomeDoor, 'map' | 'play'>) {
    this.el = tap('m-tapOn m-home-plaque', () => door.map());
    this.draw();
  }

  draw(): void {
    const { stages } = this.hub.save, next = nextStage(stages), ch = Math.floor(next / STAGES_PER_CHAPTER);
    const beads = Array.from({ length: STAGES_PER_CHAPTER }, (_, i) => {
      const id = ch * STAGES_PER_CHAPTER + i, won = ((stages[id] ?? 0) & GOAL_WIN) !== 0;
      return el('i', `${won ? 'won' : ''}${id === next ? ' now' : ''}${i === STAGES_PER_CHAPTER - 1 ? ' boss' : ''}`.trim());
    });
    fill(
      this.el,
      el('b', 'm-home-chapter', T('chapterN', { n: ch + 1, name: T(`ch_${CHAPTERS[ch]!.key}`) })),
      el('span', 'm-home-beads', ...beads),
      el('span', 'm-home-stars', el('i', 'star', '★'), ` ${chapterStars(stages, ch)}/${STAGES_PER_CHAPTER * 3}`),
    );
    // the beads are a picture; the name says where the campaign stands
    this.el.setAttribute('aria-label', `${T('campaign')}: ${this.el.firstElementChild!.textContent}, ${stageLabel(next)}`);
  }

  main(): ButtonOpts {
    const { save } = this.hub;
    const label = save.tutorialDone ? M('home.continue', { s: stageLabel(nextStage(save.stages)) }) : T('play');
    return { label, onTap: () => this.door.play() };
  }

  second(): null {
    return null;
  }
}
