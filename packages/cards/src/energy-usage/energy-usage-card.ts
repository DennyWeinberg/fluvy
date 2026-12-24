import {
  clock12,
  dateFormat,
  houseZone,
  isEntityId,
  isPaletteRef,
  localize,
  strings,
  wallClock,
  type EntityName,
  type FluvyCardConfig,
  type HomeAssistant,
  type LovelaceGridOptions,
} from '@fluvy/core';
import { axis, head, linesNeeded, type Tone } from '@fluvy/ui';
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
  barGeometry,
  barPath,
  chartKeysOf,
  chartStyles,
  drawChart,
  labelsApart,
  plotOf,
  resolveStyle,
  refInk,
  scrub,
  ScrubController,
  styleOf,
  thinStep,
  tickText,
  UNIT_COLUMN,
  unitLabel,
  yOf,
  type ChartSeries,
  type ChartSpec,
  type Placed,
  type PlotBox,
  type ResolvedStyle,
  type SeriesColour,
  type Ticks,
} from '../chart/engine/index.js';
import { usageHeight, usagePlot } from '../energy-family.js';
import {
  CollectionFollower,
  collectionKeyOf,
  type CompareMode,
  type EnergyDataLike,
  type Statistics,
} from '../energy-model/collection.js';
import { fetchPrefs } from '../energy-model/house.js';
import { meterOutage } from '../energy-model/outage.js';
import { allocatePeriod, fetchRange, stepFor, type Range } from '../energy-model/period.js';
import { fetchRecorded, isImported, type Recorded } from '../energy-model/recorded.js';
import {
  readPrefs,
  type EnergyPrefs,
  type PrefSource,
  type SourceKind,
} from '../energy-model/prefs.js';
import { bucketWords, rangeWords } from '../energy-model/range-words.js';
import { HeadFit } from '../energy/head.js';
import { ScrollRows, scrollRowsStyles } from '../energy/scroll-rows.js';
import { energyLegend, legendColumns, type LegendEntry } from '../energy/legend-row.js';
import { COLUMN } from '../shared/heights.js';
import { apart, shortName } from '../energy/power.js';
import {
  GRAIN_PRESET,
  presetSpan,
  shiftSpan,
  type Grain as Period,
} from '../energy-period/picker.js';
import { axisHolds } from '../shared/axis.js';
import { Card, type CardEditor } from '../shared/base.js';
import type { ChartCaps, ChartKeys } from '../shared/chart-config.js';

import { toneOf } from '../shared/colour.js';
import { muted } from '../shared/head-lines.js';
import { figuresOf, writeFigure, type Figures, type NumberKeys } from '../shared/units.js';
import { fetchMeters } from './meters.js';
import {
  CHARTED,
  drawnTotal,
  fallOf,
  isReturn,
  meteredUnit,
  meterSeries,
  meterSlots,
  newestOf,
  riseOf,
  slotEnergy,
  stopsShort,
  usageTicks,
  slotsOf,
  usageSeries,
  type Charted,
  type Grain,
  type MeterLine,
  type SeriesKey,
  type SlotEnergy,
  type UsageKind,
  type UsageMode,
  type UsageSeries,
  type UsageSource,
} from './series.js';

const u = strings('energy-usage');
const flow = strings('energy-flow');
const sankey = strings('energy-sankey');
const periodCard = strings('energy-period-card');
const meters = strings('meters');

/**
 * How a series is painted: its columns' colour, and its squares' — its source's ink (`en-ink--<ink>`), the person's own
 * colour (the card's accent sheet keys it), or one of the palette's by its token (`own`: it follows the palette and the
 * mode), worn as the squares' ink.
 */
interface Paint {
  readonly ink: string;
  readonly colour: SeriesColour;
  readonly accent?: string | undefined;
  readonly own?: string;
}

/** A square's ink class: its source's, or none where it wears a colour of the palette's of its own. */
const inkOf = (paint: Paint | undefined): string =>
  paint?.own ? '' : `en-ink--${paint?.ink ?? 'home'}`;

export type UsageVariant = 'full' | 'compact' | 'mini';
export const VARIANTS: readonly UsageVariant[] = ['full', 'compact', 'mini'];
export const PERIODS: readonly Period[] = ['day', 'week', 'month', 'year'];
/**
 * The slots of the card's own span: its grain says them, on the house's clock. Home Assistant's rule (`stepFor`) reads
 * the span's edges on the browser's clock, so a year from the house's 1 January read as days where the browser's zone
 * is not the house's (it starts on 31 December there); it stays for a span a date picker hands over, as Home
 * Assistant reads that one.
 */
const STEP: Readonly<Record<Period, 'hour' | 'day' | 'month'>> = {
  day: 'hour',
  week: 'day',
  month: 'day',
  year: 'month',
};

/** A water or gas meter of the card's own: its statistic (a sensor, or one an integration imports), name and colour. */
export interface UsageMeter {
  entity: string;
  name?: EntityName;
  color?: string;
}

export interface EnergyUsageCardConfig
  extends
    FluvyCardConfig,
    NumberKeys,
    Pick<ChartKeys, 'chart' | 'show_grid' | 'show_axis' | 'animate'> {
  title?: string;
  subtitle?: string;
  /** What it charts: the house's electricity by its sources (default), or its water or its gas by their meters. */
  kind?: Charted;
  /** The span drawn while no date picker is followed: today, this week, this month, this year (default day). */
  period?: Period;
  /** Day · Week · Month · Year chips (default true; the full layout's). */
  show_period?: boolean;
  /** An Energy date picker's key (`energy_…`): the card draws its range with Home Assistant's own figures, its chips gone. */
  collection_key?: string;
  /** The chart with its legend (default), the chart alone, or a strip under the head. */
  variant?: UsageVariant;
  /** What the columns stand for above the line: what the house used from each source (default), or what each meter measured. */
  mode?: UsageMode;
  /** The chart's plot in px, on the 4 grid (48 to 480): the full and compact layouts'; none, the layout's (160, 96). */
  plot_height?: number;
  /** The sources drawn, bottom of the stack first, with their names and colours; none: every one the Energy dashboard has. */
  sources?: readonly (UsageSource | UsageKind)[];
  /**
   * A water or gas card's meters, bottom of the stack first, with their names and colours (an imported statistic, an
   * id with a colon, too); none: the Energy dashboard's of its kind.
   */
  meters?: readonly (string | UsageMeter)[];
  /** Sources (a water or gas card's meters) that keep their own name before the rest fold into "Other" (default 6). */
  max_sources?: number;
  /** What went into the battery and out to the grid, below the line (default true). */
  show_returns?: boolean;
  /** The legend under the chart: each series and its total (default true; the full layout's). */
  show_legend?: boolean;
  /** The period before as ghost columns behind the bars (default false); a followed picker's own Compare governs. */
  compare?: boolean;
  /** The tests' clock: "now" for the period. */
  _now?: string;
}

/**
 * What the chart can draw: stacked columns on a scale through zero, several series, the scale beside them. Every style
 * draws one column a slot, its parts flush and only its outer ends rounded (classic's bar is one series' gradient, so
 * classic is the engine's columns here, and `columns` — the same look — is not offered: a config that names it draws
 * classic); soft draws the parts a step lighter.
 */
