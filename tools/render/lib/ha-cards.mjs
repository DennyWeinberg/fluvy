import { Buffer } from 'node:buffer';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

/*
 * A dashboard as Home Assistant 2026.12 builds one, around a built bundle (`custom_components/fluvy/frontend`), for the
 * suites that watch the cards' families arrive (`interactions-families.mjs`). The page goes as Home Assistant's does:
 * its websocket opens (the loader, Home Assistant's `extra_module_url`, waits for it before it imports the build), the
 * dashboard's own code arrives (`PANEL_BYTES`, standing in for its chunks), then the dashboard's config, and its cards
 * are built by a port of `create-element-base.ts`: a card whose tag is not defined is an error card kept hidden for
 * two seconds, shown after them, and built again (`ll-rebuild`) the moment its tag is defined; `hui-card` wraps each
 * card, Home Assistant's stacks and conditional card hold theirs in a `hui-card` too. Edit mode, the card picker (every
 * card's stub config and preview, its class awaited two seconds at most, a tile left spinning where it was not) and a
 * card's editor (its class, its form, its preview) are Home Assistant's steps, in its order.
 */

/** What Home Assistant's dashboard code weighs before it builds a card (its panel's chunks), in bytes. */
export const PANEL_BYTES = 300 * 1024;

const TYPES = { '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2' };

/**
 * Serves `frontend` (a build's folder) at `/frontend/`, cached as Home Assistant caches it, the dashboard's page at
 * `/lovelace/<anything>`, and Home Assistant's own answers at `/api/`: its websocket, its panel's code, a dialog's.
 */
export async function serveDashboard(frontend) {
  const panel = Buffer.alloc(PANEL_BYTES, 32);
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (url.pathname.startsWith('/lovelace/')) {
      response.writeHead(200, { 'content-type': 'text/html' });
      response.end(
        '<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body><home-assistant></home-assistant>' +
          '<script type="module" src="/frontend/loader.js"></script></body></html>',
      );
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      response.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' });
      response.end(url.pathname === '/api/panel' ? panel : '');
      return;
    }
    const file = join(frontend, normalize(url.pathname.replace(/^\/frontend\//, '/')));
    try {
      // the build's own compressed copy where there is one, as Home Assistant's server sends it
      const accepts = String(request.headers['accept-encoding'] ?? '');
      const [body, encoding] = await readFile(`${file}.br`)
        .then((compressed) => (accepts.includes('br') ? [compressed, 'br'] : Promise.reject()))
        .catch(async () => [await readFile(file), undefined]);
      response.writeHead(200, {
        'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
        'cache-control': 'public, max-age=2678400',
        ...(encoding ? { 'content-encoding': encoding } : {}),
      });
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)));
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve) => server.close(() => resolve(undefined))),
  };
}

/** Chrome's "Fast 3G", and a network whose every request takes two seconds to answer. */
export const NETWORKS = {
  none: undefined,
  'fast 3g': { latency: 562.5, downloadThroughput: 180 * 1024, uploadThroughput: 84.375 * 1024 },
  '2 s latency': { latency: 2000, downloadThroughput: -1, uploadThroughput: -1 },
};

/** Opens a tab of `context` on that network, the processor slowed `cpu` times. */
export async function openTab(context, network, cpu = 1) {
  const tab = await context.newPage();
  const cdp = await context.newCDPSession(tab);
  if (network) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, ...network });
  }
  if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  return { tab, cdp };
}

/**
 * In the page, before any of its scripts: Home Assistant's way of building cards, the house the cards read, and the
 * dashboard of `spec` built on its timeline (`window.harness` says what happened, `harness.done` once every card
 * `spec.expect` names is drawn and the steps after it, edit mode and the picker or `spec.editor`'s editor, are over).
 * Without `spec.cards`, a page that is no dashboard.
 */
