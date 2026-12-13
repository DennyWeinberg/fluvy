// @vitest-environment happy-dom
import type { HassEntity, HomeAssistant, LovelaceCardConfig } from '@fluvy/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { houseHeightOf } from '../house-heights.js';
import { cardsDefined } from '../index.js';
import { stylesOf } from '../shared/fixtures/styles.js';
import { swipeColumns, swipeGap, swipeHeight, swipeStops } from '../swipe-family.js';
import { keep, recall, swipeKey } from './memory.js';
import type { FluvySwipeCard } from './swipe-card.js';
import { theirs } from './theirs.js';

// the Swipe card's chunk lands before a card is drawn
await cardsDefined();

const TYPE = 'custom:fluvy-swipe-card';

/** Home Assistant's card wrapper, as the swipe card speaks to it: what it was handed, and its conditions. */
class Wrapper extends HTMLElement {
  config: LovelaceCardConfig | undefined;
  hass: HomeAssistant | undefined;
  preview = false;

  /** Built with its config and the house: hidden where its conditions say so, as Home Assistant's is, unsaid. */
  load(): void {
    this.hidden = this.config?.['shown'] === false;
  }

  /** The wrapper hides or shows itself later, and says so. */
  show(visible: boolean): void {
    this.hidden = !visible;
    this.dispatchEvent(
      new CustomEvent('card-visibility-changed', {
        detail: { value: visible },
        bubbles: true,
        composed: true,
      }),
    );
  }
}
if (!customElements.get('hui-card')) customElements.define('hui-card', Wrapper);

const state = (id: string, value: string, attributes: Record<string, unknown> = {}): HassEntity =>
  ({ entity_id: id, state: value, attributes, last_changed: '', last_updated: '' }) as HassEntity;

const house = (states: readonly HassEntity[] = []): HomeAssistant =>
  ({
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24' },
    states: Object.fromEntries(states.map((entity) => [entity.entity_id, entity])),
    entities: {},
    devices: {},
    areas: {},
    themes: {},
    config: { unit_system: {} },
    user: { id: 'u', name: 'Marta', is_admin: true },
    connection: {},
    localize: (key: string) => key,
    formatEntityState: (entity: { state: string }) => entity.state,
    callService: () => Promise.resolve(),
    callWS: () => Promise.resolve({}),
  }) as unknown as HomeAssistant;

/** Four pages: a lamp's tile each. */
const PAGES: LovelaceCardConfig[] = ['sofa', 'desk', 'hall', 'porch'].map((name) => ({
  type: 'custom:fluvy-tile-card',
  entity: `light.${name}`,
}));

type Card = FluvySwipeCard & {
  setConfig(config: LovelaceCardConfig): void;
  hass: HomeAssistant | undefined;
  width: number;
  preview: boolean;
  at_: number;
};

async function drawn(
  config: Record<string, unknown> = { cards: PAGES },
  width = 360,
  states: readonly HassEntity[] = [],
): Promise<{ card: Card; root: ShadowRoot }> {
  const card = document.createElement('fluvy-swipe-card') as Card;
  card.setConfig({ type: TYPE, remember: 'off', ...config });
  card.hass = house(states);
  card.width = width;
  document.body.append(card);
  await card.updateComplete;
  return { card, root: card.shadowRoot! };
}

/** The pages whose cards are in the page, by their place in `cards`. */
const held = (card: Card): number[] =>
  [...card.children].map((child) => Number(child.slot.slice(1))).sort((a, b) => a - b);
const marks = (root: ShadowRoot): HTMLButtonElement[] => [
  ...root.querySelectorAll<HTMLButtonElement>('.sw-mark'),
];
const lit = (root: ShadowRoot): number =>
  marks(root).findIndex((m) => m.classList.contains('is-on'));

