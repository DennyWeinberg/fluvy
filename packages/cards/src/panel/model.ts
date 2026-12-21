import {
  ICON_PLACES,
  type BackgroundType,
  type PageBackground,
  LANGUAGES,
  localize,
  lookKey,
  chromeOf,
  sameChrome,
  sameTabs,
  tabsOf,
  paletteKey,
  paletteOf,
  type ChartSettings,
  type DevicePatch,
  type DeviceSettings,
  type EffectiveSettings,
  type LightTint,
  type MessageKey,
  type AnySheetKind,
  SHEET_KINDS,
  type SliderStyle,
  type TemperatureChoice,
  type WallSettings,
  type HomeAssistant,
  type KeyOf,
  type Look,
  type LookHandle,
} from '@fluvy/core';
import {
  DEFAULT_PALETTE,
  deltaE,
  GATES,
  PALETTE_NAMES,
  presetSeeds,
  STATUS_NAMES,
  type CustomPalette,
  type Hex,
  type PaletteChoice,
  type PaletteFile,
  type PaletteMode,
  type PaletteModeColors,
  type PaletteName,
  type RoleColors,
  type StatusColours,
  type StatusName,
} from '@fluvy/tokens/runtime';
import { COMMUNITY_PALETTES } from '@fluvy/tokens/community';
import type { ChipFit } from '../shared/chips.js';
import type { Template } from '../strategy/templates.js';
import { chartLines } from './chart-words.js';
import { knownPalettes, matchOf } from './palettes.js';
import type { SeriesDraft } from './series.js';

/** Where a person who speaks a language better than we do can help. */
export const TRANSLATING_URL = 'https://github.com/acosta290/fluvy/blob/main/docs/translating.md';

/**
 * The panel's tabs, one row of them (Fluvy's own facts — its version, its file — close Preferences); the charts are
 * chosen like the look, so their tab follows Appearance.
 */
export type Tab = 'appearance' | 'charts' | 'scope' | 'dashboard' | 'wall' | 'preferences';
export const TABS: readonly Tab[] = [
  'appearance',
  'charts',
  'scope',
  'dashboard',
  'wall',
  'preferences',
];

export type StringKey = KeyOf<'panel'>;

/** A slider style's word among the options: the fill's is a tile's ("Fill"), where `fill` alone is a view's. */
export const SLIDER_WORD: Readonly<Record<SliderStyle, MessageKey>> = {
  ruler: 'option.ruler',
  bar: 'option.bar',
  liquid: 'option.liquid',
  fill: 'option.tile_fill',
};

/** A unit of temperatures as the person's choices say it (#316): the house's with its own named ("House (°C)"), a unit's symbol. */
export const temperatureWord = (
  hass: HomeAssistant | undefined,
  unit: TemperatureChoice,
): string =>
  unit === 'house'
    ? localize(hass, 'option.house_style', {
        style: hass?.config?.unit_system?.temperature ?? '°C',
      })
    : `°${unit}`;

/**
 * When a device shows its state's colour, as the options say it: "Never", not "Off", and "When active", not "When on" —
 * a lock that is unlocked is not on.
 */
export const TINT_WORD: Readonly<Record<LightTint, 'never' | 'active' | 'always'>> = {
  off: 'never',
  on: 'active',
  always: 'always',
};

/**
 * A details sheet's kind as a room names its set (#243): a cover's sheet is its blinds', a thermostat's its climate; a
 * device's (#289) as its card is named, the card it is.
 */
export const SHEET_WORD: Readonly<Record<AnySheetKind, MessageKey>> = {
  light: 'room.lights',
  climate: 'room.climate',
  cover: 'room.covers',
  media: 'room.media',
  fan: 'room.fans',
  vacuum: 'cards.vacuum',
  lock: 'cards.lock',
  alarm: 'cards.alarm',
  camera: 'cards.camera',
  printer: 'cards.printer',
  appliance: 'cards.appliance',
  vehicle: 'cards.vehicle',
};

/**
 * The kinds whose last 24 hours the house chooses among (#243): every kind of sheet's own, and a device's while the
 * house opens its sheet and it has a day to show (#289: a camera's has none, its picture is what it shows).
 */
