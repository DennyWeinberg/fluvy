import {
  formatNumber,
  isUsable,
  lightDefaults,
  PALETTE_ACCENT,
  sliderStill,
  sliderStyleOf,
  sliderWordsOf,
  stateText,
  wornFrom,
  type LightTint,
  type LovelaceGridOptions,
} from '@fluvy/core';
import { LIT_FLOOR } from '@fluvy/tokens/runtime';

import {
  head,
  label,
  rulerLabels,
  sheetStyles,
  toggle,
  type RulerChangeDetail,
  type RulerWindowDetail,
  type Tone,
} from '@fluvy/ui';

import { css, html, nothing, type CSSResultGroup, type TemplateResult } from 'lit';

import { Card, type CardEditor } from '../shared/base.js';
import { confirmControl } from '../shared/confirmation.js';
import { HeadFit, SWITCH_SLOT } from '../energy/head.js';

import { iconOf, stateWord } from '../shared/domain.js';
import {
  chipBlock,
  chipRows,
  columnOf,
  HALF_COLUMN,
  listedRows,
  rowsOf,
} from '../shared/heights.js';
import { pretty } from '../shared/mode-words.js';
import {
  deviceHeights,
  deviceParts,
  deviceSections,
  joinedRows,
  ordersParts,
  partsHeight,
  partsOf,
} from '../shared/parts.js';
import {
  COLOURED,
  dims,
  hexOf,
  litColour,
  swatchDraws,
  withMembers,
  type LightWhites,
} from '../shared/light.js';
import { Level } from '../shared/level.js';
import { levelRow } from '../shared/value-row.js';
import type { RowsCardConfig } from '../lock/rows.js';
import type { PartsConfig } from '../shared/buttons.js';
import type { HeldColour } from './colour.js';
import type { SwatchEntry } from './swatches.js';

/** How the card is drawn: the full dimmer, or the compact one (its level in the head, the ruler alone); `auto` picks by width. */
export type LightVariant = 'auto' | 'full' | 'compact';

/**
 * How much of its colour a lit card shows: a gentle wash, alone or as strong as the lamp is bright, or a lit tile's
 * whole fill, alone or as much of it as the lamp is bright (#131).
 */
export type TintStrength = 'soft' | 'brightness' | 'full' | 'full_brightness';

/** When the card shows its light's brightness: always (`true`), never (`false`), or while the light is on (#124). */
export type ShowBrightness = boolean | 'when_on';

/** An effect the card offers (D#312): the light's own name for it, alone or with a name of the person's own. */
export type EffectEntry = string | { readonly effect: string; readonly name?: string };

/**
 * How the effects are drawn: by their list's length (`auto`), chips that fill their row, content-sized chips, or the
 * one running opening the list.
 */
export type EffectsStyle = 'auto' | 'full' | 'chips' | 'dropdown';

