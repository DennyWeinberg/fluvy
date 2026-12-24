import { strings, type LovelaceConfigForm } from '@fluvy/core';
import { PERIODS } from '../energy-model/period.js';
import {
  COLLECTION_LABEL,
  collectionChoices,
  collectionField,
  collectionHelper,
  following,
} from '../energy/collection-field.js';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  editorLabels,
  entityField,
  fieldRow,
  headSection,
  iconField,
  nameField,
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
import { LADDERS } from '../shared/units.js';
import { DEFAULT_MAX, type EnergySankeyCardConfig } from './sankey-card.js';

/** The Where it went card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('energy-sankey');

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
export const keys = configKeys<EnergySankeyCardConfig>()([
  'title',
  'subtitle',
  'period',
  'show_period',
  'collection_key',
  'devices',
  'max_devices',
  'unit',
  'decimals',
]);
export const lists: readonly RowsListSpec[] = [
  {
    key: 'devices',
    title: 'energy-sankey.editor_devices',
    domains: ['sensor'],
    keys: ['entity', 'name', 'parent'],
    schema: [entityField(['sensor']), nameField(), entityField(['sensor'], 'parent', false)],
    computeLabel: editorLabels(s, { parent: 'editor_parent' }).computeLabel,
  },
];
export const defaults: EditorDefaults = () => ({
  period: 'day',
  show_period: true,
  collection_key: '',
  max_devices: DEFAULT_MAX,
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
      // its period, or a date picker to follow
      fieldRow(selectField('period', PERIODS), collectionField()),
      headSection(
        headFields(),
        ownTextField('subtitle'),
        // the chips under it while no date picker is followed
        onlyWhen((data) => !following(data), boolField('show_period')),
      ),
      showsSection(numberField('max_devices', 1, 20), numberFields({ units: LADDERS.energy })),
      appearanceSection(...colourFields()),
      actionFields({ icon: true, many: true }),
    ],
    ...editorLabels(
      s,
      { period: 'editor_period', max_devices: 'editor_max_devices' },
      { show_period: 'energy-flow.editor_show_period', ...COLLECTION_LABEL },
    ),
    computeHelper: collectionHelper,
  };
}
