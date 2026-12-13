#!/usr/bin/env node
/**
 * Every interaction suite, one after the other, in a real Chromium against the playground on :5183 (start it with
 * `FLUVY_NO_HMR=1 pnpm --filter @fluvy/playground dev`, or the built one: docs/development.md). Each suite prints its
 * own pass / fail lines; this prints one line per suite at the end and exits 1 when any suite failed — what
 * `pnpm visual` and CI run.
 *   node visual.mjs                 every tools/render/interactions*.mjs
 *   node visual.mjs panel history   only those (the part of the file name after "interactions-")
 *   node visual.mjs --jobs 8        that many suites at once, each one's lines printed together when it ends (the
 *                                   suites share nothing but the playground; CI runs them one after the other)
 *   node visual.mjs --shard 2/4     the second of four shares of them (CI's matrix, a machine a share)
 *   node visual.mjs --write-seconds what each took, written to suite-seconds.json (below)
 * A suite whose head says `@parts N` runs as N processes, `FLUVY_SUITE_PART=k/N` each (lib/suite.mjs `mine()`), so a
 * long walk takes N slots at once where suites run at once, and N turns one after the other where they do not.
 * How long each suite and part takes is kept in `suite-seconds.json` (one after the other on CI's runner; a suite it
 * does not list weighs as its middle one): the longest start first, as one started last would keep the run waiting,
 * and a share of a split run is dealt by them, so the shares take about the same time.
 */
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { share, shardOf } from './lib.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name) => {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
};
const jobs = Math.max(1, Number(option('--jobs') ?? 1) || 1);
const shard = shardOf(option('--shard'));
const writeSeconds = args.includes('--write-seconds');
const wanted = args.filter(
  (arg, at) => !arg.startsWith('--') && !['--jobs', '--shard'].includes(args[at - 1]),
);
const keyOf = (name) => name.replace(/^interactions-?|\.mjs$/g, '') || 'base';
const suites = (await readdir(here))
  .filter((name) => /^interactions(-[\w-]+)?\.mjs$/.test(name))
  .sort();
const missing = wanted.filter((key) => !suites.some((name) => keyOf(name) === key));
if (missing.length) {
  console.error(`no suite matches ${missing.join(', ')}`);
  process.exit(1);
}

/** Every process there is to run: a suite, or each part of a suite in parts. */
const every = [];
for (const name of suites) {
  const parts = Number((await readFile(join(here, name), 'utf8')).match(/@parts (\d+)/)?.[1] ?? 1);
  for (let k = 1; k <= parts; k++)
    every.push({ name, label: parts > 1 ? `${name} ${k}/${parts}` : name, part: `${k}/${parts}` });
}

/** How long each took, by its label (`suite-seconds.json`); one it does not list weighs as the middle one. */
const SECONDS = join(here, 'suite-seconds.json');
/** What the file says about itself (JSON has no comments). */
const ABOUT = [
  "How long each interaction suite (each part of one in parts) took, one after the other on CI's runner, in seconds: visual.mjs starts the longest first and deals the suites to the shares of a split run by them (`--shard k/N`), so the shares take about the same time. A suite not listed weighs as the middle one.",
  'Rewrite it with `node tools/render/visual.mjs --write-seconds` after a run of the suites, one at a time as CI runs them (a suite not run keeps its time); see docs/development.md.',
];
const kept = JSON.parse(await readFile(SECONDS, 'utf8').catch(() => '{}')).seconds ?? {};
const listed = Object.values(kept).sort((a, b) => a - b);
const middle = listed[Math.floor(listed.length / 2)] ?? 1;
const weight = ({ label }) => kept[label] ?? middle;

/** This run's: the suites named (every one where none is), its share of them (`--shard`), the longest first. */
const tasks = share(
  every.filter(({ name }) => !wanted.length || wanted.includes(keyOf(name))),
  weight,
  shard,
).sort((a, b) => weight(b) - weight(a) || a.label.localeCompare(b.label));

const run = ({ name, label, part }) =>
  new Promise((resolve) => {
    const started = Date.now();
    // one at a time a suite speaks as it goes; several at once, each keeps its lines until it ends
    if (jobs === 1) console.log(`\n━━ ${label}`);
    const child = spawn(process.execPath, [join(here, name)], {
      stdio: jobs === 1 ? 'inherit' : ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, FLUVY_SUITE_PART: part },
    });
    const lines = [];
    child.stdout?.on('data', (chunk) => lines.push(chunk));
    child.stderr?.on('data', (chunk) => lines.push(chunk));
    child.on('close', (code) => {
      if (jobs > 1) process.stdout.write(`\n━━ ${label}\n${Buffer.concat(lines).toString()}`);
      resolve({ name: label, code: code ?? 1, seconds: (Date.now() - started) / 1000 });
    });
  });

const results = [];
const queue = [...tasks];
await Promise.all(
  Array.from({ length: Math.min(jobs, tasks.length) }, async () => {
    for (let task = queue.shift(); task; task = queue.shift()) results.push(await run(task));
  }),
);
results.sort((a, b) => a.name.localeCompare(b.name));

console.log('\n━━ summary');
for (const { name, code, seconds } of results)
  console.log(`${code === 0 ? '✓' : '✗'} ${name} (${seconds.toFixed(0)} s)`);
const failed = results.filter((r) => r.code !== 0).length;
console.log(`${results.length - failed}/${results.length} suites and parts passed`);

if (writeSeconds) {
  // what this run took; a suite it did not run keeps its time, and one that is gone (or parted anew) loses it
  const labels = new Set(every.map(({ label }) => label));
  const seconds = Object.fromEntries(
    Object.entries({
      ...kept,
      ...Object.fromEntries(results.map(({ name, seconds }) => [name, Math.round(seconds)])),
    })
      .filter(([label]) => labels.has(label))
      .sort(([a], [b]) => a.localeCompare(b)),
  );
  const prettier = await import('prettier');
  const body = JSON.stringify({ about: ABOUT, seconds });
  const config = (await prettier.resolveConfig(SECONDS)) ?? {};
  await writeFile(SECONDS, await prettier.format(body, { ...config, filepath: SECONDS }));
  console.log(`${SECONDS}: ${Object.keys(seconds).length} suites and parts`);
}
process.exit(failed ? 1 : 0);
