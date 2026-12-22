// The web start. The page's entry is only this: the loading screen is up (index.html) and the game's
// code is counted in as it comes (app/codeLoad.ts), then run. A start that fails leaves the screen
// with a button that loads the page again (index.html window.__hfLoad), not an error over the page.

import { CodeLoad } from './app/codeLoad';
import { Loading, STAGES } from './app/loading';
import type { Platform } from './platform/types';
import { WebPlatform } from './platform/web';

async function start(): Promise<void> {
  // the meta screens' showcase; a build has not a byte of it (kitFlag.ts asks the address as well)
  if (import.meta.env.DEV) {
    const { wantsKit } = await import('./app/meta/ui/kitFlag');
    if (wantsKit(location)) return void (await (await import('./app/meta/ui/showcase/Showcase')).Showcase.open(new URLSearchParams(location.search)));
  }
  const platform: Platform = new WebPlatform();
  const loading = new Loading(platform);
  // the chunks sit next to this one: the same base as this module's own url
  await CodeLoad.fromPage(new URL('.', import.meta.url).href).run(loading.stretch(STAGES.code));
  const { boot } = await import('./app/boot');
  await boot(platform, loading);
}

start().catch((err) => {
  console.error(err);
  window.__hfLoad?.fail();
});
