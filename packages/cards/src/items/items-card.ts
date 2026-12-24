import {
  localize,
  plural,
  stateText,
  strings,
  type EntityView,
  type FluvyCardConfig,
} from '@fluvy/core';
import {
  activateKey,
  clickPress,
  head,
  ico,
  icon,
  listRow,
  startPress,
  type IconRef,
  type Tone,
} from '@fluvy/ui';
import {
  css,
  html,
  nothing,
  type CSSResultGroup,
  type PropertyValues,
  type TemplateResult,
} from 'lit';
import { HeadFit, ROW_NAME_MIN, type FittedHead } from '../energy/head.js';
import { headed, itemsHeight, itemsList, itemsQuiet, maxRows, TILE_GAP } from '../items-family.js';
import { Card, type HeadConfig, type CardEditor } from '../shared/base.js';
import { toneOf } from '../shared/colour.js';
import { inkOf } from '../shared/colour-word.js';
import { lineCount } from '../shared/fit.js';
import { EMPTY } from '../shared/heights.js';
import { emptyPanel, type EmptyList } from '../shared/lists.js';
import { isTemplate, PENDING_LINE, TemplateTexts } from '../shared/templates.js';
import {
  asItems,
  fitSegments,
  listAttribute,
  present,
  sortItems,
  valueAt,
  type Item,
  type SortOrder,
} from './fields.js';
import {
  listedValues,
  mappingOf,
  presetOf,
  rowOf,
  sheetOf,
  type ItemValue,
  type Mapping,
  type Preset,
  type PresetName,
  type SheetRow,
  type Shown,
  type ShownValue,
} from './presets.js';
import type { FluvyItemsSheet, ItemsSheetHost, SheetItem } from './sheet/items-sheet.js';
import type { ShowsHead } from '../shared/head-lines.js';

const s = strings('items');

export type ItemsVariant = 'rows' | 'compact' | 'tiles';

export interface ItemsCardConfig extends FluvyCardConfig, HeadConfig, EmptyList, ShowsHead {
  title?: string;
  subtitle?: string;
  /** The list attribute (`auto`, the default: the first that holds a list of items). */
  attribute?: string;
  /** `auto` (the default): flights for a FlightRadar24 sensor, else the mapped fields; `none`; `flights`. */
  preset?: PresetName;
  /** A field of the item (`altitude`, `airport.city`), or words with `{field}`; `{a|b}` takes b where a is empty. */
  item_name?: string;
  item_secondary?: string;
  item_value?: string;
  item_unit?: string;
  /**
   * The values a row ends in, each in a column of its own (#272): a pattern of the item's fields, or one with its
   * heading, unit, decimals and colour. Where it lists any, `item_value` and `item_unit` are not read.
   */
  item_values?: ReadonlyArray<string | ItemValue>;
  /** The columns' headings over the rows (the values' names), where they end in `item_values`. */
  show_columns?: boolean;
  item_icon?: string;
  item_image?: string;
  item_url?: string;
  /** A template that gives the list (as JSON), in place of the attribute: any sensor becomes a list. */
  items_template?: string;
  /** The field the list is sorted by; none keeps the sensor's order. */
  sort?: string;
  sort_order?: SortOrder;
  /** The rows the card declares (1–20, five by default): its height, never the list's length. */
  max_rows?: number;
  /** `rows` (60, the default), `compact` (48, the name and the value) or `tiles` (76, two a row from 288). */
  variant?: ItemsVariant;
  /** The head's line counts the items from the sensor's state (`subtitle` wins). */
  show_count?: boolean;
  /** An item's picture as its circle, where it has one. */
  show_image?: boolean;
  /**
   * The items' circles (#311): their icons and their pictures (the default), or none, every row and tile bare, its
   * words in the circle's room; the head keeps its own.
   */
  show_item_icon?: boolean;
  /** What a tap on an item does: its sheet (the default), or nothing. */
  item_tap?: 'sheet' | 'none';
  /** Test hook: the first item's sheet docked in the card's place (the playground). Undocumented. */
  _sheet?: boolean;
}

/** The tiles a row: two from a 288 content column (a phone's card: its 328 less the card's 20s), one under it. */
const TWO_TILES = 288;
/** A tile's two sides (16 each); its circle (44) and the gap after it. */
const TILE_SIDES = 32;
const CIRCLE = 56;
/**
 * The least a name keeps: a tile's beside its circle (where an inner tile gives its icon away: 104 inside, less 56), a
 * compact row's beside its value.
 */
