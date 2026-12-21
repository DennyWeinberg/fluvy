import {
  areaContents,
  areaIndex,
  areasInOrder,
  climateAttribute,
  degree,
  formatNumber,
  holdsSomething,
  idsOf,
  isEntityId,
  isUsable,
  lightDefaults,
  listOf,
  navigate,
  numberAttr,
  plural,
  stateText,
  strings,
  textName,
  valueParts,
  withMinus,
  withTextName,
  wornFrom,
  type ActionConfig,
  type AreaContents,
  type ClimateKind,
  type EntityView,
  type FluvyCardConfig,
  type HomeAssistant,
  type LovelaceGridOptions,
  type Registries,
  type RoomTuning,
  type ValueParts,
} from '@fluvy/core';
import {
  emptyState,
  head,
  ico,
  icon,
  listRow,
  pressCover,
  readout,
  sheetStyles,
  type Tone,
} from '@fluvy/ui';
import { css, html, nothing, type CSSResultGroup, type TemplateResult } from 'lit';
import { HeadFit, ROW_NAME_MIN } from '../energy/head.js';
import { Crossfade } from '../shared/crossfade.js';
import { counted, countedForms, isWorking, setTone } from '../shared/counted.js';
import { toneFor } from '../shared/domain.js';
import { doingReading } from '../climate-family.js';
import { ITEM_ALIASES, type AliasSpec } from '../shared/config.js';
import {
  lampsOf,
  lampSwitchesOf,
  lightLook,
  meanHex,
  withMembers,
  type LampSwitches,
} from '../shared/light.js';
import { sinceIds } from '../shared/since.js';
import { EMPTY, NAME_LINE, ROW, rowsOf, statsRows, twoLines } from '../shared/heights.js';
import { statesUnder } from '../shared/parts.js';
import { fitLine, type Segment } from '../shared/fit.js';
import {
  giving,
  readoutsRow,
  type GivingFigure,
  type GivingStat,
  type ReadoutsAsk,
  type ReadoutsRow,
  type StatLabels,
} from '../shared/readouts.js';
import type { CardEditor, Press } from '../shared/base.js';
import type { LightColours, Tint } from '../shared/colour.js';
import {
  FluvyTileCard,
  type LineReadouts,
  type NameLines,
  type ReadoutsLayout,
  type SwitchStyle,
  type TileItem,
  type TileReadout,
} from '../tile/tile-card.js';
import type { RoundsBlock, RoundSpec } from '../shared/rounds.js';
import type { QuickHost } from './quick-actions.js';
import type { SquareHost } from './square.js';

const s = strings('room');

export type RoomVariant = 'photo' | 'tile' | 'row' | 'readouts' | 'square';
/** The layouts a room may be asked for: anything else is its photo where it has a picture, else its tile. */
const VARIANTS: readonly RoomVariant[] = ['photo', 'tile', 'row', 'readouts', 'square'];
export type RoomControls = 'rows' | 'tiles' | 'none';
export type NamePosition = 'bottom' | 'top';
export type ReadoutStyle = 'row' | 'wrap';
export type ReadoutLabels = 'auto' | StatLabels;
/** A readout the room gives of its own (#292): its climate's readings, how many of its lights or its devices are on. */
export type RoomReading = 'temperature' | 'humidity' | 'lights' | 'devices_on';

/**
 * A sensor among a room's readouts (#292): a tile's readout (its name, the unit and the decimals it reads in) and its
 * icon. One of the room's own is its word, alone or as `readout` (then with no entity).
 */
export interface RoomReadout extends TileReadout {
  icon?: string;
  readout?: RoomReading;
}

/**
 * A row a room may list (#319): one of its sets, every device, the devices no other row it lists counts (`other`,
 * #353), or a row of the person's own (`custom`, #353).
 */
export type RoomRow =
  'lights' | 'climate' | 'covers' | 'fans' | 'media' | 'all' | 'other' | 'custom';

/**
 * A row a room lists with more to say of it: its own name and icon, and what its tap, hold and double tap do; a row of
 * its own (`custom`) what it counts — the entities it names, the room's devices of its domains and with its labels,
 * each a list or one. A custom row or Other devices can set its tone and colour while one device is on.
 */
export interface RoomRowSpec {
  row: RoomRow;
  name?: string;
  icon?: string;
  entities?: readonly string[];
  domain?: string | readonly string[];
  label?: string | readonly string[];
  tone?: Tone;
  color?: string;
  tap_action?: ActionConfig;
  hold_action?: ActionConfig;
  double_tap_action?: ActionConfig;
}

/**
 * A row as the card draws it: its glyph, its title, its line in its forms (longest first: a count in figures last) and
 * its tone, its word, and the entry that says more of it where the room lists one (#319).
 */
export type RoomRowDrawn = readonly [
  glyph: string,
  title: string,
  sub: readonly string[],
  tone: Tone,
  row: RoomRow,
  own?: RoomRowSpec,
];

