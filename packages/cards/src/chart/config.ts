import type { EntityName, HomeAssistant } from '@fluvy/core';
import type { Tone } from '@fluvy/ui';
import type { ChartCaps, ChartPreset, Curve, FillKind } from '../shared/chart-config.js';
import type { ThresholdsConfig } from '../shared/thresholds.js';
import type { NumberKeys } from '../shared/units.js';
import {
  PERIOD_MS,
  periodOf,
  sourceOf,
  type Period,
  type Source,
  type Stat,
} from './data/sources.js';
import { spanOf, type Span } from './data/span.js';
import { CHART_PRESETS, resolveStyle, type Bounds } from './engine/index.js';

/*
 * What a Chart card's config says, read without the card: its series as items, what it can draw, the windows it marks
 * (its thresholds are every numeric card's: `shared/thresholds.ts`). Its editor's list of series is the editor's
 * (`chart-editor.ts`).
 * Pure, so the card, its tests and its editor share it.
 */

/**
 * How a series is drawn: its line as the style draws it, an area under it, columns, its band of lows and highs, or its
 * states as words (#228) — a strip under the plot of the stretches it spent in each, on the plot's time.
 */
export type SeriesKind = 'line' | 'area' | 'columns' | 'band' | 'states';
/** The windows a card marks (`highlight`): the lowest, the highest, both, or none. */
export type Windows = 'none' | 'min' | 'max' | 'both';
/** The series a chart of columns and lines writes its scale for (`scale`): the columns' (the default), or a line's. */
export type ScaleOf = 'columns' | 'line';

/**
 * A series of the chart: its entity and where it is read from, its name, its colour, how it is drawn and written, its
 * own thresholds (#264: in its unit, in the card's place).
 */
export interface ChartSeriesConfig extends NumberKeys, ThresholdsConfig {
  entity: string;
  name?: EntityName;
  /** Where its readings come from; none: a weather's forecast, a list where `attribute` is named, else its history. */
  source?: Source;
  /** The attribute that holds its list (`raw_today` reads `raw_tomorrow` after it); none: the usual ones. */
  attribute?: string;
  /** The list's keys where they are not the usual ones (`start`, `from`, `time` …; `value`, `price` …). */
  time_key?: string;
  value_key?: string;
  /**
   * Statistics: what each bucket reads (a meter's change, a measurement's mean by default), and how long one is; a
   * sensor's history: what each slot and point reads of its readings (their mean by default, `HISTORY_STATS`).
   */
  stat?: Stat;
  period?: Period;
  tone?: Tone;
  color?: string;
  curve?: Curve;
  fill?: FillKind;
  kind?: SeriesKind;
  /**
   * A series of states (`kind: states`): a state's colour, by the state as Home Assistant writes it (`on: ok`) — a
   * tone's name, a colour (a name, a hex), or `none` for the strip's own fill. A state left out keeps the house's.
   */
  state_colors?: Readonly<Record<string, string>>;
  /**
   * Its lowest and highest points marked (#264): a dot on each, its figures in the value row (the card's `highlight`
   * marks windows of a lone series).
   */
  highlight?: Windows;
}

/** A series drawn as its states (#228): a strip under the plot, out of the scales. */
export const isStates = (item: Pick<ChartSeriesConfig, 'kind'>): boolean => item.kind === 'states';

/** The points a series of numbers marks (#264): its lowest, its highest or both; none where it asks for none. */
export const extremesAsked = (
  item: Pick<ChartSeriesConfig, 'highlight' | 'kind'>,
): 'min' | 'max' | 'both' | undefined =>
  !isStates(item) &&
  (item.highlight === 'min' || item.highlight === 'max' || item.highlight === 'both')
    ? item.highlight
    : undefined;

/** The most series a card draws: the palette's six series colours. */
export const MOST_SERIES = 6;

/** The series of a config as items: an id, or the series with what it says (a bare id is `{ entity }`); six at most. */
export function seriesOf(
  config: Readonly<Record<string, unknown>> | undefined,
): ChartSeriesConfig[] {
  const raw = config?.['series'];
  if (!Array.isArray(raw)) return [];
  return raw
    .flatMap((entry: unknown): ChartSeriesConfig[] => {
      if (typeof entry === 'string') return entry ? [{ entity: entry }] : [];
      const item = entry as Partial<ChartSeriesConfig> | null;
      return item && typeof item === 'object' && typeof item.entity === 'string' && item.entity
        ? [item as ChartSeriesConfig]
        : [];
    })
    .slice(0, MOST_SERIES);
}

/**
 * The ends a card gives its scale (#298): `y_min` and `y_max`, either alone, in its first series' unit (`shown` takes
 * them to the one it is shown in, #316); what is not a number is left to the readings.
 */
