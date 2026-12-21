// the sheets' words first: they are here before anything in their chunk says them
import './english.js';
import {
  actionRuns,
  appHass,
  confirmationOf,
  isUsable,
  moreInfo,
  navigate,
  runAction,
  sliderStill,
  sliderStyleOf,
  stateText,
  type ActionConfig,
  type EntityView,
  type FluvyCardConfig,
  type HomeAssistant,
  type SheetButtonConfig,
} from '@fluvy/core';
import {
  ico,
  round,
  type IconRef,
  type RulerChangeDetail,
  type RulerWindowDetail,
  type Tone,
} from '@fluvy/ui';
import { acrossStyles } from '@fluvy/ui/styles/across';
import { html, nothing, type CSSResultGroup, type PropertyValues, type TemplateResult } from 'lit';
import { chartStyles } from '../chart/engine/index.js';
import { acrossFit, acrossRow, levelReadout } from '../shared/across.js';
import type { Labels } from '../shared/axis.js';
import { Card } from '../shared/base.js';
import { iconOf } from '../shared/domain.js';
import { fitLine, TextRuler } from '../shared/fit.js';
import { FontsSettled } from '../shared/fonts.js';
import { LaidWidth } from '../shared/laid.js';
import { rowEndStyles } from '../shared/row-end.js';
import type { Ticks } from '../shared/scale.js';
import { openSheet, sheetDialog, sheetInsets } from '../shared/sheet-insets.js';
import type { Reading } from '../shared/value-row.js';
import { buttonsRow, sheetButtons, type SheetKey } from './buttons.js';
import { DayStrip, type DaySpec } from './history.js';
import { detailsStyles } from './styles.js';

export interface DetailsConfig extends FluvyCardConfig {
  /** false: no last 24 hours at its foot, and nothing asked of the recorder (#243: an action's, or the house's). */
  show_history?: boolean;
  /** false: its one control on a ruler across the sheet, in its dial's place (#258: an action's, its card's, the house's). */
  show_dial?: boolean;
  modes?: readonly string[];
  /** true: a light group lists its lights under its own controls (#280: an action's, or the house's). */
  show_members?: boolean;
  /** Buttons of the person's own under its controls (#299: the action's that opened it). */
  buttons?: readonly SheetButtonConfig[];
  /** true: a player's sheet offers Home Assistant's media browser for it (#299: the action's). */
  browse?: boolean;
  /**
   * Test hook: the sheet drawn in the flow instead of in a modal dialog (the playground), as a phone's sheet or, `wide`,
   * as a wide screen's dialog. Undocumented.
   */
  _docked?: boolean | 'wide';
  /** Test hook: the way back drawn, to a sheet of this name, as a lamp's sheet opened from its group's has it. */
  _back?: string;
}

/** Who has Home Assistant's `hass` while a sheet is open: the card that opened it. */
export type LiveHass = EventTarget & {
  readonly rawHass: HomeAssistant | undefined;
  readonly isConnected: boolean;
};

/**
 * The way back from a sheet opened by another (a lamp's, from its group's, #280): what it goes back to by name, and
 * what opens that again in this sheet's place.
 */
export interface SheetBack {
  readonly name: string;
  go(from: DetailsSheet): void;
}

/** A tap must clear the scrim's own opening tap; how long the sheet takes to leave. */
const GUARD_MS = 350;
const LEAVE_MS = 200;
/** The head's circle and its gap; its two rounds, 8 apart, and the gap before them; a name's least beside them. */
const CIRCLE = 56;
const ROUNDS = 108;
/** A round of the kind's own before them, and its gap. */
const OWN_ROUND = 52;
const NAME_MIN = 96;
/** A screen this wide and this tall, in the sheet's own pixels, holds the sheet as a dialog in its middle. */
const WIDE = 600;
/** That screen in the screen's pixels, for a sheet drawn at `zoom`: one narrow at the sheet's size has it at its foot. */
const wideScreen = (zoom: number): string => {
  const side = Math.round(WIDE * zoom);
  return `(min-width: ${side}px) and (min-height: ${side}px)`;
};
/** The dial's ring at a phone's column, and at its least; from this ring up it is the large dial (a 48 figure). */
const RING = 96;
const RING_MIN = 56;
const RING_LARGE = 80;