export interface RoomCardConfig extends FluvyCardConfig, LightColours, RoomTuning, LampSwitches {
  /** The area (its id). */
  area: string;
  /**
   * `photo` (default where the area has a picture, else `tile`): the picture, the readouts and the controls. `tile`: the
   * head and the controls. `row`: a compact tile. `readouts` (#292): its readouts alone, on the card's own surface.
   * `square` (#343): its name, its picture or its icon, its first readout, its quick actions under a hairline.
   */
  variant?: RoomVariant;
  /** The readouts alone (`readouts`) with the room's name over them (#292). Default: off. */
  show_name?: boolean;
  /** A picture of the room instead of the area's own. */
  picture?: string;
  /**
   * Where the photo carries the room's name: at its foot, beside the quick actions (`bottom`, default), or at its top
   * (`top`), its foot then the quick actions' alone (#159).
   */
  name_position?: NamePosition;
  /** The temperature and humidity readouts (default). */
  show_climate?: boolean;
  /** The "devices on" readout and the count in the state line (default). */
  show_count?: boolean;
  /**
   * What its readouts say, in order (#292): the room's own by their words (`temperature`, `humidity`, `lights`,
   * `devices_on`), or sensors (`RoomReadout`). Default: its temperature and humidity (`show_climate`), then its devices
   * on (`show_count`).
   */
  readouts?: ReadonlyArray<string | RoomReadout>;
  /**
   * The photo's readouts on one row (`row`, default), what does not hold its column giving way — the labels to their
   * icons, the figures' size, then their units — or in as many rows as their words need (`wrap`, as before 1.19).
   */
  readout_style?: ReadoutStyle;
  /** Their labels: words while they hold and icons where they would not (`auto`, default), `words`, `icons` or `none`. */
  readout_labels?: ReadoutLabels;
  /** Under the readouts: category rows (`rows`, default), the room's controls as compact tiles (`tiles`), or nothing. */
  controls?: RoomControls;
  /**
   * Its category rows in order (#319): its `lights`, `climate`, `covers`, `fans`, `media`, `all` its devices, `other`
   * those no other row counts and rows of the person's own (`custom`, #353), each a word or an entry with its own name,
   * icon and actions (`RoomRowSpec`). Default: its lights, climate, media, all.
   */
  rows?: ReadonlyArray<RoomRow | RoomRowSpec>;
  /** The tiles to draw (default: the room's lights, then its switches, covers and fans, four at most). */
  tiles?: readonly TileItem[];
  /**
   * The room's lights, for its lights' row and round (default: its `light.*`): a lamp on a plug (a `switch.*`) among
   * them comes on and goes off with the rest, switched as a switch.
   */
  lights?: readonly string[];
  /** Where the room opens (an admin without one goes to the area's settings). */
  path?: string;
  /** The room's temperature, a sensor or a thermostat (its own reading); default: the area's (`areaClimate`). */
  temperature_entity?: string;
  /** The room's humidity, a sensor, a thermostat or a humidifier; default: the area's. */
  humidity_entity?: string;
  /** `always`: its tiles show their colour at rest too (`on`, the default: only when on). */
  tint?: Tint;
  /** Its tiles' names (and the row's) in two lines where one would cut them (`2`), each a line taller (#100). */
  name_lines?: NameLines;
  /**
   * Its tiles' switches as wall rockers (`rocker`, #177), each at its tile's end: a tap on the tile then opens its
   * details, the rocker switching it; a tile may say its own.
   */
  switch_style?: SwitchStyle;
  /** Its tiles their own sliders (1.27, Discussion #262: a lamp dimmed along its tile); a tile may say its own. */
  slider?: boolean;
  /** Its tiles' lines say every readout that can be read (`all`, #197), the last giving way first; the first (`first`, the default). */
  line_readouts?: LineReadouts;
  /** Its tiles' readouts as columns at their rows' ends (`end`, #197), as many as each holds whole; on their lines (`line`, the default). */
  readouts_layout?: ReadoutsLayout;
  /** The quick actions at the end of its head, its row or its picture (default). */
  show_quick_actions?: boolean;
  /** The arrows that say the room opens (default); hidden, the words have their room and a tap still opens it. */
  show_arrow?: boolean;
  /**
   * Its climate row says what the thermostat is doing and what it is set to ("Heating · 21.5°", "Window open"), where
   * it says its mode, and so do its thermostats' tiles (#185); a tile may say its own.
   */
  show_action?: boolean;
  /**
   * The quick actions in order, as many as the width holds: the room's `lights`, `climate`, `covers`, `fans`, `media`
   * or `vacuum` (a round for each set: its thermostat, its robot cleaning it), or an entity (default: its lights, then
   * its blinds).
   */
  quick_actions?: readonly (string | RoundSpec)[];
  /** The robot its `vacuum` round sends to clean it (#322); default: the house's that cleans by area. */
  vacuum?: string;
  /**
   * Every quick action's state in the pill its round grows into (#205): a reading with its unit, a door's Open, the
   * level a ring draws; a quick action may say its own (`show_state`). Default: none.
   */
  show_quick_states?: boolean;
  /**
   * Where their states stand: `under` their glyphs (default: the row and the head 20 taller), or `beside` them (as
   * tall as ever, the pills wider).
   */
  quick_state_position?: QuickStatePosition;
  /** The square's picture shown whole (`contain`, default) or filling its corner (`cover`, for a photo). */
  picture_fit?: PictureFit;
  /** The square's hairline over its quick actions (default). */
  show_divider?: boolean;
  /** The square's second readout, small after its first. Default: off. */
  show_second_readout?: boolean;
  /**
   * The square's quick actions in the line's columns, the few from its start (`columns`, default: a grid of rooms in
   * one set of columns), or each in the middle of its share of the line (`across`).
   */
  quick_align?: QuickAlign;
  /**
   * The square's look (#343): its picture at its top's end and its reading large under its name (`picture`, the
   * reporter's mockup), or the room's icon in its circle with its reading at the line's end, the card lit while
   * anything of the room is on, as a tile (`icon`). Default: `picture` where the room has a picture, else `icon`.
   */
  square_style?: SquareStyle;
}

export type QuickStatePosition = 'under' | 'beside';
export type PictureFit = 'contain' | 'cover';
export type QuickAlign = 'columns' | 'across';
export type SquareStyle = 'picture' | 'icon';

/** What a row or a head adds for the states under their glyphs: their 16 line and the 4 above it. */
const UNDER = 20;

/** The quick actions' module, a chunk of its own (`quick-actions`): fetched with the families as the bundle starts. */
type QuickModule = typeof import('./quick-actions.js');
let quick: QuickModule | undefined;
let quickPending: Promise<QuickModule> | undefined;
export const loadQuickActions = (): Promise<QuickModule> =>
  (quickPending ??= import('./quick-actions.js').then((module) => (quick = module)));

const NO_ROUNDS: RoundsBlock = { taken: 0, template: nothing };

/**
 * The readouts alone and the readouts a person lists (#292), a chunk of their own (`room-strip`): fetched by the first
 * room that asks for either, its first frame waiting for it; one that cannot be fetched leaves the room its photo and
 * its readouts the room's own.
 */
let strip: typeof import('./strip.js') | undefined;
const stripChunk = wornFrom(
  () => import('./strip.js'),
  (module) => {
    strip = module;
  },
);

/**
 * The square (#343), a chunk of its own (`room-square`): fetched with the quick actions' by the first room asked for
 * it, its first frame waiting for both; one that cannot be fetched leaves the room its photo.
 */
let square: typeof import('./square.js') | undefined;
const squareChunk = wornFrom(
  () => Promise.all([import('./square.js'), loadQuickActions()]).then(([module]) => module),
  (module) => {
    square = module;
  },
);

/**
 * The rows a person lists (#319), a chunk of their own (`room-rows`): fetched by the first room that lists them, its
 * first frame waiting for it; one that cannot be fetched leaves the room its four rows.
 */
let rowsOwn: typeof import('./rows.js') | undefined;
const rowsChunk = wornFrom(
  () => import('./rows.js'),
  (module) => {
    rowsOwn = module;
  },
);

const HERO = 160;
/**
 * A row of readouts: the label's 16, 4 and the figure's 24; asked for without its labels, the figure alone. One figure
 * whatever size its figures take: the smaller one (20) stands on the larger one's line, 4 lower.
 */
const READOUT = 44;
const READOUT_BARE = 24;
/** What a reading usually writes: two digits and a tenth of a degree, two of a percent. Its readout keeps that room. */
export const USUAL = 88.8;
const TILES = 4;
/** An inner tile (a compact tile inside a card) is 84 tall. */
const INNER = 84;
/** The empty panel's hint: its measure (`.fv-empty-state__hint`), the panel's sides, three lines less what wrapping by words loses. */
const HINT = 380;
const HINT_SIDES = 32;
const HINT_LINES = 2.8;

