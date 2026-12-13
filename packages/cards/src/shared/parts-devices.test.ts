// @vitest-environment happy-dom
import type { HomeAssistant } from '@fluvy/core';
import { afterEach, describe, expect, it } from 'vitest';
import { thermostatHeight, thermostatSections } from '../climate-family.js';
import { coverHeight, coverSections } from '../cover-family.js';
import { mediaHeight, mediaSections } from '../media-family.js';
import { cardsDefined } from '../index.js';
import { fanHeight, fanSections } from '../fan/fan-card.js';
import { FluvyHumidityCard, humiditySections } from '../humidity/humidity-card.js';
import { lightHeight, lightSections } from '../light/light-card.js';
import { cardForm, drawEditor, shownNames } from './fixtures/editor.js';
import { choices as coverChoices } from '../cover/cover-editor.js';
import { choices as lightChoices } from '../light/light-editor.js';

// the lazy families land with the index: their tags are defined before a card is made
await cardsDefined();

/*
 * The Thermostat, Cover, Fan, Light, Media and Humidity cards' parts in an order of the person's own, their own keys
 * and their small icons (#284): left out, the cards of 1.26 with the keys under their controls and the rounds at their
 * foot; named, their parts in their order and the height their sum, from the config alone; a part that leans on
 * another drawn whole where it stands alone; and their editors' list of parts, which no mini player offers.
 */

const STAMP = '2026-11-28T08:00:00Z';
const entity = (id: string, state: string, attributes: Record<string, unknown> = {}) => ({
  entity_id: id,
  state,
  attributes,
  last_changed: STAMP,
  last_updated: STAMP,
});
const hass = {
  language: 'en',
  locale: { language: 'en', number_format: 'language', time_format: '24' },
  config: { unit_system: { temperature: '°C', length: 'km' } },
  states: Object.fromEntries(
    [
      entity('climate.living', 'heat', {
        friendly_name: 'Living room',
        hvac_modes: ['off', 'heat', 'auto'],
        temperature: 21,
        current_temperature: 20.4,
        preset_modes: ['eco', 'comfort'],
        preset_mode: 'eco',
        min_temp: 7,
        max_temp: 30,
      }),
      // OPEN · CLOSE · SET_POSITION · STOP · the tilt's four
      entity('cover.blind', 'open', {
        friendly_name: 'Blind',
        supported_features: 255,
        current_position: 60,
        current_tilt_position: 50,
      }),
      // SET_SPEED · OSCILLATE · DIRECTION · PRESET_MODE · TURN_OFF · TURN_ON
      entity('fan.bedroom', 'on', {
        friendly_name: 'Bedroom fan',
        supported_features: 63,
        percentage: 66,
        oscillating: true,
        direction: 'forward',
        preset_modes: ['normal', 'sleep'],
        preset_mode: 'normal',
      }),
      entity('light.kitchen', 'on', {
        friendly_name: 'Kitchen',
        supported_color_modes: ['color_temp'],
        color_mode: 'color_temp',
        brightness: 180,
        color_temp_kelvin: 3000,
      }),
      entity('light.landing', 'off', {
        friendly_name: 'Landing',
        supported_color_modes: ['color_temp'],
      }),
      entity('media_player.lounge', 'playing', {
        friendly_name: 'Lounge',
        media_title: 'Salut d’amour',
        media_duration: 302,
        media_position: 118,
        media_position_updated_at: STAMP,
        volume_level: 0.4,
        source: 'Radio',
        source_list: ['Radio', 'TV'],
        // PAUSE · SEEK · VOLUME_SET · VOLUME_MUTE · PREVIOUS · NEXT · SELECT_SOURCE · PLAY
        supported_features: 1 + 2 + 4 + 8 + 16 + 32 + 2048 + 16384,
      }),
      entity('sensor.bathroom', '64', {
        friendly_name: 'Bathroom',
        unit_of_measurement: '%',
        device_class: 'humidity',
      }),
      entity('fan.extractor', 'on', { friendly_name: 'Extractor' }),
      entity('light.porch', 'on', { friendly_name: 'Porch', supported_color_modes: ['onoff'] }),
      // OPEN_TILT · CLOSE_TILT · SET_TILT_POSITION: slats alone
      entity('cover.slats', 'open', { friendly_name: 'Slats', supported_features: 16 + 32 + 128 }),
      entity('script.boost', 'off', { friendly_name: 'Boost' }),
      entity('binary_sensor.window', 'off', { friendly_name: 'Window', device_class: 'window' }),
    ].map((one) => [one.entity_id, one]),
  ),
  entities: {},
  devices: {},
  areas: {},
  localize: (key: string) => key,
  formatEntityState: (s: { state: string }) => s.state,
  callService: () => Promise.resolve(),
  callWS: () => Promise.resolve(null),
  callApi: () => Promise.resolve([]),
} as unknown as HomeAssistant;

