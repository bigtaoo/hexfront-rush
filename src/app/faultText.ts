// What may be said of an error outside the page (D648): the words of its message that are ours or
// the browser's, and the bare file, line and column it came from. A message can carry a player's
// words: JSON.parse quotes a piece of the save it could not read, a till names its order. So
// whatever stands in quotes goes, except a name of the code after the browser's own phrases
// ("reading 'units'"), and so do addresses, long numbers, tokens and every word outside plain
// ASCII. One line, MAX_TEXT characters; never the stack.

export const MAX_TEXT = 120;

/** Before a quoted name of the code in the browsers' own messages. */
const CODE_NAME = /(?:reading|setting|evaluating|execute|access|property|on) $/;

/** `s` with nothing in it that could be a player's. */
function clean(s: string): string {
  const line = s.split('\n').find((l) => l.trim()) ?? '';
  return line
    .replace(/^(?:Uncaught |\(in promise\) )+/, '')
    .replace(/\b[a-z][a-z\d+.-]*:\/\/\S+/gi, '<url>')
    .replace(/\S+@\S+\.[a-z]{2,}\b/gi, '<mail>')
    .replace(/(["`]).*\1|["`].*$/, '<text>')
    .replace(/'([^']*)'/g, (all, name: string, at: number, whole: string) =>
      /^[\w$.()[\]]{1,40}$/.test(name) && CODE_NAME.test(whole.slice(0, at)) ? all : '<text>',
    )
    .replace(/\S*[^\x20-\x7e]\S*/g, '<text>')
    .replace(/\b(?=\w*\d)\w{16,}\b/g, '<id>')
    .replace(/\d[\d-]{3,}\d/g, '<n>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TEXT);
}

/** The error's kind and message, cleaned; of a thing thrown that is no error, only its type. */
export function faultText(err: unknown): string {
  if (err instanceof Error) return clean(`${err.name}: ${err.message}`);
  return typeof err === 'string' ? clean(err) : typeof err;
}

/** "file.js:line:column" of the first call on the error's stack; '' when there is none. */
export function faultAt(err: unknown): string {
  if (!(err instanceof Error) || !err.stack) return '';
  const m = /([\w.-]+\.[a-z]{2,5})(?:\?[^\s:)]*)?:(\d+):(\d+)/.exec(err.stack.replace(err.message, ''));
  return m ? `${m[1]}:${m[2]}:${m[3]}` : '';
}

/** Both in one, for FaultReport's `detail`: "message @file.js:line:column" (faultTele.ts reads it). */
export function faultDetail(err: unknown): string {
  const at = faultAt(err);
  return at ? `${faultText(err)} @${at}` : faultText(err);
}