const NAME_MIN = 48;
/** A compact tile's words, as the ruler lays them out. */
const TILE_NAME = 'fv-tile fv-tile--compact > fv-tile__name';
const TILE_STATE = 'fv-tile fv-tile--compact > fv-tile__state';
/** A value's glyph (16) and the gap after it. */
const GLYPH = 20;
/**
 * The least the names keep beside several columns (#272) before the last gives way, the circles gone: their first
 * letters and the ellipsis. Beside one, the rows' own 96 (`ROW_NAME_MIN`), under which the value goes under the name.
 */
const COLUMN_NAME = 64;
/** The gap between two columns: the row's own. */
const COLUMN_GAP = 12;
/** A value out of reach. */
const DASH: ShownValue = { value: '—' };
/** The empty panel: its 16 on either side, its 44 ring and the 8 under it, a line of its words. */
const PANEL_SIDES = 32;
const PANEL_RING = 52;
const PANEL_LINE = 20;

/** An item as the card draws it, with where it came from. */
interface Drawn {
  readonly item: Item;
  readonly shown: Shown;
}

/** The list as it stands this render. */
interface Listing {
  readonly view: EntityView;
  readonly usable: boolean;
  /** The template has not answered yet: no rows, no panel, the box keeps its size. */
  readonly pending: boolean;
  readonly preset: Preset | undefined;
  /** Every item, in the order asked: the rows are its first `max_rows`, the sheet finds its item among all. */
  readonly items: Item[];
}

/**
 * The preset each list was last drawn by while its sensor could be read, by the list (its sensor, its attribute, its
 * template): out of reach, a card keeps the anatomy it had — a flights card stays "Flights nearby" with its plane —
 * on this view or another the house opens later.
 */
const lastPreset = new Map<string, Preset | undefined>();
const listKey = (config: ItemsCardConfig): string =>
  [config.entity ?? '', config.attribute ?? '', config.items_template ?? ''].join('\n');

/** How the tiles share their room: the item's circle, and the value's arrow. */
interface TileLayout {
  readonly circles: boolean;
  readonly glyphs: boolean;
}

/** How the compact rows share their room with their values: the value's arrow and its unit, or its place. */
interface RowShare {
  readonly glyphs: boolean;
  readonly units: boolean;
  /** The value under the name, in the row's 48. */
  readonly under: boolean;
}

const WHOLE: RowShare = { glyphs: true, units: true, under: false };
/** What a compact row's value gives a name under its least, in turn: its arrow, then its unit. */
const GIVING: readonly RowShare[] = [
  WHOLE,
  { glyphs: false, units: true, under: false },
  { glyphs: false, units: false, under: false },
];
/** Where not even the bare figure leaves a name its least: the value under the name, whole again. */
const UNDER: RowShare = { glyphs: true, units: true, under: true };

/** What tells an item from the others while the list moves under its sheet: its `id`, else its name. */
const keyOf = ({ item, shown }: Drawn): string => {
  const id = valueAt(item, 'id');
  return present(id) ? String(id) : shown.name;
};

/** The room a row's columns take (#272), the row's gap between each two. */
const spanOf = (columns: readonly number[]): number =>
  columns.reduce((sum, column) => sum + column, 0) + COLUMN_GAP * Math.max(0, columns.length - 1);

/**
 * What a reader hears for a row of several values, or of a named one (#272): its words, then each value after its
 * name, those its columns gave way to too.
 */
const spoken = (one: Shown, names: readonly string[]): string | undefined => {
  const values = one.values ?? [one];
  return values.length > 1 || names[0]
    ? [
        one.name,
        one.secondary,
        ...values.map(({ value }, j) => (value ? [names[j], value].filter(Boolean).join(' ') : '')),
      ]
        .filter(Boolean)
        .join(' · ')
    : undefined;
};

/**
 * The Items card (#66): the items of a sensor's list attribute — flights overhead, departures, deliveries — a row
 * each (60), a compact row (48) or a tile (76, two a row), each named, lined and valued by the fields the config maps
 * (`item_name`, `item_value` …: a field of the item, or words with `{field}` in them) or by a preset that knows the
 * integration's shape: the flights of FlightRadar24, detected or asked for. `items_template` lets a template give the
 * list instead, so any sensor becomes one. The head counts the items from the sensor's state; `max_rows` is the
 * card's height, not the list's length — fewer items, the empty panel and a sensor out of reach keep the size. A tap
 * on an item opens its sheet (its fields in order, a link where it has one), fetched the first time.
 */