export const daysOffered = (shown: EffectiveSettings): readonly AnySheetKind[] => [
  ...SHEET_KINDS,
  ...shown.sheetsDevices.filter((kind) => kind !== 'camera'),
];

/** A page background's word (#155): plain as the wall says it, the gradient as a chart's fill does. */
export const backgroundWord = (
  ctx: Pick<PanelContext, 't' | 'hass'>,
  type: BackgroundType,
): string =>
  type === 'plain'
    ? ctx.t('wall.plain')
    : type === 'gradient'
      ? localize(ctx.hass, 'option.gradient')
      : ctx.t(`background.${type}`);

/**
 * The house's settings the tabs edit (an administrator's to save); `wall`, `charts`, `cards`, `sliders` and
 * `background` always whole.
 */
export type HouseEdit = Partial<
  Pick<
    EffectiveSettings,
    | 'cards'
    | 'charts'
    | 'sliders'
    | 'background'
    | 'scope'
    | 'dashboards'
    | 'frame'
    | 'icons'
    | 'activity'
    | 'activityWho'
    | 'history'
    | 'details'
    | 'wall'
    | 'lightTint'
    | 'lightColors'
    | 'stateTint'
    | 'stateTintStyle'
    | 'statuses'
    | 'sheets'
    | 'sheetsHistory'
    | 'sheetsDial'
    | 'sheetsDevices'
    | 'sheetsMembers'
    | 'rooms'
    | 'levelIcons'
    | 'exactColors'
    | 'seeThroughDialogs'
    | 'fields'
  >
>;
/** A person's preferences, their own to save. */
export type PersonalEdit = Partial<
  Pick<
    EffectiveSettings,
    'language' | 'motion' | 'haptics' | 'holdToSlide' | 'activityCard' | 'temperatureUnit'
  >
>;
/** The words a shared palette carries: what the Share card's fields hold. */
export interface ShareDraft {
  readonly title: string;
  readonly author: string;
}

/** Options of a dashboard's strategy; `undefined` takes a key away (back to its default). */
export type StrategyEdit = Readonly<Record<string, unknown>>;
/** The pending edits of every dashboard, by its url path. */
export type StrategyEdits = Readonly<Record<string, StrategyEdit>>;
/** Each dashboard can have two independent panels, saved together beside its views or strategy. */
export const SIDEBAR_KEY = 'fluvy_sidebar';
export const SECOND_KEY = 'fluvy_secondary_sidebar';
export type SidebarKey = typeof SIDEBAR_KEY | typeof SECOND_KEY;
/** Omitted keys are untouched. An undefined edit removes just that panel. */
export type SideEdit = Partial<Record<SidebarKey, unknown>>;
export type SideEdits = Readonly<Record<string, SideEdit>>;

/**
 * What every section renders from, and the panel's actions it may call. Nothing a tab changes is saved at once:
 * it is an edit, shown live on this page (the look on the panel, where it applies and the preferences on the
 * whole screen), and saved with the others from the apply bar.
 */
