// @vitest-environment happy-dom
import type { HassEntity, HomeAssistant, LovelaceCardConfig } from '@fluvy/core';
import { afterEach, describe, expect, it } from 'vitest';
import { houseHeightOf } from '../house-heights.js';
import { cardsDefined } from '../index.js';
import { stylesOf } from '../shared/fixtures/styles.js';
import { stackGap, stackHeight, stackRow, stackWeights } from '../stack-family.js';
import type { FluvyStackCard } from './stack-card.js';

// the Stack card's chunk lands before a card is drawn
await cardsDefined();

const TYPE = 'custom:fluvy-stack-card';

/** Home Assistant's card wrapper, as the stack card speaks to it: what it was handed, and its conditions. */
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

/** A lamp on its compact card (164 tall), a player's row (76) and a lamp's tile (76, on the page by itself). */
const LAMP: LovelaceCardConfig = {
  type: 'custom:fluvy-light-card',
  entity: 'light.sofa',
  variant: 'compact',
};
const PLAYER: LovelaceCardConfig = {
  type: 'custom:fluvy-media-card',
  entity: 'media_player.den',
  variant: 'mini',
};
const TILE: LovelaceCardConfig = {
  type: 'custom:fluvy-tile-card',
  entity: 'light.sofa',
  size: 'compact',
};
const LOCKS: LovelaceCardConfig[] = ['gate', 'terrace'].map((name) => ({
  type: 'custom:fluvy-lock-card',
  entity: `lock.${name}`,
}));

type Card = FluvyStackCard & {
  setConfig(config: LovelaceCardConfig): void;
  hass: HomeAssistant | undefined;
  width: number;
  preview: boolean;
};

async function drawn(
  config: Record<string, unknown> = { cards: LOCKS },
  width = 360,
): Promise<{ card: Card; root: ShadowRoot }> {
  const card = document.createElement('fluvy-stack-card') as Card;
  card.setConfig({ type: TYPE, ...config });
  card.hass = house();
  card.width = width;
  document.body.append(card);
  await card.updateComplete;
  return { card, root: card.shadowRoot! };
}

/** The cards in the page: the wrappers the stack holds as its own children, in their order. */
const held = (card: Card): Wrapper[] => [...card.children] as Wrapper[];
/** Where its cards stand: their box, and the style it is drawn with. */
const box = (root: ShadowRoot): HTMLElement => root.querySelector<HTMLElement>('.st-cards')!;

afterEach(() => {
  document.body.replaceChildren();
});

