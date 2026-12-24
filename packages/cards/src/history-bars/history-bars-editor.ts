import {
  strings as words,
  type HaFormSchemaItem,
  type HomeAssistant,
  type LovelaceConfigForm,
  type MessageKey,
} from '@fluvy/core';
import { chartDefaultsFor, chartSection } from '../chart/engine/fields.js';
import { PERIODS, type Period } from '../energy-model/period.js';
import {
  fetchRecorded,
  isImported,
  recordedClass,
  type Recorded,
} from '../energy-model/recorded.js';
import { HEAD_BASE, type BaseKey } from '../shared/base.js';
import type { ChartCaps } from '../shared/chart-config.js';
import { configKeys } from '../shared/config.js';
import {
  accentField,
  actionFields,
  appearanceSection,
  boolField,
  byName,
  colourFields,
  editorLabels,
  editorLanguage,
  editorWord,
  entityField,
  fieldRow,
  hasLadder,
  headFields,
  headSection,
  iconField,
  nameField,
  numberField,
  numberFields,
  onlyWhen,
  pickFields,
  selectField,
  showsSection,
  TEMPERATURE_BASE,
  textField,
  unitChoicesOf,
  type FormLabeler,
  ownTextField,
} from '../shared/form.js';
import type { EditorDefaults, FormHelper, RowsListSpec } from '../shared/rows-editor.js';
import {
  additive,
  daysOfMonth,
  defaultStat,
  kindOf,
  meterCycle,
  RANGES,
  RESETS,
  SOURCES,
  STATS,
  windowOf,
  type BarsRange,
  type Reset,
  type Source,
  type Stat,
} from './buckets.js';
import { DEFAULT_FACTS, defaultHead, FACT_KINDS, FACTORS, type FactKind } from './facts.js';
import { BARS_CAPS, MINI_CAPS, type HistoryBarsCardConfig } from './history-bars-card.js';

/** The history bars' editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const strings = words('history-bars');

const capsIn = (data: Readonly<Record<string, unknown>>): ChartCaps =>
  data['variant'] === 'mini' ? MINI_CAPS : BARS_CAPS;

/**
 * The Chart section: the bars' style, or the mini row's sparkline's (the engine's), then what the bars' chart draws
 * beside them, as every chart offers its own there: the figures over them, its scale, its gridlines, its dates.
 */
const chartFields = (): HaFormSchemaItem => {
  const section = chartSection([BARS_CAPS, MINI_CAPS], capsIn);
  return {
    ...section,
    schema: [
      ...(section.schema ?? []),
      fieldRow(boolField('show_values'), boolField('show_axis')),
      fieldRow(boolField('show_grid'), boolField('show_dates')),
    ],
  };
};

/* ---------- the sensors ---------- */

/**
 * A sensor's long-term statistics, or one an integration imports with no entity behind it (`waterkotte:…_monthly`,
 * #274): Home Assistant's statistic picker offers both, and takes an id typed in.
 */
const STATISTIC: HaFormSchemaItem = { name: 'entity', selector: { statistic: {} } };
/** A sensor read from its history (`source: history`), which may keep no statistics: Home Assistant's entity picker. */
const SENSOR = entityField(['sensor'], 'entity', false);
/** Whether the card reads its sensors from their history, where the statistic picker would leave those without any out. */
const fromHistory = (data: Readonly<Record<string, unknown>> | undefined): boolean =>
  data?.['source'] === 'history';
/** A summed sensor's form: the statistic, or the sensor read from its history. */
const PART: readonly HaFormSchemaItem[] = [{ ...STATISTIC, required: true }];
const HISTORY_PART: readonly HaFormSchemaItem[] = [{ ...SENSOR, required: true }];

/** What the recorder has said of the statistics the editor names, by connection (an id it keeps nothing of: null). */
const recorded = new WeakMap<object, Map<string, Recorded | null>>();

