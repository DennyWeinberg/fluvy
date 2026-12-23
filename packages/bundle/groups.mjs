/*
 * Where each module of the build goes: the bundle's chunk groups, shared by `vite.config.ts` and the tests that hold a
 * family's words to its chunk (`src/english.test.ts`). A group holds what its test names and nothing it imports
 * (`includeDependenciesRecursively: false`); everything no group names lands in `core`, which every page loads — so a
 * family's English part (`core/src/i18n/locales/en/<part>.json`) is named by the family's group, or core keeps it.
 */

/**
 * A language's catalogue (English is in parts: its core part ships in core, a family's with the family): what a
 * dashboard draws, fetched the first time that language is spoken (`languages.mjs` cuts it).
 */
const LANGUAGE = /\/packages\/core\/src\/i18n\/locales\/([\w-]+)\.json/;

/**
 * A language's second part (1.29, `languages.mjs`): the words only the settings panel, the card editors and the pages
 * of ours draw, fetched the first time one of them opens. Named before the language's own part, whose test takes it
 * too.
 */
const LANGUAGE_PAGES = /\/packages\/core\/src\/i18n\/locales\/([\w-]+)\.json\?pages$/;

/**
 * What the pages and the settings panel share and a dashboard never needs: the date picker both pages open, the
 * time field inside it, the dropdown; and what the Activity and History pages share — the period they show and its
 * range, the sources they narrow to (`@fluvy/core/sources`), their floating layers, the CSV they write, their chrome's
 * sheet; and where the three show their menu button (beside a hidden sidebar). Fetched with whichever of them opens
 * first; core must not reach for any of it (a static import from core
 * would drag the chunk onto every dashboard — `finish.mjs` refuses such a build).
 */
const PAGES =
  /\/packages\/(cards\/src\/shared\/(date-picker|period|range|layers?|csv|page-menu)\.ts|core\/src\/sources\.ts|ui\/src\/(controls\/(time-field|select)|styles\/(generated\/)?page)\.ts)/;

/**
 * What only the Activity page uses (all of its folder but the takeover, Lit's `guard` directive its rows keep, and its
 * English): fetched the first time `/logbook` is opened.
 */
const ACTIVITY =
  /\/packages\/(cards\/src\/activity\/(?!takeover\.ts)|core\/src\/activity\/|ui\/src\/controls\/time-(rail|field)\.ts|core\/src\/i18n\/locales\/en\/activity\.json)|\/lit(-html)?\/directives\/guard\.js$/;

/**
 * What only the History page uses (its folder but the takeover, the window it reads — not `series.ts`, which the
 * sensor and energy cards draw their sparklines from, nor `spans.ts`, the stretches the chart engine's chunk carries —
 * and its English): fetched the first time `/history` is opened.
 */
const HISTORY =
  /\/packages\/(cards\/src\/history\/(?!takeover\.ts)|core\/src\/history\/(?!(series|spans)\.ts)|core\/src\/i18n\/locales\/en\/history\.json)/;

/**
 * Our history in Home Assistant's details dialog (all of its folder but the takeover, and its English): fetched the
 * first time a dialog shows it. It reads with the chart engine and the Chart card's readers, which every page fetched
 * as it started; the History page's own chunk is never asked for.
 */
const DETAILS_HISTORY =
  /\/packages\/(cards\/src\/details-history\/(?!takeover\.ts)|core\/src\/i18n\/locales\/en\/details\.json)/;

/**
 * Customise (1.20, #170: the Dashboards tab's section that edits an automatic dashboard's views and cards — what it
 * reads of the dashboard, what it changes of its `edit`, its rows, its sheet and its English): fetched the first time a
 * dashboard is customised, never by the panel's other tabs. Named before the panel, whose folder holds it.
 */
const CUSTOMISE =
  /\/packages\/(cards\/src\/panel\/customise\/|core\/src\/i18n\/locales\/en\/customise\.json)/;

/**
 * A dashboard's sidebar in the panel (1.21, #187: the Dashboards tab's section that writes `fluvy_sidebar:` without
 * YAML — the three choices, where it stands, its lists of cards in Home Assistant's stack editor, the YAML of a
 * dashboard kept in a file — and its English): fetched the first time a dashboard's sidebar is opened, never by the
 * panel's other tabs. Named before the panel, whose folder holds it.
 */
const SIDEBAR_EDITOR =
  /\/packages\/(cards\/src\/panel\/sidebar\/|core\/src\/i18n\/locales\/en\/sidebar-editor\.json)/;

/** Fluvy's settings panel (all of its folder but the switch that fetches it, and its English), what its Charts tab draws of the chart engine's (`engine/preview.ts`), the community palettes its gallery lists and the little house its preview answers taps with: fetched when `/fluvy` is opened. */
const PANEL =
  /\/packages\/(cards\/src\/(panel\/(?!on-demand\.ts)|chart\/engine\/preview\.ts)|tokens\/src\/palettes\/community\/|demo-home\/src\/simulate\.ts|core\/src\/i18n\/locales\/en\/panel\.json)/;

/**
 * The naming words (every language's, what the automatic dashboards read a house's names by: `words.generated.ts`)
 * and the rule that reads a switch's name as a lamp's (1.23, #219: `shared/lamps.ts`): fetched with the strategy, and
 * by the first Room lights or Room card asked for `lamp_switches`, never by a dashboard that asks for neither.
 */
const WORDS = /\/packages\/cards\/src\/(strategy\/words\.generated|shared\/lamps)\.ts/;

/** The automatic dashboard's strategy (all of its folder but the definer, and its English): fetched when a dashboard asks for it. */
const STRATEGY =
  /\/packages\/(cards\/src\/strategy\/(?!define\.ts)|core\/src\/i18n\/locales\/en\/strategy\.json)/;

/**
 * The heights counted with the house (what an entity's capabilities draw, what a room holds): the strategy's, fetched
 * with it; every page carries the cards' heights from their configs alone.
 */
const HOUSE_HEIGHTS = /\/packages\/cards\/src\/house-heights\.ts/;

/** Wall mode (the controller in core — its switch stays in core's chunk — and the screensaver, corner and toast in cards; their words are core's `wall`): fetched only on a device that is a wall. */
const WALL = /\/packages\/(core\/src\/wall\/(?!start\.ts)|cards\/src\/wall\/)/;

/**
 * The weather card (its forecast strips and rows) and the Compass card (#209, its English; its editor goes with the
 * forms): fetched when first wanted and defined as they land.
 */
const WEATHER =
  /\/packages\/(cards\/src\/(weather-cards\.ts|weather\/|compass\/)|core\/src\/i18n\/locales\/en\/compass\.json)/;

