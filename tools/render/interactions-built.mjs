#!/usr/bin/env node
/**
 * The built bundle, not the playground: what a page says before the settings panel or the Activity page was ever
 * opened. The playground registers every part of English at start; the bundle registers a lazy family's part only
 * when the family's chunk lands, so this is where a word said outside its chunk shows — as a key. Serves
 * `custom_components/fluvy/frontend` (run `pnpm build` first) on a dashboard's address under a bare stand-in Home
 * Assistant, in English, in German and in newer languages (Polish, Simplified and Traditional Chinese, Russian,
 * Japanese), and proves:
 * - a language's chunk lands and its catalogue is read (the chunk's `default`): every word below is the language's own;
 * - a language comes in two parts (1.29): a dashboard fetches what it draws alone, and a card's editor brings the rest,
 *   every field of the editor named in the language (no key, no English); the settings panel, opened on its address in
 *   Russian and Japanese, is defined only once that part is here, and every tab of it says the language;
 * - a wall's pieces (its way back, its corner both ways, its toast both ways) say their words, and the panel's chunk
 *   never loaded;
 * - the schedule sheet's details say "Open in Home Assistant" and "Traces", and the Activity page's chunk never
 *   loaded;
 * - a card every page carries keeps its editor's form in the forms chunk: no dashboard fetches it, and the card's
 *   editor brings it, worded;
 * - an automatic dashboard's strategy answers Home Assistant's pencil with its form (#188): the settings panel's chunk
 *   is fetched then and no sooner, and the form says the panel's words;
 * - on a page that wears another theme, the patches leave Home Assistant's stand-in elements as Home Assistant draws
 *   them (a chart's font and colour, an icon's path, no attribute of ours, no Inter or sheet in HACS's frame, the
 *   page's chrome), and once Home Assistant applies the Fluvy theme they take Fluvy's; HACS's frame is told where the
 *   house keeps Home Assistant's icons, and its icons follow Settings' choice (1.19);
 * - Settings' icon circles take the accent and our glyph in both shapes Home Assistant draws them (a `div` around the
 *   icon to 2026.11, the icon itself from 2026.12), and the shell's report finds them there and flags a list drawn in
 *   a shape its rules do not draw (#349);
 * - where the house's look covers every page, the page's background and theme colour and the frame's mark follow Home
 *   Assistant's theme as Home Assistant applies it: Fluvy's on the Fluvy theme, the other theme's (or Home Assistant's
 *   first colour) once it leaves, though Home Assistant wrote them while Fluvy's sheet was still on;
 * - a view Home Assistant themed with the theme named Fluvy before the bundle arrived (Linen's colours written on it)
 *   wears the house's palette, light and dark, and one in another theme keeps its own (#72);
 * - Inter's faces are fetched for what a page draws: a Russian page fetches the Cyrillic, an English page with no
 *   italic text its upright Latin face alone (a card's `i` dots included), and italic text, in the page or in a shadow
 *   root, fetches the italic and is drawn in it.
 *
 *   node interactions-built.mjs        (`pnpm visual` runs it with the suites)
 */
import { mdiPencil } from '@mdi/js';
import { createServer } from 'node:http';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './lib/suite.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FRONTEND = join(ROOT, 'custom_components', 'fluvy', 'frontend');
const LOCALES = join(ROOT, 'packages', 'core', 'src', 'i18n', 'locales');
const TYPES = { '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2' };

const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));
const manifest = await readJson(join(FRONTEND, 'manifest.json')).catch(() => {
  console.error(`${FRONTEND}: no build (run pnpm build)`);
  process.exit(1);
});
/** A face's file in the build, by its name in `packages/fonts/files` (the build names it by its content). */
const FONT = (file) =>
  Object.keys(manifest.files).find((name) =>
    new RegExp(`^fonts/${file.replace('.woff2', '')}-[0-9a-f]{8}\\.woff2$`).test(name),
  );
/** A chunk's file by its name (`chunks/wall-<hash>.js`). */
const chunk = (name) =>
  Object.keys(manifest.files).find((file) =>
    new RegExp(`^chunks/${name}-[\\w-]{8}\\.js$`).test(file),
  );

/** The words each language must say: English from all its parts, every other language from its catalogue. */
const english = {};
for (const part of await readdir(join(LOCALES, 'en')))
  Object.assign(english, await readJson(join(LOCALES, 'en', part)));
const LANGUAGES = ['en', 'de', 'pl', 'zh-Hans', 'zh-Hant', 'ru', 'ja'];
const WORDS = { en: english };
for (const lang of LANGUAGES.slice(1)) WORDS[lang] = await readJson(join(LOCALES, `${lang}.json`));
/** The languages the settings panel is opened in, every tab of it: the longest words, and a script of its own. */
const PANEL_LANGUAGES = ['ru', 'ja'];

/** Every text of a catalogue, its keys (`size`, `dashboard.customise`) and its words, a count's each form. */
const textsOf = (catalogue) => {
  const keys = new Set();
  const words = new Set();
  for (const table of Object.values(catalogue))
    for (const [key, word] of Object.entries(table)) {
      keys.add(key);
      words.add(word);
    }
  return { keys, words };
};
const ENGLISH_TEXTS = textsOf(english);
/**
 * What a piece drew in `lang` that is not the language's: a word English has and the language does not (a word left in
 * English), or a key (a word the page has not got).
 */
const notTheLanguage = (lang, drawn) => {
  const own = textsOf(WORDS[lang]).words;
  return [...new Set(drawn)].filter(
    (text) =>
      !own.has(text) &&
      (ENGLISH_TEXTS.words.has(text) ||
        (/^[a-z][\w.-]*$/.test(text) && ENGLISH_TEXTS.keys.has(text))),
  );
};

/** Another theme, as Home Assistant applies it inline on `<html>`: its font, its primary, its page and bar colours. */
const OTHER_THEME =
  '--ha-font-family-body: Georgia, serif; --primary-color: #ff9800; --primary-background-color: #fafafa; --app-theme-color: #ff9800';