/**
 * The room as the card draws it: the area's contents, its readings the config's where it names them, and what is on
 * among its devices (`isRoomDevice`: never a sensor, nor an appliance's own controls, #95) — the readout, the line and
 * the rows count the same devices alike (a heating thermostat is on).
 */
interface RoomContents extends AreaContents {
  /** Every entity the area holds, shown or not. */
  readonly members: readonly string[];
}
const NOTHING: RoomContents = {
  entities: [],
  devices: [],
  controls: [],
  on: 0,
  climate: {},
  keptOut: 0,
  members: [],
};

/**
 * The tiles a room's config asks for, where its list names any: an empty list asks for none, as no list does, and its
 * controls stand in (what it declares and what it draws read them alike).
 */
const askedTiles = (config: RoomCardConfig | undefined): readonly TileItem[] | undefined =>
  Array.isArray(config?.tiles) && config.tiles.length ? config.tiles : undefined;

/**
 * The room's lights: those its config lists, else its `light.*` devices (what it declares and what it draws alike) —
 * and, where it asks (`lamp_switches`, #219), the switches among them `lamps` says are lamps on plugs: the card draws
 * them once the rule's chunk has landed (`lampSwitchesOf`), what it declares never counts them.
 */
export const roomLights = (
  config: RoomCardConfig | undefined,
  devices: readonly string[],
  lamps: (switches: readonly string[]) => readonly string[] = () => [],
): readonly string[] => {
  const own = idsOf(config?.lights);
  if (own.length) return own;
  const lights = devices.filter((id) => id.startsWith('light.'));
  return config?.lamp_switches
    ? [...lights, ...lamps(devices.filter((id) => id.startsWith('switch.')))]
    : lights;
};

/** A reading as a thermostat writes its own: a tenth of a degree in the house's unit, a whole percent. */
export function writtenReading(
  hass: HomeAssistant | undefined,
  kind: ClimateKind,
  value: number,
): ValueParts {
  const degrees = kind === 'temperature';
  return {
    value: withMinus(formatNumber(hass, value, { digits: degrees ? 1 : 0 })),
    unit: degrees ? (hass?.config.unit_system.temperature ?? '°C') : '%',
  };
}

/**
 * A room's reading as its readouts write it — a sensor's state, a thermostat's own (`writtenReading`) — or undefined
 * where it cannot be read: the Room card's and every room's of the Rooms card.
 */
export function roomReading(
  hass: HomeAssistant | undefined,
  view: EntityView,
  kind: ClimateKind,
): ValueParts | undefined {
  if (!isUsable(view)) return undefined;
  const attribute = climateAttribute(view.id, kind);
  if (!attribute) return valueParts(hass, view);
  const value = numberAttr(view, attribute);
  return value === null ? undefined : writtenReading(hass, kind, value);
}

/** A readout as the room's row draws it: what it says (`GivingStat`) and the icon that stands for its label. */
export type Stat = GivingStat & { readonly glyph: string };

/** The readouts a room's config lists (#292), where it lists any: an empty list asks for none, as no list does. */
export const listedReadouts = (
  config: RoomCardConfig | undefined,
): readonly (string | RoomReadout)[] | undefined =>
  Array.isArray(config?.readouts) && config.readouts.length ? config.readouts : undefined;

/** A room's readouts where it lists none: its climate, then its devices on (`show_climate`, `show_count`). */
export const roomReadings = (config: RoomCardConfig | undefined): RoomReading[] => [
  ...(config?.show_climate !== false ? (['temperature', 'humidity'] as const) : []),
  ...(config?.show_count !== false ? (['devices_on'] as const) : []),
];

/** The rows a room's config lists (#319), where it lists any: an empty list asks for none, as no list does. */
const roomRows = (config: RoomCardConfig | undefined) =>
  Array.isArray(config?.rows) && config.rows.length ? config.rows : undefined;

/** The labels a room's readouts may be asked for besides `auto`, which anything else is read as. */
const LABELS: readonly ReadoutLabels[] = ['words', 'icons', 'none'];

/**
 * How a room's config asks for its readouts (`readout_style`, `readout_labels`): wrapped or on one row, and their
 * labels (what it declares and what it draws read them alike). Wrapping keeps words: labels asked as icons or none
 * have none to keep, and their figures keep to one row, giving way as the row's do.
 */
export const readoutsAsk = (config: RoomCardConfig | undefined): Required<ReadoutsAsk> => {
  const labels = LABELS.find((known) => known === config?.readout_labels) ?? 'auto';
  return {
    wrap: config?.readout_style === 'wrap' && (labels === 'auto' || labels === 'words'),
    labels,
  };
};

/**
 * A room as the house describes it: what it holds (`areaContents`), the rows it draws of those it lists or its four
 * (`heldRows`: those it holds, #319), whether it has a picture, whether the person reading is an administrator, and who
 * reads it (its readouts' words are said in their language).
 */
export interface RoomHolds {
  readonly found: AreaContents;
  readonly rows: number;
  readonly picture: boolean;
  readonly admin: boolean;
  readonly reader?: Pick<HomeAssistant, 'language'>;
}

/**
 * The card's height at a 360 column, for the automatic dashboard's columns. The house says what the room holds
 * (`house-heights.ts`): its rows (those it lists, #319, else the lights, the climate, the media, then every device,
 * each where it has it: as many as it lists, four, where the house is not there to say), its tiles (its controls, four
 * at most), its readouts (the climate it reads and its count: one row, 20 shorter without its labels, or the rows
 * their words take where the words must stay — wrapped, or asked for as words — in the language of who reads them),
 * its picture (the photo card where the area has one, else the tile); a room with nothing to show is the panel (an
 * administrator reads why under it) where the rest would be.
 * Its quick actions stand beside its name, or at the photo's foot where its name stands at the top: they never make
 * it taller, but for their states under their glyphs, which take the row and the head 20 more (`statesUnder`).
 */
