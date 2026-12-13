// every part of English first: the sheets define the families' cards themselves
import './english.js';
import { catalogue, detailsSheets } from '@fluvy/cards';
import {
  cardDefaults,
  chartDefaults,
  ensureLanguage,
  fallbackCss,
  LIGHT_TINTS,
  lookRule,
  parseChartSettings,
  parseSavedSeries,
  parseSheetKinds,
  parseSliderSettings,
  resolveLanguage,
  setCardDefaults,
  setChartDefaults,
  setDetailsSheets,
  setExactDefault,
  setLevelGlyphs,
  setLightDefaults,
  setSliderDefaults,
  setTemperatureDefault,
  wornLite,
  type HomeAssistant,
  type Look,
  type PageBackground,
} from '@fluvy/core';
import { backgroundStyle, layerCss, styleText } from '@fluvy/core/background';
import {
  DEFAULT_PALETTE,
  DEFAULT_PILL,
  DEFAULT_SHAPE,
  isPaletteName,
  isPillName,
  isShapeName,
  paletteKey,
  parseCustomPalette,
  parseStatuses,
  STATUS_NAMES,
  statusesKey,
  type PaletteChoice,
  type PillName,
} from '@fluvy/tokens/runtime';
import { setFallbackTokens, setHoldToSlide, setMotionPreference, textWidth } from '@fluvy/ui';
import { pinClock } from './clock.js';
import { automaticConfig, automaticFrames, automaticViews } from './automatic.js';
import { dashboardOptions, huiRoot, mountDashboard } from './dashboard.js';
import { defineIconStubs } from './ha-icons.js';
import { createHouse, mountFrame, type MountedCard } from './house.js';
import { mountActivity, type ActivityMoment } from './activity.js';
import { MOCK_PERIODS } from './collection.js';
import { mountHistory, type HistoryMoment } from './history.js';
import { mountPanel, PANEL_WS, type PanelState } from './panel.js';
import { mountPencil } from './pencil.js';
import { cardsFor, mountWall, wallSettingsFor, type WallMoment } from './wall.js';
import { mountViewTheme } from './themes.js';
import { outOfReachView } from './out-of-reach.js';
import { atRest, resting, underWay } from './rest.js';
import { loadFixture, SHEETS, type FrameSpec, type SheetSpec } from './scenes.js';
import * as mockHass from './hass.js';

