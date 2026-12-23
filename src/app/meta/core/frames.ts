// The avatar frames: which number is which, as saves hold it (metaState.ts frames, frame). A frame's
// number is its picture's too (ui/iconList.ts rw_frame), and 0 is the plain one, which everybody has
// and no picture shows. A new one goes at the end.

export const FRAME = {
  /** The arena's tiers, silver to king: 1 to 5. */
  silver: 1, gold: 2, platinum: 3, diamond: 4, king: 5,
  /** The first purchase, the supreme season pass, commander level 30. */
  first: 6, pass: 7, commander: 8,
} as const;

/** The arena's: a higher one stands for a higher tier. */
export const isTierFrame = (frame: number): boolean => frame >= FRAME.silver && frame <= FRAME.king;

/** The frame worn once `got` has arrived, with `worn` on before. The first one is put on, or nobody
 *  would see it; the supreme pass's too, which was just paid for; and a higher tier's takes a lower
 *  one's place. Any other waits on the shelf (commander/FrameShelf.ts): what the player wears stays. */
export function wornAfter(worn: number, got: number): number {
  const up = isTierFrame(worn) && isTierFrame(got) && got > worn;
  return !worn || got === FRAME.pass || up ? got : worn;
}
