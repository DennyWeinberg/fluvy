import {
  cardBlur,
  cardDefaults,
  exactDefault,
  fireEvent,
  guard,
  layoutHeightOf,
  localize,
  plural,
  sliderDefaults,
  stepAside,
  tintDefaults,
  type HaFormSchemaItem,
  type HomeAssistant,
  type LovelaceCardConfig,
  type LovelaceConfigForm,
  type MessageKey,
} from '@fluvy/core';
import { icon, type IconRef } from '@fluvy/ui';
import { live } from 'lit/directives/live.js';
import { LitElement, css, html, nothing, type TemplateResult } from 'lit';
import { normaliseConfig, type AliasSpec } from './config.js';
import {
  conditionsOf,
  editorLanguage,
  editorWord,
  foldConditions,
  type FormLabeler,
  formLabels,
  holdsOwn,
  LABEL_FORM,
  NUMBER_DEFAULTS,
  offersHeight,
  SECTION_FORM,
  sectionLabels,
  standsOf,
  TEMPERATURE_DEFAULTS,
  unfoldConditions,
  visibleFields,
  withConditions,
} from './form.js';
import { sectionOf } from './lists.js';

/** One list of the config (`rows`, `tiles`, `entities`): ids or `{ entity, … }` items edited one form each. */
export interface RowsListSpec {
  /** Start each item as a single draggable line, opening its fields on request. */
  readonly foldable?: boolean;
  readonly key: string;
  /** A second key the card reads the same list from (`entities` beside `rows`): read when `key` is empty, dropped once `key` is written. */
  readonly alias?: string;
  readonly title: MessageKey;
  /** The item's fields; the id field (`entity`, or `idKey`) is the first and required. */
  readonly schema: readonly HaFormSchemaItem[];
  /**
   * The fields one item shows, when they depend on the item (a grid source has no state of charge), on what the
   * card's form holds (a remote's app opens by its own deep link only where the card names a remote) or on the house
   * (a chart's series of states is coloured by the states its entity lists): a part of `schema`, the same array for
   * the same answer so its form is not rebuilt on every render.
   */
  readonly schemaOf?: (
    item: Readonly<Record<string, unknown>>,
    card?: Readonly<Record<string, unknown>>,
    hass?: HomeAssistant,
  ) => readonly HaFormSchemaItem[];
  /** Domains the add-picker offers; default: those of the schema's entity field. */
  readonly domains?: readonly string[];
  /**
   * The item an entity picked from the add-picker becomes, where its domain asks for more than the entity (a switch
   * on a chart is a strip of its states); none: the entity alone.
   */
  readonly picked?: (entity: string) => Item;
  /** The field that identifies an item: `entity` (an entity picker adds items) or a text field such as a chip's `name`. */
  readonly idKey?: string;
  /** Other fields that identify an item as well (a battery read by two sensors has no `power`): an entry that carries one is kept. */
  readonly also?: readonly string[];
  /** The add field when it is neither an entity nor text (a source's kind, from a list): its name is the `idKey`. */
  readonly picker?: HaFormSchemaItem;
  /**
   * The add field by what the card's form holds, over `picker` (the History bars' sensors: a statistic, or a sensor read
   * from its history, #274).
   */
  readonly pickerOf?: (card: Readonly<Record<string, unknown>>) => HaFormSchemaItem;
  /**
   * Fields of the card's own form its section draws over its items, by name (the appliance's roles: whether the card
   * searches its device for the rest): taken out of the card's form, edited as the card's.
   */
  readonly fields?: readonly string[];
  /** The keys an item may carry, as its interface declares them: what the editors' contract checks the schema against. */
  readonly keys?: readonly string[];
  /** Words for the item's own fields; the card's, then the shared item words, name the rest. */
  readonly computeLabel?: FormLabeler;
  /**
   * What is said under an item's field, told the item and the house (a legend entry's sensor that keeps counting); the
   * card's, then the shared item helpers, say the rest.
   */
  readonly computeHelper?: FormHelper;
  /**
   * Its items' fields say their own words alone (`computeHelper`, a field's `helper`, the shared item helpers), never
   * the card's for a field of the same name: a threshold's `label` is not the sensor card's.
   */
  readonly ownHelpers?: boolean;
  /**
   * A config entry as the editor's item, when the list's grammar is wider than ids and `{ id, … }` objects (a
   * light's quick colours: words, hexes, triplets, named objects); null drops the entry. Without it, a bare id
   * becomes `{ [idKey]: id }` and an object that carries an id is kept as it is.
   */
  readonly read?: (raw: unknown) => Item | null;
  /** An item back as its config entry, the reverse of `read`; null drops the item. Without it, `compact`. */
  readonly write?: (item: Item) => Entry | null;
  /**
   * Whether the list can act on what the card's form holds, as a field's `when` (a compact lock draws no rows): left
   * out of the editor while it cannot, its entries kept in the config.
   */
  readonly when?: HaFormSchemaItem['when'];
  /**
   * The options of an item's selects, asked of the item as a card's are of its config (a legend entry's units, of its
   * own sensor's class): a list that says none offers the card's.
   */
  readonly choices?: EditorChoices;
  /** What its section says under its title, in a line (an appliance's roles: what they are for). */
  readonly helper?: MessageKey;
  /**
   * The entities its entity fields offer while the card names whose they are (an appliance's device's): its items',
   * and its picker where it picks an entity; a switch at the head of its section, on by default, offers the house's.
   */
  readonly own?: OwnEntities;
  /** A mark before each item's form (a platform's logo in the remote's apps): the item's, or none. */
  readonly rowIcon?: (item: Readonly<Record<string, unknown>>) => IconRef | string | undefined;
  /** What the marks wait on (the chunk that holds them): the list is drawn again as it lands. */
  readonly ready?: () => Promise<unknown>;
  /**
   * Whether the card draws sections among the list's rows (`SectionEntry`, #157): a section's label and a divider are
   * then items of their own kind, added under the picker and dragged into place with the rows. `labels`: its sections
   * are labels alone (a group's, among tiles or scenes, #189) — no hairline to ask for, no divider to add.
   */
  readonly sections?: boolean | 'labels';
}

/** The entities a list offers while its card names whose they are, and its switch's word. */
export interface OwnEntities {
  /** The entities, asked of the card's config and the house; none, and the list offers the house's. */
  readonly entities: (
    config: LovelaceCardConfig,
    hass: HomeAssistant | undefined,
  ) => readonly string[];
  readonly label: MessageKey;
}

type Labeler = FormLabeler;

/**
 * What is said under a card's own field, which may depend on what the editor shows (its config with the defaults)
 * and on the house — a helper that reads the sensor picked (a counter's cycle).
 */
export type FormHelper = (
  schema: HaFormSchemaItem,
  localize: (key: string) => string,
  data?: Readonly<Record<string, unknown>>,
  hass?: HomeAssistant,
) => string | undefined;

/** What a card does for each key the config leaves out: the editor shows it, and never writes it unless the user changes it. */
export type EditorDefaults = (
  config: LovelaceCardConfig,
  hass: HomeAssistant | undefined,
) => Readonly<Record<string, unknown>>;

/** A choice of a select: its value and its words. */
export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

/**
 * The options of a card's selects as the house has them, by field (a thermostat's modes, from its entity): they take
 * the place of the form's own at render, so the form itself stays one static schema; a field left out keeps its own.
 */
export type EditorChoices = (
  config: LovelaceCardConfig,
  hass: HomeAssistant | undefined,
) => Readonly<Record<string, readonly SelectOption[]>>;
type Choices = ReturnType<EditorChoices>;

/** A schema with the options of the selects `choices` names swapped in, through its grids; the rest is untouched. */
export function withChoices(
  schema: readonly HaFormSchemaItem[],
  choices: Readonly<Record<string, readonly SelectOption[]>>,
): HaFormSchemaItem[] {
  return schema.map((item) => {
    if (item.schema) return { ...item, schema: withChoices(item.schema, choices) };
    const select = item.selector?.['select'] as Record<string, unknown> | undefined;
    const options = choices[item.name];
    return select && options
      ? { ...item, selector: { ...item.selector, select: { ...select, options: [...options] } } }
      : item;
  });
}

/**
 * A schema with its entity fields offering only `include` (a device's entities, and what its items name already),
 * through its grids; with none, the schema as it is.
 */