export interface LightCardConfig extends RowsCardConfig, PartsConfig {
  variant?: LightVariant;
  /**
   * The card's parts in an order of its own (#284): its head, its brightness, its colour, its quick colours, the
   * person's own keys, its rows and the quick actions; those named are drawn, in that order, the rest are not.
   */
  sections?: readonly LightSection[];
  /**
   * The brightness and, with it, the stepper and the temperature and colour rows (#124): always (`true`, the default);
   * never (`false`: the card is its head alone, as a bulb that only switches); or while the light is on (`when_on`:
   * its head alone while it is off or cannot be read, the card easing open to the rest as it turns on).
   */
  show_brightness?: ShowBrightness;
  /** The − and + beside the full card's level (default). Off: the level is set on its ruler, and the readout is the card's tap. */
  show_stepper?: boolean;
  /** Send brightness while dragging (throttled) instead of only on release. */
  live_update?: boolean;
  show_temperature?: boolean;
  /** The colour-temperature ruler's ticks take a faint warm → cool tint (default). Off = neutral ticks like the brightness ruler. */
  temperature_tint?: boolean;
  /** A colour bulb's hue ruler and quick colours (default). Off: the card of a white bulb. */
  show_color?: boolean;
  /**
   * The quick colours, in order, any number: `warm`, `cool`, a Home Assistant colour name, `#rrggbb`, `[r, g, b]`,
   * `picker`, or any of those with a name (`{ color, name }`).
   */
  colors?: readonly SwatchEntry[];
  /**
   * The card shows its light's colour on its surface (1.9): never (`off`), while the light is on (`on`), or at rest
   * too (`always`: a quiet wash) — the house's choice (fluvy's settings) where the card says none.
   */
  tint?: LightTint;
  /**
   * How much: a lit tile's whole fill (`full`, the default), a gentle wash (`soft`), the wash as strong as the lamp is
   * bright (`brightness`), or the fill as much as the lamp is bright (`full_brightness`, #131: from the soft wash to the
   * whole fill at 100 %, in the fill's words where they read and the card's where they do not).
   */
  tint_strength?: TintStrength;
  /** A lit white: by its temperature (`temperature`, the default since 1.10), or as the palette's lit light (`palette`). */
  light_whites?: LightWhites;
  /**
   * Whether the details sheet the card opens for its light keeps its dial (#258): off, the brightness is a ruler
   * across the sheet; unset, as the house's sheets are.
   */
  sheet_dial?: boolean;
  /**
   * Whether its switch asks first (#384, a tile's `confirm`): Home Assistant's own dialog before the light turns on or
   * off, nothing moving before the answer; rulers ask once on release and suppress live sends.
   */
  confirm?: boolean;
  /** The light's effects under its colours (D#312), the one running marked: off unless asked for. */
  show_effects?: boolean;
  /** The effects offered, in this order, each with a name of the person's own where given; none: every one the light lists. */
  effects?: readonly EffectEntry[];
  /**
   * How they are drawn: chips that fill their row (`full`), content-sized chips (`chips`), or the one running, which
   * opens the list (`dropdown`); by the list's length (`auto`, the default): chips for a list of six or fewer the config
   * names, the dropdown for the rest and in half a section.
   */
  effects_style?: EffectsStyle;
}

/** The effects (`effects.ts`, a chunk of its own, D#312), once the first card that shows them has fetched it. */
let effects: typeof import('./effects.js') | undefined;
const effectsChunk = wornFrom(
  () => import('./effects.js'),
  (module) => {
    effects = module;
  },
);

/** The colour controls' module: fetched the first time a colour bulb is drawn, once for every light card. */
type ColourModule = typeof import('./colour.js');
let colourModule: Promise<ColourModule> | undefined;

/**
 * What a bulb does: a colour bulb draws its hue ruler and quick colours, a white one its temperature ruler, a dimmer
 * neither; one that only switches draws its head alone (#65).
 */
export interface BulbDoes {
  readonly colour: boolean;
  readonly temperature: boolean;
  readonly dimmable: boolean;
  /** The effects it lists, as the house describes it; none known where it is not there to say. */
  readonly effects?: readonly string[];
}
/** Where the house is not there to say: a colour bulb. */
const COLOUR_BULB: BulbDoes = { colour: true, temperature: true, dimmable: true };

/**
 * The Light card's parts (#284), as `sections` names them, in the order it draws them where a config names none: its
 * head, its brightness (the level and its stepper over the ruler), its colour (the temperature's ruler or the hue's),
 * its quick colours, the person's own keys, its extra rows, the quick actions.
 */
export const LIGHT_SECTIONS = deviceSections('brightness', 'color', 'colors', 'effects');
export type LightSection = (typeof LIGHT_SECTIONS)[number];

/** The parts the card's brightness is drawn in, which fold under its head while the light is off (`when_on`, #124). */
export const LIGHT_BODY: readonly LightSection[] = ['brightness', 'color', 'colors'];

/**
 * The parts a light's config draws, in its order (#284): the ones `sections` names, each once, else its head, its
 * brightness, its colour and its quick colours, the keys under them, its rows and the quick actions; each where the
 * config shows it — the compact card has no colour, no quick colours and no rows, and a card that never shows its
 * brightness is its head.
 */
export function lightSections(config: LightCardConfig): LightSection[] {
  const full = config.variant !== 'compact';
  const shown = config.show_brightness !== false;
  return partsOf(config, LIGHT_SECTIONS, {
    ...deviceParts(config, full),
    brightness: shown,
    color: full && shown && (config.show_temperature !== false || config.show_color !== false),
    colors: full && shown && config.show_color !== false,
    // the effects where asked for (D#312), or named among parts of the person's own order
    effects:
      full && (ordersParts(config) ? config.show_effects !== false : config.show_effects === true),
  });
}

/** An effect a config names, with its name of the person's own where it gives one. */
export type EffectNamed = Exclude<EffectEntry, string>;

