// @vitest-environment happy-dom
import {
  writeDevice,
  type HomeAssistant,
  type LovelaceCardConfig,
  type RootElement,
} from '@fluvy/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sync } from './index.js';
import { headerOf, popupsOf, syncDashboard } from './dashboard.js';
import type { FluvySidebar } from './sidebar.js';
import { SIDE_ATTRIBUTE, sidebarStyles } from './styles.js';

/** Home Assistant's card wrapper, as the sidebar's holder speaks to it: what it was handed. */
class Wrapper extends HTMLElement {
  static built: Wrapper[] = [];
  config: LovelaceCardConfig | undefined;
  hass: HomeAssistant | undefined;
  preview = false;

  load(): void {
    Wrapper.built.push(this);
  }

  /** The wrapper hides or shows itself, as Home Assistant's does for a card's conditions, and says so. */
  show(visible: boolean): void {
    this.hidden = !visible;
    this.dispatchEvent(
      new CustomEvent('card-visibility-changed', { bubbles: true, composed: true }),
    );
  }
}
customElements.define('hui-card', Wrapper);

const CLOCK = { type: 'custom:fluvy-clock-card' };
const ALERTS = { type: 'custom:fluvy-alerts-card' };
const TILE = { type: 'tile', entity: 'light.ceiling' };

const VIEWS = [
  { title: 'Home', path: 'home', icon: 'fluvy:home' },
  { title: 'Lights', path: 'lights', icon: 'mdi:lightbulb' },
  { title: 'Guests', path: 'guests', visible: [{ user: 'someone-else' }] },
  { title: 'Kitchen', path: 'kitchen', subview: true, back_path: '/tablet/lights' },
  { title: 'Staff', path: 'staff', visible: false },
  { title: 'Energy' },
];

const house = (user = 'marta'): HomeAssistant =>
  ({
    language: 'en',
    locale: { language: 'en' },
    themes: { darkMode: false },
    states: {},
    entities: {},
    devices: {},
    areas: {},
    user: { id: user, name: 'Marta', is_admin: true },
    panelUrl: 'tablet',
    panels: {},
    localize: (key: string) => key,
  }) as unknown as HomeAssistant;

/** A dashboard's root as Home Assistant draws it, as far as the sidebar reads it: its view row, its config, its view. */
function mount(sidebar: unknown, extra: Record<string, unknown> = {}) {
  const root = document.createElement('div') as RootElement & { _curView?: number };
  const shadow = root.attachShadow({ mode: 'open' });
  const view = document.createElement('div');
  view.id = 'view';
  const background = document.createElement('span');
  const shown = document.createElement('section');
  view.append(background, shown);
  shadow.append(view);
  Object.assign(root, {
    hass: house(),
    lovelace: {
      editMode: false,
      config: { views: VIEWS, ...(sidebar === undefined ? {} : { fluvy_sidebar: sidebar }) },
    },
    _curView: 0,
    ...extra,
  });
  document.body.append(root);
  const side = (): FluvySidebar | null => view.querySelector('fluvy-sidebar');
  const settle = async (): Promise<void> => {
    await side()?.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 0));
    await side()?.updateComplete;
  };
  const menu = (): { title: string; current: string | null; href: string | null }[] =>
    [...(side()?.shadowRoot?.querySelectorAll('.sb-item') ?? [])].map((item) => ({
      title: item.textContent?.trim() ?? '',
      current: item.getAttribute('aria-current'),
      href: item.getAttribute('href'),
    }));
  return { root, view, shown, side, settle, menu };
}

const width = (px: number): void => {
  Object.defineProperty(window, 'innerWidth', { value: px, configurable: true });
};

