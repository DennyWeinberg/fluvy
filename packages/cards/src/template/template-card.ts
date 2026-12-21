import {
  isUsable,
  relativeTime,
  strings,
  type EntityView,
  type FluvyCardConfig,
  type LovelaceCardConfig,
  type RestIcon,
} from '@fluvy/core';
import { pictured } from '@fluvy/ui';
import { css, type CSSResultGroup, type PropertyValues, type TemplateResult } from 'lit';

import {
  FluvyTileCard,
  type LineFit,
  type NameLines,
  type ShowSwitch,
  type SwitchStyle,
  type TileCardConfig,
  type TileItem,
  type TileLevel,
  type TileLook,
  type TileSize,
} from '../tile/tile-card.js';
import { activeOf } from '../shared/active-word.js';
import type { CardEditor } from '../shared/base.js';
import type { Tint } from '../shared/colour.js';
import { colourOf, type WordColour } from '../shared/colour-word.js';
import type { AliasSpec, Secondary } from '../shared/config.js';
import type { OptionWord } from '../shared/form.js';
import { iconOf } from '../shared/domain.js';
import { imageEntity, imageOf } from '../shared/picture.js';
import { changedAt } from '../shared/since.js';
import { iconRefOf, isTemplate, PENDING_LINE, TemplateTexts } from '../shared/templates.js';
import { secondaryLines, templateHeight } from '../template-family.js';

const s = strings('template');

/** When the tile shows as on: as its entity is (`auto`, the default), always, never, or as a template answers. */
export type Active = 'auto' | 'always' | 'never' | (string & {});

/** A tile's size, or the compact tile in a card's look (`card`, #220). */
export type TemplateVariant = TileSize | 'card';

/** The lines its line under the name may take (#352): YAML's figure, or the editor's word for it. */
export type SecondaryLines = 1 | 2 | 3 | '1' | '2' | '3' | 'auto';

export interface TemplateCardConfig extends FluvyCardConfig {
  /**
   * The line under the name: the entity's state (the default, with one), its area, when it last changed, none (the
   * default without one), or words of your own — a template among them.
   */
  secondary?: Secondary;
  /**
   * The lines it may take (#352): one (the default), or two or three, the tile a line taller for each past the first
   * whatever it says; it wraps there, a `\n` of its words a line of its own, and the last allowed ends in an ellipsis.
   */
  secondary_lines?: SecondaryLines;
  /** Where the entity's last change is read from (#67): a timestamp sensor, or `attribute:<name>` of its own; else Home Assistant's. */
  since?: string;
  active?: Active;
  /** `always`: the card's colour shows at rest too, a wash of it and its hairline (`on`, the default: only when on). */
  tint?: Tint;
  /** Its icon's tone at rest (1.28, #321), as a tile's: `neutral`, grey; `accent`; else the house's (the accent). */
  rest_icon?: RestIcon;
  /**
   * `compact` (the default): one 76 row. `mini`: 108, its icon over its name. `large`: 168, a switch and a foot.
   * `card` (#220): the compact tile at a card's 20 and corners, 84 tall, as the other cards' heads stand.
   */
  variant?: TemplateVariant;
  /** A compact or mini tile's name in two lines where one would cut it (`2`), the tile a line taller. */
  name_lines?: NameLines;
  /** A large tile's switch (#160): hidden (`false`) or its level's figure in its place (`value`), its circle the switch. */
  show_switch?: ShowSwitch;
  /** Its switch as a wall rocker (`rocker`, #177), a compact tile's at its row's end: no ruler, no level then. */
  switch_style?: SwitchStyle;
  /** Sensors as small readouts in a large tile's foot: ids, or each with a name, a unit and decimals of its own, as a tile's. */
  readouts?: NonNullable<TileItem['readouts']>;
  /** A compact tile its own slider (1.27, Discussion #262), as a tile is: a light's brightness, a blind's position. */
  slider?: boolean;
  /**
   * A picture in its circle's place (#341, Mushroom's `picture`): an address, an entity that has one (a person's face),
   * or a template that gives either; its icon where it gives none or the picture will not load.
   */
  picture?: string;
  /** Rounds at a compact tile's end (1.27, Discussion #262), as a tile's: entities' rounds, or its entity's `controls`. */
  quick_actions?: NonNullable<TileItem['quick_actions']>;
  /** Whatever switches its entity asks first (D#342), as a tile's. */
  confirm?: boolean;
}

