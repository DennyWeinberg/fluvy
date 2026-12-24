import { devicesHeight } from '../energy-family.js';
import {
  plural,
  stateText,
  strings,
  valueParts,
  type ActionConfig,
  type EntityName,
  type EntityView,
  type FluvyCardConfig,
  type HomeAssistant,
  type LovelaceGridOptions,
} from '@fluvy/core';

import { barRow, head, listRow, type Tone } from '@fluvy/ui';
import { energyStyles } from '@fluvy/ui/styles/energy';

import {
  css,
  html,
  nothing,
  type CSSResultGroup,
  type PropertyValues,
  type TemplateResult,
} from 'lit';

import { Card, type CardEditor } from '../shared/base.js';

import { iconOf } from '../shared/domain.js';

import {
  CollectionFollower,
  collectionKeyOf,
  type EnergyDataLike,
} from '../energy-model/collection.js';
import { fetchPrefs } from '../energy-model/house.js';
import {
  allocateFollowed,
  fetchPeriod,
  PERIODS,
  type Period,
  type PeriodEnergy,
} from '../energy-model/period.js';
import {
  meterOf,
  powerOf,
  readPrefs,
  type EnergyPrefs,
  type PrefDevice,
} from '../energy-model/prefs.js';
import { periodShorter, rangeWords } from '../energy-model/range-words.js';
import { HeadFit } from '../energy/head.js';
import { ScrollRows, scrollRowsStyles } from '../energy/scroll-rows.js';

import {
  baseValue,
  costParts,
  family,
  scaled,
  scaleOf,
  shortName,
  type Family,
  type Scale,
} from '../energy/power.js';
import type { NumberKeys } from '../shared/units.js';
import { ITEM_ALIASES, listed, type AliasSpec } from '../shared/config.js';
import { toneOf } from '../shared/colour.js';
import type { Segment } from '../shared/fit.js';
import {
  barOf,
  deviceTree,
  percentOf,
  type DeviceItem,
  type DeviceNode,
  type DeviceTree,
} from './tree.js';

const s = strings('energy-devices');
/** Below this a row's name needs its circle's room: the rows go bare (the flow's list does the same). */
const BARE = 280;
/** Below this even a bare row cannot hold a name beside its figure: the figure leads the second line. */
const STACK = 200;
/** A level of the tree is indented by this much (the spine centred on its parent's circle), bare by 12. */
const INDENT = 40;
const INDENT_BARE = 12;
const flow = strings('energy-flow');

/** What the rows read (#324): each sensor now, or the energy of a day, a week or a month. */
export type DevicesPeriod = 'live' | Period;

/** What a card reads where it asks for nothing: its own rows live, the Energy dashboard's devices over today. */
export const askedPeriod = (config: Readonly<Record<string, unknown>>): unknown =>
  config['period'] ?? (listed(config, 'rows', 'entities').length ? 'live' : 'day');

export interface DeviceRowConfig extends NumberKeys {
  entity: string;
  name?: EntityName;
  icon?: string;
  /** Another row's sensor this device is part of: it is drawn under that row, and its share is of that row. */
  parent?: string;
  /** A monetary sensor for this device, quoted after its share on the row's second line. */
  cost_entity?: string;
  tone?: Tone;
  color?: string;
  /** What the row answers: its sensor's details where none is said; a double tap none (#179). */
  tap_action?: ActionConfig;
  hold_action?: ActionConfig;
  double_tap_action?: ActionConfig;
}

