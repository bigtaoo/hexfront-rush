// The plain DOM the recordings' screens are built of on a local host (replayBar.ts: the notice;
// recordList.ts: the menu's list; watchBar.ts: the bar over a replay being watched): an element with
// inline styles, the box and button looks they share, a tick count as a clock, and where the dev
// server keeps its recordings on disk. None of it is in the HTML: a portal page never builds it.

import { TICK_RATE } from '../sim/fixed';

/** The dev server's recordings on disk (server/replayDisk.ts). */
export const DISK = '/__replays';

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, css: string, text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.style.cssText = css;
  if (text) e.textContent = text;
  return e;
};
export const BOX = 'position:fixed;z-index:60;background:rgba(10,16,30,.92);color:#e5e7eb;font:12px/1.4 ui-monospace,Consolas,monospace;border:1px solid #334155;border-radius:6px;';
export const BTN = 'background:#1e293b;color:#e5e7eb;border:1px solid #475569;border-radius:4px;padding:2px 7px;margin:0 2px;font:inherit;cursor:pointer;';
export const clock = (t: number): string => {
  const s = Math.floor(t / TICK_RATE);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