export interface PanelContext {
  readonly hass: HomeAssistant;
  readonly t: (key: StringKey, values?: Record<string, string | number>) => string;
  readonly admin: boolean;
  readonly mode: PaletteMode;
  /** The panel is 648 or wider: desktop gaps (12) and art sizes; a phone's are 8. */
  readonly wide: boolean;
  /** What a row of choices is laid out by: the panel's text ruler and a card's content width (none until laid out). */
  readonly fit?: ChipFit | undefined;
  readonly handle: LookHandle;
  /** What is saved. */
  readonly settings: EffectiveSettings;
  /** What the tabs show: the saved settings with the edits on top. */
  readonly shown: EffectiveSettings;
  /** The look being chosen (what the gallery shows as selected, what the preview wears). */
  readonly draft: Look;
  /** The look differs from the one in use. */
  readonly dirty: boolean;
  readonly houseEdit: HouseEdit;
  readonly personalEdit: PersonalEdit;
  readonly strategyEdits: StrategyEdits;
  readonly sideEdits: SideEdits;
  /**
   * What this browser is (a wall panel or not, its size, how hard it works), as remembered, and the changes waiting in
   * the apply bar.
   */
  readonly device: DeviceSettings;
  readonly deviceEdit: DevicePatch;
  /** The house's saved palettes (an administrator's to change). */
  readonly saved: readonly PaletteFile[];
  /** The Share card's title and author for the custom palette in the draft. */
  readonly share: ShareDraft;
  /** Every community palette is listed (six by default). */
  readonly showAllCommunity: boolean;
  readonly tryOnApp: boolean;
  readonly dashboards: readonly DashboardInfo[];
  /** A dashboard's strategy as saved, with its edits on top (undefined: it is not one of ours). */
  strategyOf(urlPath: string): Readonly<Record<string, unknown>> | undefined;
  setDraft(look: Partial<Look>): void;
  editHouse(edit: HouseEdit): void;
  /** A wall setting, on the latest of the wall's (two taps before a render never lose the first). */
  editWall(patch: Partial<WallSettings>): void;
  /** A chart setting, on the latest of the house's chart settings, as the wall's are edited. */
  editCharts(patch: Partial<ChartSettings>): void;
  /** The house's page background (#155), on the latest of it, parsed as the settings are. */
  editBackground(patch: Partial<PageBackground>): void;
  /** The set of series colours being made or changed (the Charts tab's editor), when one is open. */
  readonly seriesDraft: SeriesDraft | undefined;
  setSeriesDraft(draft: SeriesDraft | undefined): void;
  editPersonal(edit: PersonalEdit): void;
  editStrategy(urlPath: string, edit: StrategyEdit): void;
  /** A dashboard's own sidebar (`fluvy_sidebar`, #187) as saved, with its edit on top; undefined: it has none. */
  sidebarOf(urlPath: string, key?: SidebarKey): unknown;
  /** Gives a dashboard a sidebar, or none (undefined): an edit, saved from the bar with the rest. */
  editSidebar(urlPath: string, sidebar: unknown, key?: SidebarKey): void;
  /** This device's own settings — a wall panel or not, its size (its own memory, saved from the apply bar like the rest). */
  editDevice(patch: DevicePatch): void;
  /** The screensaver as the wall would show it now, over this page until a tap. */
  previewScreensaver(): void;
  /** Opens another tab, and the card of it whose id is `card` (a choice kept there: this device's sheets, #307). */
  openTab(tab: Tab, card?: string): void;
  setTryOnApp(on: boolean): void;
  /** A word for a moment (the notice under the bar). */
  notify(key: StringKey): void;
  setShare(patch: Partial<ShareDraft>): void;
  setShowAllCommunity(on: boolean): void;
  /** Saves every edit; a changed look for the house or for this person. */
  apply(to: 'house' | 'me'): void;
  discard(): void;
  /** Runs a change against Home Assistant; `done` is the word shown when it succeeds ("Saved" by default). */
  run(task: () => Promise<unknown>, done?: StringKey): void;
}

export interface DashboardInfo {
  readonly urlPath: string;
  readonly title: string;
  /** Its sidebar icon (`mdi:…`, `fluvy:…`), when it has one. */
  readonly icon?: string;
  /** Its strategy as saved (`type` and the options), and the template that type names, when it is one of ours. */
  readonly strategy?: Record<string, unknown>;
  readonly template?: Template;
  /**
   * What its configuration holds beside `strategy:` (Home Assistant's `background:`, a `kiosk_mode:`, anything a
   * person wrote there): the panel reads none of it, and every save of the strategy keeps it (`configWith`).
   */
  readonly rest?: Readonly<Record<string, unknown>>;
  /**
   * It has a configuration of its own (its views, or a strategy): what a sidebar is written beside. One that Home
   * Assistant draws by itself has none, and takes no sidebar until a person takes control of it there.
   */
  readonly stored?: boolean;
  /** Its own sidebar as saved (`fluvy_sidebar`, #187), whatever kind of dashboard it is. */
  readonly sidebars?: SideEdit;
  /** It is kept in a YAML file: the panel cannot save it, and says what to write there. */
  readonly yaml?: boolean;
  /** Its id in the dashboards collection and whether the sidebar lists it: what an administrator's list says. */
  readonly id?: string;
  readonly inSidebar?: boolean;
}

/** A dashboard as the dashboards collection lists it (`lovelace/dashboards/list`, an administrator's call). */
export interface DashboardEntry {
  readonly id: string;
  readonly url_path: string;
  readonly title: string;
  readonly icon?: string | null;
  readonly show_in_sidebar: boolean;
}

