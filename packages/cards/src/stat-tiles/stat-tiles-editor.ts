import { strings as words, type LovelaceConfigForm } from '@fluvy/core';
import { HEAD_BASE, type BaseKey } from '../shared/base.js';
import {
  accentField,
  actionFields,
  appearanceSection,
  bandTintField,
  boolField,
  colourFields,
  editorLabels,
  emptyFields,
  entitiesField,
  entityField,
  fieldRow,
  holdsDevice,
  iconField,
  idsOnly,
  listsHoldThresholds,
  nameField,
  nameIconFields,
  namesField,
  NUMBER_DEFAULTS,
  numberFields,
  onlyWhen,
  selectField,
  headFields,
  headSection,
  showsSection,
  TEMPERATURE_BASE,
  textField,
  thresholdsField,
  toneField,
  ownTextField,
} from '../shared/form.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { configKeys } from '../shared/config.js';
import { EMPTY_KEYS } from '../shared/lists.js';
import type { StatTilesCardConfig, StatTilesVariant } from './stat-tiles-card.js';

/** The stat tiles card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const strings = words('stat-tiles');

const VARIANTS: readonly StatTilesVariant[] = ['full', 'compact'];

const COLUMNS = ['auto', '2', '3'] as const;

/** A card with a headline value of its own: the base of a card of one entity, and how its tiles and rows are named. */
export const base: readonly BaseKey[] = [...HEAD_BASE, 'names', ...TEMPERATURE_BASE];

export const keys = configKeys<StatTilesCardConfig>()([
  'title',
  'subtitle',
  'variant',
  'columns',
  'badge_entity',
  'badge_label',
  'tiles',
  'rows',
  'unit',
  'decimals',
  'tint',
  ...EMPTY_KEYS,
]);

export const lists: readonly RowsListSpec[] = [
  {
    key: 'tiles',
    title: 'editor.tiles',
    keys: [
      'entity',
      'name',
      'icon',
      'tone',
      'highlight',
      'unit',
      'decimals',
      'thresholds',
      'tap_action',
      'hold_action',
      'double_tap_action',
    ],
    schema: [
      entityField(),
      nameIconFields(),
      fieldRow(toneField(), boolField('highlight')),
      numberFields(),
      // a tile's figure and glyph past a threshold take its colour (1.22, #204)
      thresholdsField(),
      actionFields({ hold: 'none' }),
    ],
  },
  {
    key: 'rows',
    title: 'editor.rows',
    keys: [
      'entity',
      'name',
      'icon',
      'secondary',
      'tone',
      'color',
      'thresholds',
      'tap_action',
      'hold_action',
      'double_tap_action',
    ],
    schema: [
      entityField(),
      nameIconFields(),
      textField('secondary'),
      fieldRow(toneField(), accentField('color', { item: 'own' })),
      thresholdsField(),
      actionFields(),
    ],
  },
];

/** Two a row in full; compact tiles take three when they fit. */
export const defaults: EditorDefaults = (config) => ({
  variant: 'full',
  columns: config.variant === 'compact' ? 'auto' : '2',
  tint: 'off',
  ...NUMBER_DEFAULTS,
});

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entitiesField('tiles', undefined, true),
      fieldRow(textField('title'), iconField()),
      fieldRow(selectField('variant', VARIANTS), selectField('columns', COLUMNS)),
      headSection(
        headFields(),
        ownTextField('subtitle'),
        fieldRow({ name: 'badge_entity', selector: { entity: {} } }, textField('badge_label')),
      ),
      showsSection(
        // the large figure over the tiles, and the rows under them
        fieldRow(entityField(undefined, 'entity', false), nameField()),
        entitiesField('rows'),
        // how the tiles and the rows that say no name are named
        onlyWhen(
          (data, hass) =>
            holdsDevice('tiles', 'entities')(data, hass) || holdsDevice('rows')(data, hass),
          namesField(),
        ),
        numberFields(),
        emptyFields(),
      ),
      appearanceSection(
        ...colourFields({ degrees: 'named' }),
        // a tile past a threshold fills in its colour, where a tile names one
        bandTintField(listsHoldThresholds('tiles')),
      ),
      actionFields({ icon: true }),
    ],
    ...idsOnly('tiles', 'rows'),
    ...editorLabels(
      strings,
      { tiles: 'tiles', rows: 'rows', badge_entity: 'badge_entity', badge_label: 'badge_label' },
      {},
    ),
  };
}
