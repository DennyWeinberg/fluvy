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
  NUMBER_DEFAULTS,
  numberFields,
  onlyWhen,
  selectField,
  headFields,
  showsSection,
  textField,
  ownTextField,
} from '../shared/form.js';
import type { EditorChoices, EditorDefaults } from '../shared/rows-editor.js';
import type { EnergyScoreCardConfig } from './score-card.js';

/** The Energy score card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('energy-score');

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
export const keys = configKeys<EnergyScoreCardConfig>()([
  'title',
  'subtitle',
  'period',
  'show_period',
  'collection_key',
  'co2',
  'unit',
  'decimals',
]);
export const defaults: EditorDefaults = () => ({
  period: 'day',
  show_period: true,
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
      // its period, or a date picker to follow
      fieldRow(selectField('period', PERIODS), collectionField()),
      headSection(
        headFields(),
        ownTextField('subtitle'),
        // the chips under it while no date picker is followed
        onlyWhen((data) => !following(data), boolField('show_period')),
      ),
      showsSection(entityField(['sensor'], 'co2', false), numberFields({ units: ['kWh', 'MWh'] })),
      appearanceSection(...colourFields()),
      actionFields({ icon: true, many: true }),
    ],
    ...editorLabels(
      s,
      { period: 'editor_period', co2: 'editor_co2' },
      { show_period: 'energy-flow.editor_show_period', ...COLLECTION_LABEL },
    ),
    computeHelper: collectionHelper,
  };
}