export const CAPS: ChartCaps = {
  bars: true,
  several: true,
  axis: true,
  styles: ['classic', 'soft'],
  keys: ['show_grid', 'show_axis', 'animate'],
};
/** The mini strip: the same columns with no room for a scale or its gridlines. */
export const STRIP_CAPS: ChartCaps = { ...CAPS, axis: false, keys: ['animate'] };
export const capsIn = (data: Readonly<Record<string, unknown>>): ChartCaps =>
  data['variant'] === 'mini' ? STRIP_CAPS : CAPS;

/** The room over the plot and under its floor (`usagePlot` says the plot's own height). */
const HEADROOM = 12;
const PAD = 8;
/** The ghost of the period before: this much wider than its bar, never wider than its slot less 2. */
const GHOST = 1.8;
/** The room above the chart in the card (its padding, the head and 16 under it): the bubble may rise into it, 4 short. */
const ABOVE = 76;
/** How far the bubble may lean into the card's padding where the content's width does not hold it: 4 short of its edge. */
const LEAN = 16;
/** The bubble's padding (8 · 12), its lines (18), the square and its gap, the gap before a figure. */
const BUBBLE_X = 24;
const BUBBLE_Y = 16;
const LINE = 18;
const SQUARE = 16;
const FIGURE_GAP = 16;

/**
 * A range's figures laid on its slots: the house's energy by source in each, or each water or gas meter's figures in
 * each and where its newest end.
 */
interface Laid {
  readonly energy: readonly SlotEnergy[];
  readonly metered: ReadonlyMap<string, readonly number[]>;
  readonly newest: ReadonlyMap<string, number | undefined>;
}
type Lay = (slots: readonly number[], end: number, grain: Grain) => Laid;

const NONE: ReadonlyMap<string, never> = new Map<string, never>();

/** The statistics' buckets of the house's energy, laid on a range's slots. */
const energyLay =
  (buckets: Parameters<typeof slotEnergy>[0]): Lay =>
  (slots, end) => ({ energy: slotEnergy(buckets, slots, end), metered: NONE, newest: NONE });

/** Water or gas meters' rows, laid on a range's slots: each meter's figures, and where its newest end. */
const meterLay =
  (ids: readonly string[], rows: Statistics): Lay =>
  (slots, end, grain) => ({
    energy: [],
    metered: new Map(ids.map((id) => [id, meterSlots(rows[id], slots, end)])),
    newest: new Map(ids.map((id) => [id, newestOf(rows[id], grain)])),
  });

/** The unit a card's figures are written from, and what one of its series' figures is in it: kWh as 1 000 Wh. */
interface Base {
  readonly unit: string;
  readonly factor: number;
}
const ENERGY: Base = { unit: 'Wh', factor: 1000 };

/** What the card draws of its range: its slots, each slot's figures, and the period before's beside them. */
interface Drawn extends Laid {
  readonly grain: Grain;
  readonly slots: readonly number[];
  /** Where the range ends: its own end (today's midnight, past now), else now's (a range open to now). */
  readonly end: number;
  readonly base: Base;
  readonly before?: Laid & { readonly range: Range; readonly slots: readonly number[] };
}

/** A card's figures of a range as it fetches them itself, keyed by what they are of; none where nothing is metered. */
interface OwnFetch {
  readonly key: string;
  readonly base: Base;
  readonly of: (range: Range) => Promise<Lay | null>;
}

/** Each kind's glyph: the head's circle (a water or gas card's panel's ring too). */
const GLYPH: Readonly<Record<Charted, string>> = { energy: 'chart', water: 'drop', gas: 'flame' };

/**
 * Where the plot lies in the chart's width, for the pointer and the keys: its start, a slot's width, the slots, and
 * where the keys start reading (a fraction of the width): the middle of the slot that holds now where the range runs
 * past it, else the chart's end.
 */
interface Plot {
  readonly left: number;
  readonly slot: number;
  readonly count: number;
  readonly rest: number;
}

/** The editor's config charts the house's electricity (the default), or its water or its gas. */
export const charting = (data: Readonly<Record<string, unknown>>): Charted => {
  const kind = data['kind'] as Charted;
  return CHARTED.includes(kind) ? kind : 'energy';
};

/**
 * The house's energy over a day, a week, a month or a year as Home Assistant's usage graph draws it: a column a slot
 * (an hour, a day, a month), stacked from the line up by where the house took it from — the sun, the battery, the grid
 * — and down by what it charged and exported, each in its source's colour, from the Energy dashboard's statistics
 * allocated the dashboard's own way. The range's use in the head, each series' total in the legend, a slot's whole
 * stack in the bubble under a finger; the period before as ghost columns behind. Given a date picker's key it draws
 * the picker's range with Home Assistant's own figures.
 */
export class FluvyEnergyUsageCard extends Card<EnergyUsageCardConfig> {
  static override layoutHeight(config: EnergyUsageCardConfig): number {
    return usageHeight(config);
  }

  static override styles: CSSResultGroup = [
    ...(Card.styles as CSSResultGroup[]),
    energyStyles,
    chartStyles,
    scrollRowsStyles,
    css`
      .eu-card {
        width: 100%;
      }
      /* a water or gas card's meters, from the foot of the stack: its kind's colour, then shades of it that stand
         apart from their neighbours — a step towards the card, a step towards the text, in turn */
      .eu-card--water {
        --eu-kind: var(--fluvy-state-energy-water);
      }
      .eu-card--gas {
        --eu-kind: var(--fluvy-state-energy-gas);
      }
      .eu-card {
        --eu-shade-0: var(--eu-kind);
        --eu-shade-1: color-mix(in srgb, var(--eu-kind) 58%, var(--fluvy-card));
        --eu-shade-2: color-mix(in srgb, var(--eu-kind) 66%, var(--fluvy-text));
        --eu-shade-3: color-mix(in srgb, var(--eu-kind) 32%, var(--fluvy-card));
        --eu-shade-4: color-mix(in srgb, var(--eu-kind) 44%, var(--fluvy-text));
        --eu-shade-5: color-mix(in srgb, var(--eu-kind) 18%, var(--fluvy-card));
      }
      .eu-chart {
        position: relative;
        margin-top: 16px;
        outline-offset: 2px;
        border-radius: 4px;
        --eu-other: color-mix(in srgb, var(--fluvy-text) 62%, var(--fluvy-card));
      }
      .eu-chart > svg {
        position: absolute;
        top: 0;
        left: 0;
        display: block;
      }
      /* a column's parts rise from their own foot, what went out falls from the line; what went out a step lighter */
      .eu-chart .fc-bar {
        transform-box: fill-box;
      }
      .eu-chart .fc-bar--hanging {
        transform-origin: 50% 0;
        fill-opacity: 0.6;
      }
      /* soft: every part a step lighter, as the soft style's fills are */
      .eu-chart.is-soft .fc-bar {
        fill: color-mix(in srgb, var(--tone-ink, var(--fluvy-accent)) 72%, var(--fluvy-card));
      }
      /* the period before: one quiet column a slot, behind the bars */
      .eu-ghost {
        fill: color-mix(in srgb, var(--fluvy-text) 9%, transparent);
      }
      :host([dark]) .eu-ghost,
      [data-mode='dark'] .eu-ghost {
        fill: color-mix(in srgb, var(--fluvy-text) 14%, transparent);
      }
      .eu-axis > .fv-axis {
        margin-top: 8px;
      }
      .eu-chart.is-scaled + .eu-axis > .fv-axis {
        color: var(--fluvy-text-secondary);
      }
      .eu-legend {
        margin-top: 16px;
      }
      .eu-legend > .en-legend,
      .eu-legend > .en-scroll > .en-legend {
        margin-top: 0;
      }
      /* nothing in the range yet: a quiet line across the plot */
      .eu-nothing {
        position: absolute;
        left: 0;
        right: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0 16px;
        font-size: 13px;
        font-weight: 500;
        line-height: 18px;
        text-align: center;
        text-wrap: balance;
        color: var(--fluvy-text-secondary);
      }
      /* a slot's whole stack: its time and what it used, each series' part, the period before */
      .eu-bubble {
        position: absolute;
        z-index: 2;
        box-sizing: border-box;
        padding: 8px 12px;
        border-radius: 10px;
        background: var(--fluvy-text);
        color: var(--fluvy-page);
        font-size: 12px;
        font-weight: 500;
        line-height: ${LINE}px;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        box-shadow: 0 6px 16px -6px rgb(0 0 0 / calc(0.35 * var(--fluvy-shade, 1)));
        pointer-events: none;
      }
      .eu-bubble__line {
        display: flex;
        align-items: center;
        gap: ${FIGURE_GAP}px;
      }
      .eu-bubble__line > span:first-child {
        display: flex;
        flex: 1 1 auto;
        align-items: center;
        gap: 8px;
      }
      .eu-bubble__head {
        font-size: 13px;
        font-weight: 600;
      }
      /* a line whose words and figure do not hold side by side in a narrow card: the figure under its words, at the end */
      .eu-bubble__line.is-stacked {
        flex-direction: column;
        align-items: stretch;
        gap: 0;
      }
      .eu-bubble__line.is-stacked > span:first-child {
        align-items: flex-start;
        white-space: normal;
        overflow-wrap: anywhere;
      }
      .eu-bubble__line.is-stacked > span:last-child {
        align-self: flex-end;
      }
      .eu-bubble__line.is-stacked .en-sq {
        margin-top: 5px;
      }
      .eu-bubble .en-sq {
        width: 8px;
        height: 8px;
        flex-basis: 8px;
        border-radius: 2px;
      }
      .eu-bubble .eu-sq--ghost {
        background: color-mix(in srgb, var(--fluvy-page) 45%, transparent);
      }
    `,
  ];

