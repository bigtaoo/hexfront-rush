// The fault guard's restart mark (faultGuard.ts): when this tab last reloaded itself for a fault,
// kept across the reload so a fault that comes back does not reload it again at once. On the web it
// is kept in the tab's sessionStorage. Playgama allows no browser storage but the Bridge's (rule
// 3.2.1, host.ts), so there it goes in the page's own history entry (history.state, which a reload
// keeps and which is no store); where even that is missing no restart can be marked, and the page
// never restarts itself: the guard recovers, rests and recovers again.

import { playgamaBuild } from './host';

/** A restart this soon after the last one is not tried again (the time is kept across the reload). */
export const RESTART_GAP_MS = 10 * 60_000;
/** sessionStorage key of the last restart's time. */
export const RESTART_KEY = 'hexfront_fault_restart';

export type SessionStore = Pick<Storage, 'getItem' | 'setItem'>;

type HistoryLike = Pick<History, 'state' | 'replaceState'>;

export class RestartMark {
  /** `where` finds the store each time the mark is read or written: sessionStorage on the web
   *  (undefined where the browser denies it), the history entry on Playgama (null where there is
   *  none, and so no restart is made). */
  constructor(private readonly where: () => SessionStore | undefined | null = RestartMark.session) {}

  /** The mark in this page's history entry (merged into whatever state it has): a reload keeps it,
   *  the tab's back / forward and other pages never see it; null without a history. */
  static inHistory(h: HistoryLike | undefined): SessionStore | null {
    if (!h || typeof h.replaceState !== 'function') return null;
    const state = (): Record<string, unknown> => {
      const s: unknown = h.state;
      return s && typeof s === 'object' ? (s as Record<string, unknown>) : {};
    };
    return {
      getItem: (k) => {
        const v = state()[k];
        return typeof v === 'string' ? v : null;
      },
      setItem: (k, v) => h.replaceState({ ...state(), [k]: v }, ''),
    };
  }

  /** This page's store for the mark: the history entry on Playgama, sessionStorage elsewhere. */
  static session(portal = playgamaBuild()): SessionStore | undefined | null {
    try {
      return portal ? RestartMark.inHistory(globalThis.history) : globalThis.sessionStorage;
    } catch {
      return portal ? null : undefined;
    }
  }

  /** True when this tab restarted for a fault less than RESTART_GAP_MS ago; always true where no
   *  restart can be marked (`null`: Playgama without a history), so the guard rests there instead. */
  lately(now = Date.now()): boolean {
    const store = this.where();
    if (store === null) return true;
    try {
      const at = Number(store?.getItem(RESTART_KEY));
      return at > 0 && now - at < RESTART_GAP_MS;
    } catch {
      return false;
    }
  }

  /** Notes a restart now, for lately() after the reload. */
  mark(now = Date.now()): void {
    try {
      this.where()?.setItem(RESTART_KEY, String(now));
    } catch {
      /* without it a fault that comes back restarts again after STRIKES recoveries */
    }
  }
}
