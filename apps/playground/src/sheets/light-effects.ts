// its chunk lands the first time a sheet opens: the playground defines the sheets from their module
import '../../../../packages/cards/src/details/open.js';
import '../editor-card.js';
import type { StateSeed } from '../hass.js';
import type { SheetSpec } from '../scenes.js';

/*
 * A Light card's effects (Discussion #312): a Hue lamp in the lounge whose four favourite effects stand as chips under
 * its quick colours, Candle running, one of them named its owner's way ("Fireplace" for Hue's `fire`); the same lamp
 * offering every effect it lists through the dropdown; a TV's light strip of thirty effects, its rainbow running;
 * content-sized chips; half a section; a dining lamp out of reach that keeps its effects, still; and the lamp's sheet.
 * Light and dark are the page's (`&mode=dark`).
 */

const LIGHT = 'custom:fluvy-light-card';

/** A light's `supported_features`: its effects (4), a flash (8) and a transition (32), as Hue's say. */
const HUE_FEATURES = 4 | 8 | 32;

/** The effects a Hue lamp lists, Home Assistant's `off` first. */
const HUE_EFFECTS = [
  'off',
  'candle',
  'fire',
  'prism',
  'sparkle',
  'opal',
  'glisten',
  'underwater',
  'cosmos',
  'sunbeam',
  'enchant',
];

/** A light strip's, as WLED names them. */
const STRIP_EFFECTS = [
  'Solid',
  'Blink',
  'Breathe',
  'Wipe',
  'Fade',
  'Rainbow',
  'Colorloop',
  'Scan',
  'Dissolve',
  'Sparkle',
  'Strobe',
  'Chase',
  'Running',
  'Twinkle',
  'Fireworks',
  'Fire 2012',
  'Candle',
  'Aurora',
  'Ocean',
  'Lake',
  'Meteor',
  'Ripple',
  'Pride 2015',
  'Pacifica',
  'Sunrise',
  'Plasma',
  'Halloween',
  'Christmas',
  'Lighthouse',
  'Starburst',
];

/** A colour bulb lit a candle's amber, Candle running. */
const HUE = {
  supported_color_modes: ['xy', 'color_temp'],
  color_mode: 'xy',
  brightness: 166,
  rgb_color: [255, 147, 41],
  hs_color: [30, 84],
  min_color_temp_kelvin: 2000,
  max_color_temp_kelvin: 6535,
  supported_features: HUE_FEATURES,
  effect_list: HUE_EFFECTS,
};

/** The lamp's favourites, Hue's `fire` named its owner's way. */
const FAVOURITES = ['candle', { effect: 'fire', name: 'Fireplace' }, 'sparkle', 'prism'];

const STATES: readonly StateSeed[] = [
  ['light.le_lounge', 'on', { friendly_name: 'Lounge lamp', ...HUE, effect: 'candle' }],
  [
    'light.le_strip',
    'on',
    {
      friendly_name: 'TV backlight',
      supported_color_modes: ['rgb'],
      color_mode: 'rgb',
      brightness: 204,
      rgb_color: [89, 132, 255],
      hs_color: [224, 65],
      supported_features: 4 | 32,
      effect_list: STRIP_EFFECTS,
      effect: 'Rainbow',
    },
  ],
  // out of reach, Home Assistant keeps what it takes: its modes and its effects
  [
    'light.le_dining',
    'unavailable',
    {
      friendly_name: 'Dining table',
      supported_color_modes: ['xy', 'color_temp'],
      supported_features: HUE_FEATURES,
      effect_list: HUE_EFFECTS,
    },
  ],
];

export const sheet: SheetSpec = {
  states: STATES,
  frames: [
    {
      title: 'Effects · four favourites as chips, Candle running (D#312)',
      cards: [{ type: LIGHT, entity: 'light.le_lounge', show_effects: true, effects: FAVOURITES }],
    },
    {
      title: 'Effects · every effect the lamp lists, in a dropdown (D#312)',
      cards: [{ type: LIGHT, entity: 'light.le_lounge', show_effects: true }],
    },
    {
      title: 'Effects · a light strip’s thirty, its rainbow running (D#312)',
      cards: [{ type: LIGHT, entity: 'light.le_strip', show_effects: true, show_color: false }],
    },
    {
      title: 'Effects · content-sized chips (D#312)',
      cards: [
        {
          type: LIGHT,
          entity: 'light.le_lounge',
          show_effects: true,
          effects: [
            'candle',
            'fire',
            'sparkle',
            'prism',
            'opal',
            'glisten',
            'underwater',
            'cosmos',
          ],
          effects_style: 'chips',
        },
      ],
    },
    {
      title: 'Effects · in a place of their own, under the head (D#312)',
      cards: [
        {
          type: LIGHT,
          entity: 'light.le_lounge',
          sections: ['head', 'effects', 'brightness'],
          effects: FAVOURITES,
        },
      ],
    },
    {
      title: 'Effects · half a section (D#312)',
      heights: [152, 172, 211, 266],
      cards: [
        {
          type: LIGHT,
          entity: 'light.le_lounge',
          show_effects: true,
          effects: FAVOURITES,
          cols: 6,
          grid_options: { columns: 6 },
        },
        {
          type: LIGHT,
          entity: 'light.le_strip',
          show_effects: true,
          cols: 6,
          grid_options: { columns: 6 },
        },
      ],
    },
    {
      title: 'Effects · out of reach (D#312)',
      cards: [
        { type: LIGHT, entity: 'light.le_dining', show_effects: true, effects: FAVOURITES },
        { type: LIGHT, entity: 'light.le_dining', show_effects: true },
      ],
    },
    // the editor: the switch and the style where the lamp has effects, their list row by row
    {
      title: 'The editor · effects (D#312)',
      // the "Edit card" dialog's width; Home Assistant's form, not a card of ours to measure
      width: 560,
      measure: false,
      cards: [
        {
          type: 'custom:pg-editor-card',
          card: { type: LIGHT, entity: 'light.le_lounge', show_effects: true, effects: FAVOURITES },
        },
      ],
    },
    {
      title: 'Effects · the lamp’s sheet (D#312)',
      cards: [
        {
          type: 'custom:fluvy-details-light',
          entity: 'light.le_lounge',
          show_history: false,
          _docked: true,
        },
      ],
    },
  ],
};
