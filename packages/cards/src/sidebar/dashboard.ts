import {
  localize,
  type HomeAssistant,
  type LovelaceCardConfig,
  type RootElement,
} from '@fluvy/core';
import { baseStyles, icon } from '@fluvy/ui';
import { css, html, LitElement, nothing, type CSSResultGroup } from 'lit';
import type { BadgeConfig } from '../badge.js';
import { onSurface } from '../expander-family.js';
import { heldStyles, hold, ours, type Held } from '../expander/held.js';
import { TemplateTexts, iconRefOf } from '../shared/templates.js';
import { isRecord, isViewPath, parseCards } from './config.js';

interface Colours {
  background: string;
  titleColor: string;
  subtitleColor: string;
  iconColor: string;
}
function colours(raw: Record<string, unknown>): Colours {
  const hex = (name: string, fallback: string) => {
    const value = text(raw[name]);
    return /^#[a-f0-9]{6}$/i.test(value) ? value : 'var(--fluvy-' + fallback + ')';
  };
  return {
    background: hex('background', 'card'),
    titleColor: hex('title_color', 'text'),
    subtitleColor: hex('subtitle_color', 'text-secondary'),
    iconColor: hex('icon_color', 'accent-on-fill'),
  };
}

interface Header extends Colours {
  title: string;
  subtitle: string;
  start: BadgeConfig[];
  end: BadgeConfig[];
}

interface Popup extends Colours {
  gap: number;
  id: string;
  title: string;
  icon: string;
  cards: LovelaceCardConfig[];
  width: number;
  seconds: number;
}

const text = (raw: unknown) => (typeof raw === 'string' ? raw.trim() : '');
function bounded(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' || text(value) ? Number(value) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
}

/** Filters apply before cards and template subscriptions are created. They are presentation settings. */
function visible(raw: unknown, root: RootElement): raw is Record<string, unknown> {
  if (!isRecord(raw)) return false;
  const index = typeof root._curView === 'number' ? root._curView : 0;
  const view = root.lovelace?.config?.views?.[index];
  const user = (root.hass as HomeAssistant | undefined)?.user?.id;
  const includes = (list: unknown, key: string | undefined) =>
    list === undefined || Boolean(key && (Array.isArray(list) ? list : [list]).includes(key));
  return (
    includes(raw['users'], user) &&
    includes(raw['views'], view?.path ?? String(index)) &&
    (!view?.subview || raw['subviews'] !== false)
  );
}

export function headerOf(raw: unknown, root: RootElement): Header | undefined {
  if (!visible(raw, root)) return undefined;
  const title = text(raw['title']),
    subtitle = text(raw['subtitle']);
  const start: BadgeConfig[] = [],
    end: BadgeConfig[] = [];
  if (Array.isArray(raw['badges']))
    for (const entry of raw['badges']) {
      const item = typeof entry === 'string' ? { entity: entry } : entry;
      if (!visible(item, root)) continue;
      if (!text(item['entity']) && !text(item['name'])) continue;
      const align = item['align'];
      (align === 'left' || align === 'start' ? start : end).push({
        ...item,
        type: 'custom:fluvy-badge',
        entity: text(item['entity']),
      });
    }
  return title || subtitle || start.length || end.length
    ? { title, subtitle, start, end, ...colours(raw) }
    : undefined;
}

export function popupsOf(raw: unknown, root: RootElement): Popup[] {
  const popups: Popup[] = [];
  if (Array.isArray(raw))
    for (const item of raw) {
      if (!visible(item, root)) continue;
      const id = text(item['id']);
      const cards = parseCards(item['cards']);
      if (!isViewPath(id) || !cards.length || popups.some((p) => p.id === id)) continue;
      popups.push({
        id,
        title: text(item['title']) || id,
        icon: text(item['icon']),
        cards,
        ...colours(item),
        gap: bounded(item['gap'], 32, 0, 64),
        width: bounded(item['width'], 580, 280, 1120),
        seconds: bounded(item['close_after'], 0, 0, 86400),
      });
    }
  return popups;
}