export function roomHeight(config: RoomCardConfig, room?: RoomHolds): number {
  const lines = twoLines(config) ? NAME_LINE.compact : 0;
  const under = statesUnder(config) ? UNDER : 0;
  if (config.variant === 'row') return 76 + lines + under;
  // the readouts alone (#292): their row in the card's 20, its name's 20 and 12 over it where asked
  if (config.variant === 'readouts')
    return (
      40 +
      (config.show_name ? 32 : 0) +
      (readoutsAsk(config).labels === 'none' ? READOUT_BARE : READOUT)
    );
  // the square (#343): its name, 12 and its reading's 44 beside its picture in the card's 20; its quick actions' 44
  // 16 under a hairline 16 under them, 20 taller with their states under their glyphs: a grid of rooms stays level
  if (config.variant === 'square')
    return 116 + (config.show_quick_actions === false ? 0 : 76 + under);
  const found = room?.found;
  const climate = config.show_climate === false ? {} : (found?.climate ?? {});
  const asked = askedTiles(config)?.length;
  const empty =
    found !== undefined &&
    !holdsSomething({ entities: found.entities, climate }) &&
    !(config.controls === 'tiles' && (asked ?? found.controls.length) > 0) &&
    !listedReadouts(config);
  const hint = room?.admin && (found?.keptOut ?? 0) > 0 ? 32 : 0;
  // every row only where it has what it stands for (a room of sensors alone has its readings, and no rows)
  const rows = room ? room.rows : (roomRows(config)?.length ?? 4);
  const tiles = Math.min(TILES, asked ?? found?.controls.length ?? TILES);
  const drawn = config.controls === 'none' ? 0 : config.controls === 'tiles' ? tiles : rows;
  const controls = empty
    ? 16 + EMPTY + hint
    : !drawn
      ? 0
      : config.controls === 'tiles'
        ? 16 + rowsOf(tiles, 2) * (INNER + lines + 8) - 8
        : 16 + ROW * rows;
  const variant = config.variant ?? (config.picture || !found || room?.picture ? 'photo' : 'tile');
  if (variant === 'tile') return 20 + 44 + under + controls + 20;
  // the readouts 20 under the hero: those it lists (#292), else the climate the room reads and its count of devices on
  const kinds = listedReadouts(config) ?? [
    ...(['temperature', 'humidity'] as const).filter((kind) => climate[kind]),
    ...(config.show_count !== false && (found?.devices.length ?? 1)
      ? (['devices_on'] as const)
      : []),
  ];
  const { wrap, labels } = readoutsAsk(config);
  const reader = room?.reader;
  // one row, where the words may give way; where they must stay, the rows they take as their reader reads them (a
  // sensor's name is the house's to say)
  const taken =
    reader && (labels === 'words' || (wrap && labels === 'auto'))
      ? statsRows(
          kinds.map((kind) =>
            typeof kind === 'string' && !kind.includes('.') ? s(reader, kind as RoomReading) : '',
          ),
        )
      : 1;
  const tall = labels === 'none' ? READOUT_BARE : READOUT;
  const stats = !empty && kinds.length ? 20 + taken * tall + (taken - 1) * 16 : 0;
  return HERO + stats + (empty ? 20 + EMPTY + hint : controls) + 20;
}

/**
 * A room of the house, from its area: what the registry knows of it (its picture, its climate) and what it holds
 * (its lights and controls, how many are on), in the ambient family's area anatomy.
 */
export class FluvyRoomCard extends FluvyTileCard {
  /** The card's height at a 360 column from its config alone: four rows under a photo (`roomHeight`). */
  static override layoutHeight(config: RoomCardConfig): number {
    return roomHeight(config);
  }

  static override styles: CSSResultGroup = [
    ...(FluvyTileCard.styles as CSSResultGroup[]),
    sheetStyles.ambient,
    sheetStyles.rooms,
    css`
      .am-card {
        width: auto;
      }
      /* the sheet's three 96 columns; a card takes the column it is given, and fewer columns where a label would not
         hold in a third */
      .am-area__stats {
        grid-template-columns: repeat(var(--am-stats, 3), minmax(0, 1fr));
      }
      /* the row is as tall whatever size its figures take (its height is its config's, never its sensors'): the
         smaller figure's 20 line stands where the larger one's 24 ends, 8 under its label, as a readouts card's
         does — or 4 under the row's top where it has no label */
      .am-area__stats .fv-readout--xs .fv-readout__value {
        margin-top: 8px;
      }
      .am-area__stats .fv-readout--xs > .fv-sr + .fv-readout__value {
        margin-top: 4px;
      }
      /* a row's title is a word, not a name ("Todos los dispositivos"): it takes a second line rather than lose its end */
      .am-rows .fv-row__title {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        white-space: normal;
      }
    `,
  ];

  /** The line, the readouts, the rows and the hint are fitted in the card's own classes (its ruler, again when a font lands). */
  private readonly headFit = new HeadFit(this);

  constructor() {
    super();
    // Home Assistant's yes to a quick action asked about comes back to the card that asked, in the page or not
    this.addEventListener('ll-custom', (event) => quick?.answered(event));
  }

  static override editor(): Promise<CardEditor> {
    return import('./room-editor.js');
  }
  static override aliases: AliasSpec = { items: { tiles: ITEM_ALIASES } };

  static override getStubConfig(hass: unknown, entities: readonly string[]): RoomCardConfig {
    const house = hass as Registries | undefined;
    // the first room, in the house's order, with something to show
    const areas = house?.states ? areasInOrder(house) : [];
    const area =
      areas.find((room) => house && holdsSomething(areaContents(house, room.area_id))) ?? areas[0];
    const light = entities.find((id) => id.startsWith('light.'));
    return {
      type: 'custom:fluvy-room-card',
      area: area?.area_id ?? '',
      ...(light ? { entity: light } : {}),
    };
  }

  protected override prepare(config: RoomCardConfig): RoomCardConfig {
    if (!config.area) throw new Error('fluvy-room-card: "area" is required');
    listOf(config, 'lights');
    // its rounds a list, or none: what it watches and what it draws read them as one; one round written without its
    // dash (`quick_actions: lights`) is a list of one
    const rounds: unknown = config.quick_actions;
    if (
      typeof rounds === 'string' ||
      (typeof rounds === 'object' && rounds !== null && !Array.isArray(rounds))
    )
      return { ...config, quick_actions: [rounds as string | RoundSpec] };
    listOf(config, 'quick_actions');
    return config;
  }

  private readonly photo = new Crossfade(this);
  private shownPicture = '';

  private get room(): RoomCardConfig | undefined {
    return this.config as RoomCardConfig | undefined;
  }

  /** The room's area, its name as text (`withTextName`). */
  private area() {
    const area = this.hass?.areas?.[this.room?.area ?? ''];
    return area && withTextName(area);
  }

  private get variant(): RoomVariant {
    const asked = this.room?.variant;
    if (asked && VARIANTS.includes(asked)) return asked;
    return this.pictureUrl() ? 'photo' : 'tile';
  }

  /**
   * The chunk the room is drawn with, where it asks for one not yet here: its square (#343), its readouts alone or its
   * own (#292), then its rows of its own (#319).
   */
  private get chunk() {
    const asked = this.room?.variant;
    const chunk =
      asked === 'square'
        ? squareChunk
        : (asked === 'readouts' || listedReadouts(this.room)) && !stripChunk.settled
          ? stripChunk
          : roomRows(this.room) && rowsChunk;
    return chunk && !chunk.settled ? chunk : undefined;
  }

  /** A room that asks for a chunk draws its first frame once it is here. */
  protected override wearing(): Promise<void> | undefined {
    return super.wearing() ?? this.chunk?.fetch();
  }