/** The effects a config names (D#312), each `{ effect, name }`: an entry without an effect's name is none. */
export const effectsListed = (config: LightCardConfig): EffectNamed[] =>
  (Array.isArray(config.effects) ? config.effects : []).flatMap((entry: EffectEntry) => {
    const own = typeof entry === 'string' ? { effect: entry } : entry;
    return typeof own?.effect === 'string' && own.effect ? [own] : [];
  });

/**
 * How a config draws its effects: as it says, else chips for a list of six or fewer it names on a card wider than half
 * a section, else the dropdown (a card compact by its width keeps them to one row, as its quick colours).
 */
export function effectsStyle(config: LightCardConfig): Exclude<EffectsStyle, 'auto'> {
  const own = config.effects_style;
  if (own === 'full' || own === 'chips' || own === 'dropdown') return own;
  const count = effectsListed(config).length;
  return count && count <= 6 && columnOf(config) >= HALF_COLUMN ? 'full' : 'dropdown';
}

/**
 * The effects' part (D#312): their label (20) and, 8 under it, their rows of chips (44 each, content-sized ones 8
 * apart) at the card's column, laid out from the names the config gives them (else their own, tidied) or those the
 * house describes, one row where neither says; the dropdown is one such row. None for a light the house describes
 * without effects.
 */
function effectsHeight(config: LightCardConfig, house?: readonly string[]): number | null {
  if (house && !house.length) return null;
  const style = effectsStyle(config);
  const listed = effectsListed(config);
  const names = listed.length
    ? listed.map((entry) => entry.name || pretty(entry.effect))
    : (house ?? []).map(pretty);
  const rows = style === 'dropdown' ? 1 : chipRows(names, style, columnOf(config)) || 1;
  return chipBlock(rows, style) - 16;
}

/**
 * The card's height at a 360 column, or the part of one `grid_options.columns` asks, for the automatic dashboard's
 * columns: its parts (`lightSections`) in their order (#284) — the head; the brightness (the level, the 40 its bubble
 * rises into, the ruler and its labels: 168, the compact card's 80 with its bubble's 16 in place of the 16 over it,
 * #295); the colour's slot (a label, the ruler and its labels: 84) when a temperature or a hue ruler may show, and the
 * quick colours (44 rounds, six a row, 8 between, as many rows as the count takes; a named entry counts one, one that
 * draws no round none: `swatchDraws`) when they may. A card compact by its width (`auto` in a column under
 * `HALF_COLUMN`: half a section) draws the compact brightness, no slot, and its quick colours in one row of as many as
 * the column holds — for what the bulb does, as the house
 * describes it (`house-heights.ts`), a colour bulb's where it is not there to say; a list of none draws no row; the
 * keys, the rows (#262) and the quick actions. A bulb that only switches is its head, 84, whatever the config asks, as
 * a card that never shows the brightness is; one that shows it while the light is on declares its head, which it is
 * while off, and grows from it as the light turns on, its grid row following (`getGridOptions`).
 */
export function lightHeight(config: LightCardConfig, bulb: BulbDoes = COLOUR_BULB): number {
  const compact =
    config.variant === 'compact' ||
    ((config.variant ?? 'auto') === 'auto' && columnOf(config) < HALF_COLUMN);
  const body = bulb.dimmable && config.show_brightness !== 'when_on';
  const rows = rowsOf(
    Array.isArray(config.colors) ? config.colors.filter(swatchDraws).length : 6,
    6,
  );
  return partsHeight(
    lightSections(config),
    {
      ...deviceHeights(config, false),
      brightness: body ? (compact ? 80 : 168) : null,
      color:
        body &&
        !compact &&
        ((config.show_temperature !== false && bulb.temperature) ||
          (config.show_color !== false && bulb.colour))
          ? 84
          : null,
      colors: body && bulb.colour && rows ? (compact ? 44 : 52 * rows - 8) : null,
      effects: effectsHeight(config, bulb.effects),
    },
    { brightness: compact ? 0 : 16 },
  );
}

/**
 * The precision dimmer: a big tabular value with its stepper, the ruler underneath (relative drag,
 * slide away to slow down, hold for the 1 % scale), and a second ruler for colour temperature. A colour bulb gets a
 * row of quick colours under that ruler's slot, and the slot holds a hue ruler while the bulb is in a colour; the
 * card wears the bulb's colour as its accent. Half a section wide (or `variant: compact`) it keeps the head, with
 * the level in its state line, and the brightness ruler alone: two lamps share a line. A bulb that only switches
 * (#65) draws its head alone — the circle, the name, the state line, the switch — in every style, 84 tall. The
 * switch is never what a narrow column costs: the head is fitted round it (the sub steps aside, then the icon
 * circle), as the fan's is.
 */
