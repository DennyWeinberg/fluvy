# Development

The repository is a pnpm workspace (Node 26, pnpm 12) with a Python integration beside it. `CONTRIBUTING.md` has the
setup and the conventions; this page is the map.

## Layout

```
custom_components/fluvy/   the integration Home Assistant installs (Python) — the build lands in frontend/ and themes/
packages/tokens/           @fluvy/tokens   palettes (OKLCH → hex), scales, contrast gates, every Home Assistant variable the theme sets;
                                           src/runtime.ts = the palette engine as the browser runs it
packages/theme/            @fluvy/theme    the theme file, emitted from the tokens and validated offline
packages/ui/               @fluvy/ui       glyphs, templates, <fluvy-ruler>, <fluvy-dial>, motion; styles/ = the approved CSS
packages/core/             @fluvy/core     Home Assistant types, entity resolution, formatting, actions, i18n (the catalogues), history,
                                           the card base class; src/shell/ = the sheets for Home Assistant's own pages;
                                           src/settings/ = Fluvy's settings; src/look/ = the look engine
packages/cards/            @fluvy/cards    one folder per card, registered in src/index.ts (see packages/cards/README.md);
                                           src/strategy/ = the automatic dashboards (the templates); src/panel/ = the settings panel
packages/bundle/           @fluvy/bundle   the build: the entry, its chunks, the loader and the fonts
packages/fonts/            Inter (OFL), subset
packages/demo-home/        @fluvy/demo-home  the fictional house the tests and the playground share
apps/playground/           the real cards on a simulated hass: screenshots, the measurer, interaction tests
apps/demo/                 the public demo on GitHub Pages: every card with its YAML, the sheets, the pages and the panel
apps/design-lab/           the approved design sheets (static HTML on packages/ui/styles)
design/                    the design language and the approved renders
tools/render/              screenshots, the alignment measurer, interaction tests, contact sheets
tools/icons/               the glyph outliner and the Material icon map
tools/brand/               the brand files, derived from brand/mark.svg
tools/release/             version bump, release invariants (with every chunk's budget), the leak scan
tools/docs/                the card reference, generated from the code into docs/cards/, and the facts guard
tools/dev/                 a throwaway Home Assistant, and the installer for any configuration folder
```

## The build

```
pnpm build
  @fluvy/tokens build     src/build/run.ts → packages/tokens/dist (palettes.json, tokens.json, lab.css, the contrast report)
  @fluvy/theme build      src/build.ts → custom_components/fluvy/themes/fluvy.yaml (validated first)
  @fluvy/ui build:styles  the approved CSS → packages/ui/src/styles/generated/*.ts (Lit css literals; committed; the
                          `.lab-*` rules, what only the design lab draws, left out)
  @fluvy/bundle build     vite → custom_components/fluvy/frontend/{fluvy.js, chunks/*.js} + finish.mjs (loader, fonts, manifest)
```

The bundle is one ES module, `fluvy.js`, that imports `chunks/core-<hash>.js` (everything a page needs) and fetches
`chunks/{activity,history,details-history,panel,customise,sidebar-editor,pages,words,strategy,house-heights,wall,weather,calendar,media,chart,chart-card,energy-period,energy,history-bars-readings,devices,cameras-sheet,appliances,appliance-art,automations,automations-sheet,alerts,alerts-sheet,template,web,rounds,thermostats,rooms,waste,about,expander,expander-editor,swipe,stack,sidebar,dashboard-tools,slider,cover,vacuum,ring,vacuum-drive,vacuum-map,climate,remote,app-logos,vehicle,schedule,schedule-sheet,details,details-devices,items,items-sheet,lights-colour,lights-rows,todo-arrange,room-strip,room-square,room-rows,hello-more,people-compact,fold,readings,light-colour,light-effects,quick-actions,doing,editor,fields,forms,shared-fields,alerts-forms,appliances-forms,automations-forms,chart-card-forms,devices-forms,energy-forms,energy-period-forms,items-forms,media-forms,weather-forms,web-forms,view-icons,glass,quiet,exact,thresholds,round-gauge,number-controls,ha-map,slider-styles,switch-styles,tile-line,tile-level,temperatures,background,dock,groups,icons-rest,icons,icons-appliances,icons-levels,icons-energy,icons-devices,icons-climate,icons-safety,icons-outdoor,icons-home,icons-rooms,levels,glyphs-rooms,glyphs-climate,shared,lang-*,shell-dialogs}-<hash>.js`
on demand — the Activity page, the History page, our history in Home Assistant's details dialog (the first time a dialog
shows it), the settings panel (and Customise, the first time one of its dashboards is customised; a dashboard's
sidebar, the first time its section is opened), what they
share (the date picker; the pages'
period, sources, layers, CSV and sheet), the automatic dashboards' strategy (when a dashboard asks for it) with its
naming words (every language's, and the rule that reads a switch's name as a lamp's: the first Room lights or Room card
asked for `lamp_switches` fetches them too) and the heights it
counts with the house (what an entity's capabilities draw, what a room holds; every page carries the cards' heights
from their configs alone), wall mode (on a device that is a wall), the chart engine (fetched as the bundle starts: the
sensor card in core reaches it through `src/shared/chart-load.ts`, the energy family, the History page and the Chart
card import it from their own chunks), a room's quick actions (fetched as the bundle starts too: the room card in
core reaches them through `loadQuickActions`), what says what a thermostat is doing (fetched as the bundle starts as
well, in a chunk of its own since 1.29: a tile and a room's row asked to say it reach it through `doingReading`), the weather, calendar, template, Energy period and usage, web page, Rounds, Expander, Swipe, Slider, Cover, Vacuum, Thermostat, remote, Vehicle, Heating schedule, items and
chart cards and the media, energy, devices, appliances, automations and alerts families (their cards are announced in
core — `src/energy-family.ts` and its siblings, their tags and heights — and since 1.29 a family's chunk,
`src/energy-cards.ts` and its siblings, is fetched the first time one of its cards is wanted: a dashboard on screen
whose config names one, Home Assistant asking the registry for one of its tags, one of our cards or sheets building
one (`ensureCard`), or a dashboard edited, which fetches every family for its card picker and editors; a page fetches
as it starts the families this device's dashboards named in the last 30 days, kept in `fluvy:families`, and Home
Assistant builds a card again the moment its tag is defined: `packages/core/src/families.ts`), the
history bars' readings (the first card that reads a counter by them), the appliances' pictures (the first card that
draws one), the drive pad (the first Vacuum card that draws a Drive command; its ring is the remote's, a chunk both
fetch), the schedule sheet, the heating sheet, the alerts' sheet, the cameras' sheet and an item's sheet (when one is opened), Fluvy's
own details sheets (the first time a card opens one), the
light card's colour controls (the first colour bulb), the cards' visual editor, the fields every editor is built of,
the forms of the cards every page carries and each family's (when a card is edited), what a see-through card wears (the first card under 100 %, or a house whose cards
are see-through), the colours worn as they are named (the first card that asks, a house that asks, or the light card's
colours), what reads a card's thresholds (the first card that names one), what draws a round's gauge (the first card whose rounds name one), what sets a number in place (the first card that asks for one), Home Assistant's own map on a plate (the first Map card drawn as a map, the first Vehicle card asked for one), the Room lights card's rows and what ends its head (the first card asked for either), what the greeting draws beyond its words (the first greeting asked for a part's action or for quick actions), the slider styles (the first ruler asked for a bar, a liquid or a tile's fill, or a house that chose
one), a compact tile's line of its own (the first tile asked to be its own slider or for rounds at its end), the page's background (the first dashboard that wears one), a dashboard's own sidebar (the first dashboard whose
configuration holds `fluvy_sidebar:`), the icon set's glyphs beyond core's part (the rest of its own glyphs, and the
index of its other parts and each part, the first time Home Assistant asks for one of their icons; those the loader's
stand-in was asked for before the build arrived, as core is read: core holds what a page draws at once, the shell's
and those Fluvy hands Home Assistant, `AT_ONCE` in `tools/icons/extract-glyphs.mjs`), the levels in Fluvy's icons (a house that turns them on),
what only the chunks fetched later share (the dates and the month grid, the ticker, a sheet's laid width, where a
modal sheet stands on a phone, a name's plain letters, a person's own picture in a head's circle: with the first
chunk that needs them)
and a language's catalogue in its two parts (1.29, `packages/bundle/languages.mjs` cuts it by namespace: what a
dashboard draws, fetched the first time the language is spoken, and the words only the settings panel, the card editors
and the pages of ours draw, fetched the first time one of them opens; English's core part ships in core, and a lazy
family's English part travels with the family's chunk, registered as it lands). `packages/bundle/groups.mjs` says which chunk each module goes to; a family's group
names its English part, or core keeps it, and every module no group names lands in core: the build stops
(`vite.config.ts`) where core holds one that only the chunks fetched later reach. Lit is bundled, pinned to Home
Assistant's version. `finish.mjs` writes
`manifest.json` with every file's size and hash and a **build stamp**, and fails the build when the initial set goes
over **251 KB gzip** or carries a family's English; `tools/release/check.mjs --release` holds every chunk to its own
budget (`BUDGETS`; the facts guard in `tools/docs` holds this table to it):