/** The config of the card that opened a sheet, as that card holds it; none where no card did. */
export const configOf = (card: unknown): Readonly<Record<string, unknown>> | undefined =>
  (card as { readonly config?: Readonly<Record<string, unknown>> } | undefined)?.config;

/**
 * What a sheet sets on a ruler across it, in its dial's place (`show_dial: false`, #258): the figure it says, the
 * scale it is set on and the words over that scale.
 */
export interface Across {
  /** A second ruler's key (a range's high end): each ruler keeps its own fine scale and its own finger. */
  readonly key?: string;
  /** The entity's name and what the ruler sets ("Position"): the readout's label, and the two said to a reader. */
  readonly name: string;
  readonly title: string;
  /** The label where a narrow sheet cannot hold its words: a glyph, the words read out still. */
  readonly glyph: string;
  /** Where it stands on its scale; none where it cannot say. */
  readonly value: number | null;
  /** A word in the figure's place while no finger is on the ruler (a state's "Off"). */
  readonly text?: string | undefined;
  /** Every word that may stand there: the readout's column holds them as it holds its figures. */
  readonly words?: readonly string[];
  readonly unit: string;
  /** A word that may follow the figure (a cover counted "down", a player "Muted"): what gives way first. */
  readonly said?: string;
  /** Whether that word follows the figure now; it does where none is said. */
  readonly saying?: boolean;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  /** Where its lit ticks start: the open end of a blind counted as it comes down; its start where none is said. */
  readonly origin?: number;
  /** Its ticks, where its stops are its own (a fan's speeds); the ruler's where none is said. */
  readonly ticks?: Ticks;
  readonly tone: Tone;
  /** No knob (the device is off, or cannot say); `wake`, a finger on it still wakes the device at that value. */
  readonly inactive?: boolean;
  readonly wake?: boolean;
  readonly disabled: boolean;
  /** A value on the scale as its figure says it: the readout's, the bubble's. */
  readonly format: (value: number) => string;
  /** A value as an end of the ruler says it ("15°", "40 %"): its fine scale's ends. */
  readonly edge: (value: number) => string;
  /** The words over the ruler on its whole scale, each at its fraction of a ruler `length` long. */
  readonly labels: (length: number) => Labels;
  /** The figure a button: one end of a range, lit while the keys step it, which a tap gives them. */
  readonly end?: { readonly on: boolean; readonly choose: () => void };
  /** The value under the finger while it drags; none once it lets go or is taken away. */
  readonly preview?: (value: number | null) => void;
  readonly change: (value: number) => void;
}

/** What an entity says of itself on the head's line. */
export interface Status {
  /** Its state first ("On", "Heating"), then what it adds ("72 %", "46 % RH"): what gives way where the line is short. */
  readonly parts: readonly string[];
  /** The line is a name (what a player plays): it may end in an ellipsis, as names do. */
  readonly name?: boolean;
}

/**
 * What the dialog keeps to itself, opened from a popup (Bubble Card's) that closes on a window's Escape and slides closed
 * from a touch on itself: Escape closes the sheet alone, and a touch that starts in the sheet is the sheet's.
 */
const keepEscape = (event: KeyboardEvent): void => {
  if (event.key === 'Escape') event.stopPropagation();
};
const keepTouch = { handleEvent: (event: Event): void => event.stopPropagation(), passive: true };