/**
 * ?sheet=home            which design sheet to mount (`all` every one, slow to draw; `measurer` the measurer's
 *                        fixtures). Without it, and with nothing else to show (no `dashboard`, `panel`,
 *                        `activity`, `history`, `frames=none`), the page is the sheets' index: a link to each
 * ?mode=dark             Home Assistant's dark mode + the dark token block
 * ?width=392             a frame's width: the section's, which a full card fills (a half card is (width − 16) / 2);
 *                        a frame with a width of its own keeps it
 * ?lang=es               UI language (`en-US`: American English chosen, whatever the house speaks)
 * ?country=US           the house's country (Home Assistant's general settings): its English (`lang=en`, the default)
 *                        in a house in the United States reads American English, as Automatic picks it
 * ?clock=12             Home Assistant's 12-hour clock ("9:50 PM"; the house's time format)
 * ?theme=off             drop the theme tokens: the cards must fall back to their own
 * &fallback=mist           …and those are this palette's, the page wearing none (a dashboard without the look, #40)
 * ?palette=volt          a preset, applied by the live palette engine (the one the bundle runs)
 * ?shape=round           soft | round | crisp
 * ?pills=square          the pill-shaped things: round | soft | crisp | square
 * ?accent=%23ff4a1a      a custom palette instead: &character=vivid &base=cool &fill=solid &highlight=%23e2ff3d
 *                        &surface=line (its page and cards one colour, each card closed by its edge; ink: the edge
 *                        in the text's ink)
 * ?compare=linen,volt    the sheet once per palette, side by side (each column scoped to its palette)
 * ?template_delay=3000   how long the mock takes to answer a row's template, in ms (default 30: before the first paint)
 * ?period=week           the range the Energy date pickers' collections start on (today | yesterday | week | month)
 * ?lights=on            the house's defaults for lights (fluvy's settings → Look): a light card's tint (off | on |
 *                        always) where it says none; &bulbs=1 a lit light in its bulb's colour on tiles, rows, rooms
 * ?charts={"style":"soft"} the house's chart settings (fluvy's settings → Charts), as JSON: any of their fields, each
 *                        read as the settings read it (an unknown word is its default), and `sets` the saved series
 *                        colours (`[{"id":"warm","name":"Warm","colours":[six hexes]}]`, chosen by `series`)
 * ?opacity=80           the house's cards' surface (fluvy's settings → Appearance → Cards): how opaque every card is
 *                        that says none of its own, in 5 % steps; &blur=0 what shows through it unblurred; &border=0
 *                        every card without its border; &stretch=1 every card as tall as its row (a section frame)
 * ?sliders={"style":"bar"} the house's slider settings (fluvy's settings → Appearance → Sliders), as JSON: the
 *                        style every slider is drawn in where a card says none (ruler | bar | liquid | fill) and the
 *                        words under a bar or a liquid (`"words":"none"`), each read as the settings read it
 * ?sheets=fluvy         the house's details sheets (fluvy's settings → Appearance → Cards, #162): a card's more-info opens
 *                        Fluvy's own sheet for a light, a thermostat, a cover, a player or a fan; without it, as in a
 *                        house that keeps Home Assistant's dialog, every more-info is the mock's; &sheetsday=light,climate
 *                        the kinds whose sheets show their last 24 hours (#243: every kind where it names none);
 *                        &sheetsdial=light,climate the kinds whose sheets keep their dial (#258: every kind where it
 *                        names none, none where it is empty), the rest drawn on a ruler
 * ?hold=1               a person's hold to slide (fluvy's settings → Preferences, #166): on a touch screen (a phone, or
 *                        the browser's touch emulation) a slider moves only after a still press of 200 ms
 * ?levels=1             the house's icons show their level (fluvy's settings → Appearance › Cards, #226): a battery's
 *                        charge, a signal's bars, a valve open or shut, their chunk fetched as the house's would be
 * ?lite=1               this device in Lite (fluvy's settings → Preferences › This device, #165), as the look composes
 *                        it: motion reduced, nothing blurred behind a see-through card, every chart and gauge at rest
 * ?warning=%23dc630b     the house's status colours (fluvy's settings → Appearance), over the page's look (Linen where
 *                        it asks none): &danger= &success= &notice= the same; a frame may name its own (`statuses`)
 * ?insets=44,34         the safe areas the Companion app hands Home Assistant (#190), top and bottom in px, as Home
 *                        Assistant says them on <html> (`--safe-area-inset-top`, `--safe-area-inset-bottom`): a
 *                        status bar and a system bar over an edge-to-edge page, which every sheet keeps clear of
 * ?panel=appearance      fluvy's settings panel (appearance | charts | scope | dashboard | wall | preferences);
 *                        &sheet= keeps a sheet's house beside it (&frames=none: a suite mounts its own cards in it)
 * &state=pending,guest     …at a moment of its own (see `PanelState` in panel.ts)
 * &nopopover=1             …in a browser without the Popover API (the dropdown's fixed fallback)
 * ?history=1             Fluvy's History page on a made-up house (&moment=week|month|states|many|empty|loading|sources|dates)
 * ?activity=1            Fluvy's Activity page on a made-up house (&live=0 without live entries,
 *                        &at=2026-09-17T21:47 the clock set to that moment, still running,
 *                        &card=1 its timeline on a card,
 *                        &moment=detail|burst|dates|sources|lights|week|nomatch|fresh|drop|loading|empty,
 *                        &who=1 who did each entry, with &moment=who|people|leo)
 * ?dashboard=home        a sheet's frames as a dashboard's view, under Home Assistant's header and its view tabs
 *                        (&tabs= &content= &tabtitle= &views= &icons= &edit= &subview= &scope= — see dashboard.ts)
 * ?dashboard=auto        the automatic dashboard's view (&view=home, its path), built by its own strategy from the
 *                        house of every sheet; `fluvyAutomaticView(path)` draws another in its place, as a tab does
 *                        (`fluvyAutomaticViews()` lists them). &template=rooms another of the automatic dashboards
 *                        (rooms | lights | climate | energy | security | wall), under its own views as the header's
 *                        tabs, each drawn on a tap; &options={"rooms_as":"tabs"} its options, as its raw
 *                        configuration writes them; &house=room-tabs a sheet's own house in place of every sheet's
 * ?frames=none           the house of the sheets asked for (every sheet's without `sheet`), none of their frames drawn:
 *                        a suite mounts its own cards in it (`fluvyCatalogue`, `fluvySheets`, `fluvyOutOfReach`)
 * ?viewtheme=Fluvy       the frames in a view Home Assistant themed (a dashboard's view, else the stage, as a section):
 *                        the look by the bundle's engine and its watch, Fluvy's theme file written on the view as Home
 *                        Assistant writes it (#72); &viewtheme=Fluvy%20Dark (or Light) the theme held to one mode
 *                        (#174); &viewtheme=Sandstone the same file under another name; &lookscope=dashboards the
 *                        look on the dashboard alone (see themes.ts)
 */
