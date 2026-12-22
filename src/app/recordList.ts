// The menu's list of recordings on a local host (replayBar.ts makes it): the "REC" button, and the
// panel it opens with this browser's records and, on the dev server, the disk's files; each row
// watches its recording or exports it. Shown on the menu only.

import { ENGINE_VERSION, playable } from '../sim/rules';
import type { Game } from './game';
import type { Recordings } from './replayBar';
import { BOX, BTN, clock, DISK, el } from './replayDom';
import { downloadRecord, type RecordMeta, type ReplayRecord } from './replayStore';

export class RecordList {
  private readonly btn = el('button', `${BTN}position:fixed;z-index:60;left:8px;bottom:8px;opacity:.75;`, 'REC');
  private readonly panel = el('div', `${BOX}left:8px;bottom:40px;max-height:70vh;overflow:auto;padding:8px;display:none;min-width:340px;`);

  constructor(
    g: Game,
    private readonly R: Recordings,
    private readonly dev: boolean,
  ) {
    const { btn, panel } = this;
    btn.title = 'Recorded matches (local hosts only)';
    document.body.append(btn, panel);
    btn.onclick = () => {
      const open = panel.style.display === 'none';
      panel.style.display = open ? 'block' : 'none';
      if (open) void this.fill();
    };
    g.app.ticker.add(() => {
      const show = g.state === 'menu';
      btn.style.display = show ? '' : 'none';
      if (!show) panel.style.display = 'none';
    });
  }

  /** A row's action, its failure said on screen (the store or the dev server gone meanwhile). */
  private act(what: string, fn: () => Promise<unknown>): () => void {
    return () => void fn().catch((err: unknown) => this.R.notice(`${what}: ${err instanceof Error ? err.message : String(err)}`));
  }

  private row(label: string, meta: string, open: () => void, exp: () => void): HTMLDivElement {
    const r = el('div', 'display:flex;gap:6px;align-items:center;padding:2px 0;border-bottom:1px solid #1e293b;');
    r.append(el('span', 'flex:1;white-space:nowrap;', label), el('span', 'color:#94a3b8;', meta));
    const w = el('button', BTN, '▶'), x = el('button', BTN, '⤓');
    w.title = 'watch';
    x.title = 'export';
    w.onclick = () => {
      this.panel.style.display = 'none';
      open();
    };
    x.onclick = exp;
    r.append(w, x);
    return r;
  }

  /** The panel's rows: this browser's records, then the dev server's files. */
  private async fill(): Promise<void> {
    const { R, panel } = this;
    panel.replaceChildren(el('div', 'color:#94a3b8;margin-bottom:4px;', `this browser (engine v${ENGINE_VERSION})`));
    const mine: RecordMeta[] = (await R.store?.list().catch(() => [])) ?? [];
    if (!mine.length) panel.append(el('div', 'color:#64748b;', 'none yet: play a match'));
    for (const m of mine) {
      const meta = `${m.mode} ${m.end} ${clock(m.ticks)}${!playable(m.v) ? ` v${m.v}!` : ''}`;
      const get = async (): Promise<ReplayRecord> => {
        const r = await R.store!.get(m.id);
        if (!r) throw new Error('no longer in this browser');
        return r;
      };
      panel.append(
        this.row(
          `${m.id.slice(4, 13)} ${m.label}`,
          meta,
          this.act(m.id, async () => R.watchJson(await get(), m.id)),
          this.act(m.id, async () => downloadRecord(await get())),
        ),
      );
    }
    if (!this.dev) return;
    panel.append(el('div', 'color:#94a3b8;margin:8px 0 4px;', 'dev server disk (data/local-replays)'));
    try {
      const files = ((await (await fetch(DISK)).json()) as { name: string; size: number }[]).slice(0, 30);
      for (const f of files) {
        const url = `${DISK}/${encodeURIComponent(f.name)}`;
        panel.append(
          this.row(
            f.name.replace(/\.json$/, ''),
            `${Math.ceil(f.size / 1024)} kB`,
            this.act(f.name, async () => {
              const res = await fetch(url);
              if (!res.ok) throw new Error(`disk ${res.status}`);
              R.watchJson(await res.json(), f.name);
            }),
            () => window.open(url, '_blank'),
          ),
        );
      }
    } catch {
      panel.append(el('div', 'color:#64748b;', 'no disk (not the dev server?)'));
    }
  }
}
