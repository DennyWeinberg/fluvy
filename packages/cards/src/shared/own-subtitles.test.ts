// @vitest-environment happy-dom
import type { HaFormSchemaItem, HomeAssistant, LovelaceCardConfig } from '@fluvy/core';
import { describe, expect, it } from 'vitest';
import { catalogue } from '../index.js';
import type { Card, CardEditor } from './base.js';
import { hass as house } from './fixtures/house.js';
import { holdsOwn } from './form.js';

/*
 * The line under a card's title is "your own words, an entity's state or a template", as every card's docs say
 * (`subtitle`): every card whose editor offers the line reads it as `Card.ownText` does — a template rendered by Home
 * Assistant and kept live (a blank line until it answers), an entity's id the house has said as its state, any other
 * words as written — and its editor's field says so (`ownTextField`). Each card is drawn from its own stub in a house of
 * every kind of thing.
 */

const CATALOGUE = await catalogue();

type CardClass = typeof Card & {
  getStubConfig?(hass: unknown, entities: readonly string[]): LovelaceCardConfig;
};
type CardElement = HTMLElement & {
  setConfig(config: LovelaceCardConfig): void;
  hass: HomeAssistant;
  updateComplete: Promise<boolean>;
};

/** The Chart card reads its line so in a change of its own (#397). */
const APART = new Set(['fluvy-chart-card']);

/**
 * What a card draws its line from where its stub alone does not draw it, and where its line stands when it is not the
 * head's (a section title's words beside it, a scene's under its name).
 */
const LAYOUT: Readonly<Record<string, Record<string, unknown>>> = {
  'fluvy-alerts-card': { variant: 'rows' },
  'fluvy-entities-card': { title: 'Kitchen' },
  'fluvy-heading-card': { title: 'Kitchen' },
  'fluvy-web-card': { url: '/web/radar.html' },
};
const LINE: Readonly<Record<string, string>> = {
  'fluvy-heading-card': '.hm-section__text',
  'fluvy-scene-card': '.fv-scene .fv-row__sub',
};

/** Every field a schema shows, through its grids (a group held under a key of its own is that key's). */
const fields = (schema: readonly HaFormSchemaItem[]): HaFormSchemaItem[] =>
  schema.flatMap((item) =>
    item.schema && !holdsOwn(item) ? fields(item.schema) : item.name ? [item] : [],
  );

/** Every card whose editor offers its line, with its editor's field for it. */
const LINED = (
  await Promise.all(
    CATALOGUE.map(async ([tag, element]) => {
      const card = element as unknown as CardClass;
      const editor: CardEditor = await card.editor();
      const field = fields(editor.getConfigForm?.().schema ?? []).find(
        (item) => item.name === 'subtitle',
      );
      return field && !APART.has(tag) ? [{ tag, card, field }] : [];
    }),
  )
).flat();

/** One `render_template` subscription: what it asked, where to answer, whether the card let it go. */
interface Open {
  readonly template: unknown;
  readonly answer: (event: unknown) => void;
  released: boolean;
}

/** The house, its templates answered by the test; nothing else it is asked is ever answered, as on a slow house. */
function templated(): { hass: HomeAssistant; open: Open[] } {
  const open: Open[] = [];
  const connection = {
    ...house.connection,
    subscribeMessage: (answer: (event: unknown) => void, message: Record<string, unknown>) => {
      if (message['type'] !== 'render_template') return new Promise(() => undefined);
      const entry: Open = { template: message['template'], answer, released: false };
      open.push(entry);
      return Promise.resolve(() => {
        entry.released = true;
      });
    },
  };
  return { hass: { ...house, connection } as unknown as HomeAssistant, open };
}

const settled = async (element: CardElement): Promise<void> => {
  await element.updateComplete;
  await new Promise((resolve) => setTimeout(resolve, 0));
  await element.updateComplete;
};

/** The card drawn 360 wide from its own stub, its layout's keys and `subtitle` over it, in `hass`. */
async function drawn(
  tag: string,
  card: CardClass,
  subtitle: string,
  hass: HomeAssistant = house,
): Promise<CardElement> {
  const element = document.createElement(tag) as CardElement;
  element.setConfig({
    ...card.getStubConfig?.(hass, Object.keys(hass.states)),
    type: `custom:${tag}`,
    ...LAYOUT[tag],
    subtitle,
  });
  element.hass = hass;
  (element as unknown as { width: number }).width = 360;
  document.body.append(element);
  await settled(element);
  return element;
}

/** What the card's line says (its first, where a card draws a head and a line of its own under the title). */
const line = (element: CardElement, tag: string): string | undefined =>
  element.shadowRoot!.querySelector(LINE[tag] ?? '.fv-card__sub')?.textContent?.trim();

const TEMPLATE = "{{ states('sensor.living_temperature') }} °C";

describe('the line under the title: your own words, an entity’s state or a template', () => {
  it('is offered by the cards it is promised on', () => {
    // a guard on the sweep itself: it walks the cards that hold the line, which the docs promise on each
    expect(LINED.map(({ tag }) => tag)).toEqual(
      expect.arrayContaining([
        'fluvy-history-bars-card',
        'fluvy-stat-tiles-card',
        'fluvy-bars-card',
        'fluvy-items-card',
        'fluvy-heading-card',
        'fluvy-web-card',
      ]),
    );
  });

  it.each(LINED)('$tag: its editor says the line takes an entity or a template', ({ field }) => {
    expect(field.helper).toBe('editor.own_text_helper');
  });

  it.each(LINED)('$tag: says the person’s words as they are written', async ({ tag, card }) => {
    const element = await drawn(tag, card, 'South roof');
    expect(line(element, tag)).toMatch(/^South roof/);
    // a word that only looks like an entity's id, which the house has none of
    const named = await drawn(tag, card, 'sensor.x');
    expect(line(named, tag)).toMatch(/^sensor\.x/);
    element.remove();
    named.remove();
  });

  it.each(LINED)('$tag: says an entity’s state, again as it changes', async ({ tag, card }) => {
    const element = await drawn(tag, card, 'sensor.living_humidity');
    // as Home Assistant says it (this house's `formatEntityState` says the state alone)
    expect(line(element, tag)).toMatch(/^48(\b|$)/);
    const humidity = house.states['sensor.living_humidity']!;
    element.hass = {
      ...house,
      states: { ...house.states, 'sensor.living_humidity': { ...humidity, state: '51' } },
    };
    await settled(element);
    expect(line(element, tag)).toMatch(/^51(\b|$)/);
    element.remove();
  });

  it.each(LINED)(
    '$tag: renders a template live, never the template itself',
    async ({ tag, card }) => {
      const { hass, open } = templated();
      const element = await drawn(tag, card, TEMPLATE, hass);
      expect(element.shadowRoot!.textContent).not.toContain('{{');
      const asked = open.filter((entry) => entry.template === TEMPLATE);
      expect(asked).toHaveLength(1);
      asked[0]!.answer({ result: '21.4 °C' });
      await settled(element);
      expect(line(element, tag)).toMatch(/^21\.4 °C/);
      asked[0]!.answer({ result: '21.6 °C' });
      await settled(element);
      expect(line(element, tag)).toMatch(/^21\.6 °C/);
      // one subscription while the card is on the page, let go as it leaves
      expect(open.filter((entry) => entry.template === TEMPLATE)).toHaveLength(1);
      element.remove();
      expect(asked[0]!.released).toBe(true);
    },
  );
});
