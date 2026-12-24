// The name of one purchase. A host has two for it: its own order number, and the id the purchase was
// asked for with, which Bridge makes up anew each time. Neither will do alone: Playgama's QA tool gives
// every purchase one and the same order number, and nothing promises that the host's list of purchases
// says the second one as the window did. So a token holds what there is of both, and two tokens are of
// one purchase when they share a part and differ in none (D622). A token of one part is that part.

const SEP = '|';

const part = (raw: unknown): string => (typeof raw === 'string' || typeof raw === 'number' ? encodeURIComponent(raw) : '');

/** The token of a purchase by the names the host gives it; undefined when it gives none. */
export function purchaseToken(order: unknown, external: unknown): string | undefined {
  const a = part(order), b = part(external);
  return b ? a + SEP + b : a || undefined;
}

/** Whether two tokens may be of the same purchase. */
export function sameToken(a: string, b: string): boolean {
  if (a === b) return true;
  const [a1, a2] = a.split(SEP), [b1, b2] = b.split(SEP);
  if ((a1 && b1 && a1 !== b1) || (a2 && b2 && a2 !== b2)) return false;
  return Boolean((a1 && b1) || (a2 && b2));
}
