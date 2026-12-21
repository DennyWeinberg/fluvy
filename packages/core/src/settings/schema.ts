import {
  DEFAULT_PALETTE,
  DEFAULT_PILL,
  DEFAULT_SHAPE,
  isPaletteName,
  isPillName,
  isShapeName,
  parseCustomPalette,
  parsePaletteFile,
  parseStatuses,
  type PaletteChoice,
  type PaletteFile,
  type PillName,
  type ShapeName,
  type StatusColours,
} from '@fluvy/tokens/runtime';
import { isFluvyTheme } from '@fluvy/tokens/config';
import type { Look } from '../look/css.js';
import {
  CHROME_DEFAULTS,
  parseChrome,
  parseTabs,
  TABS_DEFAULTS,
  type Chrome,
  type ViewTabs,
} from '../look/tabs.js';
import { isCardLanguage, resolveLanguage, type CardLanguage } from '../i18n/languages.js';
import {
  CHART_DEFAULTS,
  parseChartSettings,
  parseSavedSeries,
  type ChartSettings,
  type SavedSeries,
} from './charts.js';
import { parseSliderSettings, SLIDER_DEFAULTS, type SliderSettings } from './sliders.js';
import { BACKGROUND_DEFAULTS, parseBackground, type PageBackground } from './background.js';
import { ROOM_SORTS, type RoomOrder } from '../areas.js';

/**
 * fluvy's settings, kept where Home Assistant keeps its own frontend settings: the house's in its system
 * data (written by an admin, read by everyone) and each person's in their user data, both under the key
 * `fluvy`. What is stored is parsed, never trusted: an unknown or broken field falls back to its default,
 * so a stored value from another version can never break the page.
 */

/** Where the look applies: the chosen dashboards only, or all of Home Assistant. */
export type Scope = 'dashboards' | 'everywhere';
export type Motion = 'system' | 'reduced';
export type { CardLanguage };

export const SETTINGS_KEY = 'fluvy';
/**
 * 11 since 1.27: the house says whether its cards are as tall as their row in a section of Home Assistant's grid
 * (`cards.stretch`, #276), whether Home Assistant's dialogs and Fluvy's sheets wear the cards' surface where the look
 * covers the app (`seeThroughDialogs`, #289), how a reading nobody can move is drawn (`sliders.reading`, #271), which
 * kinds of device open a sheet of Fluvy's too (`sheetsDevices`, #289: a robot, a lock, an alarm, a camera, a printer,
 * an appliance, a car) and whether a light group's sheet lists its lights (`sheetsMembers`, #280): off, off, its
 * needle, none and off where a 10 stored none, every card as tall as it is, every dialog solid, every reading as 1.26
 * drew it and every card opening what it did, so nothing changes on upgrade. The kinds whose sheets show their last 24
 * hours (`sheetsHistory`) are those kinds' too from here on: a list a 10 stored knew the five alone and reads as it
 * did, the devices' days on beside it, as where none is stored (a 1.26 bundle reads an 11's as its own and keeps the
 * new fields on a save; its list of days goes back to the five, which is read as a 10's again).
 * 10 since 1.26: the house says which kinds' details sheets keep their dial (`sheetsDial`, #258): every kind where a 9
 * stored none, every sheet built round its dial as before, so nothing changes on upgrade (a 1.25 bundle reads a 10's
 * as its own, and keeps the field on a save).
 * 9 since 1.25: the house says whether its Activity view shows who did each entry (`activityWho`), whether its cards
 * wear the colours they name as they are named (`exactColors`, #250: Home Assistant's own value for a name, a hex as
 * given) and which kinds' details sheets show their last 24 hours at their foot (`sheetsHistory`, #243): off, off and
 * every kind where an 8 stored none, every entry, card and sheet as before, so nothing changes on upgrade (a 1.24
 * bundle reads a 9's as its own, and keeps the fields on a save).
 * 8 since 1.23: the house says whether Fluvy's icons show what an entity reads (`levelIcons`, #226: a battery's charge,
 * a signal's bars, a valve open or shut): off where a 7 stored none, each icon drawn as it was, so nothing changes on
 * upgrade (a 1.22 bundle reads an 8's as its own, and keeps the field on a save).
 * 7 since 1.22: the house says when a device card shows its state's colour beyond its circle and as what (`stateTint`,
 * `stateTintStyle`, #196): never, as a wash, where a 6 stored none, each card drawing as it did, so nothing changes on
 * upgrade (a 1.21 bundle reads a 7's as its own, and keeps both fields on a save).
 * 6 since 1.21: the house keeps the order of its rooms (`rooms`, #189): `auto` where a 5 stored none, each list by room
 * sorting as it did, so nothing changes on upgrade (a 1.20 bundle reads a 6's as its own, and keeps the field on a save).
 * 5 since 1.20: the house's `details` (our chart in Home Assistant's details dialog, #162) is on where a 4 stored none:
 * it is what the theme promises, so its block changes on upgrade; and the house says whose details a Fluvy card opens
 * (`sheets`, #162): Fluvy's own sheets for the kinds that have one, where a 4 stored nothing and every card opened Home
 * Assistant's dialog — visible on upgrade, and `home-assistant` gives the dialog back (a 1.19 bundle reads a 5's as its
 * own, and keeps both fields on a save).
 * 4 since 1.19: the house's `icons` is a choice for each place (the sidebar, Settings), where it was one boolean for
 * both; a 3's boolean is read as both, so nothing changes on upgrade (a 1.18 bundle reads a 4's as its default, ours).
 * The same release's other fields each read as before where a 3 stored none: whether every card draws its border
 * (`cards.border`, #171), the page's background behind the dashboards (`background`, #155: plain, as every page was),
 * and whether a person's sliders wait for a hold on a touch screen (`holdToSlide`, #166: off, as every slider was).
 * 3 since 1.11: the house keeps its chart settings and its saved sets of series colours (a 2 is read field by
 * field, each missing field its factory default — `classic` everywhere, so nothing on a dashboard changes). 2 since
 * 1.3: the house keeps its shared palettes and its wall settings. A 1.2 bundle reads a 2 as its own (it parses field
 * by field and ignores the rest) but a save from it drops what it does not know; from 2 on a save keeps every field
 * it does not know (`SettingsStore.saveHouse`). A field added since with a default that draws as before (1.15's
 * `cards`, 1.18's `sliders`) moves no version: a bundle without it draws its default and keeps it on save. Nor does
 * one added inside such a field (1.16's `cards.unavailable`, 1.28's `cards.restIcon`): a 1.15 bundle draws it as its
 * default, and a save of the cards from it writes the default back. Nor does the face of Home Assistant's fields
 * (`fields`), whose default draws them anew: Home Assistant 2026.11.3 drew them as two boxes and a line, a bundle
 * without the field draws them as it did, and a save from it keeps the field. Nor does a person's unit for
 * temperatures (`temperatureUnit`, 1.28, #316): the house's where none is stored, every temperature drawn as before.
 */