/**
 * The calendar card (its views, what reads its events and its sheet; its editor goes with the forms): fetched when
 * first wanted and defined as it lands, as the weather card is (`calendar-family.ts` stays in core: the tag, the
 * height).
 */
const CALENDAR =
  /\/packages\/(cards\/src\/(calendar-cards\.ts|calendar\/)|ui\/src\/styles\/(generated\/)?calendar\.ts)/;

/**
 * The media family (the player and the now-playing strip, what only they share, the player's sheet and their
 * English): fetched when first wanted and defined as it lands, as the energy family is (`media-family.ts` stays in
 * core: the tags, the heights).
 */
const MEDIA =
  /\/packages\/(cards\/src\/(media-cards\.ts|media\/|now-playing\/|shared\/media\.ts)|ui\/src\/styles\/(generated\/)?media\.ts|core\/src\/i18n\/locales\/en\/media\.json)/;

/** The history bars' readings (`readings.ts`, the resets and the steps; `history.ts`, the recorder's history): fetched by the first card that needs them. */
const HISTORY_BARS_READINGS = /\/packages\/cards\/src\/history-bars\/(readings|history)\.ts/;

/**
 * The chart engine (its scales, paths, bars, axes, rings, styles and sheet, the gauges that move and their English,
 * the tokens' fitting of a house's set of series colours, and a thing's states as stretches, `@fluvy/core/spans`, which
 * the History page, the details dialog and the Chart card lay theirs from): fetched as the bundle starts. A core card
 * reaches it through `shared/chart-load.ts` (a dynamic import: the sensor's chart waits on it behind the skeleton it
 * shows while its history loads), a card in a lazy chunk (energy, history bars, the History page, the Chart card) by a
 * static import from its own chunk.
 */
const CHART =
  /\/packages\/(cards\/src\/chart\/(engine\/|english\.ts)|tokens\/src\/build\/series\.ts|core\/src\/history\/spans\.ts|core\/src\/i18n\/locales\/en\/chart\.json)/;

/**
 * The Chart card (the card, what reads its series — history, statistics, a list in an attribute, a forecast — its
 * editor and its English, a part of its own): fetched when first wanted and defined as it lands, as the items card
 * is (`chart-family.ts` stays in core: the tag, the height). A chunk of its own beside the engine's: the sensor's
 * chart waits on that one, which stays as small as it can. Named after the engine: the engine's English is its own.
 */
const CHART_CARD =
  /\/packages\/(cards\/src\/(chart-cards\.ts|chart\/)|core\/src\/i18n\/locales\/en\/chart-card\.json)/;

/**
 * The Energy period card (the strip that drives an Energy date picker's collection, its picker, its sheet and its
 * English; the period's words its followers share are the energy family's, which it imports first) and the Energy
 * usage card (its series and its English): fetched when first wanted, as the energy family is, and named before it.
 */
const ENERGY_PERIOD =
  /\/packages\/(cards\/src\/(energy-period-cards\.ts|energy-(period|usage)\/)|core\/src\/i18n\/locales\/en\/energy-(period|usage)\.json)/;

/**
 * The energy family (its cards, the flow's drawing and motion, the model they share, every `energy/` helper but the
 * head's fitting, which the other cards use, its sheet and the family's English): fetched when first wanted —
 * `index.ts` announces the cards, `core/src/families.ts` fetches this — and defined as it lands. Home Assistant
 * builds a card again the moment its tag is defined, so a dashboard with energy on it shows it; one without never
 * fetches it.
 */
const ENERGY =
  /\/packages\/(cards\/src\/(energy-cards\.ts|energy\/(?!head\.ts)|energy-flow\/|energy-model\/|energy-devices\/|production\/|history-bars\/|balance\/|grid\/|batteries\/|bms\/|ev-charger\/|sankey\/|score\/|meters\/)|ui\/src\/styles\/(generated\/)?energy\.ts|core\/src\/i18n\/locales\/en\/energy\.json)/;

/** The cameras' sheet: fetched the first time a Cameras card's round opens it, never by a dashboard that only shows them. */
const CAMERAS_SHEET = /\/packages\/cards\/src\/camera\/sheet\//;

/**
 * The devices family (the lock, the alarm and its keypad, the camera and the cameras, the 3D printer, the rows the
 * lock, the alarm and the camera are built on, the job's times the appliances share, the motion sensor a camera's
 * device carries, and their English): fetched when first wanted and defined as it lands, as the energy family is
 * (`devices-family.ts` stays in core: the tags, the heights). The Entities card reads only a row's type of
 * `lock/rows.ts`, by an `import type` the build erases: an `import { type … }` it keeps, and every page would load
 * this chunk.
 */
const DEVICES =
  /\/packages\/(cards\/src\/(devices-cards\.ts|devices\/|camera\/|alarm\/|lock\/|printer\/|shared\/(job-time|motion)\.ts)|core\/src\/i18n\/locales\/en\/(devices|job)\.json)/;

/** The appliances' pictures (one product drawing a kind): fetched by the first card that draws one, never at start. */
const APPLIANCE_ART = /\/packages\/cards\/src\/appliance\/art\//;

/**
 * The appliances family (the washer, the dryer, the dishwasher and their kin, the matcher that reads a name among
 * classes of words — the strategy reads its switches through it too, as it reads the kinds — and their English):
 * fetched when first wanted and defined as it lands.
 */
const APPLIANCES =
  /\/packages\/(cards\/src\/(appliances-cards\.ts|appliance\/|shared\/words\.ts)|core\/src\/i18n\/locales\/en\/appliances\.json)/;

/**
 * The schedule sheet (its targets, day chips and moment rows): fetched the first time a schedule is opened or added,
 * never by a dashboard that only lists; it reaches the page controls (the time field) through the pages chunk.
 */
const AUTOMATIONS_SHEET = /\/packages\/cards\/src\/automations\/sheet\//;

/**
 * The automations family (the card, its words' layout, the schedule model, the store and the family's English):
 * fetched when first wanted and defined as it lands, as the devices family is (`automations-family.ts` stays in
 * core: the tag, the height).
 */
const AUTOMATIONS =
  /\/packages\/(cards\/src\/(automations-cards\.ts|automations\/)|core\/src\/i18n\/locales\/en\/automations\.json)/;

/** The alerts' sheet: fetched the first time it is opened, never by a dashboard that only lists. */
const ALERTS_SHEET = /\/packages\/cards\/src\/alerts\/sheet(\.ts|\/)/;

/** The alerts family (the card, what it watches, and its English): fetched when first wanted, defined as it lands. */
const ALERTS =
  /\/packages\/(cards\/src\/(alerts-cards\.ts|alerts\/)|core\/src\/i18n\/locales\/en\/alerts\.json)/;