  /** The card's editor: fetched the first time the card is edited, never by a dashboard. */
  static override editor(): Promise<CardEditor> {
    return import('./energy-usage-editor.js');
  }

  protected override prepare(config: EnergyUsageCardConfig): EnergyUsageCardConfig {
    collectionKeyOf(config, 'fluvy-energy-usage-card');
    return config;
  }

  static getStubConfig(): EnergyUsageCardConfig {
    // the Energy dashboard's own sources, today
    return { type: 'custom:fluvy-energy-usage-card' };
  }

  private readonly head = new HeadFit(this);
  private readonly lines = new ScrollRows(this);
  private readonly follower = new CollectionFollower(this);
  /** Reading the chart: the pointer's place snapped to a slot's middle, or the keys walking the slots. */
  private readonly scrubber = new ScrubController(this, (fraction) => this.slotMiddle(fraction));
  private ticker: number | undefined;
  private prefs: EnergyPrefs | null | undefined;
  private prefsAsked = false;
  private chosen: Period | undefined;
  /** What is drawn: undefined while it loads, null where the statistics cannot be read. */
  private drawn: Drawn | null | undefined;
  private dataKey = '';
  /** The picker's answer the chart was last drawn from. */
  private followed: EnergyDataLike | undefined;
  /** What the recorder keeps of a meter with no state (an imported statistic): undefined while asked. */
  private readonly recorded = new Map<string, Recorded | null | undefined>();
  private plot: Plot = { left: 0, slot: 1, count: 0, rest: 1 };

  override getCardSize(): number {
    return Math.ceil(usageHeight(this.config ?? { type: '' }) / 50);
  }
  override getGridOptions(): LovelaceGridOptions {
    return { columns: 12, rows: 'auto', min_columns: 6 };
  }

  /* ---------- configuration ---------- */

  private get variant(): UsageVariant {
    const own = this.config?.variant;
    return own && VARIANTS.includes(own) ? own : 'full';
  }

  private get kind(): Charted {
    return charting(this.config ?? {});
  }

  /** The card's tone: its own, else its kind's (water's, gas's) or the accent. */
  private get tone(): Tone {
    const kind = this.kind;
    return toneOf(this.config, kind === 'energy' ? 'accent' : kind);
  }

  private period(): Period {
    const own = this.config?.period;
    return this.chosen ?? (own && PERIODS.includes(own) ? own : 'day');
  }

  /** The preferences the card reads: a followed picker's once they are there, else the house's own. */
  private house(): EnergyPrefs | null | undefined {
    return this.follower.data()?.prefs ?? this.prefs;
  }

  /** The house's sources with meters. */
  private sources(): PrefSource[] {
    return readPrefs(this.house()).sources.filter((p) => p.energyIn.length || p.energyOut.length);
  }

  /** A water or gas card's meters: its own, else the Energy dashboard's of its kind (an imported statistic too). */
  private meterConfigs(): UsageMeter[] {
    const kind = this.kind;
    if (kind === 'energy') return [];
    const own = (this.config?.meters ?? [])
      .map((m) => (typeof m === 'string' ? { entity: m } : m))
      .filter((m) => typeof m?.entity === 'string' && m.entity !== '');
    return own.length ? own : readPrefs(this.house())[kind].map((entity) => ({ entity }));
  }

  /**
   * A water or gas card's meters as it draws them, in their order: each its own name (Home Assistant's parts of it, or
   * words), else a lone meter its kind's word, several their sensors' short names (an imported statistic's as the
   * recorder names it) — two that read the same their devices', as the house names them (#170).
   */
  private meterLines(): MeterLine[] {
    const list = this.meterConfigs();
    const names = list.map((m) =>
      m.name != null
        ? this.nameFor(this.entity(m.entity), m.name)
        : list.length === 1
          ? this.kindWord(false)
          : this.meterName(m.entity),
    );
    const told = apart(
      this.hass,
      names,
      list.map((m) => (m.name == null ? m.entity : undefined)),
      () => true,
      (i) => names[i] as string,
    );
    return list.map((m, i) => ({ id: m.entity, name: told[i] as string, color: m.color }));
  }

  /** A meter's own name: an imported statistic's as the recorder keeps it, a sensor's short. */
  private meterName(id: string): string {
    return isImported(id) ? this.metaOf(id)?.name || id : shortName(this.entity(id));
  }

  /** What the recorder keeps of a meter: a followed picker's word for it, else the card's own asking. */
  private metaOf(id: string): Recorded | null | undefined {
    return this.follower.data()?.statsMetadata?.[id] ?? this.recorded.get(id);
  }

  /** The card's kind in a word: the title ("Water usage"), or its short one ("Water"). */
  private kindWord(title: boolean): string {
    const kind = this.kind;
    if (kind === 'energy') return u(this.hass, title ? 'title' : 'title_short');
    return title ? u(this.hass, `title_${kind}`) : meters(this.hass, `kind_${kind}`);
  }

  protected override watched(): readonly string[] {
    return (
      this.kind === 'energy'
        ? this.sources().flatMap((p) => [...p.energyIn, ...p.energyOut])
        : this.meterConfigs().map((m) => m.entity)
    ).filter(isEntityId);
  }

  /** The card has something to chart, or may yet: a meter of its own, or the preferences it reads on their way. */
  private configured(): boolean {
    const charted = this.kind === 'energy' ? this.sources() : this.meterConfigs();
    return charted.length > 0 || this.house() === undefined;
  }

  /* ---------- lifecycle ---------- */

