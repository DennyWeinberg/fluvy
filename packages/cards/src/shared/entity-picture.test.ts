// @vitest-environment happy-dom
import type { HomeAssistant, LovelaceCardConfig } from '@fluvy/core';
import { afterEach, describe, expect, it } from 'vitest';
import { cardsDefined } from '../index.js';
import { FluvyEntitiesCard } from '../entities/entities-card.js';
import { FluvyTemplateCard } from '../template/template-card.js';
import { FluvyTileCard } from '../tile/tile-card.js';
import { FluvyTilesCard } from '../tiles/tiles-card.js';
import { cardForm, drawEditor, shownNames } from './fixtures/editor.js';
import { iconOf } from './domain.js';
import { resolveEntity } from '@fluvy/core';

/*
 * A picture in an icon's place (#341): an address written as a card's icon, an entity's own picture where the card
 * asks for it (`show_entity_picture`, Home Assistant's Tile key) and the template card's `picture` (Mushroom's) are
 * drawn in the circle, round and filling it, never at their own size; where one will not load, the icon it stands for.
 */

await cardsDefined();

const state = (id: string, value: string, attributes: Record<string, unknown> = {}) => ({
  entity_id: id,
  state: value,
  attributes,
  last_changed: '2026-12-08T09:00:00+00:00',
  last_updated: '2026-12-08T09:00:00+00:00',
});

const STATES = {
  'person.amelia': state('person.amelia', 'home', {
    friendly_name: 'Amelia',
    entity_picture: '/api/image/serve/amelia/512x512',
  }),
  'person.oliver': state('person.oliver', 'not_home', { friendly_name: 'Oliver' }),
  'switch.kettle': state('switch.kettle', 'off', {
    friendly_name: 'Kettle',
    entity_picture: 'javascript:alert(1)',
  }),
  'media_player.lounge': state('media_player.lounge', 'playing', {
    friendly_name: 'Lounge speaker',
    entity_picture: 'https://art.example/album.jpg',
    supported_features: 0,
  }),
};

const house = (states: Record<string, unknown> = STATES): HomeAssistant =>
  ({
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24' },
    states,
    entities: {},
    devices: {},
    areas: {},
    user: { id: 'u', name: 'Amelia', is_admin: true },
    connection: { subscribeMessage: () => Promise.resolve(() => undefined) },
    localize: (key: string) => key,
    formatEntityState: (s: { state: string }) => s.state,
    hassUrl: (path: string) => `https://ha.example${path}`,
    callService: () => Promise.resolve(),
  }) as unknown as HomeAssistant;

type CardElement = HTMLElement & {
  setConfig(config: LovelaceCardConfig): void;
  hass: HomeAssistant;
  updateComplete: Promise<boolean>;
};

async function drawn(config: LovelaceCardConfig, hass = house()): Promise<ShadowRoot> {
  const card = document.createElement(String(config.type).replace('custom:', '')) as CardElement;
  card.setConfig(config);
  card.hass = hass;
  (card as unknown as { width: number }).width = 360;
  document.body.append(card);
  await card.updateComplete;
  return card.shadowRoot!;
}

/** The pictures drawn in circles, by their address. */
const circled = (root: ShadowRoot): string[] =>
  [...root.querySelectorAll('.fv-ico > img.fv-pic')].map((img) => img.getAttribute('src') ?? '');

afterEach(() => document.body.replaceChildren());