export function boundsOf(
  config: Readonly<Record<string, unknown>> | undefined,
  shown: (value: number) => number = (value) => value,
): Bounds {
  const end = (key: string): number | undefined => {
    const value = config?.[key];
    return typeof value === 'number' && Number.isFinite(value) ? shown(value) : undefined;
  };
  const min = end('y_min');
  const max = end('y_max');
  return { ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }) };
}

/** A unit a price is written in: money — a currency or its sign — or anything per watt hour. */
const MONEY =
  /(€|\$|£|¥|₩|₹|\bkr\b|zł|Kč|\bct\b|\b(EUR|USD|GBP|SEK|NOK|DKK|CHF|PLN|CZK|HUF|RON|BGN|ISK|AUD|NZD|CAD|JPY)\b)/i;
export const isPrice = (unit: string, deviceClass?: string): boolean =>
  deviceClass === 'monetary' || MONEY.test(unit) || /\/\s*[kMG]?Wh\s*$/.test(unit);

/**
 * The window of `length` slots with the lowest (or highest) mean, from slot `from` on: its first slot and its mean;
 * none where no window of whole readings fits. The earliest wins a tie.
 */
export function windowAt(
  values: ReadonlyArray<number | null>,
  length: number,
  pick: 'min' | 'max',
  from = 0,
): { readonly start: number; readonly mean: number } | null {
  const k = Math.max(1, Math.round(length));
  let best: { start: number; mean: number } | null = null;
  for (let start = Math.max(0, from); start + k <= values.length; start++) {
    let sum = 0;
    let whole = true;
    for (let i = start; i < start + k && whole; i++) {
      const v = values[i];
      if (v === null || v === undefined) whole = false;
      else sum += v;
    }
    if (!whole) continue;
    const mean = sum / k;
    if (!best || (pick === 'min' ? mean < best.mean : mean > best.mean)) best = { start, mean };
  }
  return best;
}

/* ---------- what the card can draw ---------- */

/** All a Chart card may draw: a window that runs past now, columns, a band, several series, a scale, a line through time. */
export const CHART_CAPS: ChartCaps = { now: true, bars: true, band: true, axis: true, time: true };

/** What a card draws with its series: now where its window runs past it, a style's highlight only alone. */
export const capsFor = (count: number, ahead: boolean): ChartCaps => ({
  ...CHART_CAPS,
  now: ahead,
  several: count > 1,
});

/** The statistics' buckets a window may run two years of: few, and round (#305). */
const COARSE: ReadonlySet<Period> = new Set(['day', 'week', 'month']);

/**
 * A config's `span` as its series let it run (#305): two years where every series reads the recorder's statistics by
 * the day, the week or the month (its own, else the span's: a day beyond a week), 90 days where any reads finer (the
 * recorder's history, a list, a forecast, a statistic by the hour).
 */
export function spanIn(data: Readonly<Record<string, unknown>>, hass?: HomeAssistant): Span {
  const items = seriesOf(data);
  return spanOf(
    data['span'],
    (hours) =>
      items.length > 0 &&
      items.every(
        (item) =>
          !isStates(item) &&
          sourceOf(item, hass?.states[item.entity]?.attributes) === 'statistics' &&
          COARSE.has(item.period ?? periodOf(hours)),
      ),
  );
}

/**
 * What a config lets the card draw, as its editor reads it (with the house it shows: a sensor that holds a list reads
 * it): a calendar window, a list or a forecast run past now; a line through time where a series reads the recorder,
 * its points never finer than its finest series comes (an hour's statistics).
 */
export function capsIn(data: Readonly<Record<string, unknown>>, hass?: HomeAssistant): ChartCaps {
  const items = seriesOf(data);
  const span = spanIn(data, hass);
  const sources = items.map((item) => sourceOf(item, hass?.states[item.entity]?.attributes));
  const ahead =
    span.kind !== 'rolling' ||
    sources.some((source) => source === 'attribute' || source === 'forecast');
  // a series of states is a strip: it draws no line
  const grains = items.flatMap((item, index) => {
    const source = sources[index];
    if (isStates(item)) return [];
    return source === 'history'
      ? [0]
      : source === 'statistics'
        ? [PERIOD_MS[item.period ?? periodOf(span.hours)]]
        : [];
  });
  return {
    ...capsFor(items.length, ahead),
    time: grains.length > 0,
    ...(grains.length ? { finest: Math.min(...grains) } : {}),
  };
}

/** The windows a card marks where it says none: those its style marks (step's lowest and highest), else none. */
export const defaultWindows = (chart: unknown): Windows =>
  CHART_PRESETS[resolveStyle(chart as ChartPreset | undefined, {}, CHART_CAPS).preset].highlight ===
  'both'
    ? 'both'
    : 'none';
