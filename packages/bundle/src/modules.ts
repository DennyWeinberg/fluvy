/**
 * The bundle's modules as the guards of its words read them (`english.test.ts`, `languages.test.ts`): what each one
 * imports statically, what it fetches later, and the namespaces it says words of. Read from the sources the bundle
 * reaches from its entry, never from a build.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

export const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
export const PACKAGES = join(ROOT, 'packages');
/** English's parts (`core.json`, and one per lazy family). */
export const ENGLISH = join(PACKAGES, 'core', 'src', 'i18n', 'locales', 'en');
export const slash = (path: string): string => path.replace(/\\/g, '/');

export type Tables = Readonly<Record<string, Readonly<Record<string, string>>>>;

/** A module as the guards see it: what it imports statically, and the namespaces it says words of. */
export interface Module {
  readonly id: string;
  readonly imports: readonly string[];
  readonly says: ReadonlySet<string>;
}

export const readJson = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8')) as T;

/** Each workspace package by name: its folder and its exports (`.`, `./activity`, `./locales/en/*.json`). */
const WORKSPACE = new Map(
  readdirSync(PACKAGES)
    .filter((folder) => existsSync(join(PACKAGES, folder, 'package.json')))
    .map((folder) => {
      const { name, exports = {} } = readJson<{ name: string; exports?: Record<string, string> }>(
        join(PACKAGES, folder, 'package.json'),
      );
      return [name, { folder: join(PACKAGES, folder), exports }] as const;
    }),
);

/** Where an import leads: a file of the workspace (a `.js` import is its `.ts` source), else undefined (Lit, Node). */
function resolveImport(specifier: string, from: string): string | undefined {
  if (specifier.startsWith('.')) {
    const path = join(dirname(from), specifier);
    const source = path.replace(/\.js$/, '.ts');
    return existsSync(source) ? source : path;
  }
  const [scope = '', name = '', ...rest] = specifier.split('/');
  const pkg = WORKSPACE.get(`${scope}/${name}`);
  if (!pkg) return undefined;
  const sub = ['.', ...rest].join('/');
  for (const [key, target] of Object.entries(pkg.exports)) {
    const star = key.indexOf('*');
    if (star < 0) {
      if (key === sub) return join(pkg.folder, target);
      continue;
    }
    const tail = key.slice(star + 1);
    if (sub.startsWith(key.slice(0, star)) && sub.endsWith(tail))
      return join(pkg.folder, target.replace('*', sub.slice(star, sub.length - tail.length)));
  }
  return undefined;
}

/**
 * An import that brings only types (`import type`, or every name marked `type`): never taken for a chunk's import,
 * so the guards err on the strict side.
 */
function typeOnly(clause: ts.ImportClause | undefined): boolean {
  // `import './x.js'`: for its effects
  if (!clause) return false;
  if (clause.isTypeOnly) return true;
  const names = clause.namedBindings;
  return (
    !clause.name &&
    names !== undefined &&
    ts.isNamedImports(names) &&
    names.elements.length > 0 &&
    names.elements.every((element) => element.isTypeOnly)
  );
}

/**
 * The names a module calls `strings` by, as it imports it (`strings`, or `strings as words`); a helper of its own that
 * goes by the name (`strings(language, key)`) is not it.
 */
function stringsNames(source: ts.SourceFile): Set<string> {
  const names = new Set<string>();
  for (const statement of source.statements) {
    const bindings = ts.isImportDeclaration(statement)
      ? statement.importClause?.namedBindings
      : undefined;
    if (bindings && ts.isNamedImports(bindings))
      for (const { name, propertyName } of bindings.elements)
        if ((propertyName ?? name).text === 'strings') names.add(name.text);
  }
  return names;
}

/**
 * A module's static imports, the modules it fetches later (`import('…')`), and the namespaces it says words of: each
 * one it asks `strings()` for (under whatever name it imports it), and each key it names in full
 * (`'energy-flow.grid'`, or a template's head that starts a key, `` `history-bars.${kind}` ``) — a key of the
 * catalogue, so an entity id (`camera.porch`) or a file name (`history.csv`) is not one.
 */
function read(id: string, tables: Tables): { module: Module; later: string[] } {
  const imports: string[] = [];
  const later: string[] = [];
  const says = new Set<string>();
  if (!id.endsWith('.ts')) return { module: { id, imports, says }, later };
  const lead = (specifier: string, list: string[]): void => {
    const target = resolveImport(specifier, id);
    if (target) list.push(target);
  };
  const named = (text: string, whole: boolean): void => {
    const dot = text.indexOf('.');
    const table = dot > 0 ? tables[text.slice(0, dot)] : undefined;
    const key = text.slice(dot + 1);
    if (table && Object.keys(table).some((own) => (whole ? own === key : own.startsWith(key))))
      says.add(text.slice(0, dot));
  };
  const source = ts.createSourceFile(id, readFileSync(id, 'utf8'), ts.ScriptTarget.ES2022, true);
  const asks = stringsNames(source);
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node)) {
      if (!typeOnly(node.importClause) && ts.isStringLiteral(node.moduleSpecifier))
        lead(node.moduleSpecifier.text, imports);
      return;
    }
    if (ts.isExportDeclaration(node)) {
      if (!node.isTypeOnly && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier))
        lead(node.moduleSpecifier.text, imports);
      return;
    }
    if (ts.isCallExpression(node)) {
      const [first] = node.arguments;
      if (
        node.expression.kind === ts.SyntaxKind.ImportKeyword &&
        first &&
        ts.isStringLiteral(first)
      )
        lead(first.text, later);
      else if (ts.isIdentifier(node.expression) && asks.has(node.expression.text))
        for (const argument of node.arguments)
          if (ts.isStringLiteral(argument)) says.add(argument.text);
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
      named(node.text, true);
    else if (ts.isTemplateExpression(node)) named(node.head.text, false);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return { module: { id, imports, says }, later };
}

/** Every module the bundle reaches from its entry, statically or later. */
export function scan(
  tables: Tables,
  entry = join(PACKAGES, 'bundle', 'src', 'index.ts'),
): Module[] {
  const seen = new Map<string, Module>();
  const queue = [entry];
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    if (seen.has(id)) continue;
    const { module, later } = read(id, tables);
    seen.set(id, module);
    queue.push(...module.imports, ...later);
  }
  return [...seen.values()];
}
