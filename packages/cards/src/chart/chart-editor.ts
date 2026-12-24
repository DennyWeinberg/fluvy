import {
  chartDefaults,
  plural,
  strings,
  type HaFormSchemaItem,
  type HomeAssistant,
  type LovelaceConfigForm,
} from '@fluvy/core';
import { chartPlot, readable } from '../chart-family.js';
import {
  COLLECTION_LABEL,
  collectionChoices,
  collectionField,
  collectionHelper,
  following,
} from '../energy/collection-field.js';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import type { ChartPreset } from '../shared/chart-config.js';
import { configKeys } from '../shared/config.js';
import {
  actionFields,
  anyNumberField,
  appearanceSection,
  boolField,
  choiceField,
  colourFields,
  editorLabels,
  editorLanguage,
  editorWord,
  entityField,
  fieldRow,
  headSection,
  iconField,
  nameField,
  numberField,
  numberFields,
  onlyWhen,
  pickFields,
  selectField,
  headFields,
  showsSection,
  stateColoursField,
  stateLabel,
  TEMPERATURE_BASE,
  textField,
  thresholdsField,
  thresholdsList,
  toneField,
  unitChoices,
  type FormLabeler,
} from '../shared/form.js';
import type {
  EditorChoices,
  EditorDefaults,
  FormHelper,
  RowsListSpec,
} from '../shared/rows-editor.js';
import { ladderOf } from '../shared/units.js';
import type { ChartCardConfig } from './chart-card.js';
import {
  capsIn,
  CHART_CAPS,
  defaultWindows,
  isStates,
  seriesOf,
  type ChartSeriesConfig,
} from './config.js';
import { timedAttributes, type Day } from './data/attribute.js';
import {
  HISTORY_STATS,
  PERIODS,
  SOURCES,
  sourceOf,
  STATS,
  type Source,
  type Stat,
} from './data/sources.js';
import { dayStart, DAY } from './data/span.js';
import { chartDefaultsFor, chartSection, seriesColourField } from './engine/fields.js';
import { isBars, resolveStyle } from './engine/index.js';

/**
 * The Chart card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. Its
 * series are edited item by item (`SERIES_LIST`), their rows by where each is read from; its thresholds are every
 * numeric card's (`thresholdsList`).
 */

const s = strings('chart-card');

const capitalise = (text: string): string => text.charAt(0).toLocaleUpperCase() + text.slice(1);

/** The house's window as a span (`12h`, a week as `7d`): what the card reads, and its editor shows, while it names none. */
function houseSpanValue(): string {
  const hours = chartDefaults().settings.window;
  return hours > 48 && hours % 24 === 0 ? `${hours / 24}d` : `${hours}h`;
}

/** The span's choices: the house's windows and the calendar's by their words; any other typed (`6h`, `3d`). */
function spanField(): HaFormSchemaItem {
  const windows = (count: number, key: 'sensor.window_hours' | 'sensor.window_days'): string =>
    capitalise(plural(editorLanguage(), key, count, { count }));
  return {
    name: 'span',
    selector: {
      select: {
        mode: 'dropdown',
        custom_value: true,
        options: [
          { value: '4h', label: windows(4, 'sensor.window_hours') },
          { value: '12h', label: windows(12, 'sensor.window_hours') },
          { value: '24h', label: windows(24, 'sensor.window_hours') },
          { value: 'today', label: editorWord('common.today') },
          { value: 'today+tomorrow', label: s(editorLanguage(), 'today_tomorrow') },
          { value: 'next24h', label: s(editorLanguage(), 'next24h') },
          { value: 'next7d', label: s(editorLanguage(), 'next7d') },
          { value: '48h', label: windows(48, 'sensor.window_hours') },
          { value: '7d', label: windows(7, 'sensor.window_days') },
          { value: '30d', label: windows(30, 'sensor.window_days') },
        ],
      },
    },
  };
}

const sourceField = (): HaFormSchemaItem =>
  choiceField('source', [
    ['auto', 'option.auto'],
    ...SOURCES.map((source) => [source, `chart-card.editor.source_${source}`] as const),
  ]);
