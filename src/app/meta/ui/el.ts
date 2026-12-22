// Building a node in one line, for the components of this directory. Text goes in as text, never as
// HTML, so a player's or a rival's name needs no escaping anywhere above.

/** What a node may hold; what a condition left empty is passed over. */
export type Kid = Node | string | null | undefined | false;

const real = (kids: readonly Kid[]): Array<Node | string> => kids.filter((k): k is Node | string => k !== null && k !== undefined && k !== false && k !== '');

/** A new element with its class and what it holds. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (kids.length) e.append(...real(kids));
  return e;
}

/** What it holds, all of it anew. */
export const fill = (e: Element, ...kids: Kid[]): void => e.replaceChildren(...real(kids));

/** A bare button that is no `.btn`: a tile, a row's icon, an entry. Its name is for a screen reader
 *  where it shows no words. */
export function tap(cls: string, onTap: () => void, name = '', ...kids: Kid[]): HTMLButtonElement {
  const b = el('button', cls, ...kids);
  b.type = 'button';
  if (name) b.setAttribute('aria-label', name);
  b.addEventListener('click', onTap);
  return b;
}

/** Sets a text only where it differs: a text written again is a layout again (docs/ENGINE.md, D199). */
export function text(e: Element, s: string): void {
  if (e.textContent !== s) e.textContent = s;
}