describe('its height (config only)', () => {
  it('is the sum of its cards one under another, each turning its padding out into the surface’s', () => {
    // a card's 20 and 20 the surface's, a card's own 16 between them; 40 with a hairline in its middle
    expect(stackHeight({ type: TYPE, cards: [LAMP, LAMP] })).toBe(20 + 124 + 16 + 124 + 20);
    expect(stackHeight({ type: TYPE, cards: [LAMP, LAMP], divider: true })).toBe(
      20 + 124 + 40 + 124 + 20,
    );
    expect(stackHeight({ type: TYPE, cards: [LAMP, LAMP], gap: 22 })).toBe(
      20 + 124 + 24 + 124 + 20,
    );
    // a row turns out its 16, the surface's 4 past it; a tile stands on the page, the surface's 20 round it
    expect(stackHeight({ type: TYPE, cards: [PLAYER] })).toBe(4 + 76 + 4);
    expect(stackHeight({ type: TYPE, cards: [TILE] })).toBe(20 + 76 + 20);
  });

  it('is its tallest card where a 360 column holds its row, the sum where it does not', () => {
    expect(stackHeight({ type: TYPE, cards: [LAMP, PLAYER], direction: 'row' })).toBe(164);
    // three of them would each be less than half a phone's section: one under another
    expect(stackHeight({ type: TYPE, cards: [LAMP, LAMP, LAMP], direction: 'row' })).toBe(
      stackHeight({ type: TYPE, cards: [LAMP, LAMP, LAMP] }),
    );
    expect(
      stackHeight({ type: TYPE, cards: [LAMP, LAMP, LAMP], direction: 'row', wrap: 120 }),
    ).toBe(164);
  });

  it('stands each card as tall as it declares where each keeps its surface, joined', () => {
    expect(stackHeight({ type: TYPE, cards: [LAMP, PLAYER], keep_cards: true })).toBe(164 + 76);
    expect(
      stackHeight({ type: TYPE, cards: [LAMP, PLAYER], keep_cards: true, direction: 'row' }),
    ).toBe(164);
  });

  it('counts its head where it has a title, and none where the head is left with nothing in it', () => {
    const cards = [LAMP];
    expect(stackHeight({ type: TYPE, cards, title: 'Living room' })).toBe(164 + 44 + 16);
    expect(stackHeight({ type: TYPE, cards, title: 'Living room', divider: true })).toBe(
      164 + 44 + 40,
    );
    // on the page, over cards that keep their surfaces: its 44 and a section's 16
    expect(stackHeight({ type: TYPE, cards, title: 'Living room', keep_cards: true })).toBe(
      164 + 44 + 16,
    );
    expect(
      stackHeight({
        type: TYPE,
        cards,
        title: 'Living room',
        show_icon: 'never',
        name_lines: 0,
      }),
    ).toBe(164);
  });

  it('counts a card of another maker as a head, and one with no type not at all; no card is its quiet line', () => {
    expect(stackHeight({ type: TYPE, cards: [{ type: 'entities' }, null, { title: 'x' }] })).toBe(
      84,
    );
    expect(stackHeight({ type: TYPE })).toBe(60);
    expect(stackHeight({ type: TYPE, keep_cards: true })).toBe(20);
  });

  it('counts its cards’ heads a line taller where their names take two', () => {
    expect(stackHeight({ type: TYPE, cards: [{ ...LAMP, name_lines: 2 }] })).toBe(164 + 24);
  });

  it('is counted with the house where the automatic dashboard reads its cards so', () => {
    const lamp = { type: 'custom:fluvy-light-card', entity: 'light.sofa' };
    const dims = house([
      state('light.sofa', 'on', { supported_color_modes: ['brightness'], brightness: 128 }),
    ]);
    const config = { type: TYPE, cards: [lamp, lamp] };
    expect(houseHeightOf(config, 0, dims)).toBe(2 * houseHeightOf(lamp, 0, dims) - 40 + 16);
    expect(houseHeightOf(config, 0, dims)).toBeLessThan(stackHeight(config));
  });
});

describe('its layout', () => {
  it('stands its cards a card’s rhythm apart, a hairline’s 40, or the config’s on the 4 grid; joined, none', () => {
    expect(stackGap({ type: TYPE })).toBe(16);
    expect(stackGap({ type: TYPE, divider: true })).toBe(40);
    expect(stackGap({ type: TYPE, gap: 10 })).toBe(12);
    expect(stackGap({ type: TYPE, gap: 0, divider: true })).toBe(0);
    expect(stackGap({ type: TYPE, gap: 99 })).toBe(64);
    expect(stackGap({ type: TYPE, gap: -4 })).toBe(0);
    expect(stackGap({ type: TYPE, gap: 24, keep_cards: true })).toBe(0);
  });

  it('shares a row’s width by its weights, a list or figures on a line, 1 where it says none', () => {
    expect(stackWeights({ type: TYPE }, 2)).toEqual([1, 1]);
    expect(stackWeights({ type: TYPE, weights: [2, 1] }, 3)).toEqual([2, 1, 1]);
    expect(stackWeights({ type: TYPE, weights: '2 1' }, 2)).toEqual([2, 1]);
    expect(stackWeights({ type: TYPE, weights: '2, 1.5' }, 2)).toEqual([2, 1.5]);
    expect(stackWeights({ type: TYPE, weights: [0, -1, 'x', 3] }, 4)).toEqual([1, 1, 1, 3]);
  });

  it('stands its cards side by side only where asked, while the narrowest keeps its least width', () => {
    const row = { type: TYPE, direction: 'row' };
    expect(stackRow({ type: TYPE }, 1400, [1, 1])).toBe(false);
    expect(stackRow(row, 1400, [1])).toBe(false);
    // two halves of a phone's section on its surface: 132 each, and the 40 it turns out
    expect(stackRow(row, 360, [1, 1])).toBe(true);
    expect(stackRow(row, 360, [1, 1, 1])).toBe(false);
    // a third of what is left is less than half a section, unless the config asks for less
    expect(stackRow(row, 360, [2, 1])).toBe(false);
    expect(stackRow({ ...row, wrap: 120 }, 360, [2, 1])).toBe(true);
    expect(stackRow({ ...row, wrap: 400 }, 1400, [1, 1])).toBe(true);
    expect(stackRow({ ...row, wrap: 400 }, 760, [1, 1])).toBe(false);
  });
});

