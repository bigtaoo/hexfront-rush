// The rules behind scripts/checkLive.mjs, apart from the network and the disk so the tests can run
// them: which build a page is, read out of the code it names (D686). `__HF_BUILD__` (buildId.mjs)
// lies as a string in the boot chunk, and index.html names that chunk in its hf-code meta
// (codeMeta.mjs), so a page can be asked without running it.

/** The code files a page names, each once, the boot chunk first: that is where the id is today. */
export function codeNames(html) {
  const names = [...new Set(html.match(/[\w-]+-[\w-]{8}\.js\b/g) ?? [])];
  const rank = (n) => (n.startsWith('boot-') ? 0 : 1);
  return names.sort((a, b) => rank(a) - rank(b));
}

/** The first build id with a commit in a file's text, '' without one. */
export const idIn = (code) => /(?<![\d.])\d+\.\d+\.\d+\+[0-9a-f]{7,40}(-dirty)?(?![\w-])/.exec(code)?.[0] ?? '';

/**
 * What is wrong with a page that should be build `id`, '' when it is that build. `read` answers a
 * path of the build ('index.html', 'assets/…') with its text; what it throws is the complaint.
 */
export async function pageProblem(id, read) {
  if (idIn(id) !== id) return `"${id}" names no commit: nothing to tell one build from another by`;
  try {
    const names = codeNames(await read('index.html'));
    if (!names.length) return 'index.html names no code';
    for (const name of names) {
      const found = idIn(await read(`assets/${name}`));
      if (found) return found === id ? '' : `it is ${found}, not ${id}`;
    }
    return `none of the ${names.length} code files index.html names holds a build id`;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}
