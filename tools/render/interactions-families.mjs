#!/usr/bin/env node
/**
 * The cards' families on demand (1.29), on the built bundle (run `pnpm build` first) under a dashboard Home Assistant
 * 2026.12 builds (`lib/ha-cards.mjs`: its loader, its error card kept hidden two seconds and built again the moment
 * the tag is defined, `hui-card`, its stacks and conditional card, edit mode, the card picker, a card's editor), and
 * proves, on a device that has shown no dashboard yet (each family fetched as its dashboard names it, or as it is
 * asked for) and on one whose dashboards named these cards before (their families fetched as the bundle starts):
 * - a family's card is drawn alone, inside the Expander, the Stack and the Swipe cards, inside Home Assistant's
 *   vertical stack and its conditional card (shown at once, and shown later), with no error card on the way;
 * - a dashboard edited: the card picker lists every card of Fluvy's, each with its stub config and none left spinning;
 *   a family card's editor brings its form and draws its preview;
 * - on a slow network (Chrome's Fast 3G, and two seconds a request) a page draws every card in the end, none left an
 *   error card;
 * - a page fetches, as it starts, no family on a device that has shown no dashboard yet, and the next page only the
 *   families its dashboard named (`fluvy:families`); each chunk once;
 * - and no page error.
 *
 *   node interactions-families.mjs        (`pnpm visual` runs it with the suites)
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { haDashboard, NETWORKS, openTab, serveDashboard } from './lib/ha-cards.mjs';
import { launch } from './lib/suite.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FRONTEND = join(ROOT, 'custom_components', 'fluvy', 'frontend');
await readFile(join(FRONTEND, 'manifest.json')).catch(() => {
  console.error(`${FRONTEND}: no build (run pnpm build)`);
  process.exit(1);
});

const tile = { type: 'custom:fluvy-tile-card', entity: 'light.desk' };
const slider = { type: 'custom:fluvy-slider-card', entity: 'light.desk' };
const cover = { type: 'custom:fluvy-cover-card', entity: 'cover.blind' };
const thermostat = { type: 'custom:fluvy-thermostat-card', entity: 'climate.living' };

/** Each dashboard: its cards, the cards that must be drawn, and what happens after it is shown. */
const CASES = {
  'a family card alone': {
    cards: [tile, slider],
    expect: ['fluvy-tile-card', 'fluvy-slider-card'],
  },
  'inside the Expander card': {
    cards: [
      tile,
      { type: 'custom:fluvy-expander-card', title: 'More', expanded: true, cards: [cover] },
    ],
    expect: ['fluvy-expander-card', 'fluvy-cover-card'],
  },
  'inside the Stack card': {
    cards: [tile, { type: 'custom:fluvy-stack-card', cards: [thermostat] }],
    expect: ['fluvy-stack-card', 'fluvy-thermostat-card'],
  },
  'inside the Swipe card': {
    cards: [tile, { type: 'custom:fluvy-swipe-card', cards: [slider, cover] }],
    expect: ['fluvy-swipe-card', 'fluvy-slider-card'],
  },
  "inside Home Assistant's vertical stack": {
    cards: [tile, { type: 'vertical-stack', cards: [thermostat, cover] }],
    expect: ['fluvy-thermostat-card', 'fluvy-cover-card'],
  },
  "inside Home Assistant's conditional card, shown at once and shown later": {
    cards: [
      tile,
      {
        type: 'conditional',
        conditions: [{ condition: 'state', entity: 'light.desk', state: 'on' }],
        card: cover,
      },
      {
        type: 'conditional',
        conditions: [{ condition: 'state', entity: 'switch.fan', state: 'on' }],
        card: slider,
      },
    ],
    flip: 'switch.fan',
    expect: ['fluvy-cover-card', 'fluvy-slider-card'],
  },
  "in edit mode, a family card's editor and its preview": {
    cards: [tile],
    editor: cover,
    expect: ['fluvy-tile-card'],
  },
  'in edit mode, the card picker': {
    cards: [tile],
    picker: true,
    // a second for the person to reach "Add card"
    pause: 1000,
    expect: ['fluvy-tile-card'],
  },
};
/** Every case at once: what a slow network is tried on. */
const EVERY = {
  cards: Object.values(CASES).flatMap(({ cards }) => cards),
  flip: 'switch.fan',
  expect: [...new Set(Object.values(CASES).flatMap(({ expect }) => expect))],
};

const server = await serveDashboard(FRONTEND);
const browser = await launch();
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const VIEWPORT = { viewport: { width: 1000, height: 1600 } };

/**
 * A page of `spec` in a context of its own (or `context`), on `network`, the device's list as `kept` (absent: as the
 * context left it): what happened, the family chunks it fetched (each by its name, with when it was asked for), the
 * list it left, and its page errors.
 */
