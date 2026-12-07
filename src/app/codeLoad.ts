// The game's code, its bytes counted as they come in, before it is run (D184). The page's entry is a
// few kilobytes; the game (app/boot.ts and all it imports) and the chunks Pixi imports on its way to
// the first frame are ~1 MB, most of what a slow line waits for, and an import() says nothing of how
// far it has got. So the start fetches them first, reading each answer as a stream against the
// sizes the build wrote into the page (<meta name="hf-code">, scripts/codeMeta.mjs), and the bar
// moves with every piece; then it imports them, from the browser's cache.
//
// Then it asks for every one of them at once (modulepreload): an import finds its file in the cache
// but may still ask the server whether it changed, and those questions go out together rather than
// one chunk's imports after another. An answer the cache may not keep (no-store) is not read: the
// import would only fetch it again. A file that fails here counts as in: its import fetches it again
// and says what went wrong. With no <meta> (the dev server) there is nothing to count.

/** One file of the game's code: its name next to the entry, its size before compression. */
export interface CodeFile {
  readonly name: string;
  readonly bytes: number;
}

/** The files in <meta name="hf-code">: "name:bytes,name:bytes". */
export const readCodeMeta = (content: string | null | undefined): CodeFile[] =>
  (content ?? '')
    .split(',')
    .map((part) => /^([^:/]+):(\d+)$/.exec(part.trim()))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({ name: m[1]!, bytes: Number(m[2]) }));

export class CodeLoad {
  constructor(
    private readonly files: readonly CodeFile[],
    /** where the files sit: the entry's own folder */
    private readonly base: string,
    private readonly get: (url: string) => Promise<Response> = (url) => fetch(url),
    private readonly doc: Document | null = typeof document === 'undefined' ? null : document,
  ) {}

  /** The files this page's build named, next to `base`. */
  static fromPage(base: string): CodeLoad {
    const meta = typeof document === 'undefined' ? null : document.querySelector<HTMLMetaElement>('meta[name="hf-code"]');
    return new CodeLoad(readCodeMeta(meta?.content), base);
  }

  url(name: string): string {
    return new URL(name, this.base).href;
  }

  /** Every file fetched, `progress` told the share of the bytes in (0..1) as they come. */
  async run(progress: (f: number) => void): Promise<void> {
    const total = this.files.reduce((sum, f) => sum + f.bytes, 0);
    if (total <= 0) return;
    let got = 0;
    const tick = (n: number): void => {
      if (n <= 0) return;
      got += n;
      progress(Math.min(1, got / total));
    };
    await Promise.all(this.files.map((f) => this.take(f, tick)));
    this.preload();
  }

  /** One file read through, every piece told to `tick`; whatever it did not count, counted at the end. */
  private async take(file: CodeFile, tick: (n: number) => void): Promise<void> {
    let counted = 0;
    try {
      const res = await this.get(this.url(file.name));
      if (!res.ok || !res.body || /no-store/i.test(res.headers.get('cache-control') ?? '')) {
        await res.body?.cancel().catch(() => {});
        return;
      }
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const n = Math.min(value.byteLength, file.bytes - counted);
        counted += n;
        tick(n);
      }
    } catch {
      // the import that follows fetches it again, and fails there with the reason if it must
    } finally {
      tick(file.bytes - counted);
    }
  }

  /** A modulepreload link per file: their checks with the server go out together. */
  private preload(): void {
    const doc = this.doc;
    if (!doc) return;
    for (const f of this.files) {
      const link = doc.createElement('link');
      link.rel = 'modulepreload';
      link.crossOrigin = '';
      link.href = this.url(f.name);
      doc.head.append(link);
    }
  }
}
