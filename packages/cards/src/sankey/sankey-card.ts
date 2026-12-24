import { SANKEY_DRAWING, sankeyBody, sankeyHeight, sankeyLegendRows } from '../energy-family.js';
import {
  isEntityId,
  strings,
  type EntityName,
  type FluvyCardConfig,
  type LovelaceGridOptions,
} from '@fluvy/core';
import { activateKey, emptyState, head } from '@fluvy/ui';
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
  CollectionFollower,
  collectionKeyOf,
  followPeriod,
  type EnergyDataLike,
} from '../energy-model/collection.js';
import { fetchPrefs } from '../energy-model/house.js';
import { meterOutage } from '../energy-model/outage.js';
import {
  allocateFollowed,
  fetchPeriod,
  PERIODS,
  type Period,
  type PeriodEnergy,
} from '../energy-model/period.js';
import {
  readPrefs,
  type EnergyPrefs,
  type HouseEnergy,
  type PrefSource,
} from '../energy-model/prefs.js';
import { periodShorter, rangeWords } from '../energy-model/range-words.js';
import { HeadFit } from '../energy/head.js';
import { ScrollRows, scrollRowsStyles } from '../energy/scroll-rows.js';
import { energyLegend, legendColumns, type LegendEntry } from '../energy/legend-row.js';
import { COLUMN } from '../shared/heights.js';
import { deviceName, scaled, scaleOf, type Scale } from '../energy/power.js';
import { Card, type CardEditor } from '../shared/base.js';

import { toneOf } from '../shared/colour.js';
import { noLine } from '../shared/head-lines.js';
import type { NumberKeys } from '../shared/units.js';
import { BAR, layoutSankey, type LaidNode, type SankeyLayout } from './layout.js';
import { idNamed, sankeyModel, type DeviceInput, type SankeyModel } from './model.js';

const s = strings('energy-sankey');
const flow = strings('energy-flow');

export interface EnergySankeyDevice {
  /** The device's energy meter. */
  entity: string;
  name?: EntityName;
  /** Another device's meter: this device's energy is part of that one's (only top-level devices are drawn). */
  parent?: string;
}

export interface EnergySankeyCardConfig extends FluvyCardConfig, NumberKeys {
  title?: string;
  subtitle?: string;
  /** The span: today, the last 7 days, this month (default day). */
  period?: Period;
  /** Day · Week · Month chips (default true). */
  show_period?: boolean;
  /** An Energy date picker's key (`energy_…`): the diagram follows its range, with Home Assistant's own figures, and the chips go. */
  collection_key?: string;
  /** The house's devices. Empty: the Energy dashboard's, with its "upstream device" as the parent. */
  devices?: ReadonlyArray<string | EnergySankeyDevice>;
  /** Devices drawn by name before the rest join one "Other devices" bar (default 4). */
  max_devices?: number;
  /** The tests' clock: "now" for the period. */
  _now?: string;
}

export const DEFAULT_MAX = 4;

/** A device, resolved: its meter, its name, its parent's meter. */
interface Device {
  readonly id: string;
  readonly name: string;
  readonly parent: string | undefined;
  /** Its name is only its id's: a device no longer in the house, with no name of its own in the config or the prefs. */
  readonly idName?: boolean;
}

interface Scene {
  readonly model: SankeyModel;
  readonly scale: Scale;
  /** Each node's words and what a tap on them opens. */
  readonly words: ReadonlyMap<
    string,
    { name: string; value: string; unit: string; entity?: string; idName?: boolean }
  >;
}

/**
 * Where a period's energy went, top to bottom, in true proportions: the sources (grid, battery, sun) over what they
 * fed (the house, the battery's charge, the export), and the house over its biggest devices and what no meter
 * accounts for. The figures are the Energy dashboard's: its meters, hour by hour, allocated the way it allocates.
 */
export class FluvyEnergySankeyCard extends Card<EnergySankeyCardConfig> {
  static override layoutHeight(config: EnergySankeyCardConfig): number {
    return sankeyHeight(config);
  }

  static override styles: CSSResultGroup = [
    ...(Card.styles as CSSResultGroup[]),
    energyStyles,
    scrollRowsStyles,
    css`
      .en-card {
        width: 100%;
      }
      .en-sk-label {
        border-radius: 4px;
        outline-offset: 2px;
      }
      .en-sk-name {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    `,
  ];