export const VARIANTS: readonly TemplateVariant[] = ['compact', 'mini', 'large', 'card'];
/** What `secondary` takes as a keyword; any other text is the person's own words. */
export const KEYWORDS = [
  'state',
  'area',
  'last-changed',
  'none',
] as const satisfies readonly OptionWord[];
const keyword = (text: string): boolean => (KEYWORDS as readonly string[]).includes(text);

/**
 * What a Mushroom template card says that Fluvy has no part for, let go once the editor saves: a tile fills its cell
 * already (`fill_container`) and keeps its line to one unless asked (`multiline_secondary: false`); Home Assistant
 * knows the entities a template reads (`entity_id`). Its double tap is the tile's own since 1.20 (#179).
 */
const LET_GO: readonly string[] = [
  'fill_container',
  'multiline_secondary',
  'entity_id',
  // Mushroom's later layout switch, once read (`true`, the mini tile) or saying nothing (`false`)
  'vertical',
];

/**
 * Words under the name in more lines than one (#352): a line of their own where they break (`\n`), never a blank one.
 */
const inLines = (text: string): string =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');

/** The fields a template may fill: each keeps its last answer while Home Assistant works out the next. */
type Field = 'name' | 'icon' | 'picture' | 'secondary' | 'active' | 'color';

/**
 * The template card (#59): a tile whose name, line, icon, colour and fill are Home Assistant templates — or words of
 * its own, as any tile's are — with an entity, or with none. It is the tile card's tile (compact, mini or large), and
 * only says otherwise what the tile shows (`look`, `tileLine`): its switch, ruler and flip still follow the entity,
 * its fill follows `active`. A template is rendered by Home Assistant, live (`TemplateTexts`, one subscription per
 * template); until it answers, the tile shows what its entity would (its glyph, its palette, its state) and a blank
 * line where the words will land, so nothing moves when they do; a template that fails shows nothing of itself. A
 * tile of nothing (no entity) wears the live skin, toggles nothing, and is a button only for an action that runs
 * without an entity (navigate, a URL, an action, Assist). Mushroom's template card pastes in: `primary` is the name,
 * `icon_color` the colour, `layout: vertical` (or `vertical: true`) the mini tile, its `picture` the circle's (#341),
 * `multiline_secondary: true` its whole line, blank lines included (#363); its badge is not drawn.
 */