const kindField = (): HaFormSchemaItem =>
  choiceField('kind', [
    ['line', 'chart-card.editor.kind_line'],
    // the chart's filled series, never the house's area (Fläche, not Bereich)
    ['area', 'chart-card.editor.kind_area'],
    ['columns', 'option.columns'],
    ['band', 'option.band'],
    ['states', 'chart-card.editor.kind_states'],
  ]);
/**
 * What a series reads of its readings (`stat`): a statistic's buckets their mean, lowest, highest, sum or change; a
 * history's slots and points (#228) their mean, lowest, highest or the last reading.
 */
const statField = (stats: readonly Stat[]): HaFormSchemaItem =>
  choiceField(
    'stat',
    stats.map(
      (stat) =>
        [
          stat,
          stat === 'sum'
            ? 'chart-card.editor.stat_sum'
            : stat === 'last'
              ? 'chart-card.editor.stat_last'
              : `option.${stat}`,
        ] as const,
    ),
  );
const periodField = (): HaFormSchemaItem =>
  choiceField(
    'period',
    PERIODS.map((period) => [period, `chart-card.editor.period_${period}`] as const),
  );

/** The entities a series of numbers reads; a series of states reads any (#228), the picker offering the usual. */
const NUMBERS_FROM = ['sensor', 'weather', 'number', 'input_number', 'counter'];
const STATES_FROM = ['binary_sensor', 'input_boolean', 'switch'];
const ENTITY = entityField(NUMBERS_FROM);
const NAME = fieldRow(nameField(), sourceField());
const ATTRIBUTE = selectField('attribute', ['auto'], { custom: true });
const KEYS = fieldRow(textField('time_key'), textField('value_key'));
const VALUE_KEY = textField('value_key');
const STATISTICS = fieldRow(statField(STATS), periodField());
const HISTORY_STAT = statField(HISTORY_STATS);
const DRAWN = fieldRow(kindField(), selectField('curve', ['smooth', 'straight', 'step']));
const FILL = selectField('fill', ['gradient', 'flat', 'none']);
// a colour of its own: one of the palette's (it follows the palette), or a colour name or a hex
const COLOUR = fieldRow(toneField(), seriesColourField('chart-card.editor.color_helper'));
const NUMBERS = numberFields();
// its lowest and highest points (#264), named by what they are: the card's `highlight` marks windows
const EXTREMES = choiceField('highlight', [
  ['none', 'option.none'],
  ['min', 'option.min'],
  ['max', 'option.max'],
  ['both', 'option.min_max'],
]);
const THRESHOLDS = thresholdsField();

/** A series' fields, what it reads by where it is read from, its lowest and highest points where they can be marked. */
const fieldsOf = (extremes: boolean): Readonly<Record<Source, readonly HaFormSchemaItem[]>> => {
  const fields = (...read: HaFormSchemaItem[]): readonly HaFormSchemaItem[] => [
    ENTITY,
    NAME,
    ...read,
    DRAWN,
    FILL,
    COLOUR,
    NUMBERS,
    ...(extremes ? [EXTREMES] : []),
    THRESHOLDS,
  ];
  return {
    history: fields(HISTORY_STAT),
    statistics: fields(STATISTICS),
    attribute: fields(ATTRIBUTE, KEYS),
    forecast: fields(VALUE_KEY),
  };
};
/**
 * The fields of a series by where it is read from: the same array for the same answer, so its form is kept; a series
 * of stacked columns marks no lowest or highest (its column is the stack's).
 */
const SCHEMAS = fieldsOf(true);
const STACKED = fieldsOf(false);

/** Whether a card stacks its series' columns: the columns style over two series of numbers or more. */
const stacks = (card: Readonly<Record<string, unknown>> | undefined): boolean =>
  seriesOf(card).filter((item) => !isStates(item)).length > 1 &&
  resolveStyle(card?.['chart'] as ChartPreset | undefined, {}, CHART_CAPS).preset === 'columns';