  /** The card's editor: fetched the first time the card is edited, never by a dashboard. */
  static override editor(): Promise<CardEditor> {
    return import('./sankey-editor.js');
  }

  protected override prepare(config: EnergySankeyCardConfig): EnergySankeyCardConfig {
    collectionKeyOf(config, 'fluvy-energy-sankey-card');
    return config;
  }

  static getStubConfig(): EnergySankeyCardConfig {
    // the Energy dashboard's own meters and devices
    return { type: 'custom:fluvy-energy-sankey-card' };
  }

  private readonly head = new HeadFit(this);
  private readonly lines = new ScrollRows(this);
  private readonly follower = new CollectionFollower(this);
  private ticker: number | undefined;
  private prefs: EnergyPrefs | null | undefined;
  private prefsAsked = false;
  private chosen: Period | undefined;
  private data: PeriodEnergy | null | undefined;
  private dataKey = '';
  /** The picker's answer the diagram was last read from. */
  private followed: EnergyDataLike | undefined;
  /** The node whose words are under the pointer or hold the focus: its bar and ribbons lifted, the rest resting. */
  private lit: string | undefined;

  override getCardSize(): number {
    return Math.ceil(FluvyEnergySankeyCard.layoutHeight(this.config ?? { type: '' }) / 50);
  }
  override getGridOptions(): LovelaceGridOptions {
    return { columns: 12, rows: 'auto', min_columns: 6 };
  }

  /* ---------- configuration ---------- */

  private period(): Period {
    const own = this.config?.period;
    return followPeriod(this.follower, this.chosen ?? (own && PERIODS.includes(own) ? own : 'day'));
  }

  private house(): HouseEnergy {
    return readPrefs(this.prefs);
  }

  /** The meters the diagram reads: every source's that has one. */
  private sources(): PrefSource[] {
    return this.house().sources.filter((p) => p.energyIn.length || p.energyOut.length);
  }

  private devices(): Device[] {
    const own = (this.config?.devices ?? [])
      .map((d) => (typeof d === 'string' ? { entity: d } : d))
      .filter((d) => typeof d.entity === 'string' && d.entity !== '');
    const idName = (name: EntityName | undefined, id: string): boolean =>
      idNamed(this.hass, this.entity(id), name);
    if (own.length)
      return own.map((d) => ({
        id: d.entity,
        name:
          d.name == null
            ? deviceName(this.entity(d.entity))
            : this.nameFor(this.entity(d.entity), d.name),
        parent: d.parent || undefined,
        idName: idName(d.name, d.entity),
      }));
    return this.house().devices.map((d) => ({
      id: d.stat,
      name: d.name ?? (isEntityId(d.stat) ? deviceName(this.entity(d.stat)) : d.stat),
      parent: d.parent,
      idName: idName(d.name, d.stat),
    }));
  }

  protected override watched(): readonly string[] {
    return [
      ...this.sources().flatMap((p) => [...p.energyIn, ...p.energyOut]),
      ...this.devices().map((d) => d.id),
    ].filter(isEntityId);
  }

  /* ---------- lifecycle ---------- */

  override connectedCallback(): void {
    super.connectedCallback();
    // a period's totals are asked for again when their five minutes run out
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
    if (!this.config || !this.hass) return;
    this.follower.attach(this.hass, this.config.collection_key || undefined);
    if (!this.prefsAsked) {
      this.prefsAsked = true;
      void fetchPrefs(this.hass).then((prefs) => {
        this.prefs = prefs;
        this.requestUpdate();
      });
    }
    this.askPeriod();
  }

  private now(): Date {
    const pinned = this.config?._now ? Date.parse(this.config._now) : NaN;
    return new Date(Number.isFinite(pinned) ? pinned : Date.now());
  }