type CardElement = HTMLElement & {
  setConfig(config: Record<string, unknown>): void;
  hass: HomeAssistant;
  width: number;
  updateComplete: Promise<boolean>;
};

async function draw(tag: string, config: Record<string, unknown>) {
  const card = document.createElement(tag) as CardElement;
  card.setConfig({ type: `custom:${tag}`, ...config });
  card.hass = hass;
  card.width = 360;
  document.body.append(card);
  await card.updateComplete;
  await card.updateComplete;
  return card;
}
const article = (card: CardElement): HTMLElement => card.shadowRoot!.querySelector('article')!;
/** The card's parts, in order: its article's children by their first class. */
const anatomy = (card: CardElement): string[] =>
  [...article(card).children].map((el) => el.className.split(' ')[0] ?? '');

/** What every card adds where it names them: two keys, two rounds. */
const OWN = { buttons: ['script.boost', 'fan.extractor'], quick_actions: ['binary_sensor.window'] };

afterEach(() => document.body.replaceChildren());

describe('left out, each card is the one it was, its keys under its controls and its rounds at its foot', () => {
  it.each([
    ['fluvy-thermostat-card', { entity: 'climate.living' }],
    ['fluvy-cover-card', { entity: 'cover.blind' }],
    ['fluvy-fan-card', { entity: 'fan.bedroom' }],
    ['fluvy-light-card', { entity: 'light.kitchen' }],
    ['fluvy-media-card', { entity: 'media_player.lounge' }],
    ['fluvy-humidity-card', { entity: 'sensor.bathroom' }],
  ])('%s', async (tag, config) => {
    const before = anatomy(await draw(tag, config));
    document.body.replaceChildren();
    const card = await draw(tag, { ...config, ...OWN });
    expect(anatomy(card)).toEqual([...before, 'vh-controls', 'vh-quick']);
    expect(article(card).classList.contains('is-ordered')).toBe(false);
  });
});

