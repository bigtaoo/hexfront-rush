import { describe, expect, it } from 'vitest';
import { faultAt, faultDetail, faultText, MAX_TEXT } from './faultText';

const withStack = (stack: string): Error => Object.assign(new TypeError('x is undefined'), { stack });

describe('what may be said of an error', () => {
  it('is its kind and its message', () => {
    expect(faultText(new TypeError("Cannot read properties of undefined (reading 'units')"))).toBe(
      "TypeError: Cannot read properties of undefined (reading 'units')",
    );
    expect(faultText('Uncaught RangeError: Invalid array length')).toBe('RangeError: Invalid array length');
  });

  it('never quotes the save: JSON.parse puts a piece of what it read into its message', () => {
    const save = '{"name":"Berta Beispiel","orders":["GPA.3321-9921-1123"]';
    let said = '';
    try {
      JSON.parse(save + 'x');
    } catch (e) {
      said = faultText(e);
    }
    expect(said).toContain('SyntaxError');
    const chrome = faultText(new SyntaxError(`Unexpected token 'B', ..."{"name":"Berta Beispiel","ord"... is not valid JSON`));
    for (const s of [said, chrome]) {
      expect(s).not.toMatch(/Berta|Beispiel|GPA|3321/);
    }
    expect(faultText(new Error("no player 'Berta' here"))).not.toContain('Berta');
    expect(faultText(new Error('no player Ännchen, 陶王'))).not.toMatch(/Ännchen|陶/);
  });

  it('has no address, no long number and no token in it', () => {
    const s = faultText(new Error('GET https://host.example/a?user=77 failed for order 991234567 key ab12cd34ef56ab78cd90ef12, tao@mail.example'));
    expect(s).toBe('Error: GET <url> failed for order <n> key <id>, <mail>');
  });

  it('is one line, cut short', () => {
    const s = faultText(new Error(`first\nsecond ${'word '.repeat(80)}`));
    expect(s).toBe('Error: first');
    expect(faultText(new Error('word '.repeat(80))).length).toBeLessThanOrEqual(MAX_TEXT);
  });

  it('says of a thing thrown that is no error only what it is', () => {
    expect(faultText({ name: 'Berta', save: 1 })).toBe('object');
    expect(faultText(undefined)).toBe('undefined');
  });
});

describe('where it was', () => {
  it('is the first file of ours on the stack, its bare name with line and column', () => {
    expect(faultAt(withStack('TypeError: x\n    at Foo.bar (https://host.example/game/assets/boot-Dx1.js?v=2:3:41877)\n    at a.js:1:1'))).toBe('boot-Dx1.js:3:41877');
    expect(faultAt(withStack('bar@https://host.example/assets/boot-Dx1.js:3:9'))).toBe('boot-Dx1.js:3:9');
  });

  it('is nothing where there is no stack', () => {
    expect(faultAt('gone')).toBe('');
    expect(faultAt(withStack(''))).toBe('');
  });

  it('stands behind the message in a fault report', () => {
    expect(faultDetail(withStack('at f (http://localhost/src/a.ts:3:4)'))).toBe('TypeError: x is undefined @a.ts:3:4');
    expect(faultDetail('gone')).toBe('gone');
  });
});
