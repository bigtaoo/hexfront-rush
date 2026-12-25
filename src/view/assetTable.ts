// A picture's table (which frame is where on it) that is fetched with the picture instead of being in
// the main chunk: the troops' atlas pages' and the number glyphs' came to 185 kB of a first download
// that shows neither (D677). Asked for once; a failed load is forgotten, so the next ask starts afresh.

/** A table not in after this long is given up (art.ts STALL_MS: a line that dropped). */
export const TABLE_WAIT_MS = 20_000;
/** The wait before the second try. */
export const TABLE_RETRY_MS = 2_000;

export class AssetTable<T> {
  private loading: Promise<T> | null = null;

  constructor(private readonly url: string) {}

  /** The table: the same wait for everybody who asks while it is on its way or once it is in. */
  load(): Promise<T> {
    if (!this.loading) {
      const mine: Promise<T> = this.once()
        .catch(async () => {
          await new Promise((r) => setTimeout(r, TABLE_RETRY_MS));
          return this.once();
        })
        .catch((err: unknown) => {
          if (this.loading === mine) this.loading = null;
          throw err;
        });
      this.loading = mine;
    }
    return this.loading;
  }

  private async once(): Promise<T> {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(new Error(`${this.url}: no answer`)), TABLE_WAIT_MS);
    try {
      const res = await fetch(this.url, { signal: abort.signal });
      if (!res.ok) throw new Error(`${this.url}: ${res.status}`);
      return (await res.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }
}