const TAG = 'fluvy-dashboard-tools';
const hosts = new WeakMap<RootElement, DashboardTools>();

/** One zero-width neighbour before HA's view. The view stays HA's last child, including when switching tabs. */
class DashboardTools extends LitElement {
  static override properties = {
    hass: { attribute: false },
    header: { attribute: false },
    popup: { state: true },
  };
  declare hass: HomeAssistant | undefined;
  declare header: Header | undefined;
  declare popup: Popup | undefined;
  private readonly texts = new TemplateTexts(this);
  private pending = 0;
  private readonly watch =
    typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => {
          if (!this.pending)
            this.pending = requestAnimationFrame(() => {
              this.pending = 0;
              this.measure();
            });
        })
      : undefined;
  private timer: number | undefined;
  private held: Held[] = [];
  private popups: Popup[] = [];
  private signature = '';
  private target: Element | undefined;
  private row: Element | undefined;
  private bar: HTMLElement | undefined;

  static override styles: CSSResultGroup = [
    ...baseStyles,
    heldStyles(css`.stack`),
    css`
      :host {
        position: sticky;
        top: var(--bar-top, 0px);
        align-self: flex-start;
        display: block;
        flex: 0 0 0 !important;
        min-width: 0;
        width: 0;
        height: 0;
        z-index: 3;
        overflow: visible;
      }
      header,
      dialog {
        font-family: var(--fluvy-font, inherit);
        color: var(--fluvy-text);
        box-sizing: border-box;
      }
      header {
        container-type: inline-size;
        width: var(--bar-width, 0px);
        background: var(--fluvy-card);
        box-shadow: 0 1px var(--fluvy-border);
      }
      .bar {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px clamp(16px, 3cqw, 32px);
        max-height: 34dvh;
        overflow: auto;
        box-sizing: border-box;
      }
      .copy {
        min-width: 0;
        flex: 0 1 auto;
      }
      h2,
      p {
        margin: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        line-height: 1.28;
      }
      h2 {
        font-size: clamp(18px, 2.4cqw, 23px);
        font-weight: 600;
        letter-spacing: -0.02em;
      }
      p {
        font-size: 14px;
        color: var(--fluvy-text-secondary);
      }
      h2 + p {
        margin-top: 3px;
      }
      .badges,
      .group {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .badges {
        flex: 1;
        min-width: 0;
        overflow-x: auto;
        scrollbar-width: thin;
        overscroll-behavior-inline: contain;
      }
      .group:last-child {
        margin-inline-start: auto;
      }
      .group {
        flex: none;
      }
      fluvy-badge {
        flex: none;
        max-width: min(220px, 74cqw);
      }
      @container (max-width:600px) {
        .bar {
          flex-direction: column;
          align-items: stretch;
          gap: 4px;
          padding-block: 10px;
        }
        .badges {
          flex: none;
        }
      }
      @container (max-width:380px) {
        .bar {
          padding-inline: 10px;
        }
        .badges,
        .group {
          gap: 4px;
        }
        fluvy-badge {
          --badge-pad: 7px;
          --badge-gap: 4px;
          --badge-size: 13px;
        }
      }
      dialog {
        padding: 0;
        border: none;
        margin: auto;
        width: min(var(--popup-width), calc(100vw - 32px));
        max-width: 100%;
        max-height: calc(100dvh - 40px);
        overflow: clip;
        border-radius: var(--fluvy-radius-xl);
        background: var(--fluvy-card);
        box-shadow: var(--fluvy-shadow-lift);
      }
      dialog::backdrop {
        background: rgb(0 0 0 / 38%);
      }
      section {
        display: flex;
        flex-direction: column;
        max-height: inherit;
      }
      .head {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 16px 12px 20px;
        flex: none;
        border-bottom: 1px solid var(--fluvy-border);
      }
      .head h2 {
        font-size: 20px;
        flex: 1;
      }
      .head > i {
        display: grid;
        place-items: center;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        background: var(--fluvy-accent-fill);
        color: var(--fluvy-accent-on-fill);
        flex: none;
      }
      .head > i > * {
        width: 22px;
        height: 22px;
        --mdc-icon-size: 22px;
      }
      .stack {
        display: flex;
        flex-direction: column;
        padding: 20px;
        overflow: auto;
        overscroll-behavior: contain;
        gap: var(--popup-gap, 32px);
        min-height: 0;
      }
      ::slotted(*) {
        flex: none;
        min-width: 0;
      }
      ::slotted([hidden]) {
        display: none !important;
      }
      @media (max-width: 600px) {
        dialog {
          width: 100%;
          margin: auto 0 0;
          max-height: calc(96dvh - env(safe-area-inset-top, 0px));
          border-radius: var(--fluvy-radius-xl) var(--fluvy-radius-xl) 0 0;
        }
        .stack {
          padding-bottom: calc(20px + env(safe-area-inset-bottom, 0px));
        }
      }
    `,
  ];

  sync(
    root: RootElement,
    row: Element,
    target: Element,
    header: Header | undefined,
    popups: Popup[],
  ) {
    const key = JSON.stringify([root.hass?.panelUrl, root._curView, header, popups]);
    if (key !== this.signature) {
      this.close();
      this.signature = key;
      this.toggleAttribute('has-header', Boolean(header));
      this.header = header;
      this.popups = popups;
    }
    this.hass = root.hass as HomeAssistant | undefined;
    for (const card of this.held) card.hass(this.hass);
    if (this.nextElementSibling !== target) row.insertBefore(this, target);
    if (this.row !== row || this.target !== target) {
      this.clearSizes();
      this.row = row;
      this.target = target;
      this.watch?.observe(target);
      this.watch?.observe(row);
      this.measure();
    }
  }

  private measure() {
    if (!this.row || !this.target || !this.isConnected) return;
    const set = (element: HTMLElement, key: string, value: string) => {
      if (element.style.getPropertyValue(key) !== value) element.style.setProperty(key, value);
    };
    set(this, '--bar-top', getComputedStyle(this.row).paddingTop);
    set(this, '--bar-width', this.target.getBoundingClientRect().width + 'px');
    if (this.row instanceof HTMLElement)
      set(this.row, '--fluvy-bar-height', (this.bar?.offsetHeight ?? 0) + 'px');
  }

  private clearSizes() {
    cancelAnimationFrame(this.pending);
    this.pending = 0;
    this.watch?.disconnect();
    this.bar = undefined;
    if (this.row instanceof HTMLElement) this.row.style.removeProperty('--fluvy-bar-height');
  }

  override connectedCallback() {
    super.connectedCallback();
    window.addEventListener('ll-custom', this.ask);
    this.requestUpdate();
  }
  override disconnectedCallback() {
    window.removeEventListener('ll-custom', this.ask);
    this.close();
    this.clearSizes();
    this.target = undefined;
    this.row = undefined;
    super.disconnectedCallback();
  }
  private readonly ask = (event: Event) => {
    const detail = (event as CustomEvent<unknown>).detail;
    if (!isRecord(detail)) return;
    const ask = detail['fluvy_popup'];
    if (!isRecord(ask) || !this.isConnected || !this.row?.getClientRects().length) return;
    const owner = event
      .composedPath()
      .find((node) => node instanceof Element && node.localName === 'hui-root');
    if (owner && owner !== (this.getRootNode() as ShadowRoot).host) return;
    const popup = this.popups.find((item) => item.id === ask['id']);
    if (!popup) return;
    const action = ask['action'] ?? 'open';
    if (action === 'close' || (action === 'toggle' && popup === this.popup)) {
      if (popup === this.popup) this.close();
      return;
    }
    if ((action !== 'open' && action !== 'toggle') || popup === this.popup) return;
    this.close();
    this.popup = popup;
    this.held = popup.cards.map((config) => {
      const card = hold(config, this.hass, false);
      // Reserve the card's padding at the wrapper before its first render. Otherwise the new
      // surface changes its own width in ResizeObserver, particularly on narrow WebKit dialogs.
      if (ours(config)) {
        card.element.style.setProperty('--fv-held-bleed', '0');
        card.element.style.margin = onSurface(config) / 2 - 20 + 'px';
      }
      return card;
    });
    if (popup.seconds) this.timer = window.setTimeout(this.close, popup.seconds * 1000);
  };
  private readonly close = () => {
    clearTimeout(this.timer);
    if (!this.popup) return;
    this.shadowRoot?.querySelector('dialog')?.close();
    this.popup = undefined;
    this.replaceChildren();
    this.held = [];
  };
  protected override updated() {
    const bar = this.shadowRoot?.querySelector('header') ?? undefined;
    if (this.bar !== bar) {
      if (this.bar) this.watch?.unobserve(this.bar);
      this.bar = bar;
      if (bar) this.watch?.observe(bar);
      this.measure();
    }
    const dialog = this.shadowRoot?.querySelector('dialog');
    if (dialog && !dialog.open && this.popup && this.isConnected) {
      dialog.showModal();
      // Attach cards to an open dialog so their first width measurement is of the visible stack.
      this.replaceChildren(...this.held.map((card) => card.element));
    }
  }
  private group(items: BadgeConfig[]) {
    return html`<div class="group">
      ${items.map((item) => html`<fluvy-badge .badge=${item} .hass=${this.hass}></fluvy-badge>`)}
    </div>`;
  }
  protected override render() {
    const h = this.header;
    const p = this.popup;
    const title = h && this.texts.resolve(h.title);
    const sub = h && this.texts.resolve(h.subtitle);
    const symbol = p && iconRefOf(p.icon);
    return html`${
      h
        ? html`<header style="background-color:${h.background};color:${h.titleColor}">
            <div class="bar">
              ${title || sub ? html`<div class="copy">${title ? html`<h2>${title}</h2>` : nothing}${sub ? html`<p style="color:${h.subtitleColor}">${sub}</p>` : nothing}</div>` : nothing}
              ${h.start.length || h.end.length ? html`<div class="badges">${this.group(h.start)}${this.group(h.end)}</div>` : nothing}
            </div>
          </header>`
        : nothing
    }
    ${
      p
        ? html`<dialog
            aria-labelledby="popup-title"
            style="--popup-width:${p.width}px;--popup-gap:${p.gap}px;background-color:${p.background}"
            @click=${(e: MouseEvent) => {
              if (e.target === e.currentTarget) this.close();
            }}
            @cancel=${this.close}
          >
            <section>
              <div class="head">
                ${symbol ? html`<i style="color:${p.iconColor}">${icon(symbol)}</i>` : nothing}
                <h2 id="popup-title" style="color:${p.titleColor}">
                  ${this.texts.resolve(p.title)}
                </h2>
                <button
                  class="fv-round"
                  data-target
                  autofocus
                  aria-label=${localize(this.hass, 'todo.close')}
                  @click=${this.close}
                >
                  ${icon('close')}
                </button>
              </div>
              <div class="stack"><slot></slot></div>
            </section>
          </dialog>`
        : nothing
    }`;
  }
}
if (!customElements.get(TAG)) customElements.define(TAG, DashboardTools);

export function syncDashboard(root: RootElement): void {
  const config = root.lovelace?.config;
  const row = root.shadowRoot?.querySelector('#view');
  const view = row?.lastElementChild;
  const existing = hosts.get(root);
  const header = headerOf(config?.fluvy_header, root);
  const popups = popupsOf(config?.fluvy_popups, root);
  if (
    !row ||
    !view ||
    view === existing ||
    view.localName === 'fluvy-sidebar' ||
    root.lovelace?.editMode ||
    (!header && !popups.length)
  ) {
    existing?.remove();
    hosts.delete(root);
    return;
  }
  const host = existing ?? (document.createElement(TAG) as DashboardTools);
  hosts.set(root, host);
  host.sync(root, row, view, header, popups);
}