export const SETTINGS_VERSION = 11;

/** A palette saved to the house: a palette file as it was shared. */
export type SavedPalette = PaletteFile;
export const MAX_SAVED_PALETTES = 12;

/** When a wall is dark: always, as Home Assistant is, by the sun, or between two hours. */
export type WallTheme = 'dark' | 'follow' | 'sun' | 'hours';
/** The way out of a wall: a small button in the corner (a tap leaves), or a hidden hold of the corner (it pauses). */
export type WallExit = 'button' | 'hold';
/**
 * The way back from a subview on a wall: a floating button with the view's title, Home Assistant's header, or none
 * (#222: the subview alone, left by what it holds — a heading's link back — or by the exit corner).
 */
export const WALL_SUBVIEWS = ['button', 'header', 'none'] as const;
export type WallSubview = (typeof WALL_SUBVIEWS)[number];
/**
 * What lies behind a wall's cards: the page's colour alone, the wall mesh, or the dashboard's own background (1.19,
 * #155: the house's, or the wall dashboard's) — the wall's choice wins on a wall, so a wall stays plain until asked.
 */
export const WALL_BACKGROUNDS = ['plain', 'wall', 'dashboard'] as const;
export type WallBackground = (typeof WALL_BACKGROUNDS)[number];
export const WALL_AFTER = [0, 2, 5, 10, 30] as const;
export const WALL_NIGHT_DIM = [0, 20, 40, 60] as const;

/**
 * Where the house wears our icons in Home Assistant's own menus (1.19), each place its own choice: `sidebar`, its items
 * and its menu button; `settings`, Settings' rows (their icon circles, About's, the restart dialog's) and the Material
 * icons of Home Assistant's chrome everywhere else (menus, pencils, close, back). Off keeps Home Assistant's there.
 */
export const ICON_PLACES = ['sidebar', 'settings'] as const;
export type IconPlace = (typeof ICON_PLACES)[number];
export type MenuIcons = Readonly<Record<IconPlace, boolean>>;

/**
 * Whose details a Fluvy card opens for an entity Fluvy has a sheet for (1.20, #162: a light, a thermostat, a cover, a
 * player, a fan and their kin): Fluvy's own sheet, or Home Assistant's dialog, as every other entity opens.
 */
export type Sheets = 'fluvy' | 'home-assistant';

/**
 * The kinds of details sheet, as the panel names them (1.25, #243): a light's, a thermostat's (a water heater's and a
 * humidifier's), a cover's (a valve's), a player's and a fan's.
 */