  private pictureUrl(): string {
    const own = this.room?.picture ?? this.area()?.picture ?? '';
    return own && this.hass ? this.hass.hassUrl(own) : '';
  }

  private held?: {
    readonly hass: HomeAssistant;
    readonly config: RoomCardConfig;
    readonly contents: RoomContents;
  };

  /** The room as drawn, worked out once a house and config (the watch, the line, the readouts and the tiles read it). */
  private contents(): RoomContents {
    const { hass, room } = this;
    if (!hass || !room) return NOTHING;
    if (this.held?.hass === hass && this.held.config === room) return this.held.contents;
    const found = areaContents(hass, room.area, room);
    const contents: RoomContents = {
      ...found,
      on: found.devices.filter((id) => isWorking(this.entity(id))).length,
      climate: {
        temperature: room.temperature_entity ?? found.climate.temperature,
        humidity: room.humidity_entity ?? found.climate.humidity,
      },
      members: areaIndex(hass).get(room.area) ?? [],
    };
    this.held = { hass, config: room, contents };
    return contents;
  }

  /** The room's lights among `devices`, its lamps on plugs with them where it asks (`roomLights`). */
  private lights(devices: readonly string[]): readonly string[] {
    return roomLights(this.room, devices, (switches) =>
      lampSwitchesOf(this.hass, switches, () => this.requestUpdate()),
    );
  }

  /** The tiles the room offers: those asked for, else its lights then its other controls, four at most. */
  private tiles(): TileItem[] {
    const asked = askedTiles(this.room);
    if (asked) return asked.slice(0, TILES);
    return this.contents()
      .controls.slice(0, TILES)
      .map((entity) => ({ entity }));
  }

  /**
   * Whether the card would draw nothing of the room: nothing it shows, no reading it gives, no tile and no readout asked
   * for (#292).
   */
  private empty(): boolean {
    const { entities, climate } = this.contents();
    return (
      !holdsSomething({ entities, climate: this.room?.show_climate === false ? {} : climate }) &&
      !(this.room?.controls === 'tiles' && this.tiles().length > 0) &&
      !listedReadouts(this.room)
    );
  }

  protected override watched(): readonly string[] {
    const { members, entities, climate } = this.contents();
    // every entity the area holds, shown or not: one whose state comes late fills the room, a hidden one moves the hint;
    // what it includes from elsewhere, its quick actions' own and its lights; a light group's members (its colour is
    // theirs); what a tile's readouts and its last change are read from (`readouts`, `since`); and the sensors the
    // card's own readouts list, from anywhere in the house (#292: the room's words among them name no entity)
    const tiles = this.tiles();
    return withMembers(
      [
        ...idsOf([
          ...members,
          ...entities,
          ...tiles,
          ...tiles.flatMap((tile) => tile.readouts ?? []),
          ...(this.room?.quick_actions ?? []),
          ...(this.room?.lights ?? []),
          climate.temperature,
          climate.humidity,
        ]),
        ...idsOf(listedReadouts(this.room)).filter(isEntityId),
        ...sinceIds(tiles),
      ],
      this.hass,
    );
  }

  /** A reading as the readouts write it (`roomReading`), or undefined where it cannot be read. */
  private reading(id: string, kind: ClimateKind): ValueParts | undefined {
    return roomReading(this.hass, this.entity(id), kind);
  }

  override getCardSize(): number {
    const variant = this.variant;
    return variant === 'row'
      ? 1
      : variant === 'readouts'
        ? 2
        : variant === 'tile' || variant === 'square'
          ? 4
          : 7;
  }
  override getGridOptions(): LovelaceGridOptions {
    const variant = this.variant;
    // a row in a third of a section left its state line no room (1.9: six, as Home Assistant's own compact cards); a
    // square is half a section, and a quarter where a section holds four rooms a row (#343)
    return variant === 'row' || variant === 'square'
      ? { columns: 6, rows: 'auto', min_columns: variant === 'row' ? 6 : 3 }
      : { columns: 12, rows: 'auto', min_columns: 6 };
  }

  /** Where the room opens: its path, or the area's settings for an admin; nothing for anyone else. */
  private get arrows(): boolean {
    return this.room?.show_arrow !== false;
  }

  private destination(): string | undefined {
    if (this.room?.path) return this.room.path;
    return this.hass?.user?.is_admin ? `/config/areas/area/${this.room?.area}` : undefined;
  }

  private open(): void {
    const to = this.destination();
    if (to) navigate(to);
  }

  /**
   * The room's tap, hold and double tap, on its photo, its row and its head: its `tap_action`, else where it opens (its
   * path, the area's settings for an admin); its `hold_action`; its `double_tap_action` (#179). Each where it can run —
   * a surface that does nothing is no button.
   */
  private roomActions(): Press {
    return this.pressOf(
      this.config,
      this.config?.entity,
      this.destination() === undefined ? null : () => this.open(),
    );
  }

  /**
   * The quick actions in `room` less what the name keeps beside them — 96, or its own width in `cls` where it is
   * shorter (a row's rule), nothing where it stands elsewhere (no `cls`: the photo's, at its top): as many rounds as
   * that holds (`quick-actions.ts`), none where the card hides them; none either until their chunk has landed (the
   * bundle fetches it as it starts), when the card is drawn again.
   */
  private rounds(room: number, cls?: string, name = ''): RoundsBlock {
    if (this.room?.show_quick_actions === false) return NO_ROUNDS;
    if (!quick) {
      void loadQuickActions().then(() => this.requestUpdate());
      return NO_ROUNDS;
    }
    return quick.quickRounds(
      this.quickHost(),
      room - (cls ? Math.min(ROW_NAME_MIN, this.headFit.ruler.width(cls, name)) : 0),
    );
  }

  /**
   * What the quick actions reach of the room: its house and config, its devices and lights, its states, calls and taps,
   * and the robot it follows besides (#322).
   */
  private quickHost(): QuickHost {
    const { devices } = this.contents();
    return {
      hass: this.hass,
      config: this.room,
      devices,
      lights: this.lights(devices),
      state: (view) => this.stateOf(view),
      expect: (id, state) => this.expect(id, state),
      call: (domain, service, data) => this.call(domain, service, data, ''),
      run: (action, entity) => this.tap(entity, action),
      tapper: (of, at, tap, double) => this.tapper(of, at, tap, double),
      accent: (colour) => this.accents.item(colour),
      follow: (id) => this.follows(id),
      destination: this.destination(),
      ruler: this.headFit.ruler,
      root: this.renderRoot,
      card: this,
    };
  }