export class FluvyItemsCard extends Card<ItemsCardConfig> {
  /** The card's height at a 360 column, for the automatic dashboard's columns. */
  static override layoutHeight(config: ItemsCardConfig): number {
    return itemsHeight(config);
  }

  static override styles: CSSResultGroup = [
    ...(Card.styles as CSSResultGroup[]),
    css`
      /* the list keeps the card's declared height: fewer items, the empty panel and a sensor out of reach too */
      .it-list {
        margin-top: 16px;
        min-height: var(--it-min);
      }
      /* the empty panel in the box's middle, on the 4 grid; in a box shorter than the panel, its words alone at the
         box's height */
      .it-list.is-empty {
        padding-top: var(--it-inset);
      }
      .it-list.is-short > .fv-empty-state {
        min-height: var(--it-min);
        padding: 0 16px;
      }
      .it-list.is-short .fv-empty-state__ring {
        display: none;
      }
      .it-tiles {
        display: grid;
        grid-template-columns: repeat(var(--it-cols, 2), minmax(0, 1fr));
        gap: ${TILE_GAP}px;
        align-content: start;
      }
      .it-tile {
        height: 76px;
      }
      .fv-tile__state > svg {
        display: inline-block;
        width: 16px;
        height: 16px;
        margin-right: 4px;
        vertical-align: -3px;
      }
      /* an item's picture in its circle's place */
      .it-pic {
        position: relative;
        flex: 0 0 44px;
        width: 44px;
        height: 44px;
        overflow: hidden;
        border-radius: 50%;
        background: var(--fluvy-inset, var(--fluvy-page));
      }
      .it-pic img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      /* where the widest value the card can show would leave a name under its room, every row puts its value under
         its name, in the line's place: the row keeps its 60 (the name's 20, 4, the value's 20) */
      .fv-row--stack {
        flex-wrap: wrap;
        align-content: center;
        row-gap: 4px;
      }
      .fv-row--stack > .fv-row__text {
        flex-basis: 100%;
      }
      .fv-row--stack > .fv-row__value.fv-row__value {
        max-width: 100%;
        text-align: start;
      }
      /* a row's values in their columns (#272): each as wide as its column's widest, its figures at its end, all
         centred on the name and its line as the first is */
      .it-col {
        flex: none;
        text-align: end;
      }
      .fv-row__text:has(.fv-row__sub) ~ .it-col {
        top: 0;
      }
      /* the columns' headings over the rows, each over its column, as wide; over values under their names, at the
         row's start */
      .it-heads {
        display: flex;
        justify-content: flex-end;
        gap: ${COLUMN_GAP}px;
      }
      .it-heads--under {
        justify-content: flex-start;
      }
      .it-heads > .fv-label {
        flex: none;
        margin: 0;
        white-space: nowrap;
        text-align: end;
      }
      .it-heads--under > .fv-label {
        text-align: start;
      }
      /* a tile's value in its colour, as a row's is */
      .fv-tile__state[data-ink] {
        color: var(--fv-ink);
      }
    `,
  ];

  static override properties = {
    ...Card.properties,
    broken_: { state: true },
    sheetReady_: { state: true },
  };
  /** Pictures that failed to load: those items show their glyph instead of a broken image. */
  declare broken_: ReadonlySet<string>;
  /** The sheet's chunk has landed. */
  declare sheetReady_: boolean;
  /** The item whose sheet is open, by its key (`keyOf`): the list may reorder under it, the sheet keeps its item. */
  private opened = '';

  constructor() {
    super();
    this.broken_ = new Set();
    this.sheetReady_ = false;
  }

  /** The card's editor: fetched the first time the card is edited, never by a dashboard. */
  static override editor(): Promise<CardEditor> {
    return import('./items-editor.js');
  }

  static getStubConfig(_hass: unknown, entities: readonly string[]): ItemsCardConfig {
    const entity =
      entities.find((id) => /^sensor\..*flight/.test(id)) ??
      entities.find((id) => id.startsWith('sensor.')) ??
      '';
    return { type: 'custom:fluvy-items-card', entity };
  }

  /** The head's fitting and the rows' words, measured in the card's own classes. */
  private readonly headFit = new HeadFit(this);
  /** The items' template, rendered by Home Assistant and kept live. */
  private readonly texts = new TemplateTexts(this);

  override getCardSize(): number {
    return this.config ? Math.round(itemsHeight(this.config) / 50) : 8;
  }

  /* ---------- the list ---------- */

