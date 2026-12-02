// The Playgama start. The page holds the Bridge SDK as its first script (vite.playgama.config.js) and
// nothing of the game's: this small chunk brings Bridge up and reads the save (one storage.get), and
// only then lets the rest come in - the page's pictures (held in data-src), Pixi's start chunks (named
// in <meta name="hf-preload">) and the game itself, a dynamic import. The bar on the loading screen
// moves with each step and Bridge hears the same numbers (app/loading.ts).

import { BOOT_KEYS } from './app/bootKeys';
import { Loading, STAGES } from './app/loading';
import { PlaygamaPlatform } from './platform/playgama/PlaygamaPlatform';

/** What the page held back until Bridge was up. */
function release(): void {
  for (const img of document.querySelectorAll<HTMLImageElement>('img[data-src]')) {
    img.src = img.dataset['src']!;
    img.removeAttribute('data-src');
  }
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
  const platform = await PlaygamaPlatform.create([...BOOT_KEYS]);
  const loading = new Loading(platform);
  loading.set(STAGES.bridge);
  release();
  const { boot } = await import('./app/boot');
  await boot(platform, loading);
}

start().catch((err) => {
  console.error(err);
  document.body.textContent = `Boot failed: ${String(err)}`;
});
