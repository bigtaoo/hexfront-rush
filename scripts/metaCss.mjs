// The meta screens' style sheets go into one file (D594). They come in with several chunks (the home,
// the result strip, the arena's and the elite's cards), and what two of them share the bundler makes
// a file of its own, which the page then loads last: the shared pieces were laid over the screens
// made of them, and rules of equal weight are settled by the order. In one file the order is the
// imports' own, the one the development server has (ui/looks.ts before any system's sheet).
/** Rollup's `manualChunks`, for both builds (vite.config.js, vite.playgama.config.js). */
export const metaCss = (id) => (/\/src\/app\/meta\/.*\.css$/.test(id.replace(/\\/g, '/').split('?')[0]) ? 'meta' : undefined);