/**
 * A details sheet (1.20, #162): what a Fluvy card opens for an entity Fluvy has a sheet for, in Home Assistant's
 * dialog's place — a bottom sheet on a phone, a dialog in the middle of a wide screen. One family, each of a kind: the
 * entity's circle in its tone, its name over its area and its state, a round to Home Assistant's own details (its
 * settings, its history, what it relates to) and one to close; then the kind's one control, a dial — or, asked
 * (`show_dial: false`, #258), a ruler across the sheet, its figure beside it (`across`) — the keys and the rows under
 * it (`renderBody`); and at the foot its last 24 hours, a tap from Fluvy's History page, where they are not turned off
 * (`show_history`, #243) and the kind has a day to show. Opened from another sheet (`back`, #280), its circle is the
 * way back to that one. It is a card in all but where it stands: it reads the look, speaks the person's language,
 * shows a change at once and calls Home Assistant as a card does. Opened on the page's body, it follows Home Assistant
 * through the card that opened it and reads at that card's size (#190).
 * Escape, the scrim and Close close it, the focus going back where it came from; so does leaving the page. `_docked`
 * draws it in the flow (the playground).
 */
export abstract class DetailsSheet extends Card<DetailsConfig> {
  static override styles: CSSResultGroup = [
    ...(Card.styles as CSSResultGroup[]),
    rowEndStyles,
    chartStyles,
    sheetDialog,
    acrossStyles,
    detailsStyles,
    sheetInsets,
  ];

  static override properties = {
    ...Card.properties,
    open_: { state: true },
    leaving_: { state: true },
    wide_: { state: true },
    broken_: { state: true },
    back: { attribute: false },
  };

  declare open_: boolean;
  declare leaving_: boolean;
  /** Drawn as a wide screen's dialog. */
  declare wide_: boolean;
  /** A picture that failed to load here: the circle in its place. */
  declare broken_: string;
  /** The sheet it was opened from, where that is one (#280): its circle is the way back to it. */
  declare back: SheetBack | undefined;

  /** Widths laid out by the browser in the sheet's own classes. */
  protected readonly ruler = new TextRuler(() => this.renderRoot as ParentNode | undefined);
  private readonly day = new DayStrip(this);
  /** Each ruler's fine scale while it is up, and the value under the finger while one drags it, by the ruler's key. */
  private readonly fine = new Map<string, RulerWindowDetail>();
  private readonly held = new Map<string, number>();
  /** The screen it stands on, asked whether it is a wide one at the sheet's size. */
  private screen: MediaQueryList | undefined;
  /** The size it reads at: the one the card that opened it reads at. */
  private zoom = 1;
  private source: LiveHass | undefined;
  private openedBy: HTMLElement | undefined;
  private openedAt = 0;
  private leaveTimer = 0;
  private frame = 0;

  constructor() {
    super();
    this.open_ = false;
    this.leaving_ = false;
    this.wide_ = false;
    this.broken_ = '';
    new FontsSettled(this, () => {
      this.ruler.clear();
      this.requestUpdate();
    });
    // drawn for the design's 360 before it is laid out: drawn again for the width it was given
    new LaidWidth(
      this,
      () => this.renderRoot.querySelector('.fv-sheet'),
      () => this.room,
    );
    this.addEventListener('hass-more-info', this.onMore);
    this.addEventListener('hass-action', this.onAction);
  }

  /* ---------- what a kind says of itself ---------- */

  /** The tone the entity is drawn in while it is doing something (a lit lamp's, a heating thermostat's). */
  protected abstract tone(view: EntityView): Tone;
  /** Whether it is doing something now: its circle and its day wear its tone. */
  protected abstract active(view: EntityView): boolean;
  /** The head's line after the area: what the entity says of itself now ("On · 72 %"). */
  protected abstract status(view: EntityView): Status;
  /** The kind's one control and what stands under it. */
  protected abstract renderBody(view: EntityView, unusable: boolean): TemplateResult;
  /** What the day at the foot draws: how long the entity spent in a state, or a number it measures; none, no day. */
  protected abstract daySpec(view: EntityView): DaySpec | undefined;
  /** What the entity reads now on its day's line. */
  protected abstract dayLevel(view: EntityView): number | null;
  /** A picture in the circle's place, where a kind has one (a player's artwork); none: the circle. */
  protected picture?(view: EntityView): string;
  /** The entity's own colour, where a kind has one (a lamp's), keyed by the sheet's accent sheet: what wears its tone wears it. */
  protected accent?(view: EntityView): string | undefined;