  override connectedCallback(): void {
    super.connectedCallback();
    // the range's figures are asked for again when their five minutes run out
    this.ticker = window.setInterval(() => {
      if (this.config) this.requestUpdate();
    }, 60_000);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearInterval(this.ticker);
    this.ticker = undefined;
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    const hass = this.hass;
    if (!this.config || !hass) return;
    this.follower.attach(hass, this.config.collection_key || undefined);
    if (!this.prefsAsked) {
      this.prefsAsked = true;
      void fetchPrefs(hass).then((prefs) => {
        this.prefs = prefs;
        this.requestUpdate();
      });
    }
    // a meter with no state (an imported statistic) is named and measured as the recorder keeps it: asked once
    for (const { entity: id } of this.meterConfigs())
      if (!hass.states[id] && this.metaOf(id) === undefined && !this.recorded.has(id)) {
        this.recorded.set(id, undefined);
        void fetchRecorded(hass, id).then((meta) => {
          this.recorded.set(id, meta);
          this.requestUpdate();
        });
      }
    this.askData();
  }

  private now(): Date {
    const pinned = this.config?._now ? Date.parse(this.config._now) : NaN;
    return new Date(Number.isFinite(pinned) ? pinned : Date.now());
  }

  /** Whether the period before is drawn: the card's own `compare`, or a followed picker's. */
  private comparing(): boolean {
    return this.follower.range()
      ? Boolean(this.follower.range()?.compare)
      : this.config?.compare === true;
  }

  /** A range drawn in its slots, its figures laid on them, with the period before's where it is given. */
  private drawnOf(
    range: Range,
    base: Base,
    lay: Lay,
    before?: { readonly range: Range; readonly lay: Lay },
    step?: Grain,
  ): Drawn {
    const now = this.now();
    const grain = step ?? stepFor(range, now);
    const slots = slotsOf(this.hass, range, grain, now);
    const end = (range.end ?? now).getTime();
    const beforeSlots = before ? slotsOf(this.hass, before.range, grain, now) : [];
    return {
      grain,
      slots,
      end,
      base,
      ...lay(slots, end, grain),
      ...(before
        ? {
            before: {
              range: before.range,
              slots: beforeSlots,
              ...before.lay(beforeSlots, (before.range.end ?? now).getTime(), grain),
            },
          }
        : {}),
    };
  }

  /**
   * The unit a water or gas card's figures are asked in (`meteredUnit`) from its meters' units — a sensor's, an imported
   * statistic's as the recorder keeps it; none while one of those is still asked for.
   */
  private meterUnit(ids: readonly string[]): string | undefined {
    const kind = this.kind;
    const hass = this.hass;
    if (kind === 'energy' || ids.some((id) => !hass?.states[id] && this.metaOf(id) === undefined))
      return undefined;
    const units = ids.map(
      (id) =>
        (hass?.states[id]?.attributes['unit_of_measurement'] as string | undefined) ??
        this.metaOf(id)?.statistics_unit_of_measurement,
    );
    return meteredUnit(kind, units, hass?.config?.unit_system?.length !== 'mi');
  }

  /**
   * The figures: a followed picker's (Home Assistant's statistics for its range, and the period before's where it
   * compares), once per answer — a meter of the card's own that the Energy dashboard does not chart asked for over the
   * same range; else the card's own period and, asked for, the one before it, fetched again every five minutes.
   */
  private askData(): void {
    const hass = this.hass;
    if (!hass) return;
    const followed = this.follower.range();
    if (followed) {
      const data = this.follower.data();
      if (!data || data === this.followed) return;
      if (this.kind !== 'energy') return this.followMeters(hass, data, followed.compare);
      this.followed = data;
      const sources = this.sources();
      this.drawn = this.drawnOf(
        { start: data.start, end: data.end },
        ENERGY,
        energyLay(allocatePeriod(data.stats, sources).buckets),
        followed.compare && data.statsCompare && data.startCompare
          ? {
              range: { start: data.startCompare, end: data.endCompare },
              lay: energyLay(allocatePeriod(data.statsCompare, sources).buckets),
            }
          : undefined,
      );
      return;
    }
    const step = STEP[this.period()];
    const own = this.ownFetch(hass, step);
    if (!own) return;
    const now = this.now();
    const span = presetSpan(hass, GRAIN_PRESET[this.period()], now);
    const before = this.config?.compare === true ? shiftSpan(hass, span, -1) : undefined;
    const key = `${own.key}|${this.period()}|${span.start.getTime()}|${before ? 1 : 0}|${Math.floor(now.getTime() / 300_000)}`;
    if (key === this.dataKey) return;
    this.dataKey = key;
    void Promise.all([own.of(span), before ? own.of(before) : undefined]).then(([lay, earlier]) => {
      if (this.dataKey !== key) return;
      this.drawn = lay
        ? this.drawnOf(
            span,
            own.base,
            lay,
            before && earlier ? { range: before, lay: earlier } : undefined,
            step,
          )
        : null;
      this.requestUpdate();
    });
  }

  /**
   * How the card fetches its own period's figures: the Energy dashboard's sources allocated, or its meters' changes in
   * their kind's unit; none until the preferences (or an imported meter's unit) are there, or where nothing is metered.
   */
  private ownFetch(hass: HomeAssistant, step: Grain): OwnFetch | undefined {
    if (this.kind === 'energy') {
      const sources = this.sources();
      if (this.prefs === undefined || !sources.length) return undefined;
      return {
        key: 'energy',
        base: ENERGY,
        of: (range) =>
          fetchRange(hass, sources, range, [], step).then((data) =>
            data ? energyLay(data.buckets) : null,
          ),
      };
    }
    const ids = this.meterConfigs().map((m) => m.entity);
    const unit = this.meterUnit(ids);
    if (!ids.length || unit === undefined) return undefined;
    return {
      key: `${this.kind}|${unit}|${ids.join(',')}`,
      base: { unit, factor: 1 },
      of: (range) =>
        fetchMeters(hass, ids, range, step, unit).then((rows) =>
          rows ? meterLay(ids, rows) : null,
        ),
    };
  }

  /**
   * A water or gas card following a picker: the meters' figures the collection carries (in its kind's unit, Home
   * Assistant's), and one request over the same ranges for a meter of the card's own it does not.
   */
  private followMeters(hass: HomeAssistant, data: EnergyDataLike, compare?: CompareMode): void {
    const ids = this.meterConfigs().map((m) => m.entity);
    const unit = (this.kind === 'water' ? data.waterUnit : data.gasUnit) ?? this.meterUnit(ids);
    if (unit === undefined) return;
    this.followed = data;
    const range: Range = { start: data.start, end: data.end };
    const before: Range | undefined =
      compare && data.startCompare ? { start: data.startCompare, end: data.endCompare } : undefined;
    const step = stepFor(range, this.now());
    const missing = ids.filter((id) => !(id in data.stats));
    const draw = (own: Statistics | null, earlier: Statistics | null | undefined): void => {
      this.drawn = this.drawnOf(
        range,
        { unit, factor: 1 },
        meterLay(ids, { ...data.stats, ...own }),
        before
          ? { range: before, lay: meterLay(ids, { ...data.statsCompare, ...earlier }) }
          : undefined,
        step,
      );
    };
    if (!missing.length) return draw(null, null);
    void Promise.all([
      fetchMeters(hass, missing, range, step, unit),
      before ? fetchMeters(hass, missing, before, step, unit) : undefined,
    ]).then(([own, earlier]) => {
      if (this.followed !== data) return;
      draw(own, earlier);
      this.requestUpdate();
    });
  }

