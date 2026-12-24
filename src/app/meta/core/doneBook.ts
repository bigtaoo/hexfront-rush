// The purchases this save has given, as pay.done holds them: by token (platform/purchaseToken.ts), or
// by the product's id where the host names no purchase. One the host has let go of keeps its place,
// but struck out: from then on it stands only for the very same purchase, the id it was asked for with
// included. Without that, a host with one order number for everything would have the next purchase
// taken for the last one, and paid for in vain; and forgotten altogether, a list older than the
// consumption (a second tab's, a late answer) would have it given a second time (D638).
//
// The record stays a plain list of texts, so the save keeps its shape. An earlier version reads a
// struck one as a purchase it has never met, which is right: the host lists it no more.

import type { Purchase } from '../../../platform/payments';
import { differ, joinTokens, sameToken, surelySame } from '../../../platform/purchaseToken';
import { drop } from './drop';

/** How many are remembered (as many as MetaState.pay.done holds). */
export const DONE_MAX = 60;
/** Before a token: struck out. No token begins with it: its parts are URI-encoded. */
const STRUCK = '=';

const isText = (k: unknown): k is string => typeof k === 'string';
const isStruck = (k: string): boolean => k.startsWith(STRUCK);
const keyOf = (p: Purchase): string => p.token ?? p.id;

export class DoneBook {
  /** `list` is written in place; `products`: whether a record is a product's id and no token. */
  constructor(
    private readonly list: unknown[],
    private readonly products: (key: string) => boolean,
  ) {}

  /** Whether `p` was given. */
  has(p: Purchase): boolean {
    return this.at(p) >= 0 || this.struck().some((k) => surelySame(k, keyOf(p)));
  }

  /** Whether `p` may be one that was given and let go of: it cannot be told from it by the names said. */
  doubts(p: Purchase): boolean {
    return !this.has(p) && this.struck().some((k) => sameToken(k, keyOf(p)));
  }

  /** Whether one with a token is written down that the host has not let go of, as far as is known. */
  get open(): boolean {
    return this.list.some((k) => isText(k) && this.held(k));
  }

  add(p: Purchase): void {
    this.list.push(keyOf(p));
    while (this.list.length > DONE_MAX) this.list.splice(Math.max(0, this.list.findIndex((k) => isText(k) && isStruck(k))), 1);
  }

  /** `p` was given, and is written down by less of its name than it says now: by all of it from here
   *  on. Whether that was news. */
  rename(p: Purchase): boolean {
    const at = this.at(p);
    if (at < 0 || !p.token) return false;
    const was = this.list[at], full = joinTokens(String(was), p.token);
    this.list[at] = full;
    return full !== was;
  }

  /** What `other` has written down, without what is struck out here: the stored save is a moment
   *  older than this one, and holds as given what was let go of since. */
  past(other: readonly unknown[]): DoneBook {
    const over = this.struck();
    return new DoneBook(other.filter((k) => !isText(k) || !over.some((o) => o === k || surelySame(o, k))), this.products);
  }

  /** The host has let go of `p`; whether that was news. */
  strike(p: Purchase): boolean {
    const at = this.at(p);
    if (at < 0) return false;
    // without a name of its own the next one looks the same as this one: it is forgotten
    if (!p.token) drop(this.list, (k) => k === p.id);
    else this.list[at] = STRUCK + joinTokens(String(this.list[at]), p.token);
    return true;
  }

  /** Strikes out what the host's list, read whole, holds no more: let go of without our having heard
   *  of it, or before purchases were struck out at all. Only one that every purchase on the list
   *  (what is bought for good left out) differs from by name. Whether there was any. */
  settle(listed: readonly Purchase[]): boolean {
    let news = false;
    this.list.forEach((k, i) => {
      if (!isText(k) || !this.held(k) || !listed.every((p) => p.token && differ(p.token, k))) return;
      this.list[i] = STRUCK + k;
      news = true;
    });
    return news;
  }

  private held(k: string): boolean {
    return !isStruck(k) && !this.products(k);
  }

  /** Where `p` is written down and not struck out: under its very name rather than a like one. */
  private at(p: Purchase): number {
    const key = keyOf(p), exact = this.list.indexOf(key);
    return exact >= 0 ? exact : this.list.findIndex((k) => isText(k) && !isStruck(k) && sameToken(k, key));
  }

  private struck(): string[] {
    return this.list.filter(isText).filter(isStruck).map((k) => k.slice(STRUCK.length));
  }
}