describe('named, their parts in their order, the height their sum whatever it is', () => {
  it('the Thermostat card: its modes over its dial', async () => {
    const config = { entity: 'climate.living', ...OWN };
    const card = await draw('fluvy-thermostat-card', {
      ...config,
      sections: ['quick_actions', 'modes', 'target', 'head', 'buttons'],
    });
    expect(anatomy(card)).toEqual([
      'vh-quick',
      'fv-label',
      'fv-options',
      'cl-dial-row',
      'fv-card__head',
      'vh-controls',
    ]);
    expect(article(card).classList.contains('is-ordered')).toBe(true);
    const own = { type: 'custom:fluvy-thermostat-card', ...config };
    expect(thermostatHeight({ ...own, sections: [...thermostatSections(own)].reverse() })).toBe(
      thermostatHeight(own),
    );
    // its target alone: the dial with its stepper at the card's 20
    expect(thermostatHeight({ ...own, sections: ['target'] })).toBe(20 + 256 + 20);
  });

  it('the Cover card: its favourites first, its tilt’s presets under their label away from the tilt', async () => {
    const config = {
      entity: 'cover.blind',
      favorites: [{ name: 'Morning', position: 70 }],
      tilt_presets: [0, 50, 100],
    };
    const card = await draw('fluvy-cover-card', {
      ...config,
      sections: ['favorites', 'head', 'tilt_presets', 'position', 'controls'],
    });
    expect(anatomy(card)).toEqual([
      'fv-label',
      'fv-chips',
      'fv-card__head',
      'cv-presets',
      'dv-cover',
      'fv-actions',
    ]);
    // away from the tilt, its presets say what they set
    expect(article(card).querySelector('.cv-presets .fv-label')).not.toBeNull();
    const own = { type: 'custom:fluvy-cover-card', ...config };
    expect(coverHeight({ ...own, sections: [...coverSections(own)].reverse() }, 255)).toBe(
      coverHeight(own, 255),
    );
    // a cover with no position draws its tilt over its commands where it names none
    expect(coverSections(own, false).slice(0, 3)).toEqual(['head', 'tilt', 'controls']);
    // the compact card: its head, its commands and what the person adds
    expect(
      coverSections({
        ...own,
        ...OWN,
        variant: 'compact',
        sections: ['favorites', 'buttons', 'controls'],
      }),
    ).toEqual(['buttons', 'controls']);
  });

  it('the Fan card: its direction over its speed, its rows apart and together', async () => {
    const config = { entity: 'fan.bedroom' };
    const card = await draw('fluvy-fan-card', {
      ...config,
      sections: ['head', 'direction', 'speed', 'oscillation'],
    });
    expect(anatomy(card).filter((part) => part === 'dv-rows')).toHaveLength(2);
    // following one another, one list as it always was
    document.body.replaceChildren();
    const together = await draw('fluvy-fan-card', {
      ...config,
      sections: ['oscillation', 'direction', 'head'],
    });
    expect(anatomy(together)).toEqual(['dv-rows', 'fv-card__head']);
    expect(article(together).querySelector('.dv-rows')!.children).toHaveLength(2);
    const own = { type: 'custom:fluvy-fan-card', ...config };
    expect(fanHeight({ ...own, sections: ['oscillation', 'direction', 'head'] })).toBe(
      20 + 120 + 16 + 44 + 20,
    );
    expect(fanHeight({ ...own, sections: ['direction', 'head', 'oscillation'] })).toBe(
      20 + 60 + 16 + 44 + 16 + 60 + 20,
    );
    expect(
      fanSections({ ...own, variant: 'compact', sections: ['presets', 'speed', 'head'] }),
    ).toEqual(['speed', 'head']);
  });

  it('the Light card: its temperature over its brightness, the fold of a light shown while on in one piece', async () => {
    const card = await draw('fluvy-light-card', {
      entity: 'light.kitchen',
      sections: ['color', 'head', 'brightness'],
    });
    // the temperature's label, its ruler and its words, then the head, then the level over its ruler and its words
    expect(anatomy(card)).toEqual([
      'fv-label',
      '',
      'fv-ruler-labels',
      'fv-card__head',
      'sl-value',
      'sl-bubble-row',
      '',
      'fv-ruler-labels',
    ]);
    const own = { type: 'custom:fluvy-light-card', entity: 'light.kitchen' };
    expect(lightHeight({ ...own, sections: ['brightness', 'head'] })).toBe(20 + 168 + 16 + 44 + 20);
    // the compact card: no colour, no quick colours, no rows
    expect(
      lightSections({
        ...own,
        variant: 'compact',
        rows: ['a.b'],
        sections: ['colors', 'rows', 'brightness'],
      }),
    ).toEqual(['brightness']);
    // shown while on (#124): the brightness and its colour that follow one another fold as one, where they stand; the
    // card declares its head while off
    document.body.replaceChildren();
    const folded = await draw('fluvy-light-card', {
      entity: 'light.landing',
      show_brightness: 'when_on',
      sections: ['brightness', 'color', 'head'],
    });
    expect(anatomy(folded)).toEqual(['sl-fold', 'fv-card__head']);
    expect(
      lightHeight({ ...own, show_brightness: 'when_on', sections: ['brightness', 'head'] }),
    ).toBe(20 + 44 + 20);
    // apart, each its own fold
    document.body.replaceChildren();
    const apart = await draw('fluvy-light-card', {
      entity: 'light.landing',
      show_brightness: 'when_on',
      sections: ['brightness', 'head', 'color'],
    });
    expect(anatomy(apart)).toEqual(['sl-fold', 'fv-card__head', 'sl-fold']);
  });

  it('the Media card: its sources over its transport; the mini row its own', async () => {
    const config = { entity: 'media_player.lounge' };
    const card = await draw('fluvy-media-card', {
      ...config,
      sections: ['sources', 'head', 'transport'],
    });
    expect(anatomy(card)[2]).toBe('md-now');
    const own = { type: 'custom:fluvy-media-card', ...config };
    expect(mediaHeight({ ...own, sections: ['volume', 'head'] })).toBe(20 + 72 + 16 + 80 + 20);
    // the hero's art keeps its own 24 over it, wherever it stands
    expect(mediaHeight({ ...own, variant: 'hero', sections: ['seek', 'head'] })).toBe(
      20 + 60 + 316 + 20,
    );
    expect(mediaHeight({ ...own, variant: 'mini', sections: ['volume'] })).toBe(76);
    expect(mediaSections({ ...own, show_volume: false })).not.toContain('volume');
  });

  it('the Humidity card: its trend first', async () => {
    const config = { entity: 'sensor.bathroom', humidifier_entity: 'fan.extractor' };
    const card = await draw('fluvy-humidity-card', {
      ...config,
      sections: ['trend', 'head', 'value'],
    });
    expect(anatomy(card)).toEqual(['so-rows', 'fv-card__head', 'so-top']);
    const own = { type: 'custom:fluvy-humidity-card', ...config };
    expect(
      FluvyHumidityCard.layoutHeight({ ...own, sections: [...humiditySections(own)].reverse() }),
    ).toBe(20 + 120 + 16 + 64 + 16 + 64 + 16 + 44 + 20);
    expect(humiditySections({ ...own, sections: ['humidifier', 'band'] })).toEqual([
      'humidifier',
      'band',
    ]);
  });
});