/**
 * The state class the card reads a sensor by: its own, or, for a statistic with no entity behind it, what the recorder
 * keeps of it (a sum counts, a mean measures), as the card reads it. The recorder is asked the first time (the card
 * beside the editor asks the same, one question); until it answers an imported statistic reads as a sum, which an
 * integration's meter is.
 */
function stateClassOf(hass: HomeAssistant | undefined, id: string): string | undefined {
  const own = hass?.states?.[id]?.attributes['state_class'];
  if (typeof own === 'string') return own;
  if (!hass || !id || hass.states?.[id]) return undefined;
  const key = (hass.connection as object | undefined) ?? hass;
  const known = recorded.get(key) ?? new Map<string, Recorded | null>();
  recorded.set(key, known);
  if (!known.has(id)) {
    void fetchRecorded(hass, id).then((meta) => known.set(id, meta));
    return isImported(id) ? 'total' : undefined;
  }
  const meta = known.get(id);
  return meta ? recordedClass(meta) : undefined;
}

/* ---------- the facts ---------- */

/** The kinds as a dropdown, each by its word in the editor's language. */
const KIND_OPTIONS = {
  select: {
    mode: 'dropdown' as const,
    options: FACT_KINDS.map((value) => ({
      value,
      label: editorWord(`history-bars.kind_${value}`),
    })),
  },
};

/** The add-picker of a list of facts: a kind. */
const KIND_PICKER: HaFormSchemaItem = { name: 'kind', selector: KIND_OPTIONS };

/** The keys an item may carry, as the editor's contract checks them. */
export const FACT_KEYS = [
  'kind',
  'name',
  'icon',
  'color',
  'unit',
  'decimals',
  'factor',
  'of',
  'template',
  'tap_action',
  'hold_action',
  'double_tap_action',
] as const;

/** Every field a fact may carry, in the order its form shows them. */
export const FACT_FIELDS: HaFormSchemaItem[] = [
  KIND_PICKER,
  fieldRow(textField('name'), iconField()),
  accentField('color', { item: 'own' }),
  fieldRow(textField('unit'), numberField('decimals', 0, 3)),
  numberField('factor', 0, 100_000, 0.001),
  entityField(['sensor'], 'of', false),
  textField('template'),
  actionFields({ tap: null, hold: 'none' }),
];

/** A head readout has no circle: the same fields without the icon and the colour. */
const READOUT_FIELDS: HaFormSchemaItem[] = pickFields(
  FACT_FIELDS,
  byName((name) => name !== 'icon' && name !== 'color'),
);
const READOUT_KEYS = FACT_KEYS.filter((key) => key !== 'icon' && key !== 'color');

/** What each kind is worked out from, beyond the fields every fact has. */
const KIND_FIELDS: Readonly<Record<FactKind, readonly string[]>> = {
  total: [],
  average: [],
  highest: [],
  lowest: [],
  today: [],
  co2: ['factor'],
  trees: ['factor'],
  km: ['factor'],
  money: ['factor'],
  share: ['of'],
  template: ['template'],
};
const ACTIONS = ['tap_action', 'hold_action', 'double_tap_action'];
const EVERY_FACT = new Set(['kind', 'name', 'icon', 'color', 'unit', 'decimals', ...ACTIONS]);
/** A readout has no circle: no icon, no colour. */
const EVERY_READOUT = new Set(['kind', 'name', 'unit', 'decimals', ...ACTIONS]);

const forms = new Map<string, HaFormSchemaItem[]>();

/**
 * The fields one item shows: those every fact has, the kind's own (a factor, the other sensor, the template) and any
 * the item already carries — the same array for the same answer, so its form is not rebuilt on every render.
 */
