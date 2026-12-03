// Deterministic state hash (after Holy Kicker's engine/core/hash): FNV-1a over a canonical walk.
// Object keys are visited sorted, so insertion order never matters. A non-integer number throws
// with its path: a float that sneaks into the sim state is a determinism bug and must be loud.
// So does undefined, in tests and the dev build: JSON (a snapshot, a replay) drops a key that
// holds it, so a state that hashed one way would hash another once written down and read back.
// In a shipped build it hashes like null (as it always did) and warns once: a hash runs every
// second of every match, and a match that stops dead is worse than a check that can drift.
// The path is only spelled out when it throws: the walk keeps a stack of keys, not a string per
// node.


function strictByDefault(): boolean {
  const env = (import.meta as { env?: { DEV?: boolean } }).env;
  if (env?.DEV) return true;
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return !!proc?.env?.VITEST;
}

/** The hasher: `strict` says whether undefined throws (tests, the dev build) or hashes like null
 *  and warns once (a shipped build, the relay). */
export class StateHasher {
  readonly strict: boolean;
  private warned = false;

  constructor(strict = strictByDefault()) {
    this.strict = strict;
  }

  hash(root: unknown): number {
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
          if (this.strict) throw new Error(`hashState: undefined at ${where()} (use null, or leave the key out)`);
          if (!this.warned) {
            this.warned = true;
            console.warn(`hashState: undefined at ${where()}, hashed as null`);
          }
          word(0xffffffff);
          return;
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
}

/** The one hasher the game, the relay and the tools share. */
export const stateHasher = new StateHasher();

/** stateHasher.hash, by the name every caller knows. */
export const hashState = (root: unknown): number => stateHasher.hash(root);
