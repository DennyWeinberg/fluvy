/**
 * The harness every interaction suite shares: one browser, a pass / fail line per check, the playground's mock
 * (its service calls, its more-info requests) and the exit code. A suite opens its pages with `sheet()` (a design
 * sheet's real cards) or its own URL through `page()`.
 *
 *   const suite = await startSuite();
 *   const page = await suite.sheet('devices', { width: 360 });
 *   suite.check('the switch flips', ok, detail);
 *   await suite.finish();
 *
 * Chromium by default; `ENGINE=webkit` (or `firefox`) runs a suite in another engine Playwright ships, for what
 * the engines do differently (a zoomed view's geometry).
 *
 * A long suite comes in parts (`@parts N` in its head, which visual.mjs reads): visual.mjs runs it N times with
 * `FLUVY_SUITE_PART=k/N`, and the suite runs only its share, the units `suite.mine(i)` says are its own (the i-th of
 * every N, from the k-th). Without the variable a suite is one part and every unit is its own.
 *
 * A page waits up to a minute to load, for a cold playground on a slow runner (CI's four cores, a playground serving
 * every module on first request), then for the page to say it is at rest (`fluvyAtRest`, apps/playground/src/rest.ts)
 * unless the suite names a wait of its own.
 */
import { chromium, firefox, webkit } from 'playwright';
import { launchOptions, PLAYGROUND } from '../lib.mjs';

export const BASE = PLAYGROUND;
export const ENGINE = process.env.ENGINE ?? 'chromium';

/** This process's share of a suite in parts: [k, n], the k-th of n (1-based), or the whole suite. */
const PART = (() => {
  const [k, n] = (process.env.FLUVY_SUITE_PART ?? '1/1').split('/').map(Number);
  return n >= 1 && k >= 1 && k <= n ? [k, n] : [1, 1];
})();
const LOAD = 60_000;

/**
 * The cards' heights as the automatic dashboard plans them (`houseHeightOf`: declared from the config, counted with
 * the house), the module by the name the playground lends it under: a page reads it (`window.fluvyModule(name)`) to
 * read a card's height as the dashboard does, in the dev server's playground and in the built one alike.
 */
export const HOUSE_HEIGHTS = 'house-heights';

/** The engine `ENGINE` names, launched as every tool launches it (Chromium's flags are Chromium's alone). */
export function launch() {
  const engine = { chromium, firefox, webkit }[ENGINE];
  if (!engine) throw new Error(`ENGINE must be chromium, webkit or firefox, not "${ENGINE}"`);
  return engine.launch(ENGINE === 'chromium' ? launchOptions : {});
}

/** Counts live intervals and listens for more-info requests, before any card is created. */
const INIT = `(() => {
  const live = new Set();
  const si = window.setInterval.bind(window), ci = window.clearInterval.bind(window);
  window.setInterval = (...a) => { const id = si(...a); live.add(id); return id; };
  window.clearInterval = (id) => { live.delete(id); return ci(id); };
  window.__intervals = () => live.size;
  window.__moreInfo = [];
  window.addEventListener('hass-more-info', (e) => window.__moreInfo.push(e.detail.entityId));
})()`;