export function withEntities(
  schema: readonly HaFormSchemaItem[],
  include: readonly string[] | undefined,
): readonly HaFormSchemaItem[] {
  if (!include) return schema;
  return schema.map((item) => {
    if (item.schema) return { ...item, schema: withEntities(item.schema, include) };
    const entity = item.selector?.['entity'] as Record<string, unknown> | undefined;
    return entity
      ? {
          ...item,
          selector: { ...item.selector, entity: { ...entity, include_entities: [...include] } },
        }
      : item;
  });
}

/** The names of a schema's entity fields, through its grids. */
const entityFields = (schema: readonly HaFormSchemaItem[]): string[] =>
  schema.flatMap((item) =>
    item.schema
      ? entityFields(item.schema)
      : item.selector?.['entity'] !== undefined
        ? [item.name]
        : [],
  );

export interface RowsEditorSpec {
  /** The card's own fields (title, tone …) — everything but the lists, and the fields their sections draw. */
  readonly schema: readonly HaFormSchemaItem[];
  readonly lists: readonly RowsListSpec[];
  /** The card's fields each list's section draws over its items (`RowsListSpec.fields`), by the list's key. */
  readonly heads?: Readonly<Record<string, readonly HaFormSchemaItem[]>>;
  readonly computeLabel: Labeler;
  readonly computeHelper?: FormHelper;
  readonly defaults?: EditorDefaults;
  readonly choices?: EditorChoices;
  /** The older names the card still reads: shown as the newer ones, and written as them on the first change. */
  readonly aliases?: readonly AliasSpec[];
}

type Item = Record<string, unknown>;
type Entry = string | Item;

/** The card's form as a list's section draws its fields: its data, what can act, its helpers. */
interface CardForm {
  readonly data: Readonly<Record<string, unknown>>;
  readonly asked: Readonly<Record<string, unknown>>;
  readonly helper: Labeler;
}

/** Every field of the card's own: its form's, and those its lists' sections draw. */
const cardFields = (spec: RowsEditorSpec | undefined): readonly HaFormSchemaItem[] =>
  spec ? [...spec.schema, ...Object.values(spec.heads ?? {}).flat()] : [];

/** Editor words for the fields an item may carry; a card adds its own through `computeLabel`. */
export const itemLabels: Labeler = formLabels({
  color: 'editor.color',
  sub: 'editor.sub',
  secondary: 'editor.secondary',
  low: 'editor.low',
  high: 'editor.high',
  plain: 'editor.plain',
  highlight: 'editor.highlight',
  label: 'editor.label',
  path: 'editor.path',
  meta: 'editor.meta',
  readouts: 'editor.readouts',
  presets: 'editor.presets',
}).computeLabel;

/** What a field says under itself where it has a word of its own (`helper`: an item's colour, what it wears while none is chosen). */
const ownHelper = (schema: HaFormSchemaItem): string | undefined =>
  schema.helper ? editorWord(schema.helper) : undefined;

/**
 * What the editor says under an item's field: its own word where it has one; a row's second line takes a keyword or
 * a template (its select), or words of the person's own or a template (a text field).
 */
export const itemHelpers: Labeler = (schema) =>
  ownHelper(schema) ??
  (schema.name === 'secondary'
    ? editorWord(schema.selector?.['select'] ? 'editor.secondary_helper' : 'editor.template_helper')
    : undefined);

/**
 * What is said under an item's field of `list`: by the list (told the item and the house), else by the card's helper
 * (`card`, where the list's words are not its own alone: `ownHelpers`), else by the shared item helpers. The editor's
 * and the docs' one rule.
 */
export const itemHelper =
  (
    list: RowsListSpec,
    card: FormHelper | undefined,
    item: Readonly<Record<string, unknown>> = {},
    hass?: HomeAssistant,
  ): Labeler =>
  (schema, localize) =>
    list.computeHelper?.(schema, localize, item, hass) ??
    (list.ownHelpers ? undefined : card?.(schema, localize)) ??
    itemHelpers(schema, localize);

/** Home Assistant's card helpers, as far as the editors ask them. */
interface CardHelpers {
  readonly createCardElement?: (config: LovelaceCardConfig) => HTMLElement;
}

/** Home Assistant's router (`partial-panel-resolver`), as far as its routes go: each panel's tag and its module. */
interface Resolver extends Element {
  readonly routerOptions?: {
    readonly routes?: Readonly<
      Record<string, { readonly tag?: string; readonly load?: () => Promise<unknown> }>
    >;
  };
}

/** How Home Assistant's router loads its dashboards' module (its route for `ha-panel-lovelace`), where it has one. */
const dashboardsModule = (): (() => Promise<unknown>) | undefined =>
  guard('card-helpers', () => {
    const resolver = document
      .querySelector('home-assistant')
      ?.shadowRoot?.querySelector('home-assistant-main')
      ?.shadowRoot?.querySelector<Resolver>('partial-panel-resolver');
    return Object.values(resolver?.routerOptions?.routes ?? {}).find(
      (route) => route.tag === 'ha-panel-lovelace',
    )?.load;
  });

/** Home Assistant's card helpers are to be had (`cardHelpers`): on the window already, or through its router. */
export const cardHelpersReachable = (): boolean =>
  typeof window.loadCardHelpers === 'function' || dashboardsModule() !== undefined;

/**
 * Home Assistant's card helpers, which its dashboards' panel puts on the window as its module loads
 * (`loadCardHelpers`). A page that opened on Fluvy's settings panel (a reload on `/fluvy/dashboard/…`) has not loaded
 * that module yet: it is asked for here as Home Assistant's router asks for it as a dashboard opens (its route for
 * `ha-panel-lovelace`). Where a step of that is not there, there are none, and what is moved by a drag keeps its
 * buttons, a sidebar's lists their YAML field; a step that throws is stepped aside for the session, said once.
 */
export async function cardHelpers(): Promise<CardHelpers | undefined> {
  if (typeof window.loadCardHelpers !== 'function')
    await dashboardsModule()?.().catch((error: unknown) => stepAside('card-helpers', error));
  return (await window.loadCardHelpers?.()) as CardHelpers | undefined;
}

/**
 * `ha-form` and `ha-sortable` belong to Home Assistant's editors (its pickers with them); when a card's editor, or the
 * settings panel's Dashboards tab, opens before they are defined, the entities card's editor (which uses both) pulls
 * them in — through the card helpers, loaded first where the page opened on Fluvy's panel (`cardHelpers`).
 */
export async function ensureEditorElements(): Promise<void> {
  if (customElements.get('ha-form') && customElements.get('ha-sortable')) return;
  try {
    const helpers = await cardHelpers();
    const card = helpers?.createCardElement?.({ type: 'entities', entities: [] });
    await (
      card?.constructor as { getConfigElement?: () => Promise<unknown> } | undefined
    )?.getConfigElement?.();
  } catch {
    /* the wait below is the only requirement */
  }
  await customElements.whenDefined('ha-form');
}

/* ---------- a card's height (1.27, #276, the owner's: `heightField` in form.ts) ---------- */

type GridOptions = Record<string, unknown>;

/** Home Assistant's `layout_options` (before 2024.11) in its `grid_options`' terms, as it reads them: columns of 12. */
const LAYOUT_TO_GRID: Readonly<Record<string, readonly [key: string, times: number]>> = {
  grid_columns: ['columns', 3],
  grid_max_columns: ['max_columns', 3],
  grid_min_columns: ['min_columns', 3],
  grid_rows: ['rows', 1],
  grid_max_rows: ['max_rows', 1],
  grid_min_rows: ['min_rows', 1],
};

/** A card's own grid options as a section reads them: its `grid_options`, else its older `layout_options` moved into them. */
function gridOptionsOf(config: Readonly<Record<string, unknown>>): GridOptions {
  const grid = config['grid_options'];
  if (grid && typeof grid === 'object') return { ...(grid as GridOptions) };
  const layout = config['layout_options'];
  const older = layout && typeof layout === 'object' ? (layout as GridOptions) : {};
  return Object.fromEntries(
    Object.entries(LAYOUT_TO_GRID).flatMap(([from, [to, times]]) => {
      const value = older[from];
      return value === undefined ? [] : [[to, typeof value === 'number' ? value * times : value]];
    }),
  );
}

/** The rows a card is given in a section's grid (`grid_options.rows`): a whole number of them, else none (`auto`). */
export const gridRowsOf = (config: Readonly<Record<string, unknown>>): number | undefined => {
  const rows = gridOptionsOf(config)['rows'];
  return typeof rows === 'number' && Number.isInteger(rows) && rows > 0 ? rows : undefined;
};

