import {
  actionRuns,
  FluvyCard,
  isUsable,
  stateText,
  valueParts,
  type FluvyCardConfig,
  failedToLoad,
  pagesWords,
} from '@fluvy/core';
import { baseStyles, icon } from '@fluvy/ui';
import { css, html, nothing, type CSSResultGroup } from 'lit';
import { inkOf } from './shared/colour-word.js';
import { isWorking } from './shared/counted.js';
import { iconOf, toneFor } from './shared/domain.js';
import { iconRefOf, TemplateTexts } from './shared/templates.js';

export interface BadgeConfig extends FluvyCardConfig {
  show_name?: boolean;
  show_state?: boolean;
  show_icon?: boolean;
  state_colors?: Record<string, string>;
}

/** The same badge in a Home Assistant view and in the dashboard header. */
export class FluvyBadge extends FluvyCard<BadgeConfig> {
  static override still = true;
  static override styles: CSSResultGroup = [
    ...baseStyles,
    css`
      :host {
        display: inline-block;
        max-width: 100%;
        min-width: 0;
        vertical-align: middle;
      }
      button {
        display: flex;
        align-items: center;
        min-height: 44px;
        max-width: 100%;
        border: 0;
        padding: 0;
        background: transparent;
        color: var(--fluvy-text);
        font: inherit;
        cursor: pointer;
        border-radius: 22px;
      }
      button:disabled {
        cursor: default;
        opacity: 1;
        color: var(--fluvy-text);
      }
      button:focus-visible {
        outline: 2px solid var(--fluvy-accent);
      }
      .badge {
        display: flex;
        align-items: center;
        min-height: 36px;
        background: var(--fluvy-card);
        border-radius: 20px;
        box-shadow: inset 0 0 0 1px var(--fluvy-edge, var(--fluvy-border));
        padding: 0 var(--badge-pad, 12px);
        gap: var(--badge-gap, 8px);
        min-width: 0;
      }
      button:enabled:hover .badge {
        background: var(--fluvy-accent-fill);
      }
      i {
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--fv-ink, var(--fluvy-accent));
        flex: none;
      }
      i > * {
        width: 18px;
        height: 18px;
        --mdc-icon-size: 18px;
      }
      .words {
        display: grid;
        min-width: 0;
        text-align: start;
        padding-block: 4px;
      }
      span,
      small {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        line-height: 16px;
      }
      span {
        font-size: var(--badge-size, 14px);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }
      small {
        font-size: 11px;
        color: var(--fluvy-text-secondary);
      }
    `,
  ];
  static getStubConfig(_hass: unknown, entities: readonly string[] = []) {
    return {
      type: 'custom:fluvy-badge',
      entity: entities.find((id) => id.startsWith('sensor.')) ?? entities[0],
    };
  }
  static async getConfigElement(): Promise<HTMLElement> {
    const [{ formEditor }, fields] = await Promise.all([
      import('./shared/rows-editor.js'),
      import('./shared/form.js'),
      pagesWords(),
    ]).catch((error: unknown) => {
      failedToLoad(error);
      throw error;
    });
    return formEditor(fields.badgeForm(), (config) => ({
      show_name: Boolean(config['name']),
      show_state: true,
      show_icon: true,
    }));
  }
  private readonly texts = new TemplateTexts(this);
  set badge(config: BadgeConfig) {
    if (config !== this.config) this.config = config;
  }
  protected override get surface() {
    return false;
  }
  protected renderCard() {
    const config = this.config;
    if (!config) return nothing;
    const view = this.entity();
    const text = (s: unknown) => (typeof s === 'string' ? this.texts.resolve(s, view.id) : '');
    const name =
      typeof config.name === 'string' ? text(config.name) : this.nameFor(view, config.name);
    let state = config.entity && config.show_state !== false ? stateText(this.hass, view) : '';
    if (state && view.number !== null && view.unit && state === view.state) {
      const parts = valueParts(this.hass, view);
      state = [parts.value, parts.unit].filter(Boolean).join(' ');
    }
    const showName = config.show_name ?? Boolean(config.name);
    const custom = config.state_colors;
    const colour = custom && Object.hasOwn(custom, view.state) ? custom[view.state] : config.color;
    const ink = inkOf(
      this.accents,
      text(colour) ||
        (isWorking(view) ? toneFor(view) : config.entity && !isUsable(view) ? 'neutral' : ''),
    );
    const symbol = iconRefOf(text(config.icon)) ?? iconOf(view);
    const label = [name, state].filter(Boolean).join(', ');
    return html`<button
      type="button"
      aria-label=${label}
      title=${label}
      ?disabled=${!actionRuns(config.tap_action, config.entity, this.hass)}
      @click=${() => this.tap()}
    >
      <div class="badge">
        ${config.show_icon !== false ? html`<i data-ink=${ink ?? nothing}>${icon(symbol)}</i>` : nothing}
        ${
          showName || state || config.show_icon === false
            ? html`<div class="words">
                ${showName && name && state ? html`<small>${name}</small>` : nothing}
                <span>${state || name}</span>
              </div>`
            : nothing
        }
      </div>
    </button>`;
  }
}

if (!customElements.get('fluvy-badge')) customElements.define('fluvy-badge', FluvyBadge);
const badges = (window.customBadges ??= []);
if (!badges.some((b) => b.type === 'fluvy-badge'))
  badges.push({ type: 'fluvy-badge', name: 'Fluvy', preview: true });
