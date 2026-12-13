import { strings, type HaFormSchemaItem, type LovelaceConfigForm } from '@fluvy/core';
import { COLLECTION_PREFIX } from '../energy-model/collection.js';
import {
  COLLECTION_LABEL,
  collectionChoices,
  collectionField,
  collectionHelper,
} from '../energy/collection-field.js';
import type { BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  appearanceSection,
  boolField,
  colourFields,
  editorLabels,
  editorLanguage,
  editorWord,
  fieldRow,
  onlyWhen,
  orderedField,
  showsSection,
} from '../shared/form.js';
import type { EditorChoices, EditorDefaults } from '../shared/rows-editor.js';
import { PERIOD_KEYS } from './picker.js';
import { periodWord, type EnergyPeriodCardConfig } from './energy-period-card.js';

/** The Energy period card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const p = strings('energy-period-card');

export const base: readonly BaseKey[] = [
  'tone',
  'color',
  'card_color',
  'card_opacity',
  'card_border',
  'card_blur',
  'stretch',
  'exact_colors',
  'unavailable',
];
export const keys = configKeys<EnergyPeriodCardConfig>()([
  'collection_key',
  'variant',
  'periods',
  'show_today',
  'show_compare',
]);
/** The dashboard's own key, unwritten: the picker the strip makes when none is named. */
export const defaults: EditorDefaults = (_config, hass) => ({
  collection_key: hass?.panelUrl ? `${COLLECTION_PREFIX}${hass.panelUrl}` : '',
  variant: 'row',
  periods: [...PERIOD_KEYS],
  show_today: true,
  show_compare: false,
});
export const choices: EditorChoices = (_config, hass) => ({
  collection_key: collectionChoices(hass),
});
export function getConfigForm(): LovelaceConfigForm {
  const language = editorLanguage();
  const notCompact = (data: Readonly<Record<string, unknown>>): boolean =>
    data['variant'] !== 'compact';
  const variant: HaFormSchemaItem = {
    name: 'variant',
    selector: {
      select: {
        mode: 'dropdown',
        options: [
          { value: 'row', label: editorWord('option.row') },
          { value: 'compact', label: editorWord('option.compact') },
          { value: 'stacked', label: p(language, 'variant_stacked') },
          { value: 'bar', label: p(language, 'variant_bar') },
        ],
      },
    },
  };
  return {
    schema: [
      fieldRow(variant, collectionField()),
      showsSection(
        orderedField(
          'periods',
          PERIOD_KEYS.map((value) => ({ value, label: periodWord(language, value) })),
        ),
        fieldRow(
          onlyWhen(notCompact, boolField('show_today')),
          onlyWhen(notCompact, boolField('show_compare')),
        ),
      ),
      appearanceSection(...colourFields()),
    ],
    ...editorLabels(
      p,
      {
        periods: 'editor_periods',
        show_today: 'editor_show_today',
        show_compare: 'editor_show_compare',
      },
      COLLECTION_LABEL,
    ),
    computeHelper: collectionHelper,
  };
}