/**
 * A card's height as its choice words it: while it is as tall as its row (its `stretch`, else the house's), the rows
 * its cell is given, else its row (`true`); its own (`false`) otherwise — rows written by hand without `stretch` draw it
 * as tall as it is in them, as before.
 */
export function heightOf(config: Readonly<Record<string, unknown>>): string {
  const own = config['stretch'];
  if (!(typeof own === 'boolean' ? own : cardDefaults().stretch)) return 'false';
  const rows = gridRowsOf(config);
  return rows ? String(rows) : 'true';
}

/**
 * A config with the rows of its cell set (`rows`) or taken out (none), its other grid options kept: its older
 * `layout_options` move into its `grid_options` as Home Assistant's Layout tab moves them, and with nothing left in
 * them it has none. A config whose rows are already those is as it was.
 */
function withGridRows(
  config: Readonly<Record<string, unknown>>,
  rows: number | undefined,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...config };
  const grid = gridOptionsOf(config);
  if (grid['rows'] === rows) return next;
  if (rows === undefined) delete grid['rows'];
  else grid['rows'] = rows;
  delete next['layout_options'];
  if (Object.keys(grid).length) next['grid_options'] = grid;
  else delete next['grid_options'];
  return next;
}

/**
 * The config a card's form says, with the height chosen (`word`, its `stretch` as the form holds it) written: untouched,
 * as `held` wrote it; its own takes the cell's rows out and `stretch` with them (`false` where the house's is on, which
 * would stretch it); as tall as its row writes `stretch: true` without rows; a number of rows writes them with
 * `stretch: true`, whatever the house says, so the card fills them where the house's is turned off later. A form that
 * offers no height (`word` not a choice) leaves `value` as it is.
 */
export function foldHeight(
  value: Readonly<Record<string, unknown>>,
  word: unknown,
  held: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...value };
  if (typeof word !== 'string') return next;
  if (word === heightOf(held)) {
    if ('stretch' in held) next['stretch'] = held['stretch'];
    else delete next['stretch'];
    return next;
  }
  const rows = /^\d+$/.test(word) ? Number(word) : undefined;
  if (word === 'false' && !cardDefaults().stretch) delete next['stretch'];
  else next['stretch'] = word !== 'false';
  return withGridRows(next, rows);
}

/** Home Assistant's grid in a section: a row's height and the gap between two, as the page's theme says them. */
function sectionGrid(): { readonly row: number; readonly gap: number } {
  const style = getComputedStyle(document.documentElement);
  // Home Assistant's own where the theme says none (`hui-grid-section`): 56 a row, 8 between two (Fluvy's says 16)
  const read = (name: string, fallback: number): number => {
    const value = parseFloat(style.getPropertyValue(name));
    return Number.isFinite(value) ? value : fallback;
  };
  return {
    row: read('--ha-section-grid-row-height', 56),
    gap: read('--ha-section-grid-row-gap', 8),
  };
}

/** The most rows a card's height offers, past the least that holds it whole where it needs more (never fewer than four). */
const ROWS_MOST = 12;

/**
 * The choices of a card's height for its config (`heightField`): its own, as tall as its row, then the rows of a
 * section that hold the card whole (`tall`: its height, from its config and what the house adds to it, never one its
 * cell would cut) up to twelve, or the least and three more for a card taller than that, each with their height in
 * pixels; the rows its config gives it are offered whatever they are.
 */
export function heightChoices(
  config: Readonly<Record<string, unknown>>,
  tall: number,
): SelectOption[] {
  const { row, gap } = sectionGrid();
  const least = Math.max(1, Math.ceil((tall + gap) / (row + gap)));
  const given = heightOf(config);
  const counts = new Set(
    Array.from({ length: Math.max(ROWS_MOST, least + 3) - least + 1 }, (_, at) => least + at),
  );
  if (/^\d+$/.test(given)) counts.add(Number(given));
  return [
    { value: 'false', label: editorWord('editor.height_own') },
    { value: 'true', label: editorWord('editor.stretch') },
    ...[...counts]
      .sort((a, b) => a - b)
      .map((n) => ({
        value: String(n),
        label: plural(editorLanguage(), 'editor.height_rows', n, { px: n * row + (n - 1) * gap }),
      })),
  ];
}

/**
 * A card's height, which the rows its height offers are read by (`heightChoices`): as the automatic dashboard counts
 * it, with what the house adds to its config (a thermostat's presets and fan speeds: `house-heights.ts`, fetched by the
 * first editor drawn, never by a module that only reads a form), its config's alone until that lands, or where it
 * cannot.
 */
let tallOf: (config: LovelaceCardConfig, hass: HomeAssistant | undefined) => number = (config) =>
  layoutHeightOf(config, 0);
let houseHeights: Promise<unknown> | undefined;
const countedHeights = (): Promise<unknown> =>
  (houseHeights ??= import('../house-heights.js').then(
    ({ houseHeightOf }) => {
      tallOf = (config, hass) => houseHeightOf(config, 0, hass);
    },
    () => undefined,
  ));

/* ---------- pure list operations (tested) ---------- */

export const idKeyOf = (list: RowsListSpec): string => list.idKey ?? 'entity';

/** An item whose first field is an entity picker (its box under a label): the handle and the cross line up with the box. */
const pickedFirst = (list: RowsListSpec): boolean =>
  (list.schema[0]?.selector as { entity?: unknown } | undefined)?.entity !== undefined;

/** Whether a field holds an id: a non-empty text, or a list of them (a source's phases). */
const holdsId = (value: unknown): boolean =>
  (typeof value === 'string' && value !== '') ||
  (Array.isArray(value) && value.some((v) => typeof v === 'string' && v !== ''));

/**
 * A config entry as an item: a bare id becomes `{ [idKey]: id }`; anything without an id — its `idKey` (words, or a
 * figure: a threshold's value), or one of the fields that identify it as well (`also`) — is dropped.
 */
export const toItem = (raw: unknown, idKey: string, also: readonly string[] = []): Item | null => {
  if (typeof raw === 'string') return raw ? { [idKey]: raw } : null;
  if (typeof raw !== 'object' || raw === null) return null;
  const item = raw as Item;
  const id = item[idKey];
  if (typeof id === 'string' || Number.isFinite(id) || also.some((key) => holdsId(item[key])))
    return item;
  return null;
};

/** The choices that say what a card does where its config says nothing, by key. */
const UNSET: Readonly<Record<string, string>> = { ...NUMBER_DEFAULTS, ...TEMPERATURE_DEFAULTS };

/**
 * A number's "Automatic" (`unit`, `decimals`: `NUMBER_DEFAULTS`) or the person's unit of temperatures
 * (`TEMPERATURE_DEFAULTS`): what the card does where its config says nothing, so it is dropped as an empty field is,
 * never written.
 */
export const automatic = (key: string, value: unknown): boolean =>
  Object.hasOwn(UNSET, key) && UNSET[key] === value;

/** An item back to its config entry: empty fields (and a number's Automatic) dropped, an entity with nothing else goes back to its bare id — the config stays as small as the user wrote it. */
export const compact = (item: Item, idKey: string): Entry => {
  const keys = Object.keys(item).filter(
    (key) =>
      item[key] !== undefined &&
      item[key] !== '' &&
      item[key] !== null &&
      !automatic(key, item[key]),
  );
  return keys.length === 1 && keys[0] === idKey && idKey === 'entity'
    ? (item[idKey] as string)
    : Object.fromEntries(keys.map((key) => [key, item[key]]));
};

/**
 * A list inside an item's form: its field's name, the selects of its entries' own fields (`selectsOf`), the field
 * that names an entry (its list's `label_field`: a readout's sensor, a threshold's value), and whether an entry may be
 * without it (that field not required: a room's round of its lights names no entity).
 */
type InnerList = readonly [string, ReadonlyMap<string, readonly unknown[]>, string, boolean];

/**
 * The fields of an item's form that hold a list of their own (a tile's readouts, a row's thresholds), which Home
 * Assistant's list of objects edits entry by entry (`multiple`, with `fields`), through the form's rows.
 */