export const SHEET_KINDS = ['light', 'climate', 'cover', 'media', 'fan'] as const;
export type SheetKind = (typeof SHEET_KINDS)[number];

/**
 * The kinds of device whose details sheet is their own card (1.27, #289): a robot's (a mower's), a lock's, an alarm's,
 * a camera's, and a 3D printer's, an appliance's and a car's, found by the device of the entity asked for. Each opens
 * Home Assistant's dialog until the house turns its sheet on, or an action asks for it.
 */
export const DEVICE_SHEET_KINDS = [
  'vacuum',
  'lock',
  'alarm',
  'camera',
  'printer',
  'appliance',
  'vehicle',
] as const;
export type DeviceSheetKind = (typeof DEVICE_SHEET_KINDS)[number];
/** Every kind of sheet: what the kinds that show their last 24 hours are chosen among. */
export type AnySheetKind = SheetKind | DeviceSheetKind;

/**
 * How Home Assistant's fields look in its forms and dialogs, where Fluvy is in use: `soft`, one box on the page's fill
 * with no line; `outline`, a line round it and no fill; `filled`, the fill closed by a line; `ha`, as Home Assistant
 * draws them, Fluvy's field sheets empty.
 */
export const FIELD_STYLES = ['soft', 'outline', 'filled', 'ha'] as const;
export type FieldStyle = (typeof FIELD_STYLES)[number];

/**
 * The unit a person reads temperatures in (1.28, #316): the house's (Home Assistant's own, each entity's as it reports
 * it), or Celsius or Fahrenheit, every temperature Fluvy draws for them converted.
 */
export const TEMPERATURE_CHOICES = ['house', 'C', 'F'] as const;
export type TemperatureChoice = (typeof TEMPERATURE_CHOICES)[number];

/** When a light card shows its light's colour on its surface: never, while the light is on, or at rest too. */
export const LIGHT_TINTS = ['off', 'on', 'always'] as const;
export type LightTint = (typeof LIGHT_TINTS)[number];

/**
 * As what a card shows a tone beyond its circle (1.22, #196): a wash of it over its surface, with its hairline; its
 * closing edge alone, in the tone's ink; or its control alone (a lock's knob).
 */
export const TINT_STYLES = ['wash', 'edge', 'control'] as const;
export type TintStyle = (typeof TINT_STYLES)[number];

/**
 * How a card looks while what it shows is out of reach (1.16, #126): `dashed`, the unavailable skin (the page's fill,
 * a dashed hairline, faded words, the ban glyph), as before; `quiet`, as it draws while off, its words saying so.
 */
export const UNAVAILABLE_LOOKS = ['dashed', 'quiet'] as const;
export type UnavailableLook = (typeof UNAVAILABLE_LOOKS)[number];

/**
 * The tone of a tile's icon while the tile is at rest (1.28, #321): `accent`, the palette's accent, as before;
 * `neutral`, grey, as an off light's or an idle player's, so only what is on is coloured.
 */
export const REST_ICONS = ['accent', 'neutral'] as const;
export type RestIcon = (typeof REST_ICONS)[number];

/**
 * The cards' surface, the house's for every card that says none of its own (1.15, #121): how opaque it is, in percent
 * (0 to 100 in steps of 5; 100 solid, as before), whether what shows through a see-through card is blurred, how a
 * card out of reach looks (1.16, #126; dashed, as before), whether it draws its border, the hairline round it (1.19,
 * #171; drawn, as before), whether it is as tall as its row in a section of Home Assistant's grid (1.27, #276; as
 * tall as it is, as before), the tone of a tile's icon at rest (1.28, #321; the accent, as before), and whether
 * Home Assistant's own cards on the dashboards wear the same opacity, blur and border (1.28, #333; as the look draws
 * them, as before).
 */
export interface CardSurface {
  readonly opacity: number;
  readonly blur: boolean;
  readonly unavailable: UnavailableLook;
  readonly border: boolean;
  readonly stretch: boolean;
  /** Spacing in a Home Assistant section. Omitted for the original 16 px. */
  readonly gridGap?: 8 | 12 | 16 | 20;
  readonly restIcon: RestIcon;
  readonly native: boolean;
}

/** How the house's wall panels behave (a device says it is one: `DeviceSettings`). */
export interface WallSettings {
  /** Dashboards (url paths) that are walls; empty: any dashboard that wears the look. */
  readonly dashboards: readonly string[];
  /** Minutes before the screensaver; 0 never. */
  readonly after: (typeof WALL_AFTER)[number];
  /** The clock on the screensaver. */
  readonly clock: boolean;
  /** The screensaver dims to black. */
  readonly dim: boolean;
  /** A `binary_sensor.` (motion, occupancy) that wakes the wall; '' none. */
  readonly wakeEntity: string;
  readonly theme: WallTheme;
  /** `hours`: when the night starts and ends, as `HH:MM`. */
  readonly from: string;
  readonly to: string;
  /** How much the wall darkens at night, in percent of black over it. */
  readonly nightDim: (typeof WALL_NIGHT_DIM)[number];
  /** The page colour alone, the wall mesh, or the dashboard's background (the house's or its own, 1.19). */
  readonly background: WallBackground;
  /** How a person leaves the wall on the device. */
  readonly exit: WallExit;
  /** How a person comes back from a subview (Home Assistant's header is gone on a wall). */
  readonly subview: WallSubview;
}

