import { historyBarsHeight, historyBarsQuiet } from '../energy-family.js';
import {
  actionRuns,
  dateFormat,
  formatNumber,
  houseZone,
  idsOf,
  isUsable,
  plural,
  stateText,
  strings as words,
  withMinus,
  type EntityEntry,
  type EntityView,
  type FluvyCardConfig,
  type LovelaceGridOptions,
} from '@fluvy/core';

import {
  activateKey,
  clickPress,
  head,
  ico,
  icon,
  preventMenu,
  readout,
  startPress,
  type IconRef,
  type Tone,
} from '@fluvy/ui';
import { energyStyles } from '@fluvy/ui/styles/energy';

import {
  css,
  html,
  nothing,
  svg,
  type CSSResultGroup,
  type PropertyValues,
  type TemplateResult,
} from 'lit';

import {
  AXIS_GAP,
  barGeometry,
  barPath,
  chartStyles,
  drawChart,
  gridClass,
  gridLines,
  labelled,
  labelsApart,
  niceTicks,
  styleOf,
  scrub,
  ScrubController,
  thinStep,
  tickLabels,
  UNIT_COLUMN,
  unitLabel,
  type Placed,
  type ResolvedStyle,
} from '../chart/engine/index.js';
import { HeadFit } from '../energy/head.js';
import type { ChartCaps, ChartKeys } from '../shared/chart-config.js';
import { currencySymbol } from '../energy-model/costs.js';
import { bucketWords, rangeWords } from '../energy-model/range-words.js';
import type { Period } from '../energy-model/period.js';
import { RecordedSensors } from '../energy-model/recorded.js';
import { Card, MORE_INFO, type CardEditor } from '../shared/base.js';
import { toneOf } from '../shared/colour.js';
import { ITEM_ALIASES, type AliasSpec } from '../shared/config.js';
import { TextRuler } from '../shared/fit.js';
import { statsColumns, statsSize, type StatText } from '../shared/readouts.js';
import { TemplateTexts } from '../shared/templates.js';
import { scaleFor, toBase, type Scale } from '../shared/units.js';
import { convert, convertible } from './units.js';
import { Ticker } from '../shared/ticker.js';
import {
  additive,
  barsKey,
  bucketStarts,
  CAPS,
  daysOfMonth,
  defaultStat,
  fetchBars,
  fetchBarsOf,
  kindOf,
  questionFor,
  RANGES,
  RESETS,
  STATS,
  sumOf,
  sumRecords,
  windowOf,
  type BarsRange,
  type BarsRecord,
  type BarsRequest,
  type BarsWindow,
  type Bucket,
  type Reset,
  type Source,
  type Stat,
} from './buckets.js';
import {
  DEFAULT_FACTS,
  defaultHead,
  FACT_ICONS,
  FACTORS,
  factFigure,
  factsOf,
  summarise,
  type FactContext,
  type FactItem,
  type FactKind,
  type Summary,
} from './facts.js';
import { countedKey, fetchCounted, withLive, type Counted, type Reading } from './live.js';
import { Reads } from './reads.js';
import { typical } from './scale.js';

const strings = words('history-bars');

export type DateStyle = 'date' | 'weekday' | 'short';
export type BarsVariant = 'full' | 'compact' | 'mini';

/**
 * The chart keys (`shared/chart-config.ts`): the bars' style — classic, bars or columns; the mini row's sparkline classic
 * or minimal —, the bars a highlight lights, and motion. The scale, the gridlines and the values are the card's own.
 */
export interface HistoryBarsCardConfig
  extends FluvyCardConfig, Pick<ChartKeys, 'chart' | 'highlight' | 'animate'> {
  /** Under the name; empty, "Last 7 days". */
  subtitle?: string;
  /**
   * Sensors whose bars are summed, bar by bar (two arrays' production): each read as `entity` is, in the card's unit.
   * The card's `entity` names it and is what a tap opens.
   */
  entities?: readonly EntityEntry[];
  /**
   * What the bars span (#279): the last days, weeks or months (`rolling`, the default: `days` and `period`), the month
   * or the year in course so far (the one in progress among them), last month or last year whole, or a `year` gone by.
   */
  range?: BarsRange;
  /** The year a `range: year` shows, its twelve months (2025); left out, last year, and this year's is the year in course. */
  year?: number;
  /** How many bars (days, weeks or months by `period`): 1–92, 7 by default. */
  days?: number;
  /** What a bar is: a day (default), a week or a month. */
  period?: Period;
  /**
   * What a bar shows: what the meter gained (`change`, a meter's default), its reading at the end (`state`, the
   * default of a sensor with no state class), the mean (a measurement's), the highest or the lowest reading.
   */
  stat?: Stat;
  /**
   * When the counter starts again from zero: as Home Assistant counts it (`auto`, its sum: the Energy dashboard's
   * numbers, and what an unset reset reads), `never` (a lifetime meter), or every `day`, `week`, `month` or `year` —
   * the bars then come from its readings, so a reset or a restart is never counted twice. The editor names a utility
   * meter's own cycle; it is never chosen for it.
   */
  reset?: Reset;
  /** Where the bars are read from: statistics where they can answer, else the history (`auto`), or the history always. */
  source?: Source;
  /** The bucket in progress (today, this week, this month) as the last bar; off by default, so the bars are finished ones. */
  include_today?: boolean;
  /** Decimals of the figures, 1 by default. */
  decimals?: number;
  /** The unit the figures read in: energy, power, volume and distance convert; any other is ignored (the sensor's own). */
  unit?: string;
  /** The bars below zero in a colour of their own; the card's by default. */
  negative_color?: string;
  /** The bar in progress in a colour of its own; the card's by default. */
  current_color?: string;
  /** `full` (default): the head, its readouts, the chart and the facts. `compact`: the head, its readouts and the bars with their dates. `mini`: the head and one row of readouts and a sparkline. */
  variant?: BarsVariant;
  show_head?: boolean;
  show_values?: boolean;
  show_axis?: boolean;
  show_grid?: boolean;
  show_dates?: boolean;
  show_facts?: boolean;
  /** How a bar's date reads: "Oct 03", "Fri", or "3" (a month's days' by default). */
  date_format?: DateStyle;
  /** The readouts beside the title, in order; empty, the total and the average (a measurement's average and highest). */
  head?: ReadonlyArray<FactKind | FactItem>;
  /** The facts under the chart, in order; empty, the highest, the lowest and the average. */
  facts?: ReadonlyArray<FactKind | FactItem>;
  /** kg of CO₂ a kWh of grid power costs, 0.4 by default: what the CO₂ and the trees are worked out with. */
  co2_factor?: number;
  /** The price per unit: what the money is worked out with. */
  price?: number;
  /** Test hook, as in the clock cards: an ISO instant the card takes for "now". */
  _now?: string;
}

/* the chart's geometry: the plot, the room above it for the values (or a headroom alone), the dates under it */
const PLOT = 120;
const PLOT_COMPACT = 80;
const VALUES = 20;
const HEADROOM = 4;
const DATES = 24;
/** Between the head's readouts: a 1 px divider with 16 each side. */
const DIVIDER = 33;
/** The strip's padding, the gap between its cells (a divider in the middle of it) and between its rows. */
const STRIP_PAD = 16;
const CELL_GAP = 24;
/** A fact's circle and the gap after it; the glyph alone and its gap, in the one-column fallback. */
const CIRCLE = 44 + 12;
const GLYPH = 20 + 12;
/** The least content width at which the readouts may sit in the head beside the title (narrower, they take their own row). */
const READOUTS_IN_HEAD = 440;
/** The mini row's sparkline: at least this wide, else a readout gives way, then the sparkline itself. */
const SPARK_MIN = 80;
const HOUR = 3_600_000;
const SCALABLE = /^(m|k|M|G)?(Wh|W|VA)$/;
/**
 * A value freed of a float's noise, to twelve significant digits (a double carries sixteen; a sensor's figures use no
 * more than ten): a sum of the recorder's decimals that is 11.05 in truth and 11.049999999999265 in binary rounds as
 * 11.05 does. Every figure the card writes is rounded from this, so one on a rounding half goes the way its decimals
 * say, never the way the noise of the sum behind it happens to lean.
 */
const exact = (value: number): number => Number(value.toPrecision(12));
/** A press that travels further than this is a reading of the chart, not a tap on it. */
const STILL = 8;
/** A press held longer than this is a reading of the chart, not a tap on it. */
const TAP = 500;

/**
 * What the bars are drawn in: classic (1.10's soft gradient), bars (the ink, the highlight's lit and the rest quiet) or
 * columns, rounded as the house's bars are; the mini row's sparkline classic or a minimal line. The scale, the
 * gridlines and the values are the card's own keys.
 */
export const BARS_CAPS: ChartCaps = {
  bars: true,
  styles: ['classic', 'bars', 'columns'],
  keys: ['highlight', 'animate'],
};
export const MINI_CAPS: ChartCaps = { styles: ['classic', 'minimal'], keys: ['animate'] };

/** A fact as the card says it: its words and figure, its circle, what a tap does. */
interface FactCell extends StatText {
  readonly item: FactItem;
  readonly icon: IconRef | string;
  readonly tone: Tone;
  readonly accent: string | undefined;
  readonly entity: string | undefined;
}