/**
 * The template card (its card and its English): fetched when first wanted
 * and defined as it lands, as the weather card is (`template-family.ts` stays in core: the tag, the height).
 */
const TEMPLATE =
  /\/packages\/(cards\/src\/(template-cards\.ts|template\/)|core\/src\/i18n\/locales\/en\/template\.json)/;

/**
 * The Rounds card (1.23, #224: its card and its English; its editor goes with the forms, the rounds it draws with the
 * quick actions): fetched when first wanted and defined as it lands, as the template card is (`rounds-family.ts`
 * stays in core: the tag, the height, the lines its rounds stand in).
 */
const ROUNDS =
  /\/packages\/(cards\/src\/(rounds-cards\.ts|rounds\/)|core\/src\/i18n\/locales\/en\/rounds\.json)/;

/**
 * The Thermostats card (1.23, #230, #219: its card, what it reads of the house and its English; its editor goes with
 * the forms, what a thermostat is doing and its model with the Thermostat card): fetched when first wanted and
 * defined as it lands, as the template card is (`thermostats-family.ts` stays in core: the tag, the height).
 */
const THERMOSTATS =
  /\/packages\/(cards\/src\/(thermostats-cards\.ts|thermostats\/)|core\/src\/i18n\/locales\/en\/thermostats\.json)/;

/**
 * The Rooms card (1.23, #225: its card, where the house's rooms open and its English; its editor goes with the forms,
 * its rounds with the quick actions, the rooms' glyphs it draws with their set, `glyphs-rooms`): fetched as the bundle
 * starts and defined as it lands, as the Rounds card is (`rooms-family.ts` stays in core: the tag, the height, the
 * house's rooms).
 */
const ROOMS =
  /\/packages\/(cards\/src\/(rooms-cards\.ts|rooms\/)|core\/src\/i18n\/locales\/en\/rooms-card\.json)/;

/**
 * The Waste collection card (1.27, #282: its card, what it reads of a type's sensor or calendar, the kinds of waste
 * and their glyphs, and its English; its editor goes with the forms, the calendars' events with the calendar card):
 * fetched when first wanted and defined as it lands, as the Rounds card is (`waste-family.ts` stays in core: the
 * tag, the height).
 */
const WASTE =
  /\/packages\/(cards\/src\/(waste-cards\.ts|waste\/)|core\/src\/i18n\/locales\/en\/waste\.json)/;

/**
 * The web page card (its card, what it decides of an address and a plate's rounds, and its English): fetched when first
 * wanted and defined as it lands, as the template card is (`web-family.ts` stays in core: the tag, the height).
 */
const WEB =
  /\/packages\/(cards\/src\/(web-cards\.ts|web\/)|core\/src\/i18n\/locales\/en\/web\.json)/;

/**
 * What each card is (1.22, #193: the line the card picker's search reads and Customise's list says under each name, in
 * English, and what hands it to the picker's list): fetched as the bundle starts. The cards' names are core's
 * (`cards`), so the list names them from the first.
 */
const ABOUT = /\/packages\/(cards\/src\/about\.ts|core\/src\/i18n\/locales\/en\/cards-about\.json)/;

/**
 * The Expander card's editor (1.20, #180: its form, and the element that sets Home Assistant's own stack editor under
 * it for the cards it holds) and the Swipe card's and the Stack card's, built on it (1.22, #206; 1.27, #275): fetched
 * the first time one of them is edited, never by a dashboard. Named before the forms and the cards, whose patterns
 * would take them.
 */
const EXPANDER_EDITOR =
  /\/packages\/cards\/src\/(expander\/expander|swipe\/swipe|stack\/stack)-editor\.ts$/;

/**
 * The fields the editors of the forms and those of the families share (1.29): the Chart section, which was the chart
 * engine's (`chart/engine/fields.ts`), an Energy date picker's key (`energy/collection-field.ts`), which was the energy
 * family's, and the media players' controls (`shared/media-fields.ts`): fetched with the first editor that draws one.
 */
const SHARED_FIELDS =
  /\/packages\/cards\/src\/(chart\/engine\/fields|energy\/collection-field|shared\/media-fields)\.ts$/;

/**
 * The family cards' editors (1.29: each family chunk carried its cards' editors, which every page showing one of its
 * cards downloaded): each card's in a module of its own beside it (`weather/weather-editor.ts`, `Card.editor()`), with
 * what only its family's editors use (the alerts' list, the appliances' fields, the energy sources' measures), in a
 * chunk a family, named after the family's (`weather-forms`): fetched the first time one of the family's cards is
 * edited, never by a dashboard. Named before the forms and the families, whose patterns would take them.
 */
const FAMILY_FORMS = {
  weather: /\/packages\/cards\/src\/weather\/weather-editor\.ts$/,
  media: /\/packages\/cards\/src\/now-playing\/now-playing-editor\.ts$/,
  'chart-card': /\/packages\/cards\/src\/chart\/chart-editor\.ts$/,
  'energy-period': /\/packages\/cards\/src\/(energy-period|energy-usage)\/\1-editor\.ts$/,
  energy:
    /\/packages\/cards\/src\/((balance|batteries|bms|energy-devices|ev-charger|grid|meters|production|sankey|score)\/\2-editor|energy\/sources-editor)\.ts$/,
  devices: /\/packages\/cards\/src\/(camera\/cameras?|printer\/printer)-editor\.ts$/,
  appliances: /\/packages\/cards\/src\/appliance\/(appliances?-editor|form)\.ts$/,
  automations: /\/packages\/cards\/src\/automations\/automations-editor\.ts$/,
  alerts: /\/packages\/cards\/src\/alerts\/(alerts-editor|form)\.ts$/,
  items: /\/packages\/cards\/src\/items\/items-editor\.ts$/,
  web: /\/packages\/cards\/src\/web\/web-editor\.ts$/,
};

/**
 * The Expander card (1.20, #180: its card, what holds the cards it folds, what remembers how it was left, and its
 * English): fetched when first wanted and defined as it lands, as the web page card is (`expander-family.ts` stays
 * in core: the tag, the height).
 */
const EXPANDER =
  /\/packages\/(cards\/src\/(expander-cards\.ts|expander\/)|core\/src\/i18n\/locales\/en\/expander\.json)/;

/**
 * The Swipe card (1.22, #206: its card, what remembers where it was left, what a finger's drag is theirs on, and its
 * English; its editor goes with the Expander's): fetched when first wanted and defined as it lands, as the Expander
 * is (`swipe-family.ts` stays in core: the name, the height). It holds its cards as the Expander does, with the
 * Expander's chunk.
 */