/** The presets by line, in presentation order: the launch palette (the one a reset returns to) leads its line. */
export const LINES: readonly {
  readonly key: 'soft' | 'vivid';
  readonly names: readonly PaletteName[];
}[] = [
  {
    key: 'soft',
    names: PALETTE_NAMES.filter(
      (name) => presetSeeds.find((seed) => seed.name === name)?.character !== 'vivid',
    ).sort((a, b) => Number(b === DEFAULT_PALETTE) - Number(a === DEFAULT_PALETTE)),
  },
  {
    key: 'vivid',
    names: PALETTE_NAMES.filter(
      (name) => presetSeeds.find((seed) => seed.name === name)?.character === 'vivid',
    ),
  },
];

/**
 * Accents offered for a custom palette, by style (any colour can still be typed): pastels (a pick lends its hue:
 * the line is drawn deeper and the tiles' fill paler) and electric colours, twelve round the wheel. The two lists
 * go hue for hue, so changing the style keeps the colour's place.
 */
export const ACCENTS: Readonly<Record<'soft' | 'vivid', readonly Hex[]>> = {
  soft: [
    '#f9b9d0',
    '#febab6',
    '#f9c09e',
    '#efd99e',
    '#c2d79e',
    '#a0debc',
    '#8ddfde',
    '#97d8f8',
    '#b0d0ff',
    '#c7c8ff',
    '#dcc0f7',
    '#efbbe4',
  ],
  vivid: [
    '#ff2d7a',
    '#e5243b',
    '#ff4a1a',
    '#ffb000',
    '#c6ff00',
    '#00b377',
    '#00a3a3',
    '#00b4e6',
    '#2f5bff',
    '#5a4fff',
    '#8a3ffc',
    '#d63bff',
  ],
};

/** The same place in the other style's list, for a listed accent; any other colour stays as it is. */
export function accentFor(accent: Hex, character: 'soft' | 'vivid'): Hex {
  const other = character === 'soft' ? ACCENTS.vivid : ACCENTS.soft;
  const index = other.indexOf(accent);
  return index < 0 ? accent : (ACCENTS[character][index] ?? accent);
}

/** Second colours a vivid custom palette can carry. */
export const HIGHLIGHTS: readonly Hex[] = ['#e2ff3d', '#5ce1ff', '#ffe14d', '#ffb3d1', '#d4c2ff'];

export const DEFAULT_CUSTOM: CustomPalette = {
  character: 'vivid',
  base: 'cool',
  accent: '#2f5bff',
  fill: 'tint',
};

export const isCustom = (choice: PaletteChoice): choice is CustomPalette =>
  typeof choice !== 'string';

/**
 * What a palette's miniature draws, in the mode on screen: its page, an "on" tile in its fill with the icon and
 * the lit ticks (the accent's ink on a tint, the fill's own ink on a solid colour), an "off" tile in its card,
 * and its highlight when it has one.
 */