const params = new URLSearchParams(location.search);
const dark = params.get('mode') === 'dark';
const width = Number(params.get('width') ?? 360);
const dashboard = params.get('dashboard');
/** The automatic dashboard: the house of every sheet (or of one, `&house=`), its views drawn in place of a sheet's frames. */
const automatic = dashboard === 'auto';
const named = automatic ? params.get('house') : (dashboard ?? params.get('sheet'));
/** The sheet asked for; none for every sheet (`sheet=all`, or nothing named). */
const only = named === 'all' ? null : named;
const language = params.get('lang') ?? 'en';
const country = params.get('country') ?? undefined;
const clock = params.get('clock') === '12' ? '12' : undefined;
/** The house's status colours the URL asks for (none: every status the palette's). */
const statuses = parseStatuses(
  Object.fromEntries(STATUS_NAMES.map((name) => [name, params.get(name)])),
);
const tinted = statusesKey(statuses) !== '';

// a WebView without the top layer: the dropdown must place its menu itself
if (params.get('nopopover') === '1')
  Object.defineProperty(HTMLElement.prototype, 'showPopover', {
    value: undefined,
    configurable: true,
  });
// the Companion app's safe areas, as Home Assistant hands them on to every page (`?insets=44,34`: the top's, the bottom's)
const insets = params.get('insets')?.split(',').map(Number) ?? [];
if (insets.length && insets.every((px) => px >= 0)) {
  const [top = 0, bottom = top] = insets;
  document.documentElement.style.setProperty('--safe-area-inset-top', `${top}px`);
  document.documentElement.style.setProperty('--safe-area-inset-bottom', `${bottom}px`);
}
document.documentElement.dataset['mode'] = dark ? 'dark' : 'light';
document.documentElement.lang = language;
// the language's words before anything is drawn: a screenshot never catches the English fallback
await ensureLanguage(resolveLanguage(language, country));
if (params.get('theme') === 'off') {
  delete document.documentElement.dataset['palette'];
  document.documentElement.style.setProperty('--fluvy-theme', 'initial');
  // a dashboard that does not wear the look, as Home Assistant draws it: no palette of ours on the page, and the cards'
  // own tokens the look of the house (the look engine puts it there) — not the generated Linen
  const fallback = params.get('fallback');
  if (fallback) {
    document.documentElement.style.setProperty('--fluvy-palette', 'initial');
    setFallbackTokens(
      fallbackCss(
        {
          palette: isPaletteName(fallback) ? fallback : 'linen',
          shape: 'soft',
          pills: 'round',
        },
        statuses,
      ),
    );
  }
} // 'initial' beats the stylesheet's :root value; '' would only drop the inline one