const SWIPE =
  /\/packages\/(cards\/src\/(swipe-cards\.ts|swipe\/)|core\/src\/i18n\/locales\/en\/swipe\.json)/;

/**
 * The Stack card (1.27, #275: its card and its English; its editor goes with the Expander's): fetched as the bundle
 * starts and defined as it lands, as the Expander is (`stack-family.ts` stays in core: the name, the height). It holds
 * its cards as the Expander does, with the Expander's chunk.
 */
const STACK =
  /\/packages\/(cards\/src\/(stack-cards\.ts|stack\/)|core\/src\/i18n\/locales\/en\/stack\.json)/;

/**
 * A dashboard's own sidebar (1.21, #187: the element beside the views, what reads `fluvy_sidebar:`, what puts it in
 * Home Assistant's view row, and its English): fetched by the first dashboard whose configuration asks for one, never
 * by a dashboard without the key. It builds its cards as the Expander does, with the Expander's chunk.
 */
const SIDEBAR = /\/packages\/(cards\/src\/sidebar\/|core\/src\/i18n\/locales\/en\/sidebar\.json)/;

/**
 * The Slider card (its card on the tile's and its English; its editor goes with the forms; the ruler, the head, the
 * value row and the scales it reads with are core's, the light card's and the tile's): fetched when first wanted and
 * defined as it lands, as the web page card is (`slider-family.ts` stays in core: the tag, the height).
 */
const SLIDER =
  /\/packages\/(cards\/src\/(slider-cards\.ts|slider\/)|core\/src\/i18n\/locales\/en\/slider\.json)/;

/**
 * The ring (1.20): the disc of four arrows round a middle key that the TV remote's D-pad and the robot's drive pad
 * both draw (`shared/ring.ts`), in a chunk of its own so neither carries the other's card.
 */
const RING = /\/packages\/cards\/src\/shared\/ring\.ts/;

/**
 * The drive pad (1.20, #178: the ring with Stop in its middle, a robot's remote control from its start to its stop,
 * its sheet): fetched by the first Vacuum card that draws a Drive command, never by a dashboard without one.
 */
const VACUUM_DRIVE = /\/packages\/cards\/src\/vacuum\/drive\//;

/**
 * The robot's map and the card's presets (1.26, #265: the map's element with its picture moved and enlarged, what
 * reads a map's calibration and its rooms, each integration's calls for a room, a zone and a point, the presets'
 * chips and their runs, and the map's English): fetched by the first Vacuum card whose config names a map or
 * presets, never by a dashboard without one. Its editor's words go with the forms.
 */
const VACUUM_MAP =
  /\/packages\/(cards\/src\/vacuum\/map\/|core\/src\/i18n\/locales\/en\/vacuum-map\.json)/;

/**
 * The Cover card (the blind's, the garage door's, the gate's and the valve's card, its sheet and its own English; its
 * editor goes with the forms, what the details sheet and a tile say of a cover too is core's, and so is
 * `cover/common.ts`, what the fan, the vacuum, the details sheets and four more cards share with it): fetched when
 * first wanted and defined as it lands, as the Vacuum card is (`cover-family.ts` stays in core: the tag, the
 * height). It left core in 1.22.
 */
const COVER =
  /\/packages\/(cards\/src\/(cover-cards\.ts|cover\/(?!common\.ts))|ui\/src\/styles\/(generated\/)?cover\.ts|core\/src\/i18n\/locales\/en\/cover\.json)/;

/**
 * The Vacuum card (the robot's and the mower's card, which robots a hand can drive and how, and the drive pad's
 * English; its editor goes with the forms, its own words are core's: the alerts say one of them): fetched when first
 * wanted and defined as it lands, as the Slider card is (`vacuum-family.ts` stays in core: the tag, the
 * height). It left core in 1.20.
 */
const VACUUM =
  /\/packages\/(cards\/src\/(vacuum-cards\.ts|vacuum\/)|core\/src\/i18n\/locales\/en\/vacuum\.json)/;

/**
 * What says what a thermostat is doing (1.21, #185: its action, and what it reads of its valve, its window and its
 * battery) and the tones of its modes and actions, which the Thermostat card and the appliances draw too: fetched as
 * the bundle starts, so a tile and a room's climate row asked to say it do from their first render, without the
 * Thermostat card's chunk (1.29). Named before it.
 */
const DOING = /\/packages\/cards\/src\/thermostat\/(doing|tones)\.ts/;

/**
 * The Thermostat card (the climate's, the water heater's and the humidifier's card and its rules; its editor goes with
 * the forms, what says what a thermostat is doing with its own chunk, its words are core's — the gauge and the
 * schedules say some of them — but for its own, #215's room): fetched when first wanted and defined
 * as it lands, as the Vacuum card is (`climate-family.ts` stays in core: the tag, the height, and the way to that
 * reading for a tile and a room's row asked to say it). It left core in 1.21.
 */
const CLIMATE =
  /\/packages\/(cards\/src\/(climate-cards\.ts|thermostat\/)|ui\/src\/styles\/(generated\/)?climate\.ts|core\/src\/i18n\/locales\/en\/thermostat\.json)/;

/**
 * The platforms' logos (1.18, #143): the marks of Simple Icons and Material Design Icons adapted to the grid, and
 * Fluvy's monograms for the rest, each registered as `app:<id>` as the chunk lands — fetched by the first remote card
 * that draws an app, never at start, never by a dashboard without one.
 */
const APP_LOGOS = /\/packages\/cards\/src\/app-logos\//;

/**
 * The TV remote card (1.18, #143: its card, its keys and the integrations' commands for them, the platforms it
 * knows by name, and its English; its editor goes with the forms): fetched when first wanted and defined as it
 * lands, as the Slider card is (`remote-family.ts` stays in core: the tag, the heights).
 */
const REMOTE =
  /\/packages\/(cards\/src\/(remote-cards\.ts|remote\/)|core\/src\/i18n\/locales\/en\/remote\.json)/;

/**
 * The Vehicle card (its card, what finds a car's entities and folds its integration's words, its glyphs and its
 * English): fetched when first wanted and defined as it lands, as the Slider card is (`vehicle-family.ts` stays in
 * core: the tag, the height). It reads its charge on the car charger's marked ruler, with the energy family.
 */
const VEHICLE =
  /\/packages\/(cards\/src\/(vehicle-cards\.ts|vehicle\/)|core\/src\/i18n\/locales\/en\/vehicle\.json)/;

/**
 * The Heating schedule card's sheet (1.23, #229: a day's times, a day copied to others, the presets and their
 * temperatures, what it writes): fetched the first time the card is tapped, never by a dashboard that only shows the
 * week; it reaches the page controls (the time field, the dropdown) through the pages chunk.
 */
