/**
 * A lazy family's English travels with its chunk. Each part (`core/src/i18n/locales/en/<part>.json`, all but
 * `core.json`) is registered (`addEnglish`) by the module that owns its words, and lands in that module's chunk only
 * when the family's group in `groups.mjs` names it — else core keeps it and nothing is saved. A module that says a
 * word of a part's namespace must then run where the part is registered: in the registering module's chunk, or in a
 * chunk that imports that one statically (the schedule sheet's imports the automations family's). Anywhere else, a
 * page that never loaded the registering chunk shows the keys: a wall that never opened `/fluvy` would say
 * `wall.back`. Read from the sources the bundle reaches, grouped as the bundle groups them.
 */
import { readdirSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { chunkOf } from '../groups.mjs';
import {
  ENGLISH,
  PACKAGES,
  readJson,
  ROOT,
  scan,
  slash,
  type Module,
  type Tables,
} from './modules.js';

/** A family's English part: its file and its tables. */
interface Part {
  readonly id: string;
  readonly tables: Tables;
}

/**
 * What is wrong with where the English parts and the words they hold are: a part core keeps, a part with words no
 * module registers, a registrar in another chunk than its part, and a module that says a part's words in a chunk that
 * neither registers the part nor imports the chunk that does.
 */
function misplaced(modules: readonly Module[], parts: readonly Part[]): string[] {
  const name = (id: string): string => slash(relative(ROOT, id));
  const problems: string[] = [];
  // the chunks each chunk imports statically: every one of them is evaluated before it is
  const edges = new Map<string, Set<string>>();
  for (const { id, imports } of modules)
    for (const target of imports) {
      const from = chunkOf(slash(id));
      const to = chunkOf(slash(target));
      if (from !== to) edges.set(from, (edges.get(from) ?? new Set()).add(to));
    }
  const loaded = (chunk: string): Set<string> => {
    const seen = new Set([chunk]);
    for (const next of seen) for (const to of edges.get(next) ?? []) seen.add(to);
    return seen;
  };
  const registered = new Map<string, string>();
  for (const part of parts) {
    const chunk = chunkOf(slash(part.id));
    if (chunk === 'core')
      problems.push(
        `${name(part.id)} lands in core: its family's group in groups.mjs must name it`,
      );
    const owners = modules.filter(({ imports }) => imports.includes(part.id));
    if (!owners.length && Object.values(part.tables).some((table) => Object.keys(table).length))
      problems.push(`${name(part.id)} has words and no module registers it`);
    for (const owner of owners)
      if (chunkOf(slash(owner.id)) !== chunk)
        problems.push(
          `${name(owner.id)} registers ${name(part.id)} from ${chunkOf(slash(owner.id))}, but the part lands in ${chunk}`,
        );
    for (const namespace of Object.keys(part.tables)) registered.set(namespace, chunk);
  }
  for (const { id, says } of modules)
    for (const namespace of says) {
      const chunk = registered.get(namespace);
      if (chunk && !loaded(chunkOf(slash(id))).has(chunk))
        problems.push(
          `${name(id)} (${chunkOf(slash(id))}) says ${namespace}, whose English the ${chunk} chunk registers`,
        );
    }
  return problems;
}

/**
 * The parts of a family still being built (its modules land a wave before its card): words no bundle module may say
 * or register yet. The card that brings the family into the bundle takes its part off this list, and must — the last
 * test fails the moment the bundle reaches it.
 */
const BEING_BUILT: ReadonlySet<string> = new Set([]);

const ALL_PARTS: readonly Part[] = readdirSync(ENGLISH)
  .filter((file) => file.endsWith('.json') && file !== 'core.json')
  .map((file) => ({ id: join(ENGLISH, file), tables: readJson<Tables>(join(ENGLISH, file)) }));
const PARTS = ALL_PARTS.filter(({ id }) => !BEING_BUILT.has(basename(id)));
const TABLES: Tables = Object.assign(
  readJson<Tables>(join(ENGLISH, 'core.json')),
  ...ALL_PARTS.map((part) => part.tables),
);
const MODULES = scan(TABLES);
const sayers = (namespace: string): string[] =>
  MODULES.filter(({ says }) => says.has(namespace)).map(({ id }) => slash(relative(ROOT, id)));

describe('a family’s English', () => {
  it('is said only where its chunk has registered it', () => {
    expect(misplaced(MODULES, PARTS)).toEqual([]);
  });

  it('is said somewhere, every namespace with words: the guard sees who says them', () => {
    for (const { tables } of PARTS)
      for (const [namespace, table] of Object.entries(tables))
        if (Object.keys(table).length) expect(sayers(namespace), namespace).not.toEqual([]);
    expect(sayers('panel')).toContain('packages/cards/src/panel/panel.ts');
    expect(sayers('energy-flow')).toContain('packages/cards/src/grid/grid-card.ts');
    expect(sayers('history-bars')).toContain(
      'packages/cards/src/history-bars/history-bars-editor.ts',
    );
    expect(sayers('automations')).toContain(
      'packages/cards/src/automations/sheet/schedule-sheet.ts',
    );
    // the wall's pieces say core's `wall`, never the panel's words
    expect(sayers('wall').sort()).toEqual([
      'packages/cards/src/wall/back.ts',
      'packages/cards/src/wall/corner.ts',
      'packages/cards/src/wall/screensaver.ts',
      'packages/cards/src/wall/toast.ts',
    ]);
  });

  it('is reported where a page could show its keys', () => {
    const at = (
      path: string,
      imports: readonly string[] = [],
      says: readonly string[] = [],
    ): Module => ({
      id: join(PACKAGES, path),
      imports: imports.map((target) => join(PACKAGES, target)),
      says: new Set(says),
    });
    const panel = { id: join(ENGLISH, 'panel.json'), tables: { panel: { back: 'Back' } } };
    const stray = { id: join(ENGLISH, 'stray.json'), tables: { stray: { word: 'Word' } } };
    expect(
      misplaced(
        [
          at('cards/src/panel/english.ts', ['core/src/i18n/locales/en/panel.json']),
          at('cards/src/panel/panel.ts', ['cards/src/panel/english.ts'], ['panel']),
          // the panel's chunk is imported statically: its words are here
          at('cards/src/strategy/views.ts', ['cards/src/panel/panel.ts'], ['panel']),
          // a wall that never opened the panel
          at('cards/src/wall/back.ts', [], ['panel']),
          at('cards/src/media/english.ts', ['core/src/i18n/locales/en/stray.json']),
        ],
        [panel, stray],
      ),
    ).toEqual([
      "packages/core/src/i18n/locales/en/stray.json lands in core: its family's group in groups.mjs must name it",
      'packages/cards/src/media/english.ts registers packages/core/src/i18n/locales/en/stray.json from media, but the part lands in core',
      'packages/cards/src/wall/back.ts (wall) says panel, whose English the panel chunk registers',
    ]);
  });

  it('waits for a family still being built: nothing the bundle reaches registers or says its words yet', () => {
    for (const part of ALL_PARTS.filter(({ id }) => BEING_BUILT.has(basename(id)))) {
      const registrars = MODULES.filter(({ imports }) => imports.includes(part.id));
      expect(
        registrars.map(({ id }) => slash(relative(ROOT, id))),
        `${basename(part.id)} is in the bundle now: take it off BEING_BUILT`,
      ).toEqual([]);
      for (const namespace of Object.keys(part.tables))
        expect(sayers(namespace), namespace).toEqual([]);
      // its group names it, so the card's chunk will carry it
      expect(chunkOf(slash(part.id))).not.toBe('core');
    }
  });
});
