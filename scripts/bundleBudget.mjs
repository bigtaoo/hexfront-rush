// The rules behind scripts/checkBundle.mjs, apart from the walk over the disk so the tests can run
// them: what each heavy file of the web build may weigh, in bytes as they lie in dist/assets (before
// gzip), and what a build says against that (D684).
//
// A limit is there to be noticed, not to be raised in passing: a file that grows past it was given
// code or pictures that may belong in a chunk of their own (ENGINE.md "What the first frame waits
// for"). A change that really needs the room moves the number, with the reason in DECISIONS.md, and
// one that frees some brings it down again.

/** `name`: the file without Vite's hash and ending. Measured on 0.12.4 (b718517b): in brackets. */
export const BUDGET = [
  { name: 'boot', ext: 'js', max: 1_119_600 }, // +2% (1,097,659)
  { name: 'HomeScreen', ext: 'js', max: 176_000 }, // +10% (159,918)
  { name: 'meta', ext: 'css', max: 85_500 }, // +10% (77,783)
  { name: 'atlas-0', ext: 'webp', max: 512_000 }, // +2% (501,846), the page the first frame waits for
  { name: 'atlas-1', ext: 'webp', max: 1_279_000 }, // +2% (1,253,838)
  { name: 'atlas-2', ext: 'webp', max: 1_947_000 }, // +2% (1,909,022)
];

/** Vite's name for an asset: `<name>-<8 characters of base64url>.<ext>`. */
const isBuildOf = (file, { name, ext }) =>
  file.startsWith(`${name}-`) && file.endsWith(`.${ext}`) && /^[\w-]{8}$/.test(file.slice(name.length + 1, -ext.length - 1));

const kb = (n) => `${(n / 1000).toFixed(1)} kB`;

/**
 * Each budget line against `files` ([name, bytes] pairs of dist/assets): `lines` say where every one
 * stands, `errors` what is wrong. A line that finds no file is an error too, or a chunk renamed by a
 * split would go unweighed from then on; so are two, which say the folder holds more than one build.
 */
export function weigh(files, budget = BUDGET) {
  const all = [...files], lines = [], errors = [];
  for (const b of budget) {
    const what = `${b.name}-*.${b.ext}`;
    const found = all.filter(([file]) => isBuildOf(file, b));
    if (found.length !== 1) {
      errors.push(found.length ? `${what}: ${found.length} files (${found.map(([f]) => f).join(', ')}), one expected` : `${what}: not in the build; if it was renamed, so must its line in scripts/bundleBudget.mjs`);
      continue;
    }
    const size = found[0][1];
    lines.push(`${what} ${kb(size)} of ${kb(b.max)} (${Math.round((size / b.max) * 100)}%)`);
    if (size > b.max) errors.push(`${what}: ${size} bytes, ${size - b.max} over its ${b.max}`);
  }
  return { lines, errors };
}