const SCHEDULE_SHEET = /\/packages\/cards\/src\/schedule\/sheet\//;

/**
 * The Heating schedule card (1.23, #229: its card, the week and the automation it reads and writes, its store and its
 * English; its editor goes with the forms): fetched when first wanted and defined as it lands, as the Vehicle card
 * is (`schedule-family.ts` stays in core: the tag, the height).
 */
const SCHEDULE =
  /\/packages\/(cards\/src\/(schedule-cards\.ts|schedule\/)|core\/src\/i18n\/locales\/en\/schedule\.json)/;

/**
 * Fluvy's own details (1.20, #162: the sheets of a light, a thermostat, a cover, a player and a fan, what they share
 * and their English): fetched the first time a card opens one, never by a dashboard nobody opens details on
 * (`details-family.ts` stays in core: which entities have a sheet, who opens it).
 */
const DETAILS = /\/packages\/(cards\/src\/details\/|core\/src\/i18n\/locales\/en\/sheets\.json)/;

/**
 * A device's details sheet (1.27, #289: the sheet that holds a robot's, a lock's, an alarm's, a camera's, a printer's,
 * an appliance's or a car's own card, and what finds that card for an entity): fetched the first time one opens, after
 * the sheets' own chunk; the cards it holds are their families', fetched first where they have not landed.
 */
const DETAILS_DEVICES = /\/packages\/cards\/src\/details-devices\//;

/** The items' sheet: fetched the first time an item of an Items card is tapped, never by a dashboard that only lists. */
const ITEMS_SHEET = /\/packages\/cards\/src\/items\/sheet\//;

/**
 * The Items card (the card, its fields and presets, and its English): fetched when first wanted and defined as it
 * lands, as the template card is (`items-family.ts` stays in core: the tag, the height).
 */
const ITEMS =
  /\/packages\/(cards\/src\/(items-cards\.ts|items\/)|core\/src\/i18n\/locales\/en\/items\.json)/;

/**
 * The light card's colour controls (the quick colours' table and row, the hue maths) and the quick colours' grammar
 * they share with the light's editor (`swatches.ts`): fetched by the first colour bulb drawn, or with the forms.
 */
const LIGHT_COLOUR = /\/packages\/cards\/src\/light\/(colour|swatches)\.ts/;

/**
 * Colours worn as they are named (1.25, #250): Home Assistant's own value for each of its colour names
 * (`HA_STANDARD_COLORS`) and the family a colour wears exactly (`@fluvy/tokens/exact`) — fetched by the first card that
 * asks for its colours exactly, or as the house does, and with the light card's colours, a bulb asked for a colour by
 * its name glowing Home Assistant's own; a house of the palette's tones never pays for it.
 */
const EXACT = /\/packages\/tokens\/src\/(ha\/standard|build\/exact)\.ts/;

/** The room lights' colour sheet and its hue wheel (#137): fetched the first time a card's colour round is tapped. */
const LIGHTS_COLOUR = /\/packages\/cards\/src\/lights\/sheet\//;

/**
 * What 1.26 gave the Room lights card (#261: each light a list's row, and what ends its head as it says, a badge or
 * nothing): fetched by the first card asked for either, its first frame waiting for it as a see-through card's does
 * for its sheet; a dashboard of rounds, chips and tiles that say nothing never pays for it.
 */
const LIGHTS_ROWS = /\/packages\/cards\/src\/lights\/rows\.ts/;

/**
 * What 1.27 gave the Room card (#292: its readouts alone as a strip of their own, the room's name over them, the
 * readouts a person lists and their sheet): fetched by the first room asked for any of it, its first frame waiting
 * for it; a dashboard whose rooms ask for none never pays for it.
 */
const ROOM_STRIP = /\/packages\/cards\/src\/room\/strip\.ts/;

/**
 * The Room card's square (1.28, #343: its name, its picture or its circle, its first readout large and its quick
 * actions under a hairline, and its sheet): fetched with the quick actions by the first room asked for it, its first
 * frame waiting for both; a dashboard whose rooms ask for none never pays for it.
 */
const ROOM_SQUARE = /\/packages\/cards\/src\/room\/square\.ts/;

/**
 * What 1.28 gave the Room card (#319: the rows a person lists, in their order, its blinds' and its fans' among them,
 * and their English): fetched by the first room that lists its rows, its first frame waiting for it, and with the
 * strategy, whose heights count them; a dashboard whose rooms list none never pays for it.
 */
const ROOM_ROWS =
  /\/packages\/(cards\/src\/room\/rows\.ts|core\/src\/i18n\/locales\/en\/room-rows\.json)/;

/**
 * What the greeting draws beyond its words (1.26, #260: its date and its weather as buttons of their own, a line of
 * quick actions under it, and their sheet): fetched by the first greeting whose config asks for any of it. The
 * greeting itself is core's, the first thing a dashboard paints, and never waits for it; its rounds are the quick
 * actions'.
 */
const HELLO_MORE = /\/packages\/cards\/src\/hello\/more\.ts/;

/**
 * The People card's compact row (1.29, #351: everyone in a short row of faces, a phone's, their phones' batteries as
 * badges, and its sheet): fetched by the first card asked for it, its first frame waiting for it; a dashboard whose
 * People cards keep their grid or their rows never pays for it.
 */
const PEOPLE_COMPACT = /\/packages\/cards\/src\/people\/compact\.ts/;

/**
 * The To-do card's list laid out by due date (1.29, #357: the items due within a period, the overdue ones with them,
 * and the order they stand in, as Home Assistant's own card reads both): fetched by the first card asked for either,
 * its first frame waiting for it; a dashboard whose lists ask for neither never pays for it.
 */
const TODO_ARRANGE = /\/packages\/cards\/src\/todo\/arrange\.ts/;

/**
 * The Light card's effects (1.29, Discussion #312: chips under their label, or the one running whose list opens from
 * it): fetched by the first card asked to show them, its first frame waiting for it; a dashboard whose lights show
 * none never pays for it.
 */
const LIGHT_EFFECTS = /\/packages\/cards\/src\/light\/effects\.ts/;

/**
 * A list folded behind its "N more" row (1.27, #290: what cuts it and draws the row that opens the rest): fetched by
 * the first card whose config asks for a fold, its first frame waiting for it, and with the chunks of the rows that
 * fold (a device's, the Room lights card's); a dashboard whose lists fold none never pays for it.
 */
const FOLD = /\/packages\/cards\/src\/shared\/fold\.ts/;

/**
 * Readings beside what a card already says (1.28: a list row's values, #302 #340; a heading's badges, #314; a person's
 * line, #303): what reads them, fits them and draws them, their sheet and their English — fetched by the first card
 * whose config asks for one, its first frame waiting for it; a dashboard whose cards ask for none never pays for it.
 */