  /**
   * The entity the sheet is about (its head's state, its area, its day): the one it was opened for; a device's sheet
   * says its device's own (#289).
   */
  protected subject(): string | undefined {
    return this.config?.entity;
  }

  /** The name the head says: the entity's; a device's sheet says its device's. */
  protected headName(view: EntityView): string {
    return this.nameFor(view, undefined);
  }

  /** The glyph in the head's circle: the entity's; a device's sheet draws its kind's. */
  protected glyph(view: EntityView): IconRef | string {
    return iconOf(view);
  }

  /** The tone its day's line is drawn in: its own; a device's, the tone of the state its day counts. */
  protected dayTone(view: EntityView): Tone {
    return this.tone(view);
  }

  /** A round of the kind's own before the head's two (an appliance's power); none for most. */
  protected ownRound(): TemplateResult | undefined {
    return undefined;
  }

  /** Keys of the kind's own before the person's buttons (a player's Browse, #299), where a kind has some. */
  protected ownButtons?(view: EntityView, unusable: boolean): SheetKey[];

  /** The name its head says now: what a sheet opened from it names as the way back (#280). */
  get heading(): string {
    return this.headName(this.entity(this.subject()));
  }

  /* ---------- the sheet's own life ---------- */

  private get docked(): boolean {
    return Boolean(this.config?._docked);
  }

  /**
   * A sheet draws no card's surface: it is see-through only where the house makes its dialogs so (#289, every sheet's
   * `sheetInsets`), and it has no border to lose.
   */
  protected override get surface(): boolean {
    return false;
  }

  override setConfig(config: DetailsConfig): void {
    super.setConfig(config);
    // docked, it is open from its first frame, as the phone's sheet or the wide screen's dialog
    if (this.docked) {
      this.open_ = true;
      this.wide_ = config._docked === 'wide';
    }
    this.mark();
  }

  /** How it stands, said on the host where its sheet's rules read it: in the flow, and as a wide screen's dialog. */
  private mark(): void {
    this.toggleAttribute('docked', this.docked);
    this.toggleAttribute('wide', this.wide_);
  }

  /**
   * Opens the sheet; `openedBy` gets the focus back, `source` has Home Assistant's `hass` while it is open, and `zoom` is
   * the size the card that opened it reads at: the sheet reads at it too, and is a wide screen's dialog only where the
   * screen holds it at that size.
   */
  open(openedBy?: HTMLElement, source?: LiveHass, zoom = 1): void {
    clearTimeout(this.leaveTimer);
    this.leaveTimer = 0;
    this.openedBy = openedBy;
    this.source = source;
    this.zoom = zoom;
    this.style.setProperty('--fv-zoom', String(zoom));
    if (this.isConnected) this.watchScreen();
    this.leaving_ = false;
    this.open_ = true;
    this.openedAt = performance.now();
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(this.follow);
  }

  /**
   * What it was opened with, for the sheet that takes its place (a lamp of its group, the way back, a card it holds
   * asking for another's details): the same card behind it, the same size.
   */
  get opener(): readonly [HTMLElement | undefined, LiveHass | undefined, number] {
    return [this.openedBy, this.source, this.zoom];
  }

  /** Leaves; safe to call at any time. */
  close(): void {
    if (!this.open_ || this.leaving_ || this.docked) return;
    this.leaving_ = true;
    this.leaveTimer = window.setTimeout(() => this.finishClose(), LEAVE_MS);
  }