export class FluvyTemplateCard extends FluvyTileCard {
  /**
   * The card look (`variant: card`, #220, the host marked `card-look`): the compact tile at a card's 20, its corners
   * and its height (84, 96 with its name in two lines), so it stands as the other cards' heads stand. Held by another
   * card's surface (an Expander's, a Swipe's, the sidebar's) it draws none of its own at rest and turns its 20 out as
   * a card does, its circle in the holder's column; lit, tinted or out of reach it wears the tile's skin from edge to
   * edge there, as a lit light card does, but on the side of a round the holder stands beside it
   * (`--fv-held-bleed-start`, `--fv-held-bleed-end`), where it keeps its 20. Its line under the name in two or three
   * lines (#352, the host marked `secondary-lines`): the tile as tall as its config says (`templateHeight`, written
   * on the host), a line taller for each past the first.
   */
  static override styles: CSSResultGroup = [
    ...(FluvyTileCard.styles as CSSResultGroup[]),
    css`
      :host([card-look]) .fv-tile--compact {
        height: 84px;
        padding: 20px;
        border-radius: var(--fluvy-radius-card);
      }
      :host([card-look]) .fv-tile--compact.fv-tile--lines {
        height: 96px;
      }
      :host([card-look]) .fv-tile--compact:not(.is-on, .is-tinted, .fv-tile--off) {
        background: var(--fv-held, var(--fluvy-card));
        box-shadow: var(
          --fv-held,
          var(--fv-hover-edge, inset 0 0 0 1px var(--fluvy-edge, var(--fluvy-border)))
        );
      }
      :host([card-look][borderless]) .fv-tile--compact:not(.is-on, .is-tinted, .fv-tile--off) {
        box-shadow: var(--fv-held, var(--fv-hover-edge, none));
      }
      /* held, its 20 turned out; beside a holder's round (an Expander's head) kept on the round's side, so a lit skin
         ends 12 short of the round, never under it */
      :host([card-look]) {
        margin: calc(var(--fv-held-bleed, 0) * 20px);
        margin-inline: calc(var(--fv-held-bleed-start, var(--fv-held-bleed, 0)) * 20px)
          calc(var(--fv-held-bleed-end, var(--fv-held-bleed, 0)) * 20px);
      }
      /* its line under the name in two or three lines (#352): it wraps there, a line of its own where its words break,
         and the last allowed ends in an ellipsis; the tile is at least the height its config declares, whatever the
         line says, and as tall as a Stack's row where the Stack fills it */
      :host([secondary-lines]) .fv-tile[data-card] {
        min-height: var(--fv-tile-height);
      }
      :host([secondary-lines]) .fv-tile__state {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        white-space: pre-line;
        overflow-wrap: break-word;
      }
      :host([secondary-lines='auto']) .fv-tile[data-card] {
        height: auto;
      }
      :host([secondary-lines='auto']) .fv-tile__state {
        display: block;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }
      /* An unrestricted note gets the full width under its heading. Keep any rocker or
         quick actions in the heading, and the original hit areas and reading order. */
      :host([secondary-lines='auto']) .fv-tile--compact {
        flex-wrap: wrap;
        align-content: start;
      }
      :host([secondary-lines='auto']) .fv-tile--compact .fv-tile__text {
        display: contents;
      }
      :host([secondary-lines='auto']) .fv-tile--compact .fv-tile__name {
        flex: 1 1 0;
        min-width: 0;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        white-space: normal;
        overflow-wrap: anywhere;
        text-wrap: balance;
      }
      :host([secondary-lines='auto']) .fv-tile--compact .fv-tile__state {
        order: 1;
        flex: 0 0 100%;
        min-width: 0;
        padding-top: 12px;
        box-shadow: inset 0 1px color-mix(in srgb, currentColor 20%, transparent);
        line-height: 20px;
        text-wrap: pretty;
      }
      :host([secondary-lines='auto']) .fv-tile--compact .fv-tile__state:empty {
        display: none;
      }
      :host([secondary-lines='3']) .fv-tile__state {
        -webkit-line-clamp: 3;
      }
    `,
  ];

  /** The card's height at a 360 column, for the automatic dashboard's columns. */
  static override layoutHeight(config: LovelaceCardConfig): number {
    return templateHeight(config);
  }

  static override editor(): Promise<CardEditor> {
    return import('./template-editor.js');
  }
  /**
   * Mushroom's template card, as it is pasted: its words and its colour by their names here, its layout as a variant
   * (`layout: vertical`, or its later `vertical: true`, the mini tile), its entity's picture as the circle
   * (`icon_type: entity-picture`, #341), its line as many lines as it writes (`multiline_secondary: true`) including blank lines (#363), and what Fluvy has no part for let go (`LET_GO`); its badge stays in the config, not drawn. `active: true` is always and `false` never, as YAML may say.
   */
  static override aliases: AliasSpec = {
    keys: [
      { from: 'primary', to: 'name' },
      { from: 'icon_color', to: 'color' },
      {
        from: 'layout',
        to: 'variant',
        when: (value) => value === 'vertical' || value === 'horizontal' || value === 'default',
        map: (value) => (value === 'vertical' ? 'mini' : 'compact'),
      },
      { from: 'vertical', to: 'variant', when: (value) => value === true, map: () => 'mini' },
      {
        from: 'multiline_secondary',
        to: 'secondary_lines',
        when: (value) => value === true,
        map: () => 'auto',
      },
      {
        from: 'icon_type',
        to: 'show_entity_picture',
        when: (value) => value === 'entity-picture',
        map: () => true,
      },
    ],
    upgrade: (config) => {
      let next = config;
      if (LET_GO.some((key) => key in next))
        next = Object.fromEntries(Object.entries(next).filter(([key]) => !LET_GO.includes(key)));
      if (typeof next['active'] === 'boolean')
        next = { ...next, active: next['active'] ? 'always' : 'never' };
      return next;
    },
  };