/** What Home Assistant has counted of a bucket in progress: the bucket's start, and the count. */
interface CountedBucket {
  readonly start: number;
  readonly counted: Counted;
}

/** A sensor's reads: its bars, and Home Assistant's count of its bucket in progress. */
interface Sensor {
  readonly bars: Reads<BarsRecord | null>;
  readonly counting: Reads<Counted>;
}

/** A sensor's reads in a card's map of them, made the first time it is read. */
function memoryOf(map: Map<string, Sensor>, id: string): Sensor {
  let memory = map.get(id);
  if (!memory) map.set(id, (memory = { bars: new Reads(), counting: new Reads() }));
  return memory;
}

/**
 * A sensor's bars as the card has them (its own, one it sums, one a share is of): undefined while they load, null with
 * none; and its count.
 */
interface ShareBars {
  readonly record?: BarsRecord | null | undefined;
  readonly counted?: CountedBucket | undefined;
}

/** What the render laid the bars out with, for the pointer's snapping. */
interface Plot {
  readonly inset: number;
  readonly slot: number;
  readonly count: number;
}

let gradients = 0;

/**
 * A sensor's history as bars: its last days, weeks or months from Home Assistant's long-term statistics, each bar
 * with its value above it on a nice scale, the total and the average in the head, and a strip of facts under the
 * chart — the honest numbers of the bars, or what they come to in CO₂, trees, kilometres and money when asked.
 * Every part is the person's: the readouts and the facts are lists composed in order, each with its own name, icon,
 * colour, unit and tap; the values, the scale, the gridlines, the dates and the strip each switch off.
 */
export class FluvyHistoryBarsCard extends Card<HistoryBarsCardConfig> {
  /** The card's height at a 360 column, for the automatic dashboard's columns. */
  static override layoutHeight(config: HistoryBarsCardConfig): number {
    return historyBarsHeight(config);
  }

  static override styles: CSSResultGroup = [
    ...(Card.styles as CSSResultGroup[]),
    energyStyles,
    chartStyles,
    css`
      /* the readouts: beside the title (right-aligned, a divider between them), or on their own row under the head */
      .hb-readouts {
        display: flex;
        align-items: flex-start;
        flex: 0 0 auto;
        min-width: 0;
      }
      .hb-readouts--head {
        text-align: right;
      }
      .hb-readouts--head .fv-readout__value {
        justify-content: flex-end;
      }
      /* the divider between readouts is drawn, not a box of its own: a hairline down the gap */
      .hb-readouts > .hb-readout + .hb-readout {
        margin-left: 16px;
        padding-left: 16px;
      }
      .hb-readouts > .hb-readout + .hb-readout::before {
        content: '';
        position: absolute;
        top: 0;
        bottom: 0;
        left: 0;
        width: 1px;
        background: var(--fluvy-border);
      }
      /* on their own row the readouts share it in equal columns, each centred in its cell (the readout rows' rule),
         the divider on the cells' edge: after the gap's rule, which it takes back (of the same weight, the later
         wins; a cell that kept the gap would lose 32 of its width) */
      .hb-readouts--row,
      .hb-readouts--first {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: minmax(0, 1fr);
        text-align: center;
        height: 44px;
      }
      .hb-readouts--row {
        margin-top: 16px;
      }
      .hb-readouts--row .fv-readout__value,
      .hb-readouts--first .fv-readout__value {
        justify-content: center;
      }
      .hb-readouts--row > .hb-readout + .hb-readout,
      .hb-readouts--first > .hb-readout + .hb-readout {
        margin-left: 0;
        padding-left: 0;
      }
      .hb-readout {
        position: relative;
        min-width: 0;
      }
      .hb-readout .fv-readout__label:not(.fv-readout__label--untracked),
      .hb-readout .fv-readout__value {
        white-space: nowrap;
      }
      .hb-readout--tap {
        cursor: pointer;
        border-radius: var(--fluvy-radius-md);
      }
      .hb-readout--tap:active {
        opacity: 0.7;
      }
      /* the readouts folded into equal columns where even their own row would not hold them in a line */
      .hb-cols {
        display: grid;
        column-gap: 16px;
        margin-top: 16px;
      }
      .hb-cols .fv-readout__label:not(.fv-readout__label--untracked) {
        white-space: nowrap;
      }
      .hb-cols--odd > :last-child {
        grid-column: 1 / -1;
      }
      /* the chart: the card's tone is the bars' ink */
      .hb-chart {
        --ink: var(--tone-ink, var(--fluvy-accent));
        position: relative;
        margin-top: 20px;
        outline: none;
      }
      .hb-chart:focus-visible {
        border-radius: var(--fluvy-radius-md);
        box-shadow: 0 0 0 2px var(--fluvy-accent);
      }
      .hb-chart > svg {
        display: block;
        overflow: visible;
      }
      .hb-bar {
        fill: var(--hb-fill);
        transform-box: fill-box;
        transform-origin: 50% 100%;
        animation: fv-grow-y 560ms var(--fv-ease-out) both;
        animation-delay: calc(var(--fv-enter-delay, 0ms) + var(--bar-delay, 0ms));
        transition: opacity var(--fv-base) var(--fv-ease);
      }
      .hb-bar.is-negative {
        transform-origin: 50% 0;
      }
      /* the bucket in progress is still growing: lighter, edged with a dashed line of its ink */
      .hb-bar.is-current:not(.is-empty) {
        fill-opacity: 0.5;
        stroke: var(--hb-edge, var(--ink));
        stroke-width: 1;
        stroke-dasharray: 3 2;
      }
      .hb-chart--tap,
      .hb-spark--tap {
        cursor: pointer;
      }
      .hb-bar.is-empty {
        fill: var(--ink);
        opacity: 0.25;
        animation: none;
      }
      .hb-chart.is-scrub .hb-bar:not(.is-hover) {
        opacity: 0.4;
      }
      .hb-chart.is-scrub .hb-bar.is-empty:not(.is-hover) {
        opacity: 0.1;
      }
      .hb-date {
        font-size: 12px;
        font-weight: 500;
        line-height: 16px;
        fill: var(--fluvy-text-secondary);
        color: var(--fluvy-text-secondary);
        font-variant-numeric: tabular-nums;
      }
      .hb-value {
        font-size: 12px;
        font-weight: 500;
        line-height: 16px;
        fill: var(--fluvy-text);
        color: var(--fluvy-text);
        font-variant-numeric: tabular-nums;
      }
      .hb-skeleton {
        margin-top: 20px;
      }
      .hb-empty {
        margin-top: 20px;
      }
      /* a chart with nothing above it (no head, no readouts) starts at the card's padding */
      .fv-card > .hb-chart:first-child,
      .fv-card > .hb-skeleton:first-child,
      .fv-card > .hb-empty:first-child {
        margin-top: 0;
      }
      /* the facts strip: a page-filled panel, its cells in equal columns with a divider in the gap between them */
      .hb-facts {
        display: grid;
        column-gap: 24px;
        row-gap: 12px;
        margin-top: 24px;
        padding: 16px;
        border-radius: var(--fluvy-radius-lg);
        background: var(--fluvy-inset, var(--fluvy-page));
      }
      .hb-fact {
        position: relative;
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
        height: 44px;
        border-radius: var(--fluvy-radius-md);
      }
      /* a neutral circle on the page's surface is the card's own disc with a hairline (a wash of the page would
         vanish into it); a coloured fact's circle keeps its tone's wash */
      .hb-fact > .fv-ico--neutral {
        background: var(--fluvy-card);
        box-shadow: inset 0 0 0 1px var(--fluvy-border);
      }
      /* the one-column fallback: the glyph alone before the words, where a circle would leave them no room */
      .hb-fact__glyph {
        display: inline-flex;
        flex: 0 0 20px;
        width: 20px;
        height: 20px;
        color: var(--fluvy-text-secondary);
      }
      .hb-fact__glyph svg {
        width: 20px;
        height: 20px;
      }
      .hb-facts--odd > :last-child {
        grid-column: 1 / -1;
      }
      .hb-fact.has-divider::before {
        content: '';
        position: absolute;
        top: 0;
        bottom: 0;
        left: -12px;
        width: 1px;
        background: var(--fluvy-border);
      }
      .hb-fact--tap {
        cursor: pointer;
      }
      .hb-fact--tap:active {
        opacity: 0.7;
      }
      .hb-fact .fv-readout {
        min-width: 0;
      }
      .hb-fact .fv-readout__label,
      .hb-fact .fv-readout__value {
        white-space: nowrap;
      }
      /* a fact's label is a name (the kind's word, or the person's own): in a column too narrow even without the
         circle it may end in an ellipsis, as names do */
      .hb-fact .fv-readout__label {
        overflow: hidden;
        text-overflow: ellipsis;
      }
      /* the mini layout's one row: the readouts and a sparkline that takes the rest */
      .hb-mini {
        display: flex;
        align-items: center;
        gap: 12px;
        height: 48px;
        margin-top: 16px;
      }
      .hb-mini .hb-readouts {
        flex: 0 0 auto;
      }
      .hb-spark {
        --ink: var(--tone-ink, var(--fluvy-accent));
        flex: 1 1 auto;
        min-width: 0;
        height: 48px;
      }
      .hb-spark svg {
        display: block;
      }
      /* a sparkline's bar below zero hangs from the zero line; one in a colour of its own wears it; the one in
         progress is lighter */
      .hb-spark .fv-vbar.is-negative {
        transform-origin: 50% 0;
      }
      .hb-spark .fv-vbar.hb-own {
        fill: var(--fluvy-accent);
      }
      .hb-spark .fv-vbar.is-current {
        fill-opacity: 0.5;
      }
      /* the minimal line's dot stands proud of the row by its radius at the end */
      .hb-spark .fv-curve {
        overflow: visible;
      }
      /* still: the bars stand without growing in */
      .is-still .hb-bar,
      .is-still .fv-vbar {
        animation: none;
      }
      .fv-card.is-off .hb-chart,
      .fv-card.is-off .hb-spark {
        --ink: var(--fluvy-text-disabled);
        --tone-ink: var(--fluvy-text-disabled);
      }
    `,
  ];

