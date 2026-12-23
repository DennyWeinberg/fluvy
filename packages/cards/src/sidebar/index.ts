// the sidebar's words first: they are here before it speaks
import './english.js';
import {
  guard,
  readDevice,
  SIDEBAR_PATCH,
  type HomeAssistant,
  type RootElement,
} from '@fluvy/core';
import {
  DESKTOP_FROM,
  deviceOf,
  isAddress,
  isViewPath,
  parseSidebar,
  presentationOf,
  TABLET_FROM,
  type Presentation,
  type SidebarSpec,
  type SidebarPosition,
} from './config.js';
import { isIcon } from '../shared/icon-name.js';
import { TAG, type FluvySidebar, type MenuEntry } from './sidebar.js';
import { rootCss, SIDE_ATTRIBUTE } from './styles.js';

/*
 * A dashboard's own sidebar in Home Assistant's page (1.21, #187). This file is its own chunk, fetched by the first
 * dashboard whose configuration holds either sidebar key (`core/look/tabs.ts`), and `sync` is then told of every
 * `hui-root` as it updates — no clock asks. Home Assistant swaps only the last child of its view row (`#view`) when the
 * view changes, so each sidebar stays before it through every view (put back should
 * Home Assistant empty the row), told the house and the open view, and taken away where the dashboard asks for none,
 * in the edit mode (the view is edited at its whole width), on a view or for a person it is not for, and on a device
 * that hides dashboard sidebars. The root carries a mark and one sheet whose every rule hangs on it. What throws
 * takes every sidebar off the page and steps the patch aside for the session (the wrap's guard says so once).
 */

type View = NonNullable<
  NonNullable<NonNullable<RootElement['lovelace']>['config']>['views']
>[number];

/** A root whose dashboard asks for a sidebar: the element (in the page or not), and the row it is watched in. */
interface Kept {
  readonly side: FluvySidebar;
  view: Element | undefined;
  /** What reads the row's paddings again: one watch of its content box, one of its border box (`draw`). */
  watch: readonly ResizeObserver[];
  /** What the view row's paddings were last read for: the view shown, the edit mode. */
  laid: string;
  /** The configuration as last read, and what it asks for. */
  raw: unknown;
  opposite: SidebarPosition | undefined;
  json: string;
  spec: SidebarSpec;
}

interface Pair {
  first?: Kept;
  second?: Kept;
}

const kept = new Map<RootElement, Pair>();

/** The sheet every root with a sidebar adopts: one for the page. */
let sheet: CSSStyleSheet | undefined;

function wear(root: RootElement): void {
  const shadow = root.shadowRoot;
  if (!shadow) return;
  if (!sheet) {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(rootCss);
  }
  if (!shadow.adoptedStyleSheets.includes(sheet))
    shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, sheet];
}

function mark(root: RootElement, words: string | null): void {
  if (root.getAttribute(SIDE_ATTRIBUTE) === words) return;
  if (words === null) root.removeAttribute(SIDE_ATTRIBUTE);
  else root.setAttribute(SIDE_ATTRIBUTE, words);
}

/** Remove this panel only. Its neighbour may remain visible. */
function leave(state: Kept): void {
  for (const watch of state.watch) watch.disconnect();
  state.watch = [];
  state.view = undefined;
  state.laid = '';
  state.side.remove();
}

function clear(root: RootElement, pair: Pair): void {
  if (pair.first) leave(pair.first);
  if (pair.second) leave(pair.second);
  kept.delete(root);
  mark(root, null);
}

/**
 * What the configuration asks for. A strategy hands Home Assistant a new configuration whenever the house changes: one
 * that reads the same keeps the sidebar it had, so nothing is built again.
 */
function read(pair: Pair, key: keyof Pair, raw: unknown, opposite?: SidebarPosition): void {
  const state = pair[key];
  if (state && state.raw === raw && state.opposite === opposite) return;
  const json = JSON.stringify(raw) ?? '';
  if (state && state.json === json && state.opposite === opposite) {
    state.raw = raw;
    return;
  }
  const spec = parseSidebar(raw, opposite);
  if (!spec) {
    if (state) leave(state);
    delete pair[key];
    return;
  }
  const update = { raw, opposite, json, spec };
  if (state) Object.assign(state, update);
  else
    pair[key] = {
      side: document.createElement(TAG) as FluvySidebar,
      view: undefined,
      watch: [],
      laid: '',
      ...update,
    };
}

const viewsOf = (root: RootElement): readonly View[] => root.lovelace?.config?.views ?? [];

const userOf = (root: RootElement): string | undefined =>
  (root.hass as Pick<HomeAssistant, 'user'> | undefined)?.user?.id;