/** A ResizeObserver that says what it watches (and by which box), and answers when a test says a size changed. */
class Sizes {
  static made: Sizes[] = [];
  readonly watched = new Map<Element, ResizeObserverBoxOptions | undefined>();
  constructor(readonly told: () => void) {
    Sizes.made.push(this);
  }
  observe(target: Element, options?: ResizeObserverOptions): void {
    this.watched.set(target, options?.box);
  }
  unobserve(target: Element): void {
    this.watched.delete(target);
  }
  disconnect(): void {
    this.watched.clear();
  }
  /** These changed size: every observer watching one of them is told. */
  static change(...targets: Element[]): void {
    for (const one of Sizes.made) if (targets.some((target) => one.watched.has(target))) one.told();
  }
}

/** A box's size as the layout would give it (happy-dom lays nothing out). */
const sized = (element: Element, sizes: Readonly<Record<string, number>>): void => {
  for (const [name, value] of Object.entries(sizes))
    Object.defineProperty(element, name, { value, configurable: true });
};

beforeEach(() => {
  Wrapper.built = [];
  Sizes.made = [];
  localStorage.clear();
  width(1400);
});
afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe('a dashboard’s own sidebar in Home Assistant’s page', () => {
  it('stands first in the view row, marked on the root, and stays there as Home Assistant swaps the view', async () => {
    const { root, view, shown, side, settle } = mount({ menu: 'views' });
    sync(root);
    await settle();
    expect(view.firstElementChild).toBe(side());
    expect(root.getAttribute(SIDE_ATTRIBUTE)).toBe('start beside');
    expect(side()?.style.getPropertyValue('--fluvy-side-width')).toBe('320px');
    // Home Assistant takes the last child of the row and appends the next view's
    shown.remove();
    view.append(document.createElement('section'));
    sync(root);
    expect(view.firstElementChild).toBe(side());
    expect(view.querySelectorAll('fluvy-sidebar')).toHaveLength(1);
    // a row it emptied gets the same element back
    const before = side();
    view.replaceChildren();
    sync(root);
    expect(view.firstElementChild).toBe(before);
  });

  it('keeps the first sidebar still while the second opens, changes page or leaves (#362)', async () => {
    const first = { position: 'end', menu: 'views', header: [CLOCK] };
    const second = { menu: 'views', cards: [TILE], users: ['marta'], views: ['home', 'lights'] };
    const { root, view, side, settle, shown } = mount(first);
    root.lovelace = {
      editMode: false,
      config: { views: VIEWS, fluvy_sidebar: first, fluvy_secondary_sidebar: second },
    };
    sync(root);
    await settle();
    const original = side();
    const next = view.querySelector<FluvySidebar>('fluvy-sidebar[data-secondary]')!;
    expect(next.side).toBe('start');
    expect(next.presentation).toBe('overlay');
    expect(next.style.getPropertyValue('--fluvy-side-width')).toBe('56px');
    expect(next.children).toHaveLength(0);
    expect(Wrapper.built).toHaveLength(1);
    expect(view.lastElementChild).toBe(shown);
    const trigger = next.shadowRoot!.querySelector<HTMLElement>('.is-rail .sb-fold button')!;
    trigger.click();
    await settle();
    expect(next.open_).toBe(true);
    expect(next.children).toHaveLength(1);
    expect(original?.children).toHaveLength(1);
    sync(root);
    await settle();
    expect(next.open_).toBe(true);
    root._curView = 1;
    sync(root);
    await settle();
    expect(next.leaving_ || !next.open_).toBe(true);
    Object.assign(root, { hass: house('guest') });
    sync(root);
    expect(next.isConnected).toBe(false);
    expect(side()).toBe(original);
    expect(root.getAttribute(SIDE_ATTRIBUTE)).toBe('end beside');
    Object.assign(root, { hass: house() });
    root._curView = 5;
    sync(root);
    expect(next.isConnected).toBe(false);
    root._curView = 0;
    sync(root);
    expect(next.isConnected).toBe(true);
    expect(next.open_).toBe(false);
  });

  it('allows the second sidebar on its own and lets a phone show just its header and menu', async () => {
    const { root, side, settle } = mount(undefined);
    const second = {
      menu: 'views',
      hidden_when_folded: true,
      phone: 'top',
      header: [CLOCK],
      cards: [TILE],
    };
    root.lovelace = { editMode: false, config: { views: VIEWS, fluvy_secondary_sidebar: second } };
    sync(root);
    await settle();
    expect(side()?.side).toBe('end');
    expect(side()?.shadowRoot?.querySelector('.sb-open')).not.toBeNull();
    expect(side()?.hasAttribute('data-icons')).toBe(false);
    width(375);
    sync(root);
    await settle();
    expect(side()?.presentation).toBe('top');
    expect(side()?.children).toHaveLength(1);
    expect(side()?.firstElementChild?.slot).toBe('header');
  });

  it('draws nothing for a dashboard without the key, and leaves when the key goes', async () => {
    const { root, view, side } = mount(undefined);
    sync(root);
    expect(side()).toBeNull();
    expect(root.hasAttribute(SIDE_ATTRIBUTE)).toBe(false);
    root.lovelace = { editMode: false, config: { views: VIEWS, fluvy_sidebar: {} } };
    sync(root);
    expect(side()).not.toBeNull();
    // Home Assistant keeps the root for the next dashboard, which asks for none
    root.lovelace = { editMode: false, config: { views: VIEWS } };
    sync(root);
    expect(view.querySelector('fluvy-sidebar')).toBeNull();
    expect(root.hasAttribute(SIDE_ATTRIBUTE)).toBe(false);
  });

  it('lists the views this person may open, the open one marked, and follows the view without building anything again', async () => {
    const { root, side, settle, menu } = mount({ header: { cards: [CLOCK] }, menu: 'views' });
    sync(root);
    await settle();
    // no subview, no view hidden from this person; a view with no path goes by its place
    expect(menu()).toEqual([
      { title: 'Home', current: 'page', href: '/tablet/home' },
      { title: 'Lights', current: null, href: '/tablet/lights' },
      { title: 'Energy', current: null, href: '/tablet/5' },
    ]);
    expect(side()?.shadowRoot?.querySelector('nav')?.getAttribute('aria-label')).toBe('Pages');
    const built = Wrapper.built.length;
    const element = side();
    root._curView = 1;
    sync(root);
    await settle();
    expect(menu().map((item) => item.current)).toEqual([null, 'page', null]);
    // inside a subview, the view it goes back to
    root._curView = 3;
    sync(root);
    await settle();
    expect(menu().map((item) => item.current)).toEqual([null, 'page', null]);
    expect(side()).toBe(element);
    expect(Wrapper.built).toHaveLength(built);
  });

  it('keeps its cards when a strategy hands Home Assistant the same configuration again, and builds a list anew only when it changes', async () => {
    const config = { header: { cards: [CLOCK] }, cards: [TILE], footer: { cards: [ALERTS] } };
    const { root, side, settle } = mount(config);
    sync(root);
    await settle();
    const cards = (): Element[] => [...(side()?.children ?? [])];
    expect(cards().map((card) => [card.localName, card.slot])).toEqual([
      ['hui-card', 'header'],
      ['hui-card', 'cards'],
      ['hui-card', 'footer'],
    ]);
    expect((cards()[0] as Wrapper).config).toEqual(CLOCK);
    const first = cards();
    // another object that reads the same
    root.lovelace = {
      editMode: false,
      config: { views: VIEWS, fluvy_sidebar: JSON.parse(JSON.stringify(config)) as unknown },
    };
    sync(root);
    await settle();
    expect(cards()).toEqual(first);
    // the middle changes: its cards are built, the head's and the foot's stay
    root.lovelace = {
      editMode: false,
      config: { views: VIEWS, fluvy_sidebar: { ...config, cards: [TILE, CLOCK] } },
    };
    sync(root);
    await settle();
    expect(cards()).toHaveLength(4);
    expect(cards()[0]).toBe(first[0]);
    expect(cards()[3]).toBe(first[2]);
    expect(cards()[1]).not.toBe(first[1]);
  });

  it('hands every card the house, each change of it', async () => {
    const { root, side, settle } = mount({ cards: [TILE] });
    sync(root);
    await settle();
    const card = side()?.firstElementChild as Wrapper;
    expect(card.hass).toBe(root.hass);
    const next = house();
    Object.assign(root, { hass: next });
    sync(root);
    expect(card.hass).toBe(next);
  });

  it('is gone in the edit mode, in a subview or on a view it is not for, for a person it is not for and on a device that hides sidebars', async () => {
    const { root, side } = mount({ menu: 'views', subviews: false, views: ['home', 'lights'] });
    const config = root.lovelace?.config ?? {};
    const shows = (): boolean => {
      sync(root);
      return side() !== null && root.hasAttribute(SIDE_ATTRIBUTE);
    };
    expect(shows()).toBe(true);
    root.lovelace = { editMode: true, config };
    expect(shows()).toBe(false);
    root.lovelace = { editMode: false, config };
    expect(shows()).toBe(true);
    // a subview, where the dashboard asks for none there; a view it does not name
    root._curView = 3;
    expect(shows()).toBe(false);
    root._curView = 5;
    expect(shows()).toBe(false);
    root._curView = 1;
    expect(shows()).toBe(true);
    // this device hides every dashboard's sidebar
    writeDevice({ hideSidebars: true });
    expect(shows()).toBe(false);
    writeDevice({ hideSidebars: false });
    expect(shows()).toBe(true);
    // only for the people it names
    root.lovelace = {
      editMode: false,
      config: { views: VIEWS, fluvy_sidebar: { users: ['pau'] } },
    };
    expect(shows()).toBe(false);
    Object.assign(root, { hass: house('pau') });
    expect(shows()).toBe(true);
  });

  it('stands by the device: beside the views on a tablet and a desktop, and on a phone as the dashboard asks', async () => {
    const { root, side, settle } = mount({
      menu: 'views',
      width: { tablet: 260, desktop: '24%' },
      phone: 'top',
      hide_tabs: true,
      position: 'end',
    });
    const marks = (): string | null => {
      sync(root);
      return root.getAttribute(SIDE_ATTRIBUTE);
    };
    expect(marks()).toBe('end beside no-tabs');
    await settle();
    expect(side()?.style.getPropertyValue('--fluvy-side-width')).toBe('clamp(160px, 24%, 560px)');
    width(1024);
    expect(marks()).toBe('end beside no-tabs');
    await settle();
    expect(side()?.style.getPropertyValue('--fluvy-side-width')).toBe('260px');
    width(390);
    expect(marks()).toBe('end top no-tabs');
    await settle();
    expect(side()?.shadowRoot?.querySelector('.sb-menu--row')).not.toBeNull();
    // none on a phone unless asked; in a drawer the header keeps its tabs: the menu is behind a tap
    root.lovelace = { editMode: false, config: { views: VIEWS, fluvy_sidebar: { menu: 'views' } } };
    expect(marks()).toBeNull();
    root.lovelace = {
      editMode: false,
      config: { views: VIEWS, fluvy_sidebar: { menu: 'views', phone: 'drawer', hide_tabs: true } },
    };
    expect(marks()).toBe('start drawer');
  });

  it('folds to its icons where the dashboard lets it, and stands that way the next time on this device', async () => {
    const config = { header: { cards: [CLOCK] }, menu: 'views', collapsible: true };
    const { root, side, settle } = mount(config);
    sync(root);
    await settle();
    const fold = (): HTMLElement =>
      side()!.shadowRoot!.querySelector<HTMLElement>('.sb-fold button')!;
    expect(fold().getAttribute('aria-label')).toBe('Fold the sidebar');
    expect(fold().getAttribute('aria-expanded')).toBe('true');
    expect(side()?.children).toHaveLength(1);
    fold().click();
    await settle();
    // the menu's circles alone, each read out by its page; its cards out of the page
    expect(side()?.shadowRoot?.querySelector('.sb')?.classList.contains('is-rail')).toBe(true);
    expect(side()?.style.getPropertyValue('--fluvy-side-width')).toBe('60px');
    expect(side()?.children).toHaveLength(0);
    expect(
      [...side()!.shadowRoot!.querySelectorAll('.sb-item')].map((item) =>
        item.getAttribute('aria-label'),
      ),
    ).toEqual(['Home', 'Lights', 'Energy']);
    expect(fold().getAttribute('aria-label')).toBe('Unfold the sidebar');
    expect(JSON.parse(localStorage.getItem('fluvy:sidebars') ?? '{}')).toEqual({ tablet: true });
    // another page of the same dashboard, later: folded from its first frame
    document.body.replaceChildren();
    const again = mount(config);
    sync(again.root);
    await again.settle();
    expect(again.side()?.shadowRoot?.querySelector('.is-rail')).not.toBeNull();
    again.side()!.shadowRoot!.querySelector<HTMLElement>('.sb-fold button')!.click();
    await again.settle();
    expect(localStorage.getItem('fluvy:sidebars')).toBeNull();
    expect(again.side()?.children).toHaveLength(1);
  });

  it('rules a card that has something above it in its list, and moves the line when a card hides itself', async () => {
    const { root, side, settle } = mount({
      header: { cards: [CLOCK] },
      menu: 'views',
      cards: [TILE, CLOCK],
    });
    sync(root);
    await settle();
    const ruled = (): boolean[] =>
      [...side()!.children].map((card) => card.hasAttribute('data-ruled'));
    // the head's only card has nothing above it; the middle's first stands under the menu
    expect(ruled()).toEqual([false, true, true]);
    root.lovelace = {
      editMode: false,
      config: { views: VIEWS, fluvy_sidebar: { cards: [TILE, CLOCK, ALERTS] } },
    };
    sync(root);
    await settle();
    expect(ruled()).toEqual([false, true, true]);
    (side()!.children[0] as Wrapper).show(false);
    expect(ruled()).toEqual([false, false, true]);
  });

  it('gives a list’s part of the column up while every card of it is hidden, and has it back with the first that shows', async () => {
    const { root, side, settle } = mount({
      header: { cards: [CLOCK] },
      footer: { cards: [ALERTS] },
    });
    sync(root);
    await settle();
    const foot = (): Element | null => side()!.shadowRoot!.querySelector('.sb-foot');
    const alerts = [...side()!.children].find((card) => card.slot === 'footer') as Wrapper;
    expect(foot()).not.toBeNull();
    // the alerts while all is clear: the foot goes with them, the card still in the page to say when it has something
    alerts.show(false);
    await settle();
    expect(foot()).toBeNull();
    expect(alerts.isConnected).toBe(true);
    alerts.show(true);
    await settle();
    expect(foot()?.querySelector('slot[name="footer"]')).not.toBeNull();
  });

  it('opens its pages by their addresses, marks the one the address names, and runs an action in a page’s place', async () => {
    (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(
      'http://localhost:3000/tablet/lights',
    );
    const calls: unknown[] = [];
    const { root, side, settle, menu } = mount({
      menu: {
        items: [
          { title: 'Home', path: '/tablet/home' },
          { title: 'Lights', path: 'lights' },
          {
            title: 'All off',
            tap_action: { action: 'perform-action', perform_action: 'light.turn_off' },
          },
        ],
      },
    });
    Object.assign(root, {
      hass: {
        ...house(),
        callService: async (...call: unknown[]) => void calls.push(call),
      },
    });
    sync(root);
    await settle();
    expect(menu()).toEqual([
      { title: 'Home', current: null, href: '/tablet/home' },
      // a view by its path alone is this dashboard's
      { title: 'Lights', current: 'page', href: '/tablet/lights' },
      { title: 'All off', current: null, href: null },
    ]);
    const items = [...side()!.shadowRoot!.querySelectorAll<HTMLElement>('.sb-item')];
    let moved = 0;
    window.addEventListener('location-changed', () => (moved += 1));
    items[0]!.click();
    expect(location.pathname).toBe('/tablet/home');
    expect(moved).toBe(1);
    items[2]!.click();
    await settle();
    expect(calls).toEqual([['light', 'turn_off', {}, undefined]]);
  });

  it('keeps its head and its foot while they fit its column, and past that scrolls the whole column inside its surface (#195, #211)', async () => {
    vi.stubGlobal('ResizeObserver', Sizes);
    const { root, side, settle } = mount({
      header: { cards: [CLOCK] },
      menu: 'views',
      cards: [TILE],
      footer: { cards: [ALERTS] },
    });
    sync(root);
    await settle();
    const sr = side()!.shadowRoot!;
    const [column, head, foot] = ['.sb-column', '.sb-head', '.sb-foot'].map((selector) =>
      sr.querySelector<HTMLElement>(selector)!,
    );
    // what it measures: the column, its head, its foot, and every card it holds (an Expander that opens)
    expect(Sizes.made.flatMap((one) => [...one.watched.keys()])).toEqual(
      expect.arrayContaining([column, head, foot, ...side()!.children]),
    );
    const scrolls = (): string[] =>
      [...sr.querySelectorAll('.sb-scroll')].map((one) => one.classList[0]!);
    // 744 tall: a head of 300 and a foot of 100 leave the middle room to scroll in
    sized(column!, { clientHeight: 744 });
    sized(head!, { offsetHeight: 300 });
    sized(foot!, { offsetHeight: 100 });
    Sizes.change(head!);
    await settle();
    expect(scrolls()).toEqual(['sb-body']);
    // a clock and the weather over a menu on a short tablet (#211): 600 and 100 leave the middle 44, less than a row
    // and its padding, and still the head and the foot stay, the middle scrolling between them
    sized(head!, { offsetHeight: 600 });
    Sizes.change(head!);
    await settle();
    expect(column!.classList.contains('is-whole')).toBe(false);
    expect(scrolls()).toEqual(['sb-body']);
    // an Expander opened in the head: 640 and 100 leave the middle 4, less than its own padding (20 above and below),
    // so the head and the foot would spill past the surface: all of it scrolls and the middle no longer does
    sized(head!, { offsetHeight: 640 });
    Sizes.change(head!);
    await settle();
    expect(column!.classList.contains('is-whole')).toBe(true);
    expect(scrolls()).toEqual(['sb-column']);
    // folded again to exactly the middle's padding: the head and the foot stay
    sized(head!, { offsetHeight: 604 });
    Sizes.change(head!);
    await settle();
    expect(column!.classList.contains('is-whole')).toBe(false);
    expect(scrolls()).toEqual(['sb-body']);
  });

  it('lets a head and a foot with nothing between them stay while they fit, and scroll as one once they do not', async () => {
    vi.stubGlobal('ResizeObserver', Sizes);
    const { root, side, settle } = mount({
      header: { cards: [CLOCK] },
      footer: { cards: [ALERTS] },
    });
    sync(root);
    await settle();
    const sr = side()!.shadowRoot!;
    const column = sr.querySelector<HTMLElement>('.sb-column')!;
    sized(column, { clientHeight: 744 });
    sized(sr.querySelector('.sb-foot')!, { offsetHeight: 140 });
    const head = sr.querySelector<HTMLElement>('.sb-head')!;
    sized(head, { offsetHeight: 600 });
    Sizes.change(head);
    await settle();
    expect(column.classList.contains('is-whole')).toBe(false);
    sized(head, { offsetHeight: 620 });
    Sizes.change(head);
    await settle();
    expect(column.classList.contains('is-whole')).toBe(true);
  });

  it('fades the middle once a card it holds grows past it, and the column’s ends once the column scrolls whole', async () => {
    vi.stubGlobal('ResizeObserver', Sizes);
    const { root, side, settle } = mount({
      header: { cards: [CLOCK] },
      cards: [TILE],
      footer: { cards: [ALERTS] },
    });
    sync(root);
    await settle();
    const sr = side()!.shadowRoot!;
    const [column, head, body, foot] = ['.sb-column', '.sb-head', '.sb-body', '.sb-foot'].map(
      (selector) => sr.querySelector<HTMLElement>(selector)!,
    );
    const card = [...side()!.children].find((one) => one.slot === 'cards')!;
    sized(column!, { clientHeight: 744, scrollTop: 0, scrollHeight: 744 });
    sized(head!, { offsetHeight: 300 });
    sized(foot!, { offsetHeight: 100 });
    sized(body!, { scrollTop: 0, clientHeight: 344, scrollHeight: 344 });
    Sizes.change(card);
    await settle();
    expect(body!.classList.contains('is-over')).toBe(false);
    // the card opens (an Expander, a tap): the middle holds more than it shows, and says so at its foot
    sized(body!, { scrollHeight: 900 });
    Sizes.change(card);
    await settle();
    expect([body!.classList.contains('is-under'), body!.classList.contains('is-over')]).toEqual([
      false,
      true,
    ]);
    // the head grows past the middle's row: the column fades where it goes on, the middle not at all
    sized(head!, { offsetHeight: 700 });
    sized(column!, { scrollHeight: 1400 });
    Sizes.change(head!);
    await settle();
    expect(column!.classList.contains('is-over')).toBe(true);
    expect(body!.classList.contains('is-over')).toBe(false);
  });

  it('reads the view row’s top again as either of its boxes changes: a wall’s header gone over a view taller than the window', () => {
    vi.stubGlobal('ResizeObserver', Sizes);
    const { root, view, side } = mount({ menu: 'views' });
    view.style.paddingTop = '56px';
    sync(root);
    expect(side()?.style.getPropertyValue('--fluvy-side-top')).toBe('56px');
    const boxes = Sizes.made.filter((one) => one.watched.has(view));
    expect(boxes.map((one) => one.watched.get(view))).toEqual(['content-box', 'border-box']);
    // the wall's sheet takes the header's room: the row's content box keeps its height, its border box does not
    view.style.paddingTop = '0px';
    boxes.find((one) => one.watched.get(view) === 'border-box')!.told();
    expect(side()?.style.getPropertyValue('--fluvy-side-top')).toBe('0px');
    // gone from the page: nothing watches the row any more
    root.lovelace = { editMode: true, config: root.lovelace?.config ?? {} };
    sync(root);
    expect(boxes.every((one) => one.watched.size === 0)).toBe(true);
  });

  it('listens for the window crossing a device’s width while a dashboard asks for a sidebar, and no longer once none does', () => {
    // a page that keeps none: whatever an earlier dashboard listened for is let go
    sync(mount(undefined).root);
    const heard: (AbortSignal | undefined)[] = [];
    vi.stubGlobal('matchMedia', () => ({
      addEventListener: (_: string, __: unknown, options?: AddEventListenerOptions) =>
        heard.push(options?.signal),
    }));
    const live = (): number => heard.filter((signal) => !signal?.aborted).length;
    const { root } = mount({ menu: 'views' });
    sync(root);
    sync(root);
    // a phone's width and a desktop's, once
    expect(live()).toBe(2);
    root.lovelace = { editMode: false, config: { views: VIEWS } };
    sync(root);
    expect([heard.length, live()]).toEqual([2, 0]);
  });

  it('takes the screen’s insets as Home Assistant hands them on (the Companion app’s), in its own pixels, for its drawer and the round that opens it', () => {
    const text = sidebarStyles.cssText.replace(/\s+/g, ' ');
    // the browser's inset alone misses the Companion app's
    expect(text).not.toMatch(
      /(?<!var\(--safe-area-inset-(top|right|bottom|left), )env\(safe-area-inset/,
    );
    expect(text).toContain(
      'inset-block-end: calc(16px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)) / var(--fluvy-zoom, 1))',
    );
    // the drawer, as tall as the window, clears the status bar as well as the system's bar
    expect(text).toContain(
      'padding-block: calc(var(--safe-area-inset-top, env(safe-area-inset-top, 0px)) / var(--fluvy-zoom, 1)) calc(var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)) / var(--fluvy-zoom, 1))',
    );
  });

  it('takes every sidebar off the page when it throws, and hands the throw on', async () => {
    const { root, view } = mount({ menu: 'views' });
    sync(root);
    expect(view.querySelector('fluvy-sidebar')).not.toBeNull();
    // a root Home Assistant reshaped: its view cannot be read
    Object.defineProperty(root, '_curView', {
      get: () => {
        throw new TypeError('reshaped');
      },
    });
    expect(() => sync(root)).toThrow('reshaped');
    expect(view.querySelector('fluvy-sidebar')).toBeNull();
    expect(root.hasAttribute(SIDE_ATTRIBUTE)).toBe(false);
  });
});

describe('opt-in dashboard controls', () => {
  it('keeps an existing dashboard free of extra elements and styles', () => {
    const { root, view, shown } = mount({ position: 'start' });
    syncDashboard(root);
    expect(view.querySelector('fluvy-dashboard-tools')).toBeNull();
    expect(view.lastElementChild).toBe(shown);
    expect(view.style.getPropertyValue('--fluvy-bar-height')).toBe('');
    expect(headerOf({}, root)).toBeUndefined();
    expect(
      popupsOf([null, {}, { id: 'empty', cards: [] }, { id: 'invalid/id', cards: [TILE] }], root),
    ).toEqual([]);
  });
  it('filters before creating badges or cards and ignores unsafe colour syntax', () => {
    const { root } = mount(undefined);
    expect(headerOf({ title: 'Away', views: ['lights'] }, root)).toBeUndefined();
    expect(headerOf({ title: 'Home', users: ['other'] }, root)).toBeUndefined();
    const h = headerOf(
      {
        title: 'Home',
        views: ['home'],
        background: 'url(https://example.invalid)',
        title_color: '#123456',
        badges: [
          null,
          {},
          'sensor.battery',
          { name: 'Rooms', align: 'left' },
          { name: 'Private', users: ['other'] },
        ],
      },
      root,
    );
    expect(h?.start.map((b) => b.name)).toEqual(['Rooms']);
    expect(h?.end.map((b) => b.entity)).toEqual(['sensor.battery']);
    expect(h?.background).toBe('var(--fluvy-card)');
    expect(h?.titleColor).toBe('#123456');
    const config = { id: 'lights', width: 2000, close_after: -3, cards: [TILE] };
    expect(
      popupsOf([config, config, { ...config, id: 'other', views: ['guests'] }], root),
    ).toMatchObject([{ id: 'lights', cards: [TILE], width: 1120, seconds: 0 }]);
    root._curView = 3;
    expect(headerOf({ title: 'Home', subviews: false }, root)).toBeUndefined();
  });
  it('mounts before the view without building dormant cards, then cleans up in edit mode', async () => {
    const { root, view, shown, settle } = mount(undefined);
    Object.assign(root.lovelace!.config!, {
      fluvy_header: { title: 'Rooms' },
      fluvy_popups: [{ id: 'lamp', cards: [TILE] }],
    });
    syncDashboard(root);
    await settle();
    const tools = shown.previousElementSibling;
    expect(tools?.shadowRoot?.querySelector('h2')?.textContent).toBe('Rooms');
    expect(Wrapper.built).toHaveLength(0);
    expect(view.lastElementChild).toBe(shown);
    Object.assign(root.lovelace!, { editMode: true });
    syncDashboard(root);
    expect(tools?.isConnected).toBe(false);
    expect(view.style.getPropertyValue('--fluvy-bar-height')).toBe('');
  });
});