function schemaFor(
  item: Readonly<Record<string, unknown>>,
  every: ReadonlySet<string>,
  prefix: string,
): readonly HaFormSchemaItem[] {
  const own = KIND_FIELDS[item['kind'] as FactKind] as readonly string[] | undefined;
  const shown = (name: string): boolean =>
    every.has(name) ||
    (own ?? []).includes(name) ||
    (item[name] !== undefined && item[name] !== '' && item[name] !== null);
  const key = `${prefix}:${FACT_KEYS.filter(shown).join(',')}`;
  let form = forms.get(key);
  if (!form) {
    form = pickFields(prefix === 'fact' ? FACT_FIELDS : READOUT_FIELDS, byName(shown));
    forms.set(key, form);
  }
  return form;
}

export const factSchema = (item: Readonly<Record<string, unknown>>): readonly HaFormSchemaItem[] =>
  schemaFor(item, EVERY_FACT, 'fact');

export const readoutSchema = (
  item: Readonly<Record<string, unknown>>,
): readonly HaFormSchemaItem[] => schemaFor(item, EVERY_READOUT, 'readout');

/** The words of a fact's own fields; the shared item words name the rest. */
const OWN_LABELS: Readonly<Record<string, MessageKey>> = {
  kind: 'history-bars.editor_kind',
  unit: 'editor.unit',
  decimals: 'editor.decimals',
  factor: 'history-bars.editor_factor',
  of: 'history-bars.editor_of',
  template: 'history-bars.editor_template',
};
const listLabels: FormLabeler = (schema) => {
  const key = OWN_LABELS[schema.name];
  return key ? editorWord(key) : undefined;
};

/** What is said under a fact's factor, and under its template. */
const listHelpers: FormLabeler = (schema) =>
  schema.name === 'factor'
    ? editorWord('history-bars.editor_factor_help')
    : schema.name === 'template'
      ? editorWord('editor.template_helper')
      : undefined;

/* ---------- the card's own fields ---------- */

/** What a bar may show, each by its word: the shared ones, and "The reading at the end" (`option.state` says "State"). */
const STAT_WORDS: Readonly<Record<Stat, MessageKey>> = {
  change: 'option.change',
  state: 'history-bars.stat_state',
  mean: 'option.mean',
  max: 'option.max',
  min: 'option.min',
};
const RESET_WORDS: Readonly<Record<Reset, MessageKey>> = {
  auto: 'history-bars.reset_auto',
  never: 'history-bars.reset_never',
  day: 'history-bars.reset_day',
  week: 'history-bars.reset_week',
  month: 'history-bars.reset_month',
  year: 'history-bars.reset_year',
};
const SOURCE_WORDS: Readonly<Record<Source, MessageKey>> = {
  auto: 'history-bars.source_auto',
  history: 'history-bars.source_history',
};
const RANGE_WORDS: Readonly<Record<BarsRange, MessageKey>> = {
  rolling: 'history-bars.range_rolling',
  this_month: 'history-bars.this_month',
  this_year: 'history-bars.this_year',
  last_month: 'history-bars.last_month',
  last_year: 'history-bars.last_year',
  year: 'history-bars.range_year',
};

/** The range the editor's card shows (#279): its own, else its last days, weeks or months. */
const rangeOf = (data: Readonly<Record<string, unknown>>): BarsRange =>
  RANGES.includes(data['range'] as BarsRange) ? (data['range'] as BarsRange) : 'rolling';
/** Whether the card shows its last days, weeks or months: what its bars' number, their period and today's bar act on. */
const rolling = (data: Readonly<Record<string, unknown>>): boolean => rangeOf(data) === 'rolling';
/** What a bar is: the card's own period, or its range's (a day of a month, a month of a year). */
const periodOf = (data: Readonly<Record<string, unknown>>, hass?: HomeAssistant): Period =>
  windowOf(hass, new Date(), rangeOf(data), {
    period: PERIODS.includes(data['period'] as Period) ? (data['period'] as Period) : 'day',
    count: 1,
    year: data['year'],
  }).period;

/** A choice of the card's own, each value by its word in the editor's language. */
const wordsField = <V extends string>(
  name: string,
  values: readonly V[],
  wordOf: Readonly<Record<V, MessageKey>>,
): HaFormSchemaItem => ({
  name,
  selector: {
    select: {
      mode: 'dropdown',
      options: values.map((value) => ({ value, label: editorWord(wordOf[value]) })),
    },
  },
});