  static override getStubConfig(_hass: unknown, entities: readonly string[]): TemplateCardConfig {
    const entity = entities.find((id) => /^(light|switch)\./.test(id)) ?? entities[0];
    return entity
      ? {
          type: 'custom:fluvy-template-card',
          entity,
          name: "{{ state_attr(entity, 'friendly_name') }}",
        }
      : { type: 'custom:fluvy-template-card', name: '{{ user }}', icon: 'mdi:account' };
  }

  private readonly texts = new TemplateTexts(this);
  /** Each field's last answer, shown while the next is on its way. */
  private readonly answers = new Map<Field, string>();

  private get own(): TemplateCardConfig {
    return this.config as TemplateCardConfig;
  }

  /** What the tile watches, and the entity its picture is read from where it names one (#341). */
  protected override watched(): readonly string[] {
    const entity = imageEntity(this.own.picture);
    return entity ? [...super.watched(), entity] : super.watched();
  }

  /** A card of nothing is a card too: no entity is required. */
  protected override prepare(config: TileCardConfig): TileCardConfig {
    return config;
  }

  protected override size(): TileSize {
    const variant = this.own.variant;
    return variant && variant !== 'card' && VARIANTS.includes(variant) ? variant : 'compact';
  }

  /** Whether it is drawn in the card look (`variant: card`). */
  private get carded(): boolean {
    return this.own.variant === 'card';
  }

  /** The lines its line under the name may take (#352). */
  private get lines(): number {
    return secondaryLines(this.own);
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.toggleAttribute('card-look', this.carded);
    // its line in more lines than one: the host says how many, and the height its config declares
    if (this.lines > 1) {
      this.setAttribute(
        'secondary-lines',
        this.own.secondary_lines === 'auto' ? 'auto' : String(this.lines),
      );
      this.style.setProperty('--fv-tile-height', `${templateHeight(this.own)}px`);
    } else {
      this.removeAttribute('secondary-lines');
      this.style.removeProperty('--fv-tile-height');
    }
  }

  /**
   * The card look's sides are the compact tile's 16 and 4 more: its words, its circle and its rocker give way as a
   * compact tile 8 narrower does (what its sheet's container rules read of its content box too).
   */
  protected override tileWidth(): number {
    return this.carded ? super.tileWidth() - 8 : super.tileWidth();
  }

  /** A large tile is a line taller for each its line under the name takes past the first (#352): its fill covers it. */
  protected override largeHeight(): number {
    return templateHeight(this.own);
  }

  /**
   * Its line in more lines than one (#352) is drawn whole: it wraps, its sheet ending the last allowed in an
   * ellipsis, never a part of it left out as a line of one leaves it; each `·` kept to the part before it, so no line
   * starts with one.
   */
  protected override fitState(
    line: string,
    size: TileSize,
    view: EntityView,
    fit: LineFit = {},
  ): string {
    return this.lines > 1
      ? line.replaceAll(' · ', '\u00a0· ')
      : super.fitState(line, size, view, fit);
  }

  protected override renderCard(): TemplateResult {
    return this.renderTile(this.item(), this.size());
  }

  /**
   * A field as it stands: as written, or what its template answered — the last answer while Home Assistant has not
   * given the current one (the template edited, the card back on the page); undefined before the first.
   */
  private answer(field: Field, text: unknown): string | undefined {
    if (text === undefined || text === null) return undefined;
    if (typeof text !== 'string' || !isTemplate(text)) return String(text);
    const line = this.texts.line(text, this.own.entity);
    if (line !== PENDING_LINE) this.answers.set(field, line);
    return this.answers.get(field);
  }

  /** The card's colour: as written, or what its template answers — a tone, or a colour on the card's palette. */
  private colour(): WordColour {
    const written = this.own.color;
    const color = this.answer('color', written);
    if (!isTemplate(written ?? '')) return color ? { color } : {};
    return colourOf(color ?? '', (choice) => this.accents.pick(choice));
  }

