import { strings, type HaFormSchemaItem, type LovelaceConfigForm } from '@fluvy/core';
import { chartDefaultsFor, chartSection, seriesColourField } from '../chart/engine/fields.js';
import { usagePlot } from '../energy-family.js';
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
  editorLanguage,
  editorWord,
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
  unitChoices,
  ownTextField,
} from '../shared/form.js';
import type {
  EditorChoices,
  EditorDefaults,
  FormHelper,
  RowsListSpec,
} from '../shared/rows-editor.js';
import { LADDERS } from '../shared/units.js';
import { CHARTED, USAGE_KINDS, type UsageMode } from './series.js';
import {
  CAPS,
  capsIn,
  charting,
  PERIODS,
  STRIP_CAPS,
  VARIANTS,
  type EnergyUsageCardConfig,
} from './energy-usage-card.js';

/** The Energy usage card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const u = strings('energy-usage');
const flow = strings('energy-flow');
const periodCard = strings('energy-period-card');
const meters = strings('meters');

const MODES: readonly UsageMode[] = ['usage', 'flows'];

/** A source's kind, among the three an Energy dashboard meters, in the flow's words: the list's add picker. */
const KIND_FIELD: HaFormSchemaItem = {
  name: 'type',
  selector: {
    select: {
      mode: 'dropdown',
      options: USAGE_KINDS.map((value) => ({
        value,
        label: editorWord(`energy-flow.kind_${value}`),
      })),
    },
  },
};

/** A source's editor fields: its kind, its name and colour, and whether it is drawn. */
const SOURCE_FIELDS: HaFormSchemaItem[] = [
  KIND_FIELD,
  fieldRow(textField('name'), seriesColourField('energy-usage.editor_color_helper')),
  boolField('show'),
];

/** A meter's statistic: a sensor's, or one an integration imports (Home Assistant's statistic picker offers both). */
const METER_FIELD: HaFormSchemaItem = { name: 'entity', selector: { statistic: {} } };

/** Whether the editor's config charts the house's electricity (`charting`), or its water or its gas. */
const electric = (data: Readonly<Record<string, unknown>>): boolean => charting(data) === 'energy';
const metered = (data: Readonly<Record<string, unknown>>): boolean => !electric(data);

/** Under the mode, what the chosen one draws; under the date picker's key and the period, what they do. */
const usageHelper: FormHelper = (schema, localize, data) =>
  schema.name === 'mode'
    ? u(editorLanguage(), data?.['mode'] === 'flows' ? 'editor_mode_flows' : 'editor_mode_usage')
    : collectionHelper(schema, localize, data);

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
export const keys = configKeys<EnergyUsageCardConfig>()([
  'kind',
  'title',
  'subtitle',
  'variant',
  'mode',
  'plot_height',
  'period',
  'show_period',
  'collection_key',
  'sources',
  'meters',
  'max_sources',
  'show_returns',
  'show_legend',
  'compare',
  'chart',
  'show_grid',
  'show_axis',
  'animate',
  'unit',
  'decimals',
]);
export const lists: readonly RowsListSpec[] = [
  {
    key: 'sources',
    title: 'energy-usage.editor_sources',
    idKey: 'type',
    picker: KIND_FIELD,
    keys: ['type', 'show', 'name', 'color'],
    schema: SOURCE_FIELDS,
    computeLabel: editorLabels(flow, { type: 'editor_type', show: 'editor_show' }).computeLabel,
    when: electric,
  },
  {
    key: 'meters',
    title: 'energy-usage.editor_meters',
    picker: METER_FIELD,
    keys: ['entity', 'name', 'color'],
    schema: [
      METER_FIELD,
      fieldRow(nameField(), seriesColourField('energy-usage.editor_shade_helper')),
    ],
    when: metered,
  },
];
export const defaults: EditorDefaults = (config) => ({
  kind: 'energy',
  variant: 'full',
  mode: 'usage',
  plot_height: usagePlot(config),
  period: 'day',
  show_period: true,
  collection_key: '',
  max_sources: 6,
  show_returns: true,
  show_legend: true,
  compare: false,
  ...chartDefaultsFor(config, CAPS),
  ...NUMBER_DEFAULTS,
});
/** The date pickers on the dashboard, for the key; the units of what the card charts. */
export const choices: EditorChoices = (config, hass) => ({
  collection_key: collectionChoices(hass),
  unit: unitChoices(
    {
      energy: LADDERS.energy,
      water: LADDERS.volume,
      gas: [...LADDERS.volume, ...LADDERS.energy],
    }[charting(config)],
  ),
});
export function getConfigForm(): LovelaceConfigForm {
  const language = editorLanguage();
  const full = (data: Readonly<Record<string, unknown>>): boolean =>
    (data['variant'] ?? 'full') === 'full';
  const own = (data: Readonly<Record<string, unknown>>): boolean => !following(data);
  // what it charts, first: a choice of its kind's words, as the editor's other choices are
  const kind: HaFormSchemaItem = {
    name: 'kind',
    selector: {
      select: {
        mode: 'dropdown',
        options: CHARTED.map((value) => ({
          value,
          label:
            value === 'energy' ? u(language, 'kind_energy') : meters(language, `kind_${value}`),
        })),
      },
    },
  };
  const period: HaFormSchemaItem = {
    name: 'period',
    selector: {
      select: {
        mode: 'dropdown',
        options: PERIODS.map((value) => ({
          value,
          label:
            value === 'year' ? periodCard(language, 'chip_year') : editorWord(`option.${value}`),
        })),
      },
    },
  };
  return {
    schema: [
      kind,
      fieldRow(textField('title'), iconField()),
      // its layout, and the plot's height where the layout has a scale
      fieldRow(
        selectField('variant', VARIANTS),
        onlyWhen((data) => data['variant'] !== 'mini', numberField('plot_height', 48, 480, 4)),
      ),
      // its period, or a date picker to follow
      fieldRow(period, collectionField()),
      headSection(
        headFields({ badge: true }),
        ownTextField('subtitle'),
        // the chips under it while no date picker is followed
        onlyWhen((data) => own(data) && full(data), boolField('show_period')),
      ),
      showsSection(
        // what the columns stand for (the electricity's)
        onlyWhen(electric, selectField('mode', MODES)),
        fieldRow(
          onlyWhen(electric, boolField('show_returns')),
          onlyWhen(full, boolField('show_legend')),
        ),
        // the period before, while none is followed
        fieldRow(onlyWhen(own, boolField('compare')), numberField('max_sources', 2, 6)),
        numberFields({ units: ['Wh', 'kWh', 'MWh'] }),
      ),
      chartSection([CAPS, STRIP_CAPS], capsIn),
      appearanceSection(...colourFields()),
      actionFields({ icon: true, many: true }),
    ],
    ...editorLabels(
      u,
      {
        kind: 'editor_kind',
        mode: 'editor_mode',
        plot_height: 'editor_plot_height',
        max_sources: 'editor_max_sources',
        show_returns: 'editor_show_returns',
        show_legend: 'editor_show_legend',
        show_period: 'editor_show_period',
        compare: 'editor_compare',
      },
      {
        period: 'energy-sankey.editor_period',
        ...COLLECTION_LABEL,
      },
    ),
    computeHelper: usageHelper,
  };
}