| Script | Budget (gzip) | What it is |
| --- | --- | --- |
| `fluvy.js` | 2 KB | the entry |
| `core` | 251 KB | what every page loads (251 KB since 2026-12-09: the round 1.28's fixes and the hooks of its options, each person's unit of temperatures and words measured once for a page, measured at 250.6 KB; 1.29 measured at 244.6 KB, the icons no page draws at once and the lab's classes having left it) |
| `panel` | 46 KB | the settings panel and its English (46 KB since 2026-11-30: the Fields card, measured at 45.0 KB) |
| `customise` | 14 KB | Customise, the Dashboards tab's section that edits an automatic dashboard's views and cards, and its English: fetched the first time a dashboard is customised |
| `sidebar-editor` | 6 KB | a dashboard's sidebar in the panel (1.21, #187), the Dashboards tab's section that writes `fluvy_sidebar:` without YAML, and its English: fetched the first time a dashboard's sidebar is opened |
| `words` | 13 KB | the naming words: every language's, what the automatic dashboards read a house's names by, and the rule that reads a switch's name as a lamp's (1.23, #219), fetched with the strategy and by the first card asked for `lamp_switches` |
| `strategy` | 32 KB | the automatic dashboards: their views and cards, each card in a part with an id of its own, and a person's `edit` laid over them |
| `house-heights` | 4 KB | the cards' heights counted with the house, for the automatic dashboards |
| `wall` | 16 KB | wall mode |
| `chart` | 26 KB | the chart engine: the scales, paths, bars, axes, rings and gauges every chart is drawn with, the gauges that move, the styles, their sheet, a house's series colours fitted to each mode |
| `chart-card` | 23 KB | the Chart card: the readers of its series (history, statistics, a list, a forecast), its English |
| `energy-period` | 17 KB | the Energy period card (the strip, its picker and its sheet) and the Energy usage card, their English |
| `energy` | 90 KB | the energy family and its sheet, the history bars with it |
| `history-bars-readings` | 8 KB | a counter read by its readings, the recorder's history |
| `media` | 16 KB | the player and the now-playing strip |
| `devices` | 36 KB | the lock, the alarm and its keypad, the camera and the cameras, the printer, the job's times, the rows the lock, the alarm and the camera are built on |
| `cameras-sheet` | 8 KB | the Cameras card's sheet |
| `appliances` | 76 KB | the appliances family and its English |
| `appliance-art` | 32 KB | the appliances' product drawings |
| `automations` | 20 KB | the automations card, the schedule model and its store |
| `automations-sheet` | 16 KB | the schedule sheet |
| `alerts` | 24 KB | the alerts card, its matcher, engine and memory, its English |
| `alerts-sheet` | 12 KB | the alerts' sheet |
| `template` | 8 KB | the template card, the parsers of its templates' answers, its English |
| `web` | 8 KB | the web page card, its address and rounds rules, its English |
| `rounds` | 4 KB | the Rounds card (1.23, #224) and its English; the rounds it draws are the quick actions' |
| `thermostats` | 8 KB | the Thermostats card (1.23, #230, #219), what it reads of the house and its English; its model and what a thermostat is doing are the Thermostat card's, its rows the quick actions' |
| `rooms` | 8 KB | the Rooms card (1.23, #225): its card, what finds the dashboard the house's rooms open on, its English; its rounds are the quick actions', the rooms' glyphs their set's |
| `waste` | 9 KB | the Waste collection card (1.27, #282): its card, what it reads of a type's sensor or calendar, the kinds of waste and their glyphs, its English; the calendars' events are the calendar card's |
| `about` | 5 KB | what each card is (1.22, #193): the line the card picker's search reads and Customise's list says under each name, in English; fetched as the bundle starts |
| `expander` | 8 KB | the Expander card, what holds the cards it folds, what remembers how it was left, its English |
| `expander-editor` | 5 KB | the Expander card's editor: its form, Home Assistant's stack editor under it; the Swipe card's and the Stack card's, built on it |
| `swipe` | 9 KB | the Swipe card (1.22, #206): what remembers where it was left, what a finger's drag is theirs on, its English; it holds its cards with the Expander's chunk |
| `stack` | 4 KB | the Stack card (1.27, #275) and its English; it holds its cards with the Expander's chunk |
| `sidebar` | 10 KB | a dashboard's own sidebar (1.21, #187): the element beside the views, what reads `fluvy_sidebar:` and puts it in Home Assistant's view row, its English; fetched by the first dashboard whose configuration asks for one |
| `dashboard-tools` | 4 KB | Optional dashboard headers and popups (#382, #383). Only dashboards with `fluvy_header` or `fluvy_popups` load this chunk. |
| `slider` | 8 KB | the Slider card on the tile's, its English |
| `cover` | 8 KB | the Cover card: the blind's, the garage door's, the gate's and the valve's (1.22: it left core), the tilt's slats, its presets, its numbers turned round (#203) |
| `vacuum` | 8 KB | the Vacuum card: the robot's and the mower's (1.20: it left core), which robots a hand can drive and how (#178), the drive pad's English |
| `vacuum-drive` | 8 KB | the drive pad (1.20, #178): the ring with Stop in its middle, a robot's remote control from its start to its stop, its sheet; fetched by the first Vacuum card that draws a Drive command |
| `vacuum-map` | 15 KB | the robot's map and the Vacuum card's presets (1.26, #265): the map's element with its picture moved and enlarged, cropped to the map and turned (1.29, #355), what reads a map's calibration and rooms, each integration's calls for a room, a zone and a point, the presets' chips and their runs, the map's English; fetched by the first Vacuum card whose configuration names a map or presets |
| `ring` | 4 KB | the ring (1.20): the disc of four arrows round a middle key the TV remote's D-pad and the drive pad both draw |
| `climate` | 10 KB | the Thermostat card: the climate's, the water heater's and the humidifier's (1.21: it left core) and its rules |
| `doing` | 2 KB | what says what a thermostat is doing (#185: its action, its valve, its window, its battery) and the tones of its modes and actions, which a tile and a room's climate row asked to say it reach here (1.29: it left the Thermostat card's chunk, fetched as the bundle starts) |
| `remote` | 16 KB | the TV remote card: its keys and the integrations' commands for them, the platforms it knows by name, its English |
| `app-logos` | 24 KB | the platforms' logos (Simple Icons, Material Design Icons, Fluvy's monograms), fetched by the first remote card that draws an app |
| `vehicle` | 26 KB | the Vehicle card: what finds a car's entities and folds its integration's words, its glyphs, its English |
| `schedule` | 16 KB | the Heating schedule card: the week and the automation it reads and writes, how a preset looks, its store, its English |
| `schedule-sheet` | 8 KB | the Heating schedule card's sheet: a day's times, a day copied to others, the presets and what Save writes |
| `items` | 12 KB | the Items card, its fields and presets, its English |
| `details` | 16 KB | Fluvy's own details sheets (#162): the light's, the thermostat's, the cover's, the player's and the fan's, opened by a card's more-info |
| `details-devices` | 3 KB | a device's details sheet (1.27, #289): the sheet that holds a robot's, a lock's, an alarm's, a camera's, a printer's, an appliance's or a car's own card, and what finds that card for an entity; fetched the first time one opens |
| `items-sheet` | 8 KB | an item's sheet |
| `lights-colour` | 8 KB | the Room lights card's colour sheet and its hue wheel (#137), opened by the card's colour round |
| `light-colour` | 8 KB | the light card's quick colours and hue ruler, and the quick colours' grammar its editor shares |
| `quick-actions` | 9 KB | the rounds: a room's quick actions, the engine every card draws rounds with (their sets, levels, taps, holds and states) and the list row that ends in them (5 KB since 1.23: a card's control at its end, its chevrons, its rounds in columns; 6 KB since 1.26: the key a state stands in, rounds across a line, a round's gauge asked for) |
| `weather` | 14 KB | the weather card |
| `calendar` | 16 KB | the calendar card: its views, what reads its events, its sheet |
| `editor` | 8 KB | the cards' visual editor |
| `fields` | 12 KB | the fields every card's editor is built of: the schema's helpers, a list's row form, the editors' English |
| `forms` | 36 KB | the editors of the cards every page carries and of the template, Slider, Cover, Vacuum, Thermostat, remote and Heating schedule cards: their forms, lists and defaults |
| `shared-fields` | 2 KB | the fields the forms and the families' editors share: a chart's Chart section, an Energy date picker's key, the media players' controls |
| `alerts-forms` | 3 KB | the alerts family's editors (each family's editors in a chunk named after it, fetched the first time one of its cards is edited) |
| `appliances-forms` | 6 KB | the Appliance and Appliances cards' editors: an appliance's roles and settings by kind |
| `automations-forms` | 2 KB | the Automations card's editor |
| `chart-card-forms` | 3 KB | the Chart card's editor: its series and their sources |
| `devices-forms` | 3 KB | the Camera, Cameras and printer cards' editors |
| `energy-forms` | 4 KB | the energy family's editors and the energy sources' measures they share |
| `energy-period-forms` | 2 KB | the Energy period and Energy usage cards' editors |
| `items-forms` | 2 KB | the Items card's editor |
| `media-forms` | 1 KB | the Now playing card's editor |
| `weather-forms` | 1 KB | the weather card's editor |
| `web-forms` | 2 KB | the web page card's editor |
| `view-icons` | 6 KB | a view's icon from its name |
| `glass` | 4 KB | what a see-through card wears: its sheet's writer (every fill at its opacity) and its rules (its solid overlays, its blur); and what draws Home Assistant's dialogs see-through (1.27, #289), fetched by the look where the house asks for them |
| `quiet` | 4 KB | what a card quiet out of reach wears: the rules that give the unavailable skin's paint back, one sheet every such card adopts |
| `exact` | 2 KB | the colours worn as they are named (1.25, #250): Home Assistant's own value for each of its colour names and the family a colour wears exactly; fetched by the first card that asks, its first frame waiting for it, or a house that asks, and with the light card's colours, whose bulbs glow those values |
| `thresholds` | 2 KB | what reads a card's thresholds (1.22, #204): their values (a figure, an entity's reading, a template's answer), the band a reading is in and the stretches a chart colours; fetched by the first card that names one, its first frame waiting for it |
| `lights-rows` | 2 KB | what 1.26 gave the Room lights card (#261): each light a list's row, and what ends its head as it says (a badge of how many are on, or nothing); fetched by the first card asked for either, its first frame waiting for it |
| `light-effects` | 2 KB | the Light card's effects (1.29, Discussion #312): chips or the running effect's dropdown; fetched by the first card asked to show them |
| `todo-arrange` | 1 KB | the To-do card's period and order (1.29, #357): what keeps the items due within a period and stands them in an order; fetched by the first card asked for either |
| `room-strip` | 2 KB | what 1.27 gave the Room card (#292): its readouts alone (`variant: readouts`), the room's name over them, the readouts a person lists (under the photo too) and their sheet; fetched by the first room asked for any of it, its first frame waiting for it |
| `room-square` | 3 KB | what 1.28 gave the Room card (#343): its square (`variant: square`), its corner's and its reading's fit and its sheet; fetched with the quick actions by the first room asked for it, its first frame waiting for both |
| `room-rows` | 2 KB | what 1.28 gave the Room card (#319): the rows a person lists, in their order, its blinds' and its fans' among them, each with its own name, icon and actions; fetched by the first room that lists its rows, its first frame waiting for it, and with the strategy, whose heights count them |
| `hello-more` | 2 KB | what the greeting draws beyond its words (1.26, #260): its date and its weather as buttons of their own, a line of quick actions under it, and their sheet; fetched by the first greeting whose config asks for any of it, the greeting itself never waiting |
| `people-compact` | 2 KB | what 1.29 gave the People card (#351): its compact row (`variant: compact`), everyone in a short row of faces across the card, their phones' batteries as badges on them, and its sheet; fetched by the first card asked for it, its first frame waiting for it |
| `fold` | 1 KB | a list folded behind its "N more" row (1.27, #290): what cuts it and draws the row that opens the rest in place; fetched by the first card whose config asks for a fold, its first frame waiting for it, and with the chunks of the rows that fold (a device's, the Room lights card's) |
| `readings` | 5 KB | the readings beside what a card already says (1.28): a list row's values after its own (#302, #340), a heading's badges (#314) and a person's line (#303), what reads, fits and draws them, their sheet and their English; fetched by the first card whose config asks for one, its first frame waiting for it, with the thresholds' reader |
| `round-gauge` | 2 KB | what draws a round's gauge (1.26, #257): the arc, the arc from zero, the sector and the flood, what they read and their sheet; fetched by the first card whose rounds name one, its first frame waiting for it |
| `number-controls` | 4 KB | what sets a number in place (1.23, #218): a row's value between − and + on the Entities card, a figure typed there and on the Helpers card, a number's − and + on its tile (1.27, #297), and their sheet; fetched by the first card that asks for one, its first frame waiting for it |
| `ha-map` | 2 KB | Home Assistant's own map on a plate of ours (1.26, #266): what makes it through Home Assistant's card helpers once the plate has a box, fits it again as the plate's size settles, and tells it the house and the page's mode; fetched by the first Map card drawn as a map and the first Vehicle card asked for a mini map, never by a dashboard without one |
| `slider-styles` | 4 KB | the slider styles (1.18, #144): the bar, the liquid and a tile's fill the ruler draws when asked, and their sheet; fetched by the first ruler asked for one, or as the house asks |
| `switch-styles` | 4 KB | the switch styles (1.20, #177): the wall rocker a tile draws in its switch's place when asked, what a cover makes of it, and their sheet; fetched by the first tile asked for one |
| `tile-line` | 4 KB | a compact tile's line of its own (1.27, Discussion #262): the tile as its own slider, the rounds at its end (its entity's own controls among them) and their sheet; fetched by the first tile asked for either, the tile drawing as it always did until it lands |
| `tile-level` | 1 KB | a tile's level as its card holds it (1.27, #297): the one level an entity that a compact tile's own slider and a number's − and + on its tile both set, so a drag and a step say one figure; fetched with the first of the two |
| `temperatures` | 4 KB | temperatures in a unit a person or a card chose (1.28, #316): `hass` as a view with every temperature in that unit, the recorder asked and answered in it, and a thermostat's steps in it; fetched as a person or a card first chooses one, never by a house read in its own unit |
| `background` | 4 KB | the page's background (1.19, #155): the layer under a dashboard's view, its marks and its sheet; fetched by the first dashboard that wears one, or with the settings panel |
| `dock` | 1 KB | this device's sidebar beside the page (1.20, #173): what answers the menus' asks; fetched on a device that chose it |
| `shell-dialogs` | 1 KB | what Home Assistant's open dialogs paint (1.25, #242): fetched by `__fluvy.shell.dialogs()` in the console alone, never by a page |
| `groups` | 4 KB | a list in groups (1.21, #189): the house's rooms and floors or a list's own sections under their labels, the short names inside a group, the scenes as chips; fetched by the first Tiles or Scenes card asked for groups, and with the automatic dashboards |
| `icons-rest` | 10 KB | the icon set's own glyphs no page draws at once (1.29: a fan, the blinds, the garage, the gate …, 69 outlines): fetched the first time Home Assistant asks for one of them |
| `icons` | 4 KB | the index of the icon set's other parts and the words its picker finds each glyph by |
| `icons-appliances` | 4 KB | the icon set's appliances a person picks (`fluvy:washer`) |
| `icons-levels` | 4 KB | the icon set's levels (1.23, #226): a battery's charge, a signal's bars, a valve open or shut |
| `icons-energy` | 4 KB | the icon set's energy (1.23, #226): the solar panel, the home battery, the car's charger, the meters, the socket |
| `icons-devices` | 4 KB | the icon set's devices (1.23, #226): the router, the phone, the laptop, the remote, the printer and their kin |
| `icons-climate` | 4 KB | the icon set's climate and air (1.23, #226): the radiator, the boiler, the air's readings and their kin |
| `icons-safety` | 4 KB | the icon set's water and safety (1.23, #226): the tank, the leak, the doorbell, the alarms and their kin |
| `icons-outdoor` | 4 KB | the icon set's outdoors (1.23, #226): the garden, the pool, the mailbox and their kin |
| `icons-home` | 4 KB | the icon set's home (1.23, #226): the lights by their kind, what dresses a window, the freezer and the hood |
| `icons-rooms` | 4 KB | the icon set's rooms (1.23, #226): the kitchen, the bedroom, the bathroom and the others |
| `glyphs-rooms` | 4 KB | the rooms' glyphs as strokes (1.23, #226), which the Rooms and Thermostats cards draw (#225, #230) |
| `glyphs-climate` | 4 KB | the air conditioner's and the heater's glyphs as strokes (1.27, #278), which an Appliance card of those kinds draws |
| `levels` | 2 KB | the levels in Fluvy's icons (1.23, #226): what picks a battery's charge, a signal's bars, a valve open or shut, and their glyphs; fetched as the house turns them on |
| `shared` | 6 KB | what only the chunks fetched later share (1.20: it left core): the local dates and the month grid, the ticker, a sheet's laid width, where a modal sheet stands on a phone (1.21, #190), a name's plain letters, a person's own picture in a head's circle |
| `pages` | 12 KB | what the pages share: the date picker, the time field, the dropdown, the period, the sources, the layers, the CSV, their chrome's sheet, where their menu button shows |
| `activity` | 32 KB | the Activity page |
| `history` | 16 KB | the History page |
| `details-history` | 10 KB | our history in Home Assistant's details dialog (1.20, #162): the block, its readers of the recorder and its English; fetched the first time a dialog shows it |
| `lang` | 33 KB | what a dashboard draws of a language (`lang-de`, `lang-fr`, …): the first part of its catalogue (1.29) |
| `lang-pages` | 25 KB | the rest of a language (`lang-de-pages`, …): the words only the settings panel, the card editors and the pages of ours draw, fetched the first time one of them opens (1.29) |
| `rolldown-runtime` | 2 KB | the bundler's runtime |
| `loader.js` | 4 KB | the loader the integration puts on every page |

`check.mjs --release` also says what a page fetches as it starts, before any card asks for anything: the entry, core,
the chunks fetched as the bundle starts (`AT_START` in `tools/release/lib.mjs`: the chart engine, the quick actions,
what says what a thermostat is doing, what each card is) and what they import, with the heaviest language's catalogue
beside it. It holds it to nothing yet; its budget, 310 KB, is said beside it (1.29: measured at 302.2 KB, where every
page fetched 757 KB before the families waited to be asked for). The families a device's dashboards named come on top.

These are the bytes a browser is sent (since 1.17, #134): the build writes a `.br` (Brotli's best) and a `.gz` (gzip's
best) beside every text file over 1 KB (`packages/bundle/scripts/sidecars.mjs`), and Home Assistant's static handler
sends one of them in the file's place to a browser that accepts it: gzip on a plain `http://` address, Brotli (about a
fifth smaller again) over HTTPS. `check.mjs --release` holds every sidecar to its file's bytes.

## How it reaches Home Assistant

The integration (`custom_components/fluvy`) serves `frontend/` under `/fluvy-frontend/<version>-<build>/`: one URL per
build, so the month-long cache Home Assistant puts on static files can never serve an old build. It loads `loader.js` on
every page and registers the panel with it; the loader restores the last look before Home Assistant paints, registers
the `fluvy:` icon set, waits for Home Assistant's connection and imports `fluvy.js` from the same folder — the same URL
the dashboard resource names, so the browser evaluates the build once. Inter's files are the build's too
(`frontend/fonts/`), each named by its content (`packages/bundle/scripts/fonts.mjs`: `inter-variable-<hash>.woff2`), and
served under a URL of their own as well, `/fluvy-frontend/fonts/`, which no update changes, kept for a year as immutable
(`FontsView`): a device downloads a face again only when its file changed, and a name the folder does not hold of a face
it does (a page still running another build) is sent to the one it holds. The entry asks for them there first, then in
the build's own `fonts/`, which a server that does not serve that URL yet (Home Assistant until it restarts onto the
build) still answers. A page fetches the upright Latin face as Fluvy comes into use; the italic and Cyrillic faces only
where it draws italic text or a Cyrillic letter (`packages/fonts/README.md`). At every start the integration keeps the
compressed sidecars true to their files (`sweep_sidecars`): what it proved is recorded beside the folder (`.sidecars`,
each file's size and times), so a start that finds every file as recorded only reads the folder; a sidecar whose file
changed since (a deploy that copies files over the old ones) is unpacked and compared, and made again where it does not
hold, and one without its file goes. The theme file is written into `<config>/themes/fluvy/` and reloaded.
`docs/installation.md` lists the Repairs it raises.

## Version

One number: `version` in the root `package.json`, mirrored in every workspace package and in
`custom_components/fluvy/manifest.json`. `pnpm release:version 1.2.0` sets all of them and opens the changelog
entry; `node tools/release/check.mjs` (part of `pnpm check`) fails when they disagree, and `--release` also checks
the built folder. A tag `v1.2.0` makes `release.yml` build, check, zip the integration folder as `fluvy.zip` and
publish the release HACS installs from.

The Home Assistant releases a build was checked against are `CHECKED` in `packages/core/src/shell/patches.ts`
(`2026.9–2026.12`): the shell's report and the console set the page's Home Assistant beside them (a note, never a
stop; `docs/shell.md`). Its floor is held to `hacs.json`'s `homeassistant` by a test; its end moves when a release is
checked against a newer Home Assistant.

## Generated files

Regenerated by their generators, never edited: `packages/ui/src/styles/generated/` (`pnpm --filter @fluvy/ui
build:styles`), `packages/core/src/icons/generated.ts`, `generated-rest.ts`, `generated-on-demand.ts`, `parts/` and `mdi.ts`
(`tools/icons/README.md`),
`packages/theme/src/__tests__/ha-vars.json` (`packages/theme/scripts/ha-vars.mjs <clone of home-assistant/frontend>`),
the brand files (`tools/brand/README.md`), the strategy's golden snapshot (`vitest -u`, with an explanation), the
cards' docs (`docs/cards/`, the index in `docs/cards.md`, `docs/cards.json`, `docs/llms.txt`: `pnpm docs:cards`; a
card's guide alone is written by hand, in `tools/docs/guides/`) and their pictures (`docs/images/cards/`:
`pnpm docs:images`).

## The editors

Every card's visual editor is one element, the rows editor (`packages/cards/src/shared/rows-editor.ts`, the `editor`
chunk, fetched the first time a card is edited), built by the base class from what the card declares; a card never
writes an editor of its own. Every card keeps what it declares in a module of its own beside it (`tile/tile-editor.ts`,
exporting `base`, `keys`, `lists`, `defaults`, `choices` and `getConfigForm`), which its `editor()` fetches with the
rows editor: a card every page carries in the `forms` chunk (so does the template card, built on the tile's), a
family's card in its family's (`weather-forms`, 1.29), so no dashboard loads what only an editor says
(`packages/bundle/src/editors.test.ts` holds the build to it). Whoever reads a card's editor asks
`await Card.editor()`.

- **The form** is the card's `getConfigForm()`: Home Assistant's `ha-form` schema, written with the builders of
  `shared/form.ts`. A list the card declares in `static lists` (`RowsListSpec`) leaves the form and is edited item by
  item below it — each item its own form, a handle to drag it into order, a cross to remove it, a picker to add the
  next — so a list of `{ entity, name, … }` items stays editable where Home Assistant's form could only hold ids.
- **Defaults are shown, never written.** `static defaults` says what the card does for a key the config leaves out;
  the editor shows it in its field, and a value the person leaves as it was stays out of the config. A list's default
  shows as rows and is written only once the list is touched.
- **Choices** (`static choices`): a select's options as the house has them (a thermostat's modes, from its entity),
  swapped in as the form is drawn, so the form itself stays one static schema.
- **Aliases** (`static aliases`): an older name the card still reads shows in its newer field, and is written as the
  newer one with the first change.
- **`when`**: a field, a row of fields (`onlyWhen(test, field)`) or a whole list (`RowsListSpec.when`) may say when
  it can act, from the whole card — the config over the defaults, its lists too (`listed(data, key, alias)`, so a
  camera of the list asked live counts; the form itself holds no list), and a test that reads the house's default for
  lights reads what the card does — and the house. The editor leaves out what cannot act (an option that acts only
  in a style shows in that style) and hands `ha-form` no function. A hidden field keeps its value: the form holds
  the whole config over the defaults and answers every change with all of it, so a value set before the field went
  away is still there when it comes back. `visibleFields(schema, data, hass)` is the form the editor draws; a row
  that loses one field keeps the other on its own line.
- **Sections** (`RowsListSpec.sections`, 1.19): a list its card draws in parts takes a section's label and a divider
  as items of their own kind (`type: section`, `type: divider`), added under the picker and dragged into place with
  the rows. The card reads its list with `drawnOf(hass, list, config.show_rows_when)` (`shared/lists.ts`: the rows
  that show and the sections over them), draws it with `withSections(drawn, row)`, counts `sectionsHeight(list)` in
  its `layoutHeight` and watches `conditionIds(rows, config.show_rows_when)`.
- **A condition** (`whenField(name)`, a row's `rowWhenField()`): one field of the schema by its config key, which
  holds a `ShowWhen`. The editor draws it as how it is asked (always, above, below, between, a state that is or is
  not) and only the fields that choice asks for, and writes the condition they say; one the form did not touch stays
  as the config wrote it. A form holds one condition.

`packages/cards/src/shared/editors.test.ts` holds every card to the contract, walking the whole form whatever its
`when`: what the form and the lists show is exactly the card's `base` and `keys`, every field has a word, every switch
and every choice a default (a tone may be left empty: it is the card's own), a field that may hide is never a required
one, and no older name is shown.

## The playground

```sh
pnpm --filter @fluvy/playground dev      # http://127.0.0.1:5183/ (the sheets' index)
pnpm --filter @fluvy/playground build && pnpm --filter @fluvy/playground preview   # the built one, on :5183 too
```

`?sheet=home` mounts one sheet (without it, `/` is the sheets' index, a link to each; `sheet=all` every sheet at once,
slow to draw; `sheet=measurer` the measurer's fixtures, which no other page shows);
`mode=dark`, `width=392` (a frame is a section: a full card is its width, a half card `(width − 16) / 2`), `lang=es`, `theme=off` (the cards on their
own tokens), `palette=volt`, `shape=round`, `accent=%23ff4a1a&character=vivid&base=cool`, `compare=linen,volt`,
`panel=appearance&state=pending,guest` (`panel=preferences&state=menu` opens the language menu; `nopopover=1` takes
the Popover API away, as an older WebView has none; `panel=dashboard&state=dashboards` has every template's dashboard
created, `recreate` its Recreate row armed; `customise` opens Customise on the home dashboard, on the demo home, and
`tabs`, `drag`, `centre`, `add`, `cards` and `new` beside it are its moments: the tabs unfolded, a row lifted, the
rooms' scenes shown on Home, the sheet "Add a card" on each of its ways; `state=pencil` is Home Assistant's "Edit
dashboard" dialog with the strategy's form, `pencil,written` on a dashboard holding a value the form does not offer;
`state=sidebar` opens a dashboard's sidebar section, `sidepreset` or
`sideown` on a dashboard that has one, `sideyaml` on one kept in a YAML file; `panel=wall&state=wall` makes this browser
a wall panel), `dashboard=sidebar&side=menu|long|cards|drawer` (a dashboard with a sidebar of its own, #187: `sidepos=end`,
`sidestyle=card|plain`, `sidephone=top|drawer`, `sidefold=1`, the rest in `apps/playground/src/side.ts`;
`interactions-dashboard-sidebar.mjs` and `interactions-panel-sidebar.mjs` prove it), `sheet=home&wall=1&moment=awake|asleep|dim|paused|corner|night` (the page as a
wall panel on the real controller: `after=` minutes, `bg=wall` the mesh), `activity=1&moment=burst`, `history=1&moment=week`,
`frames=none` (the house with no frame drawn: a suite mounts its own cards in it, as `interactions-unavailable.mjs` its
live and unavailable twins), `dashboard=home&viewtheme=Fluvy` (the view as Home Assistant themes a view, a section or a
card: the shipped theme file written on it, the look by the bundle's engine and its watch; `viewtheme=Sandstone` the
same file under another name, `lookscope=dashboards` the look on the dashboard alone; without `dashboard` the stage is
the themed wrapper, as a section has no shadow root of its own — `interactions-view-theme.mjs` proves #72 on it). The
playground's `hass` is a small, honest stand-in: a state store, service calls that change it after a delay, and
canned answers for the reads the cards make. Its WebSocket is one table of answers by message type
(`apps/playground/src/ws.ts`): Home Assistant's own reads are answered from the house — history for every entity
asked, statistics by period and over a window (`statistics` seeds: a row an hour), what an item relates to, the
repairs, the person's and the house's stored data with their subscriptions — and a sheet adds its own (`ws`), asked
first and joined with the house's by `mergeWs` (an answer of `undefined` passes). Its registries are made once, as
Home Assistant's are, so a card that caches on them behaves as it would at home. A frame's `cols` is held to the
card's own `getGridOptions()` minimum and maximum, as Home Assistant holds it: a 4 asked of a card whose minimum is 6
draws at 6. A frame may set `gap: 8`, Home Assistant's own gap (Fluvy's theme sets 16).

The dev server is the playground to work on a card with: a file saved is drawn on the next load. The long passes (the
measurer at every probe and in every language, heights, the interaction suites: CI and the gate) read the built one
(`vite build`, then `vite preview` on the same port; build it again after a change): a page loads its few hundred files
instead of the dev server's every module (about 270 against 950), so a dozen browsers at once never wait on the server,
and a file edited during a run changes nothing under it. It is read as the dev server's is: its CSS as written (a
token's `#ffffff` stays `#ffffff`) and each chunk named after the module it stands for, its path kept
(`packages/cards/src/panel/customise/index-….js`), so a request is known by its module in either. Either says when a
page is at rest (`apps/playground/src/rest.ts`): `fluvyResting()` whether it is now, `fluvyAtRest()` its first frame at
rest. Its faces are loaded, every card has measured again on them (their safety net 1.2 s after the first came in
included, `refitsPending` in `packages/cards/src/shared/fonts.ts`), and the moments its address asks for are reached (a
panel's list unfolded, a collection that lands late: `later`, `underWay`). The measurer and the suites wait on that,
never on a fixed time (a suite may name a `wait` of its own). A tool reads a module in a page by its name,
`fluvyModule('house-heights')` (`row-end`, `hass`): the built playground has no source path to import one from.

## The demo

```sh
pnpm --filter @fluvy/demo dev            # http://127.0.0.1:5185/fluvy/  (the playground keeps :5183)
pnpm --filter @fluvy/demo build && pnpm --filter @fluvy/demo preview   # the built site on :4173
DEMO=http://127.0.0.1:4173/fluvy/ node tools/render/demo-smoke.mjs     # what visitors get, checked
```

`apps/demo` is Fluvy's shop window: every card live on the demo house with the YAML that draws it, the playground's
sheets and pages, the automatic dashboard and the settings panel, drawn with the design system's own parts. Its chrome
(`shell.ts`) is a top bar (the brand, a search that finds a card by its name or its line, the palette, light and dark,
the language, GitHub and Install) and a menu: a rail beside the page from 1024 px, a drawer from the menu button
below. The menu's parts are the overview (what Fluvy is, how to install it, its strongest frames), **Cards** (every
card in the README's groups, `families.ts`), the automatic dashboard (built by its own strategy from the house of
every sheet, `@fluvy/playground/automatic`, fetched when it is opened), the settings panel, Activity and History, the
showcase (the playground's sheets in their families) and **Themes** (every palette in light and dark).

A card's page (`?card=<short>`, the tag without `fluvy-` and `-card`) draws the documentation's gallery
(`tools/docs/src/gallery.ts`, one spec the docs' pictures, the docs' YAML and the demo share): its example and each
of its layouts on a plate of its own, mounted from the playground's `gallery` sheet and nothing else, each with a
**View YAML** and a link to `docs/cards/<short>.md`. `&layout=<value>` marks that layout and scrolls to it. View YAML
opens `yaml-sheet.ts`, a side sheet on a wide screen and the bottom sheet on a phone: `toYaml()` of the example, word
for word, coloured by the demo's own highlighter (`highlight.ts`, for the writer's known grammar: keys, strings,
numbers, booleans and null, dashes, comments, each in a token of the look), with Copy. A card's name and line are the
card picker's (`window.customCards`), in the page's language.

Its cards draw as the playground's: each sheet stands in a house of its own and each frame is mounted by the
playground's own module (`@fluvy/playground/house`: `createHouse`, `mountFrame`), so a family's sheets never meet on an
entity id and a frame keeps its width (up to the lane's), its columns, its status colours and its own view of the
house. The look runs on Fluvy's own settings machinery kept in memory (`@fluvy/playground/look-memory`): the palette in
the top bar, the Themes page, the Appearance tab and the Charts tab change the same settings, live. The URL says what
is shown (`state.ts`): the playground's parameters (`sheet`, `dashboard=auto` with `view`, `panel` with every tab of
the panel, `history`, `activity`, `mode`, `width`, `lang`, `palette`, `accent`, `charts`…), and the demo's own
(`card` with `layout`, `cards=1`, `themes=1`, `device=phone|phone-l|tablet|desktop`); a link that names no page opens
the overview, so every link shared before still opens. Opening a page pushes it onto the history (back and forward
move between pages and keep the look); a change of the look rewrites the address in place. What a card cannot do here
(a more-info dialog, a page of Home Assistant) becomes a notice; a room of the automatic dashboard opens its view. The
Web page card's pages (`apps/playground/public/web`) are served beside the demo's own files. `pages.yml` builds it on
every push to `main`, smoke-tests the built site (every card's page and every example's YAML against the docs' own
`toYaml`, Copy, the panel's focus, deep links and back and forward, the menu and the search on a desktop and a phone,
every family at a desktop's and a phone's width, every card of the catalogue, the automatic dashboard, a sentinel for
each thing the stand-in holds, the panel's tabs and `charts=`, the languages) and deploys it to
https://acosta290.github.io/fluvy/.

## The tools

```sh
node tools/render/shot.mjs --sheet home --mode dark --width 360 --out apps/playground/out/home-dark.png
node tools/render/measure.mjs --page "http://127.0.0.1:5183/?sheet=home" --frame '[data-frame]' --width 1400
pnpm measure                                             # the measurer on every sheet and panel tab, at every probe (below)
pnpm measure:narrow                                      # the card widths in every language (CI runs it in six shares, below)
node tools/render/measure-fixtures.mjs                   # the measurer's self-test: every rule breaks on its fixture
node tools/render/heights.mjs --jobs 8                  # every card's declared height is what it draws at 360 (the known drifts below), 8 pages at a time
pnpm visual                                              # every interaction suite
node tools/render/engines.mjs                            # where a label sits in its control, in Chromium and WebKit at 1×, 2× and 3× (below)
node tools/render/perf.mjs --dashboard gallery --cpu 4  # what drawing a page costs (its layouts and style passes, at ready and as its faces settle), then a burst of updates
pnpm docs:cards                                          # a page a card in docs/cards/, the index in docs/cards.md, cards.json and llms.txt, from the code and the guides
pnpm docs:images                                         # each card's picture, its layouts' and its thumbnail in light and dark from the gallery sheet, rewritten only where it changed
pnpm --filter @fluvy/docs check                          # the pages, the gallery, the pictures, the defaults and every key's sentence, and the facts guard
node tools/render/render.mjs --page apps/design-lab/sheets/home.html --palette linen --mode all --width 900
```

The measurer is the quality gate: the 4 px grid at every device pixel ratio, control heights, icon boxes, touch
targets, baselines, text inside its box, containment, pill sides, and the text rules — no text over a control or over
another value (`overlap`), no two runs of text laid over each other anywhere else (`collision`: a week strip's
weekdays reading "LUNMARMER"), no word broken across two lines by `overflow-wrap` or `word-break`, nor a figure parted
from its unit (`midword`: "Resta/rt HA"), no pill that cuts its name (`pill-cut`), no text cut by a box with no
ellipsis to say so (`clipped`), no word wider than the box that lays it out, cut at its edge or painted past it onto
what stands beside (`text-clipped`: one long word a tile's value cannot break, Danish "Betjeningspaneler"), no
catalogue key on screen (`raw-key`: a dotted word that starts with a catalogue namespace or has an underscore; "p.m."
is a word), a head that keeps a free 44 × 44 to tap (`head-target`) — **0 violations** or the change is not done.
Every tool reads the playground from `PLAYGROUND` (default `http://127.0.0.1:5183/`): a worktree runs its own on a
port of its own.

The measurer reads a page at rest: it lets the page settle first (no request in flight for half a second, the page at
rest by its own word, `fluvyResting`, every update Lit has pending done, two frames drawn, asked again until nothing
moves), and ends every finite animation in the task that reads, so a card a late chunk draws (the Chart card's
thresholds) is read whole and at its last keyframe, never at an entrance's first (every box at 0.985). A page that
cannot say when it rests is given 1.5 s. `MEASURE_CPU=20` slows the CPU twenty times and
`MEASURE_LATE=shared/thresholds.ts:4000` answers the requests whose URL holds that 4 s late (`/thresholds-:4000` on the
built playground, whose chunks are named by their module), to reproduce what a slow runner does.

An ellipsis is a name's, nothing else's (design/language.md, § Narrow columns). The measurer reads every text cut by
one, or by a line clamp, where the cut falls: a figure, a unit or a percentage is `cut-figure` wherever it is ("Schauer
· 6…", "Sunrise 7:3…"); a word in a button, a chip, a badge, a heading, a title, a date or a state is `ellipsis`; any
other word is `cut-word` (a sub, a caption, a label: "2 événe…", "64 %…"). A name may end in one: a box that says so
(`data-name`, a class with `name`, or a `title` holding its words), or a name the house gives — an entity's, a
device's, an area's, a person's, what a player plays — or a card's config (`name`, `title`), wherever a card writes it
("Kitchen sp…", "60 % of Counter so…"). Prose clamped at three lines ends a sentence, not a word. Any other text a
card writes as it is given (a calendar event's place, a `sub` or `subtitle` typed in the config) is no name until the
card says so, with `data-name` and its `title`.

### What the measurer measures at

A probe is a **card's width**, drawn as the interaction suites draw it: the frame's own width (`&width=`) in a
viewport that leaves the page's chrome room and no more (a 32 stage and a 16 frame on each side: 96), so a frame with
a width of its own is squeezed to the probe like any other.

| probe | what it is | the frames it measures, drawn at |
| ----- | ---------- | -------------------------------- |
| 152 | a half-section card: a 320 section with Fluvy's 16 gap (156 under Home Assistant's 8) | the frames holding a half card (`cols: 6`), at 320 |
| 172 | a half-section card at the design's 360 section | the frames holding a half card, at 360 |
| 211 | the full-card floor | the frames whose cards all span the section, at 211 |
| 266 | a full card a little above it | the same, at 266 |
| 360, 412 | a phone of that width: its section is the width less 32 | every frame at 328 (halves 156), at 380 (halves 182) |
| 1400 | a desktop: sections at the design's 360 | every frame at its own width (halves 172) |

The settings panel's tabs are pages: they are measured at 360, 412 and 1400 as viewports. `pnpm measure` runs all
seven (`--widths` takes page widths, `--cards` card widths; `--lang en,de` languages, `--lang all` every one the
catalogue speaks; `--jobs 8` pages at once; `--only climate,home` some pages). CI measures English at all seven and,
in six shares beside it, every language at the four card widths (`pnpm measure:narrow`), where a long word is
cut, broken or laid over its neighbour first. A card whose column is off the 4 grid (the 211 floor, a 266 card, a 182 half, a
third of a section), or on it only to the layout's 1/64 of a pixel (half a section under a row of thirds: 171.984), is
held to every rule but the grid and the whole pixel, which its own width breaks for every box it decides; it meets
those two at the probes where its column is on the grid. The playground marks every frame with
its narrowest card's columns (`data-span`), which is how a card probe picks its frames.

Until 1.9 the measurer passed viewport widths, and the frame (a flex item with a grid of twelve 16 gaps) shrank to
fit: a viewport of 200 to 266 drew a **176** card, 296 a 200 card, 307 a 211 card, 360 a **264** card, 412 a 316
card and 1400 a 360 card. A "232" in an older report is a 176-px card, and CI never measured a card between 176 and
263.

### The measurer's fixtures

`node tools/render/measure-fixtures.mjs` measures `?sheet=measurer` (`apps/playground/src/fixtures/measurer.ts`): a
frame per rule drawn to break it, and `clean · …` frames drawn to break none. A frame's title starts with its rule
(`midword · a name broken inside a word`): the frame must break that rule (others may break too), and a `clean` frame
nothing at all. A new rule comes with a frame that breaks it and, in a `clean` frame, what it must let pass (a name in
its ellipsis, prose wrapped between words, "p.m."). A fixture is a `card(html, css)`: a `pg-fixture` element that
draws its HTML in a shadow root on a card's skin (16 inside, a 24 line, Inter), with the CSS that breaks the rule —
a box a few pixels too narrow, an `overflow-wrap: anywhere`, a negative margin.

### Known violations

`tools/render/known-violations.json` lists the violations a later block owns: a page, a frame, a rule and a
selector, the widths it is seen at in each language (`at`), and the `owner` that removes it. A run passes when every
violation it sees is listed, and fails when a listed one is no longer seen at a width and language it measured: the
file only shrinks, and it is empty before a release's review. `node tools/render/measure-all.mjs --write-known`
rewrites it to what the run saw within what it measured, keeping the owners; a new entry's owner is `triage`, to be
named by hand. `--known none` measures without it.

### Known heights

`node tools/render/heights.mjs` reads every card's declared height (`static layoutHeight`, from its config alone) as
the automatic dashboard lays its columns out with it — counted with the house each frame shows
(`packages/cards/src/house-heights.ts`, a chunk of its own the strategy imports: a thermostat counts its presets, a
fan its oscillation row, a cover its tilt) — against what the card draws in the playground at a 360 column. A drift
over 8 px fails the run unless `tools/render/known-heights.json` lists it: the frame, the card, the height declared,
the height drawn and the reason — the few cards whose drawing depends on live content the config cannot know (a
printer's job, a calendar's events, the house's appliances), which declare their documented default. A known drift no
longer seen as listed fails too: the file only shrinks. `--write-known` rewrites it from what the run saw on the sheets
it read, keeping the reasons (a new entry's is `triage`, to be written by hand); `--only climate,home` measures some
sheets, `--json out.json` keeps every sample with its config. A frame whose spec says its heights hold under the
full-card floor too (`heights: [152, 172]`, the Energy period strip's half a section) is drawn again at those card
widths in every language, and there no drift is known. A card as tall as its row (`stretch`, #276) is its row's height,
its declared height its floor: the run leaves it to `interactions-stretch.mjs`, which holds the rows of the `stretch`
sheet's sections (laid out as Home Assistant's grid lays them, `FrameSpec.section`) level and never ratcheting.

### CI in shares

CI (`.github/workflows/ci.yml`) builds once for the browsers (the bundle, the tokens and the built playground: an
artifact), then runs the long passes at once, each on a machine of its own against the built playground on :5183: the
measurer in English with its fixtures, the narrow columns in six shares, the interaction suites in four, heights in
three. `--shard k/N` (`measure-all.mjs`, `visual.mjs`, `heights.mjs`) runs the k-th of N shares: every page at a probe
and in a language, every suite or part of one, every sheet is one share's, dealt so the shares take about the same
time (the pages one by one; the sheets by the pages each reads; the suites by `tools/render/suite-seconds.json`, how
long each took one after the other on CI's runner, the longest first). A share is held against the known violations
and heights within what it read, so the shares' verdicts together are the whole pass's. Rewrite the seconds with
`node tools/render/visual.mjs --write-seconds` after a run of the suites when one's time has moved (a suite it does
not list weighs as the middle one). Every job has a time limit (90 minutes a share), a share keeps its reports and the
playground's log when it fails, and the last job, **CI passed**, fails when any other did: the one check a branch rule
or a release waits on.

### Two engines

`node tools/render/engines.mjs` shows where a one-line label sits in its control in Chromium and in WebKit (Safari's
engine, and the one Home Assistant's iPhone app draws with) at 1×, 2× and 3×: the middle of its capitals (half a cap
height over its baseline) less the middle of its box, in CSS px, + low. Each control is shot with its words and again
with them transparent, so the ink it reads is the words' alone. `--only tabs-pills,chips` reads some of its controls
(a playground page and the selector of a box each), `--page 'sheet=climate' --box '.fv-chip__pill'` any box, and
`--lang ja --metric ink` a script without capitals by its ink. A label `fluvy/labels.css` trims (the rule a label in a
control follows, #122) has its baseline on a whole pixel and reads the same in both engines; a new control's words
are checked here. It is not a gate: CI has no WebKit.

WebKit runs without root: install it (`pnpm --dir tools/render exec playwright install webkit`), list the libraries
it misses, download the packages that hold them (`playwright install-deps --dry-run webkit` names most; a library of
an older release, from that release's package archive) and unpack them into the bundle's `sys/lib`, which its
launcher puts on the library path:

```sh
cd ~/.cache/ms-playwright/webkit-*/minibrowser-wpe
LD_LIBRARY_PATH=lib:sys/lib ldd bin/* lib/*.so* | grep 'not found' | sort -u   # what is missing
cd "$(mktemp -d)" && apt-get download libavif16 libsoup-3.0-0 …                 # the packages that hold it
for deb in *.deb; do dpkg -x "$deb" .; done
cp -a usr/lib/x86_64-linux-gnu/. ~/.cache/ms-playwright/webkit-*/minibrowser-wpe/sys/lib/
```

### The facts guard

`tools/docs/src/facts.ts` (part of `pnpm check`) reads the counts the prose spells, in any case, in words or in
digits, in the README, `CONTRIBUTING.md`, the package description, `docs/*.md`, the cards' guides,
`packages/cards/README.md` and the design language. A count of the cards, the languages or the automatic dashboards
("N cards", "N languages", "N automatic dashboards") is never written, there or in a source's comment (#221): each
release that adds one would leave it stale, and two branches that each add one would part over it. Say "every card",
"every language Fluvy speaks", "the automatic dashboards". The palettes and the panel's tabs, which a release seldom
changes, may be counted, and are held to `PALETTE_NAMES` and the panel's `TABS`. It holds the every-page budget above
to `finish.mjs` and the table of scripts to `check.mjs`'s `BUDGETS`, name for name. The CHANGELOG is history and is
never read.

### A fresh worktree

`pnpm check` builds `@fluvy/tokens` first when `packages/tokens/dist/tokens.json` is missing (`precheck`): the
design lab's test reads the built tokens.

## Motion clips

```sh
pnpm clips                                        # every clip → docs/media/*.gif and *.mp4 (the playground on :5183, ffmpeg on the PATH)
node tools/render/clip.mjs --clip dimmer --keep-frames 1
```

`tools/render/clip.mjs` plays the gestures the interaction suites prove (`tools/render/lib/gestures.mjs` is one
module for both) on the playground with a drawn touch indicator, records every paint through Chromium's screencast
as lossless PNG frames with their timestamps, and encodes them with the system's ffmpeg: an H.264 mp4 and a GIF
whose palette is computed from what changes. Frames are the screencast's, at CSS pixels; a GIF over 600 KB fails
the run. The clips are the README's: the dimmer and the flow are recorded on one plate (412 × 496, a 360 card on the
page's colour) so they sit side by side at one height, History at the Activity still's 600 × 750, and the screens
(the palette, History) wear the stills' hairline. Re-record after a change to what a clip shows, and commit the
media.

The gauges that move are loops, not gestures (`gauge-liquid`, `-thermo`, `-air`, `-battery`, `-pulse`, `-sun`): a
gauge card of the `animated` sheet alone on the page's colour, at a row of three's width (274 shown, shot at 2×), each
frame shot on the animations' own clock (`lib/capture.mjs` `loop`: every animation held and set to that moment) and
read back as the sequence it is. An animation that runs for ever is retimed by the least that brings it round in the
loop (the run prints the most, 5 % at most for these), so the GIF comes round with no jump; the thermo goes through
its four weathers on the frame's four sensors and is not retimed, the loop cutting from the dunes to the snow as each
scene cuts to the next.

## README images

```sh
pnpm readme:images                                # every README still → docs/images/readme/*.webp (the playground on :5183, ffmpeg on the PATH)
node tools/render/readme.mjs --only hero,app-desktop
```

`tools/render/readme.mjs` draws every still the README shows from the playground, never a real home: a frame alone
on its palette's page colour, a sheet's frames in one row (the hero), or a screen (the `showcase-desktop` sheet as
the whole app on a desktop, in Fluvy's floating frame beside Home Assistant's sidebar; the `showcase` sheet as a
dashboard on a tablet and a phone; the settings panel, a page). One picture is not drawn: `app-floating.webp`, the
design's mockup of the whole app, is kept as it is. The README lays them in rows of one, two or three on one edge
of 822 px, GitHub's README column: each row is one `<p align="center">` whose images are joined without a space,
each image linked to the demo sheet it shows. A picture is 822 over its row's count wide, saved at twice that as
WebP (libwebp, quality 90) and padded at the bottom in its page's colour to its row's tallest, so a row has one
height; on a phone a row stacks. A frame is drawn at the picture's width less 25.5 px a side, so a pair's cards are
the design's 360 and nothing is resampled; a screen wears a hairline, so a white header still ends where GitHub's
page begins (the app in its floating frame has the page round it instead); a screen's `whole` cards are never cut
by its bottom edge. A picture over its budget (150 KB alone in a row, 70 KB in a pair, 50 KB in three) fails the
run. The pictures live in `docs/images/readme/` without a version (the README follows `main`; a release's notes keep
theirs in `docs/images/<version>/`). Re-draw them when a card they show changes, check the README as GitHub renders
it at a desktop's and a phone's width, and commit them.

## The cards' docs

```sh
pnpm docs:cards                                   # docs/cards/<card>.md, the index (docs/cards.md, docs/cards/README.md), cards.json, llms.txt
pnpm docs:images                                  # docs/images/cards/: every example, light and dark, and the index's thumbnails (the playground running, ffmpeg on the PATH)
pnpm docs:images -- --only tile,lights            # those cards, each with its layouts
```

One spec, `tools/docs/src/gallery.ts`, holds an example of every card on the demo house and one of each of its
layouts; the playground's `gallery` sheet draws it (so the measurer holds it to the house's rules), the live demo
shows it with its YAML (`tools/docs/src/yaml.ts`), and the docs print it. A card's page is generated from its editor
and kept short enough to scan: its picture in the reader's GitHub theme, the YAML of the picture, a picture of each
other layout under the line that chooses it, a YAML with its every option, a table of its options (the default, what
the option does in a sentence, the values it takes) with the keys every card shares folded under it, its lists' item
fields, its guide, and the older names it reads, folded. What a key does is a sentence of
`tools/docs/src/meanings.ts`, by the key's name on every card or by `<card>.<key>` on one; the editor's own word and
the line under it stay in `cards.json`, with every key's type.

A card's guide is the one part written by hand: `tools/docs/guides/<card>.md`, spliced into the page under "Guide".
It has no title, heads its parts from `###` down, and writes its links from `docs/cards/`, where it is read
(`../customising.md#thresholds`, `gauge.md`). What the cards share and the guides of no one card are
`docs/customising.md`, written by hand. The index is generated whole, in `docs/cards.md` and again beside the pages
in `docs/cards/README.md`, which GitHub shows under the folder: every card by section, three to a row, its thumbnail,
its name and what it is.

`pnpm check` holds it all to the code without a browser: an example for every card and a line for every value of its
layout select, each a configuration its editor could have written (its newest names, no default written out); a
picture in light and dark of each example and each layout as it stands (the manifest `pictures.json` keeps a digest
of the example it was taken of) and a thumbnail of each card; a declared default for every select and switch; a
sentence for every key and field, and none for no key; every guide a card's, under its page's own headings; the
pages, the index and the data as the code and the guides write them. `pnpm docs:images` takes each picture at 2× (392
wide shown for a full card, its column for a half card) on the Linen palette at the pinned moment, the page's clock
and its own held on Madrid's whatever the machine's, at WebP quality 80, and each card's base once more as its
thumbnail, fitted in 560 × 420 on the page's colour; it rewrites a file only where it differs beyond a renderer's
noise, so the history grows only where a card's look did. Change an example, run both, look at the pictures, and
commit them; change a guide, run `pnpm docs:cards`.

## The integration

Python 3.13+, checked with `ruff check custom_components` and `ruff format custom_components` (`pyproject.toml`).
Its tests (`tests/`, `unittest`) run in Home Assistant's own image, as the Hassfest workflow runs them (the command is
in each file's head). `tools/dev/README.md` runs it in a throwaway Home Assistant; `pnpm ha:install --config <folder>`
puts a build into any configuration folder.

### TypeScript versions

Application packages use TypeScript 7. The root keeps TypeScript 6 for the supported peer range of
typescript-eslint. The bundle checks and the translation tools also use 6 for its JavaScript compiler API
(`createSourceFile` and syntax visitors). Upgrade these three together when the tools support the newer API.