export function haDashboard(spec) {
  const { HTMLElement } = window;
  const registry = window.customElements;
  const TIMEOUT = 2000;
  const t0 = performance.now();
  const at = () => Math.round(performance.now() - t0);
  const report = {
    drawn: {},
    errorShown: [],
    rebuilt: 0,
    picker: undefined,
    editor: undefined,
    configAt: undefined,
    shownAt: undefined,
    done: false,
    doneAt: undefined,
  };
  window.harness = report;
  const fire = (element, type) =>
    element.dispatchEvent(new Event(type, { bubbles: true, composed: true }));
  const define = (tag, klass) => registry.define(tag, klass);

  const state = (entity_id, s, attributes) => ({
    entity_id,
    state: s,
    attributes,
    last_changed: '2026-12-10T08:00:00Z',
    last_updated: '2026-12-10T08:00:00Z',
    context: { id: '', parent_id: null, user_id: null },
  });
  const states = {
    'light.desk': state('light.desk', 'on', {
      friendly_name: 'Desk',
      brightness: 180,
      supported_color_modes: ['brightness'],
      color_mode: 'brightness',
    }),
    'switch.fan': state('switch.fan', 'off', { friendly_name: 'Fan' }),
    'cover.blind': state('cover.blind', 'open', {
      friendly_name: 'Blind',
      current_position: 60,
      supported_features: 15,
    }),
    'climate.living': state('climate.living', 'heat', {
      friendly_name: 'Living room',
      current_temperature: 20.5,
      temperature: 21,
      hvac_modes: ['off', 'heat'],
      hvac_action: 'heating',
      min_temp: 7,
      max_temp: 30,
      target_temp_step: 0.5,
      supported_features: 1,
    }),
  };
  const unsubscribe = () => undefined;
  const hass = {
    states,
    entities: {},
    devices: {},
    areas: {},
    floors: {},
    services: {},
    panels: {},
    panelUrl: 'lovelace',
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: 'language' },
    config: {
      version: '2026.12.0',
      time_zone: 'UTC',
      components: [],
      unit_system: { temperature: '°C', length: 'km', mass: 'kg', volume: 'L' },
    },
    user: { id: 'ada', is_admin: true, name: 'Ada' },
    themes: { darkMode: false, themes: {} },
    connection: {
      haVersion: '2026.12.0',
      subscribeMessage: async () => unsubscribe,
      subscribeEvents: async () => unsubscribe,
      sendMessagePromise: async () => null,
    },
    localize: (key) => key,
    callWS: async () => null,
    callService: async () => undefined,
    callApi: async () => null,
    formatEntityState: (entity) => entity.state,
    formatEntityAttributeValue: (entity, attribute) => String(entity.attributes[attribute] ?? ''),
    formatEntityAttributeName: (_entity, attribute) => attribute,
  };

  /* ---------- create-element-base.ts ---------- */

  define(
    'hui-error-card',
    class extends HTMLElement {
      setConfig(config) {
        this.config = config;
        this.textContent = config.message ?? '';
      }
    },
  );
  const errorCard = (message) => {
    const element = document.createElement('hui-error-card');
    element.setConfig({ type: 'error', message });
    return element;
  };
  const createElement = (tag, config) => {
    const element = document.createElement(tag);
    element.setConfig(config);
    return element;
  };
  const customCreate = (tag, config) => {
    if (registry.get(tag)) return createElement(tag, config);
    const element = errorCard(`Custom element doesn't exist: ${tag}.`);
    element.style.display = 'None';
    const timer = setTimeout(() => {
      element.style.display = '';
      if (element.isConnected) report.errorShown.push({ tag, at: at() });
    }, TIMEOUT);
    registry.whenDefined(tag).then(() => {
      clearTimeout(timer);
      fire(element, 'll-rebuild');
    });
    return element;
  };
  // the entities card, as far as Fluvy's forms build one (to have its row editors defined)
  define(
    'hui-entities-card',
    class extends HTMLElement {
      setConfig() {}
    },
  );
  const BUILT_IN = {
    'vertical-stack': 'hui-vertical-stack-card',
    conditional: 'hui-conditional-card',
    entities: 'hui-entities-card',
  };
  const tryCreateCardElement = (config) => {
    if (!config || typeof config !== 'object') throw new Error('Config is not an object');
    if (!config.type) throw new Error('No card type configured');
    if (config.type.startsWith('custom:')) return customCreate(config.type.slice(7), config);
    const tag = BUILT_IN[config.type];
    if (!tag) throw new Error(`Unknown type encountered: ${config.type}`);
    return createElement(tag, config);
  };
  const createCardElement = (config) => {
    try {
      return tryCreateCardElement(config);
    } catch (error) {
      report.errorShown.push({ tag: config?.type, error: String(error), at: at() });
      return errorCard(error.message);
    }
  };
  window.loadCardHelpers = async () => ({ createCardElement });
  const getCardElementClass = async (type) => {
    const tag = type.slice('custom:'.length);
    const found = registry.get(tag);
    if (found) return found;
    return new Promise((resolve, reject) => {
      setTimeout(() => reject(new Error(`Custom element not found: ${tag}`)), TIMEOUT);
      registry.whenDefined(tag).then(() => resolve(registry.get(tag)));
    });
  };

  /* ---------- hui-card, the stacks, the conditional card ---------- */

  define(
    'hui-card',
    class extends HTMLElement {
      preview = false;
      config = undefined;
      #hass = undefined;
      #element = undefined;
      set hass(value) {
        this.#hass = value;
        if (this.#element) this.#element.hass = value;
      }
      get hass() {
        return this.#hass;
      }
      load() {
        if (!this.config) throw new Error('Cannot build card without config');
        this.#load(this.config);
      }
      connectedCallback() {
        if (!this.#element) this.load();
      }
      #load(config) {
        try {
          this.#element = tryCreateCardElement(config);
        } catch (error) {
          report.errorShown.push({ tag: config?.type, error: String(error), at: at() });
          this.#element = errorCard(error.message);
        }
        if (this.#hass) this.#element.hass = this.#hass;
        this.#element.preview = this.preview;
        this.#element.editMode = this.preview;
        this.#element.addEventListener(
          'll-rebuild',
          (event) => {
            event.stopPropagation();
            report.rebuilt += 1;
            this.#load(config);
            fire(this, 'card-updated');
          },
          { once: true },
        );
        this.replaceChildren(this.#element);
      }
    },
  );
  const wrapped = (config, preview) => {
    const card = document.createElement('hui-card');
    card.hass = hass;
    card.preview = preview;
    card.config = config;
    card.load();
    return card;
  };
  define(
    'hui-vertical-stack-card',
    class extends HTMLElement {
      #cards = [];
      setConfig(config) {
        this.#cards = config.cards.map((card) => wrapped(card, this.preview === true));
        (this.shadowRoot ?? this.attachShadow({ mode: 'open' })).replaceChildren(...this.#cards);
      }
      set hass(value) {
        for (const card of this.#cards) card.hass = value;
      }
    },
  );
  define(
    'hui-conditional-card',
    class extends HTMLElement {
      #config = undefined;
      #card = undefined;
      setConfig(config) {
        this.#config = config;
        this.#card = wrapped(config.card, false);
      }
      set hass(value) {
        this.#card.hass = value;
        const met = this.#config.conditions.every(
          (condition) => value.states[condition.entity]?.state === condition.state,
        );
        this.style.setProperty('display', met ? '' : 'none');
        if (met && !this.#card.parentElement) this.appendChild(this.#card);
        else if (!met && this.#card.parentElement) this.removeChild(this.#card);
      }
    },
  );

  /* ---------- the dashboard: its root, its view, edit mode, the card picker, a card's editor ---------- */

  define(
    'hui-root',
    class extends HTMLElement {
      updated() {
        /* Home Assistant's own, after each update: the bundle's patches wrap it */
      }
    },
  );
  define(
    'hui-card-picker',
    class extends HTMLElement {
      constructor() {
        super();
        this.attachShadow({ mode: 'open' });
      }
    },
  );

  /** The elements under `root`, through the shadow roots. */
  const deep = (root, out = []) => {
    for (const element of root.querySelectorAll('*')) {
      out.push(element);
      if (element.shadowRoot) deep(element.shadowRoot, out);
    }
    return out;
  };
  /** The error cards on show now: in the page and no longer hidden. */
  Object.defineProperty(report, 'errorsLeft', {
    enumerable: true,
    get: () =>
      deep(document).filter(
        (element) =>
          element.localName === 'hui-error-card' &&
          element.isConnected &&
          element.style.display.toLowerCase() !== 'none',
      ).length,
  });
  /** Each card of `tags`, the first time it is drawn: defined, in the page, its own content rendered. */
  const watch = (tags, previews = false) => {
    const waiting = new Set(tags);
    let drawn;
    const all = new Promise((resolve) => (drawn = resolve));
    const look = () => {
      for (const element of deep(document)) {
        const tag = element.localName;
        if (!waiting.has(tag) || !element.isConnected || !registry.get(tag)) continue;
        if (element.preview && !previews) continue;
        if ((element.shadowRoot?.childElementCount ?? 0) === 0) continue;
        report.drawn[tag] = at();
        waiting.delete(tag);
      }
      if (waiting.size) requestAnimationFrame(look);
      else drawn();
    };
    requestAnimationFrame(look);
    return all;
  };
  const answer = (path) =>
    window.fetch(`/api/${path}`, { cache: 'no-store' }).then((r) => r.arrayBuffer());

  const getCardStubConfig = async (type) => {
    let config = { type };
    const found = await getCardElementClass(type);
    const entities = Object.keys(states);
    if (found?.getStubConfig)
      config = { ...config, ...(await found.getStubConfig(hass, entities, entities)) };
    return config;
  };
  /** Home Assistant's card picker: every card listed, its stub config, its preview (or its description). */
  const openPicker = async () => {
    const picker = document.body.appendChild(document.createElement('hui-card-picker'));
    const entries = (window.customCards ?? []).filter((card) => card.type.startsWith('fluvy-'));
    report.picker = { listed: entries.length, previews: 0, described: 0, spinning: [] };
    await Promise.all(
      entries.map(async (entry) => {
        const tile = picker.shadowRoot.appendChild(document.createElement('div'));
        try {
          const config = await getCardStubConfig(`custom:${entry.type}`);
          let element;
          if (entry.preview)
            try {
              element = tryCreateCardElement(config);
              element.hass = hass;
            } catch {
              element = undefined;
            }
          if (element && element.localName !== 'hui-error-card') {
            report.picker.previews += 1;
            tile.append(element);
          } else report.picker.described += 1;
        } catch {
          // Home Assistant's `until` keeps its spinner: the card cannot be picked
          report.picker.spinning.push(entry.type);
        }
      }),
    );
  };
  /** Home Assistant's card editor: the card's class, its form, and its preview in a `hui-card`. */
  const openEditor = async (config) => {
    try {
      const found = await getCardElementClass(config.type);
      const form = await found.getConfigElement();
      form.hass = hass;
      form.lovelace = { config: { views: [] }, editMode: true };
      document.body.append(form);
      form.setConfig(config);
      document.body.append(wrapped(config, true));
      report.editor = { form: form.localName };
    } catch (error) {
      report.editor = { error: String(error) };
    }
  };

  const run = async () => {
    // the app's websocket: the loader waits for it, then imports the build
    await answer('websocket');
    document.querySelector('home-assistant').hass = hass;
    if (!spec.cards) {
      // a page that is no dashboard (Settings, say): what the bundle fetches by itself
      while (!window.__fluvy) await new Promise((resolve) => setTimeout(resolve, 50));
      await new Promise((resolve) => setTimeout(resolve, 1500));
      report.done = true;
      return;
    }
    // the dashboard's own code, then its config, then its cards
    await answer('panel');
    await answer('lovelace');
    report.configAt = performance.now();
    const config = { title: 'Home', views: [{ title: 'Home', cards: spec.cards }] };
    const root = Object.assign(document.createElement('hui-root'), {
      hass,
      lovelace: { config, editMode: false },
    });
    document.body.append(root);
    for (const card of spec.cards) root.append(wrapped(card, false));
    root.updated();
    if (spec.flip)
      setTimeout(() => {
        states[spec.flip] = { ...states[spec.flip], state: 'on' };
        for (const element of deep(document))
          if (element.localName === 'hui-conditional-card') element.hass = { ...hass, states };
      }, 500);
    await watch(spec.expect);
    report.shownAt = at();
    if (spec.picker || spec.editor) {
      // the dashboard drawn, "Edit dashboard", the person's reach for "Add card" (`spec.pause`, in ms), the dialog's
      // own code, then the picker or the editor in it
      root.lovelace = { config, editMode: true };
      root.updated();
      await new Promise((resolve) => setTimeout(resolve, spec.pause ?? 0));
      await answer('dialog');
      if (spec.picker) await openPicker();
      if (spec.editor) {
        await openEditor(spec.editor);
        await watch([spec.editor.type.slice('custom:'.length)], true);
      }
    }
    report.doneAt = at();
    report.done = true;
  };
  document.addEventListener('DOMContentLoaded', () => void run());
}
