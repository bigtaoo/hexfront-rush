// Where the meta game's chances come from. A pull, a drop, a rival is worked out from the save's
// own number (MetaState.salt), what it is for and how many there were before: the same save gives
// the same result again, so leaving the page and coming back does not draw anew.

/** A seed for sim/prng.ts Prng, 1 to 1e9 (FNV-1a over the three). */
export function seedOf(salt: number, what: string, n: number): number {
  let h = 0x811c9dc5;
  for (const c of `${salt}:${what}:${n}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return 1 + (h % 1e9);
}