/** The most states a series of states is coloured for in its editor: a select of a hundred options asks no hundred. */
const MOST_STATES = 24;

/**
 * The states a series of states is coloured for in its editor: the list its entity says it may be in (a select's or
 * an enum sensor's options, a climate's modes, a water heater's), else on and off.
 */
function statesFor(entity: unknown, hass: HomeAssistant | undefined): readonly string[] {
  const attributes = (typeof entity === 'string' && hass?.states[entity]?.attributes) || {};
  const listed = ['options', 'hvac_modes', 'operation_list']
    .map((key) => attributes[key])
    .find(Array.isArray);
  const states = (listed ?? []).filter((state): state is string => typeof state === 'string');
  return states.length ? states.slice(0, MOST_STATES) : ['on', 'off'];
}

/** The forms of a series of states, by the states they colour: the same array for the same answer. */
const STATES_SCHEMAS = new Map<string, readonly HaFormSchemaItem[]>();

/**
 * A series of states (#228): any entity, its name and how it is drawn, its colour and its states' (`state_colors`) —
 * no source (its history's), no curve, fill, statistic, unit or decimals: it is a strip of words.
 */
function statesSchema(states: readonly string[]): readonly HaFormSchemaItem[] {
  const key = states.join('\n');
  let schema = STATES_SCHEMAS.get(key);
  if (!schema) {
    schema = [entityField(), fieldRow(nameField(), kindField()), COLOUR, stateColoursField(states)];
    STATES_SCHEMAS.set(key, schema);
  }
  return schema;
}

/** A series' selects as its entity has them: its attributes that read as a list, the units its class converts to. */
const seriesChoices: EditorChoices = (item, hass) => {
  const id = typeof item['entity'] === 'string' ? item['entity'] : '';
  const state = hass?.states[id];
  const day: Day = { start: dayStart(hass, new Date()), length: DAY };
  const lists = state ? timedAttributes(state.attributes, day) : [];
  const unit = String(state?.attributes['unit_of_measurement'] ?? '');
  return {
    ...(lists.length
      ? {
          attribute: [
            { value: 'auto', label: editorWord('option.auto') },
            ...lists.map((value) => ({ value, label: value })),
          ],
        }
      : {}),
    ...(state ? { unit: unitChoices(ladderOf(unit)) } : {}),
  };
};

/** The keys a series may carry: its fields' names, and its states' colours. */
const SERIES_KEYS = [
  'entity',
  'name',
  'source',
  'attribute',
  'time_key',
  'value_key',
  'stat',
  'period',
  'kind',
  'curve',
  'fill',
  'tone',
  'color',
  'unit',
  'decimals',
  'state_colors',
  'highlight',
  'thresholds',
];

type EditorField<K> = K extends `editor.${infer Name}` ? Name : never;
const labelsFor = (...names: EditorField<Parameters<typeof s>[1]>[]) =>
  Object.fromEntries(names.map((name) => [name, `editor.${name}` as const]));

const seriesLabels = editorLabels(s, {
  ...labelsFor('source', 'attribute', 'time_key', 'value_key', 'stat', 'period', 'kind'),
  highlight: 'editor.extremes',
}).computeLabel;

/**
 * A series' fields by their words; any other is a state its colour is asked for, named in Home Assistant's words (a
 * switch's on and off, a climate's modes), else tidied.
 */
const seriesLabel: FormLabeler = (schema, localize) =>
  SERIES_KEYS.includes(schema.name)
    ? seriesLabels(schema, localize)
    : stateLabel(schema.name, localize, ['switch', 'climate', 'water_heater']);

const seriesHelper: FormHelper = (schema) => {
  const lang = editorLanguage();
  if (schema.name === 'source') return s(lang, 'editor.source_helper');
  if (schema.name === 'attribute') return s(lang, 'editor.attribute_helper');
  if (schema.name === 'time_key' || schema.name === 'value_key')
    return s(lang, 'editor.keys_helper');
  if (schema.name === 'thresholds') return s(lang, 'editor.series_thresholds_helper');
  return undefined;
};