const innerLists = (schema: readonly HaFormSchemaItem[]): InnerList[] =>
  schema.flatMap((item): InnerList[] => {
    if (item.schema) return innerLists(item.schema);
    const object = item.selector?.['object'] as
      | {
          multiple?: boolean;
          label_field?: string;
          fields?: Readonly<Record<string, HaFormSchemaItem>>;
        }
      | undefined;
    const id = object?.label_field ?? 'entity';
    return object?.multiple && object.fields
      ? [
          [
            item.name,
            selectsOf(Object.entries(object.fields).map(([name, field]) => ({ ...field, name }))),
            id,
            object.fields[id]?.required === false,
          ],
        ]
      : [];
  });

/** Each list's inner lists, read once. */
const inner = new WeakMap<RowsListSpec, readonly InnerList[]>();

/**
 * An item with every list inside it (`innerLists`) taken through `each`, entry by entry with its fields' selects, an
 * entry it gives up left out; the item itself where it holds none.
 */
const withInner = (
  item: Item,
  list: RowsListSpec,
  each: (
    entry: unknown,
    selects: ReadonlyMap<string, readonly unknown[]>,
    idKey: string,
    optional: boolean,
  ) => unknown,
): Item => {
  let lists = inner.get(list);
  if (!lists) inner.set(list, (lists = innerLists(list.schema)));
  const held = lists.filter(([name]) => Array.isArray(item[name]));
  return held.length
    ? {
        ...item,
        ...Object.fromEntries(
          held.map(([name, selects, idKey, optional]) => [
            name,
            (item[name] as unknown[])
              .map((entry) => each(entry, selects, idKey, optional))
              .filter((entry) => entry !== null),
          ]),
        ),
      }
    : item;
};

/**
 * A section or a divider among a list's entries as the editor's item, in the words Home Assistant's entities card
 * writes them (`type`): a section with its label and whether a hairline stands over it — one without a label yet is
 * kept, to be given one — and a divider, which has nothing to say.
 */
const sectionItem = (raw: unknown): Item | null => {
  const section = sectionOf(raw);
  if (!section) return null;
  return (raw as Item)['type'] === 'divider'
    ? { type: 'divider' }
    : { type: 'section', label: section.label, line: section.line };
};

/** Whether an item of a list that takes sections is one: a section or a divider, which names no entity. */
export const isSection = (item: Item, list: RowsListSpec): boolean =>
  Boolean(list.sections) &&
  typeof item[idKeyOf(list)] !== 'string' &&
  (item['type'] === 'section' || item['type'] === 'divider');

/**
 * A config entry as the list's item: the list's own reading, else the id rule, else a section where it takes them. A
 * list inside it (a tile's readouts) holds items too, a bare id among them an item of its own, an entry without one
 * where its list names none it must have, and a number its YAML holds as its select's word (`decimals: 2`), as an
 * item's own are.
 */
export const itemOf = (raw: unknown, list: RowsListSpec): Item | null => {
  const item = list.read
    ? list.read(raw)
    : (toItem(raw, idKeyOf(list), list.also) ?? (list.sections ? sectionItem(raw) : null));
  return (
    item &&
    withInner(item, list, (entry, selects, idKey, optional) => {
      const own =
        toItem(entry, idKey) ??
        (optional && typeof entry === 'object' && entry !== null ? (entry as Item) : null);
      return own && worded(own, selects);
    })
  );
};

/**
 * An item back as the list's config entry: the list's own writing, else `compact`, each entry of a list inside it
 * likewise (a sensor alone goes back to its id); a section keeps its kind, its label and its hairline where it has
 * them.
 */
export const entryOf = (item: Item, list: RowsListSpec): Entry | null =>
  list.write
    ? list.write(item)
    : isSection(item, list)
      ? {
          type: item['type'],
          ...(item['label'] ? { label: item['label'] } : {}),
          ...(item['line'] === true ? { line: true } : {}),
        }
      : compact(
          withInner(item, list, (entry, _selects, idKey) =>
            typeof entry === 'object' && entry !== null ? compact(entry as Item, idKey) : entry,
          ),
          idKeyOf(list),
        );

/**
 * The items of a list as the editor shows them: under `key`, else under the alias; and, when the config names
 * neither, `fallback` — what the card does then, shown as rows and written only once the list is touched. A list
 * the config names empty is empty: `colors: []` shows no row.
 */
export const itemsOf = (
  config: LovelaceCardConfig | undefined,
  list: RowsListSpec,
  fallback?: readonly unknown[],
): Item[] => {
  const own = config?.[list.key];
  const raw = Array.isArray(own) && own.length ? own : list.alias ? config?.[list.alias] : own;
  const absent = own === undefined && (!list.alias || config?.[list.alias] === undefined);
  const entries = Array.isArray(raw) ? raw : absent ? (fallback ?? []) : [];
  return entries.map((entry) => itemOf(entry, list)).filter((item): item is Item => item !== null);
};

/** The config with one list replaced: written under the list's own key, the alias (if any) dropped so the card reads one list. */
export const withList = (
  config: LovelaceCardConfig,
  list: RowsListSpec,
  entries: readonly Entry[],
): LovelaceCardConfig => {
  const next: LovelaceCardConfig = { ...config, [list.key]: [...entries] } as LovelaceCardConfig;
  if (list.alias && list.alias !== list.key) delete next[list.alias];
  return next;
};

/** The fields of a schema whose selector is a select, through its rows, each with the values it offers: words. */
const selectsOf = (schema: readonly HaFormSchemaItem[]): Map<string, readonly unknown[]> =>
  new Map(
    schema.flatMap((item): Array<[string, readonly unknown[]]> => {
      if (holdsOwn(item)) return [];
      if (item.schema) return [...selectsOf(item.schema)];
      const select = item.selector?.['select'] as { options?: readonly unknown[] } | undefined;
      return select
        ? [[item.name, (select.options ?? []).map((o) => (o as { value?: unknown })?.value ?? o)]]
        : [];
    }),
  );

/**
 * A value as a select that offers `offered` words it: a number the YAML holds (`decimals: 2`, `columns: 2`) as "2", a
 * toggle among the select's own choices (a light card's `show_brightness: false`, #124) as "false", and a toggle the
 * select grew out of (1.10's `show_grid: true`) as what it meant — on its Automatic, off its None.
 */
const wordOf = (value: unknown, offered: readonly unknown[] | undefined): unknown => {
  if (offered && typeof value === 'number') return String(value);
  if (typeof value === 'boolean' && offered?.includes(String(value))) return String(value);
  if (offered?.includes('auto') && offered.includes('none') && typeof value === 'boolean')
    return value ? 'auto' : 'none';
  return value;
};

/** A form's values as its selects word them (`wordOf`). */
const worded = (
  entries: Readonly<Record<string, unknown>>,
  selects: ReadonlyMap<string, readonly unknown[]>,
): Readonly<Record<string, unknown>> =>
  Object.fromEntries(
    Object.entries(entries).map(([key, value]) => [key, wordOf(value, selects.get(key))]),
  );

/**
 * The form's value with a toggle's words (`wordOf`) back as the toggle the config holds, and a select's own "true" and
 * "false" as the toggle they say: nothing is rewritten that the person did not pick.
 */
const unworded = (
  value: Readonly<Record<string, unknown>>,
  held: Readonly<Record<string, unknown>>,
  selects: ReadonlyMap<string, readonly unknown[]>,
): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(value).map(([key, entry]) => {
      const offered = selects.get(key);
      return [
        key,
        typeof held[key] === 'boolean' && entry === wordOf(held[key], offered)
          ? held[key]
          : (entry === 'true' || entry === 'false') && offered?.includes(entry)
            ? entry === 'true'
            : entry,
      ];
    }),
  );

const sameValue = (a: unknown, b: unknown): boolean =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * The form's value with each group that holds its fields under a key of its own (`holdsOwn`: a card's colours by state)
 * holding those chosen alone: a field cleared leaves it, and a group of none leaves the config, as a cleared field does.
 */
const chosenOf = (
  value: Readonly<Record<string, unknown>>,
  schema: readonly HaFormSchemaItem[],
): Readonly<Record<string, unknown>> => {
  const next = { ...value };
  const visit = (items: readonly HaFormSchemaItem[]): void => {
    for (const item of items) {
      const held = next[item.name];
      if (!holdsOwn(item)) visit(item.schema ?? []);
      else if (held && typeof held === 'object') {
        const chosen = Object.entries(held).filter(
          ([, entry]) => entry !== undefined && entry !== '',
        );
        if (chosen.length) next[item.name] = Object.fromEntries(chosen);
        else delete next[item.name];
      }
    }
  };
  visit(schema);
  return next;
};