  /** The state line in `room`: "3 of 5 on · 21.4 °C". */
  private roomLine(
    room: number,
    // the compact tile's words by default; the tile variant's head measures its sub in its own class
    cls = 'fv-tile fv-tile--compact > fv-tile__state',
  ): string {
    const { devices: ids, on, climate: readings } = this.contents();
    const count =
      this.room?.show_count !== false && ids.length
        ? counted(this.hass, ids, (id) => this.entity(id))
        : '';
    const climate: Segment[] = [];
    const value =
      this.room?.show_climate !== false && readings.temperature
        ? this.reading(readings.temperature, 'temperature')
        : undefined;
    // a compact surface writes degrees without the unit: "21.4°" (the readouts keep "°C"), but in another unit than the
    // house's ("70.5°F")
    if (value)
      climate.push({
        text: value.unit.startsWith('°')
          ? `${value.value}${degree(this.hass)}`
          : `${value.value} ${value.unit}`.trim(),
        optional: true,
      });
    const width = (text: string): number => this.headFit.ruler.width(cls, text);
    // the count stays, the climate leaves first; then the count in figures ("3/5") where its words would be cut, the
    // tile's fill already saying that something is on — or, with nothing on, the word for it ("3 appareils" in half a
    // section is "Éteint"), in figures too where that word would be cut ("0/3" for Polish "Wyłączono")
    const worded = fitLine([...(count ? [{ text: count }] : []), ...climate], room, width);
    const off = this.t('common.off');
    return count && width(worded) > room
      ? fitLine(
          [{ text: on > 0 || width(off) > room ? `${on}/${ids.length}` : off }, ...climate],
          room,
          width,
        )
      : worded;
  }

  /**
   * One of the room's own readouts (#292: by its word), or undefined where the room has none to give: each with the
   * icon that stands for its label, its figure as a compact surface writes it where it has such a form, and the figure
   * its kind usually writes, whose room it keeps whatever it reads (a dash out of reach, a single digit): the row is
   * laid out by what the room shows, never by what its sensors say this minute.
   */
  private stat(kind: RoomReading): Stat | undefined {
    const { devices, on, climate } = this.contents();
    if (kind === 'temperature' || kind === 'humidity') {
      const id = climate[kind];
      if (!id) return undefined;
      const parts = this.reading(id, kind) ?? { value: '—', unit: '' };
      const usual = writtenReading(this.hass, kind, USUAL);
      return {
        label: s(this.hass, kind),
        glyph: kind === 'temperature' ? 'thermo' : 'drop',
        ...giving(parts, this.hass),
        // in the reading's own unit, where it says one
        usual: giving({ ...usual, unit: parts.unit || usual.unit }, this.hass),
      };
    }
    // how many of its lights or of its devices are on: "3 of 7", "3/7" short; its room is the room's with every one on
    const ids = kind === 'lights' ? this.lights(devices) : devices;
    if (!ids.length) return undefined;
    const tally = (lit: number): GivingFigure => {
      const value = formatNumber(this.hass, lit, { digits: 0 });
      return {
        value,
        unit: s(this.hass, 'of', { count: ids.length }),
        short: { value: `${value}/${ids.length}` },
      };
    };
    return {
      label: s(this.hass, kind),
      glyph: kind === 'lights' ? 'bulb' : 'power',
      ...tally(kind === 'lights' ? ids.filter((id) => isWorking(this.entity(id))).length : on),
      usual: tally(ids.length),
    };
  }

  /** The readouts where it lists none (`roomReadings`), those the room gives. */
  private stats(): Stat[] {
    return roomReadings(this.room).flatMap((kind) => this.stat(kind) ?? []);
  }

  /** The readouts' row as laid out (`readoutsRow`): equal columns, each readout centred in its own. */
  private statsRow(stats: readonly Stat[], row: ReadoutsRow): TemplateResult {
    return html`<div
      class="am-area__stats ${row.odd ? 'fv-cols--odd' : ''}"
      data-align="center"
      style="--am-stats:${row.columns}"
    >
      ${stats.map((stat) => {
        const { value, unit = '', tight } = (row.short && stat.short) || stat;
        return readout({
          label: stat.label,
          value,
          unit,
          tight,
          size: row.size,
          ...(row.labels === 'icons'
            ? { glyph: stat.glyph }
            : row.labels === 'none'
              ? { glyph: null }
              : {}),
        });
      })}
    </div>`;
  }

  /**
   * What the readouts' and the square's chunks read of the room (#292, #343): its house and config, its name and glyph,
   * its ruler, its parts.
   */
  private roomHost(name: string, glyph: string): SquareHost {
    return {
      hass: this.hass,
      config: this.room,
      name,
      glyph,
      ruler: this.headFit.ruler,
      width: this.contentWidth,
      root: this.renderRoot,
      stat: (kind) => this.stat(kind),
      stats: () => this.stats(),
      row: (stats, row) => this.statsRow(stats, row),
      cover: () => this.roomCover(name),
      quick: () => this.quickHost(),
      picture: () => this.picture(),
      pictured: Boolean(this.pictureUrl()),
      lit: () => this.contents().on > 0,
      circle: (icon = glyph, small = false) =>
        this.renderIco(icon, this.contents().on > 0, name, small),
      empty: () => this.empty(),
    };
  }

  /**
   * The readouts under the photo: those it lists once their chunk is here (#292), else the room's own. One row while
   * every readout holds its column: the labels give way to their icons, the figures to the smaller size and then to
   * their short form, and only then the columns (a shorter last row takes the whole row); asked to wrap, the columns
   * first (`readoutsRow`).
   */
  private renderStats(name: string, glyph: string): TemplateResult | typeof nothing {
    const stats =
      strip && listedReadouts(this.room) ? strip.listed(this.roomHost(name, glyph)) : this.stats();
    if (!stats.length) return nothing;
    return this.statsRow(
      stats,
      readoutsRow(this.headFit.ruler, this.contentWidth, stats, readoutsAsk(this.room)),
    );
  }

