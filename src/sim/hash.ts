// Deterministic state hash (after Holy Kicker's engine/core/hash): FNV-1a over a canonical walk.
// Object keys are visited sorted, so insertion order never matters. A non-integer number throws
// with its path: a float that sneaks into the sim state is a determinism bug and must be loud.
// So does undefined: it used to hash like null, but JSON (a snapshot, a replay) drops a key that
// holds it, so a state that hashed one way would hash another once written down and read back.
// The path is only spelled out when it throws: the walk keeps a stack of keys, not a string per
// node.

export function hashState(root: unknown): number {
  let h = 0x811c9dc5;
  const word = (w: number) => {
    for (let k = 0; k < 4; k++) {
      h ^= (w >>> (k * 8)) & 0xff;
      h = Math.imul(h, 0x01000193);
    }
  };
  /** The keys from the root down to the value being walked. */
  const at: (string | number)[] = [];
  const where = () => '$' + at.map((k) => (typeof k === 'number' ? `[${k}]` : `.${k}`)).join('');
  const num = (v: number) => {
    if (!Number.isSafeInteger(v)) throw new Error(`hashState: non-integer ${v} at ${where()}`);
    word(v >>> 0);
    word(Math.floor(v / 4294967296) >>> 0);
  };
  const str = (s: string) => {
    word(s.length);
    for (let i = 0; i < s.length; i++) word(s.charCodeAt(i));
  };
  const walk = (v: unknown): void => {
    if (v === null) {
      word(0xffffffff);
      return;
    }
    switch (typeof v) {
      case 'number':
        num(v);
        return;
      case 'boolean':
        word(v ? 1 : 0);
        return;
      case 'string':
        str(v);
        return;
      case 'object':
        break;
      case 'undefined':
        throw new Error(`hashState: undefined at ${where()} (use null, or leave the key out)`);
      default:
        throw new Error(`hashState: unsupported ${typeof v} at ${where()}`);
    }
    if (Array.isArray(v) || ArrayBuffer.isView(v)) {
      const list = v as ArrayLike<unknown>;
      word(list.length);
      for (let i = 0; i < list.length; i++) {
        at.push(i);
        walk(list[i]);
        at.pop();
      }
      return;
    }
    const o = v as Record<string, unknown>;
    // keys are sorted right here, the one place the order is fixed
    for (const k of Object.keys(o).sort()) {
      str(k);
      at.push(k);
      walk(o[k]);
      at.pop();
    }
  };
  walk(root);
  return h >>> 0;
}