/** The look the URL asks for, or null to keep the generated lab tokens (Linen, Soft). */
function requestedLook(): Look | null {
  const palette = params.get('palette');
  const shape = params.get('shape');
  const pills = params.get('pills');
  const accent = params.get('accent');
  if (!palette && !shape && !pills && !accent && !tinted) return null;
  const custom = accent
    ? parseCustomPalette({
        character: params.get('character') ?? 'vivid',
        base: params.get('base') ?? 'neutral',
        accent,
        fill: params.get('fill') ?? 'tint',
        highlight: params.get('highlight'),
        surface: params.get('surface'),
      })
    : null;
  return {
    palette: custom ?? (isPaletteName(palette) ? palette : 'linen'),
    shape: isShapeName(shape) ? shape : 'soft',
    pills: isPillName(pills) ? pills : 'round',
  };
}
const look = requestedLook();
const viewTheme = params.get('viewtheme');
// a themed view's page wears the look by the bundle's engine (themes.ts)
if (look && !viewTheme) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(lookRule(look, dark ? 'dark' : 'light', ':root', true, statuses));
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  document.documentElement.dataset['look'] = '1';
}

// the house's defaults for lights, as fluvy's settings would hand them to every card
const houseTint = LIGHT_TINTS.find((tint) => tint === params.get('lights'));
if (houseTint || params.has('bulbs'))
  setLightDefaults({ tint: houseTint ?? 'off', colors: params.get('bulbs') === '1' });

// the house's chart settings, as fluvy's settings would hand them to every card
if (params.has('charts')) {
  const charts: unknown = (() => {
    try {
      return JSON.parse(params.get('charts') ?? '');
    } catch {
      return {};
    }
  })();
  setChartDefaults({
    settings: parseChartSettings(charts),
    sets: parseSavedSeries((charts as { sets?: unknown } | null)?.sets),
  });
}

// the house's cards' surface, as fluvy's settings would hand it to every card
if (['opacity', 'blur', 'unavailable', 'border', 'stretch'].some((name) => params.has(name)))
  setCardDefaults(cardsFor(params));

// the house's colours as named (#250), as fluvy's settings would hand them to every card
if (params.get('exact') === '1') setExactDefault(true);

// the house's slider settings, as fluvy's settings would hand them to every card
if (params.has('sliders'))
  setSliderDefaults(
    parseSliderSettings(
      (() => {
        try {
          return JSON.parse(params.get('sliders') ?? '') as unknown;
        } catch {
          return {};
        }
      })(),
    ),
  );

// the person's hold to slide, as fluvy's settings would hand it to every slider
if (params.get('hold') === '1') setHoldToSlide(true);

// the person's unit of temperatures (#316: `&temperatures=F` or `C`), as fluvy's settings would hand it to every card
const temperatures = params.get('temperatures');
if (temperatures === 'C' || temperatures === 'F') setTemperatureDefault(temperatures);

// the levels in the house's icons, as fluvy's settings would turn them on: their chunk fetched, every card drawn again
// (the page is ready once they are)
const levels =
  params.get('levels') === '1'
    ? import('@fluvy/core/levels').then(({ levelOf }) => setLevelGlyphs(levelOf))
    : undefined;

// the house's details, as fluvy's settings would say them: the playground starts no look, so nobody says, and a card's
// details are Home Assistant's dialog (what every suite counts) until the page asks for Fluvy's sheets; the kinds
// whose sheets show their last 24 hours (#243) and those that keep their dial (#258), every kind until the page names
// them
if (params.get('sheets') === 'fluvy') {
  const kinds = (key: string) => () => {
    const named = params.get(key);
    return named === null ? undefined : parseSheetKinds(named.split(','));
  };
  setDetailsSheets(detailsSheets(() => 'fluvy', kinds('sheetsday'), kinds('sheetsdial')));
}

// this device in Lite: the house's settings above, turned down as the look turns them down
if (params.get('lite') === '1') {
  const worn = wornLite({
    motion: 'system',
    cards: cardDefaults(),
    charts: chartDefaults().settings,
  });
  setMotionPreference(worn.motion);
  setCardDefaults(worn.cards, true);
  setChartDefaults({ ...chartDefaults(), settings: worn.charts });
}