  /**
   * The list this render: the template's answer where one is asked (pending until Home Assistant speaks), else the
   * attribute's; its preset; the items sorted as asked (the preset's order where the config says nothing).
   */
  private listing(): Listing {
    const config = this.config ?? { type: '' };
    const view = this.entity();
    // a sensor out of reach — unavailable, unknown, gone — cannot say what it lists: the rows rest
    const usable = view.status === 'ok';
    const template = config.items_template;
    let pending = false;
    let attribute = '';
    let items: Item[] = [];
    if (usable && template && isTemplate(template)) {
      const line = this.texts.line(template, config.entity);
      pending = line === PENDING_LINE;
      items = pending ? [] : asItems(parseList(line));
    } else if (usable) ({ name: attribute, items } = listAttribute(view, config.attribute));
    const preset = usable ? presetOf(config, attribute, items) : this.restingPreset(view);
    if (usable && !pending) lastPreset.set(listKey(config), preset);
    const sort = config.sort ?? preset?.sort;
    const order = config.sort_order ?? preset?.order ?? 'ascending';
    return { view, usable, pending, preset, items: sortItems(items, sort, order) };
  }

  /**
   * The preset of a list out of reach, so the card keeps its anatomy and its words: the one the config asks for or
   * names (`preset`, an `attribute: flights`), else what the sensor's attributes still say, else the one the list was
   * last drawn by. Where nothing is known the card stays the plain list it would be — never a guess the words would
   * take back once the sensor answers.
   */
  private restingPreset(view: EntityView): Preset | undefined {
    const config = this.config ?? { type: '' };
    const still = listAttribute(view, config.attribute);
    return (
      presetOf(config, still.name, still.items) ??
      ((config.preset ?? 'auto') === 'auto' ? lastPreset.get(listKey(config)) : undefined)
    );
  }

  /** Items as they are drawn: by the preset, or by the config's mapping. */
  private drawn(listing: Listing, items: readonly Item[]): Drawn[] {
    const { preset } = listing;
    if (preset) return items.map((item) => ({ item, shown: preset.row(item, this.hass) }));
    const mapping = this.mapping();
    const glyph = this.glyph(preset);
    return items.map((item) => ({ item, shown: rowOf(item, mapping, this.hass, glyph) }));
  }

  /** The config's mapping, a value's colour that is a template answered live (with the card's sensor). */
  private mapping(): Mapping {
    const config = this.config ?? { type: '' };
    return mappingOf(config, (template) => this.texts.text(template, config.entity));
  }

  /** The card's glyph: its own, else the preset's, else the list. */
  private glyph(preset: Preset | undefined): IconRef {
    return (this.config?.icon as IconRef | undefined) ?? preset?.icon ?? 'list';
  }

  /** A picture's URL as the browser fetches it: Home Assistant's own paths through `hassUrl`. */
  private picture(url: string): string {
    return url.startsWith('/') && this.hass ? this.hass.hassUrl(url) : url;
  }

  /** A row's or a tile's circle: the item's picture while it loads, else its glyph in the tone. */
  private circle(shown: Shown, tone: Tone, small = false): TemplateResult {
    const picture = this.config?.show_image === false ? '' : this.picture(shown.image);
    return picture && !this.broken_.has(picture)
      ? html`<span class="it-pic" data-icon
          ><img
            src=${picture}
            alt=""
            draggable="false"
            @error=${() => {
              this.broken_ = new Set([...this.broken_, picture]);
            }}
        /></span>`
      : ico(shown.icon, tone, { small });
  }

  /** What ends a row: its value (bare where its unit gave way), and the glyph before it where it keeps it. */
  private valueEnd(
    shown: ShownValue & Pick<Shown, 'glyph'>,
    { glyphs, units }: RowShare = WHOLE,
  ): number {
    const value = units ? shown.value : (shown.bare ?? shown.value);
    return value
      ? this.headFit.ruler.width('fv-row__value', value) + (glyphs && shown.glyph ? GLYPH : 0)
      : 0;
  }

  /**
   * The values every row and tile is laid out by, so that what the list holds now never decides one's anatomy: the
   * widest a preset can show ("On ground", a five-figure altitude and its arrow), else those of the whole list.
   */
  private widest(listing: Listing): readonly Shown[] {
    return listing.preset
      ? listing.preset.widest(this.hass)
      : this.drawn(listing, listing.items).map(({ shown }) => shown);
  }

  /* ---------- the sheet ---------- */

  /** What the sheet asks of the card: the item open, as it stands now, and the card's colours. */
  private readonly sheetHost: ItemsSheetHost = {
    title: () => this.heading(this.listing()),
    item: () => this.sheetItem(),
    adopt: (root) => this.accents.adopt(root),
  };