/** The Fluvy theme, as Home Assistant applies it: its sentinel, its primary, its page and bar colours. */
const FLUVY_THEME =
  '--fluvy-theme: 1; --primary-color: #856529; --primary-background-color: #f6f1e7; --app-theme-color: #fffaf0';
/** Where the integration serves the build (`/fluvy-frontend/<version>-<build>/`) and its fonts, which no update moves. */
const BUILD = `/fluvy-frontend/${manifest.version}-${manifest.build}/`;
const FONTS = '/fluvy-frontend/fonts/';
/** Whether the fonts' folder is served: Home Assistant serves it once it runs an integration that does. */
let fontsServed = true;
/**
 * A dashboard's page: Home Assistant's app element and the bundle, in the language asked for (`?lang=`), with Home
 * Assistant's theme colour, and another theme on it with `?theme=other`; the bundle at the root, or where the
 * integration serves it with `?integration`.
 */
const page = (lang, other, entry) =>
  `<!doctype html><html lang="${lang}" style="${other ? OTHER_THEME : ''}"><head><meta charset="utf-8"><meta name="theme-color" content="#03a9f4"></head><body><home-assistant></home-assistant><script type="module" src="${entry}"></script></body></html>`;
const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  // a dashboard's page, or the settings panel's (`/fluvy/…`, never the bundle's own `/fluvy.js`)
  if (url.pathname.startsWith('/lovelace/') || /^\/fluvy(\/|$)/.test(url.pathname)) {
    response.writeHead(200, { 'content-type': 'text/html' });
    response.end(
      page(
        url.searchParams.get('lang') ?? 'en',
        url.searchParams.get('theme') === 'other',
        url.searchParams.has('integration') ? `${BUILD}fluvy.js` : '/fluvy.js',
      ),
    );
    return;
  }
  // the integration's two folders, the fonts' one only while it is served
  const path = url.pathname.startsWith(FONTS)
    ? url.pathname.replace(FONTS, '/fonts/')
    : url.pathname.replace(BUILD, '/');
  const file = join(FRONTEND, normalize(path).replace(/^(\.\.[/\\])+/, ''));
  try {
    if (!fontsServed && url.pathname.startsWith(FONTS)) throw new Error('not served');
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)));
const BASE = `http://127.0.0.1:${server.address().port}`;

const browser = await launch();
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/**
 * In the page, before the bundle: the bare Home Assistant a piece needs (a language, an administrator, one
 * automation), and every word a piece shows — its text and its labels, through the shadow roots.
 */
function standIn() {
  window.standInHass = (language) => ({
    language,
    locale: { language, number_format: 'language', time_format: 'language' },
    config: { time_zone: 'UTC', unit_system: { temperature: '°C' } },
    user: { is_admin: true, name: 'Ada' },
    states: {
      'automation.morning': {
        entity_id: 'automation.morning',
        state: 'on',
        attributes: { friendly_name: 'Morning', id: 'morning' },
        last_changed: '2026-10-17T06:00:00Z',
        last_updated: '2026-10-17T06:00:00Z',
        context: { id: '', parent_id: null, user_id: null },
      },
    },
    entities: {},
    devices: {},
    areas: {},
    themes: { darkMode: false },
    localize: (key) => key,
  });
  window.shownWords = () => {
    const out = [];
    const walk = (root) => {
      for (let node = root.firstChild; node; node = node.nextSibling) {
        // 3: a text, 1: an element
        if (node.nodeType === 3) out.push(node.textContent.trim());
        if (node.nodeType !== 1) continue;
        for (const name of ['aria-label', 'title'])
          if (node.hasAttribute(name)) out.push(node.getAttribute(name));
        if (node.shadowRoot) walk(node.shadowRoot);
        walk(node);
      }
    };
    walk(document.body);
    return out.filter(Boolean);
  };
}