  private askPeriod(): void {
    const hass = this.hass;
    if (!hass || this.prefs === undefined) return;
    const sources = this.sources();
    if (!sources.length) return;
    const devices = this.devices().map((d) => d.id);
    // a picker on the view: its figures (and its own devices' meters, asked over the same range), once per answer
    const range = this.follower.range();
    if (range) {
      const data = this.follower.data();
      if (!data || data === this.followed) return;
      this.followed = data;
      void allocateFollowed(hass, data.stats, sources, devices, range).then((allocated) => {
        if (this.followed !== data) return;
        this.data = allocated;
        this.requestUpdate();
      });
      return;
    }
    const period = this.period();
    const now = this.now();
    const key = `${period}|${Math.floor(now.getTime() / 300_000)}|${devices.join(',')}`;
    if (key === this.dataKey) return;
    this.dataKey = key;
    void fetchPeriod(hass, sources, period, now, devices).then((data) => {
      if (this.dataKey !== key) return; // a newer question is on its way
      this.data = data;
      this.requestUpdate();
    });
  }

  /* ---------- the scene ---------- */

  private scene(data: PeriodEnergy): Scene {
    const sources = this.sources();
    const devices = this.devices();
    const inputs: DeviceInput[] = devices.map((d, index) => ({
      index,
      id: d.id,
      value: data.byStat.has(d.id) ? (data.byStat.get(d.id) ?? 0) : null,
      parent: d.parent,
    }));
    const model = sankeyModel(
      data.totals,
      data.allocation,
      inputs,
      this.config?.max_devices ?? DEFAULT_MAX,
    );
    const figures = [...model.sources, ...model.targets, ...model.kids].map((n) => n.value * 1000);
    const scale = scaleOf([...figures, model.total * 1000], 'Wh', this.config);
    const meter = (kind: PrefSource['kind'], side: 'energyIn' | 'energyOut'): string | undefined =>
      sources
        .filter((p) => p.kind === kind)
        .flatMap((p) => p[side])
        .find(isEntityId);
    const entityOf: Record<string, string | undefined> = {
      grid: meter('grid', 'energyIn'),
      battery: meter('battery', 'energyIn'),
      solar: meter('solar', 'energyIn'),
      charged: meter('battery', 'energyOut'),
      exported: meter('grid', 'energyOut'),
    };
    const nameOf = (key: string): string => {
      if (key.startsWith('device:')) return devices[Number(key.slice(7))]?.name ?? '';
      switch (key) {
        case 'grid':
        case 'battery':
        case 'solar':
          return flow(this.hass, `kind_${key}`);
        case 'house':
          return flow(this.hass, 'house');
        case 'charged':
          return s(this.hass, 'charged');
        case 'exported':
          return s(this.hass, 'exported');
        case 'other':
          return s(this.hass, 'other_devices');
        default:
          return s(this.hass, 'not_measured');
      }
    };
    const words = new Map<
      string,
      { name: string; value: string; unit: string; entity?: string; idName?: boolean }
    >();
    for (const n of [...model.sources, ...model.targets, ...model.kids]) {
      const entity = n.key.startsWith('device:')
        ? devices[Number(n.key.slice(7))]?.id
        : entityOf[n.key];
      words.set(n.key, {
        name: nameOf(n.key),
        ...(n.key.startsWith('device:') && devices[Number(n.key.slice(7))]?.idName
          ? { idName: true }
          : {}),
        value: scaled(this.hass, n.value * 1000, scale),
        unit: scale.unit,
        ...(isEntityId(entity) ? { entity } : {}),
      });
    }
    return { model, scale, words };
  }

  /**
   * The words' box over a source's or a target's bar: its name or its figure, whichever is wider, measured in the
   * classes that draw them (the devices are named in the legend, where a name that is only an id's keeps to its
   * figure's room: `energyLegend`).
   */
  private labelWidth(scene: Scene, key: string): number {
    const w = scene.words.get(key);
    if (!w) return 0;
    return Math.max(
      this.head.ruler.width('en-sk-name', w.name),
      this.head.ruler.width('en-sk-value', w.value, 'en-unit', w.unit),
    );
  }

  /** A meter (a source's, a device's) that cannot be read now: the head says so. */
  private outage(): string | undefined {
    return meterOutage(this.hass, [
      ...this.sources().flatMap((p) =>
        [...p.energyIn, ...p.energyOut].map((id) => ({
          id,
          name: p.name ?? flow(this.hass, `kind_${p.kind}`),
        })),
      ),
      ...this.devices().map((d) => ({ id: d.id, name: d.name })),
    ]);
  }

  /* ---------- render ---------- */

  protected override get quiet(): boolean {
    return noLine(this.config);
  }