const activity = params.get('activity') === '1';
const history = params.get('history') === '1';
// the person's preference: the Activity page's timeline on a card
if (params.get('card') === '1') document.documentElement.setAttribute('fluvy-activity-card', '');
// the page's clock starts at `at` and runs on (screenshots of "today" that do not change with the day)
const at = params.get('at');
if (at) pinClock(at);
const panelTab = params.get('panel');
const panelStates = (params.get('state') ?? '').split(',').filter(Boolean) as PanelState[];
// the panel stands alone unless a sheet is named beside it; a fixture sheet is asked for by name
const fixture = only && !SHEETS[only] ? await loadFixture(only) : undefined;
/**
 * Nothing named and nothing else to show: the sheets' index, not every sheet drawn — the page's first draw of every
 * card, each fitting its text in a page that big, took tens of seconds. `sheet=all` still draws them all.
 */
const index =
  !named && !panelTab && !activity && !history && !automatic && params.get('frames') !== 'none';
const selected: Array<[string, SheetSpec]> =
  index || (panelTab && !only) || activity || history
    ? []
    : fixture && only
      ? [[only, fixture]]
      : Object.entries(SHEETS).filter(([name]) => !only || only === name);
const mock = createHouse(
  selected.map(([, sheet]) => sheet),
  {
    dark,
    language,
    country,
    clock,
    // the Energy date pickers' collections, on the range `?period=` names (today otherwise)
    period: MOCK_PERIODS.find((period) => period === params.get('period')),
    // &units=imperial (a sheet that stands alone in a house in °F and miles says so itself)
    units: params.get('units') === 'imperial' ? 'imperial' : undefined,
    templateDelay: params.has('template_delay') ? Number(params.get('template_delay')) : undefined,
    ws: panelTab ? PANEL_WS : undefined,
  },
);
/** Every card mounted, with the house its frame shows it. */
const cards: MountedCard[] = [];
mock.subscribe((hass: HomeAssistant) => {
  for (const { card, view } of cards) card.hass = view(hass);
});

const stage = document.getElementById('stage') as HTMLElement;
// the pencil's dialog stands alone: what Home Assistant opens on the dashboard, never inside the panel
if (panelTab && panelStates.includes('pencil'))
  underWay(mountPencil(stage, mock.hass(), panelStates.includes('written')));
else if (panelTab) mountPanel(stage, mock.hass(), panelTab, dark, panelStates);
if (history)
  mountHistory(
    stage,
    mock.hass(),
    language,
    params.get('live') !== '0',
    (params.get('moment') ?? undefined) as HistoryMoment | undefined,
  );
if (activity)
  mountActivity(
    stage,
    mock.hass(),
    language,
    params.get('live') !== '0',
    (params.get('moment') ?? undefined) as ActivityMoment | undefined,
    params.get('who') === '1',
  );
// the wall: this page as a wall panel over the sheet's frames (`?sheet=home&wall=1&moment=asleep`)
const wallMoment =
  params.get('wall') === '1' ? ((params.get('moment') ?? 'awake') as WallMoment) : undefined;
if (wallMoment)
  underWay(
    mountWall(document, () => mock.hass(), dark, wallMoment, wallSettingsFor(params, wallMoment)),
  );
const compare = (params.get('compare') ?? '').split(',').filter(isPaletteName);
const shape = params.get('shape');
/** The automatic dashboard asked for (`&template=`, `&options=`), and the house it is built from and drawn on. */
const strategy = automaticConfig(params);
const automaticHouse: (hass: HomeAssistant) => HomeAssistant =
  (automatic && SHEETS[params.get('house') ?? '']?.house) || ((hass) => hass);
/** A template asked for by name stands under its own views, as its header lists them: its tabs, then its pages. */
const ownViews =
  automatic && params.has('template')
    ? (await automaticViews(automaticHouse(mock.hass()), strategy)).map(
        ({ path, title, icon, tab }) => ({ path, title, icon, ...(tab ? {} : { subview: true }) }),
      )
    : undefined;
/** Where the frames go: the stage, or one column per compared palette with its look scoped to it. */
const columns = dashboard
  ? [
      mountDashboard(
        stage,
        { ...dashboardOptions(params), ...(ownViews ? { views: ownViews } : {}) },
        mock,
      ),
    ]
  : compare.length
    ? compare.map((palette) => {
        const column = document.createElement('div');
        column.className = 'pg-look';
        column.dataset['look'] = palette;
        const label = document.createElement('p');
        label.className = 'pg-look__name';
        label.textContent = palette;
        column.append(label);
        stage.append(column);
        return column;
      })
    : [stage];