  /**
   * The category rows: the lights, the climate, the media, then every device (its page reaches the rest); or those it
   * lists, in its order, its blinds and its fans among them, each its own name, icon, tap and hold (#319).
   */
  private renderRows(): TemplateResult | typeof nothing {
    const { devices: ids } = this.contents();
    if (!this.hass) return nothing;
    const to = this.destination();
    const lights = this.lights(ids);
    const climate = ids.find((id) => id.startsWith('climate.'));
    const thermostat = climate ? this.entity(climate) : undefined;
    // what it is doing where the card asks, once its reading has landed (the Thermostat card's chunk): a window
    // sensor on its device is followed while it is read
    const doing =
      thermostat?.status === 'ok' && this.room?.show_action ? doingReading(this) : undefined;
    if (doing && thermostat) this.follows(doing.windowSensor(this.hass, thermostat.id));
    const said = doing && thermostat && doing.doingLine(this, thermostat, this.stateOf(thermostat));
    const player = ids.find((id) => id.startsWith('media_player.'));
    const media = player ? this.entity(player) : undefined;
    const unavailable = ids.filter((id) => !isUsable(this.entity(id))).length;
    // every device's row where the room has one: a room of sensors alone has its readings and no rows. Each wears its
    // tone only while what it stands for is on (#318): a lamp lit, the thermostat at work (as what it is doing says,
    // once that has landed), the player on; one device out of reach, the dashed ring
    const own: RoomRowDrawn[] = [
      ...(lights.length
        ? [
            [
              'bulb',
              this.t('room.lights'),
              countedForms(this.hass, lights, (id) => this.entity(id)),
              setTone(
                lights.some((id) => isWorking(this.entity(id))),
                'light',
              ),
              'lights',
            ] as const,
          ]
        : []),
      ...(thermostat
        ? [
            [
              'thermo',
              this.t('room.climate'),
              [said ? said.line : stateText(this.hass, thermostat)],
              !isUsable(thermostat)
                ? 'off'
                : (said?.tone ?? setTone(isWorking(thermostat), toneFor(thermostat))),
              'climate',
            ] as const,
          ]
        : []),
      ...(media
        ? [
            [
              'speaker',
              this.t('room.media'),
              [stateText(this.hass, media)],
              !isUsable(media) ? 'off' : setTone(isWorking(media), 'media'),
              'media',
            ] as const,
          ]
        : []),
      ...(ids.length
        ? [
            [
              'grid',
              s(this.hass, 'all_devices'),
              unavailable
                ? [plural(this.hass, 'room.unavailable', unavailable, { count: unavailable })]
                : countedForms(this.hass, ids, (id) => this.entity(id)),
              'neutral',
              'all',
            ] as const,
          ]
        : []),
    ];
    // those it lists, once their chunk is here
    const rows =
      rowsOwn && roomRows(this.room)
        ? rowsOwn.listed({ hass: this.hass, config: this.room, devices: ids, lights }, own)
        : own;
    if (!rows.length) return nothing;
    // what every row keeps whole beside its chevron (its 44): its name's least and its line's first part (a count, a
    // state); a column too narrow for them gives every row's circle to the words, where its shortest form would not hold
    // beside it, as every list does — then every chevron, before a line is said in a shorter form
    const end = to && this.arrows ? 44 : 0;
    const first = (line = ''): number =>
      this.headFit.ruler.width('fv-row__sub', line.split(' · ')[0] ?? '');
    const holds = (
      icon: boolean,
      form: (sub: readonly string[]) => string | undefined,
    ): boolean => {
      const room = this.headFit.rowRoom(this.contentWidth, '', { icon, end });
      return rows.every(
        ([, title, sub]) => room >= this.headFit.rowNameRoom(title) && room >= first(form(sub)),
      );
    };
    const keep = holds(true, (sub) => sub.at(-1));
    const arrow = end > 0 && holds(keep, (sub) => sub[0]);
    // the lights' row wears what the rule every light follows says (`lightLook`): the colour of what is lit, by
    // brightness, each lamp once (a group in the room is its members; `light_colors`, the house's where the card says
    // none), else the card's colour or tone
    const [colour, lightsTone] = lightLook(
      {},
      this.room,
      (this.room?.light_colors ?? lightDefaults().colors)
        ? meanHex(
            lampsOf(lights, this.hass).map((id) => this.entity(id)),
            this.room?.light_whites,
          )
        : undefined,
    );
    // a line of several parts (what the thermostat is doing, and what it is set to) keeps what its row holds
    const room = this.headFit.rowRoom(this.contentWidth, '', { icon: keep, end: arrow ? 44 : 0 });
    // a row opens the room; one that says more of itself, its name the person's (which may end in its ellipsis), its
    // tap, hold and double tap where it names them: one of a tap of its own opens no page, and says it with no chevron
    return html`<div class="am-rows">
      ${rows.map(([glyph, title, sub, tone, row, entry]) =>
        listRow({
          icon: keep ? glyph : null,
          tone,
          accent: this.accents.item(entry?.color),
          ...(row === 'lights' && tone === 'light'
            ? { tone: lightsTone, accent: this.accents.item(colour) }
            : {}),
          title,
          name: Boolean(entry?.name),
          // its line in the longest form whose first part holds, the rest of its parts giving way
          sub: this.headFit.fitRowSub(
            sub.find((line) => first(line) <= room) ?? sub.at(-1) ?? '',
            room,
          ),
          trailing: arrow && !entry?.tap_action ? 'chevron' : 'none',
          ...this.pressOf(entry ?? {}, undefined, to ? () => this.open() : null, null, '', row),
        }),
      )}
    </div>`;
  }

  /** Under the readouts: the rows, where the room shows something; the tiles, which may be asked for in any room. */
  private renderControls(): TemplateResult | typeof nothing {
    const controls = this.room?.controls ?? 'rows';
    if (controls === 'none') return nothing;
    if (controls === 'rows') return this.renderRows();
    const tiles = this.tiles();
    if (!tiles.length) return nothing;
    const column = this.tileWidth();
    return html`<div
      class="rm-controls"
      style="--rm-col:${column}px;--rm-gap:${this.contentWidth - 2 * column}px"
    >
      ${tiles.map((tile) => this.renderTile(tile, 'compact', true))}
    </div>`;
  }

  /** An inner tile's column: two on the 4 grid, whole pixels, the remainder between them (320: 156 + 8 + 156; 276: 132 + 12 + 132). */
  protected override tileWidth(): number {
    return Math.floor((this.contentWidth - 8) / 2 / 4) * 4;
  }

  /**
   * The room's picture on the hero, cross-faded in once decoded; without one, the accent's gradient. Its quick actions
   * stand at its foot's end, centred on the name's pill, where the pill keeps its glyph and what its name needs; with
   * the name at its top (`name_position: top`, #159) the foot is theirs alone and the pill has the hero's width.
   */
  private renderHero(name: string, glyph: string): TemplateResult {
    const picture = this.picture();
    const top = this.room?.name_position === 'top';
    const quick = top
      ? // nothing stands before them: the 12 that would is theirs
        this.rounds(this.contentWidth + 12)
      : // what the pill keeps: its 28 and its glyph's 28 beside the name's room
        this.rounds(this.contentWidth - 56, 'am-area__badge', name);
    return html`<div class="rm-hero ${top ? 'rm-hero--top' : ''}" data-grow>
      ${picture}
      ${picture === nothing ? nothing : html`<span class="rm-hero__scrim" data-measure="skip"></span>`}
      ${this.renderBadge(name, glyph, this.contentWidth - (top ? 0 : quick.taken))}
      ${this.roomCover(name)} ${quick.template}
    </div>`;
  }

  /** The room's picture, cross-faded in once decoded (the hero's, the square's); nothing where it has none. */
  private picture(): TemplateResult | typeof nothing {
    const picture = this.pictureUrl();
    if (picture !== this.shownPicture) {
      this.shownPicture = picture;
      if (picture) this.photo.show(picture);
    }
    return picture ? this.photo.render() : nothing;
  }

