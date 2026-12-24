// Moments kept in save.meta.seen, where a clock put back does not lower them (D626, D627): their
// owners need them to stay. Only MetaClock brings them down, and only on giving a wrong clock's date
// up for good (D630). Whoever keeps another such moment there adds it here.

/** The mine cart was last emptied, in minutes since 1970 (idle/idle.ts). */
export const SEEN_CART = 'idle.claimed';
/** The latest day the month card's gems were fetched for (shop/monthCard.ts). */
export const SEEN_CARD = 'card.day';
/** The first day the clock stood too far back to be believed; there only while it does (metaClock.ts). */
export const SEEN_LOST = 'clock.lost';