export function swatchColors(choice: PaletteChoice, mode: PaletteMode) {
  const colors = paletteOf(choice)[mode];
  const solid = colors.fillStyle === 'solid';
  return {
    page: colors.surface.page,
    card: colors.surface.card,
    // what closes its card: the hairline, or on a surface read by its edges the edge
    border: colors.line?.edge ?? colors.surface.border,
    accent: colors.accent.ink,
    fill: colors.accent.fill,
    tick: solid ? colors.accent.onFill : colors.accent.ink,
    highlight: colors.mark?.fill,
  };
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** A value written with every table's keys in one order: what two tables that hold the same both read as. */
const ordered = (value: unknown): string =>
  JSON.stringify(value, (_key, held: unknown) =>
    held && typeof held === 'object' && !Array.isArray(held)
      ? Object.fromEntries(Object.entries(held).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : held,
  );

/**
 * Whether two configurations hold the same, whatever order their keys were written in: Home Assistant's editors hand
 * a card back with its keys in their own order, which is no change of it.
 */
export const alike = (a: unknown, b: unknown): boolean => ordered(a) === ordered(b);

/** The part of an edit that differs from what is saved (an edit back to the saved value is no edit). */
export function unsaved<T extends object>(edit: T, saved: object, equal = same): T {
  const kept: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(edit))
    if (!equal(value, (saved as Record<string, unknown>)[key])) kept[key] = value;
  return kept as T;
}

/**
 * How many entries of a dashboard's `edit` (#170) differ between what is saved and what Customise holds — a view, a
 * card, a list each count once; one at least, since something of it changed.
 */
export function editChanges(saved: unknown, draft: unknown): number {
  const table = (edit: unknown, name: string): Readonly<Record<string, unknown>> => {
    const entries = (edit as Record<string, unknown> | null | undefined)?.[name];
    return typeof entries === 'object' && entries !== null
      ? (entries as Record<string, unknown>)
      : {};
  };
  let count = 0;
  for (const name of ['views', 'cards', 'entities']) {
    const [before, after] = [table(saved, name), table(draft, name)];
    for (const id of new Set([...Object.keys(before), ...Object.keys(after)]))
      if (!same(before[id], after[id])) count++;
  }
  return Math.max(1, count);
}

/**
 * A dashboard's configuration with this strategy: whatever else it holds beside `strategy:` stays as it was read, where
 * a save of the strategy alone took it away.
 */
export const configWith = (
  dashboard: Pick<DashboardInfo, 'rest'> | undefined,
  strategy: Readonly<Record<string, unknown>>,
): Record<string, unknown> => ({ ...dashboard?.rest, strategy });

/** A configuration with its edits on top (an `undefined` edit takes the key away). */
export function withEdit(
  strategy: Readonly<Record<string, unknown>>,
  edit: StrategyEdit,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...strategy, ...edit };
  for (const [key, value] of Object.entries(edit)) if (value === undefined) delete next[key];
  return next;
}

/** The same look: the same tokens and the same view tabs. */
export const sameLook = (a: Look, b: Look): boolean =>
  lookKey(a) === lookKey(b) &&
  sameTabs(tabsOf(a), tabsOf(b)) &&
  sameChrome(chromeOf(a), chromeOf(b));

/**
 * A palette's name: a preset's own (the same in every language), a saved or community palette's title when the
 * choice equals one (`known`: the house's palettes and the community's), else "Custom".
 */
export const paletteTitle = (
  choice: PaletteChoice,
  t: PanelContext['t'],
  known: readonly PaletteFile[] = COMMUNITY_PALETTES,
): string =>
  isCustom(choice)
    ? (matchOf(choice, known)?.title ?? t('palette.custom'))
    : (presetSeeds.find((seed) => seed.name === choice)?.title ?? choice);

export const shapeTitle = (look: Look, t: PanelContext['t']): string =>
  t(`shape.${look.shape}` as StringKey);

/** "Linen · Soft". */
export const lookTitle = (
  look: Look,
  t: PanelContext['t'],
  known: readonly PaletteFile[] = COMMUNITY_PALETTES,
): string => `${paletteTitle(look.palette, t, known)} · ${shapeTitle(look, t)}`;

export const pillTitle = (look: Look, t: PanelContext['t']): string =>
  t(`pills.${look.pills}` as StringKey);

/** What a look change is, in a line: what moved, each from → to ("Linen → Volt · Soft → Round"). */
export function changeTitle(
  from: Look,
  to: Look,
  t: PanelContext['t'],
  known: readonly PaletteFile[] = COMMUNITY_PALETTES,
): string {
  const parts: string[] = [];
  if (paletteKey(from.palette) !== paletteKey(to.palette))
    parts.push(`${paletteTitle(from.palette, t, known)} → ${paletteTitle(to.palette, t, known)}`);
  if (from.shape !== to.shape) parts.push(`${shapeTitle(from, t)} → ${shapeTitle(to, t)}`);
  if (from.pills !== to.pills) parts.push(`${pillTitle(from, t)} → ${pillTitle(to, t)}`);
  const [a, b] = [tabsOf(from), tabsOf(to)];
  if (a.style !== b.style)
    parts.push(
      `${t('tabs.title')} · ${t(`tabs.${a.style}` as StringKey)} → ${t(`tabs.${b.style}` as StringKey)}`,
    );
  else if (!sameTabs(a, b)) parts.push(t('tabs.title'));
  if (!sameChrome(chromeOf(from), chromeOf(to))) parts.push(t('chrome.title'));
  return parts.join(' · ');
}