/** What the house decides (an admin). */
export interface HouseSettings {
  readonly version: typeof SETTINGS_VERSION;
  readonly palette: PaletteChoice;
  readonly shape: ShapeName;
  readonly pills: PillName;
  /** How the dashboards that wear the look draw their view tabs. */
  readonly tabs: ViewTabs;
  /** The corner of every page: the sidebar's head, the hairlines, the header's surface. */
  readonly chrome: Chrome;
  readonly scope: Scope;
  /** Dashboards (url paths) that wear the look in the `dashboards` scope; empty: every `fluvy-…` dashboard. */
  readonly dashboards: readonly string[];
  /** The floating frame around the app on wide screens (`everywhere`). */
  readonly frame: boolean;
  /** Our icons in Home Assistant's own menus, place by place (1.19); false keeps Home Assistant's there. */
  readonly icons: MenuIcons;
  /** Our Activity view in place of Home Assistant's logbook page (where the look reaches it); false keeps Home Assistant's. */
  readonly activity: boolean;
  /** Our Activity view says who did each entry, with their face (1.25), and finds and filters by them. */
  readonly activityWho: boolean;
  /** Our History view in place of Home Assistant's history page (where the look reaches it); false keeps Home Assistant's. */
  readonly history: boolean;
  /**
   * Our chart in place of the history block of Home Assistant's details dialog (where the look reaches it, 1.20, #162);
   * false keeps Home Assistant's.
   */
  readonly details: boolean;
  /** The palettes the house keeps (shared files), up to twelve. */
  readonly palettes: readonly SavedPalette[];
  readonly wall: WallSettings;
  /** A light card's `tint` where the card says none (1.9). */
  readonly lightTint: LightTint;
  /** `light_colors` where a tile, a group of tiles, a room or a row of lights says none (1.9). */
  readonly lightColors: boolean;
  /** A device card's `tint` and `tint_style` where the card says none (1.22, #196). */
  readonly stateTint: LightTint;
  readonly stateTintStyle: TintStyle;
  /** The statuses in colours of the house's own, over every palette (1.9); one left out is the palette's (Auto). */
  readonly statuses: StatusColours;
  /** How every chart and gauge is drawn where a card says nothing of its own (1.11). */
  readonly charts: ChartSettings;
  /** The house's own sets of six series colours, chosen in `charts.series` like a palette (1.11). */
  readonly chartSets: readonly SavedSeries[];
  /** Every card's surface where a card says none of its own (1.15). */
  readonly cards: CardSurface;
  /** How every slider is drawn where a card says nothing of its own (1.18, #144). */
  readonly sliders: SliderSettings;
  /** What lies behind the cards of every dashboard that wears the look, where it says none of its own (1.19, #155). */
  readonly background: PageBackground;
  /** Whose details a Fluvy card opens where its action says none of its own (1.20, #162). */
  readonly sheets: Sheets;
  /** The kinds whose sheet shows its last 24 hours where an action says nothing of its own (1.25, #243). */
  readonly sheetsHistory: readonly AnySheetKind[];
  /** The kinds whose sheet keeps its dial where neither an action nor its card says (1.26, #258); the rest, a ruler. */
  readonly sheetsDial: readonly SheetKind[];
  /** The kinds of device that open a sheet of Fluvy's where an action says nothing of its own (1.27, #289). */
  readonly sheetsDevices: readonly DeviceSheetKind[];
  /** A light group's sheet lists its lights where an action says nothing of its own (1.27, #280). */
  readonly sheetsMembers: boolean;
  /** The order every list by room reads the house's rooms in (1.21, #189). */
  readonly rooms: RoomOrder;
  /** Fluvy's icons show what an entity reads where they can (1.23, #226): a battery's charge, a signal's bars, a valve. */
  readonly levelIcons: boolean;
  /**
   * Every card that says none of its own wears the colours it names as they are named (1.25, #250): Home Assistant's
   * own value for a name, a hex as given, where it wears the palette's tone of each.
   */
  readonly exactColors: boolean;
  /**
   * Home Assistant's dialogs and bottom sheets and Fluvy's own sheets wear the cards' surface (1.27, #289): where the
   * look covers the app and the cards are see-through, at their opacity (never under a floor), blurred, with a hairline.
   */
  readonly seeThroughDialogs: boolean;
  /** How Home Assistant's fields look in its forms and dialogs. */
  readonly fields: FieldStyle;
}

