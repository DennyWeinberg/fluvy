import type { HaFormSchemaItem, HomeAssistant } from '@fluvy/core';
import { css, html, LitElement, nothing, type TemplateResult } from 'lit';
import { defineSortableStub } from './ha-sortable.js';

type Labeler = (schema: HaFormSchemaItem, localize?: (key: string) => string) => string | undefined;

/** A select's option as a card's form writes it: its value, or its value under a label. */
type Option = string | { readonly value: string; readonly label?: string };
const valueOf = (option: Option): string => (typeof option === 'string' ? option : option.value);
const labelOf = (option: Option): string =>
  typeof option === 'string' ? option : (option.label ?? option.value);

/**
 * Home Assistant's period selector's choices (`ha-selector-period`), each with the period it writes and its English:
 * a value that is none of them it edits as YAML.
 */
const PERIODS: ReadonlyArray<readonly [word: string, period: unknown]> = [
  ['None', undefined],
  ['Today', { calendar: { period: 'day' } }],
  ['Tomorrow', { calendar: { period: 'day', offset: 1 } }],
  ['This week', { calendar: { period: 'week' } }],
  ['Next week', { calendar: { period: 'week', offset: 1 } }],
  ['This month', { calendar: { period: 'month' } }],
  ['Next month', { calendar: { period: 'month', offset: 1 } }],
  ['Next 7 days', { calendar: { period: 'day', offset: 7 } }],
  ['Next 30 days', { calendar: { period: 'day', offset: 30 } }],
];

/**
 * Home Assistant's form as the playground stands it in, for a card's editor drawn outside Home Assistant (Customise's
 * options sheet, a card's editor in a frame): each field of the schema as a box under its label, holding what the form
 * was handed — a choice its option's word, a switch its state, a row of a grid side by side (one a line where the row
 * asks each a line of its own, `column_min_width: 100%`), a folded group its title,
 * its fields under it once a tap opens it (or all of them, `open`: as a person who opened each sees the form). A tap
 * answers as the form would, with the whole of its data: a choice moves on to its next option, a switch turns. The
 * picking and the typing themselves are Home Assistant's.
 */
class MockForm extends LitElement {
  static override properties = {
    hass: { attribute: false },
    data: { attribute: false },
    schema: { attribute: false },
    computeLabel: { attribute: false },
    computeHelper: { attribute: false },
    open: { attribute: false },
    opened: { state: true },
  };
  declare hass: HomeAssistant | undefined;
  declare data: Readonly<Record<string, unknown>> | undefined;
  declare schema: readonly HaFormSchemaItem[] | undefined;
  declare computeLabel: Labeler | undefined;
  declare computeHelper: Labeler | undefined;
  /** Every folded group open. */
  declare open: boolean;
  /** The folded groups a tap opened, by their titles. */
  declare opened: ReadonlySet<string>;

  constructor() {
    super();
    this.open = false;
    this.opened = new Set();
  }

  static override styles = css`
    :host {
      display: block;
    }
    .fields,
    .grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 12px;
    }
    /* a row's fields stand on their boxes' tops, whatever words are under one of them */
    .grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
    }
    .grid.is-stacked {
      grid-template-columns: minmax(0, 1fr);
    }
    .field,
    .group {
      display: grid;
      align-content: center;
      box-sizing: border-box;
      min-height: 56px;
      padding: 8px 16px;
      border: 0;
      border-radius: var(--fluvy-radius-control);
      background: none;
      box-shadow: inset 0 0 0 1px var(--fluvy-border-strong);
      color: var(--fluvy-text);
      font: inherit;
      text-align: start;
    }
    .label {
      overflow: hidden;
      font-size: 12px;
      font-weight: 500;
      line-height: 16px;
      color: var(--fluvy-text-secondary);
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .value {
      overflow: hidden;
      font-size: 16px;
      line-height: 24px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .value:empty::before {
      content: '\\2014';
      color: var(--fluvy-text-disabled);
    }
    .switch {
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      gap: 12px;
    }
    .switch .label {
      font-size: 16px;
      line-height: 24px;
      color: var(--fluvy-text);
      white-space: normal;
    }
    .track {
      position: relative;
      width: 48px;
      height: 28px;
      border-radius: 14px;
      background: var(--fluvy-border-strong);
    }
    .track::after {
      content: '';
      position: absolute;
      top: 4px;
      left: 4px;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: var(--fluvy-card);
    }
    .is-on .track {
      background: var(--fluvy-primary, var(--fluvy-accent));
    }
    .is-on .track::after {
      left: 24px;
    }
    .group {
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      font-size: 16px;
      font-weight: 500;
      line-height: 24px;
    }
    .group::after {
      content: '';
      width: 8px;
      height: 8px;
      margin-inline-end: 4px;
      border-right: 2px solid var(--fluvy-text-secondary);
      border-bottom: 2px solid var(--fluvy-text-secondary);
      transform: rotate(45deg);
    }
    .group.is-open::after {
      transform: rotate(-135deg);
    }
    .cell {
      display: grid;
      gap: 12px;
      min-width: 0;
    }
    .helper {
      margin: -8px 4px 0;
      font-size: 12px;
      line-height: 16px;
      color: var(--fluvy-text-secondary);
    }
  `;