const READINGS =
  /\/packages\/(cards\/src\/shared\/readings\.ts|core\/src\/i18n\/locales\/en\/readings\.json)/;

/**
 * The rounds (their sets, levels, taps, holds and states, #113, #205) and the list row that ends in them (1.23): a
 * room's quick actions, the Rounds card's and a row's; and a card's keys and its line of rounds (#284: the Vehicle
 * card's controls, the keys of the person's own and the quick actions on a card of one device, `shared/buttons.ts`).
 * Fetched as the bundle starts, so a room card draws them from its first render (`room-card.ts`
 * asks for them itself where it is drawn first). The Entities card reads colours on every page now, so
 * `colour-word` belongs to core (#368). The Rooms and Template cards also share how a template says on
 * (`active-word`) here, so neither card has to fetch the other.
 */
const QUICK_ACTIONS =
  /\/packages\/cards\/src\/(room\/quick-actions|shared\/(rounds(-row)?|buttons|active-word))\.ts/;

/** The icons a view's name says, for a tab row asked for icons whose views have none: fetched the first time it is. */
const VIEW_ICONS = /\/packages\/core\/src\/look\/view-icons\.ts/;

/**
 * What a see-through card wears (1.15, #121): its sheet and what writes its own fills at its opacity — fetched by the
 * first card under 100 %, or as the house asks for them; a dashboard of solid cards never pays for it.
 */
const GLASS = /\/packages\/(core\/src\/look\/glass|ui\/src\/styles\/(generated\/)?glass)\.ts/;

/**
 * What a card quiet out of reach wears (1.16, #126): its sheet — fetched by the first card that is one, or as the house
 * asks for it; a dashboard of dashed cards never pays for it.
 */
const QUIET = /\/packages\/(core\/src\/look\/quiet|ui\/src\/styles\/(generated\/)?quiet)\.ts/;

/**
 * What reads a card's thresholds (1.22, #204: their values — a figure, an entity's reading, a template's answer — the
 * band a reading is in, the stretches a chart colours): fetched by the first card that names one, its first frame
 * waiting for it as a see-through card's does for its sheet; a dashboard whose cards name none never pays for it.
 */
const THRESHOLDS = /\/packages\/cards\/src\/shared\/thresholds\.ts/;

/**
 * What draws a round's gauge (1.26, #257: the arc, the arc from zero, the sector and the flood, what they read and
 * their sheet): fetched by the first card whose rounds name one, its first frame waiting for it; a dashboard of plain
 * rounds never pays for it.
 */
const ROUND_GAUGE = /\/packages\/cards\/src\/shared\/round-gauge\.ts/;

/**
 * The controls that set a number in place (1.23, #218: a row's value between − and + on the Entities card, a figure
 * typed on it and on the Helpers card, and their sheet; 1.27, #297: a number's − and + on its tile): fetched by the
 * first card that asks for one, its first frame waiting for them; a dashboard whose cards ask for none never pays for
 * them.
 */
const NUMBER_CONTROLS = /\/packages\/cards\/src\/shared\/number-controls\.ts/;

/**
 * Home Assistant's own map on a plate of ours (1.26, #266: what makes it through Home Assistant's card helpers once
 * its plate has a box, fits it again as the plate's size settles and tells it the house and the page's mode) — fetched
 * by the first Map card drawn as a map and the first Vehicle card asked for one; a dashboard without a map never pays
 * for it. It left core in 1.26.
 */
const HA_MAP = /\/packages\/cards\/src\/shared\/ha-map\.ts/;

/**
 * The slider styles (1.18, #144): the bar, the liquid and a tile's fill the ruler draws when asked, and their sheet —
 * fetched by the first ruler asked for one, or as the house asks for them; a house of rulers never pays for them.
 */
const SLIDER_STYLES =
  /\/packages\/ui\/src\/(controls\/slider-styles|styles\/(generated\/)?slider-styles)\.ts/;

/**
 * The switch styles (1.20, #177): the wall rocker a tile draws in its switch's place when asked — what a tile's
 * entity makes of it (`tile/rocker.ts`), its drawing and its sheet — fetched by the first tile asked for one; a house
 * of toggles never pays for them.
 */
const SWITCH_STYLES =
  /\/packages\/(cards\/src\/tile\/rocker|ui\/src\/(controls\/switch-styles|styles\/(generated\/)?switch-styles))\.ts/;

/**
 * A compact tile's line of its own (1.27, Discussion #262): the tile as its own slider and the rounds at its end —
 * its band, its entity's own controls and its sheet — fetched by the first tile asked for either; a house of plain
 * tiles never pays for it.
 */
const TILE_LINE = /\/packages\/cards\/src\/tile\/line\.ts/;

/**
 * A tile's level as its card holds it (1.27, #297): the one `Level` an entity that a compact tile's own slider and a
 * number's − and + on its tile both set, so a drag and a step say one figure — in a chunk of its own so neither
 * carries the other's, fetched with the first of the two; a house of plain tiles never pays for it.
 */
const TILE_LEVEL = /\/packages\/cards\/src\/shared\/tile-level\.ts/;

/**
 * Temperatures in a unit a person or a card chose (1.28, #316): `hass` as a view with every temperature in that unit,
 * what the recorder answers it in it, and the maths of the unit and of a thermostat's steps — fetched as a person or
 * a card first chooses one; a house read in its own unit never pays for it.
 */
const TEMPERATURES = /\/packages\/core\/src\/temperatures\//;

/**
 * The page's background (1.19, #155): the layer under a dashboard's view that draws it, its marks and its sheet —
 * fetched by the first dashboard that wears one, or with the settings panel (its preview); a house of plain pages
 * never pays for it.
 */
const BACKGROUND = /\/packages\/core\/src\/look\/background-layer\.ts/;

/**
 * This device's sidebar beside the page (1.20, #173): what answers the menus' asks — fetched on a device that chose it;
 * every other device never pays for it.
 */
const DOCK = /\/packages\/core\/src\/look\/dock\.ts/;

/**
 * What Home Assistant's open dialogs paint (1.25, #242: `__fluvy.shell.dialogs()`, the reader a person runs on a device
 * we cannot hold): fetched when it is asked for, never by a page.
 */
const SHELL_DIALOGS = /\/packages\/core\/src\/shell\/dialogs\.ts/;

/**
 * A list in groups (1.21, #189): what lays a Tiles or a Scenes card's list out in the house's rooms and floors or its
 * own sections, the short names inside a group, and the scenes as chips — fetched by the first card asked for groups,
 * with the automatic dashboards and with the heights they count with the house; a dashboard of plain lists never pays
 * for it.
 */