  /**
   * While it is open the sheet follows Home Assistant frame by frame — through the card that opened it, which Home
   * Assistant hands every change, else the app itself: one comparison a frame, none once it has closed.
   */
  private readonly follow = (): void => {
    const hass = (this.source?.isConnected ? this.source.rawHass : undefined) ?? appHass();
    if (hass && hass !== this.rawHass) this.hass = hass;
    this.frame = requestAnimationFrame(this.follow);
  };

  /** The page under the sheet went elsewhere (a link, the browser's back): the sheet goes with it, at once. */
  private readonly leave = (): void => {
    if (!this.docked) this.finishClose();
  };

  private readonly onScreen = (): void => {
    if (!this.docked) this.wide_ = this.screen?.matches ?? false;
    this.mark();
  };

  /** Watches the screen for the sheet's size (again when it changes), and stands as the screen says now. */
  private watchScreen(): void {
    this.screen?.removeEventListener('change', this.onScreen);
    this.screen = typeof matchMedia === 'function' ? matchMedia(wideScreen(this.zoom)) : undefined;
    this.screen?.addEventListener('change', this.onScreen);
    this.onScreen();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.watchScreen();
    window.addEventListener('location-changed', this.leave);
    window.addEventListener('popstate', this.leave);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.screen?.removeEventListener('change', this.onScreen);
    window.removeEventListener('location-changed', this.leave);
    window.removeEventListener('popstate', this.leave);
    this.finishClose();
  }