for (const lang of LANGUAGES) {
  const tab = await browser.newPage();
  const errors = [];
  tab.on('pageerror', (error) => errors.push(String(error)));
  await tab.addInitScript(standIn);
  await tab.goto(`${BASE}/lovelace/home?lang=${lang}`);
  // the bundle running (`window.__fluvy`), its families defined, the language it speaks here
  await tab.waitForFunction(() => Boolean(window.__fluvy), null, { timeout: 15000 });
  await tab.waitForFunction(() => Boolean(window.customElements.get('fluvy-automations-card')));
  if (lang !== 'en')
    await tab.waitForFunction(
      (name) => performance.getEntriesByType('resource').some((e) => e.name.includes(name)),
      `/chunks/lang-${lang}-`,
    );
  await tab.waitForTimeout(300);
  const fetched = () =>
    tab.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name));
  const formsAtStart = (await fetched()).some((name) => name.includes('/chunks/forms-'));

  // the wall's pieces, as the controller mounts them on a device that is a wall
  const wall = await tab.evaluate(
    async ({ file, lang }) => {
      await import(`/${file}`);
      const hass = window.standInHass(lang);
      const make = (tag, props) => Object.assign(document.createElement(tag), { hass, ...props });
      document.body.replaceChildren(
        make('fluvy-wall-back', {}),
        make('fluvy-wall-corner', { mode: 'button' }),
        make('fluvy-wall-corner', { mode: 'hold' }),
        make('fluvy-wall-toast', { kind: 'paused' }),
        make('fluvy-wall-toast', { kind: 'left' }),
      );
      await new Promise((resolve) => setTimeout(resolve, 200));
      return window.shownWords();
    },
    { file: chunk('wall'), lang },
  );
  const words = WORDS[lang];
  const wallWords = ['back', 'leave_tap', 'leave', 'paused', 'resume', 'left', 'return'].map(
    (key) => words.wall[key],
  );
  const missing = wallWords.filter((word) => !wall.includes(word));
  check(`${lang}: a wall's pieces say their words`, missing.length === 0, missing.join(', '));
  check(
    `${lang}: …without the settings panel's chunk`,
    !(await fetched()).some((name) => name.includes('/chunks/panel-')),
  );

  // the schedule sheet's details of an automation, as the automations card opens them
  const sheet = await tab.evaluate(
    async ({ file, lang }) => {
      await import(`/${file}`);
      const element = Object.assign(document.createElement('fluvy-schedule-sheet'), {
        hass: window.standInHass(lang),
      });
      document.body.replaceChildren(element);
      await element.updateComplete;
      const nothing = () => undefined;
      element.open({
        entity: 'automation.morning',
        alias: 'Morning',
        configId: 'morning',
        run: nothing,
        toggle: nothing,
      });
      await new Promise((resolve) => setTimeout(resolve, 400));
      return window.shownWords();
    },
    { file: chunk('automations-sheet'), lang },
  );
  const links = [words.automations.open_in_ha, words.common.trace];
  check(
    `${lang}: the schedule sheet's details say ${links.map((w) => `"${w}"`).join(' and ')}`,
    links.every((word) => sheet.includes(word)),
    sheet.slice(0, 12).join(' · '),
  );
  check(
    `${lang}: …without the Activity page's chunk`,
    !(await fetched()).some((name) => name.includes('/chunks/activity-')),
  );

  // a language in two parts (1.29): a dashboard fetches what it draws, and the pages' words only once one opens
  const pagesPart = `/chunks/lang-${lang}-pages-`;
  if (lang !== 'en')
    check(
      `${lang}: a dashboard fetches its language's first part alone`,
      !(await fetched()).some((name) => name.includes(pagesPart)),
    );

  // the tile card's editor, as Home Assistant asks for it: the rows editor with the card's form, its fields worded
  check(`${lang}: a dashboard never fetches the cards' forms`, !formsAtStart);
  const editor = await tab.evaluate(async () => {
    const element = await window.customElements.get('fluvy-tile-card').getConfigElement();
    const { schema, heads = {}, computeLabel, computeHelper } = element.spec;
    // what Home Assistant's form draws of each field, its sections' and its lists' heads' too: its name and its help
    const said = [];
    const walk = (fields) => {
      for (const field of fields) {
        said.push(
          computeLabel(field, (key) => key),
          computeHelper?.(field, (key) => key),
        );
        walk(field.schema ?? []);
      }
    };
    walk([...schema, ...Object.values(heads).flat()]);
    return {
      tag: element.localName,
      fields: schema.length,
      size: computeLabel({ name: 'size' }, (key) => key),
      said: said.filter(Boolean),
    };
  });
  check(
    `${lang}: a card's editor brings its form, worded`,
    editor.tag === 'fluvy-rows-editor' && editor.fields > 0 && editor.size === words.editor.size,
    JSON.stringify({ ...editor, said: editor.said.length }),
  );
  check(
    `${lang}: …from the forms chunk`,
    (await fetched()).some((name) => name.includes('/chunks/forms-')),
  );
  if (lang !== 'en') {
    check(
      `${lang}: …with the pages' part of the language`,
      (await fetched()).some((name) => name.includes(pagesPart)),
    );
    const stray = notTheLanguage(lang, editor.said);
    check(
      `${lang}: …every field of it named in the language: no key, no English`,
      editor.said.length > 0 && stray.length === 0,
      stray.join(' · '),
    );
  }

  // Home Assistant's pencil on an automatic dashboard, as its "Edit dashboard" dialog asks the strategy (#188)
  const pencil = await tab.evaluate(async (lang) => {
    const form = await window.customElements
      .get('ll-strategy-dashboard-fluvy-home')
      .getConfigElement();
    form.hass = { ...window.standInHass(lang), panelUrl: 'fluvy-home' };
    form.setConfig({ type: 'custom:fluvy-home' });
    document.body.replaceChildren(form);
    await form.updateComplete;
    const link = form.shadowRoot.querySelector('a');
    return {
      tag: form.localName,
      href: link.getAttribute('href'),
      title: link.querySelector('.title').textContent,
      sub: link.querySelector('.sub').textContent,
      views: form.label({ name: 'views' }),
    };
  }, lang);
  check(
    `${lang}: the pencil's form leads to Customise on its dashboard, in the panel's words`,
    pencil.tag === 'fluvy-strategy-form' &&
      pencil.href === '/fluvy/dashboard/fluvy-home' &&
      pencil.title === words.panel['dashboard.customise'] &&
      pencil.sub === words.panel['dashboard.customise_sub'] &&
      pencil.views === words.panel['dashboard.views'],
    JSON.stringify(pencil),
  );
  check(
    `${lang}: …from the settings panel's chunk, fetched when the pencil is pressed`,
    (await fetched()).some((name) => name.includes('/chunks/panel-')),
  );
  check(`${lang}: no page error`, errors.length === 0, errors.join(' | '));
  await tab.close();
}

// the settings panel, as Home Assistant opens it on its address: defined once the language's pages' part is here, so
// its first frame says it, and every tab of it in the language (1.29)
for (const lang of PANEL_LANGUAGES) {
  const tab = await browser.newPage();
  const errors = [];
  tab.on('pageerror', (error) => errors.push(String(error)));
  await tab.addInitScript(standIn);
  await tab.addInitScript(() => {
    window.definedWithWords = window.customElements
      .whenDefined('fluvy-panel')
      .then(() =>
        performance
          .getEntriesByType('resource')
          .some((entry) => /\/chunks\/lang-[\w-]+-pages-/.test(entry.name)),
      );
  });
  await tab.goto(`${BASE}/fluvy/appearance?lang=${lang}`);
  check(
    `${lang}: the settings panel is defined once its language's pages' part is here`,
    await tab.evaluate(() => window.definedWithWords),
  );
  // the house as Home Assistant hands it to the panel: its name, its dashboards, and its states said in the language
  // (Home Assistant's formatter: here the language's own on and off, for the preview's cards)
  const states = { on: WORDS[lang].common.on, off: WORDS[lang].common.off };
  for (const name of ['appearance', 'charts', 'scope', 'dashboard', 'wall', 'preferences']) {
    const drawn = await tab.evaluate(
      async ({ lang, name, states }) => {
        const hass = window.standInHass(lang);
        const panel = document.createElement('fluvy-panel');
        Object.assign(panel, {
          hass: {
            ...hass,
            config: { ...hass.config, location_name: 'Maple Street' },
            panels: {},
            callWS: async () => [],
            formatEntityState: (entity) => states[entity.state] ?? entity.state,
          },
          narrow: false,
          route: { prefix: '/fluvy', path: `/${name}` },
          panel: { config: {} },
        });
        document.body.replaceChildren(panel);
        await new Promise((resolve) => setTimeout(resolve, 600));
        return window.shownWords();
      },
      { lang, name, states },
    );
    const stray = notTheLanguage(lang, drawn);
    check(
      `${lang}: the panel's ${name} tab says the language: no key, no English`,
      drawn.length > 20 && stray.length === 0,
      `${drawn.length} texts${stray.length ? `: ${stray.join(' · ')}` : ''}`,
    );
  }
  check(`${lang}: no page error in the panel`, errors.length === 0, errors.join(' | '));
  await tab.close();
}

