import { readdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MODES = ['light', 'dark'];

/**
 * The playground every tool opens: `PLAYGROUND` (a worktree runs its own on a port of its own), else the dev
 * server's :5183. Always ends in a slash, so a query goes straight after it.
 */
export const PLAYGROUND = (process.env.PLAYGROUND ?? 'http://127.0.0.1:5183/').replace(/\/?$/, '/');

const HERE = dirname(fileURLToPath(import.meta.url));
const PALETTES_JSON = resolve(HERE, '../../packages/tokens/dist/palettes.json');
const CATALOGUE = resolve(HERE, '../../packages/core/src/i18n/locales');

/** Every language the catalogue speaks, English first: its folder of parts and the others' files. */
export async function everyLanguage() {
  return (await readdir(CATALOGUE, { withFileTypes: true }))
    .map((entry) => (entry.isDirectory() ? entry.name : entry.name.replace(/\.json$/, '')))
    .sort((a, b) => (a === 'en' ? -1 : b === 'en' ? 1 : a.localeCompare(b)));
}

/**
 * `--flag value` pairs on top of a defaults object. Unknown flags are an error.
 * A bare `--` is dropped: pnpm forwards it into the script rather than eating it.
 */
export function parseArgs(rawArgv, defaults) {
  const argv = rawArgv.filter((token) => token !== '--');
  const args = { ...defaults };
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i];
    const value = argv[i + 1];
    if (flag === undefined || !flag.startsWith('--')) {
      throw new Error(`Expected a --flag, received "${flag}"`);
    }
    const key = flag.slice(2);
    if (!(key in defaults)) {
      throw new Error(`Unknown flag "${flag}". Known: ${Object.keys(defaults).join(', ')}`);
    }
    if (value === undefined) throw new Error(`Flag "${flag}" needs a value`);
    args[key] = value;
  }
  return args;
}

/** Palette registry, read from the token build so the two can never drift. */
export async function paletteNames() {
  const raw = await readFile(PALETTES_JSON, 'utf8');
  return JSON.parse(raw).palettes.map((palette) => palette.name);
}

/**
 * This run's share of a long pass split across machines (`--shard k/N`, CI's matrix): [k, n], the k-th of n (1-based),
 * or [1, 1] where none is named, the whole pass.
 */
export function shardOf(text) {
  if (!text) return [1, 1];
  const [k, n] = text.split('/').map(Number);
  if (!Number.isInteger(k) || !Number.isInteger(n) || k < 1 || k > n)
    throw new Error(`--shard takes k/N, the k-th of N (1 ≤ k ≤ N), not "${text}"`);
  return [k, n];
}

/**
 * The units of a pass that are a share's (`shardOf`): every share deals them out the same way, the heaviest first,
 * each to the lightest share so far (ties to the first, so units of one weight go round in their order), and keeps
 * its own, in the units' order. Each unit is one share's alone, and the shares take about the same time.
 */
export function share(units, weight, [k, n]) {
  if (n === 1) return units;
  const loads = new Array(n).fill(0);
  const owner = new Array(units.length);
  for (const at of [...units.keys()].sort((a, b) => weight(units[b]) - weight(units[a]) || a - b)) {
    const lightest = loads.indexOf(Math.min(...loads));
    loads[lightest] += weight(units[at]);
    owner[at] = lightest;
  }
  return units.filter((_, at) => owner[at] === k - 1);
}

/**
 * How every tool launches Chromium. `--disable-software-rasterizer` keeps a screenshot from hanging on a machine
 * without a usable GPU; `--disable-lcd-text` keeps text the same on every machine.
 */
export const launchOptions = { args: ['--disable-lcd-text', '--disable-software-rasterizer'] };