describe('their editors', () => {
  it.each([
    ['fluvy-thermostat-card', { entity: 'climate.living' }, 'show_presets'],
    ['fluvy-cover-card', { entity: 'cover.blind' }, 'show_tilt'],
    ['fluvy-fan-card', { entity: 'fan.bedroom' }, 'show_presets'],
    ['fluvy-light-card', { entity: 'light.kitchen' }, 'show_rows'],
    ['fluvy-media-card', { entity: 'media_player.lounge' }, 'show_volume'],
    ['fluvy-humidity-card', { entity: 'sensor.bathroom' }, 'show_trend'],
  ])(
    '%s offers its parts, a part’s switch stepping aside once they are ordered',
    async (tag, config, own) => {
      const ctor = customElements.get(tag) as unknown as {
        getConfigElement(): Promise<HTMLElement>;
      };
      const editor = async (more: Record<string, unknown>) =>
        drawEditor(await ctor.getConfigElement(), { type: `custom:${tag}`, ...config, ...more });
      const shown = shownNames(cardForm(await editor({})).schema);
      expect(shown).toEqual(expect.arrayContaining(['sections', own]));
      expect(shownNames(cardForm(await editor({ sections: ['head'] })).schema)).not.toContain(own);
    },
  );

  it('offers a light the parts its bulb draws, a cover those it moves', () => {
    const offered = (choices: typeof lightChoices, entity: string) =>
      choices({ type: 'x', entity }, hass)['sections']?.map(({ value }) => value);
    // a white bulb has no quick colours; one that only switches, its head (the keys and the rounds once listed)
    expect(offered(lightChoices, 'light.kitchen')).toEqual(['head', 'brightness', 'color']);
    expect(offered(lightChoices, 'light.porch')).toEqual(['head']);
    // slats alone: no position
    expect(offered(coverChoices, 'cover.slats')).toEqual(['head', 'controls', 'tilt', 'favorites']);
    expect(offered(coverChoices, 'cover.blind')).toContain('position');
  });

  it('the mini player offers no parts, nor keys of its own', async () => {
    const ctor = customElements.get('fluvy-media-card') as unknown as {
      getConfigElement(): Promise<HTMLElement>;
    };
    const element = await drawEditor(await ctor.getConfigElement(), {
      type: 'custom:fluvy-media-card',
      entity: 'media_player.lounge',
      variant: 'mini',
    });
    expect(shownNames(cardForm(element).schema)).not.toContain('sections');
  });
});