  protected renderCard(): TemplateResult {
    const w = this.contentWidth;
    let title = this.config?.title ?? s(this.hass, 'title');
    const period = this.period();
    const configured = this.prefs === undefined || this.sources().length > 0;
    const data = configured ? this.data : undefined;
    const scene = data ? this.scene(data) : undefined;
    const empty = data && scene ? !scene.model.sources.length : false;
    const total =
      scene && !empty
        ? `${scaled(this.hass, scene.model.total * 1000, scene.scale)} ${scene.scale.unit}`
        : '';
    // the card's own line (`ownText`: words, an entity's state, a template held blank), else what is wrong
    const asked = this.ownText(this.config?.subtitle);
    const own = asked ? asked.text : this.outage();
    const line = (words: string): string => [words, total].filter(Boolean).join(' · ');
    const range = this.follower.range();
    const sub =
      own ??
      line(range ? rangeWords(this.hass, range, this.now()) : flow(this.hass, `period_${period}`));
    // "Since midnight" is "Today" where a column cannot hold it (es "Desde medianoche" in half a column), "Last 7 days"
    // "7 days"
    const shorter = asked
      ? asked.shorter
      : own === undefined && !range
        ? periodShorter(this.hass, period).map(line)
        : [];
    const fit = (words: string) =>
      this.head.fit({ width: w, title: words, sub, badge: null, shorter });
    let fitted = fit(title);
    // the card's own title where it holds whole, else its short one ("Flows" in half a section); a typed title is the
    // person's
    if (this.config?.title === undefined && fitted.cut) {
      title = s(this.hass, 'title_short');
      fitted = fit(title);
    }
    let body: TemplateResult;
    if (!configured)
      body = this.head.empty(
        'bolt',
        flow(this.hass, 'no_period'),
        flow(this.hass, 'no_period_hint'),
        this.contentWidth,
      );
    else if (data === null)
      body = this.head.empty(
        'bolt',
        s(this.hass, 'no_statistics'),
        s(this.hass, 'no_statistics_hint'),
        this.contentWidth,
      );
    else if (!scene)
      body = html`<div
        class="en-sankey"
        style="height:${sankeyBody(this.config ?? { type: '' })}px"
      ></div>`;
    else if (empty) body = emptyState('bolt', s(this.hass, 'nothing_yet'));
    else body = this.renderDiagram(scene, w);
    return html`<article class="fv-card en-card" data-card>
      ${head({
        icon: fitted.icon ? (this.config?.icon ?? 'swap') : null,
        tone: toneOf(this.config, 'accent'),
        title,
        sub: fitted.sub,
        name: Boolean(this.config?.title),
        cut: fitted.cut,
        ...this.headActions(),
      })}
      ${
        configured && this.config?.show_period !== false && !this.follower.following
          ? html`<div class="en-period" data-head>
              ${this.lines.chips(
                PERIODS.map((p) => ({
                  key: p,
                  label: flow(this.hass, `chip_${p}`),
                  active: p === period,
                })),
                (key) => {
                  this.chosen = key as Period;
                  this.requestUpdate();
                },
                { ruler: this.head.ruler, width: w },
              )}
            </div>`
          : nothing
      }
      ${body}
    </article>`;
  }

  /** Lifts a node's bar and ribbons (none: every one at rest). */
  private light(key?: string): void {
    if (key === this.lit) return;
    this.lit = key;
    this.requestUpdate();
  }

