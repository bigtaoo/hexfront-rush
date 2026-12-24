// Which build a page is (scripts/liveBuild.mjs, D686): the deploy's last step passes only on the very
// commit it deployed, not on a site that merely answers.
import { describe, expect, it } from 'vitest';
import { codeNames, idIn, pageProblem } from '../../scripts/liveBuild.mjs';

const ID = '0.12.5+b718517';
const HTML = '<meta name="hf-code" content="Filter-CthPh1Ib.js:903,WebGLRenderer-DJHZIQPy.js:73674,boot-BZgT2Oxk.js:1096514">';
const site = (files: Record<string, string>) => (path: string): string => {
  if (!(path in files)) throw new Error(`${path} answered 404`);
  return files[path];
};
/** A page whose other chunks hold no id, and whose boot chunk holds `code`. */
const page = (code: string) => site({ 'index.html': HTML, 'assets/boot-BZgT2Oxk.js': code, 'assets/Filter-CthPh1Ib.js': '', 'assets/WebGLRenderer-DJHZIQPy.js': '' });

describe('the build a page is', () => {
  it('names its code files once, the boot chunk first', () => {
    expect(codeNames(`${HTML}<script src="/assets/boot-BZgT2Oxk.js">`)).toEqual(['boot-BZgT2Oxk.js', 'Filter-CthPh1Ib.js', 'WebGLRenderer-DJHZIQPy.js']);
  });

  it('is read whole out of minified code', () => {
    for (const code of [`a="${ID}",b`, `a=\`v${ID} \``, `a='${ID}';`]) expect(idIn(code)).toBe(ID);
    expect(idIn(`a="${ID}-dirty"`)).toBe(`${ID}-dirty`);
    expect(idIn('a="0.12.5"')).toBe('');
  });

  it('is right only on the same version and the same commit, clean', async () => {
    expect(await pageProblem(ID, page(`x="${ID}"`))).toBe('');
    for (const other of ['0.12.4+b718517', '0.12.5+39f53ab', `${ID}-dirty`, `${ID}f`]) {
      expect(await pageProblem(ID, page(`x="${other}"`))).toBe(`it is ${other}, not ${ID}`);
    }
  });

  it('is wrong where it cannot be told', async () => {
    expect(await pageProblem(ID, page('x=1'))).toMatch(/none of the 3 code files/);
    expect(await pageProblem(ID, site({ 'index.html': '<p>soon</p>' }))).toMatch(/names no code/);
    expect(await pageProblem(ID, site({ 'index.html': HTML }))).toBe('assets/boot-BZgT2Oxk.js answered 404');
    // a checkout without git gives the version alone, which every build of that version would pass
    expect(await pageProblem('0.12.5', page(`x="${ID}"`))).toMatch(/names no commit/);
  });
});