export class FluvyLightCard extends Card<LightCardConfig> {
  /** The head, measured: what gives way in a narrow column is the sub, then the icon — never the switch. */
  private readonly head = new HeadFit(this);

  /** The card's height at a 360 column from its config alone: a colour bulb's (`lightHeight`). */
  static override layoutHeight(config: LightCardConfig): number {
    return lightHeight(config);
  }
  static override takesRows = true;

  static override styles: CSSResultGroup = [
    ...(Card.styles as CSSResultGroup[]),
    sheetStyles.slider,
    css`
      .sl-card {
        height: auto;
        min-height: 256px;
      } /* the sheet fixes 256 so its five states line up; a colour-temperature ruler makes the card taller */
      /* the compact card, the head alone of a bulb that only switches (#65) and a card that folds its brightness
         away (#124) are as tall as they draw */
      .sl-card--compact,
      .sl-card--switch,
      .sl-card--fold {
        min-height: 0;
      }
      /* the brightness shown while the light is on (#124): folded under the head while it is off. Turned on, the card
         eases to its size and what it holds fades in once it has the room; turned off, it fades out, then the card
         eases back. What it holds is laid out at its own size throughout, so nothing in it moves. */
      .sl-fold {
        display: grid;
        grid-template-rows: 0fr;
        transition: grid-template-rows var(--fv-slow) var(--fv-ease) var(--fv-fast);
      }
      .sl-fold.is-open {
        grid-template-rows: 1fr;
        transition-delay: 0s;
      }
      /* out to the card's edges and 20 over what stands above it (its padding given back inside), so what reaches past
         the column is never cut: the ruler's knob at its ends, a focus ring, a compact card's bubble rising over the
         head's foot (#295); that reach takes no pointer, what it holds does. Folded, it is not there at all once it
         has faded */
      .sl-fold__body {
        min-height: 0;
        margin: -20px;
        padding: 20px;
        overflow: clip;
        pointer-events: none;
        opacity: 0;
        visibility: hidden;
        transition:
          opacity var(--fv-fast) var(--fv-ease),
          visibility 0s linear var(--fv-fast);
      }
      .sl-fold__body > :not(.sl-bubble-row) {
        pointer-events: auto;
      }
      .sl-fold.is-open > .sl-fold__body {
        opacity: 1;
        visibility: visible;
        transition:
          opacity var(--fv-base) var(--fv-ease) var(--fv-slow),
          visibility 0s;
      }
      /* reduced motion (the system's, or the person's in Fluvy's settings): the new size at once, waiting for nothing */
      @media (prefers-reduced-motion: reduce) {
        .sl-fold,
        .sl-fold__body {
          transition: none !important;
        }
      }
      :host([reduced-motion]) :is(.sl-fold, .sl-fold__body) {
        transition: none !important;
      }
    `,
  ];

  /** The brightness the finger sets: held until the lamp reports it, a stepper's taps sent as one call. */
  private readonly level = new Level(this, (value) => this.send(value));
  /** The colour the finger chose, shown (the check, the ruler, the accent) until the bulb reports it or 5 s pass. */
  private heldColour: { choice: HeldColour; expires: number } | null = null;
  private colourTimer = 0;
  /** The colour controls, once their module has landed; asked for on the first render of a colour bulb. */
  private colour: ColourModule | undefined;
  private colourAsked = false;

  static override editor(): Promise<CardEditor> {
    return import('./light-editor.js');
  }

  /** A card that shows its light's effects (D#312) draws its first frame once what draws them is here. */
  protected override wearing(): Promise<void> | undefined {
    return (
      super.wearing() ??
      (this.config && lightSections(this.config).includes('effects') && !effectsChunk.settled
        ? effectsChunk.fetch()
        : undefined)
    );
  }

  static getStubConfig(_hass: unknown, entities: readonly string[]): LightCardConfig {
    return {
      type: 'custom:fluvy-light-card',
      entity: entities.find((id) => id.startsWith('light.')) ?? '',
    };
  }

  protected override prepare(config: LightCardConfig): LightCardConfig {
    if (!config.entity) throw new Error('fluvy-light-card: "entity" is required');
    return {
      ...config,
      variant: config.variant ?? 'auto',
      show_temperature: config.show_temperature ?? true,
      show_color: config.show_color ?? true,
      temperature_tint: config.temperature_tint ?? true,
      live_update: config.live_update ?? false,
    };
  }