/**
 * In the page, before the bundle: Home Assistant's elements the patches wrap, as far as the wrapped methods go — a
 * chart's theme and series, an icon's path, the more-info marquee, a settings list, a dashboard's root, the custom
 * panel that writes HACS's frame — and `exercise()`, which runs each of them as Home Assistant does and says what came
 * out and what of Fluvy's is on the page (attributes, the frame's fonts and sheets, the page's chrome).
 */
function haStandIns(pencil) {
  const define = (tag, klass) => window.customElements.define(tag, klass);
  const { HTMLElement } = window;
  define(
    'ha-chart-base',
    class extends HTMLElement {
      _createTheme() {
        return { textStyle: { fontFamily: 'Roboto, sans-serif' } };
      }
      _getSeries() {
        return [{ type: 'line', color: '#009ac7' }];
      }
    },
  );
  // (Lit's own `willUpdate`, which Home Assistant's icon inherits)
  define(
    'ha-svg-icon',
    class extends HTMLElement {
      willUpdate() {}
    },
  );
  define(
    'ha-marquee-text',
    class extends HTMLElement {
      _maxOffset = 40;
      _setupAnimation() {}
    },
  );
  define(
    'ha-config-navigation-list',
    class extends HTMLElement {
      // (a Lit class, as far as its styles go: the shell's sheets are added here and every instance adopts them)
      static elementStyles = [];
      constructor() {
        super();
        // an item's icon circle both ways: a `div` around the icon (to 2026.11), the icon itself (2026.12)
        this.attachShadow({ mode: 'open' }).innerHTML =
          '<ha-list-item-button><div class="icon-background"><ha-svg-icon></ha-svg-icon></div></ha-list-item-button>' +
          '<ha-list-item-button><ha-svg-icon slot="start" class="icon-background" style="background-color: #0d47a1"></ha-svg-icon></ha-list-item-button>' +
          '<style>.icon-background { color: #fff; }</style>';
        for (const item of this.shadowRoot.querySelectorAll('ha-list-item-button'))
          item.href = '/config/areas';
        this.shadowRoot.adoptedStyleSheets = this.constructor.elementStyles;
      }
      updated() {}
    },
  );
  define(
    'hui-root',
    class extends HTMLElement {
      lovelace = { editMode: false, config: { views: [{ subview: true, title: 'Lamp' }] } };
      _curView = 0;
      updated() {}
    },
  );
  define(
    'ha-panel-custom',
    class extends HTMLElement {
      _createPanel() {
        this.append(document.createElement('iframe'));
      }
    },
  );
  window.exercise = () => {
    const one = (tag) =>
      document.querySelector(tag) ?? document.body.appendChild(document.createElement(tag));
    const chart = one('ha-chart-base');
    const icon = one('ha-svg-icon');
    const marquee = one('ha-marquee-text');
    const list = one('ha-config-navigation-list');
    const root = one('hui-root');
    const panel = one('ha-panel-custom');
    if (!panel.querySelector('iframe')) panel._createPanel();
    icon.path = pencil;
    icon.willUpdate(new Map([['path', undefined]]));
    marquee._setupAnimation();
    list.updated();
    root.updated();
    const frame = panel.querySelector('iframe').contentDocument;
    const ours = [];
    const walk = (node) => {
      for (const element of node.querySelectorAll('*')) {
        for (const { name } of element.attributes)
          if (/^(data-)?fluvy-|^overflowing$/.test(name))
            ours.push(`${element.localName}[${name}]`);
        if (element.shadowRoot) walk(element.shadowRoot);
      }
    };
    walk(document.body);
    /** How a circle of the list is painted: the wash under it, and the ink and the mask of what draws its glyph. */
    const paint = (circle, glyph, pseudo) => {
      const probe = list.shadowRoot.appendChild(document.createElement('span'));
      probe.style.cssText =
        'color: var(--fluvy-accent); background-color: var(--fluvy-accent-wash)';
      const tokens = getComputedStyle(probe);
      const drawn = getComputedStyle(glyph, pseudo);
      const painted = {
        washed: getComputedStyle(circle).backgroundColor === tokens.backgroundColor,
        whole: getComputedStyle(circle).maskImage === 'none',
        ink: drawn.backgroundColor === tokens.color,
        masked: drawn.maskImage.startsWith('url('),
        hidden: getComputedStyle(glyph).color === 'rgba(0, 0, 0, 0)',
      };
      probe.remove();
      return painted;
    };
    const wrapped = list.shadowRoot.querySelector('div.icon-background');
    const bare = list.shadowRoot.querySelector('ha-svg-icon.icon-background');
    return {
      circles: {
        wrapped: paint(wrapped, wrapped.firstElementChild),
        bare: paint(bare, bare, '::after'),
      },
      font: chart._createTheme(getComputedStyle(document.documentElement)).textStyle.fontFamily,
      series: chart._getSeries()[0].color,
      icon: icon.path === pencil ? 'material' : 'ours',
      kept: icon.__fluvyMdi !== undefined,
      ours,
      frameFonts: [...frame.fonts].map((face) => face.family),
      frameSheets: frame.adoptedStyleSheets.length,
      background: document.documentElement.style.backgroundColor,
      themeColor: document.querySelector('meta[name=theme-color]').content,
    };
  };
}