/** What each person may choose for themselves. */
export interface PersonalSettings {
  readonly version: typeof SETTINGS_VERSION;
  /** Their own look instead of the house's; absent: the house's. */
  readonly palette?: PaletteChoice;
  readonly shape?: ShapeName;
  readonly pills?: PillName;
  readonly tabs?: ViewTabs;
  readonly chrome?: Chrome;
  readonly language: CardLanguage;
  readonly motion: Motion;
  readonly haptics: boolean;
  /** The Activity page's timeline on a card (like a dashboard's); false: on the page itself. */
  readonly activityCard: boolean;
  /** On a touch screen, a slider moves only after a still press (1.19, #166); the person's on every device. */
  readonly holdToSlide: boolean;
  /** The unit their temperatures are shown in (1.28, #316): the house's, as before, until they choose. */
  readonly temperatureUnit: TemperatureChoice;
}

/** The two layers resolved: what this person sees. */
export interface EffectiveSettings {
  readonly look: Look;
  /** Whether the look is this person's own rather than the house's. */
  readonly personalLook: boolean;
  readonly scope: Scope;
  readonly dashboards: readonly string[];
  readonly frame: boolean;
  readonly icons: MenuIcons;
  readonly activity: boolean;
  readonly activityWho: boolean;
  readonly history: boolean;
  readonly details: boolean;
  readonly language: CardLanguage;
  readonly motion: Motion;
  readonly haptics: boolean;
  readonly activityCard: boolean;
  readonly holdToSlide: boolean;
  readonly temperatureUnit: TemperatureChoice;
  /** How the house's walls behave (the device says whether this page is one). */
  readonly wall: WallSettings;
  readonly lightTint: LightTint;
  readonly lightColors: boolean;
  readonly stateTint: LightTint;
  readonly stateTintStyle: TintStyle;
  /** The house's status colours, worn over this person's palette too. */
  readonly statuses: StatusColours;
  readonly charts: ChartSettings;
  readonly chartSets: readonly SavedSeries[];
  readonly cards: CardSurface;
  readonly sliders: SliderSettings;
  readonly background: PageBackground;
  readonly sheets: Sheets;
  readonly sheetsHistory: readonly AnySheetKind[];
  readonly sheetsDial: readonly SheetKind[];
  readonly sheetsDevices: readonly DeviceSheetKind[];
  readonly sheetsMembers: boolean;
  readonly rooms: RoomOrder;
  readonly levelIcons: boolean;
  readonly exactColors: boolean;
  readonly seeThroughDialogs: boolean;
  readonly fields: FieldStyle;
}

export const HOUSE_DEFAULTS: HouseSettings = {
  version: SETTINGS_VERSION,
  palette: DEFAULT_PALETTE,
  shape: DEFAULT_SHAPE,
  pills: DEFAULT_PILL,
  tabs: TABS_DEFAULTS,
  chrome: CHROME_DEFAULTS,
  scope: 'dashboards',
  dashboards: [],
  frame: true,
  icons: { sidebar: true, settings: true },
  activity: true,
  // every entry with its cause alone, as before 1.25
  activityWho: false,
  history: true,
  details: true,
  palettes: [],
  wall: {
    dashboards: [],
    after: 10,
    clock: true,
    dim: false,
    wakeEntity: '',
    theme: 'follow',
    from: '22:00',
    to: '07:00',
    nightDim: 0,
    background: 'plain',
    exit: 'button',
    subview: 'button',
  },
  // the cards' keys new in 1.9 start where 1.8 drew them: no dashboard changes on upgrade
  lightTint: 'off',
  lightColors: false,
  // a device's state in its circle and its badge alone, as before 1.22
  stateTint: 'off',
  stateTintStyle: 'wash',
  // every status the palette's own, as before 1.9
  statuses: {},
  // every chart as 1.10 drew it (`classic`), until the house chooses a style
  charts: CHART_DEFAULTS,
  chartSets: [],
  // every card solid, as before 1.15; a see-through one blurs what shows through; one out of reach dashed, as before
  // 1.16; its border drawn, as before 1.19; as tall as it is, as before 1.27; a tile's icon at rest in the accent and
  // Home Assistant's cards as the look draws them, as before 1.28
  cards: {
    opacity: 100,
    blur: true,
    unavailable: 'dashed',
    border: true,
    stretch: false,
    restIcon: 'accent',
    native: false,
  },
  // every slider the ruler, as before 1.18, until the house chooses a style; every reading its needle, as in 1.26
  sliders: SLIDER_DEFAULTS,
  // every page plain behind its cards, as before 1.19
  background: BACKGROUND_DEFAULTS,
  // Fluvy's own details sheets from 1.20 on, where Home Assistant's dialog opened before
  sheets: 'fluvy',
  // every sheet with its last 24 hours, as before 1.25
  sheetsHistory: [...SHEET_KINDS, ...DEVICE_SHEET_KINDS],
  // every sheet round its dial, as before 1.26
  sheetsDial: SHEET_KINDS,
  // a device's details Home Assistant's dialog and a group's sheet its own controls alone, as before 1.27
  sheetsDevices: [],
  sheetsMembers: false,
  // every list by room in its own order, as before 1.21
  rooms: { sort: 'auto', order: [] },
  // every icon of its kind's one glyph, as before 1.23
  levelIcons: false,
  // every colour a card names in the palette's tone of it, as before 1.25
  exactColors: false,
  // every dialog and sheet solid, as before 1.27
  seeThroughDialogs: false,
  // one box with no line: Home Assistant 2026.11.3 drew two boxes and a line where Fluvy drew one
  fields: 'soft',
};
export const WALL_DEFAULTS: WallSettings = HOUSE_DEFAULTS.wall;

