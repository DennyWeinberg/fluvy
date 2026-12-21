import {
  formatNumber,
  itemsOf,
  stateText,
  strings,
  type EntityView,
  type HomeAssistant,
  type LovelaceGridOptions,
} from '@fluvy/core';
import { head } from '@fluvy/ui';
import { css, html, nothing, type CSSResultGroup, type TemplateResult } from 'lit';
import { HeadFit } from '../energy/head.js';
import { bmsHeight, cellColumns } from '../energy-family.js';
import { Card, type CardEditor } from '../shared/base.js';
import { toneOf } from '../shared/colour.js';
import { noLine } from '../shared/head-lines.js';
import {
  extremes,
  packConfig,
  volts,
  type BmsCardConfig,
  type Cell,
  type Reading,
} from './model.js';

const s = strings('bms', 'batteries');

/** A pack, its operating indicators and a numbered map of its cells. No write services. */
export class FluvyBmsCard extends Card<BmsCardConfig> {
  static override layoutHeight(config: BmsCardConfig): number {
    return bmsHeight(config);
  }
  static override editor(): Promise<CardEditor> {
    return import('./bms-editor.js');
  }
  static getStubConfig(
    _hass: HomeAssistant | undefined,
    entities: readonly string[] = [],
  ): BmsCardConfig {
    return packConfig(entities);
  }
  override getCardSize(): number {
    return Math.ceil(bmsHeight(this.config ?? { type: '' }) / 50);
  }
  override getGridOptions(): LovelaceGridOptions {
    return { columns: 12, rows: 'auto', min_columns: 6 };
  }

  private readonly head = new HeadFit(this);
  protected override get quiet(): boolean {
    return noLine(this.config);
  }

  protected override watched(): readonly string[] {
    const c = this.config;
    return [
      c?.entity,
      ...itemsOf(c?.statuses).map((item) => item.entity),
      ...itemsOf(c?.readouts).map((item) => item.entity),
      ...itemsOf<Cell>(c?.cells).flatMap((item) => [item.entity, item.resistance]),
    ].filter((id): id is string => !!id);
  }

  protected renderCard(): TemplateResult {
    const c = this.config;
    if (!c?.entity) return this.renderEmpty();
    const view = this.entity();
    const title = c.name ? this.nameFor(view, c.name) : this.t('cards.bms');
    const tone = toneOf(c, 'battery');
    const level =
      view.number !== null &&
      view.number >= 0 &&
      view.number <= 100 &&
      (!view.unit || view.unit === '%')
        ? view.number
        : null;
    const line =
      level === null
        ? {
            sub: view.status === 'ok' ? this.t('state.unavailable') : stateText(this.hass, view),
            shorter: [''],
          }
        : this.subtitle(s(this.hass, 'state_of_charge'), ['']);
    const fit = this.head.fit({ width: this.contentWidth, title, ...line });
    return html`<article class="fv-card bms" data-card>
      ${head({
        title,
        icon: fit.icon ? (c.icon ?? 'battery') : null,
        small: fit.small,
        tone: level === null ? 'neutral' : tone,
        sub: fit.sub,
        cut: fit.cut,
        name: true,
        ...this.headActions(),
      })}
      <div class="charge fv-tone--${tone}">
        <div class="track" aria-hidden="true" style="--level:${level ?? 0}%"></div>
        <strong
          >${level === null ? '—' : formatNumber(this.hass, level, { digits: 1 }) + ' %'}</strong
        >
      </div>
      ${this.readings(itemsOf<Reading>(c.statuses), true)}
      ${this.readings(itemsOf<Reading>(c.readouts), false)} ${this.cellMap(itemsOf<Cell>(c.cells))}
    </article>`;
  }

  /** Preserve the sensor's precision, especially the thousandths that separate adjacent cells. */
  private figure(view: EntityView): string {
    if (view.number === null) return '—';
    const [mantissa, exponent = '0'] = view.state.toLowerCase().split('e');
    const decimals = (mantissa?.split('.')[1]?.length ?? 0) - Number(exponent);
    const digits = Math.max(0, Math.min(6, decimals));
    const text =
      view.number !== 0 && Math.abs(view.number) < 1e-6
        ? view.number.toExponential()
        : formatNumber(this.hass, view.number, { digits, minDigits: digits });
    return [text, view.unit].filter(Boolean).join(' ');
  }

  /** Keep each tile on the 4 px grid. Distribute the remainder between tiles. */
  private columns(count: number, floor: number): number {
    return Math.max(1, Math.min(count, Math.floor((this.contentWidth + 8) / (floor + 8))));
  }

  private readings(rows: readonly Reading[], binary: boolean) {
    if (!rows.length) return nothing;
    const min = binary
      ? Math.max(
          96,
          ...[this.t('common.on'), this.t('common.off')].map(
            (word) => 16 + this.head.ruler.width('binary-value', word),
          ),
        )
      : 136;
    return html`<div
      class="group ${binary ? 'statuses' : 'readings'}"
      style="--n:${this.columns(rows.length, min)}"
    >
      ${rows.map((item) => {
        const view = this.entity(item.entity);
        const name = this.nameFor(view, item.name);
        const on = view.state === 'on';
        const value = binary
          ? on
            ? this.t('common.on')
            : view.state === 'off'
              ? this.t('common.off')
              : '—'
          : this.figure(view);
        const accent = this.accents.item(item.color);
        const tone = accent ? 'accent' : toneOf(this.config, 'battery');
        return html`<div
          class="datum fv-tone--${tone}"
          data-accent=${accent ?? nothing}
          ?data-active=${binary ? on : !!accent && value !== '—'}
        >
          <span class="label" title=${name} data-name>${name}</span>
          <strong class=${binary ? 'binary-value' : nothing}>${value}</strong>
        </div>`;
      })}
    </div>`;
  }