describe('a picture in an icon’s place (#341)', () => {
  it('an address as the icon fills its circle, the glyph after it for where it will not load', async () => {
    const root = await drawn({
      type: 'custom:fluvy-template-card',
      name: 'Gas',
      icon: 'https://brands.example/mygas/icon.png',
    });
    const img = root.querySelector<HTMLImageElement>('.fv-ico > img')!;
    expect(img.classList.contains('fv-pic')).toBe(true);
    // the glyph's box, where it stands outside a circle; a circle's whole inside one (interaction.css)
    expect(img.classList.contains('fv-haicon')).toBe(true);
    expect(img.nextElementSibling?.tagName.toLowerCase()).toBe('svg');
    // it will not load: it hides, and the glyph after it shows; loaded again, it is back
    img.dispatchEvent(new Event('error'));
    expect(img.hidden).toBe(true);
    img.dispatchEvent(new Event('load'));
    expect(img.hidden).toBe(false);
  });

  it('iconOf: the entity’s picture where asked, made whole by the house, its icon after it', () => {
    const hass = house();
    const amelia = resolveEntity(hass, 'person.amelia');
    expect(iconOf(amelia)).not.toContain('/api/');
    const asked = iconOf(amelia, undefined, hass);
    expect(asked.split('\u001f')).toEqual([
      'https://ha.example/api/image/serve/amelia/512x512',
      iconOf(amelia),
    ]);
    // its own icon is the one drawn where the picture will not load
    expect(iconOf(amelia, 'mdi:face-woman', hass).split('\u001f')[1]).toBe('mdi:face-woman');
    // none of its own: its icon; one of a scheme a picture is never loaded from: none
    expect(iconOf(resolveEntity(hass, 'person.oliver'), undefined, hass)).toBe(
      iconOf(resolveEntity(hass, 'person.oliver')),
    );
    expect(iconOf(resolveEntity(hass, 'switch.kettle'), undefined, hass)).not.toContain(
      'javascript',
    );
  });

  it('a tile asked shows the person’s face; one without a picture its glyph; nothing changes unasked', async () => {
    expect(
      circled(
        await drawn({
          type: 'custom:fluvy-tile-card',
          entity: 'person.amelia',
          show_entity_picture: true,
        }),
      ),
    ).toEqual(['https://ha.example/api/image/serve/amelia/512x512']);
    document.body.replaceChildren();
    expect(
      circled(
        await drawn({
          type: 'custom:fluvy-tile-card',
          entity: 'person.oliver',
          show_entity_picture: true,
        }),
      ),
    ).toEqual([]);
    document.body.replaceChildren();
    expect(
      circled(await drawn({ type: 'custom:fluvy-tile-card', entity: 'person.amelia' })),
    ).toEqual([]);
  });

  it('a group’s tiles follow it, each tile’s own say first', async () => {
    const root = await drawn({
      type: 'custom:fluvy-tiles-card',
      show_entity_picture: true,
      tiles: ['person.amelia', { entity: 'media_player.lounge', show_entity_picture: false }],
    });
    expect(circled(root)).toEqual(['https://ha.example/api/image/serve/amelia/512x512']);
  });

  it('the template card draws its picture (Mushroom’s), an entity’s too, before its entity’s', async () => {
    expect(
      circled(
        await drawn({
          type: 'custom:fluvy-template-card',
          entity: 'person.amelia',
          show_entity_picture: true,
          picture: '/local/amelia.png',
        }),
      ),
    ).toEqual(['https://ha.example/local/amelia.png']);
    document.body.replaceChildren();
    expect(
      circled(await drawn({ type: 'custom:fluvy-template-card', picture: 'media_player.lounge' })),
    ).toEqual(['https://art.example/album.jpg']);
    document.body.replaceChildren();
    // Mushroom's entity picture, pasted
    expect(
      circled(
        await drawn({
          type: 'custom:fluvy-template-card',
          entity: 'person.amelia',
          icon_type: 'entity-picture',
        }),
      ),
    ).toEqual(['https://ha.example/api/image/serve/amelia/512x512']);
  });

  it('the Entities card’s rows: the card’s say, a row’s own first', async () => {
    const root = await drawn({
      type: 'custom:fluvy-entities-card',
      show_entity_picture: true,
      rows: ['person.amelia', { entity: 'media_player.lounge', show_entity_picture: false }],
    });
    expect(circled(root)).toEqual(['https://ha.example/api/image/serve/amelia/512x512']);
  });

  it('the Slider card’s head shows its player’s artwork where asked', async () => {
    const root = await drawn({
      type: 'custom:fluvy-slider-card',
      entity: 'media_player.lounge',
      show_entity_picture: true,
    });
    expect(circled(root)).toEqual(['https://art.example/album.jpg']);
  });

  it('the editors offer it where the entity has a picture, or it is asked already', async () => {
    const shown = async (
      card: { getConfigElement(): Promise<HTMLElement> },
      config: LovelaceCardConfig,
    ) => {
      const element = await card.getConfigElement();
      (element as HTMLElement & { hass: HomeAssistant }).hass = house();
      return shownNames(cardForm(await drawEditor(element, config)).schema);
    };
    expect(
      await shown(FluvyTileCard, { type: 'custom:fluvy-tile-card', entity: 'person.amelia' }),
    ).toContain('show_entity_picture');
    document.body.replaceChildren();
    expect(
      await shown(FluvyTileCard, { type: 'custom:fluvy-tile-card', entity: 'person.oliver' }),
    ).not.toContain('show_entity_picture');
    document.body.replaceChildren();
    expect(
      await shown(FluvyTileCard, {
        type: 'custom:fluvy-tile-card',
        entity: 'person.oliver',
        show_entity_picture: true,
      }),
    ).toContain('show_entity_picture');
    document.body.replaceChildren();
    expect(
      await shown(FluvyEntitiesCard, {
        type: 'custom:fluvy-entities-card',
        rows: ['person.oliver', 'person.amelia'],
      }),
    ).toContain('show_entity_picture');
    document.body.replaceChildren();
    expect(
      await shown(FluvyTilesCard, {
        type: 'custom:fluvy-tiles-card',
        tiles: ['person.oliver'],
      }),
    ).not.toContain('show_entity_picture');
    document.body.replaceChildren();
    // the template card's own picture leaves its entity's out
    const template = await shown(FluvyTemplateCard, {
      type: 'custom:fluvy-template-card',
      entity: 'person.amelia',
      picture: '/local/amelia.png',
    });
    expect(template).toContain('picture');
    expect(template).not.toContain('show_entity_picture');
  });
});
