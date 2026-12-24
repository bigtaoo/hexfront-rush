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

/** Whether two tokens may be of the same purchase: they share a part and differ in none. */
export function sameToken(a: string, b: string): boolean {
  if (a === b) return true;
  const [a1, a2] = a.split(SEP), [b1, b2] = b.split(SEP);
  return !differ(a, b) && Boolean((a1 && b1) || (a2 && b2));
}

/** Whether two tokens are of two purchases for certain: both say a part, and not the same. */
export function differ(a: string, b: string): boolean {
  const [a1, a2] = a.split(SEP), [b1, b2] = b.split(SEP);
  return Boolean((a1 && b1 && a1 !== b1) || (a2 && b2 && a2 !== b2));
}

/** Whether two tokens are of one purchase for certain: both have the id it was asked for with, which
 *  no other has. An order number alone may be that of others too. */
export function surelySame(a: string, b: string): boolean {
  return Boolean(a.split(SEP)[1]) && sameToken(a, b) && Boolean(b.split(SEP)[1]);
}

/** Whether a token has both parts. */
export function fullToken(t: string): boolean {
  const [a, b] = t.split(SEP);
  return Boolean(a && b);
}

/** One token of what two of the same purchase say. */
export function joinTokens(a: string, b: string): string {
  const [a1, a2] = a.split(SEP), [b1, b2] = b.split(SEP);
  const order = a1 || b1 || '', external = a2 || b2;
  return external ? order + SEP + external : order;
}