{
  const tab = await browser.newPage();
  const errors = [];
  tab.on('pageerror', (error) => errors.push(String(error)));
  await tab.addInitScript(standIn);
  await tab.addInitScript(haStandIns, mdiPencil);
  await tab.goto(`${BASE}/lovelace/home?lang=en&theme=other`);
  await tab.waitForFunction(() => Boolean(window.__fluvy), null, { timeout: 15000 });
  await tab.waitForTimeout(300);
  const report = await tab.evaluate(() => window.__fluvy.shell.report());
  check(
    'another theme: every one of the shell’s wraps took',
    Object.values(report.patches).every((done) => done === true),
    JSON.stringify(report.patches),
  );
  const plain = await tab.evaluate(() => window.exercise());
  check(
    'another theme: the chart keeps Home Assistant’s font and blue',
    plain.font === 'Roboto, sans-serif' && plain.series === '#009ac7',
    `${plain.font} · ${plain.series}`,
  );
  check(
    'another theme: the icon keeps its Material path, looked up by nothing of ours',
    plain.icon === 'material' && !plain.kept,
  );
  check(
    'another theme: no attribute of Fluvy’s on Home Assistant’s elements',
    plain.ours.length === 0,
    plain.ours.join(', '),
  );
  check(
    'another theme: HACS’s frame gets neither Inter nor a sheet of ours',
    !plain.frameFonts.includes('Inter') && plain.frameSheets === 0,
    `${plain.frameFonts.join(', ')} · ${plain.frameSheets} sheets`,
  );
  check(
    'another theme: the page’s chrome is Home Assistant’s',
    plain.background === '' && plain.themeColor === '#03a9f4',
    `${plain.background} · ${plain.themeColor}`,
  );
  /** The font files the page fetched (`fonts/` beside the bundle). */
  const fonts = async () =>
    (await tab.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name))).filter(
      (name) => name.includes('/fonts/'),
    );
  check('another theme: the page fetches no font of ours', (await fonts()).length === 0);
  // Home Assistant applies the Fluvy theme: its sentinel, its font and its primary inline on <html>
  await tab.evaluate(() => {
    const style = document.documentElement.style;
    style.setProperty('--fluvy-theme', '1');
    style.setProperty('--ha-font-family-body', 'Inter, sans-serif');
    style.setProperty('--primary-color', '#856529');
    style.setProperty('--fluvy-accent', '#856529');
    style.setProperty('--fluvy-accent-wash', '#f3ead9');
  });
  await tab.waitForTimeout(600);
  const worn = await tab.evaluate(() => window.exercise());
  const fetchedFonts = await fonts();
  check(
    'the Fluvy theme: the page fetches Inter’s upright face',
    fetchedFonts.some((name) => name.endsWith(`/${FONT('inter-variable.woff2')}`)),
    fetchedFonts.join(', '),
  );
  check(
    'the Fluvy theme: …and neither its italic nor its Cyrillic, which no text on an English page asks for',
    fetchedFonts.length === 1,
    fetchedFonts.join(', '),
  );
  check(
    'the Fluvy theme: the chart takes the page’s font and primary',
    worn.font === 'Inter, sans-serif' && worn.series === '#856529',
    `${worn.font} · ${worn.series}`,
  );
  check('the Fluvy theme: the icon draws Fluvy’s glyph', worn.icon === 'ours');
  check(
    'the Fluvy theme: the marquee, the list and the root carry their marks',
    [
      'ha-marquee-text[overflowing]',
      'div[data-fluvy-glyph]',
      'ha-svg-icon[data-fluvy-glyph]',
      'hui-root[fluvy-subview]',
    ].every((mark) => worn.ours.includes(mark)),
    worn.ours.join(', '),
  );
  // Settings' icon circle, a `div` around the icon up to Home Assistant 2026.11 and the icon itself from 2026.12:
  // either way the circle keeps the accent's wash whole and our glyph is drawn in the accent, Home Assistant's hidden
  for (const [shape, circle] of Object.entries(worn.circles))
    check(
      `the Fluvy theme: a Settings icon circle draws our glyph in the accent on its wash (${shape})`,
      Object.values(circle).every(Boolean),
      JSON.stringify(circle),
    );
  check(
    'another theme: a Settings icon circle keeps Home Assistant’s colours, and no glyph of ours over it',
    Object.values(plain.circles).every((circle) => !circle.hidden && !circle.masked),
    JSON.stringify(plain.circles),
  );
  // the shell's report finds those circles in the shapes its rules draw, and flags a list drawn in a shape they do not
  // (#349: its probe was the circle's class alone, which a release that reshaped the circle still had)
  const circleProbe = await tab.evaluate(() => {
    const probe = () =>
      window.__fluvy.shell.report().sheets.find((sheet) => sheet.id === 'config-list').probe;
    const root = document.querySelector('ha-config-navigation-list').shadowRoot;
    const drawn = probe();
    const items = [...root.childNodes];
    root.innerHTML =
      '<ha-list-item-button><ha-icon slot="start" class="icon-background"></ha-icon></ha-list-item-button>';
    const other = probe();
    root.replaceChildren(...items);
    return { drawn, other };
  });
  check(
    'the Fluvy theme: the shell’s report finds Settings’ icon circles in both shapes, and flags one its rules do not draw',
    circleProbe.drawn === true && circleProbe.other === false,
    JSON.stringify(circleProbe),
  );
  check(
    'the Fluvy theme: HACS’s frame gets Inter and its shell',
    worn.frameFonts.includes('Inter') && worn.frameSheets > 0,
    `${worn.frameFonts.join(', ')} · ${worn.frameSheets} sheets`,
  );
  // HACS draws its pages in its frame with Home Assistant's icon of its own (the stand-ins are defined in every frame),
  // the theme on the frame's body: the frame is told where the house keeps Home Assistant's icons as the page is, and
  // its icons follow Settings' choice (1.19)
  await tab.evaluate((pencil) => {
    const frame = document.querySelector('ha-panel-custom iframe').contentDocument;
    frame.body.style.setProperty('--fluvy-theme', '1');
    frame.body.appendChild(frame.createElement('ha-svg-icon')).path = pencil;
  }, mdiPencil);
  /** What the frame's document says and how its icon is drawn, after the house's icons are previewed as `icons`. */
  const frameIcons = async (icons) => {
    if (icons !== undefined)
      await tab.evaluate((icons) => window.__fluvy.look.preview(icons), icons);
    await tab.waitForTimeout(150);
    return tab.evaluate((pencil) => {
      const frame = document.querySelector('ha-panel-custom iframe').contentDocument;
      const icon = frame.querySelector('ha-svg-icon');
      return `${frame.documentElement.getAttribute('fluvy-original-icons') ?? ''}|${icon.path === pencil ? 'material' : 'ours'}`;
    }, mdiPencil);
  };
  for (const [name, icons, expected] of [
    ['HACS’s frame: its icons are Fluvy’s while Settings’ are', undefined, '|ours'],
    [
      'Settings’ icons off: HACS’s frame is told, and draws Home Assistant’s',
      { icons: { sidebar: true, settings: false } },
      'settings|material',
    ],
    [
      'the sidebar’s off alone: HACS’s frame draws Fluvy’s again',
      { icons: { sidebar: false, settings: true } },
      'sidebar|ours',
    ],
    ['the house’s own again: nothing said in the frame', null, '|ours'],
  ]) {
    const seen = await frameIcons(icons);
    check(name, seen === expected, seen);
  }
  check('the patches: no page error', errors.length === 0, errors.join(' | '));
  await tab.close();
}