  /** A light group's members are watched too: its colour is theirs. */
  protected override watched(): readonly string[] {
    return withMembers(super.watched(), this.hass);
  }

  override getCardSize(): number {
    // a bulb that only switches is its head alone, once the house has said so; so is a card that never shows the
    // brightness, and one that shows it while the light is on while it is off (Home Assistant's masonry places a card
    // once, by this: its column then grows and shrinks with it)
    const view = this.entity();
    const shows = this.config?.show_brightness;
    const rows = this.config?.variant === 'compact' ? 0 : listedRows(this.config);
    if (
      !dims(view.attr<string[]>('supported_color_modes') ?? []) ||
      shows === false ||
      (shows === 'when_on' && view.state !== 'on')
    )
      return 2 + rows;
    return (this.config?.variant === 'compact' ? 2 : 4) + rows;
  }
  /**
   * Half a section is enough (two lamps on a line); a card asked to be compact starts there, and never goes under it:
   * in a third, the switch left its name no room. Its rows are `auto`: Home Assistant's sections size the row to the
   * card, so one that shows its brightness while on grows and shrinks in it, the cards under it moving with it (a
   * number of rows would cut it or leave a hole under it).
   */
  override getGridOptions(): LovelaceGridOptions {
    return this.config?.variant === 'compact'
      ? { columns: 6, rows: 'auto', min_columns: 6 }
      : { columns: 12, rows: 'auto', min_columns: 6 };
  }

  private asking(what: string, go: () => void): void {
    if (this.config?.confirm !== true) return go();
    const view = this.entity();
    confirmControl(
      this.hass,
      this.nameFor(view, this.config.name),
      what,
      (asked) => this.tap(view.id, asked),
      () => {
        if (this.isConnected && this.entity().id === view.id && isUsable(this.entity())) go();
      },
    );
  }

  private brightness(value: number, step = false): void {
    if (this.config?.confirm === true) this.level.cancel();
    this.asking(`${this.t('light.brightness')} ${value}%`, () => {
      if (step && this.config?.confirm !== true) this.level.step(value);
      else this.level.set(value);
    });
  }

  private send(value: number): void {
    if (value <= 0) this.call('light', 'turn_off');
    else this.call('light', 'turn_on', { brightness_pct: value });
  }

  /** A swatch or the hue ruler: the colour is held for five seconds, as a level is, and the bulb wakes to it. */
  private pickColour(choice: HeldColour, data: Record<string, unknown>): void {
    this.heldColour = { choice, expires: Date.now() + 5000 };
    clearTimeout(this.colourTimer);
    this.colourTimer = window.setTimeout(() => {
      this.heldColour = null;
      this.requestUpdate();
    }, 5000);
    this.expect(this.config?.entity ?? '', 'on');
    this.call('light', 'turn_on', data);
  }

