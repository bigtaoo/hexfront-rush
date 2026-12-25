// A Chrome of our own, driven over the DevTools protocol, for the scripts that look at the built
// game from outside (slowOpen.mjs: the first open on a slow line; storeShots.mjs: the store's
// pictures and the trailer's frames). No dependency: Node's own WebSocket speaks to the browser.
//
// The browser is started headless with a profile in a folder of its own (empty cache, empty
// storage) and stopped with its whole process tree by close(); one page is opened in it and every
// command goes to that page's session (flat mode).

import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

/** Where Chrome usually is; CHROME overrides. */
const CHROMES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

/** What draws. A machine with a card uses it (D3D11, asked for by name, on Windows). A Linux runner has
 *  none, and Chrome falls back to its software renderer only when it is told that this is meant; a
 *  container's root has no sandbox to give, and its /dev/shm is too small for a page like this one. */
const DRAWS = process.platform !== 'linux'
  ? ['--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist']
  : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', ...(process.getuid() === 0 ? ['--no-sandbox'] : [])];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** One headless Chrome and one page in it. */
export class Cdp {
  /** `port`: the debugging port (0: Chrome takes one that nobody holds); `profile`: a folder for its
   *  profile, emptied first; `size`: the window, [w, h]. */
  constructor(port, profile, size = [1280, 800]) {
    this.port = port;
    this.profile = profile;
    this.size = size;
    this.proc = null;
    this.ws = null;
    this.session = '';
    this.nextId = 1;
    this.waiting = new Map();
    this.listeners = new Map();
  }

  async open() {
    const exe = CHROMES.find((p) => existsSync(p));
    if (!exe) throw new Error('no Chrome found (set CHROME)');
    rmSync(this.profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    mkdirSync(this.profile, { recursive: true });
    const args = [
      '--headless=new',
      ...DRAWS,
      `--remote-debugging-port=${this.port}`,
      `--user-data-dir=${this.profile}`,
      `--window-size=${this.size[0]},${this.size[1]}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--autoplay-policy=no-user-gesture-required',
      '--mute-audio',
      'about:blank',
    ];
    // a Chrome that does not come up (now and then on Windows, right after the last one went) is
    // stopped and started once more
    let url = '';
    for (let tries = 2; !url; tries--) {
      this.proc = spawn(exe, args, { stdio: 'ignore' });
      // a script that ends in the middle (thrown out of) does not leave its browser behind
      process.once('exit', this.kill);
      url = await this.browserUrl().catch((e) => {
        if (tries <= 1) throw e;
        return this.stop().then(() => '');
      });
    }
    this.ws = new WebSocket(url);
    await new Promise((ok, fail) => {
      this.ws.onopen = ok;
      this.ws.onerror = () => fail(new Error(`no DevTools socket at ${url}`));
    });
    this.ws.onmessage = (ev) => this.receive(JSON.parse(String(ev.data)));
    const { targetInfos } = await this.call('Target.getTargets');
    const page = targetInfos.find((t) => t.type === 'page');
    const targetId = page ? page.targetId : (await this.call('Target.createTarget', { url: 'about:blank' })).targetId;
    this.session = (await this.call('Target.attachToTarget', { targetId, flatten: true })).sessionId;
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    return this;
  }

  async browserUrl() {
    for (let i = 0; i < 200; i++) {
      try {
        const port = this.port || Number(readFileSync(join(this.profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]);
        const r = await fetch(`http://127.0.0.1:${port}/json/version`);
        if (r.ok) return (await r.json()).webSocketDebuggerUrl;
      } catch {
        /* not up yet */
      }
      await sleep(100);
    }
    throw new Error(`Chrome did not open ${this.port ? `port ${this.port}` : 'a port'}`);
  }

  receive(msg) {
    if (msg.id && this.waiting.has(msg.id)) {
      const { ok, fail, method } = this.waiting.get(msg.id);
      this.waiting.delete(msg.id);
      if (msg.error) fail(new Error(`${method}: ${msg.error.message}`));
      else ok(msg.result);
    } else if (msg.method) {
      for (const fn of this.listeners.get(msg.method) ?? []) fn(msg.params);
    }
  }

  /** A command to the browser itself. */
  call(method, params = {}, sessionId) {
    const id = this.nextId++;
    this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    return new Promise((ok, fail) => this.waiting.set(id, { ok, fail, method }));
  }

  /** A command to the page. */
  send(method, params = {}) {
    return this.call(method, params, this.session);
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, []);
    this.listeners.get(event).push(fn);
  }

  /** Runs `src` in the page before any of its own scripts, on every load from here on. */
  beforeLoad(src) {
    return this.send('Page.addScriptToEvaluateOnNewDocument', { source: src });
  }

  /** The value of an expression in the page (awaited if it is a promise). */
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`in page: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
    return r.result.value;
  }

  /** Goes to `url` and waits for its load event. */
  async goto(url) {
    const loaded = new Promise((ok) => this.on('Page.loadEventFired', ok));
    await this.send('Page.navigate', { url });
    await loaded;
  }

  /** Waits until `expr` is truthy in the page, checking every `every` ms, at most `ms`. */
  async until(expr, ms = 60_000, every = 100) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const v = await this.eval(expr).catch(() => false);
      if (v) return v;
      await sleep(every);
    }
    throw new Error(`timed out waiting for ${expr}`);
  }

  /** The page's size in CSS pixels and its density (the screenshots are w*dpr by h*dpr). */
  viewport(w, h, dpr = 1, mobile = false) {
    return this.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile, screenWidth: w, screenHeight: h });
  }

  /** A PNG of the page as it is, as a Buffer. */
  async shot() {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    return Buffer.from(data, 'base64');
  }

  /** Stops the browser and everything it started, and waits for it to be gone (its profile is
   *  locked until then). */
  async close() {
    try {
      this.ws?.close();
    } catch {
      /* gone already */
    }
    await this.stop();
    try {
      rmSync(this.profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch {
      /* a file still held: the next open empties it again */
    }
  }

  /** Ends the browser's process tree, at once. */
  kill = () => {
    if (!this.proc?.pid || this.proc.exitCode !== null || this.proc.signalCode !== null) return;
    try {
      if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(this.proc.pid), '/T', '/F'], { stdio: 'ignore' });
      else this.proc.kill('SIGKILL');
    } catch {
      /* gone already */
    }
  };

  /** The browser's process tree ended, waited for. */
  async stop() {
    if (!this.proc?.pid) return;
    process.off('exit', this.kill);
    this.kill();
    for (let i = 0; i < 50 && this.proc.exitCode === null && this.proc.signalCode === null; i++) await sleep(100);
  }
}

export { sleep };