/**
 * A status's own colour (1.9): six round the wheel, the same in every status's row, #47's orange among them; a status
 * made "Custom" starts on its own (`STATUS_STARTS`).
 */
export const STATUS_SWATCHES: readonly Hex[] = [
  '#e03131',
  '#dc630b',
  '#fab005',
  '#2f9e44',
  '#1c7ed6',
  '#7048e8',
];
export const STATUS_STARTS: Readonly<Record<StatusName, Hex>> = {
  warning: '#dc630b',
  danger: '#e03131',
  success: '#2f9e44',
  notice: '#1c7ed6',
};

const statusOf = (colors: PaletteModeColors, name: StatusName): RoleColors =>
  name === 'notice' ? colors.notice : colors.semantic[name];

/**
 * The status each picked one sits too close to on a palette — ΔE2000 under `GATES.fillSeparation`, fill to fill or ink
 * to ink, in either mode — after the engine has moved it as far as lightness and chroma can: what the panel says under
 * it, never a hue turned aside. A status left to the palette is not asked.
 */
export function closeStatuses(
  choice: PaletteChoice,
  statuses: StatusColours,
): Partial<Record<StatusName, StatusName>> {
  const palette = paletteOf(choice, statuses);
  const close: Partial<Record<StatusName, StatusName>> = {};
  for (const name of STATUS_NAMES) {
    const near = STATUS_NAMES.find(
      (other) =>
        statuses[name] &&
        other !== name &&
        (['light', 'dark'] as const).some((mode) => {
          const [a, b] = [statusOf(palette[mode], name), statusOf(palette[mode], other)];
          return (
            deltaE(a.fill, b.fill) < GATES.fillSeparation ||
            deltaE(a.ink, b.ink) < GATES.fillSeparation
          );
        }),
    );
    if (near) close[name] = near;
  }
  return close;
}

/** The wall's settings by the label the Wall tab gives them (the hours share the day-and-night line). */
const WALL_LABELS: ReadonlyArray<readonly [keyof WallSettings, StringKey]> = [
  ['dashboards', 'wall.dashboards'],
  ['after', 'wall.after'],
  ['clock', 'wall.clock'],
  ['dim', 'wall.dim'],
  ['wakeEntity', 'wall.wake'],
  ['theme', 'wall.day_night'],
  ['from', 'wall.day_night'],
  ['to', 'wall.day_night'],
  ['nightDim', 'wall.night_dim'],
  ['background', 'wall.background'],
  ['exit', 'wall.exit'],
  ['subview', 'wall.subview'],
];