  /**
   * The name pill, 20 in from the hero's sides, in `room`: the glyph and the name where both hold, else the name alone
   * (the head's order: the glyph gives way first), else a pill as wide as the room allows with the name to its
   * ellipsis.
   */
  private renderBadge(name: string, glyph: string, room: number): TemplateResult {
    const holds = (pad: number): boolean =>
      this.headFit.ruler.pill('am-area__badge', name, pad) <= room;
    // the pill's own 28 (`data-fit`), and with the glyph its 20 and the 8 after it
    if (holds(28))
      return html`<span class="am-area__badge" data-fit="28"
        >${holds(28 + 28) ? icon(glyph) : nothing}<span class="fv-chip__name">${name}</span></span
      >`;
    return html`<span class="am-area__badge is-cut" style="width:${Math.floor(room / 4) * 4}px"
      ><span class="fv-chip__name">${name}</span></span
    >`;
  }

  /** The room's button, laid over its photo or its row (nothing where neither its tap nor its hold can run). */
  private roomCover(name: string): TemplateResult | typeof nothing {
    const { onTap, onHold } = this.roomActions();
    return onTap || onHold ? pressCover(name, onTap, onHold) : nothing;
  }

  /**
   * An empty room's panel, where its readouts and controls would be; an administrator also reads why, when the area
   * keeps entities out ("2 hidden or diagnostic entities · choose its sensors in the area's settings") — the way out
   * leaving first where the hint would run past three lines, the whole hint where even the why would (the panel
   * stays a panel, not a page of words).
   */
  private renderNothing(): TemplateResult {
    const { keptOut } = this.contents();
    const room = Math.min(HINT, this.contentWidth - HINT_SIDES) * HINT_LINES;
    // the hint's whole line, in the panel line's class — the hint's own type (14/500) without its 380 measure, which
    // a ruler's probe would keep: every long hint then measured 381 and "fitted" three lines it ran past
    const width = (text: string): number => this.headFit.ruler.width('fv-empty-state__text', text);
    const hint =
      keptOut > 0 && this.hass?.user?.is_admin
        ? fitLine(
            plural(this.hass, 'room.kept_out', keptOut)
              .split(' · ')
              .map((text, index) => ({ text, optional: index > 0 })),
            room,
            width,
          )
        : '';
    return emptyState('home', s(this.hass, 'nothing'), width(hint) <= room ? hint : '');
  }

  protected override renderCard(): TemplateResult {
    const area = this.area();
    if (!area || !this.hass) return this.renderEmpty(s(this.hass, 'no_area'));
    const name = textName(this.config?.name) ?? area.name;
    const glyph = this.config?.icon ?? area.icon ?? 'home';
    const { on } = this.contents();
    const variant = this.variant;
    const to = this.destination();
    const { onTap, onHold } = this.roomActions();

    // a chunk asked for after the first frame (a config saved in place): fetched, the card drawn again once it is here
    void this.chunk?.fetch().then(() => this.requestUpdate());
    // the readouts alone (#292) and the square (#343), drawn by their chunks
    if (variant === 'readouts' && strip) return strip.drawn(this.roomHost(name, glyph));
    if (variant === 'square' && square) return square.drawn(this.roomHost(name, glyph));

    if (variant === 'row') {
      // the words have the tile less its 16 px sides, and less its circle and gap where it keeps one (128 and wider:
      // tiles.css); the quick actions end the row where the name keeps what it needs
      const words = this.width - 32 - (this.width >= 128 ? 44 + 12 : 0);
      const quick = this.rounds(words, 'fv-tile fv-tile--compact > fv-tile__name', name);
      const line = this.roomLine(words - quick.taken);
      return html`<article
        class="fv-tile fv-tile--compact fv-tile--accent fv-tile--tap rm-tile ${twoLines(this.room) ? 'fv-tile--lines' : ''} ${statesUnder(this.room) ? 'rm-under' : ''} ${on ? 'is-on' : ''}"
        data-card
      >
        ${this.renderIco(glyph, on > 0, name)}
        <div class="fv-tile__text">
          <h3 class="fv-tile__name">${name}</h3>
          <p class="fv-tile__state">${line || s(this.hass, 'nothing')}</p>
        </div>
        ${quick.template} ${this.roomCover(name)}
      </article>`;
    }

    // an empty room keeps its anatomy, its way in and its actions: the panel stands where the rest would be
    const empty = this.empty();
    if (variant === 'tile') {
      // what trails the name, with the gap before it: the quick actions where the name keeps what it needs beside its
      // circle, then the chevron's 48 — its 44 and the 12 before it, less the 8 its ink stands past the column edge
      const chevron = to && this.arrows ? 48 : 0;
      const quick = this.rounds(
        this.contentWidth - chevron - (this.showIcon === 'never' ? 0 : 56),
        'fv-card__title',
        name,
      );
      const end = quick.taken + chevron;
      // the head's rule (`show_icon`): the circle gives way where that makes the name whole beside what trails it
      const fitted = this.headFit.fit({
        width: this.contentWidth,
        title: name,
        trailing: end && end - 12,
      });
      return html`<article
        class="fv-card am-card ${statesUnder(this.room) ? 'rm-under' : ''}"
        data-card
      >
        ${head({
          icon: fitted.icon ? glyph : null,
          tone: setTone(on, 'accent'),
          title: name,
          name: true,
          cut: fitted.cut,
          // the head's line: its room is the column less the circle and its gap and what trails it
          sub: this.roomLine(this.contentWidth - (fitted.icon ? 56 : 0) - end, 'fv-card__sub'),
          // "opens" is the bare chevron the rows use, its ink on the column edge
          ...this.iconActions(this.config?.entity),
          trailing: html`${quick.template}${
            to && this.arrows
              ? html`<button
                  class="fv-hit fv-head__open"
                  aria-label=${name}
                  @click=${() => this.open()}
                >
                  ${icon('chevron')}
                </button>`
              : nothing
          }`,
          onTap,
          onHold,
        })}
        ${empty ? this.renderNothing() : this.renderControls()}
      </article>`;
    }

    return html`<article class="fv-card am-card am-card--area" data-card>
      ${this.renderHero(name, glyph)}
      ${empty ? this.renderNothing() : html`${this.renderStats(name, glyph)} ${this.renderControls()}`}
    </article>`;
  }

  /**
   * The room's circle (the head's smaller one where asked): a button of its own where it answers of its own (#179),
   * named after the room.
   */
  private renderIco(glyph: string, on: boolean, name: string, small = false): TemplateResult {
    const { onIconTap, onIconHold, iconLabel } = this.iconActions(this.config?.entity);
    return ico(glyph, on ? 'accent' : 'neutral', {
      small,
      onTap: onIconTap,
      onHold: onIconHold,
      label: iconLabel(name),
    });
  }
}
