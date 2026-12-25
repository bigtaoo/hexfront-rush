// The buttons added with the pause menu: the pause (a solo match: resume, restart the stage, back
// to the menu), the music switch beside the sound one, the leaderboard's two tabs (stars, daily
// challenges won) and the achievements panel off the menu. Esc / P open and close the pause
// (controls.ts).

import { achProgress } from './achProgress';
import { ACHIEVEMENTS, achCount } from './achievements';
import { dayNumber } from './campaign';
import { updateMenu } from './campaignUi';
import { $, disarm, openPanel, refit, updateMuteIcon } from './dom';
import type { Game } from './game';
import { T } from '../shared/i18n';
import { MEDAL } from './result';
import type { Save } from './save';
import { SoundSwitch } from './soundSwitch';

/** The pause menu's buttons and the others that came with it, wired once at boot (`new PauseMenu(...)`). */
export class PauseMenu {
  constructor(g: Game, tap: () => void) {
    const S = g.sound;
    $('pauseBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      tap();
      g.pause.setUserPause(true);
    });
    $('pResume').addEventListener('click', () => {
      tap();
      g.pause.setUserPause(false);
    });
    // Restart and Menu throw the match away, so each asks for a second tap: the first one turns the
    // button into "Tap again to confirm" for a few seconds (a stray tap on a phone lost a whole match)
    armed(tap, 'pRestart', 'restart', () => {
      // the match left counts as quit; the new one starts the platform's gameplay again
      g.leaveSolo();
      g.uploads?.end();
      g.beginMatch();
    });
    armed(tap, 'pMenu', 'menu', () => {
      g.leaveSolo();
      g.toMenu();
    });

    $('musicBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      S.unlock();
      new SoundSwitch(() => g.save).toggleMusic();
      updateMuteIcon(g.save);
      S.applyMute();
      g.persist();
    });

    $('boardStars').addEventListener('click', () => {
      tap();
      g.openBoard('stars');
    });
    $('boardDaily').addEventListener('click', () => {
      tap();
      g.openBoard('daily');
    });

    $('achBtn').addEventListener('click', () => {
      tap();
      g.state = 'campaign';
      showAchievements(g.save);
      g.show('ach');
    });
    $('achBack').addEventListener('click', () => {
      tap();
      g.state = 'menu';
      g.show('menu');
      updateMenu(g.save, g.online.available());
    });
  }
}

/** How long a destructive pause button stays armed after its first tap (ms). */
const ARM_MS = 3000;

/** A button that acts on its second tap: the first one arms it (class "armed", its text asks for
 *  the second tap) until ARM_MS pass, another one is armed, or a panel changes (dom.ts disarm). */
function armed(tap: () => void, id: string, key: string, act: () => void): void {
  const el = $(id);
  let timer = 0;
  // the button's word changes under a fit made for the other one: "Zum Bestätigen erneut tippen"
  // is far wider than "Menü", so the pause card is fitted again for whichever it now says
  const say = (text: string) => {
    el.textContent = text;
    refit(openPanel());
  };
  el.addEventListener('click', () => {
    tap();
    clearTimeout(timer);
    if (!el.classList.contains('armed')) {
      // only one asks at a time: Menu armed after Restart puts Restart's word back
      disarm(el);
      el.classList.add('armed');
      say(T('sureTap'));
      timer = window.setTimeout(() => {
        el.classList.remove('armed');
        say(T(key));
      }, ARM_MS);
      return;
    }
    el.classList.remove('armed');
    say(T(key));
    act();
  });
}

/** The achievements panel: every one, lit when earned, with what it asks, and a locked one that is
 *  earned over many matches with how far along it is ("3/10", achProgress.ts). */
function showAchievements(save: Save): void {
  const bits = save.ach;
  // a lapsed streak counts nothing, as the menu's flame shows none
  const streak = save.streak > 0 && save.streakDay >= dayNumber(Date.now()) - 1 ? save.streak : 0;
  const facts = { stages: save.stages, hard: save.hard, streak };
  $('achSub').textContent = `${achCount(bits)}/${ACHIEVEMENTS.length}`;
  const grid = $('achGrid');
  grid.innerHTML = ACHIEVEMENTS.map((_, i) => `<div class="a${bits & (1 << i) ? ' on' : ''}">${MEDAL}<b></b><span></span></div>`).join('');
  grid.querySelectorAll<HTMLElement>('.a').forEach((el, i) => {
    const k = ACHIEVEMENTS[i]!;
    el.querySelector('b')!.textContent = T(`ach_${k}`);
    el.querySelector('span')!.textContent = T(`ach_${k}_d`);
    const p = bits & (1 << i) ? null : achProgress(k, facts);
    if (p) el.insertAdjacentHTML('beforeend', `<i class="prog">${p.have}/${p.need}</i>`);
  });
}
