// Every event the game sends and its fields, as the code has them, against the table of
// docs/meta/fix/0.12.5/telemetry.md (D655). The names and fields are read off the types: each call
// whose data is a TrackData, its first argument's literal and its second's properties. A field that
// is not always there has a `?`; `…` stands for fields that are known only at run time (the table's
// words say which). A second table lists what other lines of this version add: there either will do.
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const DOC = 'docs/meta/fix/0.12.5/telemetry.md';

class SentEvents {
  readonly all = new Map<string, Set<string>>();
  private readonly checker: ts.TypeChecker;

  constructor() {
    const host = { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} };
    const { fileNames, options } = ts.getParsedCommandLineOfConfigFile('tsconfig.json', {}, host)!;
    const mine = (f: string): boolean => f.includes('/src/app/') && !/test|Rig\.ts$/i.test(f.split('/src/app/')[1]!);
    const program = ts.createProgram(fileNames.filter(mine), options);
    this.checker = program.getTypeChecker();
    for (const file of program.getSourceFiles()) if (mine(file.fileName)) this.walk(file);
  }

  private readonly walk = (n: ts.Node): void => {
    ts.forEachChild(n, this.walk);
    if (!ts.isCallExpression(n) || !n.arguments.length) return;
    const { checker } = this, data = checker.getResolvedSignature(n)?.getParameters()[1];
    if (!data || !checker.typeToString(checker.getTypeOfSymbolAtLocation(data, n)).startsWith('TrackData')) return;
    const name = checker.getTypeAtLocation(n.arguments[0]!), names = name.isUnion() ? name.types : [name];
    // a name that is handed on was met where it was said
    if (!names.every((t) => t.isStringLiteral())) return;
    const fields = n.arguments[1] ? this.fields(n.arguments[1]) : [];
    for (const { value } of names) this.all.set(value, new Set([...(this.all.get(value) ?? []), ...fields]));
  };

  private fields(data: ts.Expression): string[] {
    const { checker } = this, type = checker.getTypeAtLocation(data), kinds = type.isUnion() ? type.types : [type];
    const list = kinds.flatMap((t) => checker.getPropertiesOfType(t).map((p) =>
      p.name + (p.flags & ts.SymbolFlags.Optional || kinds.some((k) => !k.getProperty(p.name)) ? '?' : '')));
    if (this.open(data)) list.push('…');
    return list;
  }

  /** Some of its fields are known only at run time; also what it spreads, and either way of a `? :`. */
  private open(e: ts.Expression): boolean {
    if (ts.isParenthesizedExpression(e)) return this.open(e.expression);
    if (ts.isConditionalExpression(e)) return this.open(e.whenTrue) || this.open(e.whenFalse);
    if (ts.isObjectLiteralExpression(e)) return e.properties.some((p) => ts.isSpreadAssignment(p) && this.open(p.expression));
    return this.checker.getIndexInfosOfType(this.checker.getTypeAtLocation(e)).length > 0;
  }
}

/** The rows under a heading: `| `name` | fields | … |`. */
function table(heading: string): Map<string, string[]> {
  const part = readFileSync(DOC, 'utf8').split(/^#+ /m).find((s) => s.startsWith(heading)) ?? '';
  return new Map([...part.matchAll(/^\| `([a-z_0-9]+)` \| ([^|]*) \|/gm)].map(([, name, fields]) => [name!, fields!.match(/[a-z_0-9]+\??|…/g) ?? []]));
}

describe('the table of the events', () => {
  it('has every event the code sends, with its fields, and no other', () => {
    const now = table('事件表'), later = table('别的线加的事件和字段'), sent = new SentEvents().all;
    const say = (fields: Iterable<string>): string => [...fields].sort().join(' ');
    const wrong = [...new Set([...now.keys(), ...later.keys(), ...sent.keys()])].filter((name) => {
      const code = sent.get(name), rows = [now.get(name), later.get(name)].filter((r) => r !== undefined);
      return code ? !rows.some((r) => say(r) === say(code)) : now.has(name);
    });
    expect(wrong.map((name) => `${name}: ${say(sent.get(name) ?? ['not sent'])}`)).toEqual([]);
    expect(sent.size).toBeGreaterThan(70);
  }, 120_000);
});
