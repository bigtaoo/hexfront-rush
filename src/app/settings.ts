// The settings panel (the menu's gear): sound effects and music (one slider each: at 0 the sound is
// off, dragged up it is on again; a tap on its name switches it off and on), graphics (auto / high / saver: the
// frame governor's level range, view/quality.ts), vibration (only where the device has it,
// haptics.ts), the language (the platform's, or one of the thirteen, applied at once), reduced
// motion (view/motion.ts), and the replay sharing opt-in with its privacy link. Kept in the save.

import { motion } from '../view/motion';
import { levelRange, QUALITY_MODES, type DeviceInfo } from '../view/quality';
import type { QualityRuntime } from '../view/qualityRuntime';
import { updateMenu } from './campaignUi';
import { $, applyTexts, refit, updateMuteIcon } from './dom';
import type { Game } from './game';
import { haptics } from './haptics';
import { i18n, LANGS, loadLang, setLang, T } from '../shared/i18n';
import { BACK_ON, SoundSwitch } from './soundSwitch';

export function showQuality(q: number): void {
  for (const b of document.querySelectorAll<HTMLElement>('#optQuality .tab')) {
    const on = Number(b.dataset.q) === q;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', String(on));
  }
}

/** Each language by its own name, so a player who landed in a language they cannot read still
 *  finds theirs. */
export const LANG_NAMES: Readonly<Record<(typeof LANGS)[number], string>> = {
  en: 'English', zh: '中文', ru: 'Русский', es: 'Español', pt: 'Português', de: 'Deutsch', fr: 'Français',
  tr: 'Türkçe', ja: '日本語', ko: '한국어', it: 'Italiano', pl: 'Polski', id: 'Bahasa Indonesia',
};

/** The language a save asks for: its own pick, else the platform's first ('' in the save). */
export const langFor = (picked: string, platform: string | undefined): string => (picked || platform || 'en').slice(0, 2).toLowerCase();

/** What the picker shows as chosen: the save's pick, unless the language in use is another one
 *  (?lang= at the boot, for checking a translation), which it then shows, so "auto" is a change
 *  again and takes the platform's back. A platform language the game lacks is English, as i18n.ts set has it. */
export function pickerValue(picked: string, platform: string | undefined, inUse: string): string {
  const asked = langFor(picked, platform);
  const resolved = (LANGS as readonly string[]).includes(asked) ? asked : 'en';
  return resolved === inUse ? picked : inUse;
}

/** The picker's choices: the platform's own first (in the language in use), then the thirteen. */
function fillLangs(pick: HTMLSelectElement, picked: string): void {
  pick.replaceChildren(
    new Option(T('langAuto'), ''),
    ...LANGS.map((l) => new Option(LANG_NAMES[l], l)),
  );
  pick.value = picked;
}

/** The settings panel's controls, wired once at boot (`new SettingsPanel(...)`), each one kept in
 *  the save as it changes. */
export class SettingsPanel {
  /** The language picks made so far: only the latest one's table, once fetched, is applied. */
  private asked = 0;

  constructor(g: Game, quality: QualityRuntime, dev: DeviceInfo, tap: () => void) {
    const S = g.sound;
    const check = (id: string) => $<HTMLInputElement>(id);
    const pick = $<HTMLSelectElement>('optLang');
    const syncSound = () => {
      updateMuteIcon(g.save);
      S.applyMute();
      g.persist();
    };
    $('setBtn').addEventListener('click', () => {
      tap();
      check('optVib').checked = g.save.vibrate;
      check('optCalm').checked = g.save.calm;
      fillLangs(pick, pickerValue(g.save.lang, g.platform.languages()[0], i18n.lang));
      showQuality(g.save.quality);
      g.show('settings');
    });
    $('setBack').addEventListener('click', () => {
      tap();
      g.toMenu();
    });
    // the switch (hidden: its name is the label that taps it) and the slider are one control
    check('optSfx').addEventListener('change', (e) => {
      S.unlock();
      g.save.muted = !(e.target as HTMLInputElement).checked;
      if (!g.save.muted && !g.save.sfxVol) g.save.sfxVol = BACK_ON;
      syncSound();
      if (!g.save.muted) S.play('tap');
    });
    check('optMusic').addEventListener('change', (e) => {
      S.unlock();
      new SoundSwitch(() => g.save).setMusic((e.target as HTMLInputElement).checked);
      syncSound();
    });
    // the volume sliders: heard while dragged, kept on release (an effect plays then, to judge it by);
    // at 0 the sound is off, above it on
    const volume = (id: string, key: 'sfxVol' | 'musicVol', flag: 'muted' | 'musicOff') => {
      const el = check(id);
      el.addEventListener('input', () => {
        S.unlock();
        const v = Number(el.value);
        if (v > 0) g.save[key] = v;
        g.save[flag] = v === 0;
        // the music set by hand is no longer the corner speaker's to give back (soundSwitch.ts)
        if (flag === 'musicOff') g.save.musicHeld = false;
        updateMuteIcon(g.save);
        S.applyMute();
      });
      el.addEventListener('change', () => {
        g.persist();
        if (key === 'sfxVol' && !g.save.muted) S.play('coin');
      });
    };
    volume('optSfxVol', 'sfxVol', 'muted');
    volume('optMusicVol', 'musicVol', 'musicOff');
    for (const b of document.querySelectorAll<HTMLElement>('#optQuality .tab')) {
      b.addEventListener('click', () => {
        tap();
        const q = Number(b.dataset.q);
        g.save.quality = q;
        g.persist();
        showQuality(q);
        quality.setRange(levelRange(QUALITY_MODES[q] ?? 'auto', dev));
      });
    }
    $('optVibRow').classList.toggle('hidden', !haptics.available);
    check('optVib').addEventListener('change', (e) => {
      g.save.vibrate = (e.target as HTMLInputElement).checked;
      g.persist();
      if (g.save.vibrate) haptics.test();
    });
    haptics.on = () => g.save.vibrate && !g.paused;
    // the switch hidden behind each sound's name is out of the Tab order (index.html), so the name is
    // the switch for a keyboard too: Space or Enter on it is a tap on it
    for (const [lbl, sw] of [['lblSfx', 'optSfx'], ['lblMusic', 'optMusic']] as const) {
      $(lbl).addEventListener('keydown', (e) => {
        if (e.code !== 'Space' && e.code !== 'Enter' && e.code !== 'NumpadEnter') return;
        e.preventDefault();
        e.stopPropagation();
        check(sw).click();
      });
    }
    check('optCalm').addEventListener('change', (e) => {
      tap();
      g.save.calm = (e.target as HTMLInputElement).checked;
      motion.setPref(g.save.calm);
      g.persist();
    });
    pick.addEventListener('change', () => {
      tap();
      void this.relang(g, pick); // a table that does not come is English (i18n.ts): there is no failure to tell
    });
  }

  /** A language applies at once: its table is fetched, every panel's words swapped, the settings
   *  fitted again to the new words; a fetch that fails leaves English, as at the start. */
  private async relang(g: Game, pick: HTMLSelectElement): Promise<void> {
    const ask = ++this.asked;
    g.save.lang = pick.value;
    g.persist();
    setLang(langFor(pick.value, g.platform.languages()[0]));
    await loadLang();
    // a quicker second pick has already won
    if (ask !== this.asked) return;
    document.documentElement.lang = i18n.lang;
    applyTexts(g.save);
    updateMuteIcon(g.save);
    updateMenu(g.save, g.online.available(), g.platform.leaderboardReady());
    fillLangs(pick, g.save.lang);
    refit('settings');
  }
}
