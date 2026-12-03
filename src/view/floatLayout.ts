// One layout for everything that floats up off the field: the words and gold of effects.ts's
// floaters and overlays.ts's damage numbers. Each used to be placed where it happened and nowhere
// else, so a guard falling in a fight wrote "Guard down!" straight through the damage numbers of
// the blow that felled it, and two map events side by side wrote their words into one smear.
//
// A new label is checked against the ones already up, by boxes estimated from their text (no Text
// is measured: a label's place is decided the frame it is asked for). Overlapping, it moves up a
// step, at most SHIFT_MAX times; still overlapping, the less important of it and the label in its
// way gives way -- the same message twice is merged into the one already up, and otherwise the
// lesser is dropped (a newcomer) or sent off (one already up). Positions are in view units.

/** A label's box: centred on (x, y), `w` by `h`. `pri` says how much it matters (a damage number 1,
 *  a word 2 and up); `key` says what it says, for merging the same message twice. */
export interface FloatBox {
  x: number;
  y: number;
  w: number;
  h: number;
  pri: number;
  key?: string;
}

/** A label already up, as its layer hands it to the layout: how it gives way (`evict`) and how it
 *  takes the same message again (`refresh`). */
export interface LiveBox extends FloatBox {
  evict(): void;
  refresh(): void;
}
/** How much less a label at the end of its life counts than a fresh one of its kind: of two that
 *  matter as much, the newer wins (what just happened is the more interesting of the two). */
export const AGE_PRI = 0.5;

/** How many steps up a new label may move to find room. */
export const SHIFT_MAX = 3;
/** The gap kept between two labels, as a share of the newcomer's height. */
const PAD = 0.08;

export type Placement<B extends FloatBox> =
  /** Room at `dy` (0 or a negative step up), once `evict` (those in its way that matter less) go. */
  | { kind: 'place'; dy: number; evict: B[] }
  /** The same message is already up, in the way: refresh that one instead. */
  | { kind: 'merge'; into: B }
  /** In the way of something that matters as much or more, after every step: not shown. */
  | { kind: 'drop' };

const overlaps = (a: FloatBox, dy: number, b: FloatBox): boolean => {
  const pad = a.h * PAD;
  return Math.abs(a.x - b.x) * 2 < a.w + b.w + pad * 2 && Math.abs(a.y + dy - b.y) * 2 < a.h + b.h + pad * 2;
};

/** Where `nb` goes among `live`, stepping up by `step` (its own height and the gap, by default). */
export function placeFloat<B extends FloatBox>(nb: FloatBox, live: readonly B[], step = nb.h * (1 + PAD * 2)): Placement<B> {
  const evict: B[] = [];
  // each round either places it or sends one lesser label off, so it ends within live.length + 1
  for (let round = 0; round <= live.length; round++) {
    let first: B | null = null;
    for (let s = 0; s <= SHIFT_MAX; s++) {
      const dy = s === 0 ? 0 : -s * step;
      const hit = live.find((b) => !evict.includes(b) && overlaps(nb, dy, b));
      if (!hit) return { kind: 'place', dy, evict };
      first ??= hit;
    }
    // the label in the way where the newcomer belongs (step 0) is the one it is weighed against
    const b = first!;
    if (nb.key !== undefined && b.key === nb.key) return { kind: 'merge', into: b };
    if (nb.pri > b.pri) evict.push(b);
    else return { kind: 'drop' };
  }
  return { kind: 'drop' };
}

/** A rough width for `text` drawn `h` tall: a CJK or kana glyph is about square, a Latin or
 *  Cyrillic letter or a digit a little over half as wide, a space a third. */
export function textW(text: string, h: number): number {
  let w = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (c === 32) w += 0.3;
    else if (c >= 0x2e80) w += 1;
    else w += 0.58;
  }
  return w * h;
}
