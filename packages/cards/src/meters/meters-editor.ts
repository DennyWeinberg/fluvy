import { strings, type LovelaceConfigForm } from '@fluvy/core';
import {
  COLLECTION_LABEL,
  collectionChoices,
  collectionField,
  collectionHelper,
} from '../energy/collection-field.js';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  actionFields,
  appearanceSection,
  colourFields,
  editorLabels,
  entityField,
  fieldRow,
  headSection,
  iconField,
  nameIconFields,
  NUMBER_DEFAULTS,
  numberField,
  numberFields,
  selectField,
  headFields,
  showsSection,
  textField,
  ownTextField,
} from '../shared/form.js';
import type { EditorChoices, EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { LADDERS } from '../shared/units.js';
import { METER_KINDS } from './today.js';
import { METERS_VARIANTS, type MetersCardConfig } from './meters-card.js';

/** The Water & gas card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('meters');

/** A card of several sensors has no entity of its own: its head's icon, tone and colour, and its actions on the head. */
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
  ...ICON_ACTIONS_BASE,
];
export const keys = configKeys<MetersCardConfig>()([
  'title',
  'subtitle',
  'meters',
  'rows',
  'variant',
  'collection_key',
  'unit',
  'decimals',
]);
export const lists: readonly RowsListSpec[] = [
  {
    key: 'meters',
    title: 'meters.editor_meters',
    domains: ['sensor'],
    keys: ['entity', 'rate', 'typical', 'name', 'icon', 'kind', 'unit', 'decimals'],
    schema: [
      entityField(['sensor']),
      fieldRow(entityField(['sensor'], 'rate', false), numberField('typical', 0, 1_000_000, 0.1)),
      nameIconFields(),
      selectField('kind', METER_KINDS),
      numberFields({ units: LADDERS.volume }),
    ],
    computeLabel: editorLabels(s, {
      rate: 'editor_rate',
      typical: 'editor_typical',
      kind: 'editor_kind',
    }).computeLabel,
  },
  {
    key: 'rows',
    title: 'meters.editor_rows',
    domains: ['binary_sensor', 'sensor', 'valve', 'switch', 'input_boolean'],
    keys: ['entity', 'name', 'icon'],
    schema: [
      entityField(['binary_sensor', 'sensor', 'valve', 'switch', 'input_boolean']),
      nameIconFields(),
    ],
  },
];

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({
  variant: 'full',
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
      // its layout, and a date picker to follow
      fieldRow(selectField('variant', METERS_VARIANTS), collectionField()),
      headSection(headFields(), ownTextField('subtitle')),
      showsSection(numberFields({ units: LADDERS.volume })),
      appearanceSection(...colourFields()),
      actionFields({ icon: true }),
    ],
    ...editorLabels(s, {}, COLLECTION_LABEL),
    computeHelper: collectionHelper,
  };
}