  /**
   * The item whose sheet is open, as the sheet draws it: its fields in order, its link; none once it has left the
   * list. The playground's docked sheet is the first item's.
   */
  private sheetItem(): SheetItem | undefined {
    const listing = this.listing();
    const all = this.drawn(listing, listing.items);
    const drawn = this.config?._sheet ? all[0] : all.find((one) => keyOf(one) === this.opened);
    if (!drawn) return undefined;
    const { item, shown } = drawn;
    const rows: SheetRow[] = listing.preset
      ? listing.preset.sheet(item, this.hass)
      : sheetOf(item, this.hass, mappingOf(this.config ?? { type: '' }).values);
    const picture = this.config?.show_image === false ? '' : this.picture(shown.image);
    return {
      name: shown.name || s(this.hass, 'details'),
      secondary: shown.secondary,
      picture: this.broken_.has(picture) ? '' : picture,
      icon: shown.icon,
      tone: toneOf(this.config, 'accent'),
      rows,
      ...(shown.url
        ? {
            link: listing.preset
              ? { url: shown.url, label: this.t(listing.preset.link), short: s(this.hass, 'link') }
              : { url: shown.url, label: s(this.hass, 'link') },
          }
        : {}),
    };
  }

  /** An item's sheet, its chunk fetched the first time: a dashboard that only lists never pays for it. */
  private async openSheet(key: string): Promise<void> {
    const openedBy = (this.renderRoot as ShadowRoot).activeElement as HTMLElement | null;
    this.opened = key;
    if (!this.sheetReady_) {
      await import('./sheet/items-sheet.js');
      this.sheetReady_ = true;
    }
    await this.updateComplete;
    this.renderRoot.querySelector<FluvyItemsSheet>('fluvy-items-sheet')?.open(openedBy ?? this);
  }