async function visit(spec, { network, kept, context: given } = {}) {
  const context = given ?? (await browser.newContext(VIEWPORT));
  const { tab } = await openTab(context, NETWORKS[network ?? 'none']);
  if (kept !== undefined)
    await tab.addInitScript((value) => localStorage.setItem('fluvy:families', value), kept);
  await tab.addInitScript(haDashboard, spec);
  const errors = [];
  tab.on('pageerror', (error) => errors.push(String(error)));
  await tab.goto(`${server.base}/lovelace/home`);
  const done = await tab
    .waitForFunction(() => window.harness?.done, null, { timeout: network ? 60_000 : 20_000 })
    .then(() => true)
    .catch(() => false);
  await tab.waitForTimeout(network ? 2500 : 500);
  const { harness, fetched, list } = await tab.evaluate(() => ({
    harness: window.harness,
    fetched: performance
      .getEntriesByType('resource')
      .map((entry) => ({ path: new URL(entry.name).pathname, start: entry.startTime }))
      .filter(({ path }) => path.startsWith('/frontend/chunks/'))
      .map(({ path, start }) => ({
        name: path.replace(/^\/frontend\/chunks\/(.+)-[\w-]{8}\.js$/, '$1'),
        start,
      })),
    list: localStorage.getItem('fluvy:families'),
  }));
  await tab.close();
  if (!given) await context.close();
  return { done, harness, fetched, list, errors };
}

const errorCards = (harness) => harness.errorShown.map(({ tag, error }) => error ?? tag).join(', ');

/** The list of a device whose dashboards named every card of these pages today. */
const day = Math.floor(Date.now() / 86_400_000);
const NAMED = JSON.stringify(
  Object.fromEntries(
    JSON.stringify(Object.values(CASES))
      .match(/custom:fluvy-[\w-]+/g)
      .map((type) => [type.slice('custom:'.length), day]),
  ),
);
const DEVICES = [
  ['a device that has shown no dashboard yet', undefined],
  ['a device whose dashboards named these cards before', NAMED],
];

for (const [device, kept] of DEVICES) {
  for (const [name, spec] of Object.entries(CASES)) {
    const { done, harness, errors } = await visit(spec, { kept });
    check(
      `${device}: ${name}: drawn`,
      done,
      `${JSON.stringify(harness.drawn)} of ${spec.expect.join(', ')}`,
    );
    check(
      `${device}: ${name}: no error card`,
      harness.errorShown.length === 0 && harness.errorsLeft === 0,
      errorCards(harness),
    );
    if (spec.picker)
      check(
        `${device}: ${name}: lists every card, none left spinning`,
        harness.picker.listed > 0 &&
          harness.picker.spinning.length === 0 &&
          harness.picker.previews + harness.picker.described === harness.picker.listed,
        JSON.stringify(harness.picker),
      );
    if (spec.editor)
      check(
        `${device}: ${name}: brings its form`,
        harness.editor?.form === 'fluvy-rows-editor',
        JSON.stringify(harness.editor),
      );
    check(`${device}: ${name}: no page error`, errors.length === 0, errors.join(' | '));
  }
}

// a slow network: Home Assistant's two seconds may run out before a card's chunk lands, on any build (the bundle's
// own cards too); what must hold is that every card is drawn in the end, none left an error card
for (const network of ['fast 3g', '2 s latency'])
  for (const [device, kept] of DEVICES) {
    const { done, harness, errors } = await visit(EVERY, { network, kept });
    check(
      `${network}, ${device}: every card drawn, none left an error card`,
      done && harness.errorsLeft === 0,
      `${JSON.stringify(harness.drawn)} · shown on the way: ${errorCards(harness) || 'none'}`,
    );
    check(`${network}, ${device}: no page error`, errors.length === 0, errors.join(' | '));
  }

/** The family chunks, by name (`FAMILIES` in `packages/cards/src/index.ts`). */
const FAMILY_CHUNKS = [
  ...[
    'weather',
    'calendar',
    'media',
    'remote',
    'energy',
    'energy-period',
    'devices',
    'automations',
  ],
  ...[
    'appliances',
    'alerts',
    'template',
    'web',
    'expander',
    'slider',
    'cover',
    'vacuum',
    'climate',
  ],
  ...[
    'vehicle',
    'items',
    'chart-card',
    'swipe',
    'rounds',
    'schedule',
    'thermostats',
    'rooms',
    'stack',
  ],
  'waste',
];
const families = ({ fetched }) => fetched.filter(({ name }) => FAMILY_CHUNKS.includes(name));
const once = ({ fetched }) => fetched.length === new Set(fetched.map(({ name }) => name)).size;

// a page that is no dashboard (Settings, say): what it fetches as the bundle starts
const fresh = await visit({ expect: [] });
check(
  'a page on a device that has shown no dashboard yet fetches no family as it starts',
  families(fresh).length === 0 && once(fresh),
  fresh.fetched.map(({ name }) => name).join(' '),
);
const named = await visit({ expect: [] }, { kept: NAMED });
check(
  'a page on a device whose dashboards named cards fetches their families as it starts, each once',
  families(named)
    .map(({ name }) => name)
    .sort()
    .join() === 'climate,cover,expander,slider,stack,swipe' && once(named),
  named.fetched.map(({ name }) => name).join(' '),
);
const context = await browser.newContext(VIEWPORT);
const shown = await visit(CASES['a family card alone'], { context });
const next = await visit({ expect: [] }, { context });
check(
  'the next page on a device fetches, as it starts, the family its dashboard named and no other',
  Object.keys(JSON.parse(shown.list ?? '{}')).join() === 'fluvy-slider-card' &&
    families(next)
      .map(({ name }) => name)
      .join() === 'slider' &&
    once(next),
  `${shown.list} · ${next.fetched.map(({ name }) => name).join(' ')}`,
);
await context.close();

await browser.close();
await server.close();
const failed = results.filter((ok) => !ok).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
