// @vitest-environment happy-dom
import type { HomeAssistant, LovelaceCardConfig } from '@fluvy/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cardForm, drawEditor, listTitles, shownNames } from '../shared/fixtures/editor.js';
import {
  effectsListed,
  effectsStyle,
  FluvyLightCard,
  lightHeight,
  lightSections,
  type LightCardConfig,
} from './light-card.js';

if (!customElements.get('fluvy-light-card'))
  customElements.define('fluvy-light-card', FluvyLightCard);

/*
 * A Light card's effects (Discussion #312): off unless asked for; chips for a short list the config names, the one
 * running in a dropdown for the rest, either as asked; the one running marked, a choice waking the lamp in it; the
 * declared height its config's; a light out of reach keeping them, still, and one without effects drawing none. A file
 * of its own: the effects' chunk must not have been fetched before the first card that shows them.
 */

const config = (more: Record<string, unknown> = {}): LightCardConfig => ({
  type: 'custom:fluvy-light-card',
  entity: 'light.lounge',
  ...more,
});

const HUE = ['off', 'candle', 'fire', 'prism', 'sparkle', 'opal', 'glisten', 'underwater'];
const FAVOURITES = ['candle', { effect: 'fire', name: 'Fireplace' }, 'sparkle', 'prism'];
const STAMP = '2026-12-09T08:00:00+00:00';

/** A house with a Hue lamp in the state given, running `effect`; its effects as given (none: a lamp without). */
const lounge = (
  state: string,
  effect: string | null,
  effects: readonly string[] | null = HUE,
  callService = vi.fn(() => Promise.resolve()),
): HomeAssistant =>
  ({
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24' },
    states: {
      'light.lounge': {
        entity_id: 'light.lounge',
        state,
        attributes: {
          friendly_name: 'Lounge lamp',
          supported_color_modes: ['xy', 'color_temp'],
          brightness: 166,
          ...(effects ? { supported_features: 44, effect_list: effects, effect } : {}),
        },
        last_changed: STAMP,
        last_updated: STAMP,
      },
    },
    entities: {},
    devices: {},
    areas: {},
    localize: (key: string) => key,
    formatEntityState: (s: { state: string }) => s.state,
    callService,
  }) as unknown as HomeAssistant;

type CardElement = FluvyLightCard & { updateComplete: Promise<boolean> };

afterEach(() => {
  document.body.replaceChildren();
});

/** The card drawn for the lamp, its first frame landed. */
async function card(more: Record<string, unknown>, hass: HomeAssistant): Promise<CardElement> {
  const element = document.createElement('fluvy-light-card') as CardElement;
  element.setConfig(config(more));
  element.hass = hass;
  document.body.append(element);
  await vi.waitFor(() => expect(element.hasUpdated).toBe(true));
  await element.updateComplete;
  return element;
}

const chips = (element: CardElement): { label: string; active: boolean; still: boolean }[] =>
  [...element.shadowRoot!.querySelectorAll('.fv-chip')].map((chip) => ({
    label: chip.textContent?.trim() ?? '',
    active: chip.classList.contains('is-active'),
    still: chip.getAttribute('aria-disabled') === 'true' || chip.hasAttribute('disabled'),
  }));
const dropdown = (element: CardElement): HTMLButtonElement | null =>
  element.shadowRoot!.querySelector('.lt-effect');

describe('the effects a config asks for', () => {
  it('are off by default, on where asked or named among its own order, never on the compact card', () => {
    expect(lightSections(config())).not.toContain('effects');
    expect(lightSections(config({ effects: FAVOURITES }))).not.toContain('effects');
    expect(lightSections(config({ show_effects: true }))).toContain('effects');
    expect(lightSections(config({ sections: ['head', 'effects', 'brightness'] }))).toEqual([
      'head',
      'effects',
      'brightness',
    ]);
    expect(
      lightSections(config({ sections: ['head', 'effects'], show_effects: false })),
    ).not.toContain('effects');
    expect(lightSections(config({ show_effects: true, variant: 'compact' }))).not.toContain(
      'effects',
    );
  });

  it('read a list of names and of named effects, leaving out what names none', () => {
    expect(
      effectsListed(config({ effects: ['candle', { effect: 'fire', name: 'Fireplace' }, {}, 4] })),
    ).toEqual([{ effect: 'candle' }, { effect: 'fire', name: 'Fireplace' }]);
    expect(effectsListed(config())).toEqual([]);
  });

  it('are chips for six or fewer listed on a whole card, else the dropdown, unless the config says', () => {
    expect(effectsStyle(config({ effects: FAVOURITES }))).toBe('full');
    expect(effectsStyle(config())).toBe('dropdown');
    expect(effectsStyle(config({ effects: HUE.slice(1) }))).toBe('dropdown');
    // half a section keeps them to one row, as its quick colours
    expect(effectsStyle(config({ effects: FAVOURITES, grid_options: { columns: 6 } }))).toBe(
      'dropdown',
    );
    expect(effectsStyle(config({ effects_style: 'chips' }))).toBe('chips');
    expect(effectsStyle(config({ effects: FAVOURITES, effects_style: 'dropdown' }))).toBe(
      'dropdown',
    );
    expect(effectsStyle(config({ effects: FAVOURITES, effects_style: 'auto' }))).toBe('full');
  });

  it('declare their label and their rows: one for the dropdown, as many as the chips take, none for a lamp without', () => {
    const base = lightHeight(config());
    // the label (20), 8, a row of 44, and the 16 over them
    expect(lightHeight(config({ show_effects: true }))).toBe(base + 16 + 72);
    expect(lightHeight(config({ show_effects: true, effects: ['candle', 'opal'] }))).toBe(
      base + 16 + 72,
    );
    expect(lightHeight(config({ show_effects: true, effects: FAVOURITES }))).toBe(
      base + 16 + 72 + 44,
    );
    const house = { colour: true, temperature: true, dimmable: true };
    expect(lightHeight(config({ show_effects: true }), { ...house, effects: [] })).toBe(base);
    expect(lightHeight(config({ show_effects: true }), { ...house, effects: HUE })).toBe(
      base + 16 + 72,
    );
  });
});

