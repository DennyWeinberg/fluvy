import { strings, type LovelaceConfigForm } from '@fluvy/core';
import {
  COLLECTION_LABEL,
  collectionChoices,
  collectionField,
  collectionHelper,
} from '../energy/collection-field.js';
import { WATT_LADDERS } from '../energy/power.js';
import { MEASURE_WORDS, measureFields } from '../energy/sources-editor.js';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  actionFields,
  appearanceSection,
  colourFields,
  editorLabels,
  entitiesField,
  entityField,
  fieldRow,
  headSection,
  iconField,
  listed,
  nameField,
  NUMBER_DEFAULTS,
  numberFields,
  onlyWhen,
  headFields,
  showsSection,
  textField,
  ownTextField,
} from '../shared/form.js';
import type { EditorChoices, EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import type { GridCardConfig } from './grid-card.js';

/** The Grid card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const g = strings('grid');

/** A meter of several sensors has no entity of its own: its head's icon, tone and colour, and its actions on the head. */
export const base: readonly BaseKey[] = [
  'icon',
  'tone',
  'color',
  'card_color',
  'card_opacity',
  'card_border',
  'card_blur',
  'stretch',
  'exact_colors',
  'unavailable',
  ...ACTIONS_BASE,
  'show_icon',
  'name_lines',
  'show_badge',
  ...ICON_ACTIONS_BASE,
];
export const keys = configKeys<GridCardConfig>()([
  'title',
  'subtitle',
  'power',
  'phases',
  'import',
  'export',
  'invert',
  'voltages',
  'price',
  'readouts',
  'collection_key',
  'unit',
  'decimals',
]);
export const lists: readonly RowsListSpec[] = [
  {
    key: 'readouts',
    title: 'editor.rows',
    domains: ['sensor'],
    keys: ['entity', 'name', 'unit', 'decimals'],
    schema: [entityField(['sensor']), nameField(), numberFields({ units: WATT_LADDERS })],
  },
];

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({
  invert: false,
  collection_key: '',
  ...NUMBER_DEFAULTS,
});
/** The date pickers on the dashboard, for the key. */
export const choices: EditorChoices = (_config, hass) => ({
  collection_key: collectionChoices(hass),
});
export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      fieldRow(textField('title'), iconField()),
      headSection(headFields({ badge: true }), ownTextField('subtitle')),
      // its power (the Energy dashboard's grid where none is named), its voltages, its price, its totals
      showsSection(
        ...measureFields(),
        entitiesField('voltages', ['sensor']),
        entityField(['sensor'], 'price', false),
        entitiesField('readouts', ['sensor']),
        // the Energy dashboard's totals (no readouts of its own) can follow a date picker
        onlyWhen((data) => !listed(data, 'readouts').length, collectionField()),
        numberFields({ units: WATT_LADDERS }),
      ),
      appearanceSection(...colourFields()),
      actionFields({ icon: true }),
    ],
    ...editorLabels(
      g,
      { voltages: 'editor_voltages', price: 'editor_price', readouts: 'editor_readouts' },
      {
        ...Object.fromEntries(
          Object.entries(MEASURE_WORDS).map(
            ([key, word]) => [key, `energy-flow.${word}` as const] as const,
          ),
        ),
        ...COLLECTION_LABEL,
      },
    ),
    computeHelper: collectionHelper,
  };
}