  /** The playground's docked sheet (`_sheet`), opened once its chunk is here. */
  private demo = false;

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (this.config?._sheet && !this.demo) {
      this.demo = true;
      void import('./sheet/items-sheet.js').then(async () => {
        this.sheetReady_ = true;
        await this.updateComplete;
        this.renderRoot.querySelector<FluvyItemsSheet>('fluvy-items-sheet')?.open();
      });
    }
  }

  /* ---------- render ---------- */

  /** The head's title: the card's, else the preset's, else the sensor's name. */
  private heading(listing: Listing): string {
    return (
      this.config?.title ?? (listing.preset ? this.t(listing.preset.title) : listing.view.name)
    );
  }

  /** The head's line: the count from the sensor's state (the whole list's length where the state is no number). */
  private count(listing: Listing): string {
    if (this.config?.show_count === false) return '';
    const n = listing.view.number ?? listing.items.length;
    return plural(this.hass, listing.preset?.count ?? 'items.count', n);
  }

  /**
   * A row an item (60), or a compact one (48, the name and the value); out of reach, rows of dashes at rest. Every
   * row is laid out alike, by the column and the widest value the card can show (`widest`): where that value would
   * leave a name under its least even without the circle, every value goes under its name in the line's place, and
   * the rows keep their 60; else the circles give way together where a name needs their room. A compact row without
   * its circle gives the names their room from its value, every row's together — the arrow, then the unit ("12,500"),
   * then the value goes under the name, whole again, the row keeping its 48 — until each name keeps itself (up to 96,
   * as `rowNameRoom` asks) and never less than 48: three callsigns whole in half a section.
   *
   * A row of several values (#272) ends in their columns, each as wide as its widest value over the whole list (or
   * its heading), its figures at its end: the circles give way first, then the names down to 64, then the columns
   * from the last; one left is a row of one value, which goes under its name as above. The columns' headings stand
   * over them where asked (`headings`: the values' names).
   */
  private renderRows(
    items: readonly Drawn[],
    widest: readonly Shown[],
    compact: boolean,
    dead: boolean,
    names: readonly string[],
    headings: boolean,
  ): TemplateResult {
    const width = this.contentWidth;
    const shown = items.map(({ shown }) => shown);
    const ends = (share: RowShare): number =>
      Math.max(0, ...[...shown, ...widest].map((one) => this.valueEnd(one, share)));
    const widths = compact
      ? [ends(WHOLE)]
      : this.columnWidths([...shown, ...widest], headings ? names : []);
    const count = compact ? 1 : this.columnsBeside(width, widths, [...shown, ...widest]);
    const stack = count === 0;
    const columns = widths.slice(0, Math.max(1, count));
    const end = spanOf(columns);
    const keepIcon =
      !stack &&
      this.config?.show_item_icon !== false &&
      this.headFit.rowsKeepIcon(
        width,
        shown.map((one) => ({
          title: one.name,
          value: one.value,
          end,
          sub: compact ? '' : (one.secondary.split(' · ')[0] ?? ''),
        })),
        compact,
      );
    const room = this.headFit.rowRoom(width, '', { icon: keepIcon, compact, end });
    const least = Math.max(NAME_MIN, ...shown.map((one) => this.headFit.rowNameRoom(one.name)));
    const share =
      compact && !keepIcon
        ? (GIVING.find(
            (one) =>
              this.headFit.rowRoom(width, '', { icon: false, compact, end: ends(one) }) >= least,
          ) ?? UNDER)
        : WHOLE;
    const taps = !dead && this.config?.item_tap !== 'none';
    return html`${
      headings
        ? html`<div class="it-heads ${stack ? 'it-heads--under' : ''}" aria-hidden="true">
            ${columns.map(
              (column, j) =>
                html`<span class="fv-label" style="width:${column}px">${names[j]}</span>`,
            )}
          </div>`
        : nothing
    }${shown.map((one, i) => {
      const label = dead ? undefined : spoken(one, names);
      return listRow({
        icon: keepIcon ? (compact ? one.icon : this.circle(one, dead ? 'off' : 'neutral')) : null,
        tone: dead ? 'off' : 'neutral',
        title: one.name,
        name: true,
        sub: compact || stack ? '' : this.headFit.fitRowSub(one.secondary, room),
        trailing: count > 1 ? this.cells(one, columns, dead) : 'value',
        value: share.units ? one.value : (one.bare ?? one.value),
        valueGlyph: share.glyphs ? one.glyph : undefined,
        valueInk: dead ? undefined : inkOf(this.accents, one.colour),
        ...(one.quiet ? { quiet: true } : {}),
        ...(label ? { label } : {}),
        compact,
        stack: stack || share.under,
        unavailable: dead,
        onTap: taps ? () => void this.openSheet(keyOf(items[i]!)) : undefined,
      });
    })}`;
  }

  /**
   * The columns' widths (#272), every row's alike: each its widest value over the whole list (a preset's widest and
   * its glyph too), or its heading where that is wider — so a figure never moves as the list changes, nor is a
   * heading cut.
   */
  private columnWidths(rows: readonly Shown[], headings: readonly string[]): number[] {
    const n = Math.max(1, headings.length, ...rows.map((one) => one.values?.length ?? 1));
    return Array.from({ length: n }, (_, j) =>
      Math.max(
        headings[j] ? this.headFit.ruler.width('fv-label', headings[j]) : 0,
        ...rows.map((one) => {
          const cell = (one.values ?? [one])[j];
          return cell ? this.valueEnd(cell) : 0;
        }),
      ),
    );
  }

  /**
   * How many columns stand beside the names (#272): the most that leave them their least without the circle — beside
   * several, 64 and the first part of each line over the whole list whole (the circles' rule, `rowsKeepIcon`); beside
   * one, the rows' 96 — the last giving way first; none where not even the first does, and the value goes under its
   * name.
   */
  private columnsBeside(width: number, widths: readonly number[], rows: readonly Shown[]): number {
    const line = Math.max(
      0,
      ...rows.map((one) =>
        this.headFit.ruler.width('fv-row__sub', one.secondary.split(' · ')[0] ?? ''),
      ),
    );
    for (let k = widths.length; k > 0; k--) {
      const room = this.headFit.rowRoom(width, '', {
        icon: false,
        end: spanOf(widths.slice(0, k)),
      });
      if (room >= (k > 1 ? Math.max(COLUMN_NAME, line) : ROW_NAME_MIN)) return k;
    }
    return 0;
  }

  /** A row's values in their columns (#272): each as wide as its column, its figures at its end, in its colour. */
  private cells(one: Shown, columns: readonly number[], dead: boolean): TemplateResult {
    const values = one.values ?? [one];
    return html`${columns.map(
      (column, j) =>
        html`<span
          class="fv-row__value it-col"
          style="width:${column}px"
          data-ink=${(dead ? undefined : inkOf(this.accents, values[j]?.colour)) ?? nothing}
          >${values[j]?.value ?? ''}</span
        >`,
    )}`;
  }

  /** The tiles a row: two from a 288 content column (a phone's card), one under it. */
  private get tileColumns(): number {
    return this.contentWidth >= TWO_TILES ? 2 : 1;
  }

  /** A tile's words' room: half the column less the gap, or all of it, less the tile's sides. */
  private get tileRoom(): number {
    return (
      (this.tileColumns === 2 ? (this.contentWidth - TILE_GAP) / 2 : this.contentWidth) - TILE_SIDES
    );
  }

  /**
   * How the tiles share their room, every tile's together: the circle where each name keeps its least beside it and
   * each value the card can show (`widest` among them) or its line's first segment holds whole — the value's arrow
   * giving way first; where not even then, the circle gives its room to the words and the arrows are back.
   */
  private tileLayout(items: readonly Shown[]): TileLayout {
    const ruler = this.headFit.ruler;
    const holds = ({ circles, glyphs }: TileLayout): boolean => {
      const room = this.tileRoom - (circles ? CIRCLE : 0);
      return items.every(
        (shown) =>
          room >= Math.min(NAME_MIN, ruler.width(TILE_NAME, shown.name)) &&
          room >=
            (shown.value
              ? ruler.width(TILE_STATE, shown.value) + (glyphs && shown.glyph ? GLYPH : 0)
              : ruler.width(TILE_STATE, shown.secondary.split(' · ')[0] ?? '')),
      );
    };
    // a card that shows no items' circles (#311) lays its tiles out without them
    const layouts: readonly TileLayout[] = [
      ...(this.config?.show_item_icon === false
        ? []
        : [
            { circles: true, glyphs: true },
            { circles: true, glyphs: false },
          ]),
      { circles: false, glyphs: true },
    ];
    return layouts.find(holds) ?? { circles: false, glyphs: false };
  }

  /**
   * A tile an item (76): its circle, its name over its value (its line where it has no value, its segments giving way
   * from the end); two a row from 288. The tiles share their room as `tileLayout` says: in half a section the words
   * take the whole tile, as a compact tile squeezed gives its name the circle's room. A tile of several values says
   * the first, and a reader hears them all (`names`: theirs).
   */
  private renderTiles(
    items: readonly Drawn[],
    widest: readonly Shown[],
    dead: boolean,
    names: readonly string[],
  ): TemplateResult {
    const taps = !dead && this.config?.item_tap !== 'none';
    const { circles, glyphs } = this.tileLayout([...items.map(({ shown }) => shown), ...widest]);
    const room = this.tileRoom - (circles ? CIRCLE : 0);
    return html`${items.map((one) => {
      const { shown } = one;
      const tap = taps ? (): void => void this.openSheet(keyOf(one)) : undefined;
      const state =
        shown.value || fitSegments(this.headFit.ruler, TILE_STATE, shown.secondary, room);
      return html`<article
        class="fv-tile fv-tile--compact fv-tile--inner it-tile ${tap ? 'fv-tile--tap' : ''} ${
          dead ? 'is-unavailable fv-tile--off' : ''
        }"
        role=${tap ? 'button' : nothing}
        tabindex=${tap ? 0 : nothing}
        aria-label=${
          (dead ? undefined : spoken(shown, names)) ??
          [shown.name, shown.value || shown.secondary].filter(Boolean).join(' · ')
        }
        .fvTap=${tap}
        @pointerdown=${tap ? startPress : nothing}
        @click=${tap ? clickPress : nothing}
        @keydown=${activateKey(tap)}
      >
        ${circles ? this.circle(shown, dead ? 'off' : 'neutral') : nothing}
        <div class="fv-tile__text">
          <h3 class="fv-tile__name" data-name>${shown.name}</h3>
          <p
            class="fv-tile__state"
            data-ink=${(dead || !shown.value ? undefined : inkOf(this.accents, shown.colour)) ?? nothing}
          >
            ${glyphs && shown.glyph && shown.value ? icon(shown.glyph) : nothing}${state}
          </p>
        </div>
      </article>`;
    })}`;
  }

  /**
   * The empty panel's height as its words lay out across the card: its ring, the 8 under it and its lines of 20 within
   * its 16s, 120 at least — a German "Keine Flugzeuge in der Nähe" takes four lines in half a section. A box shorter
   * than that holds the words alone.
   */
  private panelHeight(text: string): number {
    const width = this.contentWidth - PANEL_SIDES;
    const measure = (words: string): number =>
      this.headFit.ruler.width('fv-empty-state__text', words);
    const lines = lineCount(text, width, measure);
    // words that break anywhere (Japanese) fill their lines
    const count = Number.isFinite(lines) ? lines : Math.ceil(measure(text) / width);
    return Math.max(EMPTY, PANEL_SIDES + PANEL_RING + PANEL_LINE * count);
  }

  /**
   * Out of reach, the card keeps its rows: dashes in the resting rings, as many as it declares, and in each of its
   * columns where its rows end in several values (#272).
   */
  private resting(listing: Listing): Drawn[] {
    const glyph = this.glyph(listing.preset);
    const columns = listing.preset ? 0 : listedValues(this.config ?? { type: '' }).length;
    const shown: Shown = {
      name: '—',
      secondary: '',
      ...DASH,
      icon: glyph,
      image: '',
      url: '',
      ...(columns > 1 ? { values: Array.from({ length: columns }, () => DASH) } : {}),
    };
    return Array.from({ length: maxRows(this.config ?? { type: '' }) }, () => ({
      item: {},
      shown,
    }));
  }

  protected override get quiet(): boolean {
    return itemsQuiet(this.config);
  }

  protected renderCard(): TemplateResult {
    const config = this.config;
    if (config?._sheet)
      return html`<fluvy-items-sheet
        docked
        ?dark=${this.dark}
        ?no-theme=${this.noTheme}
        .hass=${this.hass}
        .card=${this.sheetHost}
      ></fluvy-items-sheet>`;
    const listing = this.listing();
    const dead = !listing.usable;
    const items = dead
      ? this.resting(listing)
      : this.drawn(listing, listing.items.slice(0, maxRows(config ?? { type: '' })));
    const empty = !dead && !listing.pending && !items.length;
    const emptyKey = listing.preset?.empty ?? 'items.empty';
    const panel = emptyPanel(this, empty, this.glyph(listing.preset), emptyKey);
    // the card's own line (`ownText`: words, an entity's state, a template held blank), asked whether it shows or not;
    // a line that would be cut goes, as the count does
    const own = this.subtitle(this.count(listing), [''], ['']);
    const line = dead ? { sub: stateText(this.hass, listing.view), shorter: [''] } : own;
    const fit = (title: string): FittedHead =>
      this.headFit.fit({ width: this.contentWidth, title, ...line });
    let title = this.heading(listing);
    let fitted = fit(title);
    // the preset's title is the card's own words, not a name: where even the circle's room would leave it cut, its
    // short form ("Flüge in der Nähe" → "Flüge"); a title of the person's own keeps a name's ellipsis
    if (fitted.cut && config?.title === undefined && listing.preset) {
      title = this.t(listing.preset.short);
      fitted = fit(title);
    }
    const variant = config?.variant ?? 'rows';
    const tiles = variant === 'tiles';
    // the box the config declares at this column, whatever the list holds: its tiles' rows as many a row as it lays
    const min = itemsList(config ?? { type: '' }, this.tileColumns);
    const widest = this.widest(listing);
    // the values' names, where no preset draws the rows: their columns' headings, and what a reader hears with them
    const names = listing.preset ? [] : this.mapping().values.map(({ name }) => name);
    const headings =
      !tiles && variant !== 'compact' && !listing.preset && headed(config ?? { type: '' });
    const tall = panel ? this.panelHeight(config?.empty_text ?? localize(this.hass, emptyKey)) : 0;
    const short = panel !== undefined && min < tall;
    const inset = panel && !short ? Math.floor((min - tall) / 8) * 4 : 0;
    return html`<article class="fv-card ${dead ? 'is-unavailable' : ''}" data-card>
      ${head({
        icon: fitted.icon ? this.glyph(listing.preset) : null,
        small: fitted.small,
        tone: dead ? 'off' : toneOf(config, 'accent'),
        title,
        name: config?.title !== undefined || !listing.preset,
        sub: fitted.sub,
        cut: fitted.cut,
        ...this.headActions(),
      })}
      <div
        class="it-list ${tiles && !panel ? 'it-tiles' : ''} ${panel ? 'is-empty' : ''} ${short ? 'is-short' : ''}"
        style="--it-min:${min}px;--it-inset:${inset}px;--it-cols:${this.tileColumns}"
      >
        ${panel ?? (tiles ? this.renderTiles(items, widest, dead, names) : this.renderRows(items, widest, variant === 'compact', dead, names, headings))}
      </div>
      ${
        this.sheetReady_
          ? html`<fluvy-items-sheet
              ?dark=${this.dark}
              ?no-theme=${this.noTheme}
              .hass=${this.hass}
              .card=${this.sheetHost}
            ></fluvy-items-sheet>`
          : nothing
      }
    </article>`;
  }
}

/** A template's answer as the list it gives: JSON, else nothing listed. */
function parseList(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return [];
  }
}