describe('the effects drawn', () => {
  it('stand as chips in the config’s order and names, the one running marked, its first frame with them', async () => {
    const element = await card({ show_effects: true, effects: FAVOURITES }, lounge('on', 'candle'));
    expect(chips(element)).toEqual([
      { label: 'Candle', active: true, still: false },
      { label: 'Fireplace', active: false, still: false },
      { label: 'Sparkle', active: false, still: false },
      { label: 'Prism', active: false, still: false },
    ]);
  });

  it('turn the lamp on in the effect chosen, shown at once', async () => {
    const callService = vi.fn(() => Promise.resolve());
    const element = await card(
      { show_effects: true, effects: FAVOURITES },
      lounge('off', 'off', HUE, callService),
    );
    element.shadowRoot!.querySelectorAll<HTMLButtonElement>('.fv-chip')[1]!.click();
    expect(callService).toHaveBeenCalledWith(
      'light',
      'turn_on',
      { effect: 'fire' },
      { entity_id: 'light.lounge' },
    );
    await element.updateComplete;
    expect(chips(element)[1]?.active).toBe(true);
  });

  it('mark one running that the list leaves out among them, still', async () => {
    const element = await card(
      { show_effects: true, effects: ['candle', 'fire'] },
      lounge('on', 'opal'),
    );
    expect(chips(element)).toEqual([
      { label: 'Opal', active: true, still: true },
      { label: 'Candle', active: false, still: false },
      { label: 'Fire', active: false, still: false },
    ]);
  });

  it('offer every effect the lamp lists through the one running, its words', async () => {
    const element = await card({ show_effects: true }, lounge('on', 'candle'));
    expect(dropdown(element)?.textContent?.trim()).toBe('Candle');
    expect(dropdown(element)?.disabled).toBe(false);
    const menu = element.shadowRoot!.querySelector('fluvy-select');
    expect(menu?.options.map((option) => option.value)).toEqual(HUE);
  });

  it('keep their place out of reach, still, the dropdown saying "—"', async () => {
    const listed = await card(
      { show_effects: true, effects: FAVOURITES },
      lounge('unavailable', null),
    );
    expect(chips(listed).map((chip) => chip.still)).toEqual([true, true, true, true]);
    expect(chips(listed).some((chip) => chip.active)).toBe(false);
    const every = await card({ show_effects: true }, lounge('unavailable', null));
    expect(dropdown(every)?.disabled).toBe(true);
    expect(dropdown(every)?.textContent?.trim()).toBe('—');
  });

  it('are none for a lamp without effects', async () => {
    const element = await card({ show_effects: true }, lounge('on', null, null));
    expect(dropdown(element)).toBeNull();
    expect(chips(element)).toEqual([]);
    expect(element.shadowRoot!.textContent).not.toContain('light.effect');
  });
});

describe('the effects in the editor', () => {
  const shown = async (
    hass: HomeAssistant,
    more: Record<string, unknown> = {},
  ): Promise<{ fields: string[]; lists: string[] }> => {
    const editor = await FluvyLightCard.getConfigElement();
    (editor as HTMLElement & { hass: HomeAssistant }).hass = hass;
    const drawnEditor = await drawEditor(editor, config(more) as LovelaceCardConfig);
    return { fields: shownNames(cardForm(drawnEditor).schema), lists: listTitles(drawnEditor) };
  };

  it('offer the switch where the lamp has effects, how and their list once shown', async () => {
    const off = await shown(lounge('on', 'candle'));
    expect(off.fields).toContain('show_effects');
    expect(off.fields).not.toContain('effects_style');
    expect(off.lists).not.toContain('Effects');
    const on = await shown(lounge('on', 'candle'), { show_effects: true });
    expect(on.fields).toContain('effects_style');
    expect(on.lists).toContain('Effects');
  });

  it('offer nothing of them for a lamp without', async () => {
    const { fields, lists } = await shown(lounge('on', null, null), { show_effects: true });
    expect(fields).not.toContain('show_effects');
    expect(fields).not.toContain('effects_style');
    expect(lists).not.toContain('Effects');
  });
});