if (compare.length) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(
    compare
      .map((palette) =>
        lookRule(
          {
            palette,
            shape: isShapeName(shape) ? shape : 'soft',
            pills: isPillName(params.get('pills')) ? (params.get('pills') as PillName) : 'round',
          },
          dark ? 'dark' : 'light',
          `[data-look="${palette}"]`,
          false,
          statuses,
        ),
      )
      .join(''),
  );
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}
/**
 * A frame in status colours of its own (`FrameSpec.statuses`): the look its column wears — a compared palette, the
 * URL's, else the generated Linen — in them, on the frame alone.
 */
const framesInStatuses = new CSSStyleSheet();
document.adoptedStyleSheets = [...document.adoptedStyleSheets, framesInStatuses];
const statusRules = new Set<string>();
/** A rule of a frame's own look, written once. */
function wearRule(rule: string): void {
  if (statusRules.has(rule)) return;
  statusRules.add(rule);
  framesInStatuses.replaceSync([...statusRules].join(''));
}
function wearStatuses(
  frame: HTMLElement,
  own: NonNullable<FrameSpec['statuses']>,
  column: HTMLElement,
): void {
  const worn = parseStatuses({ ...statuses, ...own });
  const key = statusesKey(worn);
  frame.dataset['statuses'] = key;
  const palette = column.dataset['look'];
  const base = look ?? { palette: DEFAULT_PALETTE, shape: DEFAULT_SHAPE, pills: DEFAULT_PILL };
  const scope = palette ? `[data-look="${palette}"] ` : '';
  wearRule(
    lookRule(
      isPaletteName(palette) ? { ...base, palette } : base,
      dark ? 'dark' : 'light',
      `${scope}[data-statuses="${key}"]`,
      false,
      worn,
    ),
  );
}
/**
 * A frame in a palette of its own (`FrameSpec.palette`): the page's look in it — its shape, its mode, the house's
 * status colours — on the frame alone, whatever palette the page or its column wears.
 */
function wearPalette(frame: HTMLElement, palette: PaletteChoice): void {
  const key = paletteKey(palette);
  frame.dataset['wears'] = key;
  const base = look ?? { palette: DEFAULT_PALETTE, shape: DEFAULT_SHAPE, pills: DEFAULT_PILL };
  wearRule(
    lookRule(
      { ...base, palette },
      dark ? 'dark' : 'light',
      `.pg-frame[data-wears="${key}"]`,
      false,
      statuses,
    ),
  );
}
/**
 * A frame on a page background of its own (`FrameSpec.background`, 1.19, #155): the layer's rules on the frame itself,
 * its marks and values as a dashboard's root carries them, in the look the page wears and its mode.
 */
const framesOnBackgrounds = new CSSStyleSheet();
framesOnBackgrounds.replaceSync(layerCss((mark) => `.pg-frame${mark}`));
document.adoptedStyleSheets = [...document.adoptedStyleSheets, framesOnBackgrounds];
function wearBackground(frame: HTMLElement, background: PageBackground): void {
  const base = look ?? { palette: DEFAULT_PALETTE, shape: DEFAULT_SHAPE, pills: DEFAULT_PILL };
  const style = backgroundStyle(background, base, dark);
  if (!style) return;
  frame.setAttribute('fluvy-bg', style.type);
  frame.toggleAttribute('fluvy-bg-blur', style.blur);
  frame.style.cssText += `;${styleText(style)}`;
}
const framed = params.get('frames') !== 'none' && !automatic;
for (const column of columns)
  for (const [name, sheet] of selected)
    for (const frame of framed ? sheet.frames : []) {
      // a picture of the sheet alone is not the dashboard's
      if (dashboard && frame.dashboard === false) continue;
      const mounted = mountFrame(name, frame, mock.hass(), {
        width,
        wearStatuses: (el, own) => wearStatuses(el, own, column),
        wearPalette,
        wearBackground,
      });
      cards.push(...mounted.cards);
      column.append(mounted.el);
    }
