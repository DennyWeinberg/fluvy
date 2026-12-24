import { strings, type LovelaceConfigForm } from '@fluvy/core';
import {
  COLLECTION_LABEL,
  collectionChoices,
  collectionField,
  collectionHelper,
  following,
  periodic,
} from '../energy/collection-field.js';
import { SOURCE_KEYS } from '../energy-model/sources.js';
import { WATT_LADDERS } from '../energy/power.js';
import { kindField, MEASURE_WORDS, measureFields } from '../energy/sources-editor.js';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  accentField,
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  editorLabels,
  fieldRow,
  headSection,
  iconField,
  NUMBER_DEFAULTS,
  numberField,
  numberFields,
  onlyWhen,
  selectField,
  headFields,
  showsSection,
  textField,
  ownTextField,
} from '../shared/form.js';
import type { EditorChoices, EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { BALANCE_PERIODS, type EnergyBalanceCardConfig } from './balance-card.js';

/** The Energy balance card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('energy-balance');
const f = strings('energy-flow');

/** What a balance reads of a source: how its power is read, its name and colour, when it rests. */
const BALANCE_SOURCE_KEYS = SOURCE_KEYS.filter((key) =>
  ['type', 'power', 'phases', 'import', 'export', 'invert', 'name', 'color', 'threshold'].includes(
    key,
  ),
);

/** A balance of many sensors has no entity of its own: its head's icon, tone and colour, and its actions on the head. */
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
export const keys = configKeys<EnergyBalanceCardConfig>()([
  'title',
  'subtitle',
  'sources',
  'period',
  'show_period',
  'collection_key',
  'show_phases',
  'show_cost',
  'unit',
  'decimals',
]);
export const lists: readonly RowsListSpec[] = [
  {
    key: 'sources',
    title: 'energy-flow.editor_sources',
    idKey: 'type',
    picker: kindField(),
    keys: BALANCE_SOURCE_KEYS,
    schema: [
      kindField(),
      ...measureFields(),
      fieldRow(textField('name'), accentField('color', { item: 'own' })),
      numberField('threshold', 0, 10000, 1),
    ],
    computeLabel: editorLabels(f, MEASURE_WORDS).computeLabel,
  },
];

export const defaults: EditorDefaults = () => ({
  period: 'live',
  show_period: true,
  collection_key: '',
  show_phases: true,
  show_cost: true,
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
      // what it shows, now or over a period; over a period, a date picker to follow
      fieldRow(selectField('period', BALANCE_PERIODS), onlyWhen(periodic, collectionField())),
      headSection(
        headFields({ badge: true }),
        ownTextField('subtitle'),
        // the chips under it while no date picker is followed
        onlyWhen((data) => !following(data), boolField('show_period')),
      ),
      showsSection(
        fieldRow(boolField('show_phases'), boolField('show_cost')),
        numberFields({ units: WATT_LADDERS }),
      ),
      appearanceSection(...colourFields()),
      actionFields({ icon: true, many: true }),
    ],
    ...editorLabels(
      s,
      { show_phases: 'editor_show_phases', show_cost: 'editor_show_cost' },
      {
        period: 'energy-flow.editor_period',
        show_period: 'energy-flow.editor_show_period',
        ...COLLECTION_LABEL,
      },
    ),
    computeHelper: collectionHelper,
  };
}