export interface EnergyDevicesCardConfig extends FluvyCardConfig, NumberKeys {
  title?: string;
  subtitle?: string;
  /** The devices. Empty: the Energy dashboard's own (their meters over the period, nested as it nests them). */
  rows?: ReadonlyArray<string | DeviceRowConfig>;
  /** The house's own meter, of the rows' kind: every bar on its scale, and what the devices leave unmeasured. */
  total?: string;
  /** `false` keeps the configured order; by default the biggest consumer leads. */
  sort?: boolean;
  /** Top-level rows shown at most (the biggest, when sorted); a row's devices follow it. */
  max_rows?: number;
  /**
   * What the rows read (#324): `live`, each sensor's reading now (the Energy dashboard's devices, their power), or each
   * row's energy over the `day`, the `week` or the `month`: its meter's, or its Energy dashboard device's, change
   * there. Left out: live for rows of its own, the day for the Energy dashboard's devices.
   */
  period?: DevicesPeriod;
  /** Day · Week · Month chips under the head, over a period. */
  show_period?: boolean;
  /** An Energy date picker's key (`energy_…`): over a period, the rows follow its range, with Home Assistant's own figures. */
  collection_key?: string;
  /** The tests' clock: "now" for today's midnight. */
  _now?: string;
}

interface DeviceRow extends DeviceItem {
  readonly config: DeviceRowConfig;
  readonly view: EntityView;
  readonly label: string;
  readonly glyph: string;
}

/** The bar colours the language defines; any other tone draws its bar in the accent. */
const BAR_TONES: ReadonlySet<Tone> = new Set<Tone>([
  'accent',
  'solar',
  'water',
  'grid',
  'heat',
  'media',
  'warning',
  'neutral',
  'cool',
]);

/**
 * Where the energy goes: one 76 px bar row per device — its circle, its name, its share, a bar in ink and its figure
 * — every bar on ONE scale (the house's meter, else the biggest device), so a glance compares them all. A device may
 * be part of another (`parent`): it is drawn under it, on a spine from its parent's circle, and its share is of that
 * parent; a parent that reads more than its devices shows the rest as "Not measured", and the house's meter (`total`)
 * what no device accounts for, with how much of the house is measured in the badge. Without rows the Energy
 * dashboard's devices are read, over today, nested as it nests them. Over a period (`period`, #324) every row reads
 * its meter's change there, never a lifetime counter's state. A sensor of another kind (a water meter among energy
 * meters) is a plain row with its own figure: no share, no bar.
 */
export class FluvyEnergyDevicesCard extends Card<EnergyDevicesCardConfig> {
  /** The card's height at a 360 column, for the automatic dashboard's columns. */
  static override layoutHeight(config: EnergyDevicesCardConfig): number {
    return devicesHeight(config);
  }

  static override styles: CSSResultGroup = [
    ...(Card.styles as CSSResultGroup[]),
    energyStyles,
    scrollRowsStyles,
    css`
      .ef-card {
        width: 100%;
      } /* the sheet fixes 360; a card takes the column it is given */
    `,
  ];

  private readonly head = new HeadFit(this);
  private readonly lines = new ScrollRows(this);
  private readonly follower = new CollectionFollower(this);
  private prefs: EnergyPrefs | null | undefined;
  /** The Energy dashboard's devices: a row's meter, or its power, where its own sensor does not say it. */
  private prefDevices: readonly PrefDevice[] = [];
  private prefsAsked = false;
  /** The period its chips chose, over the one asked. */
  private chosen: Period | undefined;
  private periodData: PeriodEnergy | null | undefined;
  private periodKey = '';
  /** The picker's answer the rows were last read from. */
  private followed: EnergyDataLike | undefined;
  private ticker: number | undefined;

  static override aliases: AliasSpec = { items: { rows: ITEM_ALIASES } };
  /** The card's editor: fetched the first time the card is edited, never by a dashboard. */
  static override editor(): Promise<CardEditor> {
    return import('./energy-devices-editor.js');
  }

  protected override prepare(config: EnergyDevicesCardConfig): EnergyDevicesCardConfig {
    collectionKeyOf(config, 'fluvy-energy-devices-card');
    return config;
  }

