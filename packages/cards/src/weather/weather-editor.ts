import { strings, type LovelaceConfigForm } from '@fluvy/core';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import {
  accentField,
  actionFields,
  appearanceSection,
  boolField,
  cardSurfaceFields,
  TEMPERATURE_BASE,
  temperatureField,
  unavailableField,
  editorLabels,
  entityField,
  fieldRow,
  iconField,
  nameField,
  numberField,
  onlyWhen,
  outsideField,
  selectField,
  headFields,
  headSection,
  showsSection,
} from '../shared/form.js';
import type { EditorDefaults } from '../shared/rows-editor.js';
import { configKeys } from '../shared/config.js';
import { forecastModeOf } from '../weather-family.js';
import {
  MAX_HOUR_STEP,
  namesItself,
  showsHours,
  type WeatherCardConfig,
  type WeatherVariant,
} from './weather-card.js';

/** The Weather card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('weather');
const VARIANTS: readonly WeatherVariant[] = ['full', 'compact'];

/** The hero's icon is the condition, tinted by the day: of the base it honours the entity, name, icon, colour and actions. */
export const base: readonly BaseKey[] = [
  'entity',
  'name',
  'icon',
  'color',
  'card_color',
  'card_opacity',
  'card_border',
  'card_blur',
  'stretch',
  'exact_colors',
  'unavailable',
  ...TEMPERATURE_BASE,
  ...ACTIONS_BASE,
  'show_icon',
  'name_lines',
  ...ICON_ACTIONS_BASE,
];
export const keys = configKeys<WeatherCardConfig>()([
  'variant',
  'forecast',
  'days',
  'show_forecast',
  'show_name',
  'hourly_step',
  'temperature_entity',
]);

export const defaults: EditorDefaults = () => ({
  forecast: 'daily',
  show_forecast: true,
  show_name: true,
  variant: 'full',
});
export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entityField(['weather']),
      // the temperature outside from a sensor of its own, where the weather's is not the house's (#325)
      outsideField(),
      fieldRow(onlyWhen(namesItself, nameField()), iconField()),
      selectField('variant', VARIANTS),
      headSection(boolField('show_name'), headFields()),
      // the forecast: which, how many days, and every how many hours where it reads hours
      showsSection(
        fieldRow(boolField('show_forecast'), selectField('forecast', ['daily', 'hourly', 'both'])),
        fieldRow(
          numberField('days', 1, 10),
          onlyWhen(
            (data) => showsHours(forecastModeOf(data)),
            numberField('hourly_step', 1, MAX_HOUR_STEP),
          ),
        ),
      ),
      appearanceSection(
        accentField(),
        accentField('card_color', { none: true }),
        ...cardSurfaceFields(),
        fieldRow(unavailableField(), temperatureField()),
      ),
      actionFields({ icon: true }),
    ],
    ...editorLabels(
      s,
      { forecast: 'editor.forecast' },
      { entity: 'editor.weather', days: 'editor.days' },
    ),
  };
}