  /* ---------- the series ---------- */

  /**
   * The series of a range's slots: the electricity's as the card's sources, mode and returns ask, or the meters' — the
   * last past `max` folded into "Other".
   */
  private series(laid: Laid, count: number, max = this.config?.max_sources): UsageSeries[] {
    if (this.kind !== 'energy') return meterSeries(laid.metered, this.meterLines(), count, max);
    const sources = this.sources();
    const kinds = (side: 'energyIn' | 'energyOut'): Set<SourceKind> =>
      new Set(sources.filter((p) => p[side].length).map((p) => p.kind));
    return usageSeries(laid.energy, {
      ins: kinds('energyIn'),
      outs: kinds('energyOut'),
      sources: this.config?.sources,
      max,
      returns: this.config?.show_returns,
      mode: this.config?.mode,
    });
  }

  /**
   * A series' name: the one it was given (a meter's always), its kind's (by what its meter measured in the `flows`
   * mode: "Solar production"), "Other", or what went out.
   */
  private nameOf(series: UsageSeries): string {
    if (series.name) return series.name;
    const key: SeriesKey = series.key;
    if (key === 'other' || key === 'meter') return u(this.hass, 'other');
    if (key === 'charged' || key === 'exported') return localize(this.hass, `energy.${key}`);
    return this.config?.mode === 'flows'
      ? u(this.hass, `flows_${key}`)
      : flow(this.hass, `kind_${key}`);
  }

  /** How a series is painted (`Paint`): a meter in its shade of its kind's colour (`--eu-shade-<n>`). */
  private paintOf(series: UsageSeries): Paint {
    const accent = series.color ? this.accents.item(series.color) : undefined;
    if (accent) return { ink: 'accent', colour: 'accent', accent };
    const own =
      series.color && isPaletteRef(series.color)
        ? refInk(series.color)
        : series.shade !== undefined
          ? `var(--eu-shade-${series.shade})`
          : undefined;
    if (own) return { ink: '', colour: own as SeriesColour, own };
    if (!series.kind) return { ink: 'home', colour: 'var(--eu-other)' };
    return { ink: series.kind, colour: `var(--fluvy-state-energy-${series.kind})` };
  }

  /* ---------- the words of a slot ---------- */

  private format(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    const zone = houseZone(this.hass);
    return dateFormat(this.hass?.language ?? 'en', {
      ...options,
      ...(zone ? { timeZone: zone } : {}),
    });
  }

  /**
   * A slot as the bubble says it: its hour ("10:00 – 11:00"), else as every chart says a bucket (`bucketWords`): its
   * day ("Mon 14 Sep"), its month ("September 2026").
   */
  private slotWords(
    drawn: { readonly slots: readonly number[] },
    grain: Grain,
    index: number,
  ): string {
    const start = drawn.slots[index] ?? 0;
    if (grain !== 'hour') return bucketWords(this.hass, start, grain);
    const clock = this.format({ hour: '2-digit', minute: '2-digit', hour12: clock12(this.hass) });
    return `${clock.format(start)} – ${clock.format(start + 3_600_000)}`;
  }

  /** A mark of a day's axis: the hour, "06:00" (a 12-hour clock's "6 AM"). */
  private hourMark(hour: number): string {
    if (!clock12(this.hass)) return `${String(hour).padStart(2, '0')}:00`;
    return dateFormat(this.hass?.language ?? 'en', {
      hour: 'numeric',
      hour12: true,
      timeZone: 'UTC',
    }).format(Date.UTC(2026, 0, 1, hour % 24));
  }

  /**
   * The axis under the plot, on the plot's width: a day's hours at 0 · 6 · 12 · 18 · 24 (0 · 12 · 24, or its ends,
   * where they do not stand apart); else a label centred under each column, the days of a week by name, the rest by
   * number, the months by name — every n-th from the first where they would crowd, kept inside the plot; never fewer
   * than two: the first and the middle (Jan · Jul) at the most, else the ends (Jan · Dec, J · D), as a day keeps its.
   */
  private axisMarks(drawn: Drawn, width: number): ReadonlyArray<readonly [number, string]> {
    const { slots, grain } = drawn;
    const count = slots.length;
    if (!count) return [];
    if (grain === 'hour') {
      const zone = houseZone(this.hass);
      const at = (hour: number): number => {
        if (hour === 24) return 1;
        const index = slots.findIndex((t) => wallClock(new Date(t), zone).hour === hour);
        return index < 0 ? hour / 24 : index / count;
      };
      const five = [0, 6, 12, 18, 24].map((h) => [at(h), this.hourMark(h)] as const);
      const three = [five[0], five[2], five[4]] as (readonly [number, string])[];
      return (
        [five, three].find((marks) => axisHolds(this.head.ruler, width, marks)) ?? [
          three[0] as readonly [number, string],
          three[2] as readonly [number, string],
        ]
      );
    }
    const words = (options: Intl.DateTimeFormatOptions): string[] =>
      slots.map((t) => this.format(options).format(t));
    const slot = width / count;
    const widths = (texts: readonly string[]): number[] =>
      texts.map((text) => this.head.ruler.width('fv-axis', text));
    // a week's days by name where each holds its column, else by their initial; any other run of days by number
    const named = grain === 'month' ? { month: 'short' as const } : { weekday: 'short' as const };
    let texts = grain === 'day' && count > 7 ? words({ day: 'numeric' }) : words(named);
    if (count <= 7 && grain === 'day' && Math.max(...widths(texts)) + 12 > slot)
      texts = words({ weekday: 'narrow' });
    // each label centred under its column, kept inside the plot
    const centred = (words: readonly string[]): (Placed & { readonly text: string })[] =>
      widths(words).map((size, i) => ({
        text: words[i] ?? '',
        x: Math.min(width - size / 2, Math.max(size / 2, (i + 0.5) * slot)),
        width: size,
      }));
    const labels = centred(texts);
    const every = (step: number) => labels.filter((_label, i) => i % step === 0);
    const middle = Math.ceil(count / 2);
    let step = thinStep(Math.max(...labels.map((label) => label.width)), slot);
    while (step <= middle && !labelsApart(every(step))) step++;
    // never fewer than two: where not even the first and the middle stand apart, the ends — the months by their
    // initials where their names would crowd even there, as a week's days take theirs
    const ends = (all: typeof labels) => all.filter((_label, i) => i === 0 || i === count - 1);
    const kept =
      step <= middle
        ? every(step)
        : grain === 'month' && !labelsApart(ends(labels))
          ? ends(centred(words({ month: 'narrow' })))
          : ends(labels);
    return kept.map((label) => [label.x / width, label.text] as const);
  }

  /* ---------- reading ---------- */

  /** The slot a pointer at `fraction` of the chart's width is over, as the middle of that slot. */
  private slotMiddle(fraction: number): number {
    const { left, slot, count } = this.plot;
    const width = this.contentWidth;
    if (!count || !(width > 0)) return fraction;
    const index = Math.max(0, Math.min(count - 1, Math.floor((fraction * width - left) / slot)));
    return (left + (index + 0.5) * slot) / width;
  }

  /** The slot read, or null at rest. */
  private readSlot(): number | null {
    const value = this.scrubber.value;
    const { left, slot, count } = this.plot;
    if (value === null || !count) return null;
    return Math.max(0, Math.min(count - 1, Math.floor((value * this.contentWidth - left) / slot)));
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (this.plot.count)
      this.scrubber.key(event, this.plot.slot / Math.max(1, this.contentWidth), this.plot.rest);
  };