/**
 * The form's value as config: a default the user left as it was stays out of the config (it was only shown), and a
 * number's Automatic chosen after a value takes the key out, as a cleared field does.
 */
export const withoutUntouchedDefaults = (
  value: Readonly<Record<string, unknown>>,
  config: LovelaceCardConfig,
  defaults: Readonly<Record<string, unknown>>,
): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(value).filter(
      ([key, entry]) =>
        !automatic(key, entry) &&
        (key in config || !(key in defaults) || !sameValue(entry, defaults[key])),
    ),
  );

/** `entries` with the one at `from` moved to `to`. */
export const moved = <T>(entries: readonly T[], from: number, to: number): T[] => {
  const next = [...entries];
  const [entry] = next.splice(from, 1);
  if (entry !== undefined) next.splice(to, 0, entry);
  return next;
};

const DRAG_HANDLE =
  'M7,19V17H9V19H7M11,19V17H13V19H11M15,19V17H17V19H15M7,15V13H9V15H7M11,15V13H13V15H11M15,15V13H17V15H15M7,11V9H9V11H7M11,11V9H13V11H11M15,11V9H17V11H15M7,7V5H9V7H7M11,7V5H13V7H11M15,7V5H17V7H15Z';

/**
 * The visual editor of the cards whose list items carry options (a bar's tone, a tile's name): one
 * `ha-form` for the card's own fields, one per item with a drag handle to reorder and a cross to
 * remove it, and a picker to add the next. Home Assistant's form editor can only hold ids in a list;
 * this one keeps every option editable.
 */
export class FluvyRowsEditor extends LitElement {
  static override properties = {
    hass: { attribute: false },
    config: { state: true },
    spec: { attribute: false },
    ready: { state: true },
  };

  static override styles = css`
    :host {
      display: block;
    }
    .list {
      margin-top: 24px;
    }
    /* a list's name in the primary ink, as the panels' headers are: the Add under it is the secondary caption */
    .list__title {
      margin: 0 0 8px;
      font-size: 14px;
      font-weight: 500;
      color: var(--primary-text-color);
    }
    /* what a list is for, under its title: Home Assistant's helper text */
    .list__helper {
      margin: -4px 0 8px;
      font-size: 12px;
      line-height: 16px;
      color: var(--secondary-text-color);
    }
    /* the card's own fields a list draws over its items */
    .list__fields {
      display: block;
      margin-bottom: 8px;
    }
    /* an item is a panel (the 16 of an inner tile) round its fields: the handle and the remove button on the first
       field's box — a plain field's 56, or an entity picker's box under its label (24) */
    .item {
      display: flex;
      align-items: flex-start;
      gap: 4px;
      padding: 12px 12px 12px 0;
      margin-bottom: 8px;
      border-radius: var(--fluvy-radius-lg);
      background: var(--card-background-color);
      box-shadow: inset 0 0 0 1px var(--divider-color);
    }
    .item__fields {
      flex: 1;
      min-width: 0;
    }
    .item__fields summary {
      line-height: 56px;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      cursor: pointer;
    }
    .item ha-form {
      flex: 1 1 auto;
      min-width: 0;
    }
    .item ha-icon-button {
      flex: 0 0 auto;
      margin-top: 4px;
      color: var(--secondary-text-color);
    }
    /* an item's mark (a platform's logo): the cards' 44 circle on the page's ground, beside the form */
    .item__icon {
      flex: 0 0 auto;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      margin: 6px 4px 0 0;
      border-radius: 50%;
      background: var(--secondary-background-color);
      color: var(--primary-text-color);
    }
    .item__icon svg {
      width: 20px;
      height: 20px;
    }
    .handle {
      flex: 0 0 auto;
      display: grid;
      place-items: center;
      width: 40px;
      height: 48px;
      margin-top: 4px;
      color: var(--secondary-text-color);
      cursor: grab;
      touch-action: none;
    }
    .handle:active {
      cursor: grabbing;
    }
    .item--entity .handle,
    .item--entity > ha-icon-button {
      margin-top: 28px;
    }
    .add {
      margin-top: 8px;
    }
    /* a divider has nothing to edit: its word, and the hairline it draws, between the handle and the cross */
    .item__divider {
      flex: 1 1 auto;
      display: flex;
      align-items: center;
      gap: 12px;
      height: 56px;
      font-size: 14px;
      color: var(--secondary-text-color);
    }
    .item__divider::after {
      content: '';
      flex: 1 1 auto;
      height: 1px;
      background: var(--divider-color);
    }
    /* what the list takes besides its rows: quiet buttons under the picker */
    .more {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 8px;
    }
    .more button {
      height: 36px;
      padding: 0 16px;
      border: 1px solid var(--divider-color);
      border-radius: 18px;
      background: none;
      color: var(--primary-color);
      font: inherit;
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
    }
    .wait {
      height: 44px;
      border-radius: var(--fluvy-radius-control);
      background: var(--divider-color);
      opacity: 0.4;
    }
  `;

  declare hass?: HomeAssistant;
  declare config: LovelaceCardConfig | undefined;
  declare spec: RowsEditorSpec | undefined;
  declare ready: boolean;

  /**
   * The add-picker's schema per list, with the house's options and the entities it offers: kept while they are the
   * same, so its `ha-form` is not handed a new schema on every render.
   */
  private readonly pickers = new WeakMap<
    RowsListSpec,
    {
      readonly key: string;
      readonly own: HaFormSchemaItem | undefined;
      readonly schema: readonly HaFormSchemaItem[];
    }
  >();
  /** Each list's switch that offers the house's entities again (`own`): one field, named by the list. */
  private readonly ownSwitches = new WeakMap<RowsListSpec, readonly HaFormSchemaItem[]>();
  /** The lists whose switch offers the house's entities again, over those the card names whose they are. */
  private readonly everywhere = new Set<string>();
  /** The lists whose marks' chunk has been asked for (`ready`). */
  private readonly readied = new Set<string>();
  /** The words of each list's item forms, and the helpers under them: built once per list, for the same reason. */
  private readonly labelers = new WeakMap<RowsListSpec, Labeler>();
  /** The card's form as it stands (the fields that can act, the house's options), kept while it is the same, likewise. */
  private chosen:
    { readonly key: string; readonly schema: readonly HaFormSchemaItem[] } | undefined;
  /** The card's fields each list's section draws, those that can act, kept while they are the same, likewise. */
  private readonly drawn = new WeakMap<
    RowsListSpec,
    { readonly key: string; readonly schema: readonly HaFormSchemaItem[] }
  >();
  /** Each list's item forms with the house's options in them, by the form the list says an item shows, then by the options. */
  private readonly itemForms = new WeakMap<
    readonly HaFormSchemaItem[],
    Map<string, readonly HaFormSchemaItem[]>
  >();

  constructor() {
    super();
    this.ready = false;
  }

  /** The config as the card reads it: an older name shows in its newer field, and leaves the config once anything is saved. */
  setConfig(config: LovelaceCardConfig): void {
    this.config = normaliseConfig(config, ...(this.spec?.aliases ?? []));
  }

  override connectedCallback(): void {
    super.connectedCallback();
    void ensureEditorElements().then(() => {
      this.ready = true;
    });
    // the rows a card's height offers, counted with the house once its heights land
    void countedHeights().then(() => this.requestUpdate());
  }

  private t(key: MessageKey): string {
    return localize(this.hass, key);
  }

  /** What the card does when the config names no list: its default under the list's key, shown as rows until the list is touched. */
  private fallback(list: RowsListSpec): readonly unknown[] | undefined {
    const value = this.defaults()[list.key];
    return Array.isArray(value) ? value : undefined;
  }

  private items(list: RowsListSpec): Item[] {
    return itemsOf(this.config, list, this.fallback(list));
  }

  private written(list: RowsListSpec): Entry[] {
    return this.items(list)
      .map((item) => entryOf(item, list))
      .filter((entry): entry is Entry => entry !== null);
  }

  /** The config as the editor now has it, said to Home Assistant; an editor built on this one says its own part so. */
  protected commit(next: LovelaceCardConfig): void {
    this.config = next;
    fireEvent(this, 'config-changed', { config: next });
  }

  private defaults(): Readonly<Record<string, unknown>> {
    return this.config && this.spec?.defaults ? this.spec.defaults(this.config, this.hass) : {};
  }