/**
 * Home Assistant's `_applyTheme` (frontend `src/state/themes-mixin.ts`), in its order: the theme's name on the app, its
 * variables inline on `<html>`, then at once — before Fluvy hears of it — the page's background and the browser's theme
 * colour from what the page computes, the meta's first colour kept for a theme that names none.
 */
function applyTheme([name, css]) {
  const app = document.querySelector('home-assistant');
  app.hass = { ...app.hass, themes: { ...app.hass.themes, theme: name } };
  document.documentElement.setAttribute('style', css);
  const computed = getComputedStyle(document.documentElement);
  document.documentElement.style.backgroundColor = computed.getPropertyValue(
    '--primary-background-color',
  );
  const meta = document.querySelector('meta[name=theme-color]');
  if (!meta.hasAttribute('default-content'))
    meta.setAttribute('default-content', meta.getAttribute('content'));
  meta.setAttribute(
    'content',
    computed.getPropertyValue('--app-theme-color').trim() || meta.getAttribute('default-content'),
  );
}

{
  const tab = await browser.newPage();
  const errors = [];
  tab.on('pageerror', (error) => errors.push(String(error)));
  await tab.addInitScript(standIn);
  // the house: the look on every page, no frame; Home Assistant's app on another theme before the bundle runs
  await tab.addInitScript(() => {
    localStorage.setItem(
      'fluvy:settings',
      JSON.stringify({ house: { scope: 'everywhere', frame: false }, personal: {} }),
    );
    document.addEventListener('readystatechange', () => {
      const app = document.querySelector('home-assistant');
      if (app && !app.hass)
        app.hass = { ...window.standInHass('en'), themes: { theme: 'other', darkMode: false } };
    });
  });
  await tab.goto(`${BASE}/lovelace/home?lang=en&theme=other`);
  await tab.waitForFunction(() => Boolean(window.__fluvy), null, { timeout: 15000 });
  await tab.waitForTimeout(300);
  /** What the page shows of Fluvy, and its chrome beside the colours it computes now. */
  const read = () =>
    tab.evaluate(() => {
      const root = document.documentElement;
      const computed = getComputedStyle(root);
      // the page's colour as a background writes it
      const page = document.createElement('i').style;
      page.backgroundColor = computed.getPropertyValue('--primary-background-color');
      return {
        look: root.hasAttribute('fluvy-look'),
        noFrame: document.querySelector('home-assistant').hasAttribute('fluvy-no-frame'),
        background: root.style.backgroundColor,
        page: page.backgroundColor,
        themeColor: document.querySelector('meta[name=theme-color]').content,
        bar: computed.getPropertyValue('--app-theme-color').trim(),
      };
    });
  const apply = async (name, css) => {
    await tab.evaluate(applyTheme, [name, css]);
    await tab.waitForTimeout(400);
    return read();
  };
  const other = await read();
  check(
    'everywhere, on another theme: no look, no frame mark, Home Assistant’s chrome',
    !other.look && !other.noFrame && other.background === '' && other.themeColor === '#03a9f4',
    JSON.stringify(other),
  );
  const fluvy = await apply('Fluvy', FLUVY_THEME);
  check(
    'everywhere, the Fluvy theme: the look, the frame off as the house says, the look’s chrome',
    fluvy.look &&
      fluvy.noFrame &&
      fluvy.background === fluvy.page &&
      fluvy.background !== 'rgb(246, 241, 231)' &&
      fluvy.themeColor === fluvy.bar,
    JSON.stringify(fluvy),
  );
  const left = await apply('other', OTHER_THEME);
  check(
    'everywhere, back to another theme: its background and theme colour, no mark of ours',
    !left.look &&
      !left.noFrame &&
      left.background === 'rgb(250, 250, 250)' &&
      left.themeColor === '#ff9800',
    JSON.stringify(left),
  );
  await apply('Fluvy', FLUVY_THEME);
  const plain = await apply('default', '');
  check(
    'everywhere, then Home Assistant’s default theme: no background of ours, its first theme colour',
    !plain.look && plain.background === '' && plain.themeColor === '#03a9f4',
    JSON.stringify(plain),
  );
  check('the chrome: no page error', errors.length === 0, errors.join(' | '));
  await tab.close();
}