  /* ---------- render ---------- */

  /** The chart's frame: its plot and the 20 of room round it. */
  private frameHeight(): number {
    return HEADROOM + usagePlot(this.config ?? { type: '' }) + PAD;
  }

  protected override get quiet(): boolean {
    return muted(this.config);
  }

  protected renderCard(): TemplateResult {
    const w = this.contentWidth;
    const variant = this.variant;
    const followed = this.follower.range();
    const now = this.now();
    const configured = this.configured();
    const drawn = configured ? this.drawn : undefined;
    const legendRoom = this.legendRoom();
    const laid = drawn ? this.laidOut(drawn, legendRoom) : { series: [], columns: undefined };
    const { series } = laid;
    const base = drawn?.base ?? ENERGY;
    // what the columns above the line add up to: the sources drawn, in the card's mode
    const used = drawnTotal(series);
    // one unit for the range's totals (the head's and the legend's), one for the slots (the scale and the bubble)
    const totals = figuresOf(
      this.hass,
      this.config,
      base.unit,
      Math.max(used, ...series.map((s) => s.total)) * base.factor,
    );
    // the card's own line (`ownText`: words, an entity's state, a template held blank), else what is wrong, else the range
    const line = this.ownText(this.config?.subtitle);
    const own = line ? line.text : (this.outage() ?? this.stale(drawn));
    const range = followed ?? presetSpan(this.hass, GRAIN_PRESET[this.period()], now);
    const sub = own ?? rangeWords(this.hass, range, now);
    const tone = this.tone;
    const fit = (title: string) =>
      this.head.fit({
        width: w,
        title,
        sub,
        shorter: line?.shorter ?? [],
        badge:
          drawn && used > 0
            ? { text: `${writeFigure(this.hass, used * base.factor, totals)} ${totals.unit}`, tone }
            : null,
      });
    let titleWord = this.config?.title ?? this.kindWord(true);
    let fitted = fit(titleWord);
    // the card's own title where it holds whole, else its short one ("Consommation d’énergie" in half a section); a
    // typed title is the person's
    if (this.config?.title === undefined && fitted.cut) {
      titleWord = this.kindWord(false);
      fitted = fit(titleWord);
    }
    const chips =
      variant === 'full' && this.config?.show_period !== false && !this.follower.following;
    return html`<article class="fv-card en-card eu-card eu-card--${this.kind}" data-card>
      ${head({
        icon: fitted.icon ? (this.config?.icon ?? GLYPH[this.kind]) : null,
        small: fitted.small,
        tone,
        title: titleWord,
        sub: fitted.sub,
        trailing: fitted.badge,
        name: Boolean(this.config?.title),
        cut: fitted.cut,
        ...this.headActions(),
      })}
      ${
        chips
          ? html`<div class="en-period" data-head>
              ${this.lines.chips(
                PERIODS.map((p) => ({
                  key: p,
                  label:
                    p === 'year'
                      ? periodCard(this.hass, 'chip_year')
                      : flow(this.hass, `chip_${p}`),
                  active: p === this.period(),
                  tone,
                })),
                (key) => {
                  this.chosen = key as Period;
                  this.scrubber.set(null);
                  this.requestUpdate();
                },
                { ruler: this.head.ruler, width: w },
              )}
            </div>`
          : nothing
      }
      ${this.renderBody(configured, drawn, series, totals, legendRoom, laid.columns)}
    </article>`;
  }

  /**
   * The series drawn and, for a water or gas card, its legend's columns: in the rows its config declares (the house
   * names its meters), as many columns as hold every meter in them, each figure whole — and where not even that
   * would, its last meters fold into "Other" until it does. None: the legend lays itself out as the family's does.
   */
  private laidOut(
    drawn: Drawn,
    room: number,
  ): { readonly series: UsageSeries[]; readonly columns: number | undefined } {
    const count = drawn.slots.length;
    const series = this.series(drawn, count);
    if (this.kind === 'energy' || !room) return { series, columns: undefined };
    const w = this.contentWidth;
    const rows = Math.max(1, Math.round((room - 4) / 52));
    const names = series.map((s) => this.nameOf(s));
    const natural = legendColumns(names, w, this.head.ruler);
    if (Math.ceil(series.length / natural) <= rows) return { series, columns: natural };
    // each column holds the widest of the totals' figures, as the legend writes them
    const totals = figuresOf(
      this.hass,
      this.config,
      drawn.base.unit,
      Math.max(...series.map((s) => s.total)),
    );
    const figure = Math.max(
      ...series.map((s) =>
        this.head.ruler.width(
          'en-legend__value',
          `${writeFigure(this.hass, s.total, totals)} ${totals.unit}`,
        ),
      ),
    );
    const held = rows * Math.max(1, Math.floor(w / Math.max(1, figure)));
    const shown = held < series.length ? this.series(drawn, count, held) : series;
    return { series: shown, columns: Math.ceil(shown.length / rows) };
  }

  /** The body under the head (and the chips): the chart, its axis and its legend, or what stands in their place. */
  private renderBody(
    configured: boolean,
    drawn: Drawn | null | undefined,
    series: readonly UsageSeries[],
    totals: Figures,
    legendRoom: number,
    columns: number | undefined,
  ): TemplateResult {
    const variant = this.variant;
    const height = this.frameHeight();
    if (!configured)
      return this.kind === 'energy'
        ? this.panel(flow(this.hass, 'no_period'), flow(this.hass, 'no_period_hint'))
        : this.panel(meters(this.hass, 'no_meters'), meters(this.hass, 'no_meters_hint'));
    if (drawn === null)
      return this.panel(
        sankey(this.hass, 'no_statistics'),
        sankey(this.hass, 'no_statistics_hint'),
      );
    if (drawn === undefined)
      return html`<div class="eu-chart" style="height:${height}px">
          <div class="fv-skeleton" style="height:${height}px"></div>
        </div>
        ${variant === 'mini' ? nothing : html`<div class="eu-axis">${axis([])}</div>`}
        ${legendRoom ? html`<div class="eu-legend" style="min-height:${legendRoom - 16}px"></div>` : nothing}`;
    return this.renderChart(drawn, series, totals, legendRoom, columns);
  }

  /** The legend's room: 16 over its rows, as the card declares it (what the house lacks of it stays empty). */
  private legendRoom(): number {
    if (this.variant !== 'full' || this.config?.show_legend === false) return 0;
    const declared = usageHeight({ ...(this.config ?? { type: '' }), show_period: false });
    return declared - (100 + this.frameHeight() + 24);
  }

  /**
   * What stands in the chart's place where there is nothing to draw (no Energy dashboard or no meter, statistics that
   * cannot be read): the energy family's panel, or in the mini strip its words alone, at the strip's height.
   */
  private panel(text: string, hint: string): TemplateResult {
    const w = this.contentWidth;
    if (this.variant !== 'mini')
      return this.head.empty(this.kind === 'energy' ? 'bolt' : GLYPH[this.kind], text, hint, w);
    return html`<div class="eu-chart" style="height:${this.frameHeight()}px">
      <div class="eu-nothing" style="top:0;bottom:0">${this.head.emptyText(text, w)}</div>
    </div>`;
  }

