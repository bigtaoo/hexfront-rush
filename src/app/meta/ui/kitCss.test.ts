// The rules every stylesheet of the meta screens keeps (docs/meta/kit.md, "Looks"), the kit's and each
// system's own: no blue, nothing blurred, only transform and opacity move, and no rule for a small
// screen undone by a plain one below it (cssOrder.test.ts tells what that did to the result card).

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// read from the disk: vitest hands out every stylesheet empty, a raw one too
const META = fileURLToPath(new URL('..', import.meta.url));
const FILES = readdirSync(META, { recursive: true }).map(String).filter((f) => f.endsWith('.css')).map((f) => [f.replace(/\\/g, '/'), readFileSync(META + f, 'utf8')] as const);

interface Decl {
  sel: string;
  prop: string;
  value: string;
  /** The @-rules around it. */
  around: string;
  at: number;
}

function declarations(css: string): Decl[] {
  const out: Decl[] = [];
  const open: string[] = [];
  let head = '';
  const take = (at: number): void => {
    const k = head.indexOf(':');
    if (k > 0 && open.length) out.push({ sel: open[open.length - 1]!, prop: head.slice(0, k).trim(), value: head.slice(k + 1).trim(), around: open.filter((o) => o.startsWith('@')).join(' '), at });
    head = '';
  };
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (c === '{') {
      open.push(head.trim().replace(/\s+/g, ' '));
      head = '';
    } else if (c === '}') {
      take(i);
      open.pop();
    } else if (c === ';') take(i);
    else head += c;
  }
  return out;
}

/** Hue and saturation of the colours in a value. */
function hues(value: string): Array<{ raw: string; h: number; s: number }> {
  const hex = [...value.matchAll(/#([0-9a-f]{3,8})\b/gi)].map((m) => {
    const d = m[1]!;
    const full = d.length < 6 ? [...d].map((c) => c + c).join('') : d;
    return { raw: m[0], rgb: [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) };
  });
  const fn = [...value.matchAll(/rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/g)].map((m) => ({ raw: m[0], rgb: [Number(m[1]), Number(m[2]), Number(m[3])] }));
  return [...hex, ...fn].map(({ raw, rgb }) => {
    const [r, g, b] = rgb as [number, number, number];
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { raw, h: h * 60, s: max ? d / max : 0 };
  });
}

/** Commas between shadows, not those inside a colour. */
const parts = (value: string): string[] => value.split(/,(?![^(]*\))/).map((s) => s.trim());
const MOVES = /^(transform|opacity|none|all 0s|inherit)$/;

describe.each(FILES)('%s', (_, css) => {
  const all = declarations(css);

  it('is read whole', () => {
    expect(all.length).toBeGreaterThan(5);
  });

  it('has no blue', () => {
    const blue = all.flatMap((d) => hues(d.value).filter((c) => c.h > 180 && c.h < 265 && c.s > 0.15).map((c) => `${d.sel} ${d.prop}: ${c.raw}`));
    expect(blue).toEqual([]);
    expect(all.filter((d) => /\b(blue|navy|cyan|aqua|teal|\w+blue)\b/i.test(d.value)).map((d) => d.sel)).toEqual([]);
  });

  it('blurs nothing: a phone draws every blur again on each frame', () => {
    const blurred = all.filter((d) => /^(box|text)-shadow$/.test(d.prop)).flatMap((d) => parts(d.value).filter((s) => {
      const lengths = s.replace(/(rgba?|hsla?|var)\([^)]*\)|#\w+/g, '').match(/-?[\d.]+(px|em|rem)?(?=\s|$)/g) ?? [];
      return parseFloat(lengths[2] ?? '0') !== 0;
    }).map((s) => `${d.sel} ${d.prop}: ${s}`));
    expect(blurred).toEqual([]);
    expect(all.filter((d) => /blur\(|drop-shadow\(/.test(d.value) || d.prop.startsWith('backdrop')).map((d) => d.sel)).toEqual([]);
  });

  it('moves by transform and opacity only', () => {
    const moved = all.filter((d) => /^transition(-property)?$/.test(d.prop)).flatMap((d) => parts(d.value).map((t) => t.replace('!important', '').trim().split(/\s+/)[0]!));
    expect(moved.filter((p) => !MOVES.test(p))).toEqual([]);
    const framed = all.filter((d) => /@(-webkit-)?keyframes/.test(d.around)).map((d) => d.prop);
    expect(framed.filter((p) => p !== 'transform' && p !== 'opacity')).toEqual([]);
  });

  it('stands still where the player asked for less motion', () => {
    if (!all.some((d) => d.prop === 'animation' && !/none/.test(d.value))) return;
    expect(all.some((d) => d.sel.includes('.calm') && d.prop === 'animation')).toBe(true);
    expect(all.some((d) => d.around.includes('prefers-reduced-motion') && d.prop === 'animation')).toBe(true);
  });

  it('has no rule for a screen size undone by a plain one below it', () => {
    const one = all.flatMap((d) => parts(d.sel).map((sel) => ({ ...d, sel })));
    const dead = one.filter((m) => m.around.includes('@media') && !m.value.includes('!important'))
      .filter((m) => one.some((b) => !b.around && b.sel === m.sel && b.prop === m.prop && b.at > m.at)).map((m) => `${m.sel} { ${m.prop} }`);
    expect(dead).toEqual([]);
  });
});