  static getStubConfig(
    hass: HomeAssistant | undefined,
    entities: readonly string[],
  ): EnergyDevicesCardConfig {
    const sensors = entities.filter((id) => id.startsWith('sensor.'));
    const energy = sensors.filter((id) => hass?.states[id]?.attributes.device_class === 'energy');
    return {
      type: 'custom:fluvy-energy-devices-card',
      entities: (energy.length ? energy : sensors).slice(0, 4),
    };
  }

  override getCardSize(): number {
    return Math.ceil(FluvyEnergyDevicesCard.layoutHeight(this.config ?? { type: '' }) / 50);
  }
  override getGridOptions(): LovelaceGridOptions {
    return { columns: 12, rows: 'auto', min_columns: 6 };
  }

  /* ---------- configuration ---------- */

  private own(): DeviceRowConfig[] {
    const source = this.config?.rows ?? this.config?.entities ?? [];
    return source
      .map((row) => (typeof row === 'string' ? { entity: row } : row))
      .filter((row) => typeof row.entity === 'string' && row.entity !== '');
  }

  /** With no rows of its own, the card is the Energy dashboard's devices. */
  private get fromPrefs(): boolean {
    return this.own().length === 0;
  }

  /** The period the rows read over (#324): its chips' choice, else the one asked; none, they read live. */
  private periodOf(): Period | null {
    const asked = askedPeriod(this.config ?? {});
    return PERIODS.includes(asked as Period) ? (this.chosen ?? (asked as Period)) : null;
  }

  /** Rows of its own read live: each says its sensor's state, as the card always did. */
  private ownLive(): boolean {
    return !this.fromPrefs && !this.periodOf();
  }

  /** The statistic a row reads over a period: its sensor, an energy meter, or its Energy dashboard device's meter. */
  private meterOf(id: string, view = this.entity(id)): string | undefined {
    return meterOf(this.prefDevices, id, family(view) === 'energy');
  }

  /**
   * The sensor a row reads live: its own, or, of the Energy dashboard's devices, the power the dashboard gives each (a
   * house's power meter as its `total` reads itself).
   */
  private liveOf(id: string, view = this.entity(id)): string | undefined {
    return this.fromPrefs ? powerOf(this.prefDevices, id, family(view) === 'energy') : id;
  }

  private configured(): DeviceRowConfig[] {
    if (!this.fromPrefs) return this.own();
    return readPrefs(this.prefs).devices.map((d) => ({
      entity: d.stat,
      ...(d.name ? { name: d.name } : {}),
      ...(d.parent ? { parent: d.parent } : {}),
    }));
  }

  protected override watched(): readonly string[] {
    const live = !this.periodOf();
    return [
      ...this.configured().flatMap((row) => [
        row.entity,
        row.cost_entity,
        live ? this.liveOf(row.entity) : undefined,
      ]),
      this.config?.total,
    ].filter((id): id is string => !!id);
  }

  private now(): Date {
    const pinned = this.config?._now ? Date.parse(this.config._now) : NaN;
    return new Date(Number.isFinite(pinned) ? pinned : Date.now());
  }

