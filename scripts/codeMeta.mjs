// The game's code by name and size, written into the built page (D184): <meta name="hf-code"
// content="boot-….js:833670,WebGLRenderer-….js:73562,…">. The page's entry is small; app/codeLoad.ts
// fetches these files first, counting their bytes against these sizes so the loading bar moves
// while they come in, then imports them from the cache. The files: the game (the dynamic chunk
// main.ts and main.playgama.ts import, app/boot.ts) and the chunks Pixi imports on its way to the
// first frame (pixiPreload.mjs), each with what it imports, less what the entry brings itself.
// Sizes are the code's bytes before compression: what a stream's reader hands over once the
// browser has undone the gzip or brotli it came in.
//
// Both builds (vite.config.js, vite.playgama.config.js); on Playgama nothing is fetched before
// Bridge is up, so the page only names the files and main.playgama.ts fetches them after.

import { startChunks } from './pixiPreload.mjs';

/** The dynamic chunks counted in: the game, then Pixi's start. */
export const CODE_STARTS = ['boot', 'WebGLRenderer', 'browserAll', 'webworkerAll'];

/** The files to count in and their sizes, from the bundle. */
export function codeFiles(bundle) {
  return startChunks(bundle, CODE_STARTS).map((file) => ({ name: file.replace(/^.*\//, ''), bytes: Buffer.byteLength(bundle[file]?.code ?? '') }));
}

/** The <meta> naming `files`. */
export const codeMetaTag = (files) => `<meta name="hf-code" content="${files.map((f) => `${f.name}:${f.bytes}`).join(',')}">`;

/** A plugin writing the <meta> into the built page. A build without the game's own chunk fails:
 *  the entry would have pulled the game in itself, and the bar would sit still through it again. */
export function codeMeta() {
  return {
    name: 'code-meta',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html;
        const files = codeFiles(ctx.bundle);
        if (!files.some((f) => /^boot-/.test(f.name))) throw new Error('code-meta: no boot chunk (is app/boot.ts still a dynamic import of the entry?)');
        return html.replace('</head>', `  ${codeMetaTag(files)}\n  </head>`);
      },
    },
  };
}
