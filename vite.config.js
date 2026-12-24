import { defineConfig } from 'vite';
import { buildDefine } from './scripts/buildId.mjs';
import { WATCH_IGNORED } from './scripts/devWatch.mjs';
import { preloadAtlas } from './scripts/atlasPreload.mjs';
import { codeMeta } from './scripts/codeMeta.mjs';
import { metaCss } from './scripts/metaCss.mjs';
import { CHUNK_WARN_KB } from './scripts/pixiPreload.mjs';
import { replayDisk } from './server/replayDisk.ts';

// The web build and the dev server (npm run dev). The relay (server/relay.ts) serves dist/ and
// takes the WebSocket on the same port; in dev the game talks to it on 8787 (src/net/netClient.ts).
// Fonts, music and sound effects sit in public/ and are copied as they are. The dev server also
// keeps every match played on it in data/local-replays (server/replayDisk.ts). The built page asks
// for the first atlas page and the font from <head>, before the game's code runs (atlasPreload.mjs),
// and names the game's code and its sizes for the loading bar (codeMeta.mjs). /assets/ is cached
// for good (public/_headers): every name there carries its contents' hash.
export default defineConfig({
  define: buildDefine(),
  plugins: [codeMeta(), preloadAtlas(), replayDisk()],
  server: { port: 5207, strictPort: true, host: true, watch: { ignored: WATCH_IGNORED } },
  build: { target: 'es2020', outDir: 'dist', chunkSizeWarningLimit: CHUNK_WARN_KB, rollupOptions: { output: { manualChunks: metaCss } } },
  // 5 s is vitest's default; the long sim runs (whole matches, replays) want more under load.
  // 30 s is for everything else: it is the hang guard, not an allowance, so the tests that
  // genuinely replay or play whole matches carry their own (ai, golden, collect, collector).
  // A CI runner's two cores stretch a sim run well past its time here, so anything measuring
  // over ~5 s locally belongs in that list rather than on this number.
  test: { include: ['src/**/*.test.ts', 'server/**/*.test.ts'], testTimeout: 30_000 },
});