const GROUPS_OF_A_LIST = /\/packages\/cards\/src\/shared\/groups\.ts/;

/**
 * The icon set's own glyphs beyond core's part, what no page draws at once (`fluvy:fan`, `fluvy:gate-open` …): fetched
 * the first time Home Assistant asks for one of them, or for the list.
 */
const ICONS_REST = /\/packages\/core\/src\/icons\/generated-rest\.ts/;

/**
 * The index of the icon set's other parts and the words its icon picker finds each glyph by: fetched the first time
 * Home Assistant asks for one of the parts' glyphs, or for the list.
 */
const ICONS = /\/packages\/core\/src\/icons\/((generated-)?on-demand|keywords)\.ts/;

/**
 * The icon set's other parts (1.23, #226: the appliances, the levels, energy, devices, climate, safety, outdoors, home,
 * rooms), each its own chunk (`icons-energy` …): fetched the first time Home Assistant asks for one of its glyphs.
 */
const ICON_PARTS = /\/packages\/core\/src\/icons\/parts\/([\w-]+)\.ts/;

/**
 * The levels in Fluvy's icons (1.23, #226: a battery's charge, a signal's bars, a valve open or shut), what picks them
 * and the glyphs that say them: fetched as the house turns them on; a house that never does never pays for them.
 */
const LEVELS = /\/packages\/(core\/src\/icons\/levels|ui\/src\/glyph-sets\/levels)\.ts/;

/**
 * A glyph set of 1.23 a chunk draws by itself (the rooms' a card of rooms draws), each its own chunk
 * (`glyphs-rooms` …), so no set lands in core by being imported: fetched with the first chunk that draws one.
 */
const GLYPH_SETS = /\/packages\/ui\/src\/glyph-sets\/([\w-]+)\.ts/;

/**
 * What only the chunks fetched later share (1.20): the local dates and the month grid (the calendar, the date picker,
 * the schedule sheet, the Energy period card, the items' fields), the clock of the cards that say how long ago
 * (`Ticker`), the width a sheet was laid out at (`LaidWidth`), where a modal sheet stands on a phone (`sheetInsets`,
 * 1.21), a name's plain letters (the appliances, the strategy, the view icons) and, since the Thermostat card left
 * core (1.21), a person's own picture in a head's circle (the thermostat, the player, the appliances, the Vehicle
 * card), and the width a sheet's pair of buttons share (`pair`, 1.23). Nothing every page runs reaches them: in core
 * every page waited on them, here they come with the first chunk that needs them, or with the first editor that needs
 * them. And the dashboard sidebar's glyph (1.21, #187), which the sidebar and the settings panel both draw, what checks
 * a config's own icon (1.26), which the sidebar and the remote card both read, and a level across with its sheet
 * (`across`, 1.26, #258: a figure beside the ruler that sets it), which the Cover card and the details sheets both
 * draw. And names said as a list (`names-list`, 1.27, #282), which the light colour sheet and the Waste collection
 * card both say.
 */
const SHARED =
  /\/packages\/(cards\/src\/shared\/(dates|days|ticker|laid|sheet-insets|picture|side-glyph|pair|icon-name|names-list|across)|core\/src\/plain|ui\/src\/styles\/(generated\/)?across)\.ts/;

/** The cards' visual editor (the rows editor every card's `getConfigElement` builds): fetched the first time a card is edited. */
const EDITOR = /\/packages\/cards\/src\/shared\/rows-editor\.ts/;

/**
 * The fields every card's editor is built of (`shared/form.ts`: the schema's helpers, a list's row form) and the
 * editors' English, which they register: fetched with the first editor (1.29: the families' chunks, which brought
 * them as the bundle started, carry no editor any more, `src/editors.test.ts`). Core must not reach for them.
 */
const FIELDS =
  /\/packages\/(cards\/src\/shared\/form\.ts|core\/src\/i18n\/locales\/en\/editor\.json)/;

/**
 * The editors the cards every page carries keep in a module of their own (`tile/tile-editor.ts`: a card's form, its
 * lists, what it does by default — `Card.editor()`), and the template card's, which is built on the tile's, with the
 * English an editor registers of its own (the room's, and the Vacuum card's for its map and its presets), and the
 * fields of a card's parts, keys and quick actions they share (#284, `shared/parts-editor.ts`): fetched with the
 * visual editor, the first time one of them is edited. Named before the families, so a family's folder never keeps
 * one.
 */
const FORMS =
  /\/packages\/(cards\/src\/(([\w-]+)\/\3|shared\/parts)-editor\.ts$|core\/src\/i18n\/locales\/en\/(room|vacuum)-editor\.json)/;

/**
 * @typedef {object} Group
 * @property {string | ((id: string) => string)} name the chunk's name (`chunks/<name>-<hash>.js`)
 * @property {RegExp | ((id: string) => boolean)} test whether a module (its absolute path) belongs to it
 */

/**
 * Where each module goes, first match wins: a language's pages' part and its catalogue, the page controls, the Activity page, the History
 * page, our history in the details dialog, Customise, a dashboard's sidebar in the panel, the settings panel, the
 * naming words, the strategy and the heights it counts with the house, the wall, the fields the forms and the families' editors
 * share, each family's editors, the forms of the cards every page carries, the weather
 * card, the calendar card, the media, the chart engine, the Chart card, the Energy period card, energy (the history
 * bars' readings on their own), devices (the cameras' sheet on its own), appliances (their pictures on their own),
 * automations and alerts families (each sheet on its own), the template card, the web page card, the Rounds card, the Thermostats card, the Rooms card, the Waste collection card, what each card is, the
 * Expander card (its editor on its own, before the forms, with the Swipe card's and the Stack card's), the Swipe card,
 * the Stack card, a dashboard's own sidebar, the Slider card, the ring, the Cover card, the drive pad, the robot's map, the Vacuum card, what says what a thermostat is doing, the Thermostat card, the platforms' logos, the
 * remote card, the Vehicle card, the Heating schedule card (its sheet on its own), Fluvy's own details, the items card (its sheet on its own), the light card's colours,
 * the Room lights card's rows, the Room card's rows of the person's own, what the greeting draws beyond its words, the To-do card's list by due date, the Light card's effects, a list's fold, the readings beside what a card
 * says, colours worn as they are named, a room's quick actions, the cards' editor, the fields every editor is built of, the view icons, what a see-through
 * card wears, what a quiet one wears, what reads a card's thresholds, what draws a round's gauge, what sets a number in place, Home Assistant's map on a plate, the slider styles,
 * the switch styles, a compact tile's line of its own, a tile's level, temperatures in a unit chosen, the page's background, this device's sidebar beside the page, a list in groups, the icon set's
 * glyphs beyond core and its other parts, what only the chunks fetched later share, and everything else (Fluvy's packages and Lit) in `core`. The
 * bundle's own entry stays in `fluvy.js`. Rolldown processes the groups in this order; the priorities only say so out
 * loud.
 * @type {readonly Group[]}
 */