/**
 * What is said under the card's own fields, from the sensor the editor shows: when it resets reads a utility meter's
 * cycle and flags a `total` without `last_reset` (Home Assistant counts its fall below zero); a reading at the end of a
 * counter (a statistic an integration imports, as the card reads it) says when its bars add up; where it is read from
 * and the unit say what they do.
 */
const formHelpers: FormHelper = (schema, _localize, data, hass) => {
  // an item's form (a fact's own unit) is not the card's: it is told nothing of the card
  if (!data) return undefined;
  const id = typeof data['entity'] === 'string' ? data['entity'] : '';
  const attributes = hass?.states?.[id]?.attributes ?? {};
  const language = editorLanguage();
  switch (schema.name) {
    case 'reset': {
      if (attributes['state_class'] === 'total' && !attributes['last_reset'])
        return strings(language, 'reset_help_total');
      const cycle = meterCycle(hass, attributes);
      return cycle
        ? strings(language, 'reset_help_meter', { cycle: editorWord(RESET_WORDS[cycle]) })
        : strings(language, 'editor_reset_help');
    }
    case 'stat': {
      const period = periodOf(data, hass);
      return data['stat'] === 'state' &&
        kindOf(stateClassOf(hass, id)) === 'counter' &&
        data['reset'] !== period
        ? strings(language, 'stat_help_pair', { cycle: editorWord(RESET_WORDS[period]) })
        : undefined;
    }
    case 'source':
      return strings(language, 'editor_source_help');
    case 'unit':
      return strings(language, 'editor_unit_help');
    default:
      return undefined;
  }
};

/* ---------- the editor's contract ---------- */

/** Its sensor's, and the sensors its bars sum. */
export const base: readonly BaseKey[] = [...HEAD_BASE, 'entities', ...TEMPERATURE_BASE];

export const keys = configKeys<HistoryBarsCardConfig>()([
  'subtitle',
  'range',
  'year',
  'days',
  'period',
  'stat',
  'reset',
  'source',
  'include_today',
  'decimals',
  'unit',
  'negative_color',
  'current_color',
  'variant',
  'show_head',
  'show_values',
  'show_axis',
  'show_grid',
  'show_dates',
  'show_facts',
  'date_format',
  'head',
  'facts',
  'co2_factor',
  'price',
  'chart',
  'highlight',
  'animate',
]);

export const lists: readonly RowsListSpec[] = [
  {
    // each a statistic as the card's own sensor is, or a sensor read from its history
    key: 'entities',
    title: 'history-bars.editor_entities',
    keys: ['entity'],
    schema: PART,
    schemaOf: (_item, card) => (fromHistory(card) ? HISTORY_PART : PART),
    picker: STATISTIC,
    pickerOf: (card) => (fromHistory(card) ? SENSOR : STATISTIC),
  },
  {
    key: 'head',
    title: 'history-bars.editor_head',
    idKey: 'kind',
    picker: KIND_PICKER,
    keys: READOUT_KEYS,
    schema: READOUT_FIELDS,
    schemaOf: readoutSchema,
    computeLabel: listLabels,
    computeHelper: listHelpers,
  },
  {
    key: 'facts',
    title: 'history-bars.editor_facts',
    idKey: 'kind',
    picker: KIND_PICKER,
    keys: FACT_KEYS,
    schema: FACT_FIELDS,
    schemaOf: factSchema,
    computeLabel: listLabels,
    computeHelper: listHelpers,
  },
];

/**
 * What the editor shows where the config says nothing: what the card does then, by its sensor as the card reads it (a
 * statistic an integration imports, by what the recorder keeps of it).
 */
