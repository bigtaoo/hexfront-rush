// One walk through the built game: a site, a Chrome of its own with the player in every page, and
// what every walk does: tap, wait, play the match that is on, write down, take a picture.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cdp, sleep } from '../../cdp.mjs';
import { PLAYER } from './player.mjs';
import { Site } from './site.mjs';

/** `--name=value` of the command line. */
export const arg = (name, std) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? std;

export class Walk {
  /** `save`: what the browser holds before the first page (an object); none: an untouched browser. */
  constructor({ name, port, debug, root, out, save, size = [420, 840] }) {
    Object.assign(this, { name, port, out, size, save0: save });
    this.site = new Site(port, root);
    this.chrome = new Cdp(debug, join(out, `chrome-${name}`), size);
    this.log = [];
    this.errors = [];
    this.n = 0;
  }

  async open() {
    mkdirSync(this.out, { recursive: true });
    await this.site.open();
    const c = await this.chrome.open();
    await c.viewport(...this.size);
    await c.beforeLoad(PLAYER);
    if (this.save0) await c.beforeLoad(`if (location.hostname === 'localhost' && !localStorage.getItem('hexfront_save')) localStorage.setItem('hexfront_save', ${JSON.stringify(JSON.stringify(this.save0))});`);
    c.on('Runtime.exceptionThrown', (e) => this.errors.push(e.exceptionDetails.exception?.description ?? e.exceptionDetails.text));
    c.on('Runtime.consoleAPICalled', (e) => e.type === 'error' && this.errors.push(e.args.map((a) => a.value ?? a.description).join(' ')));
    return this;
  }

  url(query = '') {
    return `http://localhost:${this.port}/${query}`;
  }

  /** Loads the page and waits for the game. */
  async load(query) {
    await this.chrome.goto(this.url(query));
    await this.chrome.until('!!window.Hexfront?.game && !document.querySelector("#loading:not(.hidden):not(.done)")?.checkVisibility({ opacityProperty: true })', 90000);
    await sleep(500);
  }

  eval(expr) {
    return this.chrome.eval(expr);
  }

  until(expr, ms = 20000) {
    return this.chrome.until(expr, ms);
  }

  /** Waits for a button to be there and usable, then taps it. */
  async tap(sel, says = '') {
    await this.until(`HexPlayer.tap(${JSON.stringify(sel)}, ${JSON.stringify(says)})`, 15000).catch(() => {
      throw new Error(`nothing to tap: ${sel} ${says}`);
    });
    await sleep(450);
  }

  has(sel, says = '') {
    return this.eval(`HexPlayer.see(${JSON.stringify(sel)}).some((e) => e.textContent.includes(${JSON.stringify(says)}))`);
  }

  async match(opts = {}) {
    await this.until('Hexfront.game.state === "match"');
    const r = await this.eval(`HexPlayer.play(${JSON.stringify(opts)})`);
    if (!r.cut) await this.until('Hexfront.game.state === "result"');
    return r;
  }

  save() {
    return this.eval('HexPlayer.save()');
  }

  note(what, facts = {}) {
    this.log.push({ what, ...facts });
    console.log(`${what}  ${JSON.stringify(facts)}`);
  }

  async shot(label) {
    await sleep(700);
    const file = join(this.out, `${this.name}-${String(++this.n).padStart(2, '0')}-${label}.png`);
    writeFileSync(file, await this.chrome.shot());
    return file;
  }

  async close() {
    writeFileSync(join(this.out, `${this.name}.json`), JSON.stringify({ log: this.log, errors: this.errors }, null, 1));
    if (this.errors.length) console.log(`page errors: ${this.errors.length}\n${[...new Set(this.errors)].slice(0, 8).join('\n')}`);
    await this.chrome.close();
    await this.site.close();
  }
}