describe('the card', () => {
  it('refuses cards that are no list, in words', () => {
    const card = document.createElement('fluvy-stack-card') as Card;
    expect(() => card.setConfig({ type: TYPE, cards: { type: 'entities' } })).toThrow(
      'fluvy-stack-card: "cards" must be a list of cards',
    );
  });

  it('says so with no cards yet, on its surface or on the page', async () => {
    const { root } = await drawn({});
    expect(root.querySelector('article.st-card .fv-empty')?.textContent).toBe('No cards yet');
    const joined = await drawn({ keep_cards: true });
    expect(joined.root.querySelector('.st-plain .fv-empty')).not.toBeNull();
    expect(joined.root.querySelector('.fv-card')).toBeNull();
  });

  it('holds every card at once, in its order, each told the house and the preview', async () => {
    const { card } = await drawn();
    expect(held(card).map((wrapper) => wrapper.config)).toEqual(LOCKS);
    const next = house([state('lock.gate', 'locked')]);
    card.hass = next;
    expect(held(card).every((wrapper) => wrapper.hass === next)).toBe(true);
    card.preview = true;
    await card.updateComplete;
    expect(held(card).every((wrapper) => wrapper.preview)).toBe(true);
  });

  it('builds them anew when the config lists others, and keeps them when it does not', async () => {
    const { card } = await drawn();
    const [gate] = held(card);
    card.setConfig({ type: TYPE, cards: LOCKS, divider: true });
    await card.updateComplete;
    expect(held(card)[0]).toBe(gate);
    card.setConfig({ type: TYPE, cards: [LOCKS[1]!] });
    await card.updateComplete;
    expect(held(card).map((wrapper) => wrapper.config)).toEqual([LOCKS[1]]);
    expect(gate?.isConnected).toBe(false);
  });

  it('marks the first card that shows, no hairline before it, and hides itself while every card is hidden', async () => {
    const { card } = await drawn({ cards: [{ ...LOCKS[0], shown: false }, LOCKS[1]] });
    const [gate, terrace] = held(card);
    expect(terrace?.classList.contains('st-first')).toBe(true);
    expect(gate?.classList.contains('st-first')).toBe(false);
    const said: boolean[] = [];
    card.addEventListener('card-visibility-changed', (event) => {
      if (event.target === card) said.push((event as CustomEvent<{ value: boolean }>).detail.value);
    });
    terrace?.show(false);
    expect(card.hidden).toBe(true);
    gate?.show(true);
    expect(card.hidden).toBe(false);
    expect(gate?.classList.contains('st-first')).toBe(true);
    expect(said).toEqual([false, true]);
  });

  it('keeps what its cards say of themselves to itself', async () => {
    const { card } = await drawn();
    let heard = 0;
    const listen = (): void => {
      heard += 1;
    };
    document.body.addEventListener('card-visibility-changed', listen);
    held(card)[0]?.show(false);
    document.body.removeEventListener('card-visibility-changed', listen);
    expect(heard).toBe(0);
  });

  it('lays a row by the weights of the cards that show, and a column where the width would squeeze them', async () => {
    const config = { cards: [...LOCKS, LAMP], direction: 'row', weights: [2, 1, 1] };
    const wide = await drawn(config, 1400);
    expect(box(wide.root).classList.contains('is-row')).toBe(true);
    expect(box(wide.root).getAttribute('style')).toBe(
      '--st-gap:16px;--st-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,1fr)',
    );
    held(wide.card)[1]?.show(false);
    await wide.card.updateComplete;
    expect(box(wide.root).getAttribute('style')).toBe(
      '--st-gap:16px;--st-columns:minmax(0,2fr) minmax(0,1fr)',
    );
    const phone = await drawn(config, 360);
    expect(box(phone.root).classList.contains('is-row')).toBe(false);
    expect(box(phone.root).getAttribute('style')).toBe('--st-gap:16px;--st-columns:minmax(0,1fr)');
  });

  it('draws a hairline between its cards on its surface where asked', async () => {
    expect(box((await drawn()).root).classList.contains('is-divided')).toBe(false);
    const { root } = await drawn({ cards: LOCKS, divider: true });
    expect(box(root).classList.contains('is-divided')).toBe(true);
    expect(box(root).classList.contains('st-held')).toBe(true);
    expect(box(root).getAttribute('style')).toBe('--st-gap:40px;--st-columns:minmax(0,1fr)');
  });

  it('joins cards that keep their surfaces: no surface of its own, no wash, its hairlines theirs', async () => {
    const cards = [LAMP, TILE, PLAYER, { type: 'entities', entities: ['light.sofa'] }];
    const { card, root } = await drawn({ cards, keep_cards: true, card_color: 'teal' });
    expect(root.querySelector('.fv-card')).toBeNull();
    expect(box(root).classList.contains('st-joined')).toBe(true);
    expect(box(root).classList.contains('is-divided')).toBe(false);
    expect(card.config?.card_color).toBeUndefined();
    // the block draws the hairlines: a card of Fluvy's with a surface is built without its own
    expect(held(card).map((wrapper) => wrapper.config?.['card_border'])).toEqual([
      false,
      undefined,
      false,
      undefined,
    ]);
    expect(card.hasAttribute('borderless')).toBe(false);
    const bare = await drawn({ cards, keep_cards: true, card_border: false });
    expect(bare.card.hasAttribute('borderless')).toBe(true);
  });

  it('has each joined card of Fluvy’s fill its place as Home Assistant puts it there, and no card on its surface', async () => {
    const land = async (card: Card): Promise<HTMLElement[]> => {
      const built = held(card).map((wrapper, at) => {
        const element = document.createElement(at ? 'hui-entities-card' : 'fluvy-lock-card');
        wrapper.append(element);
        return element;
      });
      // what is watched is heard after the task that changed it
      await Promise.resolve();
      return built;
    };
    const joined = await land((await drawn({ cards: LOCKS, keep_cards: true })).card);
    expect(joined.map((element) => element.hasAttribute('fill'))).toEqual([true, false]);
    const onSurface = await land((await drawn({ cards: LOCKS })).card);
    expect(onSurface.some((element) => element.hasAttribute('fill'))).toBe(false);
  });

  it('holds its cards on its surface, each drawing none of its own', () => {
    const text = stylesOf('fluvy-stack-card');
    // the holder's rule as the source writes it: a selector a formatter read as a declaration would hold nothing
    expect(text).toContain('.st-held { --fv-held: none;');
    expect(text).toContain('.st-held ::slotted(.ex-other)');
  });

  it('keeps a wash on its surface', async () => {
    const { card } = await drawn({ cards: LOCKS, card_color: 'teal' });
    expect(card.config?.card_color).toBe('teal');
  });

  it('draws a head where it has a title, and reads it aloud where the head is left with nothing in it', async () => {
    const { root } = await drawn({ cards: LOCKS, title: 'Doors' });
    expect(root.querySelector('.fv-card__head .fv-card__title')?.textContent?.trim()).toBe('Doors');
    const quiet = await drawn({ cards: LOCKS, title: 'Doors', show_icon: 'never', name_lines: 0 });
    expect(quiet.root.querySelector('.fv-card__head')).toBeNull();
    expect(quiet.root.querySelector('.fv-sr')?.textContent).toBe('Doors');
    expect((await drawn()).root.querySelector('.fv-card__head, .fv-sr')).toBeNull();
  });

  it('starts from the picker with the house’s first two lights and switches side by side, under their room', () => {
    const element = customElements.get('fluvy-stack-card') as unknown as {
      getStubConfig(hass: unknown, entities: readonly string[]): LovelaceCardConfig;
    };
    const entities = ['sensor.a', 'light.a', 'switch.b', 'fan.c'];
    const kitchen = {
      ...house(),
      entities: { 'light.a': { entity_id: 'light.a', area_id: 'kitchen' } },
      areas: { kitchen: { area_id: 'kitchen', name: 'Kitchen' } },
    };
    expect(element.getStubConfig(kitchen, entities)).toMatchObject({ title: 'Kitchen' });
    // in no room, it says what it is
    expect(element.getStubConfig(house(), entities)).toEqual({
      type: TYPE,
      title: 'Stack',
      direction: 'row',
      cards: ['light.a', 'switch.b'].map((entity) => ({
        type: 'custom:fluvy-tile-card',
        entity,
      })),
    });
  });
});