  /** The end of every way out: no dialog, nothing followed, the focus back where it came from; said to whoever opened it. */
  private finishClose(): void {
    clearTimeout(this.leaveTimer);
    this.leaveTimer = 0;
    cancelAnimationFrame(this.frame);
    const wasOpen = this.open_ && !this.docked;
    const opener = this.openedBy;
    this.openedBy = undefined;
    this.source = undefined;
    if (!wasOpen) return;
    this.leaving_ = false;
    this.open_ = false;
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog?.open) dialog.close();
    if (opener?.isConnected) opener.focus();
    this.dispatchEvent(new CustomEvent('fluvy-closed'));
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.mark();
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog && !dialog.open && this.open_ && !this.leaving_) openSheet(this, dialog);
    if (changed.has('open_') && this.open_ && !this.docked)
      requestAnimationFrame(() => this.renderRoot.querySelector<HTMLElement>('.dt-close')?.focus());
  }

  private onDialogClick(event: MouseEvent): void {
    if (event.target !== event.currentTarget) return; // only the scrim closes
    if (performance.now() - this.openedAt >= GUARD_MS) this.close();
  }

  /** The sheet's content width (its 16 sides off), the design's 360 before it is laid out. */
  protected get room(): number {
    const sheet = this.renderRoot.querySelector<HTMLElement>('.fv-sheet');
    const laid = sheet?.clientWidth ?? 0;
    return laid > 0 ? laid - 32 : 360;
  }

  /** The dial's ring from the column: 96 where it has 248 and more, down to 56 — the box is twice the ring, its ticks and their 12. */
  protected get ring(): number {
    return Math.min(RING, Math.max(RING_MIN, Math.floor(this.room / 8) * 4 - 28));
  }

  /** Whether the dial is the large one: a narrow column's ring holds the small dial's figure and knob. */
  protected get large(): boolean {
    return this.ring >= RING_LARGE;
  }

  /** Whether its one control is its dial; a ruler across the sheet where it is not (`show_dial`, #258). */
  protected get dial(): boolean {
    return this.config?.show_dial !== false;
  }

  /**
   * The ruler in the dial's place (#258), the house's row across (`shared/across.ts`): the figure in a column as wide
   * as the widest it can say, the ruler beside it in the house's slider style, its words over its ends; the figure
   * over the ruler in a sheet too narrow for the two. The figure follows the finger, a state's word giving way to it;
   * while the fine scale is up the ends say the figures it reads there.
   */
  protected across(o: Across): TemplateResult {
    const key = o.key ?? '';
    const held = this.held.get(key);
    const zoomed = this.fine.get(key);
    const shown = held ?? o.value;
    const worded = held === undefined && o.text !== undefined;
    const figure = worded ? o.text : shown === null ? '—' : o.format(shown);
    const bare = worded || shown === null;
    // every figure it can say: its ends', and the words that may stand for them
    const figures: Reading[] = [
      ...[o.min, o.max].map((value) => ({ value: o.format(value), unit: o.unit })),
      ...(o.words ?? []).map((value) => ({ value })),
    ];
    const fit = acrossFit(this.ruler, this.room, o.title, figures, o.said);
    const length = fit?.length ?? this.room;
    const letGo = (): void => {
      this.held.delete(key);
      o.preview?.(null);
    };
    return acrossRow(
      fit,
      levelReadout(this.ruler, fit?.column ?? this.room, {
        label: o.title,
        glyph: o.glyph,
        value: o.end
          ? html`<button
              class="dt-end ${o.end.on ? 'is-on' : ''}"
              aria-pressed=${String(o.end.on)}
              aria-label="${o.name} · ${o.title} ${figure} ${bare ? '' : o.unit}"
              @click=${o.end.choose}
            >
              ${figure}
            </button>`
          : figure,
        unit: bare ? '' : o.unit,
        said: bare || o.saying === false ? '' : (o.said ?? ''),
        figures,
      }),
      zoomed
        ? [
            [0, o.edge(zoomed.min)],
            [1, o.edge(zoomed.max)],
          ]
        : o.labels(length),
      html`<fluvy-ruler
        .value=${o.value ?? o.min}
        .min=${o.min}
        .max=${o.max}
        .step=${o.step}
        .origin=${o.origin ?? Number.NaN}
        .minor=${o.ticks?.minor ?? 0}
        .major=${o.ticks?.major ?? 0}
        .length=${length}
        .tone=${o.tone}
        ?inactive=${o.inactive ?? false}
        ?wake=${o.wake ?? false}
        ?disabled=${o.disabled}
        .look=${sliderStyleOf(undefined)}
        ?still=${sliderStill()}
        unit=${o.unit}
        .label=${`${o.name} · ${o.title}`}
        .format=${o.format}
        @fluvy-input=${(event: CustomEvent<RulerChangeDetail>) => {
          this.held.set(key, event.detail.value);
          o.preview?.(event.detail.value);
          this.requestUpdate();
        }}
        @fluvy-change=${(event: CustomEvent<RulerChangeDetail>) => {
          letGo();
          o.change(event.detail.value);
          this.requestUpdate();
        }}
        @fluvy-cancel=${() => {
          letGo();
          this.requestUpdate();
        }}
        @fluvy-window=${(event: CustomEvent<RulerWindowDetail>) => {
          if (event.detail.fine) this.fine.set(key, event.detail);
          else this.fine.delete(key);
          this.requestUpdate();
        }}
      ></fluvy-ruler>`,
    );
  }

  /** The words under the dial's figure, where its disc holds them whole (8 on each side); none where it does not. */
  protected dialWords(words: string): string {
    const disc = Math.floor((this.ring - 10) / 4) * 8;
    return this.ruler.width('fv-dial__sub', words) <= disc - 16 ? words : '';
  }

  /**
   * What Home Assistant's root hears, the sheet standing on the page's body outside it: the card that opened the sheet,
   * else the root itself.
   */
  protected get root(): EventTarget {
    return this.source?.isConnected
      ? this.source
      : (document.querySelector('home-assistant') ?? this);
  }

  /**
   * Home Assistant's own details of the entity (its settings, its history, what it relates to), or of another the
   * sheet shows (a device's, #289): the sheet steps aside.
   */
  protected more(entity = this.config?.entity): void {
    const from = this.root;
    this.finishClose();
    if (entity) moreInfo(from, entity);
  }

  /**
   * A button's action (#299), run as a card's tap runs it, for the sheet's entity where it names none: a page to go to
   * closes the sheet first (where it asks first, as the page changes); an entity's details open its own sheet in this
   * one's place, its circle the way back, else Home Assistant's dialog as the sheet steps aside (`onMore`); what asks
   * first asks through the card that opened the sheet, the sheet staying (`onAction`).
   */
  protected runButton(action: ActionConfig): void {
    const hass = this.rawHass;
    const entity = this.config?.entity;
    if (!hass) return;
    if (action.action === 'navigate' && !confirmationOf(hass, action, entity)) this.finishClose();
    void runAction(this, hass, action, entity);
  }

  /**
   * What a button's action (#299) or a card the sheet holds (a device's, #289) asks of Home Assistant's root, which
   * does not hear the sheet on the page's body: an entity's details as the sheet steps aside, as its own round opens
   * them, and an action handed to it (a question before it runs) through the card that opened the sheet, the sheet
   * staying. Where nobody but the sheet is there to hear it (the playground), it goes on its way.
   */
  private readonly onMore = (event: Event): void => {
    if (this.root === this) return;
    event.stopPropagation();
    this.more((event as CustomEvent<{ entityId?: string }>).detail?.entityId);
  };

  private readonly onAction = (event: Event): void => {
    if (this.root === this) return;
    event.stopPropagation();
    this.root.dispatchEvent(
      new CustomEvent('hass-action', {
        detail: (event as CustomEvent).detail,
        bubbles: true,
        composed: true,
      }),
    );
  };

  /** Fluvy's History page on the entity's last day, with the way back (Home Assistant's "Show more" goes there too). */
  private history(): void {
    const entity = this.subject();
    if (!entity) return;
    const start = new Date(Date.now() - 86_400_000).toISOString();
    this.finishClose();
    navigate(
      `/history?entity_id=${encodeURIComponent(entity)}&start_date=${encodeURIComponent(start)}&back=1`,
    );
  }

  /* ---------- render ---------- */

  /**
   * The head: the entity's circle in its tone (a picture of its own in its place; the way back, in a sheet opened from
   * another), its name over its line — its area, where that says more than the name, and what it says of itself — and
   * its two rounds, a round of the kind's own before them where it has one. The line is fitted by measure: what the
   * state adds gives way first, then the area, never the state's own word. In a column that would leave the name under
   * its least beside the circle and the rounds (under itself, beside a round of the kind's own), or the state's word no
   * room, the words go under them and have the whole column.
   */
  private renderHead(view: EntityView, name: string, unusable: boolean): TemplateResult {
    const tone: Tone = unusable ? 'off' : this.active(view) ? this.tone(view) : 'neutral';
    const shown = unusable ? '' : (this.picture?.(view) ?? '');
    const picture = shown && shown !== this.broken_ ? shown : '';
    const status: Status = unusable ? { parts: [stateText(this.hass, view)] } : this.status(view);
    const measure = (text: string): number => this.ruler.width('fv-card__sub', text);
    const [state = '', ...more] = status.parts.filter(Boolean);
    const own = this.ownRound();
    const back =
      this.back ??
      (this.config?._back ? { name: this.config._back, go: () => undefined } : undefined);
    const beside = this.room - CIRCLE - ROUNDS - (own ? OWN_ROUND : 0);
    // a name keeps 96 (or itself, when shorter), itself whole beside a round of the kind's own, which would cut it
    // first; a state's word is never cut
    const title = this.ruler.width('fv-sheet__title', name);
    const nameNeeds = own ? title : Math.min(NAME_MIN, title);
    const stateNeeds = status.name ? Math.min(NAME_MIN, measure(state)) : measure(state);
    const stacked = beside < Math.max(nameNeeds, stateNeeds);
    const line = fitLine(
      [
        { text: view.areaName === name ? '' : view.areaName, optional: true },
        { text: state },
        ...more.map((text) => ({ text, optional: true })),
      ],
      stacked ? this.room : beside,
      measure,
    );
    return html`<div class="fv-sheet__head ${stacked ? 'is-stacked' : ''}">
      ${
        back
          ? round(
              'chevronLeft',
              'quiet',
              `${this.t('page.back')} · ${back.name}`,
              () => back.go(this),
              false,
              'dt-back',
            )
          : picture
            ? html`<span class="dt-pic" data-icon
                ><img
                  src=${picture}
                  alt=""
                  draggable="false"
                  @error=${() => {
                    this.broken_ = picture;
                  }}
              /></span>`
            : ico(this.glyph(view), tone)
      }
      <div class="fv-card__titles">
        <h2 class="fv-sheet__title" id="dt-title" data-name>${name}</h2>
        <p class="fv-card__sub" data-name=${status.name ? '' : nothing}>${line}</p>
      </div>
      <div class="dt-rounds">
        ${own ?? nothing}
        ${round('dots', 'quiet', this.t('sheets.more'), () => this.more(), false, 'dt-more')}
        ${round('close', 'quiet', this.t('keypad.close'), () => this.close(), false, 'dt-close')}
      </div>
    </div>`;
  }

  /**
   * The buttons under the sheet's controls (#299): the kind's own (a player's Browse), then the person's, each where its
   * action can run; the person's alive while the entity is out of reach, as the head's rounds are.
   */
  private renderButtons(view: EntityView, unusable: boolean): TemplateResult | typeof nothing {
    const entity = this.config?.entity;
    const own = sheetButtons(this.config?.buttons).filter(({ action }) =>
      actionRuns(action, entity, this.rawHass),
    );
    return buttonsRow(this.ruler, this.room, [
      ...(this.ownButtons?.(view, unusable) ?? []),
      ...own.map(({ name, icon, action }): SheetKey => ({
        glyph: icon ?? (name ? undefined : 'dots'),
        word: name,
        named: true,
        press: () => this.runButton(action),
      })),
    ]);
  }

  /** The entity's last 24 hours, where its kind has a day to show. */
  private renderDay(
    view: EntityView,
    name: string,
    unusable: boolean,
  ): TemplateResult | typeof nothing {
    const spec = this.daySpec(view);
    if (!spec) return nothing;
    return this.day.render({
      hass: this.hass,
      entityId: view.id,
      spec,
      width: this.room,
      tone: unusable ? 'neutral' : this.dayTone(view),
      accent: unusable ? undefined : this.accent?.(view),
      live: unusable ? null : this.dayLevel(view),
      ruler: this.ruler,
      name,
      open: () => this.history(),
    });
  }

  private renderSheet(): TemplateResult {
    const view = this.entity(this.subject());
    const name = this.headName(view);
    // out of reach, the sheet keeps its anatomy, its controls still and faded: its head and its day still answer
    const unusable = !isUsable(view);
    return html`<div
      class="fv-sheet dt-sheet ${this.dial ? '' : 'cv-card--across'}"
      data-card
      data-accent=${(unusable ? undefined : this.accent?.(view)) ?? nothing}
    >
      <div class="fv-sheet__grabber"><span></span></div>
      ${this.renderHead(view, name, unusable)}
      <div class="dt-body ${unusable ? 'is-unavailable' : ''}">
        ${this.renderBody(view, unusable)}
      </div>
      ${this.renderButtons(view, unusable)}
      ${this.config?.show_history === false ? nothing : this.renderDay(view, name, unusable)}
    </div>`;
  }

  protected renderCard(): TemplateResult | typeof nothing {
    if (!this.open_) return nothing;
    if (this.docked) return this.renderSheet();
    return html`<dialog
      class=${this.leaving_ ? 'is-leaving' : ''}
      aria-labelledby="dt-title"
      @cancel=${(event: Event) => {
        event.preventDefault();
        this.close();
      }}
      @close=${() => this.finishClose()}
      @click=${(event: MouseEvent) => this.onDialogClick(event)}
      @keydown=${keepEscape}
      @touchstart=${keepTouch}
    >
      ${this.renderSheet()}
    </dialog>`;
  }
}