/** The series, item by item: each shows the fields its source reads, as the entity it names has them. */
export const SERIES_LIST: RowsListSpec = {
  key: 'series',
  title: 'chart-card.editor.series',
  domains: [...NUMBERS_FROM, ...STATES_FROM],
  // a switch, a binary sensor or a helper's toggle picked is a strip of its states
  picked: (entity) =>
    STATES_FROM.includes(entity.slice(0, entity.indexOf('.')))
      ? { entity, kind: 'states' }
      : { entity },
  keys: SERIES_KEYS,
  // every field a series may show, a statistic's stat and a history's together, and a series of states' colours
  schema: [
    entityField([...NUMBERS_FROM, ...STATES_FROM]),
    NAME,
    ATTRIBUTE,
    KEYS,
    fieldRow(statField([...STATS, 'last']), periodField()),
    DRAWN,
    FILL,
    COLOUR,
    NUMBERS,
    EXTREMES,
    THRESHOLDS,
    stateColoursField(['on', 'off']),
  ],
  schemaOf: (item, card, hass) =>
    isStates(item)
      ? statesSchema(statesFor(item['entity'], hass))
      : (stacks(card) ? STACKED : SCHEMAS)[
          sourceOf({
            ...(item as Partial<ChartSeriesConfig>),
            entity: String(item['entity'] ?? ''),
          })
        ],
  choices: seriesChoices,
  computeLabel: seriesLabel,
  computeHelper: seriesHelper,
};