  private renderChart(
    drawn: Drawn,
    series: readonly UsageSeries[],
    totals: Figures,
    legendRoom: number,
    columns: number | undefined,
  ): TemplateResult {
    const w = this.contentWidth;
    const variant = this.variant;
    const height = this.frameHeight();
    const box: PlotBox = { top: HEADROOM, bottom: height - PAD };
    const count = drawn.slots.length;
    const before = this.comparing() ? drawn.before : undefined;
    // the period before drawn as this range is: the same sources, in the same mode; the same meters, folded alike
    const past = before
      ? this.series(before, before.slots.length, this.kind === 'energy' ? undefined : series.length)
      : undefined;
    const ghostUp = past ? drawn.slots.map((_t, i) => riseOf(past, i)) : [];
    const ghostDown = past ? drawn.slots.map((_t, i) => fallOf(past, i)) : [];
    // what the columns reach, the ghosts with them: the tallest rise and the deepest fall
    const rise = Math.max(0, ...ghostUp, ...drawn.slots.map((_t, i) => riseOf(series, i)));
    const fall = Math.max(0, ...ghostDown, ...drawn.slots.map((_t, i) => fallOf(series, i)));
    // the slots' unit: the larger of the two's
    const { unit, factor } = drawn.base;
    const figures = figuresOf(this.hass, this.config, unit, Math.max(rise, fall) * factor);
    const shown = (value: number): number => (value * factor) / figures.divisor;
    const caps = capsIn(this.config ?? {});
    const chosen = styleOf(this.config, caps);
    // drawn as the engine's columns whatever the style's name (classic's bar is one series' gradient): one column a
    // slot, its parts flush, rounded only at its outermost end on each side of the line whatever the house says of a
    // bar's ends; the strip has no gridlines but the zero line
    const resolved = resolveStyle('columns', chartKeysOf(this.config), {
      ...caps,
      styles: ['columns'],
    });
    const style: ResolvedStyle = {
      ...resolved,
      caps: 'top',
      ...(variant === 'mini' ? { grid: { ...resolved.grid, axes: 'none' as const } } : {}),
    };
    const paints = series.map((s) => this.paintOf(s));
    const chartSeries: ChartSeries[] = series.map((s, i) => ({
      values: s.values.map(shown),
      colour: paints[i]?.colour as SeriesColour,
      ...(paints[i]?.accent ? { accent: paints[i]?.accent } : {}),
    }));
    const hovered = this.readSlot();
    const base: ChartSpec = {
      frame: { width: w, height, headroom: HEADROOM, pad: PAD },
      series: chartSeries,
      style,
      kind: 'bars',
      zero: true,
      ticks: usageTicks(-shown(fall), shown(rise)),
      cursor: hovered === null || !count ? null : (hovered + 0.5) / count,
      tick: (value, decimals) => tickText(this.hass, value, decimals),
      measure: (text) => this.head.ruler.width('ax-tick', text),
      id: 'eu',
    };
    // the scale's column: its ticks, 8 to the plot, and the unit rotated beyond them
    const first = plotOf(base);
    const scaled = first.left > 0;
    const spec: ChartSpec = scaled
      ? { ...base, frame: { ...base.frame, left: first.left + UNIT_COLUMN } }
      : base;
    const plot = plotOf(spec);
    const ticks = plot.ticks as Ticks | null;
    const slotWidth = count ? plot.width / count : plot.width;
    const now = this.now().getTime();
    const current = Math.max(0, drawn.slots.filter((t) => t <= now).length - 1);
    this.plot = {
      left: plot.left,
      slot: slotWidth,
      count,
      rest: drawn.end > now ? (plot.left + (current + 0.5) * slotWidth) / Math.max(1, w) : 1,
    };
    const nothingYet = series.every((s) => s.total === 0);
    const reading =
      hovered === null ? null : this.bubble(drawn, series, paints, hovered, figures, ghostUp);
    const at = (v: number): number => (ticks ? yOf(v, ticks, box) : box.bottom);
    const ghosts =
      before && ticks
        ? this.ghosts(plot.left, plot.width, count, ghostUp.map(shown), ghostDown.map(shown), at)
        : nothing;
    const label =
      reading?.label ??
      `${this.config?.title ?? this.kindWord(true)}: ${writeFigure(this.hass, drawnTotal(series) * factor, totals)} ${totals.unit}`;
    const kind = this.kind;
    return html`<div
        class="eu-chart fv-tone--${this.tone} ${scaled ? 'is-scaled' : ''} ${chosen.preset === 'soft' ? 'is-soft' : ''} ${style.animate ? '' : 'is-still'}"
        style="height:${height}px"
        role="img"
        tabindex="0"
        aria-label=${label}
        @keydown=${this.onKey}
        ${scrub(this.scrubber)}
      >
        <svg width=${w} height=${height} viewBox="0 0 ${w} ${height}" aria-hidden="true">
          ${ghosts}${scaled ? unitLabel(figures.unit, box.top, box.bottom) : nothing}
        </svg>
        ${drawChart(spec)}
        ${
          nothingYet
            ? html`<div
                class="eu-nothing"
                style="top:${box.top}px;height:${box.bottom - box.top}px;left:${plot.left}px"
              >
                ${kind === 'energy' ? sankey(this.hass, 'nothing_yet') : u(this.hass, `nothing_${kind}`)}
              </div>`
            : nothing
        }
        ${reading?.template ?? nothing}
      </div>
      ${
        variant === 'mini'
          ? nothing
          : html`<div class="eu-axis" style="padding-left:${plot.left}px">
              ${axis(this.axisMarks(drawn, plot.width))}
            </div>`
      }
      ${
        legendRoom
          ? html`<div class="eu-legend" style="min-height:${legendRoom - 16}px">
              ${this.renderLegend(this.legend(series, paints, totals, factor), legendRoom, columns)}
            </div>`
          : nothing
      }`;
  }

  /**
   * The legend in the rows the card declares (`legendRoom`): narrower than a full column, where its names would fold
   * into more, on a line that scrolls.
   */
  private renderLegend(
    items: readonly LegendEntry[],
    room: number,
    columns: number | undefined,
  ): TemplateResult | typeof nothing {
    const w = this.contentWidth;
    const rows = Math.max(1, Math.round((room - 4) / 52));
    const folds =
      columns === undefined &&
      w < COLUMN &&
      Math.ceil(
        items.length /
          legendColumns(
            items.map((item) => item.name),
            w,
            this.head.ruler,
          ),
      ) > rows;
    return folds
      ? this.lines.line(energyLegend(items, w, this.head.ruler, items.length), rows)
      : energyLegend(items, w, this.head.ruler, columns);
  }

  /**
   * The period before: one quiet column a slot, what its columns rose to up and what went out down, behind the bars,
   * rounded at its outer ends as the columns are.
   */
  private ghosts(
    left: number,
    width: number,
    count: number,
    up: readonly number[],
    down: readonly number[],
    at: (value: number) => number,
  ): TemplateResult {
    const { slot, bar } = barGeometry(count, width);
    const ghost = Math.max(2, Math.min(slot - 2, Math.round(bar * GHOST)));
    const radius = Math.min(4, ghost / 2);
    const zero = at(0);
    return svg`${up.map((value, i) => {
      const x = left + i * slot + (slot - ghost) / 2;
      const rise = value > 0 ? zero - at(value) : 0;
      const fall = (down[i] ?? 0) > 0 ? at(-(down[i] ?? 0)) - zero : 0;
      return svg`${rise >= 1 ? svg`<path class="eu-ghost" d=${barPath(x, zero - rise, ghost, rise, radius, 'top')}></path>` : nothing}${
        fall >= 1
          ? svg`<path class="eu-ghost" d=${barPath(x, zero, ghost, fall, radius, 'bottom')}></path>`
          : nothing
      }`;
    })}`;
  }