{
  const tab = await browser.newPage();
  const errors = [];
  tab.on('pageerror', (error) => errors.push(String(error)));
  await tab.addInitScript(standIn);
  // the house: Volt on every page; Home Assistant's app on the Fluvy theme, and two views it themed before the bundle
  // arrived as it themes a view (its record, then the theme's variables inline: the Fluvy file's Linen), one of them in
  // a theme of the person's own made from the same file
  await tab.addInitScript(() => {
    localStorage.setItem(
      'fluvy:settings',
      JSON.stringify({ house: { scope: 'everywhere', palette: 'volt' }, personal: {} }),
    );
    document.addEventListener('readystatechange', () => {
      const app = document.querySelector('home-assistant');
      if (!app || app.hass) return;
      app.hass = { ...window.standInHass('en'), themes: { theme: 'Fluvy', darkMode: false } };
      document.documentElement.setAttribute('style', '--fluvy-theme: 1; --primary-color: #856529');
      window.themeView = (view, name, dark) => {
        const linen = dark ? '#cebb9c' : '#856529';
        const vars = { '--fluvy-theme': '1', '--fluvy-palette': 'linen', '--fluvy-accent': linen };
        view.__themes = { cacheKey: dark ? `${name}__dark` : name, keys: {} };
        for (const [key, value] of Object.entries(vars)) view.style.setProperty(key, value);
      };
      for (const name of ['Fluvy', 'Sandstone']) {
        const view = document.createElement('hui-view-container');
        view.dataset.theme = name;
        view.attachShadow({ mode: 'open' }).innerHTML = '<slot></slot>';
        view.append(document.createElement('div'));
        window.themeView(view, name, false);
        document.body.append(view);
      }
    });
  });
  await tab.goto(`${BASE}/lovelace/home?lang=en`);
  await tab.waitForFunction(() => Boolean(window.__fluvy), null, { timeout: 15000 });
  await tab.waitForTimeout(300);
  /** What the page and the place of a card in each view read. */
  const read = () =>
    tab.evaluate(() => {
      const of = (element) => {
        const style = getComputedStyle(element);
        return ['--fluvy-palette', '--fluvy-accent'].map((name) =>
          style.getPropertyValue(name).trim(),
        );
      };
      const view = (name) => document.querySelector(`hui-view-container[data-theme="${name}"]`);
      return {
        page: of(document.documentElement),
        fluvy: of(view('Fluvy').firstElementChild),
        marked: view('Fluvy').hasAttribute('fluvy-themed'),
        other: of(view('Sandstone').firstElementChild),
        otherMarked: view('Sandstone').hasAttribute('fluvy-themed'),
      };
    });
  let views = await read();
  check(
    'a view themed Fluvy before the bundle arrived wears the house’s Volt, one in another theme keeps its Linen',
    views.marked &&
      views.page[0] === 'volt' &&
      views.fluvy.join() === views.page.join() &&
      !views.otherMarked &&
      views.other.join() === 'linen,#856529',
    JSON.stringify(views),
  );
  // Home Assistant goes dark: the page's theme again, then each view's
  await tab.evaluate(() => {
    const app = document.querySelector('home-assistant');
    app.hass = { ...app.hass, themes: { theme: 'Fluvy', darkMode: true } };
    document.documentElement.style.setProperty('--primary-color', '#cebb9c');
    for (const view of document.querySelectorAll('hui-view-container'))
      window.themeView(view, view.dataset.theme, true);
  });
  await tab.waitForTimeout(300);
  const light = views.page[1];
  views = await read();
  check(
    '…and in dark mode, the view themed Fluvy wears the house’s dark Volt, the other its dark Linen',
    views.marked &&
      views.page[1] !== light &&
      views.fluvy.join() === views.page.join() &&
      views.other.join() === 'linen,#cebb9c',
    JSON.stringify(views),
  );
  check('the themed views: no page error', errors.length === 0, errors.join(' | '));
  await tab.close();
}

{
  // a Russian page on the Fluvy theme: Inter's Cyrillic, a file of its own, fetched for its letters and drawing them
  const tab = await browser.newPage();
  await tab.addInitScript(standIn);
  await tab.goto(`${BASE}/lovelace/home?lang=ru`);
  await tab.waitForFunction(() => Boolean(window.__fluvy), null, { timeout: 15000 });
  // Home Assistant applies the Fluvy theme: its sentinel and its font inline on <html>
  await tab.evaluate(() => {
    const style = document.documentElement.style;
    style.setProperty('--fluvy-theme', '1');
    style.setProperty('--ha-font-family-body', 'Inter, sans-serif');
  });
  const status = await tab.evaluate(async (file) => {
    await import(`/${file}`);
    const hass = window.standInHass('ru');
    document.body.replaceChildren(
      Object.assign(document.createElement('fluvy-wall-toast'), { hass, kind: 'paused' }),
    );
    await new Promise((resolve) => setTimeout(resolve, 400));
    await document.fonts.ready;
    return [...document.fonts]
      .filter((face) => face.unicodeRange.includes('U+400'))
      .map((face) => `${face.style} ${face.status}`);
  }, chunk('wall'));
  check(
    'ru: Inter’s Cyrillic is fetched for the page’s letters, upright, the italic left for a page that draws one',
    status.join() === 'normal loaded,italic unloaded',
    status.join(', '),
  );
  // the face the browser drew each Cyrillic word in, as it reports it for the text's element
  const cdp = await tab.context().newCDPSession(tab);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  const holders = [];
  const walk = (node, parent) => {
    if (node.nodeType === 3 && /[Ѐ-ӿ]/.test(node.nodeValue)) holders.push(parent);
    for (const child of [...(node.children ?? []), ...(node.shadowRoots ?? [])])
      walk(child, node.nodeType === 1 ? node : parent);
  };
  walk(root, null);
  const faces = new Set();
  for (const { nodeId } of holders) {
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
    for (const { familyName } of fonts) faces.add(familyName);
  }
  check(
    'ru: every Cyrillic letter on it is drawn in Inter',
    holders.length > 0 && [...faces].join() === 'Inter',
    `${holders.length} texts · ${[...faces].join(', ')}`,
  );
  await tab.close();
}

