// The avatar frames: which number is which, as saves hold it (metaState.ts frames, frame). A frame's
// number is its picture's too (ui/iconList.ts rw_frame), and 0 is the plain one, which everybody has
// and no picture shows. A new one goes at the end.

export const FRAME = {
  /** The arena's tiers, silver to king: 1 to 5. */
  silver: 1, gold: 2, platinum: 3, diamond: 4, king: 5,
  /** The first purchase, the supreme season pass, commander level 30. */
  first: 6, pass: 7, commander: 8,
} as const;
