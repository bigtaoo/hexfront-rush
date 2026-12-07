// index.html's inline loading-screen script (D184), run against a few stand-in elements.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoadScreen } from './loading';

const HTML = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const SCRIPT = /<script>\n(\/\/ The loading screen's own few lines[\s\S]*?)<\/script>/.exec(HTML)?.[1] ?? '';

/** A stand-in element: its classes, style, text, attributes and click handlers. */
const element = () => {
  const classes = new Set<string>();
  const clicks: (() => void)[] = [];
  const attrs: Record<string, string> = {};
  return {
    classes,
    clicks,
    attrs,
    style: {} as Record<string, string>,
    textContent: '',
    classList: {
      add: (...c: string[]) => c.forEach((x) => classes.add(x)),
      remove: (...c: string[]) => c.forEach((x) => classes.delete(x)),
    },
    setAttribute: (k: string, v: string) => void (attrs[k] = v),
    addEventListener: (_t: string, f: () => void) => void clicks.push(f),
  };
};

/** The script run on a fresh screen. */
const page = () => {
  const parts = { '.bar': element(), '.bar i': element(), '.pct': element(), '.retry': element() };
  const root = { ...element(), querySelector: (sel: keyof typeof parts) => parts[sel] };
  const reload = vi.fn();
  const win: { location: { reload: () => void }; __hfLoad?: LoadScreen } = { location: { reload } };
  new Function('window', 'document', SCRIPT)(win, { getElementById: (id: string) => (id === 'loading' ? root : null) });
  return { root, parts, reload, screen: win.__hfLoad! };
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('the page’s loading screen', () => {
  it('is in the page, ahead of the game’s entry', () => {
    expect(SCRIPT).toContain('__hfLoad');
    expect(HTML.indexOf(SCRIPT)).toBeLessThan(HTML.indexOf('/src/main.ts'));
  });

  it('creeps a little while nothing is known, and stops short of the first real step', () => {
    const { parts } = page();
    vi.advanceTimersByTime(20_000);
    expect(parts['.bar i'].style['clipPath']).toBe('inset(0 96.0% 0 0 round 6px)');
    expect(parts['.pct'].textContent).toBe('4%');
  });

  it('shows the figure and the clip it is told, the figure rounded down', () => {
    const { parts, screen } = page();
    screen.set(0.629);
    expect(parts['.bar i'].style['clipPath']).toBe('inset(0 37.1% 0 0 round 6px)');
    expect(parts['.pct'].textContent).toBe('62%');
    expect(parts['.bar'].attrs['aria-valuenow']).toBe('62');
    screen.set(1);
    expect(parts['.pct'].textContent).toBe('100%');
    expect(parts['.bar i'].style['clipPath']).toBe('inset(0 0.0% 0 0 round 6px)');
  });

  it('puts up the reload button after a long while with nothing new, and takes it down when something comes', () => {
    const { root, parts, reload, screen } = page();
    screen.set(0.1);
    vi.advanceTimersByTime(24_000);
    screen.set(0.2);
    vi.advanceTimersByTime(24_000);
    expect(root.classes.has('failed')).toBe(false);
    screen.set(0.2);
    vi.advanceTimersByTime(1_000);
    expect(root.classes.has('failed')).toBe(true);
    parts['.retry'].clicks.forEach((f) => f());
    expect(reload).toHaveBeenCalledTimes(1);
    screen.set(0.3);
    expect(root.classes.has('failed')).toBe(false);
  });

  it('watches from the start: an entry that never runs still gets the button', () => {
    const { root } = page();
    vi.advanceTimersByTime(25_000);
    expect(root.classes.has('failed')).toBe(true);
  });

  it('stops watching once the game is up, and covers a later wait without the button', () => {
    const { root, screen } = page();
    screen.set(1);
    screen.done();
    expect(root.classes.has('hidden')).toBe(true);
    screen.set(0);
    screen.show();
    vi.advanceTimersByTime(120_000);
    expect(root.classes.has('hidden')).toBe(false);
    expect(root.classes.has('failed')).toBe(false);
    screen.hide();
    expect(root.classes.has('hidden')).toBe(true);
  });

  it('shows the button over everything when the start fails', () => {
    const { root, screen } = page();
    screen.done();
    screen.fail();
    expect(root.classes.has('hidden')).toBe(false);
    expect(root.classes.has('failed')).toBe(true);
  });
});