{
  // an English page on the Fluvy theme: Inter's italic is fetched for italic text alone, and draws it as Inter's italic
  // (neither a slant the browser makes of the upright face nor another face)
  const tab = await browser.newPage();
  await tab.addInitScript(standIn);
  await tab.goto(`${BASE}/lovelace/home?lang=en`);
  await tab.waitForFunction(() => Boolean(window.__fluvy), null, { timeout: 15000 });
  await tab.evaluate(() => {
    const style = document.documentElement.style;
    style.setProperty('--fluvy-theme', '1');
    style.setProperty('--ha-font-family-body', 'Inter, sans-serif');
  });
  /** Inter's Latin faces in the page, and the font files it fetched. */
  const state = () =>
    tab.evaluate(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      await document.fonts.ready;
      return {
        latin: [...document.fonts]
          .filter((face) => face.family === 'Inter' && !face.unicodeRange.includes('U+400'))
          .map((face) => `${face.style} ${face.status}`)
          .join(),
        files: performance
          .getEntriesByType('resource')
          .map((entry) => entry.name)
          .filter((name) => name.includes('/fonts/')),
      };
    });
  // a page of ours with no italic text: a card whose dots are `i` elements, and Home Assistant's upright words
  const dots = await tab.evaluate(async () => {
    const hass = window.standInHass('en');
    hass.states['person.ada'] = {
      entity_id: 'person.ada',
      state: 'home',
      attributes: { friendly_name: 'Ada' },
      last_changed: '2026-10-17T06:00:00Z',
      last_updated: '2026-10-17T06:00:00Z',
      context: { id: '', parent_id: null, user_id: null },
    };
    const card = document.createElement('fluvy-people-card');
    card.setConfig({ type: 'custom:fluvy-people-card', entities: ['person.ada'] });
    card.hass = hass;
    const words = Object.assign(document.createElement('p'), {
      id: 'upright',
      textContent: 'Living room lights',
    });
    words.style.fontFamily = 'var(--ha-font-family-body)';
    document.body.replaceChildren(card, words);
    await card.updateComplete;
    return card.shadowRoot.querySelectorAll('i').length;
  });
  const plain = await state();
  check(
    'en: a page with no italic text fetches Inter’s upright face alone, its italic left out',
    dots > 0 &&
      plain.latin === 'normal loaded,italic unloaded' &&
      plain.files.length === 1 &&
      plain.files[0].endsWith(`/${FONT('inter-variable.woff2')}`),
    `${dots} dots · ${plain.latin} · ${plain.files.join(', ')}`,
  );
  // italic text as Home Assistant draws it here and there: an emphasis in the page, a style in a shadow root
  await tab.evaluate(() => {
    const emphasis = Object.assign(document.createElement('em'), {
      id: 'emphasis',
      textContent: 'Last triggered by a person',
    });
    emphasis.style.fontFamily = 'var(--ha-font-family-body)';
    const host = Object.assign(document.createElement('div'), { id: 'host' });
    host.attachShadow({ mode: 'open' }).innerHTML =
      '<span style="font-family: var(--ha-font-family-body); font-style: italic">No changes yet</span>';
    document.body.append(emphasis, host);
  });
  const italic = await state();
  check(
    'en: italic text fetches Inter’s italic, the moment it is laid out',
    italic.latin === 'normal loaded,italic loaded' &&
      italic.files.some((name) => name.endsWith(`/${FONT('inter-italic-variable.woff2')}`)) &&
      !italic.files.some((name) => name.includes('cyrillic')),
    `${italic.latin} · ${italic.files.join(', ')}`,
  );
  // the face the browser drew each text in, as it reports it for the text's element
  const cdp = await tab.context().newCDPSession(tab);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  /** The faces drawn in the element a selector finds, through the shadow roots: `family/PostScript name`. */
  const drawn = async (selector, within) => {
    let scope = root.nodeId;
    if (within) {
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: scope, selector: within });
      const { node } = await cdp.send('DOM.describeNode', { nodeId, depth: 1, pierce: true });
      scope = (
        await cdp.send('DOM.pushNodesByBackendIdsToFrontend', {
          backendNodeIds: [node.shadowRoots[0].backendNodeId],
        })
      ).nodeIds[0];
    }
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: scope, selector });
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
    return fonts.map((font) => `${font.familyName}/${font.postScriptName}`).join();
  };
  const faces = {
    upright: await drawn('#upright'),
    emphasis: await drawn('#emphasis'),
    shadow: await drawn('span', '#host'),
  };
  check(
    'en: italic text, in the page and in a shadow root, is drawn in Inter’s italic; upright text in its upright face',
    faces.upright === 'Inter/Inter-Regular' &&
      faces.emphasis === 'Inter/Inter-Italic' &&
      faces.shadow === 'Inter/Inter-Italic',
    JSON.stringify(faces),
  );
  await tab.close();
}

for (const served of [true, false]) {
  // the integration's layout: the build in its own folder, the fonts in theirs, which no update changes and where a
  // device keeps them; a server that does not serve the fonts' folder yet (Home Assistant until it restarts onto this
  // version) still gives them from the build's own
  fontsServed = served;
  const tab = await browser.newPage();
  await tab.addInitScript(standIn);
  await tab.goto(`${BASE}/lovelace/home?lang=en&integration`);
  await tab.waitForFunction(() => Boolean(window.__fluvy), null, { timeout: 15000 });
  const latin = await tab.evaluate(async () => {
    const style = document.documentElement.style;
    style.setProperty('--fluvy-theme', '1');
    style.setProperty('--ha-font-family-body', 'Inter, sans-serif');
    await new Promise((resolve) => setTimeout(resolve, 600));
    await document.fonts.ready;
    return {
      upright: [...document.fonts].find(
        (face) =>
          face.family === 'Inter' &&
          face.style === 'normal' &&
          !face.unicodeRange.includes('U+400'),
      )?.status,
      files: performance
        .getEntriesByType('resource')
        .map((entry) => new URL(entry.name).pathname)
        .filter((name) => name.endsWith('.woff2')),
    };
  });
  const from = served ? '/fluvy-frontend/' : BUILD;
  check(
    served
      ? 'the integration: Inter’s upright face comes from the fonts’ own folder, by the name its content gives it'
      : 'the integration, before its restart onto this build: the face comes from the build’s own folder',
    latin.upright === 'loaded' &&
      latin.files.includes(`${from}${FONT('inter-variable.woff2')}`) &&
      (!served || latin.files.length === 1),
    `${latin.upright} · ${latin.files.join(', ')}`,
  );
  await tab.close();
}
fontsServed = true;

await browser.close();
server.close();
const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exitCode = failed ? 1 : 0;
