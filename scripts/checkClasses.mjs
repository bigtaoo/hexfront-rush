// Fails on the two shapes ENGINE.md "Classes" rules out, in every .ts file under src/:
//  - more than one class in a file (tests included): one feature, one class, one file;
//  - a "partial class": a top-level function (declared, or an arrow / function expression bound to
//    a top-level const) that takes an instance of one of the project's own classes as a parameter.
//    Such a function is a method of that class written outside it; it belongs in the class, or in
//    a feature class of its own that is handed the instance in its constructor. Test files may keep
//    such helpers (they drive the classes from outside by design);
//  - a module-level `let` outside tests: state kept by the module turns its functions into a
//    hidden singleton feature; it belongs to a class instance (one the caller owns or shares).
// Pure helpers that take plain data (interfaces, numbers, arrays) are not classes' parts and stay
// functions. Parsed with the TypeScript compiler, so comments and strings never count.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (name.endsWith('.ts') && !name.endsWith('.d.ts')) yield p;
  }
}

const files = [...walk(join(ROOT, 'src'))].map((p) => {
  const rel = relative(ROOT, p).split(sep).join('/');
  return { rel, test: /\.test\.ts$|^src\/test\//.test(rel), sf: ts.createSourceFile(rel, readFileSync(p, 'utf8'), ts.ScriptTarget.Latest, true) };
});

/** Every class the project declares, by name (top level of any non-test file). */
const classes = new Set();
for (const f of files) {
  if (f.test) continue;
  for (const s of f.sf.statements) if (ts.isClassDeclaration(s) && s.name) classes.add(s.name.text);
}

/** The project classes a parameter's type names (`Game`, `Game | null`, `readonly Engine[]` all count). */
function classesIn(type) {
  const out = [];
  const visit = (n) => {
    if (ts.isTypeReferenceNode(n) && ts.isIdentifier(n.typeName) && classes.has(n.typeName.text)) out.push(n.typeName.text);
    ts.forEachChild(n, visit);
  };
  if (type) visit(type);
  return out;
}

const errors = [];
for (const f of files) {
  const line = (n) => f.sf.getLineAndCharacterOfPosition(n.getStart(f.sf)).line + 1;
  const decls = f.sf.statements.filter((s) => ts.isClassDeclaration(s));
  if (decls.length > 1) errors.push(`${f.rel}: ${decls.length} classes (${decls.map((d) => d.name?.text ?? '?').join(', ')}): one class per file`);
  if (f.test) continue;
  const fns = [];
  for (const s of f.sf.statements) {
    if (ts.isFunctionDeclaration(s)) fns.push([s.name?.text ?? 'default', s]);
    else if (ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations) {
        const init = d.initializer;
        if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) && ts.isIdentifier(d.name)) fns.push([d.name.text, init]);
      }
    }
  }
  for (const s of f.sf.statements) {
    if (ts.isVariableStatement(s) && !(s.declarationList.flags & (ts.NodeFlags.Const | ts.NodeFlags.Using))) {
      const names = s.declarationList.declarations.map((d) => d.name.getText(f.sf)).join(', ');
      errors.push(`${f.rel}:${line(s)}: module-level let ${names}: state belongs to a class instance`);
    }
  }
  for (const [name, fn] of fns) {
    const hit = fn.parameters.flatMap((p) => classesIn(p.type));
    if (hit.length) errors.push(`${f.rel}:${line(fn)}: ${name}() takes ${[...new Set(hit)].join(', ')}: a method outside its class`);
  }
}

if (errors.length) {
  console.error(`Classes (ENGINE.md "Classes"): ${errors.length} problem(s)\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`classes ok (${files.length} files, one class each at most, no functions on a class from outside)`);