export const GROUPS = [
  { name: (id) => `lang-${LANGUAGE_PAGES.exec(id)?.[1]}-pages`, test: LANGUAGE_PAGES },
  { name: (id) => `lang-${LANGUAGE.exec(id)?.[1]}`, test: LANGUAGE },
  { name: 'pages', test: PAGES },
  { name: 'activity', test: ACTIVITY },
  { name: 'history', test: HISTORY },
  { name: 'details-history', test: DETAILS_HISTORY },
  { name: 'customise', test: CUSTOMISE },
  { name: 'sidebar-editor', test: SIDEBAR_EDITOR },
  { name: 'panel', test: PANEL },
  { name: 'words', test: WORDS },
  { name: 'strategy', test: STRATEGY },
  { name: 'house-heights', test: HOUSE_HEIGHTS },
  { name: 'wall', test: WALL },
  { name: 'expander-editor', test: EXPANDER_EDITOR },
  { name: 'shared-fields', test: SHARED_FIELDS },
  ...Object.entries(FAMILY_FORMS).map(([family, test]) => ({ name: `${family}-forms`, test })),
  { name: 'forms', test: FORMS },
  { name: 'weather', test: WEATHER },
  { name: 'calendar', test: CALENDAR },
  { name: 'media', test: MEDIA },
  { name: 'history-bars-readings', test: HISTORY_BARS_READINGS },
  { name: 'chart', test: CHART },
  { name: 'chart-card', test: CHART_CARD },
  { name: 'energy-period', test: ENERGY_PERIOD },
  { name: 'energy', test: ENERGY },
  { name: 'cameras-sheet', test: CAMERAS_SHEET },
  { name: 'devices', test: DEVICES },
  { name: 'appliance-art', test: APPLIANCE_ART },
  { name: 'appliances', test: APPLIANCES },
  { name: 'automations-sheet', test: AUTOMATIONS_SHEET },
  { name: 'automations', test: AUTOMATIONS },
  { name: 'alerts-sheet', test: ALERTS_SHEET },
  { name: 'alerts', test: ALERTS },
  { name: 'template', test: TEMPLATE },
  { name: 'web', test: WEB },
  { name: 'rounds', test: ROUNDS },
  { name: 'thermostats', test: THERMOSTATS },
  { name: 'rooms', test: ROOMS },
  { name: 'waste', test: WASTE },
  { name: 'about', test: ABOUT },
  { name: 'expander', test: EXPANDER },
  { name: 'swipe', test: SWIPE },
  { name: 'stack', test: STACK },
  { name: 'dashboard-tools', test: /\/packages\/cards\/src\/sidebar\/dashboard\.ts/ },
  { name: 'sidebar', test: SIDEBAR },
  { name: 'slider', test: SLIDER },
  { name: 'ring', test: RING },
  { name: 'cover', test: COVER },
  { name: 'vacuum-drive', test: VACUUM_DRIVE },
  { name: 'vacuum-map', test: VACUUM_MAP },
  { name: 'vacuum', test: VACUUM },
  { name: 'doing', test: DOING },
  { name: 'climate', test: CLIMATE },
  { name: 'app-logos', test: APP_LOGOS },
  { name: 'remote', test: REMOTE },
  { name: 'vehicle', test: VEHICLE },
  { name: 'schedule-sheet', test: SCHEDULE_SHEET },
  { name: 'schedule', test: SCHEDULE },
  { name: 'details', test: DETAILS },
  { name: 'details-devices', test: DETAILS_DEVICES },
  { name: 'items-sheet', test: ITEMS_SHEET },
  { name: 'items', test: ITEMS },
  { name: 'lights-colour', test: LIGHTS_COLOUR },
  { name: 'lights-rows', test: LIGHTS_ROWS },
  { name: 'room-strip', test: ROOM_STRIP },
  { name: 'room-square', test: ROOM_SQUARE },
  { name: 'room-rows', test: ROOM_ROWS },
  { name: 'hello-more', test: HELLO_MORE },
  { name: 'people-compact', test: PEOPLE_COMPACT },
  { name: 'todo-arrange', test: TODO_ARRANGE },
  { name: 'light-effects', test: LIGHT_EFFECTS },
  { name: 'fold', test: FOLD },
  { name: 'readings', test: READINGS },
  { name: 'light-colour', test: LIGHT_COLOUR },
  { name: 'exact', test: EXACT },
  { name: 'quick-actions', test: QUICK_ACTIONS },
  { name: 'editor', test: EDITOR },
  { name: 'fields', test: FIELDS },
  { name: 'view-icons', test: VIEW_ICONS },
  { name: 'glass', test: GLASS },
  { name: 'quiet', test: QUIET },
  { name: 'thresholds', test: THRESHOLDS },
  { name: 'round-gauge', test: ROUND_GAUGE },
  { name: 'number-controls', test: NUMBER_CONTROLS },
  { name: 'ha-map', test: HA_MAP },
  { name: 'slider-styles', test: SLIDER_STYLES },
  { name: 'switch-styles', test: SWITCH_STYLES },
  { name: 'tile-line', test: TILE_LINE },
  { name: 'tile-level', test: TILE_LEVEL },
  { name: 'temperatures', test: TEMPERATURES },
  { name: 'background', test: BACKGROUND },
  { name: 'dock', test: DOCK },
  { name: 'shell-dialogs', test: SHELL_DIALOGS },
  { name: 'groups', test: GROUPS_OF_A_LIST },
  { name: 'icons-rest', test: ICONS_REST },
  { name: 'icons', test: ICONS },
  { name: (id) => `icons-${ICON_PARTS.exec(id)?.[1]}`, test: ICON_PARTS },
  { name: 'levels', test: LEVELS },
  { name: (id) => `glyphs-${GLYPH_SETS.exec(id)?.[1]}`, test: GLYPH_SETS },
  { name: 'shared', test: SHARED },
  { name: 'core', test: (id) => !id.includes('/packages/bundle/src/') },
];

/** The chunk a module lands in (its absolute path), by the first group that names it; the bundle's entry is `fluvy.js`. */
export function chunkOf(id) {
  const group = GROUPS.find(({ test }) => (typeof test === 'function' ? test(id) : test.test(id)));
  if (!group) return 'fluvy.js';
  return typeof group.name === 'function' ? group.name(id) : group.name;
}
