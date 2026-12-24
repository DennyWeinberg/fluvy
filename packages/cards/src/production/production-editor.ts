import { strings as words, type LovelaceConfigForm } from '@fluvy/core';
import { chartDefaultsFor, chartSection } from '../chart/engine/fields.js';
import type { ChartCaps } from '../shared/chart-config.js';
import {
  COLLECTION_LABEL,
  collectionChoices,
  collectionField,
  collectionHelper,
} from '../energy/collection-field.js';
import { BADGE_BASE } from '../shared/base.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  choiceField,
  colourFields,
  editorLabels,
  entityField,
  fieldRow,
  hasLadder,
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
  unitChoicesOf,
  ownTextField,
} from '../shared/form.js';
import type { EditorChoices, EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { configKeys } from '../shared/config.js';
import {
  ARRAYS_CAPS,
  DAY_CAPS,
  dayIn,
  FORECAST_CAPS,
  type Day,
  type ProductionCardConfig,
} from './production-card.js';

/** The Production card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const strings = words('production');

/** Whether a field acts on the day a form holds: a field of today's meter has nothing to do on a forecast day. */
const onDay =
  (...days: readonly Day[]) =>
  (data: Readonly<Record<string, unknown>>): boolean =>
    days.includes(dayIn(data));

/** The most days ahead a card may be capped to: two weeks. */
const MAX_DAYS = 14;

const capsIn = (data: Readonly<Record<string, unknown>>): ChartCaps =>
  dayIn(data) !== 'today'
    ? FORECAST_CAPS
    : Array.isArray(data['arrays']) && data['arrays'].length
      ? ARRAYS_CAPS
      : DAY_CAPS;

export const base = BADGE_BASE;
export const keys = configKeys<ProductionCardConfig>()([
  'subtitle',
  'forecast_entity',
  'show_forecast',
  'peak_entity',
  'show_peak',
  'variant',
  'arrays',
  'collection_key',
  'day',
  'days',
  'badge',
  'unit',
  'decimals',
  'chart',
  'highlight',
  'show_now',
  'animate',
]);
export const lists: readonly RowsListSpec[] = [
  {
    key: 'arrays',
    title: 'production.editor_arrays',
    domains: ['sensor'],
    keys: ['entity', 'name'],
    schema: [entityField(['sensor']), nameField()],
  },
];

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = (config) => ({
  variant: 'full',
  day: 'today',
  badge: 'day',
  show_forecast: true,
  show_peak: true,
  collection_key: '',
  ...NUMBER_DEFAULTS,
  ...chartDefaultsFor(config, capsIn(config)),
});
/** The date pickers on the dashboard, for the key; the units the editor offers are the meter's class's. */
export const choices: EditorChoices = (config, hass) => ({
  collection_key: collectionChoices(hass),
  ...unitChoicesOf(config, hass),
});
export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entityField(['sensor']),
      fieldRow(nameField(), iconField()),
      selectField('variant', ['full', 'compact']),
      // the day it shows: today (a date picker to follow), tomorrow, or the days ahead (how many)
      fieldRow(
        choiceField('day', [
          ['today', 'common.today'],
          ['tomorrow', 'common.tomorrow'],
          ['ahead', 'editor.days'],
        ]),
        onlyWhen(onDay('ahead'), numberField('days', 2, MAX_DAYS)),
        onlyWhen(onDay('today'), collectionField()),
      ),
      headSection(
        headFields({ badge: true }),
        ownTextField('subtitle'),
        // the badge compares the day, or a held hour, with today's forecast: nothing to choose without one
        onlyWhen(
          (data) => onDay('today')(data) && data['show_forecast'] !== false,
          choiceField('badge', [
            ['day', 'production.badge_day'],
            ['hour', 'production.badge_hour'],
          ]),
        ),
      ),
      // a forecast day reads no meter: its peak sensor and its forecast's switch have nothing to do
      showsSection(
        fieldRow(
          { name: 'forecast_entity', selector: { entity: { domain: ['sensor'] } } },
          onlyWhen(onDay('today'), {
            name: 'peak_entity',
            selector: { entity: { domain: ['sensor'] } },
          }),
        ),
        fieldRow(onlyWhen(onDay('today'), boolField('show_forecast')), boolField('show_peak')),
        numberFields({ when: hasLadder }),
      ),
      // the day's bars, the arrays' stacks, or a forecast day's
      chartSection([DAY_CAPS, ARRAYS_CAPS, FORECAST_CAPS], capsIn),
      appearanceSection(...colourFields()),
      actionFields({ icon: true }),
    ],
    ...editorLabels(
      strings,
      { forecast_entity: 'forecast_entity', peak_entity: 'peak_entity' },
      {
        ...COLLECTION_LABEL,
        day: 'energy-flow.editor_period',
        days: 'editor.days',
        badge: 'energy-flow.editor_badge',
      },
    ),
    computeHelper: collectionHelper,
  };
}