  /**
   * The config as the tile it draws: its templates answered; a name still to come, or one its template could not give,
   * a blank line of its height, so a tile's anatomy holds (a large tile's line never climbs into the name's place). Its
   * own picture (#341) is its circle, before its entity's, its icon drawn where it will not load.
   */
  private item(): TileItem {
    const config = this.own;
    // Home Assistant's parts of a name are the tile's to read (`nameFor`); words and templates are answered here
    const name = typeof config.name === 'object' ? config.name : this.answer('name', config.name);
    const icon = this.answer('icon', config.icon);
    const glyph = icon && isTemplate(config.icon ?? '') ? iconRefOf(icon) : icon;
    const picture = imageOf(this.hass, this.answer('picture', config.picture));
    const { tone = config.tone, color } = this.colour();
    return {
      entity: config.entity ?? '',
      ...(config.name === undefined ? {} : { name: name || PENDING_LINE }),
      ...(picture
        ? {
            icon: pictured(
              picture,
              glyph || (config.entity ? iconOf(this.entity(config.entity)) : 'code'),
            ),
            show_entity_picture: false,
          }
        : glyph
          ? { icon: glyph }
          : {}),
      ...(tone ? { tone } : {}),
      ...(color ? { color } : {}),
      ...(this.size() === 'large' && config.readouts ? { readouts: config.readouts } : {}),
      // its slider is read as a group's is, the card's own; its rounds are the tile's
      ...(config.quick_actions ? { quick_actions: config.quick_actions } : {}),
      // what it answers, and its circle (#179), as written
      ...Object.fromEntries(Object.entries(config).filter(([key]) => key.endsWith('_action'))),
    };
  }

  /** Whether the tile shows as on: always, never, as its template answers, else as its entity is (`lit`). */
  private active(lit: boolean): boolean {
    const { active } = this.own;
    if (active === 'always' || active === 'never') return active === 'always';
    if (active && isTemplate(active)) {
      const answer = this.answer('active', active);
      if (answer !== undefined) return activeOf(answer);
    }
    return lit;
  }

  /** What the line under the name says: a keyword, or words of the person's own (a template's among them). */
  private secondary(): Secondary {
    // YAML may write a figure where words were meant (`secondary: 2`): they are its words
    return String(this.own.secondary ?? (this.own.entity ? 'state' : 'none'));
  }

  protected override look(item: TileItem, view: EntityView, lit: boolean): TileLook {
    const look = super.look(item, view, lit);
    const entity = Boolean(this.own.entity);
    // a tile of nothing is never out of reach: the live skin, its own icon or the template's (the code braces, never
    // the three dots a "more" round wears), its fill as it is asked
    const usable = look.usable || !entity;
    return {
      ...look,
      label: look.name.trim() || (entity ? view.name : s(this.hass, 'card')),
      glyph: entity ? look.glyph : (item.icon ?? 'code'),
      usable,
      on: usable && this.active(lit),
      // an entity out of reach says so on its line, whatever was asked: that is a state, fitted as one. An unknown one
      // is not out of reach (a button never pressed, its normal state): its line is the one asked for
      words: !keyword(this.secondary()) && (!entity || isUsable(view)),
    };
  }

  protected override tileLine(
    item: TileItem,
    view: EntityView,
    on: boolean,
    level: TileLevel | null,
    valueInHead: boolean,
    small = false,
  ): string {
    const entity = Boolean(this.own.entity);
    const secondary = this.secondary();
    if (entity && (secondary === 'state' || !isUsable(view)))
      return super.tileLine(item, view, on, level, valueInHead, small);
    if (secondary === 'state' || secondary === 'none') return '';
    const at = changedAt(this.hass, view, this.own.since);
    const changed = at ? relativeTime(this.hass, at) : '';
    if (secondary === 'area') return view.areaName || changed;
    if (secondary === 'last-changed') return changed;
    const words = isTemplate(secondary) ? this.answer('secondary', secondary) : secondary;
    // a blank line where a template's words will land; in more lines than one, a line of their own where they break
    if (words === undefined) return PENDING_LINE;
    return this.lines > 1 && this.own.secondary_lines !== 'auto' ? inLines(words) : words;
  }
}