  /**
   * The bubble of the slot read: its time and what its columns rose to, each series' part (the top of the stack
   * first, then what went out from the line down), and the same slot of the period before — beside the cursor where it
   * holds, kept inside the card. Each line holds its words and its figure side by side; in a card too narrow for that
   * the parts' figures go bare, their unit said once by the slot's total (as the scale says it beside its ticks), and a
   * line that still does not hold puts its figure under its words.
   */
  private bubble(
    drawn: Drawn,
    series: readonly UsageSeries[],
    paints: readonly Paint[],
    index: number,
    figures: Figures,
    earlierRise: readonly number[],
  ): { readonly template: TemplateResult; readonly label: string } {
    const bare = (kWh: number): string =>
      writeFigure(this.hass, Math.abs(kWh) * drawn.base.factor, figures);
    const value = (kWh: number): string => `${bare(kWh)} ${figures.unit}`;
    const heading = this.slotWords(drawn, drawn.grain, index);
    const used = value(riseOf(series, index));
    const parts = series.map((s, i) => [s, s.values[index] ?? 0, i] as const);
    const rows = [
      ...parts.filter(([, v]) => v > 0).reverse(),
      ...parts.filter(([, v]) => v < 0),
    ].map(([s, v, i]) => ({
      name: this.nameOf(s),
      kWh: v,
      paint: paints[i],
      out: isReturn(s),
    }));
    const before = this.comparing() ? drawn.before : undefined;
    const earlier =
      before && index < before.slots.length
        ? {
            name:
              drawn.grain === 'hour'
                ? rangeWords(this.hass, before.range, this.now())
                : this.slotWords(before, drawn.grain, index),
            kWh: earlierRise[index] ?? 0,
          }
        : undefined;
    // the room the card gives it: the content's width and up to 16 of its padding each side
    const w = this.contentWidth;
    const room = w + 2 * LEAN - BUBBLE_X;
    const ruler = this.head.ruler;
    // a line side by side where it holds the room, else its figure under its words (which wrap where alone they do not)
    const lay = (face: string, lead: number, words: string, figure: string) => {
      const measure = (text: string): number => ruler.width(face, text);
      const name = lead + measure(words);
      const side = name + FIGURE_GAP + measure(figure);
      return side <= room
        ? { figure, width: side, lines: 1, stacked: false }
        : {
            figure,
            width: Math.min(room, Math.max(name, measure(figure))),
            lines: linesNeeded(words, room - lead, measure) + 1,
            stacked: true,
          };
    };
    const laidOut = (figure: (kWh: number) => string) => {
      const lines = [
        lay('eu-bubble eu-bubble__head', 0, heading, used),
        ...rows.map((row) => lay('eu-bubble', SQUARE, row.name, figure(row.kWh))),
        ...(earlier ? [lay('eu-bubble', SQUARE, earlier.name, figure(earlier.kWh))] : []),
      ];
      return { lines, count: lines.reduce((sum, line) => sum + line.lines, 0) };
    };
    const whole = laidOut(value);
    const laid = whole.lines.slice(1).some((line) => line.stacked) ? laidOut(bare) : whole;
    const [first, ...lines] = laid.lines;
    const width = Math.ceil(BUBBLE_X + Math.max(...laid.lines.map((line) => line.width)));
    const height = BUBBLE_Y + LINE * laid.count;
    const x = this.plot.left + (index + 0.5) * this.plot.slot;
    const right = x + 12;
    const beside = right + width <= w ? right : x - 12 - width;
    // inside the content's width where it holds the bubble, else into the padding by what it lacks
    const lean = Math.min(LEAN, Math.max(0, width - w));
    const left = Math.min(w + lean - width, Math.max(-lean, beside));
    const top = Math.max(-ABOVE, Math.min(0, this.frameHeight() - height));
    const line = (
      laidLine: { readonly figure: string; readonly stacked: boolean } | undefined,
      words: unknown,
      head = false,
    ): TemplateResult =>
      html`<div
        class="eu-bubble__line ${head ? 'eu-bubble__head' : ''} ${laidLine?.stacked ? 'is-stacked' : ''}"
      >
        <span>${words}</span><span>${laidLine?.figure}</span>
      </div>`;
    const template = html`<div
      class="eu-bubble"
      data-measure="value"
      style="left:${left}px;top:${top}px;width:${width}px"
    >
      ${line(first, heading, true)}
      ${rows.map((row, i) =>
        line(
          lines[i],
          html`<i
              class="en-sq ${inkOf(row.paint)} ${row.out ? 'is-out' : ''}"
              data-accent=${row.paint?.accent ?? nothing}
              style=${row.paint?.own ? `--ink:${row.paint.own}` : nothing}
            ></i
            >${row.name}`,
        ),
      )}
      ${
        earlier
          ? line(lines[rows.length], html`<i class="en-sq eu-sq--ghost"></i>${earlier.name}`)
          : nothing
      }
    </div>`;
    const label = [
      `${heading}: ${used}`,
      ...rows.map((row) => `${row.name} ${value(row.kWh)}`),
      ...(earlier ? [`${earlier.name} ${value(earlier.kWh)}`] : []),
    ].join(', ');
    return { template, label };
  }

  /** The legend: each series in its ink with its total over the range, what went out in its square at 60 %. */
  private legend(
    series: readonly UsageSeries[],
    paints: readonly Paint[],
    totals: Figures,
    factor: number,
  ): LegendEntry[] {
    return series.map((s, i) => ({
      ink: inkOf(paints[i]),
      accent: paints[i]?.accent,
      ...(paints[i]?.own ? { paint: paints[i]?.own } : {}),
      name: this.nameOf(s),
      value: writeFigure(this.hass, s.total * factor, totals),
      unit: totals.unit,
      ...(isReturn(s) ? { square: 'out' as const } : {}),
    }));
  }

  /** A meter that cannot be read now: the head says so. */
  private outage(): string | undefined {
    return meterOutage(
      this.hass,
      this.kind === 'energy'
        ? this.sources().flatMap((p) =>
            [...p.energyIn, ...p.energyOut].map((id) => ({
              id,
              name: p.name ?? flow(this.hass, `kind_${p.kind}`),
            })),
          )
        : this.meterLines(),
    );
  }

  /**
   * A water or gas meter whose figures stop short of what has happened of the range (a utility's, imported a day or
   * two behind): the head says how far they go, "Gas · figures up to 11 Nov" — its hour on a day's chart, its month on
   * a year's.
   */
  private stale(drawn: Drawn | null | undefined): string | undefined {
    if (!drawn || this.kind === 'energy') return undefined;
    const until = Math.min(drawn.end, this.now().getTime());
    const late = this.meterLines().find((m) =>
      stopsShort(drawn.newest.get(m.id), until, drawn.grain),
    );
    const newest = late && drawn.newest.get(late.id);
    if (!late || newest === undefined) return undefined;
    const grain = drawn.grain;
    const date =
      grain === 'hour'
        ? this.format({ hour: '2-digit', minute: '2-digit', hour12: clock12(this.hass) })
        : this.format(grain === 'day' ? { day: 'numeric', month: 'short' } : { month: 'long' });
    // a day's or a month's figures end on its last moment's day: up to the day before the midnight they stop at
    return `${late.name} · ${u(this.hass, 'figures_until', {
      date: date.format(grain === 'hour' ? newest : newest - 1),
    })}`;
  }
}