/** Every pending change as a line of the apply bar, in the order of the tabs. */
export function changeLines(ctx: PanelContext): string[] {
  const { t, shown } = ctx;
  const onOff = (on: boolean): string => t(on ? 'change.on' : 'change.off');
  const lines: string[] = [];
  if (ctx.dirty) lines.push(changeTitle(ctx.settings.look, ctx.draft, t, knownPalettes(ctx.saved)));
  const house = ctx.houseEdit;
  if (house.cards) {
    const { opacity, unavailable, restIcon } = house.cards;
    if (opacity !== ctx.settings.cards.opacity)
      lines.push(
        `${t('cards.title')} · ${t('cards.opacity')} · ${t('wall.percent', { count: opacity })}`,
      );
    for (const field of ['blur', 'border', 'native', 'stretch'] as const) {
      if (house.cards[field] !== ctx.settings.cards[field])
        lines.push(`${t('cards.title')} · ${t(`cards.${field}`)} · ${onOff(house.cards[field])}`);
    }
    if (house.cards.gridGap !== ctx.settings.cards.gridGap)
      lines.push(`${t('cards.title')} · ${t('cards.grid_gap')} · ${house.cards.gridGap ?? 16}`);
    if (unavailable !== ctx.settings.cards.unavailable)
      lines.push(
        `${t('cards.title')} · ${t('cards.unavailable')} · ${localize(ctx.hass, `option.${unavailable}`)}`,
      );
    if (restIcon !== ctx.settings.cards.restIcon)
      lines.push(
        `${t('cards.title')} · ${t('cards.rest_icon')} · ${localize(ctx.hass, `tone.${restIcon}`)}`,
      );
  }
  if (house.seeThroughDialogs !== undefined)
    lines.push(`${t('cards.title')} · ${t('cards.dialogs')} · ${onOff(house.seeThroughDialogs)}`);
  // what a card opens: the Details sheets card's (#307)
  if (house.sheets)
    lines.push(`${t('sheets.title')} · ${t('cards.sheets')} · ${onOff(house.sheets === 'fluvy')}`);
  for (const [kinds, label] of [
    [house.sheetsDevices, 'cards.sheets_devices'],
    [
      house.sheetsHistory?.filter((kind) => daysOffered(shown).includes(kind)),
      'cards.sheets_history',
    ],
    [house.sheetsDial, 'cards.sheets_dial'],
  ] as const)
    if (kinds)
      lines.push(
        `${t('sheets.title')} · ${t(label)} · ${
          kinds.map((kind) => localize(ctx.hass, SHEET_WORD[kind])).join(', ') ||
          localize(ctx.hass, 'option.none')
        }`,
      );
  if (house.sheetsMembers !== undefined)
    lines.push(
      `${t('sheets.title')} · ${t('cards.sheets_members')} · ${onOff(house.sheetsMembers)}`,
    );
  if (house.levelIcons !== undefined)
    lines.push(`${t('cards.title')} · ${t('cards.levels')} · ${onOff(house.levelIcons)}`);
  if (house.exactColors !== undefined)
    lines.push(`${t('cards.title')} · ${t('cards.exact')} · ${onOff(house.exactColors)}`);
  if (house.sliders) {
    const { style, words, reading } = house.sliders;
    if (style !== ctx.settings.sliders.style)
      lines.push(
        `${t('sliders.title')} · ${t('sliders.style')} · ${localize(ctx.hass, SLIDER_WORD[style])}`,
      );
    if (words !== ctx.settings.sliders.words)
      lines.push(
        `${t('sliders.title')} · ${t('sliders.words')} · ${localize(ctx.hass, `option.${words}`)}`,
      );
    if (reading !== ctx.settings.sliders.reading)
      lines.push(
        `${t('sliders.title')} · ${t('sliders.reading')} · ${localize(ctx.hass, `option.${reading}`)}`,
      );
  }
  if (house.fields) lines.push(`${t('fields.title')} · ${t(`fields.${house.fields}`)}`);
  if (house.background) {
    const before = ctx.settings.background;
    const { type, colors, image, dim, blur } = house.background;
    const title = t('wall.background');
    if (type !== before.type) lines.push(`${title} · ${backgroundWord(ctx, type)}`);
    if (colors.join() !== before.colors.join())
      lines.push(`${title} · ${t('background.color')} · ${colors.join(' → ')}`);
    if (image !== before.image) lines.push(`${title} · ${t('background.picture')}`);
    if (dim !== before.dim)
      lines.push(`${title} · ${t('background.dim')} · ${t('wall.percent', { count: dim })}`);
    if (blur !== before.blur) lines.push(`${title} · ${t('background.blur')} · ${onOff(blur)}`);
  }
  if (house.lightTint)
    lines.push(
      `${t('lights.title')} · ${t('lights.tint')} · ${localize(ctx.hass, `option.${house.lightTint === 'off' ? 'never' : house.lightTint}`)}`,
    );
  if (house.lightColors !== undefined)
    lines.push(`${t('lights.title')} · ${t('lights.colors')} · ${onOff(house.lightColors)}`);
  if (house.stateTint)
    lines.push(
      `${t('cards.title')} · ${t('cards.tint')} · ${localize(ctx.hass, `option.${TINT_WORD[house.stateTint]}`)}`,
    );
  if (house.stateTintStyle)
    lines.push(
      `${t('cards.title')} · ${t('cards.tint_style')} · ${localize(ctx.hass, `option.${house.stateTintStyle}`)}`,
    );
  if (house.statuses)
    for (const name of STATUS_NAMES)
      if (house.statuses[name] !== ctx.settings.statuses[name])
        lines.push(
          `${t('statuses.title')} · ${t(`statuses.${name}`)} · ${house.statuses[name] ?? t('statuses.auto')}`,
        );
  lines.push(...chartLines(ctx));
  if (house.scope)
    lines.push(t(house.scope === 'everywhere' ? 'change.everywhere' : 'change.dashboards'));
  if (house.dashboards) lines.push(`${t('scope.list')} · ${shown.dashboards.length}`);
  if (house.frame !== undefined) lines.push(`${t('scope.frame')} · ${onOff(house.frame)}`);
  if (house.icons)
    for (const place of ICON_PLACES)
      if (house.icons[place] !== ctx.settings.icons[place])
        lines.push(`${t(`scope.icons_${place}`)} · ${onOff(house.icons[place])}`);
  for (const field of ['activity', 'activityWho', 'history', 'details'] as const) {
    const value = house[field];
    if (value !== undefined)
      lines.push(
        `${t(field === 'activityWho' ? 'scope.activity_who' : `scope.${field}`)} · ${onOff(value)}`,
      );
  }
  const device = ctx.deviceEdit;
  if (device.wall !== undefined)
    lines.push(`${t('tab.wall')} · ${t('wall.use')} · ${onOff(device.wall)}`);
  if (device.zoom !== undefined)
    lines.push(`${t('pref.size')} · ${t('wall.percent', { count: device.zoom })}`);
  if (device.performance)
    lines.push(`${t('pref.performance')} · ${t(`pref.performance_${device.performance}`)}`);
  if (device.sheets) lines.push(`${t('pref.sheets')} · ${t(`pref.sheets_${device.sheets}`)}`);
  if (device.dock !== undefined) lines.push(`${t('pref.dock')} · ${onOff(device.dock)}`);
  if (device.screensaverZoom !== undefined)
    lines.push(`${t('tab.wall')} · ${t('wall.saver_size')} · ${onOff(device.screensaverZoom)}`);
  if (device.hideSidebars !== undefined)
    lines.push(`${t('pref.sidebars')} · ${onOff(device.hideSidebars)}`);
  if (house.wall)
    for (const [key, label] of WALL_LABELS)
      if (JSON.stringify(house.wall[key]) !== JSON.stringify(ctx.settings.wall[key]))
        lines.push(`${t('tab.wall')} · ${t(label)}`);
  if (house.rooms)
    lines.push(
      `${t('rooms.title')} · ${t(house.rooms.order.length ? 'rooms.own' : `rooms.${house.rooms.sort}`)}`,
    );
  for (const [urlPath, edit] of Object.entries(ctx.strategyEdits)) {
    const dashboard = ctx.dashboards.find((d) => d.urlPath === urlPath);
    for (const key of Object.keys(edit)) {
      const label = dashboard?.template?.options.find((option) => option.key === key)?.label;
      // what Customise changed counts entry by entry: a card hidden and a list thinned out are two changes
      const count = key === 'edit' ? editChanges(dashboard?.strategy?.['edit'], edit[key]) : 1;
      for (let n = 0; n < count; n++)
        lines.push(
          `${dashboard?.title ?? urlPath} · ${t(key === 'edit' ? 'dashboard.customise' : (label ?? 'dashboard.cards'))}`,
        );
    }
  }
  for (const urlPath of Object.keys(ctx.sideEdits))
    lines.push(
      `${ctx.dashboards.find((d) => d.urlPath === urlPath)?.title ?? urlPath} · ${t('dashboard.side')}`,
    );
  const personal = ctx.personalEdit;
  if (personal.language)
    lines.push(
      `${t('pref.language')} · ${personal.language === 'auto' ? t('pref.auto') : LANGUAGES[personal.language].name}`,
    );
  if (personal.temperatureUnit)
    lines.push(
      `${t('pref.temperatures')} · ${temperatureWord(ctx.hass, personal.temperatureUnit)}`,
    );
  if (personal.motion) lines.push(`${t('pref.reduce')} · ${onOff(personal.motion === 'reduced')}`);
  for (const [field, label] of [
    ['holdToSlide', 'pref.hold'],
    ['haptics', 'pref.haptics'],
    ['activityCard', 'pref.activity_card'],
  ] as const) {
    const value = personal[field];
    if (value !== undefined) lines.push(`${t(label)} · ${onOff(value)}`);
  }
  return lines;
}