export const defaults: EditorDefaults = (config, hass) => {
  const entity = typeof config['entity'] === 'string' ? config['entity'] : '';
  const stat = defaultStat(stateClassOf(hass, entity));
  // the head the card draws: by the stat and the reset it reads with, as given or by default
  const shown = STATS.includes(config['stat'] as Stat) ? (config['stat'] as Stat) : stat;
  const resets = RESETS.includes(config['reset'] as Reset) ? (config['reset'] as Reset) : 'auto';
  const period = periodOf(config, hass);
  return {
    variant: 'full',
    range: 'rolling',
    period: 'day',
    days: 7,
    stat,
    reset: 'auto',
    source: 'auto',
    include_today: false,
    decimals: '1',
    unit: 'auto',
    // a month's days by their number alone ("3"), every other bar by its date or its month
    date_format: daysOfMonth(rangeOf(config)) ? 'short' : 'date',
    show_head: true,
    show_values: true,
    show_axis: true,
    show_grid: true,
    show_dates: true,
    show_facts: true,
    co2_factor: FACTORS.co2,
    head: defaultHead(shown, additive(shown, resets, period)),
    facts: [...DEFAULT_FACTS],
    ...chartDefaultsFor(config, capsIn(config)),
  };
};

/** The units the editor offers are the sensor's class's. */
export const choices = unitChoicesOf;

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      // a statistic, or the sensor read from its history (#274)
      onlyWhen((data) => !fromHistory(data), STATISTIC),
      onlyWhen(fromHistory, SENSOR),
      fieldRow(nameField(), iconField()),
      selectField('variant', ['full', 'compact', 'mini']),
      headSection(
        headFields({ head: true }),
        ownTextField('subtitle'),
        // its head's readouts and its facts are edited item by item (the rows editor takes them out of the form)
        { name: 'head', selector: { object: {} } },
      ),
      showsSection(
        // what the bars span (#279): the fields that act on it alone
        fieldRow(
          wordsField('range', RANGES, RANGE_WORDS),
          onlyWhen((data) => rangeOf(data) === 'year', numberField('year', 2000)),
        ),
        onlyWhen(rolling, fieldRow(numberField('days', 1, 92), selectField('period', PERIODS))),
        fieldRow(wordsField('stat', STATS, STAT_WORDS), wordsField('reset', RESETS, RESET_WORDS)),
        fieldRow(
          wordsField('source', SOURCES, SOURCE_WORDS),
          selectField('date_format', ['date', 'weekday', 'short']),
        ),
        fieldRow(onlyWhen(rolling, boolField('include_today')), boolField('show_facts')),
        { name: 'facts', selector: { object: {} } },
        fieldRow(numberField('co2_factor', 0, 2, 0.01), numberField('price', 0, 100, 0.001)),
        // the figures' unit and decimals: one decimal by default, so a column of bars reads evenly
        numberFields({ when: hasLadder, decimals: ['0', '1', '2', '3'] }),
      ),
      chartFields(),
      appearanceSection(
        ...colourFields({ degrees: 'named' }),
        fieldRow(
          accentField('negative_color', { item: 'card' }),
          accentField('current_color', { item: 'card' }),
        ),
      ),
      actionFields({ icon: true }),
    ],
    ...editorLabels(
      strings,
      {
        head: 'editor_head',
        facts: 'editor_facts',
        days: 'editor_days',
        period: 'editor_period',
        stat: 'editor_stat',
        reset: 'editor_reset',
        source: 'editor_source',
        negative_color: 'editor_negative_color',
        current_color: 'editor_current_color',
        include_today: 'editor_include_today',
        show_head: 'editor_show_head',
        show_values: 'editor_show_values',
        show_axis: 'editor_show_axis',
        show_dates: 'editor_show_dates',
        show_facts: 'editor_show_facts',
        date_format: 'editor_date_format',
        co2_factor: 'editor_co2_factor',
        price: 'editor_price',
        year: 'editor_year',
      },
      // "Period", where the flow's "What it shows" would repeat the section it stands in
      { range: 'energy-sankey.editor_period' },
    ),
    computeHelper: formHelpers,
  };
}