  static override properties = {
    ...Card.properties,
    record_: { state: true },
    failed_: { state: true },
    counted_: { state: true },
    shares_: { state: true },
    parts_: { state: true },
  };

  /** undefined while the bars load, null when the recorder knows nothing of the sensor. */
  declare record_: BarsRecord | null | undefined;
  /** The last read of the bars failed: with none to show, the card says it could not read the recorder. */
  declare failed_: boolean;
  /** What Home Assistant has counted of the bucket in progress, for a live bucket as it counts it. */
  declare counted_: CountedBucket | undefined;
  /** The sensors a share is of, by id: their bars (the same; undefined while they load) and their count. */
  declare shares_: Readonly<Record<string, ShareBars>>;
  /** The sensors the bars sum (`entities`), by id: their bars and their count, as a share's. */
  declare parts_: Readonly<Record<string, ShareBars>>;

  /** Where the chart is read, on the middle of the bar there (a fraction of its width); null: the whole period. */
  private readonly scrubber = new ScrubController(this, (fraction) => this.barMiddle(fraction));
  /** The card's sensor's reads, and those of each sensor a share is of. */
  private readonly own: Sensor = { bars: new Reads(), counting: new Reads() };
  /** The card's sensor while it is missing from the house: as the recorder describes it. */
  private readonly recorded = new RecordedSensors(this);
  private readonly shareSensors = new Map<string, Sensor>();
  private readonly partSensors = new Map<string, Sensor>();
  /** The window the bars on screen are of (the sensor and how it is read, not the hour): another one shows the skeleton. */
  private window = '';
  private readonly head = new HeadFit(this);
  private readonly texts = new TemplateTexts(this);
  private readonly ruler: TextRuler;
  private plot: Plot = { inset: 0, slot: 1, count: 0 };
  /** The range's buckets as last read, for the config and the minute they were read at. */
  private spanned:
    { readonly config: unknown; readonly minute: number; readonly span: BarsWindow } | undefined;
  private readonly gradient = `hb-g${++gradients}`;
  /** Where a press on the chart began and when: a still, short one is a tap (the card's, when it has no head). */
  private press: { x: number; y: number; at: number; moved: boolean } | null = null;

  constructor() {
    super();
    this.record_ = undefined;
    this.failed_ = false;
    this.counted_ = undefined;
    this.shares_ = {};
    this.parts_ = {};
    this.ruler = this.head.ruler;
    // the card's clock: an hour asked again once compiled, the window rolled at midnight, a failed read retried
    // after a minute — for a quiet sensor too, whose state never changes to ask for it
    new Ticker(this, () => this.due());
  }

  /** The card's head is its sensor's name (`title` is the older word for it). */
  static override aliases: AliasSpec = {
    keys: [{ from: 'title', to: 'name' }],
    items: { entities: ITEM_ALIASES },
  };
  /** The card's editor: fetched the first time the card is edited, never by a dashboard. */
  static override editor(): Promise<CardEditor> {
    return import('./history-bars-editor.js');
  }

  static getStubConfig(
    hass: { states?: Record<string, { attributes: { device_class?: string } }> } | undefined,
    entities: readonly string[],
  ): HistoryBarsCardConfig {
    const sensors = entities.filter((id) => id.startsWith('sensor.'));
    return {
      type: 'custom:fluvy-history-bars-card',
      entity:
        sensors.find((id) => hass?.states?.[id]?.attributes.device_class === 'energy') ??
        sensors[0] ??
        '',
    };
  }

  protected override prepare(config: HistoryBarsCardConfig): HistoryBarsCardConfig {
    if (!config.entity) throw new Error('fluvy-history-bars-card: "entity" is required');
    return config;
  }

  override getCardSize(): number {
    return Math.ceil(FluvyHistoryBarsCard.layoutHeight(this.config ?? { type: '' }) / 50);
  }
  override getGridOptions(): LovelaceGridOptions {
    return this.variant === 'full'
      ? { columns: 12, rows: 'auto', min_columns: 6 }
      : { columns: 6, rows: 'auto', min_columns: 6 };
  }

  /* ---------- what the config says ---------- */

  private get variant(): BarsVariant {
    const v = this.config?.variant;
    return v === 'compact' || v === 'mini' ? v : 'full';
  }

  /** The chart's style: the card's own, else the house's — of those its variant draws, else classic. */
  private get chartStyle(): ResolvedStyle {
    return styleOf(this.config, this.variant === 'mini' ? MINI_CAPS : BARS_CAPS);
  }
  /** What the bars span: the card's range, else its last days, weeks or months. */
  private get range(): BarsRange {
    const r = this.config?.range;
    return r && RANGES.includes(r) ? r : 'rolling';
  }
  /**
   * The range's buckets now: what a bar is, how many finished ones, and the bucket it ends on (#279). A range's are
   * read on the house's calendar once a minute (they roll on a midnight, every bar's date asks them), its end at now.
   */
  private span(): BarsWindow {
    const now = this.now();
    const range = this.range;
    const minute = Math.floor(now.getTime() / 60_000);
    const kept = this.spanned;
    if (range === 'rolling' || !kept || kept.config !== this.config || kept.minute !== minute) {
      const p = this.config?.period;
      const period: Period = p === 'week' || p === 'month' ? p : 'day';
      const asked = Number(this.config?.days ?? 7);
      const span = windowOf(this.hass, now, range, {
        period,
        count: Math.max(1, Math.min(CAPS[period], Number.isFinite(asked) ? Math.round(asked) : 7)),
        year: this.config?.year,
      });
      this.spanned = { config: this.config, minute, span };
      return span;
    }
    return kept.span.current === 'none' ? kept.span : { ...kept.span, at: now };
  }
  private get period(): Period {
    return this.span().period;
  }
  private get count(): number {
    return this.span().count;
  }
  /**
   * The bucket in progress is drawn as the last bar: in a range in course always, in the last days where asked, and
   * never after a span gone by.
   */
  private get drawn(): boolean {
    const current = this.span().current;
    return current === 'drawn' || (current === 'asked' && Boolean(this.config?.include_today));
  }
  private statOf(view: EntityView): Stat {
    const s = this.config?.stat;
    return s && STATS.includes(s) ? s : defaultStat(view.attr<string>('state_class'));
  }
  /** When the sensor's counter starts again: as configured, else as Home Assistant counts it. */
  private resetOf(): Reset {
    const r = this.config?.reset;
    return r && RESETS.includes(r) ? r : 'auto';
  }
  /** Whether the sensor's bars add up (a total, money and the equivalents mean something). */
  private additiveOf(view: EntityView): boolean {
    return additive(this.statOf(view), this.resetOf(), this.period);
  }
  private get decimals(): number {
    const d = Number(this.config?.decimals ?? 1);
    return Number.isFinite(d) ? Math.max(0, Math.min(3, Math.round(d))) : 1;
  }
  private get dateStyle(): DateStyle {
    const s = this.config?.date_format;
    return s === 'weekday' || s === 'short' || s === 'date'
      ? s
      : daysOfMonth(this.range)
        ? 'short'
        : 'date';
  }
  private shows(
    key: 'show_head' | 'show_values' | 'show_axis' | 'show_grid' | 'show_dates' | 'show_facts',
  ): boolean {
    return this.config?.[key] !== false;
  }
  private headItems(view: EntityView): FactItem[] {
    const own = this.config?.head;
    return own === undefined
      ? defaultHead(this.statOf(view), this.additiveOf(view)).map((kind) => ({ kind }))
      : factsOf(own);
  }
  private factItems(): FactItem[] {
    const own = this.config?.facts;
    return own === undefined ? DEFAULT_FACTS.map((kind) => ({ kind })) : factsOf(own);
  }
  /** The sensors a share is of. */
  private shareIds(view: EntityView): string[] {
    return [
      ...new Set(
        [...this.headItems(view), ...this.factItems()]
          .filter((item) => item.kind === 'share' && typeof item.of === 'string' && item.of)
          .map((item) => item.of as string),
      ),
    ];
  }

  /**
   * The sensors the bars sum (`entities`), those the house has and the statistics integrations import (#274); none:
   * the card's sensor alone.
   */
  private partIds(): string[] {
    return [
      ...new Set(
        idsOf(this.config?.entities).filter((id) => {
          const view = this.entity(id);
          return view.status !== 'missing' || this.recorded.imported(view);
        }),
      ),
    ];
  }