if (index) stage.append(sheetIndex());
if (viewTheme)
  await mountViewTheme(columns[0] ?? stage, {
    theme: viewTheme,
    look: look ?? { palette: DEFAULT_PALETTE, shape: DEFAULT_SHAPE, pills: DEFAULT_PILL },
    dark,
    statuses,
    dashboards: params.get('lookscope') === 'dashboards',
  });

/** Draws a view of the automatic dashboard in place of the one shown, its cards new, as a phone opens another tab. */
async function showAutomatic(path: string): Promise<void> {
  const column = columns[0] ?? stage;
  for (const frame of column.querySelectorAll(':scope > .pg-frame')) frame.remove();
  cards.length = 0;
  for (const frame of await automaticFrames(automaticHouse(mock.hass()), path, strategy)) {
    const mounted = mountFrame('auto', { ...frame, hass: automaticHouse }, mock.hass(), { width });
    cards.push(...mounted.cards);
    column.append(mounted.el);
  }
  // under its own header, the view is the one its tabs mark (a page behind them, the one its way back names)
  if (ownViews) huiRoot()?.open(path);
}
if (automatic) {
  await showAutomatic(params.get('view') ?? ownViews?.[0]?.path ?? 'home');
  // a tab's tap draws its view, as Home Assistant's does
  huiRoot()?.addEventListener('view-opened', (event) => {
    if (ownViews) void showAutomatic((event as CustomEvent<string>).detail);
  });
}

/**
 * The modules a tool reads in a page, by name (`fluvyModule`): the built playground (`vite build`, what the long passes
 * load) has no source path to import one from. The cards' heights as the automatic dashboard plans them, a row's value
 * cap, the playground's own house.
 */
const MODULES: Record<string, () => Promise<unknown>> = {
  'house-heights': () => import('@fluvy/cards/house-heights'),
  'row-end': () => import('@fluvy/cards/row-end'),
  hass: () => Promise.resolve(mockHass),
};

// the mock and the shared text measurer, for the interaction tests; the cards, the sheets and a house with entities out
// of reach, for a suite that mounts its own; the automatic dashboard's views; the page at rest and the modules a tool
// reads in it
Object.assign(window, {
  fluvyMock: mock,
  fluvyTextWidth: textWidth,
  // the house's defaults for lights changed in fluvy's settings: every card on the page draws again
  fluvyLightDefaults: setLightDefaults,
  // the house's cards' surface changed: every card wears it at once
  fluvyCardDefaults: setCardDefaults,
  fluvyCatalogue: catalogue,
  fluvySheets: SHEETS,
  fluvyOutOfReach: outOfReachView,
  fluvyAutomaticView: showAutomatic,
  fluvyAutomaticViews: () => automaticViews(automaticHouse(mock.hass()), strategy),
  fluvyResting: resting,
  fluvyAtRest: atRest,
  fluvyModule: (name: string) =>
    MODULES[name]?.() ?? Promise.reject(new Error(`the playground lends no module "${name}"`)),
});

defineIconStubs();
void Promise.all([document.fonts.ready, levels]).then(() =>
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      document.documentElement.dataset['ready'] = '1';
    }),
  ),
);

/** The sheets' index: a link to each sheet (the page's other parameters kept), and one to every sheet at once. */
function sheetIndex(): HTMLElement {
  const nav = document.createElement('nav');
  nav.className = 'pg-index';
  const link = (sheet: string, text = sheet): HTMLAnchorElement => {
    const query = new URLSearchParams(params);
    query.set('sheet', sheet);
    const a = document.createElement('a');
    a.href = `?${query}`;
    a.textContent = text;
    return a;
  };
  const title = document.createElement('h1');
  title.textContent = 'Fluvy playground';
  const note = document.createElement('p');
  note.append('A sheet to open, or ', link('all', 'every sheet at once'), ' (slow to draw).');
  const list = document.createElement('ul');
  for (const name of Object.keys(SHEETS).sort()) {
    const item = document.createElement('li');
    item.append(link(name));
    list.append(item);
  }
  nav.append(title, note, list);
  return nav;
}