/** The head's icon, colours and actions are the base fields it honours; its entities are its series'. */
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
  ...TEMPERATURE_BASE,
  ...ACTIONS_BASE,
  'show_icon',
  'name_lines',
  ...ICON_ACTIONS_BASE,
];
export const keys = configKeys<ChartCardConfig>()([
  'title',
  'subtitle',
  'series',
  'span',
  'collection_key',
  'variant',
  'plot_height',
  'y_min',
  'y_max',
  'scale',
  'show_head',
  'show_legend',
  'history_all',
  'legend_actions',
  'day_marks',
  'readouts',
  'highlight',
  'highlight_hours',
  'thresholds',
  'chart',
  'curve',
  'fill',
  'line_width',
  'glow',
  'show_points',
  'show_grid',
  'show_axis',
  'show_now',
  'animate',
  'points',
]);
export const lists: readonly RowsListSpec[] = [SERIES_LIST, thresholdsList()];
/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = (config, hass) => {
  // the Chart section's, the engine's — but the highlight, which marks this card's windows
  const { highlight: _style, ...chart } = chartDefaultsFor(config, {
    ...capsIn(config, hass),
    now: true,
    time: true,
  });
  void _style;
  return {
    span: houseSpanValue(),
    collection_key: '',
    variant: 'full',
    plot_height: chartPlot(config),
    show_head: true,
    show_legend: true,
    history_all: false,
    legend_actions: false,
    day_marks: false,
    readouts: false,
    highlight: defaultWindows(config['chart']),
    highlight_hours: 1,
    scale: 'columns',
    ...chart,
  };
};
export function getConfigForm(): LovelaceConfigForm {
  const lone = (data: Readonly<Record<string, unknown>>): boolean => seriesOf(data).length < 2;
  const marked = (data: Readonly<Record<string, unknown>>): boolean =>
    lone(data) && (data['highlight'] ?? defaultWindows(data['chart'])) !== 'none';
  const full = (data: Readonly<Record<string, unknown>>): boolean =>
    (data['variant'] ?? 'full') === 'full';
  // a readout a series (#264): on the full card with its head, over two series of numbers or more
  const reads = (data: Readonly<Record<string, unknown>>): boolean =>
    full(data) && readable({ type: '', ...data });
  // a legend names several series, on the full card alone (the compact one and the tile draw none), where no
  // readouts name them
  const legended = (data: Readonly<Record<string, unknown>>): boolean =>
    !lone(data) && full(data) && !(reads(data) && data['readouts'] === true);
  const own = (data: Readonly<Record<string, unknown>>): boolean => !following(data);
  // a scale is drawn where a series of numbers is
  const numbers = (data: Readonly<Record<string, unknown>>): boolean =>
    seriesOf(data).some((item) => !isStates(item));
  // a line over columns: the scale is written for either (`scale`), on the cards that write one (not the tile); a
  // style of bars draws every series as columns
  const mixed = (data: Readonly<Record<string, unknown>>): boolean => {
    const items = seriesOf(data).filter((item) => !isStates(item));
    return (
      data['variant'] !== 'tile' &&
      !isBars(resolveStyle(data['chart'] as ChartPreset | undefined, {}, CHART_CAPS).preset) &&
      items.some((item) => item.kind === 'columns') &&
      items.some((item) => item.kind !== 'columns')
    );
  };
  const helper: FormHelper = (schema, localize, data) =>
    schema.name === 'span'
      ? s(editorLanguage(), 'editor.span_helper')
      : schema.name === 'y_min'
        ? s(editorLanguage(), 'editor.ends_helper')
        : schema.name === 'scale'
          ? s(editorLanguage(), 'editor.scale_helper')
          : collectionHelper(schema, localize, data);
  // the Chart section is the engine's, but for the highlight: this card marks its windows with it, in every style;
  // and after it the series the scale is written for, where a line stands over columns, and its ends (#298), side by
  // side
  const section = chartSection(CHART_CAPS, capsIn);
  const chart = {
    ...section,
    schema: [
      ...pickFields(section.schema ?? [], (item) => item.name !== 'highlight'),
      onlyWhen(
        mixed,
        choiceField('scale', [
          ['columns', 'option.columns'],
          ['line', 'chart-card.editor.kind_line'],
        ]),
      ),
      onlyWhen(numbers, fieldRow(anyNumberField('y_min'), anyNumberField('y_max'))),
    ],
  };
  return {
    schema: [
      fieldRow(textField('title'), iconField()),
      fieldRow(
        selectField('variant', ['full', 'compact', 'tile']),
        onlyWhen((data) => data['variant'] !== 'tile', numberField('plot_height', 80, 480, 4)),
      ),
      headSection(headFields(), textField('subtitle')),
      showsSection(
        // the lists are edited item by item (the rows editor takes these fields out of the form)
        { name: 'series', selector: { object: {} } },
        { name: 'thresholds', selector: { object: {} } },
        // its own window, or a date picker's range: Home Assistant's, or the Energy period card's
        fieldRow(collectionField(), onlyWhen(own, spanField())),
        // the value now over the chart, and what names its series
        fieldRow(boolField('show_head'), onlyWhen(legended, boolField('show_legend'))),
        onlyWhen((data) => !lone(data), boolField('history_all')),
        onlyWhen(
          (data) => legended(data) && data['show_legend'] !== false,
          boolField('legend_actions'),
        ),
        onlyWhen(
          (data) => own(data) && String(data['span']).startsWith('next'),
          boolField('day_marks'),
        ),
        onlyWhen(reads, boolField('readouts')),
        fieldRow(
          onlyWhen(
            lone,
            choiceField('highlight', [
              ['none', 'option.none'],
              ['min', 'option.min'],
              ['max', 'option.max'],
              ['both', 'option.min_max'],
            ]),
          ),
          onlyWhen(marked, numberField('highlight_hours', 1, 12)),
        ),
      ),
      chart,
      appearanceSection(...colourFields({ degrees: 'named' })),
      actionFields({ icon: true }),
    ],
    ...editorLabels(
      s,
      labelsFor(
        'series',
        'span',
        'highlight_hours',
        'plot_height',
        'show_legend',
        'history_all',
        'legend_actions',
        'day_marks',
        'show_head',
        'readouts',
        'scale',
      ),
      { ...COLLECTION_LABEL, y_min: 'editor.min', y_max: 'editor.max' },
    ),
    computeHelper: helper,
  };
}

/** The date pickers on the dashboard, for the key. */
export const choices: EditorChoices = (_config, hass) => ({
  collection_key: collectionChoices(hass),
});