  private renderDiagram(scene: Scene, w: number): TemplateResult {
    const measure = (key: string): number => this.labelWidth(scene, key);
    // narrower than a full column, as tall as it stands there, never taller than the card declares: its ribbons give
    // their room to the words' further tiers
    const g: SankeyLayout = layoutSankey(scene.model, w, measure, {
      legend: true,
      ...(w < COLUMN
        ? {
            height: Math.min(
              SANKEY_DRAWING,
              layoutSankey(scene.model, COLUMN, measure, { legend: true }).height,
            ),
          }
        : {}),
    });
    const lit = this.lit;
    // a ribbon is its two nodes' (`grid-house`), lifted with either
    const on = (keys: string): string => (lit && keys.split('-').includes(lit) ? 'is-on' : '');
    // a node's words or its item in the devices' legend lift it; a key no node has any more (another period's) none
    const known = lit !== undefined && [...g.top, ...g.mid, ...g.kids].some((n) => n.key === lit);
    const bars = (row: readonly LaidNode[], y: number): TemplateResult[] =>
      row.map(
        (n) =>
          svg`<rect class="en-node-bar en-ink--${n.ink} ${n.dashed ? 'is-dashed' : ''} ${on(n.key)}" data-key=${n.key} x=${n.x.toFixed(1)} y=${y} width=${Math.max(0, n.w).toFixed(1)} height=${BAR} rx=${Math.min(4, n.w / 2).toFixed(1)}></rect>`,
      );
    return html`<div class="en-sankey ${known ? 'is-lit' : ''}" style="height:${g.height}px">
        <svg
          width=${w}
          height=${g.height}
          viewBox="0 0 ${w} ${g.height}"
          aria-hidden="true"
          data-measure="drawn"
        >
          ${g.ribbons.map((r) => svg`<path class="en-ribbon en-ink--${r.ink} ${on(r.key)}" data-key=${r.key} d=${r.d}></path>`)}
          ${g.stem ? svg`<rect class="en-node-bar en-ink--home is-stem ${on('house')}" x=${g.stem.x.toFixed(1)} y=${g.stem.y} width=${g.stem.w.toFixed(1)} height="4" rx="2"></rect>` : nothing}
          ${bars(g.top, g.y0)}${bars(g.mid, g.y1)}${bars(g.kids, g.y2)}
        </svg>
        ${g.labels.map((l) => {
          const words = scene.words.get(l.key);
          if (!words) return nothing;
          const entity = words.entity;
          const open = entity ? () => this.tap(entity, { action: 'more-info' }) : undefined;
          const light = (): void => this.light(l.key);
          const rest = (): void => this.light();
          // every word is reached by the keyboard, to lift what it names; a meter's is a button that opens it, the others
          // the diagram's words for their node, read as one
          return html`<span
            class="en-sk-label ${l.end ? 'is-end' : ''} ${open ? 'fv-row--tap' : ''}"
            data-key=${l.key}
            style="left:${l.x}px;top:${l.y}px;width:${l.w}px"
            role=${open ? 'button' : 'img'}
            aria-label=${open ? nothing : `${words.name} ${words.value} ${words.unit}`.trim()}
            tabindex="0"
            @pointerenter=${light}
            @pointerleave=${rest}
            @focus=${light}
            @blur=${rest}
            @click=${open ?? nothing}
            @keydown=${open ? activateKey(open) : nothing}
            ><span class="en-sk-name" data-name>${words.name}</span
            ><span class="en-sk-value"
              >${words.value}<span class="en-unit">${words.unit}</span></span
            ></span
          >`;
        })}
      </div>
      ${this.renderLegend(scene, g.kids, w)}`;
  }

  /**
   * The house's devices under the drawing, as the usage card's legend (`energyLegend`): a square in its bar's ink
   * (dashed where the bar is: what no meter accounts for), its name, its figure under it, in equal columns, folded where
   * the names do not hold them. An item under the pointer or the focus lifts its bar and ribbon as a word does; a
   * meter's opens it.
   */
  private renderLegend(
    scene: Scene,
    kids: readonly LaidNode[],
    w: number,
  ): TemplateResult | typeof nothing {
    const items = kids.flatMap((node): LegendEntry[] => {
      const words = scene.words.get(node.key);
      if (!words) return [];
      const entity = words.entity;
      return [
        {
          key: node.key,
          ink: `en-ink--${node.ink}`,
          name: words.name,
          value: words.value,
          unit: words.unit,
          ...(node.dashed ? { square: 'dashed' as const } : {}),
          ...(words.idName ? { idName: true } : {}),
          ...(entity ? { open: () => this.tap(entity, { action: 'more-info' }) } : {}),
        },
      ];
    });
    const lift = (key?: string): void => this.light(key);
    // narrower than a full column, where its names would fold into more: the rows the card declares, on a line that
    // scrolls
    const rows = sankeyLegendRows(this.config ?? { type: '' });
    const names = items.map((item) => item.name);
    return w < COLUMN && Math.ceil(items.length / legendColumns(names, w, this.head.ruler)) > rows
      ? this.lines.line(energyLegend(items, w, this.head.ruler, items.length, lift), rows)
      : energyLegend(items, w, this.head.ruler, undefined, lift);
  }
}
