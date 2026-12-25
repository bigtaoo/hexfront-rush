// The Playgama start. The page holds the Bridge SDK as its first script (vite.playgama.config.js) and
// nothing of the game's: this small chunk brings Bridge up, and only then lets the rest come in - the
// page's pictures (held in data-src) and the game's code, counted in as it comes and then imported
// (app/codeLoad.ts) - while the save is read (one storage.get; the game looks at it only once its
// code is in, so a read that answers on the way is not lost: bridgeStore.ts). The loading screen's
// own logo comes at once: the SDK script has run by the time this module does, and the screen would
// otherwise show its alt text for as long as Bridge takes. The bar on the loading screen moves with
// each step and Bridge hears the same numbers (app/loading.ts), from initialize() on. A start that
// fails leaves the screen with a button that loads the page again (index.html window.__hfLoad).

import { BOOT_KEYS } from './app/bootKeys';
import { CodeLoad } from './app/codeLoad';
import { LoadMarks } from './app/loadMarks';
import { Loading, STAGES } from './app/loading';
import { GAME_VERSION } from './shared/version';
import { PlaygamaBridge } from './platform/playgama/bridge';
import { PlaygamaPlatform } from './platform/playgama/PlaygamaPlatform';

/** What the page held back until Bridge was up (`sel`: only those pictures). */
function release(sel = 'img[data-src]'): void {
  for (const img of document.querySelectorAll<HTMLImageElement>(sel)) {
    img.src = img.dataset['src']!;
    img.removeAttribute('data-src');
  }
}

async function start(): Promise<void> {
  release('#loading img[data-src]');
  const bridge = new PlaygamaBridge();
  // Bridge hears the bar directly: the platform is made only once the save is read, and the code
  // comes in meanwhile; Loading stops telling it at done(), before game_ready
  const loading = new Loading({ loadingProgress: (p) => bridge.progress(p) });
  // the start's stretches, each told as it ends (D349): straight to Bridge, the platform not made yet
  const marks = new LoadMarks((name, data) => bridge.track(name, data), GAME_VERSION);
  let code: Promise<typeof import('./app/boot')> | null = null;
  const platform = await PlaygamaPlatform.create([...BOOT_KEYS], bridge, undefined, undefined, () => {
    marks.mark('bridge');
    loading.set(STAGES.bridge);
    release();
    // the chunks sit next to this one: the same base as this module's own url
    code = CodeLoad.fromPage(new URL('.', import.meta.url).href)
      .run(loading.stretch(STAGES.code))
      .then(() => import('./app/boot'));
    // awaited below; until then a failed fetch is not an unhandled rejection
    code.catch(() => {});
  });
  const { boot } = await (code ?? import('./app/boot'));
  marks.mark('code');
  await boot(platform, loading, marks);
}

start().catch((err) => {
  console.error(err);
  window.__hfLoad?.fail();
});