  protected override watched(): readonly string[] {
    const view = this.entity();
    return [...new Set([view.id, ...this.partIds(), ...this.shareIds(view)])].filter(Boolean);
  }

  private now(): Date {
    const frozen = this.config?._now;
    if (frozen) {
      const date = new Date(frozen);
      if (!Number.isNaN(date.getTime())) return date;
    }
    return new Date();
  }

  /* ---------- the recorder ---------- */

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.loadBars();
  }

  /**
   * The card's sensor and those its bars sum as they are read: one no longer in the house, or a statistic an
   * integration imports (#274), as the recorder describes it (its unit, its state class, an imported one's name), so
   * its bars are asked and drawn as they were.
   */
  protected override entity(id: string | undefined = this.config?.entity): EntityView {
    const view = super.entity(id);
    return id === this.config?.entity || idsOf(this.config?.entities).includes(view.id)
      ? this.recorded.view(view)
      : view;
  }

  /**
   * The unit the figures read in: the card's own where the sensor's converts to it (energy, power, volume, distance),
   * else the sensor's — a unit that cannot be reached is ignored rather than written on figures it does not measure.
   */
  private unitOf(view: EntityView): string {
    const own = this.config?.unit;
    return own && convertible(view.unit, own) ? own : view.unit;
  }

  /** The bucket in progress counts: drawn, or a readout or a fact says it; a span gone by has none. */
  private readsCurrent(view: EntityView): boolean {
    return (
      this.span().current !== 'none' &&
      (this.drawn ||
        [...this.headItems(view), ...this.factItems()].some((item) => item.kind === 'today'))
    );
  }

  /**
   * How a sensor's bars are asked: by what it is, the card's stat and window (a span gone by up to its end), its
   * counter's reset and the unit.
   */
  private requestOf(view: EntityView, reset: Reset, span: BarsWindow, unit: string): BarsRequest {
    return {
      id: view.id,
      period: span.period,
      count: span.count,
      stat: this.statOf(this.entity()),
      reset,
      source: this.config?.source === 'history' ? 'history' : 'auto',
      kind: kindOf(view.attr<string>('state_class')),
      unit,
      own: view.unit,
      now: span.at,
      ...(span.current === 'none' ? { ended: true } : {}),
    };
  }

  /**
   * The reads the card makes now, each with its key: its sensor's bars (or those of each sensor it sums, asked
   * together), what Home Assistant has counted of the bucket in progress where the bars are its count and that bucket
   * is read live, and the bars of each sensor a share is of (each by its own reset, the bucket in progress counted
   * where it is drawn).
   */
  private reads(): Array<{ readonly due: () => boolean; readonly run: () => void }> {
    const hass = this.hass;
    const view = this.entity();
    const parts = this.partIds().map((id) => this.entity(id));
    // a sensor out of reach, even one no longer there, keeps what the recorder holds of it; an imported statistic is
    // asked once the recorder has said what it keeps of it
    if (!hass || ![view, ...parts].every((of) => this.recorded.ready(of))) return [];
    // the bucket in progress is asked at now, which a span gone by ends before
    const span = this.span();
    const now = span.at;
    const live = !this.config?._now;
    const out: Array<{ due: () => boolean; run: () => void }> = [];
    const sensor = (
      of: EntityView,
      request: BarsRequest,
      memory: Sensor,
      counts: boolean,
      onBars: (record: BarsRecord | null) => void,
      onCounted: (counted: CountedBucket) => void,
      onFail: () => void = () => undefined,
      load = (): Promise<BarsRecord | null> => fetchBars(hass, request),
    ): void => {
      const key = barsKey(hass, request);
      out.push({
        due: () => memory.bars.due(key),
        run: () => memory.bars.ask(key, load, onBars, onFail),
      });
      const plan = questionFor(
        request.kind,
        request.stat,
        request.reset,
        request.period,
        request.source,
      );
      if (!counts || !live || plan.from !== 'rows' || plan.stat !== 'change') return;
      const start = bucketStarts(hass, now, request.period, 0).current;
      const withReset = of.attr('last_reset') !== undefined;
      const counted = countedKey(request.id, request.unit, start, now);
      out.push({
        due: () => memory.counting.due(counted),
        run: () =>
          memory.counting.ask(
            counted,
            () => fetchCounted(hass, request.id, request.unit, start, now, withReset),
            (answer) => onCounted({ start, counted: answer }),
          ),
      });
    };
    const reset = this.resetOf();
    const counts = this.readsCurrent(view);
    if (!parts.length)
      sensor(
        view,
        this.requestOf(view, reset, span, this.unitOf(view)),
        this.own,
        counts,
        (record) => {
          this.record_ = record;
          this.failed_ = false;
        },
        (counted) => (this.counted_ = counted),
        () => (this.failed_ = true),
      );
    // the sensors it sums, in the card's unit where theirs converts to it: their rows asked in one question
    const requests = parts.map((of) => this.requestOf(of, reset, span, this.shareUnit(of)));
    parts.forEach((of, i) =>
      sensor(
        of,
        requests[i] as BarsRequest,
        memoryOf(this.partSensors, of.id),
        counts,
        (record) => {
          this.parts_ = { ...this.parts_, [of.id]: { ...this.parts_[of.id], record } };
          this.failed_ = false;
        },
        (counted) =>
          (this.parts_ = { ...this.parts_, [of.id]: { ...this.parts_[of.id], counted } }),
        () => (this.failed_ = true),
        () => fetchBarsOf(hass, requests).then((records) => records[i] ?? null),
      ),
    );
    const drawn = this.drawn;
    for (const id of this.shareIds(view)) {
      const of = this.entity(id);
      if (of.status === 'missing') continue;
      sensor(
        of,
        this.requestOf(of, 'auto', span, this.shareUnit(of)),
        memoryOf(this.shareSensors, id),
        drawn,
        (record) => (this.shares_ = { ...this.shares_, [id]: { ...this.shares_[id], record } }),
        (counted) => (this.shares_ = { ...this.shares_, [id]: { ...this.shares_[id], counted } }),
      );
    }
    return out;
  }

  /** Whether the card must ask again: an hour compiled, the window rolled, five minutes counted, a failed read's minute up. */
  private due(): boolean {
    return this.reads().some((read) => read.due());
  }

  /**
   * Once per sensor, window and hour (asked again a minute after the hour turns, and when the window rolls at
   * midnight); the bars on screen stay until the new ones arrive, unless the window itself changed.
   */
  private loadBars(): void {
    const view = this.entity();
    if (!this.hass || !this.recorded.ready(view)) return;
    const request = this.requestOf(view, this.resetOf(), this.span(), this.unitOf(view));
    // a range keeps its bars on screen as its days roll (this month's grows a bar at midnight)
    const range = this.range;
    const shape =
      range === 'rolling' ? `${this.period}|${this.count}` : `${range}|${this.config?.year ?? ''}`;
    const window = `${[view.id, ...this.partIds()].join(',')}|${shape}|${request.stat}|${request.reset}|${request.source}|${request.unit}`;
    if (window !== this.window) {
      if (this.window) {
        this.record_ = undefined;
        this.counted_ = undefined;
        this.parts_ = {};
        this.failed_ = false;
      }
      this.window = window;
    }
    for (const read of this.reads()) read.run();
  }

  /* ---------- words and figures ---------- */

  /**
   * A figure as the locale writes it, to its decimals, rounded from the value freed of a float's noise (`exact`):
   * today's count carried on to the reading now is a sum, and a sum of 10.45 that reads 10.5 must read 11.1 once the
   * sensor is 0.6 on, not 11.0 for the 1e-12 the binary sum fell short of 11.05 by.
   */
  private figure(value: number | null, decimals = this.decimals): string {
    if (value === null || !Number.isFinite(value)) return '—';
    return withMinus(
      formatNumber(this.hass, exact(value), { digits: decimals, minDigits: decimals }),
    );
  }

  /** The bucket's date as a bar says it: "Oct 03", "Fri" or "3"; a month "Oct". */
  private dateLabel(start: number, style: DateStyle = this.dateStyle): string {
    const period = this.period;
    const opts: Intl.DateTimeFormatOptions =
      period === 'month'
        ? style === 'short'
          ? { month: 'narrow' }
          : { month: 'short' }
        : style === 'weekday' && period === 'day'
          ? { weekday: 'short' }
          : style === 'short'
            ? { day: 'numeric' }
            : { day: '2-digit', month: 'short' };
    const zone = houseZone(this.hass);
    if (zone) opts.timeZone = zone;
    // the middle of the bucket's first day: the same date whatever a clock change did to the midnight
    return dateFormat(this.hass?.language ?? 'en', opts).format(new Date(start + 12 * HOUR));
  }

  /**
   * The default sub, the range in words (#279): "Last 7 days", "Last week", and "· Today" when the bucket in progress is
   * drawn; "This month", "This year"; a span gone by as a card following a date picker names it, "September" (its year
   * where it is not this one) or "2025".
   */
  private periodLine(): string {
    const span = this.span();
    if (span.current === 'drawn')
      return strings(this.hass, span.period === 'day' ? 'this_month' : 'this_year');
    if (span.current === 'none') {
      const [first] = bucketStarts(this.hass, span.at, span.period, span.count).finished;
      return rangeWords(this.hass, { start: new Date(first ?? span.at), end: span.at }, this.now());
    }
    const n = span.count;
    const line = plural(this.hass, `history-bars.last_${span.period}s`, n, { count: n });
    return this.drawn ? `${line} · ${this.currentWord()}` : line;
  }

  /** "Today", "This week", "This month". */
  private currentWord(): string {
    const period = this.period;
    return period === 'day'
      ? this.t('common.today')
      : strings(this.hass, period === 'week' ? 'this_week' : 'this_month');
  }

  /** A fact's label: its own name, else its kind's word. */
  private factLabel(item: FactItem, shareName: string): string {
    if (item.name) return item.name;
    switch (item.kind) {
      case 'total':
        return strings(this.hass, 'kind_total');
      case 'average':
        return strings(
          this.hass,
          this.period === 'day' ? 'avg_day' : this.period === 'week' ? 'avg_week' : 'avg_month',
        );
      case 'highest':
        return strings(this.hass, 'kind_highest');
      case 'lowest':
        return strings(this.hass, 'kind_lowest');
      case 'today':
        return this.currentWord();
      case 'co2':
        return strings(this.hass, 'kind_co2');
      case 'trees':
      case 'km':
        return strings(this.hass, 'equivalent');
      case 'share':
        return strings(this.hass, 'share_of', { name: shareName });
      case 'money':
        return strings(this.hass, 'money_est');
      case 'template':
        return '';
    }
  }

  /**
   * The total of the sensor a share is of, summed as the card's own (its bucket in progress live where it is drawn;
   * none where its bars do not add up), in the card's unit: null when it cannot be read, undefined while it loads.
   */
  private shareTotal(item: FactItem, drawn: boolean, scale: Scale): number | null | undefined {
    if (!item.of) return null;
    const share = this.shares_[item.of];
    if (share?.record === undefined) return undefined;
    if (share.record === null) return null;
    const of = this.entity(item.of);
    const record = share.record;
    const current = this.liveCurrent(record, of, share.counted, this.shareUnit(of));
    const total = summarise(
      record.buckets.map((b) => b.value),
      current,
      {
        drawn,
        additive: additive(this.statOf(this.entity()), 'auto', this.period),
      },
    ).total;
    return total === null ? null : this.scaled(total, scale);
  }

  /** The unit a share's sensor is asked in: the card's sensor's, where its own converts to it. */
  private shareUnit(of: EntityView): string {
    const unit = this.unitOf(this.entity());
    return convertible(of.unit, unit) ? unit : of.unit;
  }

  /**
   * The bucket in progress as it is now: as compiled, carried on to the sensor's reading now — from Home Assistant's
   * count of it (as it counts it) or from the last compiled reading.
   */
  private liveCurrent(
    record: BarsRecord,
    view: EntityView,
    counted: CountedBucket | undefined,
    unit: string,
  ): number | null {
    return withLive(
      record.current,
      record.live,
      this.readingOf(view, unit),
      this.now().getTime(),
      counted && counted.start === record.current.start
        ? { counted: counted.counted, stateClass: view.attr<string>('state_class') }
        : undefined,
    );
  }

  /**
   * The sensor's reading now, in the unit its bars are in: none under a test's frozen clock (it has no now to read),
   * nor for a sensor whose state is not a number — the compiled value stays.
   */
  private readingOf(view: EntityView, unit: string): Reading | null {
    if (this.config?._now || view.number === null || !isUsable(view)) return null;
    const lastReset = Date.parse(String(view.attr('last_reset') ?? ''));
    return {
      value: convert(view.number, view.unit, unit),
      lastReset: Number.isFinite(lastReset) ? lastReset : null,
    };
  }

  /** A raw statistic in the shown unit (a Wh series read in kWh). */
  private scaled(raw: number, scale: Scale): number {
    return raw / scale.divisor;
  }

  /** A fact as text: its label, its figure in its unit, its circle and its tap. */
  private factText(
    item: FactItem,
    summary: Summary,
    context: Omit<FactContext, 'shareOf'>,
    scale: Scale,
    drawn: boolean,
  ): FactCell {
    const of = item.kind === 'share' && item.of ? this.entity(item.of) : null;
    const figure = factFigure(item, summary, {
      ...context,
      shareOf: item.kind === 'share' ? this.shareTotal(item, drawn, scale) : null,
    });
    const text =
      item.kind === 'template'
        ? this.texts.resolve(item.template ?? '', this.config?.entity)
        : this.figure(figure.value, figure.decimals);
    const value = text === '—' || text === '' ? '—' : text;
    return {
      item,
      label: this.factLabel(item, of?.name ?? ''),
      value,
      unit: value === '—' ? '' : figure.unit,
      icon: item.icon ?? FACT_ICONS[item.kind],
      tone: toneOf({ color: item.color }, 'neutral'),
      accent: this.accents.item(item.color),
      entity: of?.id ?? this.config?.entity,
    };
  }

  /* ---------- the render ---------- */

  protected override get quiet(): boolean {
    return historyBarsQuiet(this.config);
  }

  protected renderCard(): TemplateResult {
    const view = this.entity();
    const name = this.nameFor(view, this.config?.name);
    // out of reach, the card is the live one in the off skin (the owner's rule, 1.9): its head opens its line with the
    // state, its bars are the recorder's and stay
    // the sensors the bars are read from, each with what the card has of it: its own, or those it sums (#183) — out
    // of reach only where every one is
    const parts = this.partIds().map((id) => this.entity(id));
    const sources: ReadonlyArray<{ readonly view: EntityView; readonly bars: ShareBars }> =
      parts.length
        ? parts.map((of) => ({ view: of, bars: this.parts_[of.id] ?? {} }))
        : [{ view, bars: { record: this.record_, counted: this.counted_ } }];
    const unusable = sources.every(({ view: of }) => !isUsable(of) && !this.recorded.imported(of));
    const tone: Tone = unusable ? 'off' : toneOf(this.config, 'accent');
    const variant = this.variant;
    const width = this.contentWidth;
    const record = sumRecords(sources.map(({ bars }) => bars.record));
    const failed = record === undefined && this.failed_;
    const loading = record === undefined && !failed;
    const span = this.span();
    const drawn = this.drawn;

    // the bucket in progress, live (each sensor's carried on to its reading now; none after a span gone by); the buckets
    // drawn in the unit shown (a Wh series reads in kWh when its figures ask for it), the one in progress last where it
    // is drawn
    const asked = this.unitOf(view);
    const live =
      record && span.current !== 'none'
        ? sumOf(
            sources.map(({ view: of, bars }) =>
              bars.record
                ? this.liveCurrent(bars.record, of, bars.counted, this.shareUnit(of))
                : null,
            ),
          )
        : null;
    const buckets: readonly Bucket[] = record
      ? [...record.buckets, ...(drawn ? [{ ...record.current, value: live }] : [])]
      : [];
    const scale = this.scaleOf(buckets, record?.buckets.length ?? 0, asked);
    const values = buckets.map((b) => (b.value === null ? null : this.scaled(b.value, scale)));
    const current = live === null ? null : this.scaled(live, scale);
    const summary = summarise(values.slice(0, record?.buckets.length ?? 0), current, {
      drawn,
      additive: this.additiveOf(view),
    });
    const unit = scale.unit;
    const running = drawn && buckets.length ? buckets.length - 1 : null;

    const context: Omit<FactContext, 'shareOf'> = {
      unit,
      decimals: this.decimals,
      kwh: this.kwhOf(summary.total, scale),
      price: typeof this.config?.price === 'number' ? this.config.price : undefined,
      co2Factor: typeof this.config?.co2_factor === 'number' ? this.config.co2_factor : FACTORS.co2,
      currency: currencySymbol(this.hass),
      trees: strings(this.hass, 'unit_trees'),
    };
    const readouts = this.headItems(view).map((item) =>
      this.factText(item, summary, context, scale, drawn),
    );
    const facts =
      variant === 'full' && this.shows('show_facts')
        ? this.factItems().map((item) => this.factText(item, summary, context, scale, drawn))
        : [];

    // the readout under the pointer: the bar's day (the one in progress by its word, "Today") and its value, in
    // place of the row
    const read = this.scrubber.value;
    const hovered = record && buckets.length && read !== null ? this.barAt(read) : null;
    const hoveredBucket = hovered === null ? undefined : buckets[hovered];
    const hoveredValue = hovered === null ? null : (values[hovered] ?? null);
    const shownReadouts: StatText[] = hoveredBucket
      ? [
          {
            label: this.barLabel(hoveredBucket, hovered === running),
            value: this.figure(hoveredValue),
            unit: hoveredValue === null ? '' : unit,
          },
        ]
      : readouts;

    // a sensor that cannot be read now opens its line with the state (the history stays): the first segment never
    // gives way, where a badge in a narrow head would
    // the card's own words in the period's place (`ownText`: words, an entity's state, a template held blank)
    const own = this.ownText(this.config?.subtitle);
    const period = own?.text ?? this.periodLine();
    const sub = unusable ? `${stateText(this.hass, view)} · ${period}` : period;
    const showHead = this.shows('show_head');
    // the readouts sit beside the title only on a wide card where nothing of the head gives way for them
    const tryHead =
      showHead && variant !== 'mini' && readouts.length > 0 && width >= READOUTS_IN_HEAD;
    // "Last 7 days" is "7 days" where half a section cannot hold it (nl "Afgelopen 7 dagen"); a missing sensor's
    // "Entity not found" is "Not found" (ja エンティティが見つかりません → 見つかりません)
    const shorter =
      own && !unusable
        ? own.shorter
        : sub === this.periodLine() &&
            span.current === 'asked' &&
            span.period === 'day' &&
            span.count > 1
          ? [plural(this.hass, 'page.days', span.count)]
          : unusable && view.status === 'missing'
            ? [`${this.t('state.not_found')} · ${period}`]
            : [];
    let fitted = this.head.fit({
      width,
      title: name,
      sub,
      shorter,
      ...(tryHead ? { trailing: this.readoutsWidth(readouts) } : {}),
    });
    const inHead = tryHead && fitted.icon && fitted.sub === sub;
    if (tryHead && !inHead) fitted = this.head.fit({ width, title: name, sub, shorter });

    const chart =
      variant === 'mini'
        ? nothing
        : loading
          ? html`<div
              class="fv-skeleton hb-skeleton"
              style="height:${this.chartHeight(variant)}px"
            ></div>`
          : record === null || record === undefined
            ? html`<div class="hb-empty">${this.renderNone(view, failed, width)}</div>`
            : this.renderChart(buckets, values, unit, tone, unusable, { hovered, running }, name);

    return html`<article class="fv-card ${unusable ? 'is-unavailable is-off' : ''}" data-card>
      ${
        showHead
          ? head({
              icon: fitted.icon ? (this.config?.icon ?? 'chart') : null,
              small: fitted.small,
              tone,
              title: name,
              sub: fitted.sub,
              trailing: inHead
                ? this.renderReadouts(shownReadouts, readouts, 'head')
                : fitted.badge,
              cut: fitted.cut,
              ...this.headActions(this.actsOn(view)),
              name: true,
            })
          : nothing
      }
      ${
        variant === 'mini'
          ? this.renderMini(shownReadouts, readouts, values, running, tone, loading, !record)
          : inHead || !readouts.length
            ? nothing
            : this.renderReadouts(shownReadouts, readouts, showHead ? 'row' : 'first')
      }
      ${chart} ${facts.length && record ? this.renderFacts(facts) : nothing}
    </article>`;
  }

  /**
   * The chart's place when there are no bars: the recorder could not be read (asked again in a minute), or it knows
   * nothing yet of the sensor — no statistics, or, read from the history, none recorded.
   */
  private renderNone(view: EntityView, failed: boolean, width: number): TemplateResult {
    const plan = questionFor(
      kindOf(view.attr<string>('state_class')),
      this.statOf(view),
      this.resetOf(),
      this.period,
      this.config?.source === 'history' ? 'history' : 'auto',
    );
    const [title, hint] = failed
      ? (['read_failed', 'read_failed_hint'] as const)
      : plan.from === 'history'
        ? (['no_history', 'no_history_hint'] as const)
        : (['no_stats', 'no_stats_hint'] as const);
    return this.head.empty('chart', strings(this.hass, title), strings(this.hass, hint), width);
  }

  /**
   * A bar's name as the scrub reads it: its date ("Oct 03"), a week by its days ("5–11 Oct"), a month by its month and
   * year ("October 2026", "Oct 2026" where the row holds no more: `bucketWords`, #305); the one in progress by its word
   * ("Today").
   */
  private barLabel(bucket: Bucket, running: boolean): string {
    if (running) return this.currentWord();
    const period = this.period;
    return period === 'week' || period === 'month'
      ? bucketWords(this.hass, bucket.start, period, {
          fits: (words) => this.ruler.width('fv-readout__label', words) <= this.contentWidth,
        })
      : this.dateLabel(bucket.start, 'date');
  }

  /**
   * The unit the figures read in: the recorder's answer as asked, or a scalable unit brought up to the size a typical
   * bar asks for (a Wh meter's days read in kWh): the finished bars' (the one in progress where none has anything),
   * so one spike — Home Assistant counting a meter's whole reading again after a restart — reads in the days' unit
   * ("18,280.2 kWh") and never writes them "0.0 MWh". Never down: a kWh meter's small days stay in kWh.
   */
  private scaleOf(buckets: readonly Bucket[], finished: number, asked: string): Scale {
    if (this.config?.unit === asked || !SCALABLE.test(asked)) return { unit: asked, divisor: 1 };
    const base = toBase(1, asked);
    const values = buckets.map((b) => b.value);
    const scale = scaleFor(
      (typical(values.slice(0, finished)) || typical(values)) * base.value,
      base.unit,
    );
    // the recorder answered in the asked unit: the divisor brings that unit to the one chosen
    const divisor = scale.divisor / base.value;
    return divisor > 1 ? { unit: scale.unit, divisor } : { unit: asked, divisor: 1 };
  }

  /** The total in kWh when the figures are energy, for the equivalents; null otherwise. */
  private kwhOf(total: number | null, scale: Scale): number | null {
    if (total === null) return null;
    const base = toBase(total, scale.unit);
    return base.unit === 'Wh' ? base.value / 1000 : null;
  }

  private chartHeight(variant: BarsVariant): number {
    return (
      (variant === 'compact' ? PLOT_COMPACT : PLOT) +
      (variant === 'full' && this.shows('show_values') ? VALUES : HEADROOM) +
      (this.shows('show_dates') ? DATES : 0)
    );
  }

  /** The room a row of readouts takes beside the title: each at its widest line, a divider between them. */
  /** The widest of the readouts: what an equal cell must hold. */
  private readoutsWidest(items: readonly StatText[]): number {
    return Math.max(
      0,
      ...items.map((item) =>
        Math.max(
          this.ruler.width('fv-readout__label', item.label),
          this.ruler.width(
            'fv-readout fv-readout--s > fv-readout__value',
            item.value,
            'fv-unit',
            item.unit ?? '',
          ),
        ),
      ),
    );
  }

  private readoutsWidth(items: readonly StatText[]): number {
    return items.reduce(
      (sum, item, i) =>
        sum +
        Math.max(
          this.ruler.width('fv-readout__label', item.label),
          this.ruler.width(
            'fv-readout fv-readout--s > fv-readout__value',
            item.value,
            'fv-unit',
            item.unit ?? '',
          ),
        ) +
        (i ? DIVIDER : 0),
      0,
    );
  }

  /**
   * The readouts: beside the title (`head`), on their own row under it (`row`), or first on the card when the head
   * is off (`first`) — in one line with dividers while it holds them, else folded into equal columns.
   */
  private renderReadouts(
    shown: readonly StatText[],
    resting: readonly FactCell[],
    place: 'head' | 'row' | 'first',
  ): TemplateResult {
    const width = this.contentWidth;
    // beside the title the readouts take their natural widths; on their own row they share it in equal columns, so
    // the line holds only while the widest fits a cell
    const line =
      place === 'head' ||
      this.readoutsWidest(resting) * resting.length + DIVIDER * (resting.length - 1) <= width;
    const columns = line ? resting.length : statsColumns(this.ruler, width, resting);
    // folded into columns, the readouts take the size the widest figure fits at (the sensor card's rule)
    const size = line ? 's' : statsSize(this.ruler, width, resting, columns);
    // in one column, a label wider than the card's whole column ("Media giornaliera" at 152) is untracked (`readout`)
    const untracked =
      columns === 1 &&
      resting.some(({ label }) => this.ruler.width('fv-readout__label', label) > width);
    const cells = shown.map((text, i) => {
      // a readout answers only what it says (#179): nothing by default
      const { onTap, onHold } = this.pressOf(resting[i]?.item, resting[i]?.entity, null, null);
      const press = onTap ?? onHold;
      return html`<div
        class="hb-readout ${press ? 'hb-readout--tap' : ''}"
        role=${press ? 'button' : nothing}
        tabindex=${press ? '0' : nothing}
        data-target=${press ? '' : nothing}
        .fvTap=${onTap}
        .fvHold=${onHold}
        @pointerdown=${press ? startPress : nothing}
        @click=${press ? clickPress : nothing}
        @contextmenu=${onHold ? preventMenu : nothing}
        @keydown=${activateKey(onTap, onHold)}
      >
        ${readout({ label: text.label, value: text.value, unit: text.unit ?? '', size, untracked })}
      </div>`;
    });
    if (line)
      return html`<div
        class="hb-readouts ${place === 'head' ? 'hb-readouts--head' : place === 'row' ? 'hb-readouts--row' : 'hb-readouts--first'}"
      >
        ${cells}
      </div>`;
    return html`<div
      class="hb-cols fv-cols ${resting.length % columns ? 'hb-cols--odd' : ''}"
      style="grid-template-columns:repeat(${columns}, minmax(0, 1fr))${place === 'first' ? ';margin-top:0' : ''}"
    >
      ${cells}
    </div>`;
  }

  /** The mini row: the readouts that fit beside a sparkline of the bars, the sparkline alone giving way last. */
  private renderMini(
    shown: readonly StatText[],
    resting: readonly FactCell[],
    values: ReadonlyArray<number | null>,
    running: number | null,
    tone: Tone,
    loading: boolean,
    none: boolean,
  ): TemplateResult {
    const width = this.contentWidth;
    let kept = resting.length;
    while (kept > 1 && this.readoutsWidth(resting.slice(0, kept)) + 12 + SPARK_MIN > width)
      kept -= 1;
    const sparkWidth = width - (kept ? this.readoutsWidth(resting.slice(0, kept)) + 12 : 0);
    const spark = sparkWidth >= SPARK_MIN && !none;
    // without a head the sparkline is the card's button
    const tap = this.chartIsButton ? this.chartTap : null;
    return html`<div class="hb-mini">
      ${kept ? this.renderReadouts(shown.slice(0, shown.length === 1 ? 1 : kept), resting.slice(0, kept), 'head') : nothing}
      ${
        spark
          ? loading
            ? html`<div class="fv-skeleton hb-spark"></div>`
            : html`<div
                class="hb-spark fv-tone--${tone} ${tap ? 'hb-spark--tap' : ''} ${this.chartStyle.animate ? '' : 'is-still'}"
                @click=${tap ?? nothing}
              >
                ${this.renderSpark(values, running, Math.floor(sparkWidth / 4) * 4)}
              </div>`
          : nothing
      }
    </div>`;
  }

  /**
   * The mini row's sparkline: a bar per bucket on a zero line that sits where the values put it — the bars below
   * zero hang from it in their own colour rather than being cut to nothing — the one in progress lighter.
   */
  private renderSpark(
    values: ReadonlyArray<number | null>,
    running: number | null,
    width: number,
  ): TemplateResult {
    const h = 48;
    const style = this.chartStyle;
    // minimal: a thin line through the bars' values ending in its dot, a gap where one is missing
    if (style.preset === 'minimal')
      return drawChart({
        frame: { width, height: h, headroom: 4, pad: 4 },
        series: [{ values }],
        style,
        id: `${this.gradient}-spark`,
      });
    const gap = 4;
    const count = Math.max(1, values.length);
    const bar = Math.max(2, Math.floor((width - gap * (count - 1)) / count));
    const x0 = Math.floor((width - (bar * count + gap * (count - 1))) / 2);
    const known = values.filter((v): v is number => v !== null && Number.isFinite(v));
    const above = Math.max(0, ...known);
    const below = Math.max(0, ...known.map((v) => -v));
    const span = Math.max(0.0001, above + below);
    const zero = Math.round((above / span) * h);
    const negative = this.accents.item(this.config?.negative_color);
    const current = this.accents.item(this.config?.current_color);
    return html`<svg width=${width} height=${h} viewBox="0 0 ${width} ${h}" aria-hidden="true">
      ${values.map((v, i) => {
        const tall = v === null || v === 0 ? 2 : Math.max(4, Math.round((Math.abs(v) / span) * h));
        const down = v !== null && v < 0;
        const own = i === running ? current : down ? negative : undefined;
        return svg`<rect class="fv-vbar fv-vbar--on ${down ? 'is-negative' : ''} ${i === running ? 'is-current' : ''} ${own ? 'hb-own' : ''}" data-accent=${own ?? nothing} x=${x0 + i * (bar + gap)} y=${down ? zero : Math.max(0, zero - tall)} width=${bar} height=${tall} rx=${Math.min(3, bar / 2)} style="animation-delay:${i * 18}ms"></rect>`;
      })}
    </svg>`;
  }

  /** The bar a pointer at `fraction` of the chart's width is over (the scale's column counts as the first bar's). */
  private barAt(fraction: number): number {
    const { inset, slot, count } = this.plot;
    if (!count) return 0;
    const x = fraction * this.contentWidth - inset;
    return Math.max(0, Math.min(count - 1, Math.floor(x / slot)));
  }

  /** The middle of the bar at `fraction` of the chart's width, as a fraction of it: where a reading snaps to. */
  private barMiddle(fraction: number): number {
    const { inset, slot, count } = this.plot;
    const width = this.contentWidth;
    return count && width > 0 ? (inset + (this.barAt(fraction) + 0.5) * slot) / width : fraction;
  }

  /** A press on the chart begins: where and when, for telling a tap from a reading. */
  private readonly onPress = (event: PointerEvent): void => {
    this.press = { x: event.clientX, y: event.clientY, at: event.timeStamp, moved: false };
  };

  private readonly onPressMove = (event: PointerEvent): void => {
    const press = this.press;
    if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > STILL)
      press.moved = true;
  };

  /** What the card's taps act on: an imported statistic has no entity for more-info to open. */
  private actsOn(view: EntityView): string {
    return this.recorded.imported(view) ? '' : view.id;
  }

  /** Without a head the chart is the card's button, where its tap has something to do. */
  private get chartIsButton(): boolean {
    return (
      !this.shows('show_head') && actionRuns(this.config?.tap_action, this.actsOn(this.entity()))
    );
  }

  /**
   * A tap on the chart of a card without a head runs the card's `tap_action`: a still and short press only — one that
   * travelled or was held was a reading of the bars.
   */
  private readonly chartTap = (event: MouseEvent): void => {
    const press = this.press;
    this.press = null;
    if (press && (press.moved || event.timeStamp - press.at > TAP)) return;
    this.tapChart();
  };

  /** The card's tap from a chart that is its button, waiting for a second where a double tap is set (#179). */
  private tapChart(): void {
    this.pressOf(this.config, this.actsOn(this.entity())).onTap?.();
  }

  /**
   * The keys that read the chart without a pointer, the engine's (← → a bar, Shift five, Home and End its ends,
   * Escape lets go); Enter and Space tap a chart that is the card's button (no head).
   */
  private readonly onKey = (event: KeyboardEvent): void => {
    if ((event.key === 'Enter' || event.key === ' ') && this.chartIsButton) {
      event.preventDefault();
      this.tapChart();
    } else if (this.plot.count) this.scrubber.key(event, this.plot.slot / this.contentWidth);
  };

  /**
   * The chart: the bars in the card's ink with a soft gradient (those below zero and the one in progress in colours
   * of their own where asked; the one in progress lighter, edged with a dashed line), their values above them (all or
   * none), a nice scale with its unit rotated beside it and dashed gridlines across, the dates under them thinned to
   * what the row holds.
   */
  private renderChart(
    buckets: readonly Bucket[],
    values: ReadonlyArray<number | null>,
    unit: string,
    tone: Tone,
    unusable: boolean,
    { hovered, running }: { readonly hovered: number | null; readonly running: number | null },
    name: string,
  ): TemplateResult {
    const width = this.contentWidth;
    const full = this.variant === 'full';
    const showValues = full && this.shows('show_values');
    const showAxis = full && this.shows('show_axis');
    const showGrid = full && this.shows('show_grid');
    const showDates = this.shows('show_dates');
    const plotHeight = full ? PLOT : PLOT_COMPACT;
    const top = showValues ? VALUES : HEADROOM;
    const height = top + plotHeight + (showDates ? DATES : 0);
    const known = values.filter((v): v is number => v !== null);
    const ticks = niceTicks(Math.min(0, ...known), Math.max(0, ...known));
    const tickTexts = ticks.ticks.map((t) => this.figure(t, ticks.decimals));
    const tickWidth = showAxis
      ? Math.max(0, ...tickTexts.map((t) => this.ruler.width('ax-tick', t)))
      : 0;
    const inset = showAxis ? (unit ? UNIT_COLUMN : 0) + tickWidth + AXIS_GAP : 0;
    const plotWidth = Math.max(1, width - inset);
    const count = buckets.length;
    const { slot, bar, radius } = barGeometry(count, plotWidth);
    this.plot = { inset, slot, count };
    const span = ticks.max - ticks.min;
    const y = (v: number): number =>
      span > 0 ? top + plotHeight - ((v - ticks.min) / span) * plotHeight : top + plotHeight;
    const zero = y(0);

    // the values over the bars: all of them, or none where one would not hold its slot
    const valueTexts = values.map((v) => (v === null ? '' : this.figure(v)));
    const valuesHold =
      showValues &&
      Math.max(0, ...valueTexts.map((t) => this.ruler.width('hb-value', t))) <= slot - 2;
    // the dates thinned to what the row holds, the last bar always read: every n-th by the widest label, and one
    // more where a label kept inside the plot at an end would crowd its neighbour
    const dateTexts = buckets.map((b) => this.dateLabel(b.start));
    const dateWidths = dateTexts.map((t) => this.ruler.width('hb-date', t));
    let dateStep = thinStep(Math.max(0, ...dateWidths), slot);
    let dated = labelled(count, dateStep);
    const placedDates = (): Placed[] =>
      dated.flatMap((on, i) =>
        on
          ? [
              {
                x: Number(
                  this.clampedX(inset + i * slot + slot / 2, dateWidths[i] ?? 0, inset, width),
                ),
                width: dateWidths[i] ?? 0,
              },
            ]
          : [],
      );
    while (dateStep < count && !labelsApart(placedDates())) dated = labelled(count, ++dateStep);
    const dateY = top + plotHeight + 8 + 12;

    // the colours of their own: the bars below zero, the one in progress (each its gradient, as the bars' is, in
    // classic; their colour, flat, in a style)
    const style = this.chartStyle;
    const classic = style.preset === 'classic';
    const negative = this.accents.item(this.config?.negative_color);
    const current = this.accents.item(this.config?.current_color);
    const own = (accent: string | undefined, id: string) =>
      accent
        ? svg`<linearGradient id=${id} x1="0" y1="0" x2="0" y2="1" data-accent=${accent} style="--ink:var(--fluvy-accent)">${this.stops()}</linearGradient>`
        : nothing;
    // the bars a highlight lights (the bars style's): the highest, the lowest, both, or the one in progress; the
    // rest go quiet
    const pick = style.highlight;
    const at = (sign: 1 | -1): number =>
      values.reduce<number>(
        (best, v, i) =>
          v !== null && (best < 0 || sign * v > sign * (values[best] as number)) ? i : best,
        -1,
      );
    const [highest, lowest] = [at(1), at(-1)];
    const lit = (i: number): boolean =>
      pick === 'none' ||
      ((pick === 'max' || pick === 'both') && i === highest) ||
      ((pick === 'min' || pick === 'both') && i === lowest) ||
      (pick === 'current' && i === running);

    const drawn = buckets.map((_bucket, i) => {
      const v = values[i] ?? null;
      const cx = inset + i * slot + slot / 2;
      const x = (cx - bar / 2).toFixed(1);
      const empty = v === null || v === 0 || span === 0;
      const below = v !== null && v < 0;
      const hover = hovered === i ? 'is-hover' : '';
      const now = running === i ? 'is-current' : '';
      const accent = now ? current : below ? negative : undefined;
      const fill = accent
        ? `;--hb-fill:${classic ? `url(#${this.gradient}-${now ? 'current' : 'negative'})` : 'var(--fluvy-accent)'};--hb-edge:var(--fluvy-accent)`
        : lit(i)
          ? ''
          : ';--hb-fill:var(--fluvy-border)';
      // a bar is at least 2 px tall, rounded at its far end and flat on the zero line (a style's at both ends, as the
      // house's bars are); a bucket with nothing in it is a quiet 2 px stub on the line
      const tall = empty ? 0 : Math.max(2, Math.round(Math.abs(y(v) - zero)));
      const rounded = !classic && style.caps === 'both' ? 'both' : below ? 'bottom' : 'top';
      const rect = empty
        ? svg`<rect class="hb-bar is-empty ${hover} ${now}" x=${x} y=${(zero - 2).toFixed(1)} width=${bar} height="2" rx=${Math.min(1, radius)}></rect>`
        : svg`<path class="hb-bar ${below ? 'is-negative' : ''} ${hover} ${now}" data-accent=${accent ?? nothing} d=${barPath(cx - bar / 2, below ? zero : zero - tall, bar, tall, radius, rounded)} style="--bar-delay:${i * 18}ms${fill}"></path>`;
      const label =
        valuesHold && !empty
          ? svg`<text class="hb-value" x=${this.clampedX(cx, this.ruler.width('hb-value', valueTexts[i] ?? ''), inset, width)} y=${below ? zero + tall + 13 : zero - tall - 4} text-anchor="middle">${valueTexts[i]}</text>`
          : nothing;
      const date =
        showDates && dated[i]
          ? svg`<text class="hb-date" x=${this.clampedX(cx, this.ruler.width('hb-date', dateTexts[i] ?? ''), inset, width)} y=${dateY} text-anchor="middle">${dateTexts[i]}</text>`
          : nothing;
      return svg`${rect}${label}${date}`;
    });

    // classic's dashes, a style's hairlines (none where the house draws none)
    const grid =
      showGrid && (classic || style.grid.axes !== 'none')
        ? gridLines(ticks.ticks.map(y), inset, width, gridClass(style))
        : nothing;
    const axis = showAxis
      ? svg`${tickLabels(
          ticks.ticks.map((t, i) => [y(t), tickTexts[i] ?? ''] as const),
          inset - AXIS_GAP,
        )}${unit ? unitLabel(unit, top, top + plotHeight) : nothing}`
      : nothing;

    const hoveredBucket = hovered === null ? undefined : buckets[hovered];
    const reading = hoveredBucket
      ? `${this.barLabel(hoveredBucket, hovered === running)} · ${this.figure(values[hovered as number] ?? null)}${values[hovered as number] === null ? '' : ` ${unit}`}`
      : name;
    // without a head the chart is the card's button: a still tap on it runs the card's tap
    const tap = this.chartIsButton;
    return html`<div
      class="hb-chart fv-tone--${unusable ? 'neutral' : tone} ${hovered !== null ? 'is-scrub' : ''} ${tap ? 'hb-chart--tap' : ''} ${style.animate ? '' : 'is-still'}"
      role=${tap ? 'button' : 'img'}
      aria-label=${reading}
      tabindex="0"
      @keydown=${this.onKey}
      @pointerdown=${tap ? this.onPress : nothing}
      @pointermove=${tap ? this.onPressMove : nothing}
      @click=${tap ? this.chartTap : nothing}
      ${scrub(this.scrubber)}
    >
      <svg width=${width} height=${height} viewBox="0 0 ${width} ${height}" data-measure="drawn">
        ${
          classic
            ? svg`<defs>
                <linearGradient id=${this.gradient} x1="0" y1="0" x2="0" y2="1">${this.stops()}</linearGradient>
                ${own(negative, `${this.gradient}-negative`)} ${own(current, `${this.gradient}-current`)}
              </defs>`
            : nothing
        }
        <g style="--hb-fill:${classic ? `url(#${this.gradient})` : 'var(--ink)'}">
          ${grid}${axis}${drawn}
        </g>
      </svg>
    </div>`;
  }

  /** A bar's soft gradient: its ink at 60 % over the card at the top, 48 % at the foot. */
  private stops(): TemplateResult {
    return svg`<stop offset="0" style="stop-color:color-mix(in srgb, var(--ink) 60%, var(--fluvy-card))"></stop><stop offset="1" style="stop-color:color-mix(in srgb, var(--ink) 48%, var(--fluvy-card))"></stop>`;
  }

  /** A label centred on its bar, kept inside the plot at the ends. */
  private clampedX(cx: number, textWidth: number, inset: number, width: number): string {
    const half = textWidth / 2;
    return Math.max(inset + half, Math.min(width - half, cx)).toFixed(1);
  }

  /**
   * The facts strip: cells of a circle, a label and a figure in equal columns — three, two or one, each with or
   * without its circle, the first fit by measure — with a divider in the gap between cells on a row.
   */
  private renderFacts(facts: readonly FactCell[]): TemplateResult {
    const width = this.contentWidth;
    const widest = Math.max(
      0,
      ...facts.map((f) =>
        Math.max(
          this.ruler.width('fv-readout__label', f.label),
          this.ruler.width(
            'fv-readout fv-readout--s > fv-readout__value',
            f.value,
            'fv-unit',
            f.unit ?? '',
          ),
        ),
      ),
    );
    // the circles first: as many columns as hold a circle with its words, else one column with the glyph alone
    let columns = 1;
    let circles = false;
    for (const n of [3, 2, 1]) {
      if (n > facts.length) continue;
      if (widest + CIRCLE <= (width - 2 * STRIP_PAD - CELL_GAP * (n - 1)) / n) {
        columns = n;
        circles = true;
        break;
      }
    }
    // a last cell alone on its row takes the whole row
    const odd = columns > 1 && facts.length % columns === 1;
    // the one-column fallback keeps the glyph alone before the words; a figure is never cut, so it takes the
    // extra-small size where the small one would not hold, and the glyph goes where even that would not
    const cell = (width - 2 * STRIP_PAD - CELL_GAP * (columns - 1)) / columns;
    const figures = (size: 's' | 'xs'): number =>
      Math.max(
        0,
        ...facts.map((f) =>
          this.ruler.width(
            `fv-readout fv-readout--${size} > fv-readout__value`,
            f.value,
            'fv-unit',
            f.unit ?? '',
          ),
        ),
      );
    let glyphs = !circles;
    let size: 's' | 'xs' = circles || figures('s') <= cell - GLYPH ? 's' : 'xs';
    if (glyphs && size === 'xs' && figures('xs') > cell - GLYPH) {
      glyphs = false;
      size = figures('s') <= cell ? 's' : 'xs';
    }
    return html`<div
      class="hb-facts ${odd ? 'hb-facts--odd' : ''}"
      style="grid-template-columns:repeat(${columns}, minmax(0, 1fr))"
    >
      ${facts.map((fact, i) => {
        // a fact's tap is its own, else its sensor's details; a hold and a double tap where set (#179)
        const { onTap, onHold } = this.pressOf(fact.item, fact.entity, MORE_INFO, null);
        return html`<div
          class="hb-fact hb-fact--tap ${i % columns ? 'has-divider' : ''}"
          role="button"
          tabindex="0"
          data-target
          data-accent=${fact.accent ?? nothing}
          aria-label=${`${fact.label}: ${fact.value}${fact.unit ? ` ${fact.unit}` : ''}`}
          .fvTap=${onTap}
          .fvHold=${onHold}
          @pointerdown=${startPress}
          @click=${clickPress}
          @contextmenu=${onHold ? preventMenu : nothing}
          @keydown=${activateKey(onTap, onHold)}
        >
          ${
            circles
              ? ico(fact.icon, fact.tone)
              : glyphs
                ? html`<span class="hb-fact__glyph" aria-hidden="true">${icon(fact.icon)}</span>`
                : nothing
          }
          ${readout({ label: fact.label, value: fact.value, unit: fact.unit ?? '', size, name: true })}
        </div>`;
      })}
    </div>`;
  }
}
