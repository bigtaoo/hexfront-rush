// `npm run lint`, part of `npm run check` (D706, D707). Five rules and no preset: which layer may import
// which, no promise left to fail unheard, every switch over a union complete, types imported as
// types. Nothing here is about style. A line that has to break a rule says why where it is switched off.

import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

/** Every layer, and the layers it may import besides itself. src/*.ts (the entries), src/test and
 *  scripts put the layers together and are held to nothing. */
const LAYERS = {
  sim: [],
  shared: [],
  net: ['sim'],
  view: ['sim', 'shared', 'assets'],
  platform: ['shared'],
  app: ['sim', 'shared', 'net', 'view', 'platform', 'assets'],
  server: ['sim', 'net'],
};
const PLACES = [...Object.keys(LAYERS), 'assets', 'test', 'main', 'scripts'];

/** Files that reach past their layer, each for the one module named. A new line here needs its reason. */
const EXCEPTIONS = [
  // test rigs: no shipped file imports them, though their names do not end in .test.ts
  ['platform', 'src/platform/playgama/testPlayer.ts', 'test/metaRig'],
  ['app', 'src/app/meta/arena/arenaRig.ts', 'test/metaRig'],
  ['app', 'src/app/meta/home/test/homeRig.ts', 'test/metaRig'],
  ['app', 'src/app/meta/ui/test/fakeNode.ts', 'test/fakes/fakeClassList'],
  // the type a loadout is written in on the app's side: the test holds the two shapes to each other
  ['sim', 'src/sim/setup.test.ts', 'app/meta/core/loadoutSide'],
  // the made-up rivals' names have to pass the filter that the players' names go through
  ['platform', 'src/platform/names/NameFilter.test.ts', 'app/meta/arena/nameList'],
  // the page's head script reads the save before any of the game is there: the test holds it to the save's own reader
  ['view', 'src/view/atlasPreload.test.ts', 'scripts/atlasPreload.mjs', 'app/save', 'app/settings'],
  // every skin in the shop's book needs its picture
  ['view', 'src/view/castleSkins.test.ts', 'app/meta/skins/skinBook'],
  // the script that packs the collector for the server
  ['server', 'server/packCollector.test.ts', 'scripts/packCollector.mjs'],
];

const dir = (layer) => (layer === 'server' ? 'server' : `src/${layer}`);

/** The layering rule for `files` of `layer`; `also`: the modules or places let through on top. Of two
 *  blocks that fit a file the later one's options replace the earlier's, so each says all of it. */
function layer(name, files, also = []) {
  const barred = PLACES.filter((p) => p !== name && !LAYERS[name].includes(p) && !also.includes(p));
  const through = also.filter((a) => a.includes('/')).map((a) => `${a.replaceAll('.', '\\.')}$`);
  const regex = `^(?:\\./)?(?:\\.\\./)+(?:src/)?${through.length ? `(?!${through.join('|')})` : ''}(?:${barred.join('|')})(?:/|\\.|$)`;
  const may = LAYERS[name].length ? `only ${LAYERS[name].join(', ')}` : 'no other layer';
  const message = `${dir(name)} may import ${may} (eslint.config.js LAYERS).`;
  return { files, rules: { 'no-restricted-imports': ['error', { patterns: [{ regex, message }] }] } };
}

export default defineConfig(
  // scripts in plain JavaScript are in no tsconfig, so there are no types to check them by
  { ignores: ['**/*.js', '**/*.mjs', 'scripts/lab/verify/**'] },
  {
    files: ['src/**/*.ts', 'scripts/**/*.ts', 'server/**/*.ts'],
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    languageOptions: { parser: tseslint.parser, parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      // a `default` written out counts: it says that the rest was thought of
      '@typescript-eslint/switch-exhaustiveness-check': ['error', { considerDefaultExhaustiveForUnions: true }],
      // `typeof import('…')` stays allowed: it is how a lazily loaded chunk is typed
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports', disallowTypeAnnotations: false }],
    },
  },
  Object.keys(LAYERS).flatMap((name) => [
    layer(name, [`${dir(name)}/**/*.ts`]),
    // a test may use the rigs of src/test; the app's also run the economy's lab and the page's build scripts
    layer(name, [`${dir(name)}/**/*.test.ts`], ['test', ...(name === 'app' ? ['scripts'] : [])]),
  ]),
  EXCEPTIONS.map(([name, file, ...also]) => layer(name, [file], file.endsWith('.test.ts') ? ['test', ...also] : also)),
);
