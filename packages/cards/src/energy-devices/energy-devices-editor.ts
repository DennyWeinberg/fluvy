import { strings, type LovelaceConfigForm } from '@fluvy/core';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import {
  accentField,
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  editorLabels,
  entitiesField,
  entityField,
  fieldRow,
  formLabels,
  headSection,
  iconField,
  nameIconFields,
  NUMBER_DEFAULTS,
  numberField,
  numberFields,
  onlyWhen,
  headFields,
  selectField,
  showsSection,
  textField,
  toneField,
  ownTextField,
} from '../shared/form.js';
import { PERIODS } from '../energy-model/period.js';
import {
  COLLECTION_LABEL,
  collectionChoices,
  collectionField,
  collectionHelper,
  following,
} from '../energy/collection-field.js';
import { WATT_LADDERS } from '../energy/power.js';
import type { EditorChoices, EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { configKeys } from '../shared/config.js';
import { askedPeriod, type EnergyDevicesCardConfig } from './energy-devices-card.js';

/** The Energy devices card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('energy-devices');

/** The editor's config reads a period: what the chips and a date picker act on. */
const overPeriod = (data: Readonly<Record<string, unknown>>): boolean =>
  askedPeriod(data) !== 'live';

/** A list of many sensors has no entity of its own: its head's icon, tone and colour, and its actions on the head. */
export const base: readonly BaseKey[] = [
  'entities',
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
export const keys = configKeys<EnergyDevicesCardConfig>()([
  'title',
  'subtitle',
  'rows',
  'total',
  'sort',
  'max_rows',
  'period',
  'show_period',
  'collection_key',
  'unit',
  'decimals',
]);
export const lists: readonly RowsListSpec[] = [
  {
    key: 'rows',
    alias: 'entities',
    title: 'editor.rows',
    domains: ['sensor'],
    keys: [
      'entity',
      'name',
      'icon',
      'parent',
      'cost_entity',
      'tone',
      'color',
      'unit',
      'decimals',
      'tap_action',
      'hold_action',
      'double_tap_action',
    ],
    schema: [
      entityField(['sensor']),
      nameIconFields(),
      fieldRow(
        entityField(['sensor'], 'parent', false),
        entityField(['sensor'], 'cost_entity', false),
      ),
      fieldRow(toneField(), accentField('color', { item: 'own' })),
      numberFields({ units: WATT_LADDERS }),
      actionFields(),
    ],
    computeLabel: formLabels({
      cost_entity: 'energy.cost',
      parent: 'energy-devices.editor_parent',
    }).computeLabel,
  },
];

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = (config) => ({
  sort: true,
  period: askedPeriod(config),
  show_period: false,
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
      showsSection(
        entitiesField('entities', ['sensor']),
        // what the rows read, now or over a period with its chips (#324); over a period, a date picker to follow
        fieldRow(
          selectField('period', ['live', ...PERIODS]),
          onlyWhen((data) => overPeriod(data) && !following(data), boolField('show_period')),
        ),
        fieldRow(entityField(['sensor'], 'total', false), onlyWhen(overPeriod, collectionField())),
        fieldRow(boolField('sort'), numberField('max_rows', 1, 20)),
        numberFields({ units: WATT_LADDERS }),
      ),
      appearanceSection(...colourFields()),
      actionFields({ icon: true, many: true }),
    ],
    ...editorLabels(
      s,
      { sort: 'editor_sort', total: 'editor_total' },
      {
        max_rows: 'editor.max_rows',
        period: 'energy-flow.editor_period',
        show_period: 'energy-flow.editor_show_period',
        ...COLLECTION_LABEL,
      },
    ),
    computeHelper: collectionHelper,
  };
}