  /**
   * The card's form as it stands: the fields that can act on the card (`asked`, the whole config over the defaults,
   * its lists too — a hidden one keeps its value, which `ha-form` hands back with every change), its selects offering
   * what the house has (`choices`) where the card says so.
   */
  private schema(
    spec: RowsEditorSpec,
    asked: Readonly<Record<string, unknown>>,
    choices: Choices,
  ): readonly HaFormSchemaItem[] {
    const shown = visibleFields(spec.schema, asked, this.hass);
    const stands = standsOf(shown, asked, this.hass);
    // the fields whole, not their names: two fields of one name take turns (a week's first day and a month's)
    const key = JSON.stringify([choices, shown, stands]);
    if (this.chosen?.key !== key)
      this.chosen = { key, schema: withConditions(withChoices(shown, choices), stands) };
    return this.chosen.schema;
  }

  /**
   * The card's fields a list's section draws over its items, those that can act (`asked`): the same array while they
   * are.
   */
  private head(
    list: RowsListSpec,
    asked: Readonly<Record<string, unknown>>,
  ): readonly HaFormSchemaItem[] {
    const shown = visibleFields(this.spec?.heads?.[list.key] ?? [], asked, this.hass);
    const stands = standsOf(shown, asked, this.hass);
    const key = JSON.stringify([shown, stands]);
    const kept = this.drawn.get(list);
    if (kept?.key === key) return kept.schema;
    const schema = withConditions(shown, stands);
    this.drawn.set(list, { key, schema });
    return schema;
  }

  /**
   * An item's form: what its list says the item shows (asked of the item and the card's form), its selects offering
   * what the house has where the card says so (`choices`: a row's `since` from the house's timestamp sensors), or
   * where the list asks the item (a legend entry's units), its condition as it stands (a row's `show_when`) — the
   * same array for the same answer, whichever item asks.
   */
  private itemSchema(
    list: RowsListSpec,
    item: Item,
    card: Readonly<Record<string, unknown>>,
    choices: Choices,
    key: string,
    scope: readonly string[] | undefined,
  ): readonly HaFormSchemaItem[] {
    const own = list.schemaOf?.(item, card, this.hass) ?? list.schema;
    const asked = list.choices?.(item as LovelaceCardConfig, this.hass);
    const stands = standsOf(own, item, this.hass, card);
    const answer = `${asked ? JSON.stringify(asked) : key}${scope ? JSON.stringify(scope) : ''}${JSON.stringify(stands)}`;
    const forms = this.itemForms.get(own) ?? new Map<string, readonly HaFormSchemaItem[]>();
    this.itemForms.set(own, forms);
    const kept = forms.get(answer);
    if (kept) return kept;
    const schema = withEntities(withConditions(withChoices(own, asked ?? choices), stands), scope);
    forms.set(answer, schema);
    return schema;
  }

  /**
   * The entities a list's entity fields offer: those its card names whose they are (`own`, an appliance's device's)
   * with what its items name already, while its switch is on; none, and they offer the house's.
   */
  private scope(
    list: RowsListSpec,
    items: readonly Item[],
    own: readonly string[],
  ): readonly string[] | undefined {
    if (!own.length || this.everywhere.has(list.key)) return undefined;
    const fields = entityFields(list.schema);
    const named = items.flatMap((item) =>
      fields.map((name) => item[name]).filter((id): id is string => typeof id === 'string'),
    );
    return [...new Set([...own, ...named])];
  }

  /**
   * The card's form (and the fields a list's section draws of it) edits everything but the lists: its value is the
   * whole of that part (a cleared field is absent from it).
   */
  private onCard(event: CustomEvent<{ value: Record<string, unknown> }>): void {
    event.stopPropagation();
    const config = this.config;
    if (!config) return;
    const lists = Object.fromEntries(
      (this.spec?.lists ?? [])
        .flatMap((list) => [list.key, list.alias])
        .filter((key): key is string => Boolean(key) && config[key as string] !== undefined)
        .map((key) => [key, config[key]]),
    );
    const fields = cardFields(this.spec);
    const own = withoutUntouchedDefaults(
      unworded(
        foldConditions(chosenOf(event.detail.value, fields), config, conditionsOf(fields)),
        config,
        selectsOf(fields),
      ),
      config,
      this.defaults(),
    );
    // the height chosen, as its keys hold it (`stretch` and Home Assistant's rows)
    const sized = foldHeight(own, event.detail.value['stretch'], config);
    this.commit({ ...sized, ...lists, type: config.type } as LovelaceCardConfig);
  }

  private onItem(list: RowsListSpec, index: number, event: CustomEvent<{ value: Item }>): void {
    event.stopPropagation();
    if (!this.config) return;
    const entries = this.written(list);
    // a toggle among an item's select's own choices goes back as the toggle, as the card's form writes its own, and a
    // row's condition as its config holds it, on the card's that it may keep to; a section has none; a group of its
    // own (a series' colours by state) holds what was chosen in it alone
    const held = this.items(list)[index] ?? {};
    const own = list.schemaOf?.(held, this.config, this.hass) ?? list.schema;
    const entry = entryOf(
      foldConditions(
        unworded(chosenOf(event.detail.value, own), held, selectsOf(list.schema)),
        held,
        isSection(held, list) ? [] : conditionsOf(list.schema),
        this.config,
      ),
      list,
    );
    // an item that says nothing any more (its id cleared) leaves the list
    if (entry === null) entries.splice(index, 1);
    else entries[index] = entry;
    this.commit(withList(this.config, list, entries));
  }

  private readonly expanded = new Map<string, boolean[]>();

  private onAdd(list: RowsListSpec, event: CustomEvent<{ value: Item }>): void {
    event.stopPropagation();
    const idKey = idKeyOf(list);
    const id = event.detail.value[idKey];
    if (!this.config || typeof id !== 'string' || !id) return;
    const entry = entryOf(
      (idKey === 'entity' ? list.picked?.(id) : undefined) ?? { [idKey]: id },
      list,
    );
    if (entry === null) return;
    if (list.foldable) this.expanded.get(list.key)![this.written(list).length] = true;
    this.commit(withList(this.config, list, [...this.written(list), entry]));
    this.requestUpdate(); // the picker goes back to empty
  }

  private onMove(
    list: RowsListSpec,
    event: CustomEvent<{ oldIndex: number; newIndex: number }>,
  ): void {
    event.stopPropagation();
    if (!this.config) return;
    const open = this.expanded.get(list.key);
    if (open)
      this.expanded.set(list.key, moved(open, event.detail.oldIndex, event.detail.newIndex));
    this.commit(
      withList(
        this.config,
        list,
        moved(this.written(list), event.detail.oldIndex, event.detail.newIndex),
      ),
    );
  }

  private removeItem(list: RowsListSpec, index: number): void {
    this.expanded.get(list.key)?.splice(index, 1);
    if (!this.config) return;
    this.commit(
      withList(
        this.config,
        list,
        this.written(list).filter((_, i) => i !== index),
      ),
    );
  }

  /**
   * The add-picker: the list's own (by what the card's form holds, where it says), else an entity's or a text's, with
   * the house's options and the entities offered.
   */
  private picker(
    list: RowsListSpec,
    choices: Choices,
    key: string,
    scope: readonly string[] | undefined,
    card: Readonly<Record<string, unknown>>,
  ): readonly HaFormSchemaItem[] {
    const own = list.pickerOf?.(card) ?? list.picker;
    const answer = `${key}${scope ? JSON.stringify(scope) : ''}`;
    const kept = this.pickers.get(list);
    if (kept?.key === answer && kept.own === own) return kept.schema;
    const idKey = idKeyOf(list);
    const domains =
      list.domains ??
      (list.schema[0]?.selector as { entity?: { domain?: string[] } } | undefined)?.entity?.domain;
    const field: HaFormSchemaItem =
      own ??
      (idKey === 'entity'
        ? { name: 'entity', selector: { entity: domains ? { domain: [...domains] } : {} } }
        : { name: idKey, selector: { text: {} } });
    const schema = withEntities(withChoices([field], choices), scope);
    this.pickers.set(list, { key: answer, own, schema });
    return schema;
  }

  private ownSwitch(list: RowsListSpec): readonly HaFormSchemaItem[] {
    let schema = this.ownSwitches.get(list);
    if (!schema) {
      schema = [{ name: list.key, selector: { boolean: {} } }];
      this.ownSwitches.set(list, schema);
    }
    return schema;
  }