/** How it stands on this root now; undefined where it does not. */
function presentation(root: RootElement, spec: SidebarSpec): Presentation | undefined {
  if (root.lovelace?.editMode || readDevice().hideSidebars) return undefined;
  const user = userOf(root);
  if (spec.users && !(user && spec.users.includes(user))) return undefined;
  const index = root._curView;
  const view = typeof index === 'number' ? viewsOf(root)[index] : undefined;
  if (view?.subview && !spec.subviews) return undefined;
  if (spec.views && !(view && spec.views.includes(view.path ?? String(index)))) return undefined;
  return presentationOf(spec, deviceOf(window.innerWidth));
}

/** "/tablet/living/" and "/tablet/living?edit=1" are the page "/tablet/living". */
function page(path: string): string {
  const clean = path.split(/[?#]/)[0] ?? '';
  return clean.length > 1 && clean.endsWith('/') ? clean.slice(0, -1) : clean;
}

/** A view Home Assistant hides from this person: `visible: false`, or a list of people they are not among. */
const hiddenFrom = (view: View, user: string | undefined): boolean => {
  const visible = view?.visible;
  return (
    visible === false ||
    (Array.isArray(visible) && !visible.some((entry: { user?: unknown }) => entry?.user === user))
  );
};

/** The icons a view's name says (core's table, a file of its own): fetched by the first page that has none. */
let names: typeof import('@fluvy/core/view-icons') | undefined;
let asked = false;

/** A page's icon where it names none: the one its name says, else the grid. */
function iconFor(title: string, path: string): string {
  if (!names && !asked) {
    asked = true;
    void import('@fluvy/core/view-icons').then(
      (table) => {
        names = table;
        again();
      },
      () => undefined,
    );
  }
  const name = names?.viewIconName(title, path);
  return name ? `fluvy:${name}` : 'grid';
}

/** The menu's pages as they are drawn: the dashboard's views this person may open, or the pages written. */
function entriesOf(root: RootElement, spec: SidebarSpec): MenuEntry[] {
  const menu = spec.menu;
  if (!menu) return [];
  const base = `/${root.hass?.panelUrl ?? ''}`;
  if (menu.items !== 'views') {
    const here = page(location.pathname);
    return menu.items.map((item): MenuEntry => {
      const path =
        item.path === undefined || item.path.startsWith('/') ? item.path : `${base}/${item.path}`;
      return {
        title: item.title,
        icon: item.icon ?? iconFor(item.title, item.path ?? ''),
        ...(path === undefined ? { action: item.tap_action } : { path }),
        current: path !== undefined && page(path) === here,
      };
    });
  }
  const views = viewsOf(root);
  const user = userOf(root);
  const index = root._curView;
  const open = typeof index === 'number' ? views[index] : undefined;
  // inside a subview, the view it goes back to is the one open
  const back = open?.subview && isAddress(open.back_path) ? page(open.back_path) : undefined;
  return views.flatMap((view, i): MenuEntry[] => {
    if (!view || view.subview || hiddenFrom(view, user)) return [];
    const own = isViewPath(view.path) ? view.path : '';
    const path = `${base}/${own || i}`;
    const title = view.title?.trim() || own || String(i + 1);
    return [
      {
        title,
        icon: isIcon(view.icon) ? view.icon : iconFor(title, own),
        path,
        current: back === undefined ? i === index : back === path,
      },
    ];
  });
}

/**
 * The view row's own paddings, told to the sidebar: it stands from under the header (none on a wall, the tab bar's
 * with it elsewhere) to the row's foot, whatever Home Assistant, a wall or a kiosk make of them.
 */
function measure({ side, view }: Kept): void {
  if (!view) return;
  const style = getComputedStyle(view);
  for (const [name, value] of [
    ['top', style.paddingTop],
    ['bottom', style.paddingBottom],
  ] as const) {
    const px = `${parseFloat(value) || 0}px`;
    if (side.style.getPropertyValue(`--fluvy-side-${name}`) !== px)
      side.style.setProperty(`--fluvy-side-${name}`, px);
  }
}

/** Every root again, under the patch's guard: the window crossed a width, a page's icons landed. */
function again(): void {
  for (const root of [...kept.keys()]) guard(SIDEBAR_PATCH, () => sync(root), root.ownerDocument);
}

/** What ends the listening below. */
let listening: AbortController | undefined;

/**
 * The window crossing a phone's or a tablet's width draws every sidebar again: listened to while a dashboard that
 * asks for one is kept, and no longer once none is.
 */
function listen(): void {
  if (!kept.size) {
    listening?.abort();
    listening = undefined;
  } else if (!listening && typeof matchMedia === 'function') {
    listening = new AbortController();
    for (const from of [TABLET_FROM, DESKTOP_FROM])
      matchMedia(`(min-width: ${from}px)`).addEventListener('change', again, {
        signal: listening.signal,
      });
  }
}

function draw(root: RootElement): void {
  for (const [other, pair] of kept) if (other !== root && !other.isConnected) clear(other, pair);
  const pair = kept.get(root) ?? {};
  const config = root.lovelace?.config;
  read(pair, 'first', config?.fluvy_sidebar);
  read(pair, 'second', config?.fluvy_secondary_sidebar, pair.first?.spec.position ?? 'start');
  if (!pair.first && !pair.second) return clear(root, pair);
  kept.set(root, pair);
  const view = root.shadowRoot?.querySelector('#view') ?? undefined;
  const visible: { state: Kept; shown: Presentation }[] = [];
  for (const state of [pair.first, pair.second]) {
    if (!state) continue;
    const shown = view && presentation(root, state.spec);
    if (!shown) leave(state);
    else visible.push({ state, shown });
  }
  if (!view || !visible.length) return mark(root, null);
  wear(root);
  const marks = visible.map(({ state, shown }, index) => {
    // Two explicit phone columns, or one beside a top menu, leave no room for the dashboard.
    if (
      shown === 'beside' &&
      (visible.some((item) => item.shown === 'top') ||
        (index === 1 && deviceOf(window.innerWidth) === 'phone'))
    )
      shown = 'drawer';
    // Even an explicit pair of drawers on the same side needs two reachable openers.
    state.side.toggleAttribute(
      'data-stacked',
      index === 1 && state.spec.position === visible[0]?.state.spec.position,
    );
    return place(root, view, state, shown, index);
  });
  if (visible.length === 2 && visible.every((item) => item.shown === 'beside')) marks.push('pair');
  mark(root, marks.join(' '));
}

function place(
  root: RootElement,
  view: Element,
  state: Kept,
  shown: Presentation,
  index: number,
): string {
  const { spec, side } = state;
  side.spec = spec;
  side.device = deviceOf(window.innerWidth);
  side.presentation = shown;
  side.side = spec.position;
  const panel = root.hass?.panelUrl ?? '';
  const secondary = state.opposite !== undefined;
  side.toggleAttribute('data-secondary', secondary);
  side.memory = secondary ? `${panel}/secondary` : panel;
  side.hass = root.hass as unknown as HomeAssistant | undefined;
  const entries = entriesOf(root, spec);
  if (JSON.stringify(entries) !== JSON.stringify(side.entries)) side.entries = entries;
  // Keep the sidebars first without disconnecting either as the house updates.
  const before = view.children.item(index);
  if (before !== side) view.insertBefore(side, before);
  if (state.view !== view) {
    for (const watch of state.watch) watch.disconnect();
    state.view = view;
    // a padding that changes (a wall's header gone, a kiosk's) moves the row's content box while the row is held at
    // the window's height, and its border box once its view is taller: each box is watched
    state.watch =
      typeof ResizeObserver === 'function'
        ? (['content-box', 'border-box'] as const).map((box) => {
            const watch = new ResizeObserver(() => measure(state));
            watch.observe(view, { box });
            return watch;
          })
        : [];
    measure(state);
  }
  // the row's paddings move with the view shown (a wall's subview takes a header): read again before the next frame
  const laid = `${root._curView}|${shown}`;
  if (state.laid !== laid) {
    if (state.laid) {
      side.close();
      requestAnimationFrame(() => measure(state));
    }
    state.laid = laid;
  }
  const tabs =
    spec.hideTabs && spec.menu?.items === 'views' && shown !== 'drawer' && shown !== 'overlay';
  return `${spec.position} ${shown}${tabs ? ' no-tabs' : ''}`;
}

/**
 * Draws, moves or takes away a root's sidebar, as its dashboard and its view stand now. What throws takes every
 * sidebar off the page before it goes on to the wrap's guard, which steps the patch aside.
 */
let dashboard: Promise<typeof import('./dashboard.js')> | undefined;
let ready: typeof import('./dashboard.js') | undefined;

function extras(root: RootElement): void {
  const config = root.lovelace?.config;
  if (config?.fluvy_header || config?.fluvy_popups) {
    wear(root);
    if (!ready) {
      dashboard ??= import('./dashboard.js');
      void dashboard
        .then((module) => {
          ready = module;
          if (root.isConnected)
            guard(SIDEBAR_PATCH, () => module.syncDashboard(root), root.ownerDocument);
        })
        .catch(() => {
          dashboard = undefined;
        });
      return;
    }
  }
  ready?.syncDashboard(root);
}

export function sync(root: RootElement): void {
  try {
    draw(root);
    extras(root);
  } catch (error) {
    for (const [other, pair] of kept) clear(other, pair);
    throw error;
  } finally {
    listen();
  }
}
