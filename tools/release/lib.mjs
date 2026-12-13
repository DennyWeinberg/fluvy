import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

/** Every package.json the workspace declares (root first), from pnpm-workspace.yaml's globs. */
export async function workspaceManifests(root) {
  const workspace = await readFile(join(root, 'pnpm-workspace.yaml'), 'utf8');
  const globs = [...workspace.matchAll(/^\s*-\s*['"]?([^'"\s]+)['"]?\s*$/gm)].map((m) => m[1]);
  const files = [join(root, 'package.json')];
  for (const glob of globs) {
    if (!glob.endsWith('/*')) continue;
    const dir = join(root, glob.slice(0, -2));
    for (const entry of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
      if (!entry.isDirectory()) continue;
      const file = join(dir, entry.name, 'package.json');
      await readFile(file)
        .then(() => files.push(file))
        .catch(() => undefined);
    }
  }
  return files;
}

export const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));

/**
 * The chunks every page fetches as the bundle starts, before a card asks for anything (`started` in
 * `packages/cards/src/index.ts`): the chart engine, the room's quick actions, what says what a thermostat is doing and
 * what says what each card is. The families a device drew lately come on top (`packages/core/src/families.ts`), and a
 * language other than English its catalogue.
 */
export const AT_START = ['chart', 'quick-actions', 'doing', 'about'];

/**
 * What a page of the build in `frontend` fetches as it starts, by file (`chunks/core-<hash>.js`): the entry, the chunks
 * `names` names and every chunk they import, as far as it goes.
 */
export async function startFiles(frontend, names = AT_START) {
  const chunks = (await readdir(join(frontend, 'chunks'))).filter((file) => file.endsWith('.js'));
  const named = names.map((name) => {
    const file = chunks.find((chunk) => new RegExp(`^${name}-[\\w-]{8}\\.js$`).test(chunk));
    if (!file) throw new Error(`the build has no chunk named ${name}`);
    return `chunks/${file}`;
  });
  const files = new Set(['fluvy.js', ...named]);
  for (const file of files) {
    const code = await readFile(join(frontend, file), 'utf8');
    for (const [, next] of code.matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g))
      files.add(file.startsWith('chunks/') ? `chunks/${next}` : next);
  }
  return files;
}