  /** A list's switch says its own word. */
  private readonly ownLabel: Labeler = (schema) => {
    const own = this.spec?.lists.find((list) => list.key === schema.name)?.own;
    return own ? this.t(own.label) : undefined;
  };

  /** The switch turned: the list's entity fields offer its own entities, or the house's. */
  private onOwn(list: RowsListSpec, event: CustomEvent<{ value: Item }>): void {
    event.stopPropagation();
    if (event.detail.value[list.key] === false) this.everywhere.add(list.key);
    else this.everywhere.delete(list.key);
    this.requestUpdate();
  }

  private readonly addLabel: Labeler = () => this.t('editor.add');

  /**
   * Home Assistant's own words, as the editor's labelers and helpers are told them (a state's, for its colour): its form
   * hands a labeler the field's data second and a helper nothing, never a localize.
   */
  private readonly localize = (key: string): string => this.hass?.localize?.(key) ?? '';

  /** The card's own fields are named by the card, told Home Assistant's own words. */
  private readonly cardLabel: Labeler = (schema) => this.spec?.computeLabel(schema, this.localize);

  /** A section or a divider joins the list's end, to be dragged where it belongs. */
  private addSection(list: RowsListSpec, type: 'section' | 'divider'): void {
    if (!this.config) return;
    this.commit(withList(this.config, list, [...this.written(list), { type }]));
  }

  /**
   * An item's field is named by its list, else by the card, else by the shared item words, told Home Assistant's own
   * words as `cardLabel` is.
   */
  private labeler(list: RowsListSpec): Labeler {
    let labeler = this.labelers.get(list);
    if (!labeler) {
      const own = this.spec?.computeLabel;
      labeler = (schema) =>
        list.computeLabel?.(schema, this.localize) ??
        own?.(schema, this.localize) ??
        itemLabels(schema, this.localize);
      this.labelers.set(list, labeler);
    }
    return labeler;
  }

  /** What is said under an item's field (`itemHelper`), told Home Assistant's own words as its labels are. */
  private helper(list: RowsListSpec, item: Item): Labeler {
    const helps = itemHelper(list, this.spec?.computeHelper, item, this.hass);
    return (schema) => helps(schema, this.localize);
  }