beforeEach(() => {
  sessionStorage.clear();
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('its height (config only)', () => {
  const tile = (size: string): LovelaceCardConfig => ({
    type: 'custom:fluvy-tile-card',
    entity: 'light.sofa',
    size,
  });

  it('is its tallest card as each declares itself, and its marks: 24 on the surface, 44 on the page', () => {
    const cards = [tile('compact'), tile('mini')];
    // a tile stands on the page by itself: on the surface, the surface's 20 above and below it
    expect(swipeHeight({ type: TYPE, cards })).toBe(20 + 108 + 20 + 24);
    expect(swipeHeight({ type: TYPE, cards, style: 'plain' })).toBe(108 + 44);
    expect(swipeHeight({ type: TYPE, cards, show_indicators: false })).toBe(20 + 108 + 20);
    // a card turns its padding out into the surface's; a row its 16, the surface's 4 past it above and below
    const lamp = { type: 'custom:fluvy-light-card', entity: 'light.sofa', variant: 'compact' };
    const player = { type: 'custom:fluvy-media-card', entity: 'media_player.den', variant: 'mini' };
    expect(swipeHeight({ type: TYPE, cards: [lamp], show_indicators: false })).toBe(164);
    expect(swipeHeight({ type: TYPE, cards: [player] })).toBe(4 + 76 + 4);
    expect(swipeHeight({ type: TYPE, cards: [player], style: 'plain' })).toBe(76);
  });

  it('draws no marks for one stop: one card, or as many as it shows at once', () => {
    expect(swipeHeight({ type: TYPE, cards: [tile('compact')], style: 'plain' })).toBe(76);
    // two side by side at 360, two cards: the row has one stop
    expect(swipeHeight({ type: TYPE, cards: PAGES.slice(0, 2), columns: 2 })).toBe(
      swipeHeight({ type: TYPE, cards: PAGES.slice(0, 1) }),
    );
  });

  it('counts a card of another maker as a head, and one with no type not at all; no card is its quiet line', () => {
    expect(swipeHeight({ type: TYPE, cards: [{ type: 'entities' }, null, { title: 'x' }] })).toBe(
      84,
    );
    expect(swipeHeight({ type: TYPE })).toBe(60);
    expect(swipeHeight({ type: TYPE, cards: [], style: 'plain' })).toBe(20);
  });

  it('is counted with the house where the automatic dashboard reads its cards so', () => {
    const lamp = { type: 'custom:fluvy-light-card', entity: 'light.sofa' };
    const dims = house([
      state('light.sofa', 'on', { supported_color_modes: ['brightness'], brightness: 128 }),
    ]);
    const config = { type: TYPE, cards: [lamp, lamp] };
    expect(houseHeightOf(config, 0, dims)).toBe(houseHeightOf(lamp, 0, dims) + 24);
    expect(houseHeightOf(config, 0, dims)).toBeLessThan(swipeHeight(config));
  });
});

describe('its layout', () => {
  it('stands its cards a gap apart: 40 on the surface, 16 on the page, the config’s on the 4 grid up to 40', () => {
    expect(swipeGap({ type: TYPE })).toBe(40);
    expect(swipeGap({ type: TYPE, style: 'plain' })).toBe(16);
    expect(swipeGap({ type: TYPE, gap: 10 })).toBe(12);
    expect(swipeGap({ type: TYPE, gap: 99 })).toBe(40);
    expect(swipeGap({ type: TYPE, gap: -4 })).toBe(0);
  });

  it('shows as many side by side as asked while each keeps its width, `slides_per_view` read as `columns`', () => {
    expect(swipeColumns({ type: TYPE }, 360)).toBe(1);
    expect(swipeColumns({ type: TYPE, columns: 2 }, 360)).toBe(2);
    expect(swipeColumns({ type: TYPE, columns: 4 }, 360)).toBe(2);
    expect(swipeColumns({ type: TYPE, columns: 4 }, 1400)).toBe(4);
    expect(swipeColumns({ type: TYPE, slides_per_view: 3 }, 1400)).toBe(3);
  });

  it('stops at every card going round, else from the first to the one that shows the last', () => {
    expect(swipeStops({ type: TYPE }, 4, 1)).toBe(4);
    expect(swipeStops({ type: TYPE }, 4, 2)).toBe(3);
    expect(swipeStops({ type: TYPE, loop: true }, 4, 2)).toBe(4);
    expect(swipeStops({ type: TYPE, loop: true }, 2, 2)).toBe(1);
  });
});

describe('the card', () => {
  it('refuses cards that are no list, in words', () => {
    const card = document.createElement('fluvy-swipe-card') as Card;
    expect(() => card.setConfig({ type: TYPE, cards: { type: 'entities' } })).toThrow(
      'fluvy-swipe-card: "cards" must be a list of cards',
    );
  });

  it('says so with no cards yet, on its surface or on the page', async () => {
    const { root } = await drawn({});
    expect(root.querySelector('article.sw-card .fv-empty')?.textContent).toBe('No cards yet');
    const bare = await drawn({ style: 'plain' });
    expect(bare.root.querySelector('.sw-plain .fv-empty')).not.toBeNull();
  });

  it('holds the cards in view and the next one only, each a group a reader hears by its place', async () => {
    const { card, root } = await drawn();
    expect(held(card)).toEqual([0, 1]);
    const pages = [...root.querySelectorAll('.sw-page')];
    expect(pages.map((page) => page.getAttribute('aria-label'))).toEqual([
      'Page 1 of 4',
      'Page 2 of 4',
      'Page 3 of 4',
      'Page 4 of 4',
    ]);
    expect(pages.map((page) => (page as HTMLElement).inert)).toEqual([false, true, true, true]);
    expect(pages.map((page) => page.getAttribute('role'))).toEqual(Array(4).fill('group'));
  });

  it('stands every page in the row as it first has a width, its height read with each of them, then those far off leave', async () => {
    /** The card given a width to stand at (happy-dom lays nothing out: none until then). */
    const laid = async ({ card, root }: { card: Card; root: ShadowRoot }) => {
      Object.defineProperty(root.querySelector('.sw-track'), 'clientWidth', { value: 320 });
      card.requestUpdate();
      await card.updateComplete;
      return card;
    };
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    const { card, root } = await drawn();
    expect(held(card)).toEqual([0, 1]);
    await laid({ card, root });
    expect(held(card)).toEqual([0, 1, 2, 3]);
    // its cards draw what they measure a frame after the faces are ready: the pages far off still in the row, then gone
    await frame();
    expect(held(card)).toEqual([0, 1, 2, 3]);
    await frame();
    await frame();
    expect(held(card)).toEqual([0, 1]);
    // as tall as the page in view, it reads no height: the page in view and the next alone
    const auto = await laid(await drawn({ cards: PAGES, auto_height: true }));
    expect(held(auto)).toEqual([0, 1]);
  });

  it('hands the house to the cards in the page alone', async () => {
    const { card } = await drawn();
    const next = house([state('light.sofa', 'on')]);
    card.hass = next;
    for (const child of card.children) expect((child as Wrapper).hass).toBe(next);
    expect(card.children).toHaveLength(2);
  });

  it('draws a mark a page, the one it is on lit and current, the only stop of the Tab key', async () => {
    const { root } = await drawn();
    expect(marks(root)).toHaveLength(4);
    expect(lit(root)).toBe(0);
    expect(marks(root).map((mark) => mark.tabIndex)).toEqual([0, -1, -1, -1]);
    expect(marks(root)[0]?.getAttribute('aria-current')).toBe('true');
    expect(marks(root).map((mark) => mark.getAttribute('aria-label'))).toEqual([
      'Page 1 of 4',
      'Page 2 of 4',
      'Page 3 of 4',
      'Page 4 of 4',
    ]);
    expect(root.querySelector('.sw-marks')?.getAttribute('aria-label')).toBe('Pages');
  });

  it('turns to the next page from its mark: lit at once, the page after it built, the one two back gone', async () => {
    const { card, root } = await drawn();
    marks(root)[1]?.click();
    await card.updateComplete;
    expect(card.at_).toBe(1);
    expect(lit(root)).toBe(1);
    expect(held(card)).toEqual([0, 1, 2]);
    marks(root)[2]?.click();
    await card.updateComplete;
    expect(held(card)).toEqual([1, 2, 3]);
  });

  it('glides to the next page once the cards round it stand in the row, never in the frame they change (#235)', async () => {
    const { card, root } = await drawn();
    const track = root.querySelector<HTMLElement>('.sw-track') as HTMLElement;
    // what was in the row as each glide began
    const glides: number[][] = [];
    track.scrollTo = (() => glides.push(held(card))) as typeof track.scrollTo;
    marks(root)[1]?.click();
    expect(glides).toEqual([]);
    await card.updateComplete;
    expect(glides).toEqual([[0, 1, 2]]);
    marks(root)[2]?.click();
    await card.updateComplete;
    expect(glides).toEqual([
      [0, 1, 2],
      [1, 2, 3],
    ]);
  });

  it('draws no marks where asked, nor for one stop', async () => {
    expect(marks((await drawn({ cards: PAGES, show_indicators: false })).root)).toHaveLength(0);
    expect(marks((await drawn({ cards: PAGES.slice(0, 1) })).root)).toHaveLength(0);
  });

  it('draws the counter between its turns where the width holds fewer marks than it has pages', async () => {
    const { card, root } = await drawn({ cards: [...PAGES, ...PAGES] }, 172);
    expect(marks(root)).toHaveLength(0);
    expect(root.querySelector('.sw-count')?.textContent?.trim()).toBe('1 / 8');
    const [back, on] = root.querySelectorAll<HTMLButtonElement>('.sw-turn');
    expect(back?.disabled).toBe(true);
    expect(back?.getAttribute('aria-label')).toBe('Previous page');
    on?.click();
    await card.updateComplete;
    expect(root.querySelector('.sw-count')?.textContent?.trim()).toBe('2 / 8');
    // round, it turns back from the first
    const round = await drawn({ cards: [...PAGES, ...PAGES], loop: true }, 172);
    expect(round.root.querySelector<HTMLButtonElement>('.sw-turn')?.disabled).toBe(false);
  });

  it('opens on its start, counted from 1 and held to its pages', async () => {
    expect((await drawn({ cards: PAGES, start: 3 })).card.at_).toBe(2);
    expect((await drawn({ cards: PAGES, start: 9 })).card.at_).toBe(3);
    expect((await drawn({ cards: PAGES, start: 0 })).card.at_).toBe(0);
    const { card } = await drawn({ cards: PAGES, start: 3 });
    expect(held(card)).toEqual([1, 2, 3]);
  });

  it('opens where a person left it in this tab, and not where it is asked to forget', async () => {
    keep(swipeKey(PAGES, location.pathname), 2);
    expect((await drawn({ cards: PAGES, remember: 'session' })).card.at_).toBe(2);
    expect((await drawn({ cards: PAGES })).card.at_).toBe(0);
    // an unquoted `remember: off` in a YAML dashboard is false: off too
    expect((await drawn({ cards: PAGES, remember: false })).card.at_).toBe(0);
  });

  it('goes round with `loop`: the page before the first is the last, built beside it', async () => {
    const { card, root } = await drawn({ cards: PAGES, loop: true });
    expect(held(card)).toEqual([0, 1, 3]);
    const order = [...root.querySelectorAll<HTMLElement>('.sw-page')].map((page) =>
      Number(page.style.order),
    );
    // the page it is on in the row's middle, the last before it
    expect(order).toEqual([1, 2, 3, 0]);
  });

  it('leaves a card that hides itself out of its row and its marks, and hides itself when all of them do', async () => {
    const hiding = PAGES.map((page, n) => (n === 1 ? { ...page, shown: false } : page));
    const { card, root } = await drawn({ cards: hiding });
    expect(marks(root)).toHaveLength(3);
    expect([...root.querySelectorAll<HTMLElement>('.sw-page')].map((page) => page.hidden)).toEqual([
      false,
      true,
      false,
      false,
    ]);
    // its neighbour is the next page that shows
    expect(held(card)).toEqual([0, 1, 2]);
    // shown again, it is a page again
    (card.querySelector('[slot="p1"]') as Wrapper).show(true);
    await card.updateComplete;
    expect(marks(root)).toHaveLength(4);

    const all = await drawn({
      cards: PAGES.slice(0, 2).map((page) => ({ ...page, shown: false })),
    });
    expect(all.card.hidden).toBe(true);
  });

  it('builds a card with conditions of its own from the first frame, to know whether it is a page', async () => {
    const { card } = await drawn({
      cards: [...PAGES, { ...PAGES[0], visibility: [{ condition: 'state' }] }],
    });
    expect(held(card)).toEqual([0, 1, 4]);
  });

  it('leaves a wash out with no surface to wear it', async () => {
    expect((await drawn({ cards: PAGES, card_color: 'teal' })).card.config?.card_color).toBe(
      'teal',
    );
    const bare = await drawn({ cards: PAGES, card_color: 'teal', style: 'plain' });
    expect(bare.card.config?.card_color).toBeUndefined();
    expect(bare.root.querySelector('.fv-card')).toBeNull();
  });

  it('starts from the picker with the house’s first lights and switches, a tile each', () => {
    const element = customElements.get('fluvy-swipe-card') as unknown as {
      getStubConfig(hass: unknown, entities: readonly string[]): LovelaceCardConfig;
    };
    expect(
      element.getStubConfig(undefined, ['sensor.a', 'light.a', 'switch.b', 'fan.c', 'light.d']),
    ).toEqual({
      type: TYPE,
      cards: ['light.a', 'switch.b', 'fan.c'].map((entity) => ({
        type: 'custom:fluvy-tile-card',
        entity,
      })),
    });
  });

  it('holds the cards on its surface, its pages and its own header, as the Expander does', () => {
    const text = stylesOf('fluvy-swipe-card');
    // a selector a formatter read as a declaration (`.sw-card: is(…);`) holds nothing: every card drew its own surface
    expect(text).toContain('.sw-card :is(.sw-page, .sw-head--card) { --fv-held: none;');
    expect(text).toContain('.sw-card :is(.sw-page, .sw-head--card) ::slotted(.ex-other)');
    expect(text).not.toMatch(/\.sw-card:\s*is\(/);
  });
});

describe('its pages’ own words (#286)', () => {
  const LAMPS = ['sofa', 'desk', 'hall', 'porch'].map((name) =>
    state(`light.${name}`, 'on', {
      friendly_name: `${name[0]?.toUpperCase()}${name.slice(1)} lamp`,
    }),
  );
  /** Each mark's icon, as its glyph's name says it (none: the bar), and its name. */
  const said = (root: ShadowRoot) =>
    marks(root).map((mark) => ({
      icon: mark.classList.contains('sw-mark--icon'),
      label: mark.getAttribute('aria-label'),
      name: mark.querySelector('.sw-mark__name')?.textContent ?? null,
    }));

  it('adds a line of names to the marks’ height where each says its page’s, the icons alone none', () => {
    const cards = PAGES.slice(0, 2);
    const bars = swipeHeight({ type: TYPE, cards });
    expect(swipeHeight({ type: TYPE, cards, indicators: 'icons' })).toBe(bars);
    expect(swipeHeight({ type: TYPE, cards, indicators: 'labels' })).toBe(bars + 20);
    expect(swipeHeight({ type: TYPE, cards, indicators: 'labels', style: 'plain' })).toBe(
      swipeHeight({ type: TYPE, cards, style: 'plain' }) + 20,
    );
    expect(swipeHeight({ type: TYPE, cards, indicators: 'labels', show_indicators: false })).toBe(
      swipeHeight({ type: TYPE, cards, show_indicators: false }),
    );
  });

  it('draws a page’s icon as its mark: its own, else its card’s, else its entity’s; the bar where none is read', async () => {
    const cards = [
      { ...PAGES[0], page: { icon: 'mdi:sofa', name: 'Lounge' } },
      { ...PAGES[1], icon: 'mdi:desk-lamp' },
      PAGES[2],
      { type: 'custom:fluvy-clock-card' },
    ];
    const { root } = await drawn({ cards, indicators: 'icons' }, 360, LAMPS);
    expect(said(root)).toEqual([
      { icon: true, label: 'Lounge', name: null },
      { icon: true, label: 'Desk lamp', name: null },
      { icon: true, label: 'Hall lamp', name: null },
      { icon: false, label: 'Page 4 of 4', name: null },
    ]);
    expect(marks(root)[0]?.title).toBe('Lounge');
  });

  it('names a page under its icon: its own words, its card’s title or name, its entity’s, else its place', async () => {
    const cards = [
      { ...PAGES[0], page: { name: 'Lounge' } },
      { ...PAGES[1], name: 'Study' },
      { type: 'custom:fluvy-chart-card', title: 'Heat', icon: 'thermo' },
      { type: 'custom:fluvy-clock-card' },
    ];
    const { root } = await drawn({ cards, indicators: 'labels' }, 360, LAMPS);
    expect(said(root).map(({ name }) => name)).toEqual(['Lounge', 'Study', 'Heat', '4']);
    expect(root.querySelector('.sw-marks--labels')).not.toBeNull();
  });

  it('takes a page’s own words off its card before it is held: no card ever reads `page`', async () => {
    const { card } = await drawn({ cards: [{ ...PAGES[0], page: { name: 'Lounge' } }, PAGES[1]] });
    expect((card.children[0] as Wrapper).config).toEqual(PAGES[0]);
  });

  it('lights the icon of each page in view, and opens a page from its icon', async () => {
    const { card, root } = await drawn({ cards: PAGES, indicators: 'icons' }, 360, LAMPS);
    expect(lit(root)).toBe(0);
    expect(marks(root).map((mark) => mark.tabIndex)).toEqual([0, -1, -1, -1]);
    marks(root)[1]?.click();
    await card.updateComplete;
    expect(card.at_).toBe(1);
    expect(lit(root)).toBe(1);
    // two side by side: both pages in view lit, a mark a page though the row has three stops
    const pair = await drawn({ cards: PAGES, indicators: 'icons', columns: 2 }, 1000, LAMPS);
    expect(marks(pair.root)).toHaveLength(4);
    expect(marks(pair.root).map((mark) => mark.classList.contains('is-on'))).toEqual([
      true,
      true,
      false,
      false,
    ]);
    // the last page is shown by the last stop, with the page before it
    marks(pair.root)[1]?.click();
    await pair.card.updateComplete;
    marks(pair.root)[3]?.click();
    await pair.card.updateComplete;
    expect(pair.card.at_).toBe(2);
  });

  it('gives way to the counter where the width holds fewer of them than it has pages', async () => {
    const { root } = await drawn({ cards: [...PAGES, ...PAGES], indicators: 'icons' }, 172, LAMPS);
    expect(marks(root)).toHaveLength(0);
    expect(root.querySelector('.sw-count')?.textContent?.trim()).toBe('1 / 8');
    // a name's least share is 64: four of them in half a section's 172 do not fit
    const named = await drawn({ cards: PAGES, indicators: 'labels' }, 172, LAMPS);
    expect(marks(named.root)).toHaveLength(0);
    expect(
      marks((await drawn({ cards: PAGES, indicators: 'labels' }, 360, LAMPS)).root),
    ).toHaveLength(4);
  });

  it('reads a word it does not know as the bars', async () => {
    const { root } = await drawn({ cards: PAGES, indicators: 'stars' }, 360, LAMPS);
    expect(said(root).every(({ icon }) => !icon)).toBe(true);
    expect(marks(root)[1]?.getAttribute('aria-label')).toBe('Page 2 of 4');
  });
});

describe('as tall as the page in view (auto_height, #286)', () => {
  it('stands each page at its own height, never at the tallest it has shown, and declares its tallest still', async () => {
    const { card, root } = await drawn({ cards: PAGES, auto_height: true });
    const track = root.querySelector('.sw-track') as HTMLElement;
    expect(track.classList.contains('is-auto')).toBe(true);
    marks(root)[2]?.click();
    await card.updateComplete;
    expect(card.style.getPropertyValue('--sw-tallest')).toBe('');
    expect(swipeHeight({ type: TYPE, cards: PAGES, auto_height: true })).toBe(
      swipeHeight({ type: TYPE, cards: PAGES }),
    );
    const today = await drawn({ cards: PAGES });
    expect(today.root.querySelector('.sw-track')?.classList.contains('is-auto')).toBe(false);
  });
});

describe('its header (#291)', () => {
  const LAMPS = ['sofa', 'desk', 'hall', 'porch'].map((name) =>
    state(`light.${name}`, 'on', {
      friendly_name: `${name[0]?.toUpperCase()}${name.slice(1)} lamp`,
    }),
  );
  /** The header's items: their page, whether marked, their name as a reader hears it and as it shows. */
  const items = (root: ShadowRoot) =>
    [...root.querySelectorAll<HTMLButtonElement>('.sw-head [data-page]')].map((item) => ({
      page: Number(item.dataset['page']),
      on: item.getAttribute('aria-current') === 'true',
      label: item.getAttribute('aria-label') ?? item.textContent?.trim(),
    }));
  const item = (root: ShadowRoot, n: number) =>
    root.querySelectorAll<HTMLButtonElement>('.sw-head [data-page]')[n];
  /** A card it holds asks, as Home Assistant's `fire-dom-event` does: `ll-custom` from the card, the action its detail. */
  const ask = (from: Element, action: unknown): CustomEvent => {
    const event = new CustomEvent('ll-custom', { detail: action, bubbles: true, composed: true });
    from.dispatchEvent(event);
    return event;
  };

  it('adds its header to its height: a line of chips or rounds and the 20 round it, a card of the person’s as it declares itself', () => {
    const cards = PAGES.slice(0, 3);
    const bars = swipeHeight({ type: TYPE, cards });
    const plainBars = swipeHeight({ type: TYPE, cards, style: 'plain' });
    // on the surface the line's 44, 20 over it, 20 under it to the pages' own edge
    expect(swipeHeight({ type: TYPE, cards, header: 'chips' })).toBe(bars + 84);
    expect(swipeHeight({ type: TYPE, cards, header: 'rounds' })).toBe(bars + 84);
    expect(swipeHeight({ type: TYPE, cards, header: 'rounds', header_names: true })).toBe(
      bars + 104,
    );
    // under the pages, right under their marks, which keep their 20
    expect(swipeHeight({ type: TYPE, cards, header: 'chips', header_position: 'bottom' })).toBe(
      bars + 64,
    );
    const none = { type: TYPE, cards, show_indicators: false };
    expect(swipeHeight({ ...none, header: 'chips', header_position: 'bottom' })).toBe(
      swipeHeight(none) + 84,
    );
    // on the page, 16 from the cards
    expect(swipeHeight({ type: TYPE, cards, header: 'chips', style: 'plain' })).toBe(
      plainBars + 60,
    );
    // two lines of rounds where a 360 column holds six (8 apart), of chips with names where it holds three
    const eight = [...PAGES, ...PAGES];
    expect(swipeHeight({ type: TYPE, cards: eight, header: 'rounds' })).toBe(
      swipeHeight({ type: TYPE, cards: eight }) + 44 + 8 + 44 + 40,
    );
    expect(swipeHeight({ type: TYPE, cards: PAGES, header: 'chips', header_names: true })).toBe(
      swipeHeight({ type: TYPE, cards: PAGES }) + 44 + 44 + 40,
    );
    // a card of the person's: its height, two cards on one surface
    const head = { type: 'custom:fluvy-light-card', entity: 'light.sofa', variant: 'compact' };
    expect(swipeHeight({ type: TYPE, cards, header: head })).toBe(
      bars + swipeHeight({ type: TYPE, cards: [head], show_indicators: false }),
    );
    // none for one page, nor for a word it does not know
    expect(swipeHeight({ type: TYPE, cards: cards.slice(0, 1), header: 'chips' })).toBe(
      swipeHeight({ type: TYPE, cards: cards.slice(0, 1) }),
    );
    expect(swipeHeight({ type: TYPE, cards, header: 'tabs' })).toBe(bars);
    expect(swipeHeight({ type: TYPE, cards, header: 'none' })).toBe(bars);
  });

  it('draws a chip a page that shows, the one in view marked and the only stop of the Tab key, and turns to a page from its chip', async () => {
    const { card, root } = await drawn({ cards: PAGES, header: 'chips' }, 360, LAMPS);
    expect(root.querySelector('.sw-head--top.sw-chips.is-ink')).not.toBeNull();
    expect(items(root)).toEqual([
      { page: 0, on: true, label: 'Sofa lamp' },
      { page: 1, on: false, label: 'Desk lamp' },
      { page: 2, on: false, label: 'Hall lamp' },
      { page: 3, on: false, label: 'Porch lamp' },
    ]);
    expect(
      [...root.querySelectorAll<HTMLElement>('.sw-head [data-page]')].map((one) => one.tabIndex),
    ).toEqual([0, -1, -1, -1]);
    item(root, 1)?.click();
    await card.updateComplete;
    expect(card.at_).toBe(1);
    expect(items(root).map(({ on }) => on)).toEqual([false, true, false, false]);
    // the card's colour fills the one in view, as a tab's own colour does
    const coloured = await drawn({ cards: PAGES, header: 'chips', color: 'teal' }, 360, LAMPS);
    expect(coloured.root.querySelector('.sw-chips.is-ink')).toBeNull();
  });

  it('draws a round a page, the one in view lit; names under them where asked; under the pages where asked', async () => {
    const { root } = await drawn(
      { cards: PAGES, header: 'rounds', header_names: true, header_position: 'bottom' },
      360,
      LAMPS,
    );
    const head = root.querySelector('.sw-head');
    expect(head?.classList.contains('sw-head--bottom')).toBe(true);
    // under the marks, the last before what a reader hears
    expect(head?.previousElementSibling?.classList.contains('sw-marks')).toBe(true);
    expect([...root.querySelectorAll('.sw-round__name')].map((name) => name.textContent)).toEqual([
      'Sofa lamp',
      'Desk lamp',
      'Hall lamp',
      'Porch lamp',
    ]);
    expect(root.querySelectorAll('.sw-round .lt-bulb.is-on')).toHaveLength(1);
    expect(root.querySelector('.sw-round.is-on')?.getAttribute('data-page')).toBe('0');
    // a page with no icon: its number in its round
    const bare = await drawn({
      cards: [{ type: 'custom:fluvy-clock-card' }, PAGES[0]],
      header: 'rounds',
    });
    expect(bare.root.querySelector('.sw-round__n')?.textContent).toBe('1');
  });

  it('draws none for one page, nor where it is asked for none', async () => {
    expect(items((await drawn({ cards: PAGES.slice(0, 1), header: 'chips' })).root)).toEqual([]);
    expect(
      (await drawn({ cards: PAGES, header: 'none' })).root.querySelector('.sw-head'),
    ).toBeNull();
    expect((await drawn({ cards: PAGES })).root.querySelector('.sw-head')).toBeNull();
  });

  it('holds a card of the person’s as its header, told the house and the editor’s preview as its pages are', async () => {
    const head = { type: 'custom:fluvy-chips-card', chips: [] };
    const { card, root } = await drawn({ cards: PAGES, header: head });
    const held = [...card.children].find((child) => child.slot === 'head') as Wrapper;
    expect(held.config).toEqual(head);
    expect(root.querySelector('.sw-head--card slot[name="head"]')).not.toBeNull();
    const next = house([state('light.sofa', 'off')]);
    card.hass = next;
    expect(held.hass).toBe(next);
    // hidden by its conditions, it takes its room with it
    held.show(false);
    await card.updateComplete;
    expect(root.querySelector('.sw-head')).toBeNull();
    held.show(true);
    await card.updateComplete;
    expect(root.querySelector('.sw-head')).not.toBeNull();
  });

  it('turns to the page a card it holds asks for: by its id, its place, or a stop on or back', async () => {
    const cards = PAGES.map((page, at) => ({
      ...page,
      page: { id: ['sofa', 'desk', 'hall', 'porch'][at] },
    }));
    const { card } = await drawn({ cards, header: { type: 'custom:fluvy-chips-card' } });
    const head = [...card.children].find((child) => child.slot === 'head') as Element;
    let event = ask(head, { action: 'fire-dom-event', fluvy_swipe: { page: 'desk' } });
    await card.updateComplete;
    expect(card.at_).toBe(1);
    // heard there and no further
    expect(event.cancelBubble).toBe(true);
    ask(head, { action: 'fire-dom-event', fluvy_swipe: { page: 'next' } });
    await card.updateComplete;
    expect(card.at_).toBe(2);
    // a card inside a page asks too, by the page's place
    ask(card.children[0] as Element, { action: 'fire-dom-event', fluvy_swipe: 2 });
    await card.updateComplete;
    expect(card.at_).toBe(1);
    // a page it does not have, or another card's action: the ask goes on
    event = ask(head, { action: 'fire-dom-event', fluvy_swipe: { page: 'attic' } });
    expect(event.cancelBubble).toBe(false);
    expect(ask(head, { action: 'fire-dom-event', fluvy_expander: 'toggle' }).cancelBubble).toBe(
      false,
    );
    expect(card.at_).toBe(1);
  });

  it('slides to a page further than the next where it has a header: laid beside the one in view, which never moves', async () => {
    const { card, root } = await drawn({ cards: PAGES, header: 'chips' }, 360, LAMPS);
    const order = () =>
      [...root.querySelectorAll<HTMLElement>('.sw-page')].map((page) => Number(page.style.order));
    const track = root.querySelector<HTMLElement>('.sw-track') as HTMLElement;
    const glides: ScrollToOptions[] = [];
    track.scrollTo = ((options: ScrollToOptions) => glides.push(options)) as typeof track.scrollTo;
    item(root, 3)?.click();
    await card.updateComplete;
    expect(card.at_).toBe(3);
    // the last page beside the first, those between a place on; the one it left and the one it goes to in the page
    expect(order()).toEqual([0, 2, 3, 1]);
    expect(held(card)).toEqual([0, 2, 3]);
    expect(glides.at(-1)?.behavior).toBe('smooth');
    // with neither a header nor icons, it fades as it did
    const today = await drawn({ cards: PAGES }, 360, LAMPS);
    marks(today.root)[3]?.click();
    await today.card.updateComplete;
    expect(
      [...today.root.querySelectorAll<HTMLElement>('.sw-page')].map((page) => page.style.order),
    ).toEqual(['0', '1', '2', '3']);
  });
});

describe('turning by itself (autoplay)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('turns a page each time its seconds are up, from the last back to the first', async () => {
    vi.useFakeTimers();
    const { card, root } = await drawn({ cards: PAGES.slice(0, 3), autoplay: 5 });
    // no Web Animations here: a turn further than the next page stands there at once
    Object.defineProperty(root.querySelector('.sw-track'), 'animate', { value: undefined });
    await vi.advanceTimersByTimeAsync(4900);
    expect(card.at_).toBe(0);
    await vi.advanceTimersByTimeAsync(200);
    expect(card.at_).toBe(1);
    // from the last page, back to the first
    await vi.advanceTimersByTimeAsync(10_000);
    expect(card.at_).toBe(0);
  });

  it('gives a page three seconds at least', async () => {
    vi.useFakeTimers();
    const { card } = await drawn({ cards: PAGES, autoplay: 1 });
    await vi.advanceTimersByTimeAsync(2900);
    expect(card.at_).toBe(0);
    await vi.advanceTimersByTimeAsync(200);
    expect(card.at_).toBe(1);
  });

  it('waits while the pointer or the focus is on it, and goes on as they leave', async () => {
    vi.useFakeTimers();
    const { card } = await drawn({ cards: PAGES, autoplay: 5 });
    card.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    await vi.advanceTimersByTimeAsync(12_000);
    expect(card.at_).toBe(0);
    card.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
    card.dispatchEvent(new FocusEvent('focusin'));
    await vi.advanceTimersByTimeAsync(6000);
    expect(card.at_).toBe(0);
    card.dispatchEvent(new FocusEvent('focusout'));
    await vi.advanceTimersByTimeAsync(5100);
    expect(card.at_).toBe(1);
  });

  it('never turns by itself unless asked, nor in the editor’s preview', async () => {
    vi.useFakeTimers();
    const still = await drawn();
    const previewed = await drawn({ cards: PAGES, autoplay: 5 });
    previewed.card.preview = true;
    await previewed.card.updateComplete;
    await vi.advanceTimersByTimeAsync(20_000);
    expect([still.card.at_, previewed.card.at_]).toEqual([0, 0]);
  });
});