  private cellMap(cells: readonly Cell[]) {
    if (!cells.length) return nothing;
    const values = cells.map((cell) => volts(this.entity(cell.entity)));
    const bounds = extremes(values);
    const delta = bounds
      ? formatNumber(this.hass, (bounds.high - bounds.low) * 1000, { digits: 3 }) + ' mV'
      : '—';
    const resistance = cells.some((cell) => cell.resistance);
    const spread = bounds && bounds.high !== bounds.low;
    return html`<section>
      <div class="summary">
        <strong>${s(this.hass, 'cells')}</strong>
        ${this.config?.show_delta === false || cells.length < 2 ? nothing : html`<span>Δ ${delta}</span>`}
      </div>
      <div
        class="group cells"
        style="--n:${Math.min(cells.length, cellColumns(this.config, this.contentWidth))}"
      >
        ${cells.map((cell, index) => {
          const value = values[index] ?? null;
          const name = cell.name
            ? this.nameFor(this.entity(cell.entity), cell.name)
            : String(index + 1).padStart(2, '0');
          const low = spread && bounds.low === value;
          const high = spread && bounds.high === value;
          const accent = this.accents.item(
            low ? this.config?.low_color : high ? this.config?.high_color : undefined,
          );
          const tone = accent ? 'accent' : low ? 'heat' : high ? 'cool' : 'neutral';
          const reading =
            value === null
              ? '—'
              : formatNumber(this.hass, value, { digits: 6, minDigits: 3 }) + ' V';
          return html`<div
            class="cell fv-tone--${tone}"
            data-accent=${accent ?? nothing}
            data-extreme=${low ? 'min' : high ? 'max' : nothing}
          >
            <div class="id">
              <span class="label" title=${name} data-name>${name}</span>
              ${low || high ? html`<span role="img" aria-label=${this.t(low ? 'common.min' : 'common.max')}>${low ? '↓' : '↑'}</span>` : nothing}
            </div>
            <strong>${reading}</strong>
            ${resistance ? html`<span class="ohms">${cell.resistance ? this.figure(this.entity(cell.resistance)) : '—'}</span>` : nothing}
          </div>`;
        })}
      </div>
    </section>`;
  }

  static override styles: CSSResultGroup = [
    ...(Card.styles as CSSResultGroup[]),
    css`
      .bms {
        display: flex;
        flex-direction: column;
        gap: 16px;
        font-variant-numeric: tabular-nums;
      }
      .bms strong,
      .ohms {
        overflow-wrap: anywhere;
      }
      .bms strong {
        font-weight: 600;
      }
      .charge,
      .summary,
      .id {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .charge {
        color: var(--tone-ink);
        font-size: 18px;
        line-height: 24px;
        gap: 12px;
      }
      .charge strong {
        width: 64px;
        text-align: end;
        white-space: nowrap;
      }
      .track {
        flex: 1;
        height: 12px;
        border-radius: var(--fluvy-radius-control);
        overflow: hidden;
        background: linear-gradient(
          to right,
          var(--tone-ink) var(--level),
          var(--fluvy-border) var(--level)
        );
      }
      .group {
        display: grid;
        grid-template-columns: repeat(var(--n), minmax(0, 1fr));
        grid-template-columns: repeat(
          var(--n),
          round(down, calc((100% - (var(--n) - 1) * 8px) / var(--n) + 0.01px), 4px)
        );
        justify-content: space-between;
        gap: 8px;
      }
      .datum,
      .cell {
        padding: 8px;
        display: flex;
        min-width: 0;
        flex-direction: column;
        gap: 4px;
        font-size: 14px;
        line-height: 20px;
        border-radius: var(--fluvy-radius-control);
        box-shadow: inset 0 0 0 1px var(--fluvy-border);
      }
      .datum {
        text-align: center;
        font-size: 16px;
      }
      .binary-value {
        font-size: 14px;
        font-weight: 600;
      }
      .readings .datum[data-active] strong,
      .id {
        color: var(--tone-ink);
      }
      .cell[data-extreme] :is(strong, .id, .ohms),
      .statuses [data-active] :is(strong, .label) {
        color: var(--tone-on);
      }
      .cell[data-extreme],
      .statuses [data-active] {
        background: var(--tone-fill);
        box-shadow: inset 0 0 0 1px var(--tone-border);
      }
      .label,
      .id,
      .ohms {
        font-size: 12px;
        font-weight: 500;
        line-height: 16px;
      }
      .datum .label,
      .ohms,
      .summary span {
        color: var(--fluvy-text-secondary);
      }
      .label {
        white-space: nowrap;
        text-overflow: ellipsis;
        overflow: hidden;
        min-width: 0;
      }
      .summary {
        flex-wrap: wrap;
        font-size: 14px;
        line-height: 20px;
        margin-bottom: 8px;
      }
      .summary span {
        font-size: 13px;
      }
    `,
  ];
}