export async function startSuite() {
  const browser = await launch();
  const results = [];
  const check = (name, ok, detail = '') => {
    results.push({ name, ok, detail });
    console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
  };
  /**
   * A playground page at `query`, ready (its cards defined and settled). `clock`: a fake clock the suite runs on —
   * `true` from the real time, or `{ time }` from a moment of the suite's choosing (a check that runs the clock on
   * reads the same windows whatever the hour it runs at). `reducedMotion: 'reduce'`: the cards enter at once, so a
   * page read after its wait is never read mid-entrance, however loaded the machine. `touch`: a phone in the hand (a
   * finger, nothing that hovers), where the page is a mouse's otherwise. `timezoneId`: the zone the page's clock
   * reads, for a suite whose sheet draws the house's day (the house's own, `Europe/Madrid`, whatever `TZ` the run has).
   * `wait`: a time of the suite's own, in ms, in place of the page's word that it is at rest (its cards fitted again
   * on their faces, the moments its address asks for reached).
   */
  const page = async (
    query,
    {
      viewport = { width: 1400, height: 1000 },
      clock = false,
      wait,
      reducedMotion = 'no-preference',
      touch = false,
      timezoneId,
    } = {},
  ) => {
    const p = await browser.newPage({
      viewport,
      reducedMotion,
      ...(touch ? { hasTouch: true, isMobile: true } : {}),
      ...(timezoneId ? { timezoneId } : {}),
    });
    await p.addInitScript(INIT);
    if (clock) await p.clock.install(clock === true ? undefined : clock);
    await p.goto(`${BASE}?${query}`, { timeout: LOAD });
    await p.waitForSelector('html[data-ready="1"]', { timeout: LOAD });
    if (wait === undefined) await p.evaluate(() => window.fluvyAtRest());
    else await p.waitForTimeout(wait);
    return p;
  };
  /** A design sheet's real cards, at a frame width (the sheets' 360 by default). */
  const sheet = (name, { width = 360, lang = 'en', clock = false, extra = '', timezoneId } = {}) =>
    page(`sheet=${name}&width=${width}&lang=${lang}${extra}`, { clock, timezoneId });
  const finish = async () => {
    await browser.close();
    const failed = results.filter((r) => !r.ok);
    console.log(`\n${results.length - failed.length}/${results.length} passed`);
    process.exitCode = failed.length ? 1 : 0;
  };
  /** Whether the i-th unit of a suite in parts is this process's to run. */
  const mine = (i) => i % PART[1] === PART[0] - 1;
  return { browser, check, page, sheet, finish, results, mine };
}

/** The services the cards called on the mock, since the last reset. */
export const calls = (page) =>
  page.evaluate(() =>
    window.fluvyMock.calls.map((c) => ({ s: `${c.domain}.${c.service}`, d: c.data, t: c.target })),
  );

/** The REST calls the cards made on the mock (their method, path and body), since the last reset. */
export const apiCalls = (page) => page.evaluate(() => window.fluvyMock.apiCalls.slice());

/** Forgets the calls, the REST calls, the WebSocket messages and the more-info requests seen so far. */
export const reset = (page) =>
  page.evaluate(() => {
    window.fluvyMock.calls.length = 0;
    window.fluvyMock.apiCalls.length = 0;
    window.fluvyMock.wsCalls.length = 0;
    if (window.__moreInfo) window.__moreInfo.length = 0;
  });

/** The more-info requests the cards made. */
export const moreInfo = (page) => page.evaluate(() => window.__moreInfo.slice());

export const settle = (page, ms = 400) => page.waitForTimeout(ms);

/** The card of a sheet's frame by title, so the tests read like the sheets. */
export const frame = (page, title) =>
  page.locator(`[data-frame$="/${title}"], [data-stress$="/${title}"]`);

/**
 * A finger on a card's head (#42): a real click at the centre of one of its parts — `title` (default), `sub`, `icon` or
 * a selector of the card's own — so it lands on whatever the browser hit-tests there, as a finger would: the head's
 * button over its circle and its words, a control raised beside it. (Playwright refuses `.click()` on a part the
 * button lies over.)
 */
export async function tapHead(card, part = 'title') {
  const selector =
    { title: '.fv-card__title', sub: '.fv-card__sub', icon: '.fv-card__head .fv-ico' }[part] ??
    part;
  const target = card.locator(selector).first();
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error(`tapHead: no ${selector} to tap`);
  await card.page().mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

/** Quick taps on a stepper half (pointer events, like a finger). */
export async function taps(half, n = 3) {
  for (let i = 0; i < n; i++) {
    await half.dispatchEvent('pointerdown', { button: 0, pointerType: 'mouse' });
    await half.dispatchEvent('pointerup');
    await half.page().waitForTimeout(50);
  }
}

/**
 * The intervals a page keeps alive with no card: the dev server's client keeps one, the built playground none. A card
 * must leave no more than that.
 */
export const PAGE_INTERVALS = (
  await fetch(BASE)
    .then((answer) => answer.text())
    .catch(() => '')
).includes('/@vite/client')
  ? 1
  : 0;