  /** Home Assistant's own form is not ours to measure: the stand-in says so. */
  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset['measure'] = 'skip';
  }

  private change(name: string, value: unknown): void {
    this.dispatchEvent(
      new CustomEvent('value-changed', { detail: { value: { ...this.data, [name]: value } } }),
    );
  }

  private field(item: HaFormSchemaItem): TemplateResult {
    const label = this.computeLabel?.(item, (key) => key) ?? item.name;
    const helper = this.computeHelper?.(item, (key) => key);
    const value = this.data?.[item.name];
    if (item.type === 'grid')
      return html`<div class="grid ${item.column_min_width === '100%' ? 'is-stacked' : ''}">
        ${(item.schema ?? []).map((inner) => this.field(inner))}
      </div>`;
    if (item.type === 'expandable') {
      const title = String(item.title ?? label);
      const open = this.open || this.opened.has(title);
      const toggle = (): void => {
        this.opened = new Set(
          open ? [...this.opened].filter((each) => each !== title) : [...this.opened, title],
        );
      };
      return html`<button class="group ${open ? 'is-open' : ''}" @click=${toggle}>${title}</button>
        ${
          open
            ? html`<div class="fields">
                ${(item.schema ?? []).map((inner) => this.field(inner))}
              </div>`
            : nothing
        }`;
    }
    const selector = item.selector ?? {};
    if ('boolean' in selector)
      return html`<button
        class="field switch ${value ? 'is-on' : ''}"
        role="switch"
        aria-checked=${value ? 'true' : 'false'}
        data-field=${item.name}
        @click=${() => this.change(item.name, !value)}
      >
        <span class="label">${label}</span><span class="track"></span>
      </button>`;
    if ('period' in selector) {
      // a period it names, by its word; one of the person's own, as the YAML it is
      const preset = PERIODS.find(([, period]) => JSON.stringify(period) === JSON.stringify(value));
      return preset
        ? html`<div class="field" data-field=${item.name}>
            <span class="label">${label}</span><span class="value">${preset[0]}</span>
          </div>`
        : html`<ha-selector .selector=${{ object: {} }} .value=${value}></ha-selector>`;
    }
    const select = (selector as { select?: { options?: readonly Option[]; multiple?: boolean } })
      .select;
    if (select?.options?.length && select.multiple) {
      // several of them: the chosen ones' words, in the options' order; a tap takes the last one away, and brings
      // the first one left out back once something is
      const all = select.options.map(valueOf);
      const chosen = all.filter((option) => Array.isArray(value) && value.includes(option));
      const left = all.find((option) => !chosen.includes(option));
      return html`<button
        class="field"
        data-field=${item.name}
        @click=${() => this.change(item.name, left ? [...chosen, left] : chosen.slice(0, -1))}
      >
        <span class="label">${label}</span
        ><span class="value"
          >${select.options
            .filter((option) => chosen.includes(valueOf(option)))
            .map(labelOf)
            .join(', ')}</span
        >
      </button>`;
    }
    if (select?.options?.length) {
      const options = select.options;
      const at = options.findIndex((option) => valueOf(option) === String(value));
      const chosen = options[at];
      return this.helped(
        html`<button
          class="field"
          data-field=${item.name}
          @click=${() =>
            this.change(item.name, valueOf(options[(at + 1) % options.length] as Option))}
        >
          <span class="label">${label}</span
          ><span class="value">${chosen ? labelOf(chosen) : ''}</span>
        </button>`,
        helper,
      );
    }
    const name =
      typeof value === 'string'
        ? (this.hass?.states[value]?.attributes['friendly_name'] ?? value)
        : value === undefined || value === null || typeof value === 'object'
          ? ''
          : String(value);
    return this.helped(
      html`<div class="field" data-field=${item.name}>
        <span class="label">${label}</span><span class="value">${name}</span>
      </div>`,
      helper,
    );
  }

  /** A field with the words under it, one cell of its row as Home Assistant's form holds them. */
  private helped(field: TemplateResult, helper: string | undefined): TemplateResult {
    return helper
      ? html`<div class="cell">
          ${field}
          <p class="helper">${helper}</p>
        </div>`
      : field;
  }

  override render(): TemplateResult {
    return html`<div class="fields">${(this.schema ?? []).map((item) => this.field(item))}</div>`;
  }
}

/** Defines the stand-ins where Home Assistant's own are not there (always, in the playground). */
export function defineFormStub(): void {
  if (!customElements.get('ha-form')) customElements.define('ha-form', MockForm);
  defineSortableStub();
}
