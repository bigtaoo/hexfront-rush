// The Playgama start. The page holds the Bridge SDK as its first script (vite.playgama.config.js) and
// nothing of the game's: this small chunk brings Bridge up, and only then lets the rest come in - the
// page's pictures (held in data-src), Pixi's start chunks (named in <meta name="hf-preload">) and the
// game itself, a dynamic import - while the save is read (one storage.get; the game looks at it only
// once its code is in, so a read that answers on the way is not lost: bridgeStore.ts). The loading
// screen's own logo comes at once: the SDK script has run by the time this module does, and the
// screen would otherwise show its alt text for as long as Bridge takes. The bar on the loading
// screen moves with each step and Bridge hears the same numbers (app/loading.ts).

import { BOOT_KEYS } from './app/bootKeys';
import { Loading, STAGES } from './app/loading';
import { PlaygamaPlatform } from './platform/playgama/PlaygamaPlatform';

/** What the page held back until Bridge was up (`sel`: only those pictures). */
function release(sel = 'img[data-src]'): void {
  for (const img of document.querySelectorAll<HTMLImageElement>(sel)) {
    img.src = img.dataset['src']!;
    img.removeAttribute('data-src');
  }
  if (sel !== 'img[data-src]') return;
  const names = document.querySelector<HTMLMetaElement>('meta[name="hf-preload"]')?.content;
  // the chunks sit next to this one: the same base as this module's own url
  const base = new URL('.', import.meta.url);
  for (const name of names ? names.split(',') : []) {
    const link = document.createElement('link');
    link.rel = 'modulepreload';
    link.crossOrigin = '';
    link.href = new URL(name.replace(/^.*\//, ''), base).href;
    document.head.append(link);
  }
}

async function start(): Promise<void> {
  release('#loading img[data-src]');
  let code: Promise<typeof import('./app/boot')> | null = null;
  const platform = await PlaygamaPlatform.create([...BOOT_KEYS], undefined, undefined, undefined, () => {
    release();
    code = import('./app/boot');
    // awaited below; until then a failed fetch is not an unhandled rejection
    code.catch(() => {});
  });
  const loading = new Loading(platform);
  loading.set(STAGES.bridge);
  const { boot } = await (code ?? import('./app/boot'));
  await boot(platform, loading);
}

start().catch((err) => {
  console.error(err);
  document.body.textContent = `Boot failed: ${String(err)}`;
});