  /**
   * A list's section: its title, the card's fields it draws (`card`: its form's data, what can act, its helpers), its
   * items, its picker.
   */
  private renderList(
    list: RowsListSpec,
    choices: Choices,
    key: string,
    card: CardForm,
  ): TemplateResult {
    const items = this.items(list);
    const open = this.expanded.get(list.key) ?? [];
    if (list.foldable) {
      while (open.length < items.length) open.push(false);
      open.length = items.length;
      this.expanded.set(list.key, open);
    }
    const head = this.head(list, card.asked);
    const own = list.own && this.config ? list.own.entities(this.config, this.hass) : [];
    const scope = this.scope(list, items, own);
    // the marks' chunk, asked for once: the list draws them as it lands
    if (list.ready && !this.readied.has(list.key)) {
      this.readied.add(list.key);
      void list.ready().then(() => this.requestUpdate());
    }
    return html`<div class="list">
      <p class="list__title">${this.t(list.title)}</p>
      ${list.helper ? html`<p class="list__helper">${this.t(list.helper)}</p>` : nothing}
      ${
        head.length
          ? html`<ha-form
              class="list__fields"
              .hass=${this.hass}
              .data=${card.data}
              .schema=${head}
              .computeLabel=${this.cardLabel}
              .computeHelper=${card.helper}
              @value-changed=${this.onCard}
            ></ha-form>`
          : nothing
      }
      ${
        own.length
          ? html`<ha-form
              class="list__fields"
              .hass=${this.hass}
              .data=${{ [list.key]: !this.everywhere.has(list.key) }}
              .schema=${this.ownSwitch(list)}
              .computeLabel=${this.ownLabel}
              @value-changed=${(event: CustomEvent<{ value: Item }>) => this.onOwn(list, event)}
            ></ha-form>`
          : nothing
      }
      <ha-sortable
        handle-selector=".handle"
        @item-moved=${(event: CustomEvent<{ oldIndex: number; newIndex: number }>) => this.onMove(list, event)}
      >
        <div class="items">
          ${items.map((item, index) => {
            // a section is its label and its hairline, a divider its word alone: neither a row's form
            const section = isSection(item, list);
            const divider = section && item['type'] === 'divider';
            const schema = section
              ? list.sections === 'labels'
                ? LABEL_FORM
                : SECTION_FORM
              : this.itemSchema(list, item, card.asked, choices, key, scope);
            const form = html`<ha-form
              .hass=${this.hass}
              .data=${worded(unfoldConditions(item, section ? [] : conditionsOf(list.schema), card.asked), selectsOf(schema))}
              .schema=${schema}
              .computeLabel=${section ? sectionLabels.computeLabel : this.labeler(list)}
              .computeHelper=${this.helper(list, item)}
              @value-changed=${(event: CustomEvent<{ value: Item }>) => this.onItem(list, index, event)}
            ></ha-form>`;
            // an item's selects read a number its YAML holds as their word, as the card's form does (`decimals: 2`)
            return html`<div class="item ${pickedFirst(list) && !section ? 'item--entity' : ''}">
              <div class="handle" aria-hidden="true">
                <ha-svg-icon .path=${DRAG_HANDLE}></ha-svg-icon>
              </div>
              ${list.rowIcon && !section ? html`<span class="item__icon" aria-hidden="true">${icon(list.rowIcon(item), 'grid')}</span>` : nothing}
              ${
                divider
                  ? html`<span class="item__divider">${this.t('editor.divider')}</span>`
                  : list.foldable
                    ? html`<details
                        class="item__fields"
                        .open=${live(open[index] ?? false)}
                        @toggle=${(event: Event) => {
                          open[index] = (event.currentTarget as HTMLDetailsElement).open;
                        }}
                      >
                        <summary>${item[idKeyOf(list)] ?? item['entity'] ?? index + 1}</summary>
                        ${form}
                      </details>`
                    : form
              }
              <ha-icon-button
                .label=${this.t('editor.remove')}
                @click=${() => this.removeItem(list, index)}
                ><ha-icon icon="mdi:close"></ha-icon
              ></ha-icon-button>
            </div>`;
          })}
        </div>
      </ha-sortable>
      <div class="add">
        <ha-form
          .hass=${this.hass}
          .data=${{}}
          .schema=${this.picker(list, choices, key, scope, card.asked)}
          .computeLabel=${this.addLabel}
          @value-changed=${(event: CustomEvent<{ value: Item }>) => this.onAdd(list, event)}
        ></ha-form>
      </div>
      ${
        list.sections
          ? html`<div class="more">
              <button type="button" @click=${() => this.addSection(list, 'section')}>
                ${this.t('editor.add_section')}
              </button>
              ${
                list.sections === 'labels'
                  ? nothing
                  : html`<button type="button" @click=${() => this.addSection(list, 'divider')}>
                      ${this.t('editor.add_divider')}
                    </button>`
              }
            </div>`
          : nothing
      }
    </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const spec = this.spec;
    if (!spec || !this.config) return nothing;
    if (!this.ready) return html`<div class="wait"></div>`;
    // the card's form holds everything but the lists: neither the config's nor a default under a list's key
    const withoutLists = (
      entries: Readonly<Record<string, unknown>>,
    ): Readonly<Record<string, unknown>> =>
      Object.fromEntries(
        Object.entries(entries).filter(
          ([key]) => !spec.lists.some((list) => list.key === key || list.alias === key),
        ),
      );
    const defaults = this.defaults();
    const fields = cardFields(spec);
    // a card's height is one choice of its `stretch` and Home Assistant's rows (`heightOf`)
    const height = offersHeight(fields);
    const data = {
      ...unfoldConditions(
        worded({ ...withoutLists(defaults), ...withoutLists(this.config) }, selectsOf(fields)),
        conditionsOf(fields),
      ),
      ...(height ? { stretch: heightOf(this.config) } : {}),
    };
    // what can act is asked of the whole card, its lists too (a camera of the list asked live)
    const asked = { ...defaults, ...this.config };
    // the house's options for the selects, asked once for the card's form and for its lists' items; the rows a card's
    // height offers, by what it holds
    const choices = {
      ...(height ? { stretch: heightChoices(this.config, tallOf(this.config, this.hass)) } : {}),
      ...spec.choices?.(this.config, this.hass),
    };
    const key = JSON.stringify(choices);
    // the card's helpers are told Home Assistant's words, what the form shows and the house (one that reads the sensor
    // picked); a field with a word of its own says it where the card says nothing
    const own = spec.computeHelper;
    const helper: Labeler = (schema) =>
      own?.(schema, this.localize, data, this.hass) ?? ownHelper(schema);
    return html`
      <ha-form
        .hass=${this.hass}
        .data=${data}
        .schema=${this.schema(spec, asked, choices)}
        .computeLabel=${this.cardLabel}
        .computeHelper=${helper}
        @value-changed=${this.onCard}
      ></ha-form>
      ${spec.lists
        .filter((list) => list.when?.(asked, this.hass) ?? true)
        .map((list) => this.renderList(list, choices, key, { data, asked, helper }))}
    `;
  }
}

/** `static getConfigElement()` of a card: the rows editor set up for that card. */
export function rowsEditor(spec: RowsEditorSpec): HTMLElement {
  const element = document.createElement('fluvy-rows-editor') as FluvyRowsEditor;
  element.spec = spec;
  return element;
}

/** The fields of a schema with these names, through its rows. */
const fieldsNamed = (
  schema: readonly HaFormSchemaItem[],
  names: ReadonlySet<string>,
): HaFormSchemaItem[] =>
  schema.flatMap((item) =>
    item.schema ? fieldsNamed(item.schema, names) : names.has(item.name) ? [item] : [],
  );

/**
 * The list fields, and those their sections draw, taken out of a card's form: the editor draws those itself (and
 * Customise a list of an automatic dashboard's card, #170).
 */
export function withoutLists(
  schema: readonly HaFormSchemaItem[],
  keys: ReadonlySet<string>,
): HaFormSchemaItem[] {
  return schema.flatMap((item) => {
    if (keys.has(item.name)) return [];
    if (item.schema) {
      const inner = withoutLists(item.schema, keys);
      return inner.length ? [{ ...item, schema: inner }] : [];
    }
    return [item];
  });
}

/**
 * What an editor shows where a card's config says nothing: the card's own defaults, and what every card that offers
 * them does — on a card with a head (`show_icon`), the circle that shows by itself (`auto`), its own badge shown
 * (`show_badge`), and a name on one line (`name_lines`, a small tile's too); on a card of a list
 * (`hide_empty`), a list that stays in sight while it is empty, its items by Home Assistant's names where it may name
 * them otherwise (`names`); on a card that can draw a temperature (`temperature_unit`), the person's unit; on a card
 * with a surface (`card_opacity`), the house's opacity, border, blur and height
 * (`stretch`) for every card (the blur as it falls at the card's opacity: none at 0 %); on a card with a colour
 * (`exact_colors`), whether the house wears its colours as named; on a card of entities (`unavailable`), how the house
 * draws every card out of reach; on a card with a slider (`slider_style`), the house's style and the words under it;
 * on a card with a reading (`reading_style`, 1.27), the house's way to draw one, and its scale (`reading_scale`, where
 * it has one) said under it; on a device card (`tint_style`), when the house's devices
 * show their state's colour, and as what.
 */
export function editorDefaults(
  form: LovelaceConfigForm,
  defaults?: EditorDefaults,
): EditorDefaults | undefined {
  const shows = (name: string, schema: readonly HaFormSchemaItem[] = form.schema): boolean =>
    schema.some((item) => item.name === name || shows(name, item.schema ?? []));
  const shared = {
    ...(shows('show_icon') ? { show_icon: 'auto' } : {}),
    ...(shows('show_badge') ? { show_badge: true } : {}),
    ...(shows('name_lines') ? { name_lines: '1' } : {}),
    ...(shows('hide_empty') ? { hide_empty: false } : {}),
    ...(shows('names') ? { names: 'full' } : {}),
    ...(shows('temperature_unit') ? TEMPERATURE_DEFAULTS : {}),
  };
  // the house's opacity and border, its colours as named, its look out of reach and its sliders' words as they are when
  // the editor asks (the panel may change them meanwhile)
  const surface = shows('card_opacity');
  const exact = shows('exact_colors');
  const away = shows('unavailable');
  const sliders = shows('slider_style');
  const readings = shows('reading_style');
  const scales = shows('reading_scale');
  const tints = shows('tint_style');
  return Object.keys(shared).length || surface || exact || away || sliders || readings || tints
    ? (config, hass) => ({
        ...shared,
        ...(surface
          ? {
              card_opacity: cardDefaults().opacity,
              card_border: cardDefaults().border,
              card_blur: cardBlur(config),
              stretch: cardDefaults().stretch,
            }
          : {}),
        ...(exact ? { exact_colors: exactDefault() } : {}),
        ...(away ? { unavailable: cardDefaults().unavailable } : {}),
        ...(sliders ? { slider_style: 'house', slider_words: sliderDefaults().words } : {}),
        ...(readings ? { reading_style: 'house' } : {}),
        ...(scales ? { reading_scale: true } : {}),
        ...(tints ? { tint: tintDefaults().tint, tint_style: tintDefaults().style } : {}),
        ...defaults?.(config, hass),
      })
    : defaults;
}

/**
 * The keys whose default is the house's (fluvy's settings) on a card that leaves them to it: the ones `editorDefaults`
 * reads there — a card's surface and its colours as named, its look out of reach, the words under its slider, when a
 * device shows its state's colour and as what — and the ones a card's own defaults read there: a tile's icon at rest
 * (`rest_icon`, #321), a light's colours on its tile, its row or its room, the hours a chart of the past shows
 * (`hours`, a Chart card's `span`), a gauge's style and whether it moves, a chart's style with every fine key that
 * style or the house's chart settings decide, and whether the details sheet a card opens keeps its dial (`sheet_dial`,
 * #258). Written into a config, such a key stops following the house: what prints a card's defaults as YAML (the docs'
 * and the demo's "all options") says it and never writes it. By the key alone, so a card whose default for one is its
 * own (a tile's `tint`) is not pinned either; a default that names the house out loud (`slider_style: house`,
 * `show_grid: auto`) pins nothing and is not here. `house-keys.test.ts` holds the list to every card's defaults, under
 * the factory's house and others.
 */
export const HOUSE_KEYS: ReadonlySet<string> = new Set([
  'card_opacity',
  'card_border',
  'card_blur',
  'stretch',
  'exact_colors',
  'unavailable',
  'rest_icon',
  'slider_words',
  'tint',
  'tint_style',
  'light_colors',
  'hours',
  'span',
  'gauge',
  'chart',
  'curve',
  'fill',
  'line_width',
  'glow',
  'show_points',
  'show_now',
  'highlight',
  'animate',
  'points',
  'sheet_dial',
]);

/**
 * `static getConfigElement()` for a card that already has a form: the same fields and labels, plus its lists edited
 * item by item, its defaults shown, its older names read as the newer ones, and its selects offering what the house
 * has (`choices`).
 */
export function listsEditor(
  form: LovelaceConfigForm,
  lists: readonly RowsListSpec[],
  own?: EditorDefaults,
  aliases?: readonly AliasSpec[],
  choices?: EditorChoices,
): HTMLElement {
  const keys = new Set(lists.flatMap((list) => [list.key, ...(list.alias ? [list.alias] : [])]));
  const drawn = lists.filter((list) => list.fields?.length);
  const defaults = editorDefaults(form, own);
  return rowsEditor({
    schema: withoutLists(
      form.schema,
      new Set([...keys, ...drawn.flatMap((list) => list.fields ?? [])]),
    ),
    lists,
    ...(drawn.length
      ? {
          heads: Object.fromEntries(
            drawn.map((list) => [list.key, fieldsNamed(form.schema, new Set(list.fields))]),
          ),
        }
      : {}),
    computeLabel: (schema, localize) => form.computeLabel?.(schema, localize),
    ...(form.computeHelper ? { computeHelper: form.computeHelper } : {}),
    ...(defaults ? { defaults } : {}),
    ...(aliases?.length ? { aliases } : {}),
    ...(choices ? { choices } : {}),
  });
}

/** `static getConfigElement()` for a card without lists: its form, with what the card does by default shown in it. */
export function formEditor(form: LovelaceConfigForm, defaults: EditorDefaults): HTMLElement {
  return listsEditor(form, [], defaults);
}

// defined here, with the module a card's `getConfigElement` fetches: the element exists exactly when an editor is asked for
if (!customElements.get('fluvy-rows-editor'))
  customElements.define('fluvy-rows-editor', FluvyRowsEditor);