export const PERSONAL_DEFAULTS: PersonalSettings = {
  version: SETTINGS_VERSION,
  language: 'auto',
  motion: 'system',
  haptics: true,
  activityCard: false,
  holdToSlide: false,
  temperatureUnit: 'house',
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const oneOf = <T extends string>(value: unknown, options: readonly T[]): value is T =>
  typeof value === 'string' && (options as readonly string[]).includes(value);
const oneOfNumbers = <T extends number>(value: unknown, options: readonly T[]): value is T =>
  typeof value === 'number' && (options as readonly number[]).includes(value);
const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** A preset's name, or a well-formed custom palette; anything else is undefined. */
export function parsePalette(value: unknown): PaletteChoice | undefined {
  return isPaletteName(value) ? value : parseCustomPalette(value);
}

/** The house's saved palettes: the well-formed ones, the first of each name, twelve at most. */
export function parseSavedPalettes(value: unknown): SavedPalette[] {
  if (!Array.isArray(value)) return [];
  const out: SavedPalette[] = [];
  for (const raw of value) {
    const file = parsePaletteFile(raw);
    if (file && !out.some((kept) => kept.name === file.name)) out.push(file);
    if (out.length === MAX_SAVED_PALETTES) break;
  }
  return out;
}

/** The wall settings, field by field: anything missing or broken is the default. */
export function parseWall(raw: unknown): WallSettings {
  const value = isRecord(raw) ? raw : {};
  const d = WALL_DEFAULTS;
  const wake = value['wakeEntity'];
  return {
    dashboards: Array.isArray(value['dashboards'])
      ? value['dashboards'].filter((path): path is string => typeof path === 'string')
      : d.dashboards,
    after: oneOfNumbers(value['after'], WALL_AFTER) ? value['after'] : d.after,
    clock: typeof value['clock'] === 'boolean' ? value['clock'] : d.clock,
    dim: typeof value['dim'] === 'boolean' ? value['dim'] : d.dim,
    wakeEntity: typeof wake === 'string' && wake.startsWith('binary_sensor.') ? wake : d.wakeEntity,
    theme: oneOf(value['theme'], ['dark', 'follow', 'sun', 'hours'] as const)
      ? value['theme']
      : d.theme,
    from:
      typeof value['from'] === 'string' && CLOCK_TIME.test(value['from']) ? value['from'] : d.from,
    to: typeof value['to'] === 'string' && CLOCK_TIME.test(value['to']) ? value['to'] : d.to,
    nightDim: oneOfNumbers(value['nightDim'], WALL_NIGHT_DIM) ? value['nightDim'] : d.nightDim,
    background: oneOf(value['background'], WALL_BACKGROUNDS) ? value['background'] : d.background,
    exit: oneOf(value['exit'], ['button', 'hold'] as const) ? value['exit'] : d.exit,
    subview: oneOf(value['subview'], WALL_SUBVIEWS) ? value['subview'] : d.subview,
  };
}

/** The cards' surface, field by field: an opacity out of 0 to 100 or off its 5 % steps, or anything broken, is the default. */
export function parseCards(raw: unknown): CardSurface {
  const value = isRecord(raw) ? raw : {};
  const d = HOUSE_DEFAULTS.cards;
  const opacity = value['opacity'];
  const gap = value['gridGap'];
  return {
    opacity:
      typeof opacity === 'number' && opacity >= 0 && opacity <= 100 && opacity % 5 === 0
        ? opacity
        : d.opacity,
    blur: typeof value['blur'] === 'boolean' ? value['blur'] : d.blur,
    unavailable: oneOf(value['unavailable'], UNAVAILABLE_LOOKS)
      ? value['unavailable']
      : d.unavailable,
    border: typeof value['border'] === 'boolean' ? value['border'] : d.border,
    stretch: value['stretch'] === true,
    ...(gap === 8 || gap === 12 || gap === 20 ? { gridGap: gap } : {}),
    restIcon: oneOf(value['restIcon'], REST_ICONS) ? value['restIcon'] : d.restIcon,
    native: value['native'] === true,
  };
}

/** Our icons, place by place: a 1.18 house's one boolean (the sidebar and Settings together) is both. */
export function parseIcons(raw: unknown): MenuIcons {
  if (typeof raw === 'boolean') return { sidebar: raw, settings: raw };
  const value = isRecord(raw) ? raw : {};
  const d = HOUSE_DEFAULTS.icons;
  return {
    sidebar: typeof value['sidebar'] === 'boolean' ? value['sidebar'] : d.sidebar,
    settings: typeof value['settings'] === 'boolean' ? value['settings'] : d.settings,
  };
}

/** The kinds a list names among `kinds`, each once, in their order; `unsaid` where it is no list. */
const kindsOf = <K extends string>(
  raw: unknown,
  kinds: readonly K[],
  unsaid: readonly K[] = kinds,
): readonly K[] => (Array.isArray(raw) ? kinds.filter((kind) => raw.includes(kind)) : unsaid);

/**
 * The kinds a house chose for its sheets (those that show their last 24 hours, those that keep their dial): the ones it
 * knows, each once, in their order; no list is every kind.
 */
export const parseSheetKinds = (raw: unknown): readonly SheetKind[] => kindsOf(raw, SHEET_KINDS);

/** The house's order of its rooms: a sort it knows, and the area ids that come first, each once. */
export function parseRooms(raw: unknown): RoomOrder {
  const value = isRecord(raw) ? raw : {};
  const order: unknown = value['order'];
  return {
    sort: oneOf(value['sort'], ROOM_SORTS) ? value['sort'] : HOUSE_DEFAULTS.rooms.sort,
    order: Array.isArray(order)
      ? [...new Set(order.filter((id): id is string => typeof id === 'string' && id !== ''))]
      : [],
  };
}

export function parseHouse(raw: unknown): HouseSettings {
  const value = isRecord(raw) ? raw : {};
  const d = HOUSE_DEFAULTS;
  return {
    version: SETTINGS_VERSION,
    palette: parsePalette(value['palette']) ?? d.palette,
    shape: isShapeName(value['shape']) ? value['shape'] : d.shape,
    pills: isPillName(value['pills']) ? value['pills'] : d.pills,
    tabs: parseTabs(value['tabs']) ?? d.tabs,
    chrome: parseChrome(value['chrome']) ?? d.chrome,
    scope: oneOf(value['scope'], ['dashboards', 'everywhere'] as const) ? value['scope'] : d.scope,
    dashboards: Array.isArray(value['dashboards'])
      ? value['dashboards'].filter((path): path is string => typeof path === 'string')
      : d.dashboards,
    frame: typeof value['frame'] === 'boolean' ? value['frame'] : d.frame,
    icons: parseIcons(value['icons']),
    activity: typeof value['activity'] === 'boolean' ? value['activity'] : d.activity,
    activityWho: value['activityWho'] === true,
    history: typeof value['history'] === 'boolean' ? value['history'] : d.history,
    details: typeof value['details'] === 'boolean' ? value['details'] : d.details,
    palettes: parseSavedPalettes(value['palettes']),
    wall: parseWall(value['wall']),
    lightTint: oneOf(value['lightTint'], LIGHT_TINTS) ? value['lightTint'] : d.lightTint,
    lightColors: typeof value['lightColors'] === 'boolean' ? value['lightColors'] : d.lightColors,
    stateTint: oneOf(value['stateTint'], LIGHT_TINTS) ? value['stateTint'] : d.stateTint,
    stateTintStyle: oneOf(value['stateTintStyle'], TINT_STYLES)
      ? value['stateTintStyle']
      : d.stateTintStyle,
    statuses: parseStatuses(value['statuses']),
    charts: parseChartSettings(value['charts']),
    chartSets: parseSavedSeries(value['chartSets']),
    cards: parseCards(value['cards']),
    sliders: parseSliderSettings(value['sliders']),
    background: parseBackground(value['background']),
    sheets: value['sheets'] === 'home-assistant' ? 'home-assistant' : d.sheets,
    // a list stored before 11 knew the five kinds alone: the devices' days are on beside it, as where none is stored
    sheetsHistory: [
      ...parseSheetKinds(value['sheetsHistory']),
      ...kindsOf(
        Number(value['version']) >= 11 ? value['sheetsHistory'] : undefined,
        DEVICE_SHEET_KINDS,
      ),
    ],
    sheetsDial: parseSheetKinds(value['sheetsDial']),
    sheetsDevices: kindsOf(value['sheetsDevices'], DEVICE_SHEET_KINDS, []),
    sheetsMembers: value['sheetsMembers'] === true,
    rooms: parseRooms(value['rooms']),
    levelIcons: value['levelIcons'] === true,
    exactColors: value['exactColors'] === true,
    seeThroughDialogs: value['seeThroughDialogs'] === true,
    fields: oneOf(value['fields'], FIELD_STYLES) ? value['fields'] : d.fields,
  };
}

export function parsePersonal(raw: unknown): PersonalSettings {
  const value = isRecord(raw) ? raw : {};
  const d = PERSONAL_DEFAULTS;
  const palette = parsePalette(value['palette']);
  const tabs = parseTabs(value['tabs']);
  const chrome = parseChrome(value['chrome']);
  const language = value['language'];
  return {
    version: SETTINGS_VERSION,
    ...(palette ? { palette } : {}),
    ...(isShapeName(value['shape']) ? { shape: value['shape'] } : {}),
    ...(isPillName(value['pills']) ? { pills: value['pills'] } : {}),
    ...(tabs ? { tabs } : {}),
    ...(chrome ? { chrome } : {}),
    language: isCardLanguage(language)
      ? language
      : typeof language === 'string' && /^en[-_](?:GB|US)(?:[-_]|$)/i.test(language)
        ? resolveLanguage(language)
        : d.language,
    motion: oneOf(value['motion'], ['system', 'reduced'] as const) ? value['motion'] : d.motion,
    haptics: typeof value['haptics'] === 'boolean' ? value['haptics'] : d.haptics,
    activityCard:
      typeof value['activityCard'] === 'boolean' ? value['activityCard'] : d.activityCard,
    holdToSlide: typeof value['holdToSlide'] === 'boolean' ? value['holdToSlide'] : d.holdToSlide,
    temperatureUnit: oneOf(value['temperatureUnit'], TEMPERATURE_CHOICES)
      ? value['temperatureUnit']
      : d.temperatureUnit,
  };
}

/** The house's settings with this person's on top: their own look replaces the house's as a whole. */
export function resolveSettings(
  house: HouseSettings,
  personal: PersonalSettings,
): EffectiveSettings {
  const own = personal.palette !== undefined;
  return {
    look: {
      palette: personal.palette ?? house.palette,
      shape: own ? (personal.shape ?? house.shape) : house.shape,
      pills: own ? (personal.pills ?? house.pills) : house.pills,
      tabs: own ? (personal.tabs ?? house.tabs) : house.tabs,
      chrome: own ? (personal.chrome ?? house.chrome) : house.chrome,
    },
    personalLook: own,
    scope: house.scope,
    dashboards: house.dashboards,
    frame: house.frame,
    icons: house.icons,
    activity: house.activity,
    activityWho: house.activityWho,
    history: house.history,
    details: house.details,
    language: personal.language,
    motion: personal.motion,
    haptics: personal.haptics,
    activityCard: personal.activityCard,
    holdToSlide: personal.holdToSlide,
    temperatureUnit: personal.temperatureUnit,
    wall: house.wall,
    lightTint: house.lightTint,
    lightColors: house.lightColors,
    stateTint: house.stateTint,
    stateTintStyle: house.stateTintStyle,
    statuses: house.statuses,
    charts: house.charts,
    chartSets: house.chartSets,
    cards: house.cards,
    sliders: house.sliders,
    background: house.background,
    sheets: house.sheets,
    sheetsHistory: house.sheetsHistory,
    sheetsDial: house.sheetsDial,
    sheetsDevices: house.sheetsDevices,
    sheetsMembers: house.sheetsMembers,
    rooms: house.rooms,
    levelIcons: house.levelIcons,
    exactColors: house.exactColors,
    seeThroughDialogs: house.seeThroughDialogs,
    fields: house.fields,
  };
}

/** Whether a dashboard wears the look in the `dashboards` scope. */
export function wearsLook(
  settings: Pick<EffectiveSettings, 'dashboards'>,
  urlPath: string | undefined,
): boolean {
  if (!urlPath) return false;
  return settings.dashboards.length
    ? settings.dashboards.includes(urlPath)
    : urlPath.startsWith('fluvy');
}

/**
 * The scope a page applies. "Everywhere" holds while Home Assistant's own theme for this person is Fluvy, Fluvy Light or
 * Fluvy Dark (their profile's, or the house's default): a person who picks another theme keeps it on every Home
 * Assistant page, and the look stays on Fluvy's dashboards, as with "only dashboards". Before Home Assistant says which
 * theme it wears (the first paint), the setting is taken as it is.
 */
export function pageScope(scope: Scope, theme: string | undefined): Scope {
  return scope === 'everywhere' && theme && !isFluvyTheme(theme) ? 'dashboards' : scope;
}