  /* ---------- the Energy dashboard's devices ---------- */

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.config && this.periodOf()) this.tick();
  }

  /** A period's statistics grow every hour and the day turns at midnight: read again every five minutes. */
  private tick(): void {
    this.ticker ??= window.setInterval(() => this.requestUpdate(), 300_000);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearInterval(this.ticker);
    this.ticker = undefined;
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    const hass = this.hass;
    const period = this.periodOf();
    // rows of its own read live ask nothing of the Energy dashboard: their sensors say it
    if (!this.config || !hass || this.ownLive()) return;
    this.follower.attach(hass, period ? this.config.collection_key || undefined : undefined);
    if (period && this.isConnected) this.tick();
    if (!this.prefsAsked) {
      this.prefsAsked = true;
      void fetchPrefs(hass).then((prefs) => {
        this.prefs = prefs;
        this.prefDevices = readPrefs(prefs).devices;
        this.requestUpdate();
      });
    }
    if (!period || this.prefs === undefined) return;
    // each row's meter over the period (and the house's own, when given), the Energy dashboard's arithmetic; the
    // dashboard's sources only where the card is its devices, whose house is what they add up to
    const sources = this.fromPrefs ? readPrefs(this.prefs).sources : [];
    const extra = [
      ...new Set(
        [...this.configured().map((row) => row.entity), this.config.total].flatMap((id) =>
          id ? (this.meterOf(id) ?? []) : [],
        ),
      ),
    ];
    // a picker on the view: its figures (and the meters it did not ask for, over the same range), once per answer
    const range = this.follower.range();
    if (range) {
      const data = this.follower.data();
      const key = extra.join(',');
      if (!data || (data === this.followed && key === this.periodKey)) return;
      this.followed = data;
      this.periodKey = key;
      void allocateFollowed(hass, data.stats, sources, extra, range).then((allocated) => {
        if (this.followed !== data) return;
        this.periodData = allocated;
        this.requestUpdate();
      });
      return;
    }
    const now = this.now();
    const key = `${period}|${Math.floor(now.getTime() / 300_000)}|${extra.join(',')}`;
    if (key === this.periodKey) return;
    this.periodKey = key;
    void fetchPeriod(hass, sources, period, now, extra).then((data) => {
      if (this.periodKey !== key) return;
      this.periodData = data;
      this.requestUpdate();
    });
  }

  /* ---------- the rows ---------- */

  /**
   * The card is "energy over a period" or "power now"; rows of its own read live are the first sensor's that says
   * which, for all.
   */
  private kind(views: readonly EntityView[]): Family {
    if (this.periodOf()) return 'energy';
    if (this.fromPrefs) return 'power';
    return views.map(family).find((kind) => kind !== null) ?? 'energy';
  }

  /** A row's reading in the card's base unit: its meter's change over the period, else its sensor's now. */
  private readingOf(id: string, view: EntityView, kind: Family): number | null {
    if (this.periodOf()) {
      const meter = this.meterOf(id, view);
      const kwh = meter === undefined ? undefined : this.periodData?.byStat.get(meter);
      return kwh === undefined ? null : kwh * 1000;
    }
    const live = this.liveOf(id, view);
    const now = live === id ? view : live === undefined ? undefined : this.entity(live);
    return now && family(now) === kind ? baseValue(now) : null;
  }

  /** The house's meter: its sensor's reading, its change over the period, or what the Energy dashboard's sources add up to. */
  private houseTotal(kind: Family): number | null {
    const id = this.config?.total;
    if (id) return this.readingOf(id, this.entity(id), kind);
    if (!this.fromPrefs || !this.periodOf() || !this.periodData) return null;
    const sources = readPrefs(this.prefs).sources;
    return sources.some((p) => p.energyIn.length)
      ? this.periodData.allocation.usedTotal * 1000
      : null;
  }

  protected renderCard(): TemplateResult {
    const configs = this.configured();
    const views = configs.map((c) => this.entity(c.entity));
    const kind = this.kind(views);
    const rows: DeviceRow[] = configs.map((config, index) => {
      const view = views[index] as EntityView;
      return {
        key: `${config.entity}#${index}`,
        id: config.entity,
        parent: config.parent,
        config,
        view,
        label:
          this.fromPrefs && config.name == null ? shortName(view) : this.nameFor(view, config.name),
        glyph: config.icon ?? (this.fromPrefs ? 'plug' : iconOf(view)),
        value: this.readingOf(config.entity, view, kind),
      };
    });
    // a sensor of another kind is its own plain row, outside the tree and its sums: over a period, one with no meter
    const period = this.periodOf();
    const other = (row: DeviceRow): boolean =>
      !this.fromPrefs &&
      row.view.status === 'ok' &&
      (period ? this.meterOf(row.id, row.view) === undefined : family(row.view) !== kind);
    const total = this.houseTotal(kind);
    const tree = deviceTree(
      rows.filter((row) => !other(row)),
      {
        total,
        sort: this.config?.sort !== false,
        ...(typeof this.config?.max_rows === 'number' ? { limit: this.config.max_rows } : {}),
      },
    );
    const plain = rows.filter(other);

    const values = rows.flatMap((row) => (row.value === null ? [] : [row.value]));
    const base = kind === 'power' ? 'W' : 'Wh';
    const scale = scaleOf([...values, total, tree.sum], base, this.config);
    // a row that asks for a unit or decimals of its own reads as it asks; the rest read as the card does
    const figure = (v: number | null, own?: NumberKeys): string => {
      if (v === null) return '—';
      const its =
        own?.unit !== undefined || own?.decimals !== undefined
          ? scaleOf([v], base, { ...this.config, ...own })
          : scale;
      return `${scaled(this.hass, v, its)} ${its.unit}`;
    };
    const house = total ?? tree.sum;

    const tone: Tone = toneOf(this.config, 'accent');
    const waiting = this.fromPrefs && this.prefs === undefined;
    const empty = this.fromPrefs && !waiting && !rows.length;
    const none = this.ownLive() && values.length === 0;
    const first = rows[0]?.view;
    const width = this.contentWidth;
    const title = this.config?.title ?? s(this.hass, 'title');
    // the period's words: a picker's range, else "Today" (as the day has always said), the week's, the month's
    const range = this.follower.range();
    const when = range
      ? rangeWords(this.hass, range, this.now())
      : period && period !== 'day'
        ? flow(this.hass, `period_${period}`)
        : this.t(kind === 'power' ? 'energy.drawing_now' : 'common.today');
    const line = (words: string): string =>
      [words, house === null ? '' : figure(house)].filter(Boolean).join(' · ');
    // the card's own words in the period's place (`ownText`: words, an entity's state, a template), a template held
    // blank only where nothing follows it (the house's figure stands alone until Home Assistant answers)
    const own = this.ownText(this.config?.subtitle, house === null);
    const fitted = this.head.fit({
      width,
      title,
      sub: none && first ? stateText(this.hass, first) : line(own?.text ?? when),
      // the period's words their shorter ones where half a section cannot hold them ("Last 7 days", "7 days"); an
      // entity's state its own
      shorter: own
        ? own.shorter.map(line)
        : period && !range
          ? periodShorter(this.hass, period).map(line)
          : [],
      // a share measured says something only when there are devices to measure it by
      badge:
        tree.measured === null || none || tree.measured <= 0
          ? null
          : {
              text: s(this.hass, 'measured', { percent: Math.round(tree.measured * 100) }),
              tone: 'neutral',
            },
    });

    const context: Context = {
      tree,
      total,
      scale,
      figure,
      width,
      tone,
      bare: width < BARE,
      stack: width < STACK,
    };
    return html`<article class="fv-card ef-card ${none ? 'is-unavailable is-off' : ''}" data-card>
      ${head({
        icon: fitted.icon ? (this.config?.icon ?? 'plug') : null,
        tone: none ? 'off' : tone,
        title,
        sub: fitted.sub,
        trailing: fitted.badge,
        name: Boolean(this.config?.title),
        cut: fitted.cut,
        ...this.headActions(),
      })}
      ${
        period && this.config?.show_period === true && !this.follower.following
          ? html`<div class="en-period" data-head>
              ${this.lines.chips(
                PERIODS.map((p) => ({
                  key: p,
                  label: flow(this.hass, `chip_${p}`),
                  active: p === period,
                })),
                (key) => {
                  this.chosen = key as Period;
                  this.periodKey = '';
                  this.requestUpdate();
                },
                { ruler: this.head.ruler, width },
              )}
            </div>`
          : nothing
      }
      ${
        empty
          ? this.head.empty(
              'plug',
              s(this.hass, 'no_devices'),
              s(this.hass, 'no_devices_hint'),
              this.contentWidth,
            )
          : html`<div
              class="ef-rows en-tree ${context.bare ? 'ef-rows--bare' : ''} ${context.stack ? 'ef-rows--stack' : ''}"
            >
              ${tree.roots.map((node) => this.renderNode(node, null, 0, context))}
              ${plain.map((row) => this.renderPlain(row, context))}
              ${
                tree.rest !== null
                  ? this.renderRest(
                      tree.rest,
                      s(this.hass, 'rest_of_house', { percent: percentOf(tree.rest, total) ?? 0 })
                        .split(' · ')
                        .map((text, index) => ({ text, optional: index > 0 })),
                      0,
                      context,
                    )
                  : nothing
              }
            </div>`
      }
    </article>`;
  }

  /** A device, and under it (on the spine from its circle) its own devices and what they leave unmeasured. */
  private renderNode(
    node: DeviceNode<DeviceRow>,
    parent: DeviceRow | null,
    depth: number,
    c: Context,
  ): TemplateResult {
    const row = node.item;
    const kids = node.children.length || node.rest !== null;
    const rest = node.rest === null ? 0 : (percentOf(node.rest, row.value) ?? 0);
    return html`${this.renderDevice(row, parent, node.children.length, depth, c)}
    ${
      kids
        ? html`<div class="en-tree__kids">
            ${node.children.map((child) => this.renderNode(child, row, depth + 1, c))}
            ${
              node.rest !== null
                ? this.renderRest(
                    node.rest,
                    [
                      c.stack
                        ? { text: s(this.hass, 'share', { percent: rest }) }
                        : this.shareOf(rest, row.label),
                    ],
                    depth + 1,
                    c,
                  )
                : nothing
            }
          </div>`
        : nothing
    }`;
  }

  private renderDevice(
    row: DeviceRow,
    parent: DeviceRow | null,
    devices: number,
    depth: number,
    c: Context,
  ): TemplateResult {
    // a device of the Energy dashboard, or a row over a period, is read from its statistics, whatever its sensor says now
    const usable = !this.ownLive() || row.view.status === 'ok';
    // an item's own tone or colour paints its circle and bar; by default a destination is ink
    const own = row.config.tone !== undefined || !!row.config.color;
    const rowTone = toneOf(row.config, c.tone);
    return this.bar(c, depth, {
      icon: row.glyph,
      tone: !usable ? 'off' : own && row.value !== null && row.value > 0 ? rowTone : 'neutral',
      title: row.label,
      accent: this.accents.item(row.config.color),
      segments: this.secondary(row, parent, devices, c),
      value: c.figure(row.value, row.config),
      fraction: barOf(row.value, c.tree.scale),
      barTone: row.config.color ? 'accent' : own && BAR_TONES.has(rowTone) ? rowTone : 'ink',
      ...this.pressOf(row.config, row.view.id),
    });
  }

  /**
   * A bar row at its depth of the tree, its second line fitted to what the row leaves it: the indent of its level,
   * its figure — and, bare, the circle's room too. Stacked (half a column), the figure leads the second line.
   */
  private bar(
    c: Context,
    depth: number,
    o: {
      readonly icon: string;
      readonly tone: Tone;
      readonly title: string;
      readonly accent?: string | undefined;
      readonly segments: readonly Segment[];
      readonly value: string;
      readonly fraction: number;
      readonly barTone: Tone | 'ink';
      readonly onTap?: (() => void) | undefined;
      readonly onHold?: (() => void) | undefined;
    },
  ): TemplateResult {
    const width = c.width - depth * (c.bare ? INDENT_BARE : INDENT);
    const value = c.stack ? '' : o.value;
    const segments: readonly Segment[] = c.stack
      ? [{ text: o.value }, ...o.segments.map((segment) => ({ ...segment, optional: true }))]
      : o.segments;
    return barRow({
      icon: o.icon,
      tone: o.tone,
      title: o.title,
      // "Not measured" stands where a device's name stands, and gives way like one in a narrow column
      name: true,
      accent: o.accent,
      sub: this.head.fitRowSegments(
        segments,
        this.head.rowRoom(width, value) + (c.bare ? 56 : 0) + (c.stack ? 12 : 0),
      ),
      value,
      fraction: o.fraction,
      barTone: o.barTone,
      onTap: o.onTap,
      onHold: o.onHold,
    });
  }

  /**
   * Second line: its state when it has no figure; otherwise its share — of its parent, of the house, or of the
   * devices' sum — then how many devices it holds, then what it cost (the last two go first when narrow).
   */
  private secondary(
    row: DeviceRow,
    parent: DeviceRow | null,
    devices: number,
    c: Context,
  ): Segment[] {
    if (this.ownLive() && row.view.status !== 'ok')
      return [{ text: stateText(this.hass, row.view) }];
    if (row.value === null) return [];
    const segments: Segment[] = [];
    const share = parent
      ? percentOf(row.value, parent.value)
      : percentOf(row.value, c.total ?? c.tree.sum);
    // stacked (half a column) the figure leads the line and every row says its share alike: "5.1 kWh · 38 %"; a share
    // of a parent is the share alone where the parent's name would leave the figure cut (tr "Kitchen içinde %43")
    if (share !== null)
      segments.push(
        c.stack || (devices && !parent)
          ? { text: s(this.hass, 'share', { percent: share }) }
          : parent
            ? this.shareOf(share, parent.label)
            : {
                text:
                  c.total !== null
                    ? flow(this.hass, 'share_of_house', { percent: share })
                    : s(this.hass, 'share_of_total', { percent: share }),
                short: s(this.hass, 'share', { percent: share }),
              },
      );
    if (devices)
      segments.push({
        text: plural(this.hass, 'common.devices', devices, { count: devices }),
        optional: segments.length > 0,
      });
    const cost = row.config.cost_entity
      ? costParts(this.hass, this.entity(row.config.cost_entity))
      : null;
    if (cost && cost.value !== '—')
      segments.push({
        text: [cost.value, cost.unit].filter(Boolean).join(' '),
        optional: segments.length > 0,
      });
    return segments;
  }

  /** "43 % of Kitchen", the share alone where the line cannot hold the parent's name with it. */
  private shareOf(percent: number, name: string): Segment {
    return {
      text: s(this.hass, 'share_of', { percent, name }),
      short: s(this.hass, 'share', { percent }),
    };
  }

  /** What is not measured: a parent's rest among its devices, or the house's after every device. */
  private renderRest(
    value: number,
    segments: readonly Segment[],
    depth: number,
    c: Context,
  ): TemplateResult {
    return this.bar(c, depth, {
      icon: 'dots',
      tone: 'neutral',
      title: s(this.hass, 'not_measured'),
      segments,
      value: c.figure(value),
      fraction: barOf(value, c.tree.scale),
      barTone: 'ink',
    });
  }

  /** A sensor of another kind: its own figure, no share, no bar. */
  private renderPlain(row: DeviceRow, c: Context): TemplateResult {
    const own = valueParts(this.hass, row.view);
    const value = [own.value, own.unit].filter(Boolean).join(' ');
    return listRow({
      icon: row.glyph,
      tone: 'neutral',
      title: row.label,
      name: true,
      accent: this.accents.item(row.config.color),
      sub: this.head.fitRowSub(
        row.view.areaName,
        this.head.rowRoom(c.width, value) + (c.bare ? 56 : 0),
      ),
      trailing: 'value',
      value,
      ...this.pressOf(row.config, row.view.id),
    });
  }
}

interface Context {
  readonly tree: DeviceTree<DeviceRow>;
  readonly total: number | null;
  readonly scale: Scale;
  readonly figure: (v: number | null, own?: NumberKeys) => string;
  readonly width: number;
  readonly tone: Tone;
  /** The rows have no circles (a narrow column). */
  readonly bare: boolean;
  /** The figure leads the second line (half a column). */
  readonly stack: boolean;
}