describe('where it was left', () => {
  it('is kept by the view and its pages, forgotten as the start again', () => {
    const key = swipeKey(PAGES, '/home');
    expect(swipeKey(PAGES, '/other')).not.toBe(key);
    expect(swipeKey(PAGES.slice(1), '/home')).not.toBe(key);
    expect(recall(key)).toBeUndefined();
    keep(key, 2);
    expect(recall(key)).toBe(2);
    keep(key, undefined);
    expect(recall(key)).toBeUndefined();
  });

  it('reads a table it cannot read as an empty one', () => {
    sessionStorage.setItem('fluvy:swipes', '{not json');
    expect(recall('x')).toBeUndefined();
    sessionStorage.setItem('fluvy:swipes', JSON.stringify({ x: 'two', y: -1, z: 1 }));
    expect([recall('x'), recall('y'), recall('z')]).toEqual([undefined, undefined, 1]);
  });
});

describe('a drag that is theirs', () => {
  const page = document.createElement('div');
  const path = (target: Element): EventTarget[] => {
    const list: EventTarget[] = [];
    for (let node: Element | null = target; node; node = node.parentElement) list.push(node);
    return list;
  };

  it('on a field, Home Assistant’s slider or map, or anything marked off', () => {
    for (const tag of ['input', 'ha-slider', 'ha-map']) {
      const element = document.createElement(tag);
      page.replaceChildren(element);
      expect(theirs(path(element), page), tag).toBe(true);
    }
    const marked = document.createElement('div');
    marked.dataset['swipe'] = 'off';
    const inside = document.createElement('span');
    marked.append(inside);
    page.replaceChildren(marked);
    expect(theirs(path(inside), page)).toBe(true);
  });

  it('on what pans no way sideways: a ruler, a dial', () => {
    document.body.append(page);
    for (const touch of ['pan-y', 'none']) {
      const ruler = document.createElement('div');
      ruler.style.touchAction = touch;
      page.replaceChildren(ruler);
      expect(theirs(path(ruler), page), touch).toBe(true);
    }
  });

  it('never on plain content, nor on what stands above the page', () => {
    const plain = document.createElement('div');
    page.replaceChildren(plain);
    expect(theirs(path(plain), page)).toBe(false);
    const outside = document.createElement('input');
    outside.append(page);
    expect(theirs(path(plain), page)).toBe(false);
  });
});