  /** The colour controls' module, fetched once; its sheet adopted as it lands, and the card drawn again. */
  private loadColour(): void {
    if (this.colourAsked) return;
    this.colourAsked = true;
    void (colourModule ??= import('./colour.js')).then((module) => {
      if (this.renderRoot instanceof ShadowRoot) module.adopt(this.renderRoot);
      this.colour = module;
      this.requestUpdate();
    });
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.colourTimer);
  }

  /** The colour-temperature ruler under its label, warm to cool, inactive while the lamp is off. */
  private temperatureRuler(
    name: string,
    width: number,
    on: boolean,
    kelvin: number,
    minK: number,
    maxK: number,
    unusable: boolean,
    onFill: boolean,
  ): TemplateResult {
    // its label on one line: the short form where the column does not hold "Température de couleur" (half a section)
    const words = this.t('light.temperature');
    const look = sliderStyleOf(this.config);
    return html`${label(this.head.ruler.width('fv-label', words) <= width ? words : this.t('light.temperature_short'))}
      <fluvy-ruler
        .value=${kelvin}
        .min=${minK}
        .max=${maxK}
        .step=${50}
        .length=${width}
        tone="accent"
        .minor=${0.1}
        .major=${0.5}
        ?inactive=${!on}
        ?disabled=${unusable}
        ?on-fill=${onFill}
        .look=${look}
        ?still=${sliderStill()}
        .tint=${this.config?.temperature_tint === false ? '' : 'warm-cool'}
        unit="K"
        .label=${`${name} · ${this.t('light.temperature')}`}
        .format=${(v: number) => formatNumber(this.hass, v, { digits: 0 })}
        @fluvy-change=${(e: CustomEvent<RulerChangeDetail>) => this.asking(`${words} ${e.detail.value} K`, () => this.call('light', 'turn_on', { color_temp_kelvin: e.detail.value }))}
      ></fluvy-ruler>
      ${rulerLabels(
        sliderWordsOf(
          this.config,
          [
            [0, this.t('light.warm')],
            [1, this.t('light.cool')],
          ],
          look,
        ),
      )}`;
  }

  /**
   * The full card's level and its stepper (`levelRow`), laid out from every figure it can show (100 %, the word for
   * off); the stepper stays, still, while the lamp cannot be reached.
   */
  private renderLevel(
    entityId: string,
    name: string,
    on: boolean,
    unusable: boolean,
    level: number,
  ): TemplateResult {
    const label = this.t('light.brightness');
    const off = this.t('common.off');
    const lit = on || this.level.preview !== null;
    const value = unusable ? '—' : lit ? formatNumber(this.hass, level, { digits: 0 }) : off;
    const unit = unusable || !lit ? '' : '%';
    return levelRow(this.head.ruler, {
      width: this.contentWidth,
      label,
      figures: [{ value: formatNumber(this.hass, 100, { digits: 0 }), unit: '%' }, { value: off }],
      value,
      unit,
      stepper: this.config?.show_stepper !== false,
      disabled: unusable,
      decrease: this.t('common.decrease'),
      increase: this.t('common.increase'),
      onStep: (d) => this.brightness(Math.min(100, Math.max(0, this.level.current + d)), true),
      tap: () => this.readoutTap(entityId, `${name} · ${label} ${value} ${unit}`),
    });
  }

  protected renderCard(): TemplateResult {
    const view = this.entity();
    const name = this.nameFor(view, this.config?.name);
    // a light that cannot be read keeps the card's whole anatomy, still: its switch, its level ("—"), its rulers
    const unusable = !isUsable(view);
    const on = !unusable && (this.stateOf(view) === 'on' || (this.level.chosen ?? 0) > 0);
    const modes = view.attr<string[]>('supported_color_modes') ?? [];
    const shows = this.config?.show_brightness;
    // a light Home Assistant has not described (gone, or unavailable since it started) draws as a dimmer; one that
    // only switches, described as such (its attributes kept while it cannot be read), is its head alone (#65), as a card
    // that never shows the brightness is (#124)
    const dimmable = dims(modes) && shows !== false;
    // one that shows it while the light is on folds it under its head while it is off or cannot be read (#124)
    const folds = dimmable && shows === 'when_on';
    const raw = view.attr<number | null>('brightness');
    const reported = on && typeof raw === 'number' ? Math.max(1, Math.round((raw / 255) * 100)) : 0;
    const level = this.level.read(reported);
    const shownLevel = this.level.preview ?? level;
    const w = this.contentWidth;
    const look = sliderStyleOf(this.config);
    const variant = this.config?.variant ?? 'auto';
    // the compact layout is the dimmer's: a bulb that only switches has one anatomy, its head
    const compact = dimmable && (variant === 'compact' || (variant === 'auto' && w < HALF_COLUMN));
    // on the fine scale the labels are the major ticks themselves (whole values); the ones too close to an end are left out
    const ticks =
      this.level.fineLabels((v) => formatNumber(this.hass, v, { digits: 0 })) ??
      (compact || w < HALF_COLUMN
        ? [
            [0, '0'],
            [0.5, '50'],
            [1, '100'],
          ]
        : [
            [0, '0'],
            [0.25, '25'],
            [0.5, '50'],
            [0.75, '75'],
            [1, '100'],
          ]);
    // the compact head says the level where the full card has its big value ("On · 70 %")
    const state = stateText(this.hass, view);
    const figure = `${formatNumber(this.hass, shownLevel, { digits: 0 })} %`;
    const sub = compact
      ? on && dimmable
        ? `${state} · ${figure}`
        : state
      : (!unusable && view.areaName) || state;
    // where the state's words would not hold beside the switch (es "Encendida" in half a section), the line says the
    // level, or the state's one word ("Not found"), else keeps its place, empty (the switch says on or off) — never a
    // word cut; an area's name ends in its ellipsis, as names do
    const short =
      compact || sub === state
        ? [
            ...(compact && on && dimmable
              ? [figure]
              : unusable
                ? [stateWord(this.hass, view)]
                : []),
            '\u00a0',
          ]
        : [];

    // a colour bulb: its controls come with their module (the first colour bulb fetches it); until then, the white bulb's card
    const coloured =
      dimmable && modes.some((m) => COLOURED.has(m)) && this.config?.show_color !== false;
    if (coloured && !this.colour) this.loadColour();
    const colour = coloured ? this.colour : undefined;
    const kelvin = view.attr<number | null>('color_temp_kelvin');
    const minK = view.attr<number>('min_color_temp_kelvin') ?? 2000;
    const maxK = view.attr<number>('max_color_temp_kelvin') ?? 6500;
    // the held colour lets go when the bulb reports it, or when its time is up
    if (
      this.heldColour &&
      (Date.now() > this.heldColour.expires ||
        this.colour?.reported(view, this.heldColour.choice, maxK - minK))
    )
      this.heldColour = null;
    const choice = this.heldColour?.choice ?? null;

    // its colour: the one it is given (a name, a hex; Primary: the palette's accent), else a tone it is given, else
    // the light's own — the finger's choice while held, what it glows (a group: its lit members', by brightness), the
    // colour it last glowed while a flip waits for Home Assistant — and, glowing none, the palette's lit light
    const own = this.accents.pick(this.config?.color);
    const tone: Tone = own ? 'accent' : (this.config?.tone ?? 'light');
    const live =
      own || this.config?.tone
        ? undefined
        : choice
          ? 'rgb' in choice
            ? hexOf(choice.rgb)
            : undefined
          : litColour(view, on, this.config?.light_whites, this.hass);
    // the icon, the switch and the rulers take it through the light-active family `data-accent` remaps
    const accent = live ? this.accents.item(live) : undefined;

    // its surface (`tint`): lit, a lit tile's whole fill or a wash as strong as asked, or as much of the fill as the
    // lamp is bright; at rest (`always`) a quiet wash where no `card_color` is; a light that cannot be read keeps the
    // unavailable skin
    const tint = this.config?.tint ?? lightDefaults().tint;
    const strength = this.config?.tint_strength ?? 'full';
    // a word the card does not know is never lit
    const lit = on && (tint === 'on' || tint === 'always');
    const source = live ?? (own && own !== PALETTE_ACCENT ? own : tone);
    // as bright as the lamp is, where the strength follows it (the finger's level while it drags); a bulb that does not
    // dim, at its brightest
    const bright = dims(modes) ? shownLevel / 100 : 1;
    // the fill as much as the lamp is bright: a step of it, in the fill's inks (a lit tile's skin) or the card's
    const step =
      lit && strength === 'full_brightness' ? this.accents.litFull(source, bright) : undefined;
    const full = lit && (step ? step.onFill : strength === 'full');
    const surface = lit
      ? step
        ? step.surface
        : full
          ? undefined
          : this.accents.lit(source, strength === 'soft' ? LIT_FLOOR : Math.max(LIT_FLOOR, bright))
      : tint === 'always' && !unusable && !this.config?.card_color
        ? this.accents.lit(source, 0)
        : undefined;

    // the head fitted to its column round its switch: the sub steps aside, then the icon — never the switch (half
    // a phone's section leaves 136: the name and the switch, and the ruler under them)
    const fitted = this.head.fit({
      width: w,
      title: name,
      sub,
      shorter: short,
      trailing: SWITCH_SLOT,
    });
    const temperature =
      modes.includes('color_temp') && this.config?.show_temperature !== false
        ? () => this.temperatureRuler(name, w, on, kelvin ?? minK, minK, maxK, unusable, full)
        : undefined;

    // the colour bulb's controls (`colour.ts`): its slot alone, or its quick colours alone — one row of as many as the
    // column holds where the card is compact by its width (a zoomed phone)
    const colourControls = (only: 'slot' | 'swatches'): TemplateResult | typeof nothing =>
      colour
        ? colour.colourControls({
            bulb: colour.bulbOf(view, on, choice),
            t: (key) => this.t(key),
            name,
            width: w,
            on,
            colors: this.config?.colors,
            minK,
            maxK,
            format: (v) => formatNumber(this.hass, v, { digits: 0 }),
            temperature,
            disabled: unusable,
            onFill: full,
            look,
            still: sliderStill(),
            words: (items) => sliderWordsOf(this.config, items, look),
            row: compact,
            only,
            host: this,
            pick: (picked, data) =>
              this.asking(this.t('light.color'), () => this.pickColour(picked, data)),
          })
        : nothing;
    // what each part draws (#284); the compact layout asked for keeps the head and the ruler, one of a colour bulb by
    // its width a row of its quick colours too
    const colours = variant !== 'compact' && dimmable;
    const parts: Readonly<Record<LightSection, () => TemplateResult | typeof nothing>> = {
      head: () =>
        head({
          icon: fitted.icon ? iconOf(view, this.config?.icon) : null,
          small: fitted.small,
          tone: unusable ? 'off' : on ? tone : 'neutral',
          title: name,
          name: true,
          sub: fitted.sub,
          trailing: toggle(
            on,
            tone,
            (next) => {
              // asked first (`confirm`, #384), the switch runs as a tile's that asks: Home Assistant's dialog, then
              // its toggle, nothing held before the answer
              if (this.config?.confirm === true)
                return this.tap(view.id, { action: 'toggle', confirmation: true });
              this.expect(view.id, next ? 'on' : 'off');
              this.call('light', next ? 'turn_on' : 'turn_off');
            },
            name,
            unusable,
          ),
          cut: fitted.cut,
          ...this.headActions(view.id),
        }),
      // the level, its ruler
      brightness: () =>
        dimmable
          ? html` ${compact ? nothing : this.renderLevel(view.id, name, on, unusable, shownLevel)}
              <div class="sl-bubble-row"></div>
              <fluvy-ruler
                .value=${level}
                .min=${0}
                .max=${100}
                .step=${1}
                .length=${w}
                .tone=${on ? tone : 'neutral'}
                ?disabled=${unusable}
                ?inactive=${!on}
                ?wake=${!unusable}
                ?on-fill=${full}
                .look=${look}
                ?still=${sliderStill()}
                unit="%"
                .label=${`${name} · ${this.t('light.brightness')}`}
                .format=${(v: number) => formatNumber(this.hass, v, { digits: 0 })}
                @fluvy-input=${(e: CustomEvent<RulerChangeDetail>) =>
                  this.level.input(
                    e.detail.value,
                    this.config?.live_update === true && this.config.confirm !== true,
                  )}
                @fluvy-change=${(e: CustomEvent<RulerChangeDetail>) => this.brightness(e.detail.value)}
                @fluvy-cancel=${() => this.level.cancel()}
                @fluvy-window=${(e: CustomEvent<RulerWindowDetail>) => this.level.zoom(e.detail)}
              ></fluvy-ruler>
              ${rulerLabels(sliderWordsOf(this.config, ticks, look))}`
          : nothing,
      color: () =>
        !colours || compact
          ? nothing
          : colour
            ? colourControls('slot')
            : (temperature?.() ?? nothing),
      colors: () => (colours ? colourControls('swatches') : nothing),
      // its effects (D#312), a choice waking the lamp in it
      effects: () =>
        effects?.effectsPart(this, view, w, this.head.ruler, (effect) =>
          this.asking(`${this.t('light.effect')} ${effect}`, () => {
            this.expect(view.id, 'on');
            this.call('light', 'turn_on', { effect });
          }),
        ) ?? nothing,
      ...this.sharedParts(this.head, variant !== 'compact'),
    };
    const order = this.config ? lightSections(this.config) : [];
    // what the head is over (the level, its ruler, the colours) folded under it while the light is off, where the card
    // shows them while it is on: those that follow one another in one fold, where the first of them stands
    const fold = (key: LightSection): TemplateResult | typeof nothing => {
      const run = joinedRows(order, key, LIGHT_BODY, (part) => parts[part]());
      return run.length
        ? html`<div class="sl-fold ${on ? 'is-open' : ''}" ?inert=${!on}>
            <div class="sl-fold__body">${run}</div>
          </div>`
        : nothing;
    };

    return html`<article
      class="fv-card sl-card ${unusable ? 'is-unavailable is-off' : ''} ${compact ? 'sl-card--compact' : dimmable ? '' : 'sl-card--switch'} ${folds ? 'sl-card--fold' : ''} ${full ? `is-lit fv-tone--${tone}` : lit && surface ? 'is-glow' : ''} ${this.orderedClass()}"
      data-card
      data-accent=${accent ?? nothing}
      data-surface=${surface ?? nothing}
    >
      ${order.map((key) => (folds && LIGHT_BODY.includes(key) ? fold(key) : parts[key]()))}
    </article>`;
  }
}
