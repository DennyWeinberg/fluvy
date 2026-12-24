#!/usr/bin/env node
/**
 * The release invariants, as a check that fails loudly:
 *
 *   node tools/release/check.mjs                 what `pnpm check` runs: the versions and the metadata agree
 *   node tools/release/check.mjs --release       before a release is built: the integration folder is complete too
 *   node tools/release/check.mjs --tag v1.2.0    in CI, on a tag: the tag names the same version
 *
 * - one version: the root package.json, every workspace package.json and custom_components/fluvy/manifest.json;
 * - one set of metadata (license, author, homepage, repository, bugs, engines) on every workspace package;
 * - with --release: the build the integration ships is present (frontend/manifest.json with its build stamp,
 *   fluvy.js, loader.js, every face under the name its content gives it, the theme, the icons), and every text file
 *   over 1 KB has its compressed sidecars, each holding exactly its file's bytes
 *   (`packages/bundle/scripts/sidecars.mjs`).
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { builtNames, LICENCE } from '../../packages/bundle/scripts/fonts.mjs';
import { holds, SIDECARS, travelsCompressed } from '../../packages/bundle/scripts/sidecars.mjs';
import { readJson, startFiles, workspaceManifests } from './lib.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const release = args.includes('--release') || args.includes('--tag');

/** Each chunk's gzip budget in bytes (`core` is what every page loads; the rest come on demand). */
const BUDGETS = {
  'fluvy.js': 2048,
  // 236 KB since 1.9 (the head as the card's button, the grey ladder, the value row, empty lists, the room's contents,
  // the appliances' announcement and icons, heights read from the house, the judges' fixes; the lazy families'
  // English left core first, about 9 KB): 224 in 1.8, 222 in 1.7, 220 before. 238 KB since 2026-11-23 (1.25: a toggle
  // decided as Home Assistant's, the cards' exact colours asked for, a card's own figures from an entity or a
  // template, the chips' plain style, the sheets' kinds, the dialogs' plain base, settings 9: measured at 237.4 KB).
  // 240 KB since 2026-11-25 (1.26: a head with nothing in it left out and its heights on every card, #259, the rows
  // under six cards and their heights, the Room lights card's rows and the greeting's line, #260 #261, which sheets
  // keep their dial, #258, American English chosen by the house's country, #267, the robot's map and presets and the
  // car's parts in their heights, settings 10; Home Assistant's map on a plate left for a chunk of its own, 0.4 KB:
  // measured at 239.5 KB with the entry). 245 KB since 2026-11-28 (1.27: every card of one device's parts in an order of
  // its own with its keys and rounds and their heights, #284, 1.4 KB; a long list folded and a head taken away, #290
  // #283, 0.5 KB; the Room card's readouts alone, #292, a compact tile's slider and rounds, #262, the Waste collection
  // and Stack cards' names and heights, #282 #275, 1.2 KB; a card as tall as its row, #276, see-through dialogs and the
  // devices' sheets, #289 #280, the reading as a bar, #271, the Swipe card's header and marks, #286 #291, a tinted
  // card's edges, #287, settings 11, 1.3 KB: measured at 244.6 KB). 247 KB since 2026-11-30 (1.27, the owner's review:
  // a gauge's lone badge centred and its words kept off the ticks at every size, a small dial in half a section, 0.8 KB;
  // a stretched card's room composed, a list hung from its head, a reading's bar in the needle's room, a car's reading
  // style, a one-line tile's slider and keys, a list's rows measured, 0.5 KB: measured at 245.9 KB). 248 KB since
  // 2026-11-30 (the fields' faces: Home Assistant 2026.11.3 drew every picker as two boxes and a line, and the shell
  // now draws its fields in the face the house chose, its sheets written once over the face, with the labels over a
  // box, the hints, the switch rows and the phone editor's footer, 1.0 KB: measured at 247.2 KB)
  // 251 KB since 2026-12-09 (1.28: one rule of on for every count, head and room row, #308 #317 #318 #320; a tile's
  // icon at rest, #321; the floating frame stepping aside on another app's page, #310; sheets across a phone, #304;
  // Home Assistant's cards wearing the house's surface, #333; the hooks of a row's values, a heading's badges and a
  // person's line, #302 #314 #303; a picture in an icon's place, #341, a tile's switch asking first, #342, a sensor's
  // outside temperature, #325, quick whites, #312; each person's unit of temperatures, #316; a room's square and rows
  // counted in its height, #343 #319; words measured once for a page, #338, 3.0 KB): measured at 250.0 KB. 1.29
  // measured under it: the icons no page draws at once and the lab's classes left it (8.4 KB)
  core: 257_024,
  // the settings panel and its English. 44 KB since 2026-11-14 (1.21, 3.3 KB: the form Home Assistant's pencil opens on
  // an automatic dashboard, #188, 1.2 KB; the house's order of its rooms and the dashboards' groups by room and chips,
  // #189, 1.0 KB; a dashboard's Sidebar row, its route and its saves beside the strategy, #187, 0.9 KB; what a
  // thermostat says and the screensaver at the device's size, #185, #190): measured at 42.1 KB; 40 before. 45 KB since
  // 2026-11-25 (1.26: the sheets that keep their dial, #258, the two Englishes in Preferences, #267, the dashboards'
  // greeting, its avatar and their Room lights cards' style, #260 #261: measured at 44.1 KB). 46 KB since 2026-11-30
  // (the Fields card: how Home Assistant's fields look, its four tiles, their drawings and its English, 0.4 KB:
  // measured at 45.0 KB)
  panel: 47_104,
  // Customise (1.20, #170): the Dashboards tab's section that edits an automatic dashboard's views and cards (what it
  // reads of the dashboard, what it changes of its `edit`, its rows, its sheet, its English), fetched the first time a
  // dashboard is customised. 14 KB since 2026-11-14 (1.21, #188, 3.1 KB: rows dragged to their places and sent to
  // an end, the tabs as a list, the sheet "Add a card" with its three ways, a view's rows searched; a card offered
  // hidden, #190): measured at 12.3 KB; 12 before, measured at 9.3 KB
  customise: 14_336,
  // a dashboard's sidebar in the panel (1.21, #187): the Dashboards tab's section that writes `fluvy_sidebar:` without
  // YAML (none, the ready-made one, the person's own: where it stands, its lists of cards in Home Assistant's stack
  // editor, the YAML of a dashboard kept in a file, its English), fetched the first time a dashboard's sidebar is
  // opened. Measured at 4.9 KB
  'sidebar-editor': 6144,
  // the automatic dashboards. 32 KB since 2026-11-15 (1.22: an eighteenth language's naming words, Bulgarian's, as
  // written and as an entity id writes them, 1.2 KB, a dashboard's Names, its Long names, rooms as tabs and the Lights
  // and Climate dashboards, 1.3 KB; Danish and Swedish after it: measured at 31.4 KB); 30 KB since 2026-11-15 (1.22:
  // the naming words of a seventeenth language, Czech, took it 48 B past 29: measured at 29.0 KB); 29 KB since
  // 2026-11-13 (1.20: every card stands in a part with an id of its own and a person's `edit` is laid over them, #170,
  // 2.1 KB; the range's usage, tomorrow's production, several arrays and what is shown together told apart, 1.4 KB:
  // measured at 27.7 KB); 25 KB since 2026-11-12 (1.19.1: scenes on Home and room pages, labels told apart, forecasts):
  // 24 before
  strategy: 32_768,
  // the naming words (1.23: every language's, 11.7 KB, out of the strategy's chunk) and the rule that reads a switch's
  // name as a lamp's (#219), fetched with the strategy and by the first card asked for `lamp_switches`; measured at
  // 11.7 KB. 13 KB since 2026-11-23 (1.25: Traditional Chinese's naming words, #238: measured at 12.3 KB)
  words: 13_312,
  // the heights the strategy counts with the house: what an entity's capabilities draw, what a room holds
  'house-heights': 4096,
  wall: 16_384,
  // the chart engine (1.11): the scales, paths, bars, axes, rings and gauges every chart card draws with, the styles,
  // their sheet, the gauges that move (7 KB of it) — what the sensor's chart waits on, so the Chart card keeps a
  // chunk of its own. Planned at 19–20 KB before the moving gauges. 25 KB since 2026-11-19 (1.23: a thing's states laid as
  // stretches, `@fluvy/core/spans`, and the timeline's gaps and its lowest, highest and last readings, #228): measured
  // at 24.1 KB; 24 before. 26 KB since 2026-11-30 (1.27, the owner's review: columns under a line drawn as one
  // composition, their gap, caps and the line's halo, and a finger's scrub held on a phone: measured at 25.5 KB)
  chart: 26_624,
  // the Chart card (1.11, #68): the card, the readers of its series (history, statistics, a list, a forecast), its
  // editor and its English. 17 KB since 2026-11-13 (1.20: following an Energy date picker, `collection_key`, #181, and
  // the round's double tap on its rows and head, #179): measured at 16.6 KB; 16 before. 20 KB since 2026-11-19 (1.23:
  // states as strips under the chart with their colours by state, a history's `stat`, #228): measured at 18.7 KB.
  // 21 KB since 2026-11-25 (1.26, #264: a series' own thresholds, its lowest and highest points, a readout a series
  // over the chart): measured at 20.6 KB. 22 KB since 2026-11-26 (#285: `plot_height`, and a cell of fixed rows
  // filled): measured at 21.1 KB
  // 23 KB since 2026-12-09 (1.28: a statistic's month and week said as such and a rolling window of up to two years
  // where the chart reads statistics by the day, week or month, #305; temperatures in each person's unit, #316):
  // measured at 22.1 KB
  'chart-card': 23_552,
  // the energy family: every energy card, the flow's drawing and motion, the model they share, its sheet. 88 KB since
  // 2026-11-15 (1.22, #202, 0.6 KB: the flow's names on three lines and its last-resort lane, Production's badge by the
  // hour, Where it went's words said to a screen reader): measured at 87.0 KB; 87 KB since 2026-11-14 (1.21, #190,
  // 0.9 KB: Where it went's words in their bars' order in the fewest tiers and the lift of a word's bar, Production's
  // arrays past four as Other, a forecast's miss shared): measured at 86.5 KB; 86 KB since 2026-11-13 (1.20, 4.6 KB:
  // Production's forecast from Home Assistant, tomorrow and the days ahead, #183; every array counted, History bars
  // summing sensors, the flow's names on two lines, imported meters, #181, #183; the round's double tap, #179):
  // measured at 85.5 KB; 81 KB since 2026-11-12 (1.19.1, #170, 0.9 KB: the flow's steady layout, its words giving way
  // before its list, the house's words clear of its lanes, two sources of a kind told apart by their devices); 80 KB
  // since 1.10 (its sheet left core, 2.4 KB); 76 since 1.9 (the family's English, the history bars' live day and
  // resets, the power chart's axes); 64 before
  // 90 KB since 2026-12-09 (1.28: a flow's consumers and the devices' rows over a day, week or month, #330 #324, the
  // period chips on one row and the balance, score, sankey and usage cards held to their height in half a section):
  // measured at 89.5 KB
  energy: 92_160,
  // the Energy period card: the strip, its picker and its sheet (1.11, #62); the Energy usage card joins it. 17 KB
  // since 2026-11-13 (1.20: water and gas over the range, #181, and the period's bar, #182): measured at 16.7 KB; 16
  // before
  'energy-period': 17_408,
  // the history bars' readings: the resets and the steps, the recorder's history, fetched by the first card needing them
  'history-bars-readings': 8192,
  // the media family: the player and the now-playing strip
  media: 16_384,
  // the devices family: the lock, the alarm and its keypad, the camera and the cameras, the printer, the job's times,
  // and since 1.20 the rows the lock, the alarm and the camera are built on (they left core, 1.1 KB; measured at
  // 30.9 KB). 36 KB since 2026-10-22 (the Cameras card, #60: its tiles, its feeds, its lines and its editor): 32 before
  devices: 36_864,
  // the cameras' sheet: fetched when a Cameras card's round opens it
  'cameras-sheet': 8192,
  // the appliances family: the washer, the dryer, the dishwasher and their kin, plug mode, the pet devices, their
  // English. 66 KB since 2026-11-06 (1.15, #120, 0.9 KB: which commands ask first and their words, the DE1's call for a
  // hand and its failure in the house's words, its plugin's prefix, its tank and its drinks out of reach, each card's
  // own opacity); 64 KB since 2026-11-04 (1.14, #115, 0.7 KB: a device of any integration read by its own words, a DE1's
  // camel-cased states, counters and tank, hcpy's keys run together; the editor's roles by kind, its lists offering
  // the device's own entities); 63 KB since 2026-11-04 (1.13.1: a cycle's energy from SmartThings' meters, PetKit's
  // states and their words, device: none read as before, the compact and ring heights from what the house draws); 62 KB
  // since 2026-11-04 (#112, 6.5 KB: the feeder, the fountain and the litter box — their PetKit and
  // PETLIBRO keys, consumables and commands, their meals read from a plan, their tiles, their names in every language);
  // 55 KB since 2026-11-04 (Hungarian's naming words, #110; the integration's own entities before a helper on its
  // device and Off while the power switch is, #91; Home Connect's programmes Home Assistant has no words for); 54 since 2026-10-20 (the
  // Japanese naming words, in kanji, kana and romaji, #54); 53 since 2026-10-19 (the #47 judge's
  // fixes: rows that never repeat the hero, the head's picture chosen by the whole name, a fridge on a plug that never
  // finishes and asks before it is switched off, the compact line's shorter forms); 51 since the reporter's LG house
  // (#47: LG's older integration read by its device sensor's attributes, both LG integrations known by their
  // signatures, LG's states and cycles worded in eight languages); 48 before
  // 68 KB since 2026-11-11 (1.19: Russian's appliance stems, #167, about 900 B; measured at 66.8 KB); 70 KB since
  // 2026-11-15 (1.22: Bulgarian's appliance stems as written and as an id writes them, 0.9 KB, a head's two lines:
  // measured at 69.2 KB with Danish and Swedish)
  // 71 KB since 2026-11-23 (1.25: Traditional Chinese's appliance kinds, #238: measured at 70.0 KB)
  // 76 KB since 2026-11-28 (1.27: the editor by kind in folding sections, #269, 1.2 KB; Home Connect Local, #270,
  // 1.3 KB; an air conditioner and a heater, #278, 2.1 KB: measured at 75.1 KB)
  appliances: 77_824,
  // the appliances' pictures: one product drawing a kind, fetched by the first card that draws one
  'appliance-art': 32_768,
  // the automations family: the card, the schedule model and its store. 20 KB since 1.9 (the family's English, the
  // targets of a schedule): 16 before
  automations: 20_480,
  // the schedule sheet: targets, verbs, days, moments and the name, fetched when one is opened
  'automations-sheet': 16_384,
  // the alerts family: the card (five variants and its editor), what it watches (the matcher, the engine, the memory,
  // the repairs) and its English. 24 KB, measured at 19.6 KB with the card (planned at 16 before it was built)
  alerts: 24_576,
  // the alerts' sheet: fetched when it is opened
  'alerts-sheet': 12_288,
  // the template card: its card on the tile's, the parsers of its templates' answers, its English (1.10, #59)
  template: 8192,
  // the web page card: its card, its address and rounds rules, its English (1.11, #61)
  web: 8192,
  // the Rounds card (1.23, #224): its card and its English, the rounds it draws the quick actions'; measured at 2.3 KB
  rounds: 4096,
  // the Thermostats card (1.23, #230, #219): its card, what it reads of the house and its English; what a thermostat
  // is doing and its model the Thermostat card's, the rows and their rounds the quick actions'
  thermostats: 8192,
  // the Rooms card (1.23, #225): its card, where the house's rooms open and its English; its rounds are the quick
  // actions', the rooms' glyphs it draws their set's (`glyphs-rooms`). Measured at 4.4 KB
  rooms: 8192,
  // the Waste collection card (1.27, #282): its card, what it reads of a type's sensor or calendar, the kinds of waste
  // and their glyphs, and its English; the calendars' events are the calendar card's. 9 KB since 2026-11-30 (1.27,
  // the owner's review: any colour per kind, a hex or an rgb kept exact: measured at 8.4 KB)
  waste: 9216,
  // what each card is (1.22, #193): the line the card picker's search reads and Customise's list says under each name,
  // in English, which left core; measured at 3.6 KB. 5 KB since 2026-11-20 (1.23: the Compass, Rounds, Heating schedule,
  // Thermostats and Rooms cards' lines): measured at 4.0 KB
  about: 5120,
  // the Expander card (1.20, #180): the card, what holds the cards it folds, what remembers how it was left and its
  // English; measured at 5.2 KB
  expander: 8192,
  // the Expander card's editor: its form, and Home Assistant's stack editor set under it, and the Swipe card's (1.22,
  // #206) and the Stack card's (1.27, #275) built on it; fetched when one is edited. Measured at 3.6 KB with the three
  // 5 KB since 2026-11-28 (1.27: the Swipe card's pages' names, icons and ids and its header, #286 #291: measured at
  // 4.5 KB)
  'expander-editor': 5120,
  // the Swipe card (1.22, #206): the card, what remembers where it was left, what a finger's drag is theirs on, its
  // English; it holds its cards with the Expander's chunk. Measured at 6.2 KB
  // 9 KB since 2026-11-28 (1.27: its marks as icons and names, a height that follows its page, #286, its header of
  // chips or rounds and the slide to a far page, #291: measured at 8.7 KB)
  swipe: 9216,
  // the Stack card (1.27, #275): its card and its English; it holds its cards with the Expander's chunk, whose sheet
  // for what a surface holds it shares. Measured at 2.7 KB
  stack: 4096,
  // a dashboard's own sidebar (1.21, #187): the element beside the views, what reads `fluvy_sidebar:` and puts it in
  // Home Assistant's view row, its three ways of standing (beside the views, above them, a drawer), its English;
  // fetched by the first dashboard that asks for one. Measured at 7.6 KB
  sidebar: 10_240,
  // Header and card popups. Only requested by dashboards with one of those options.
  'dashboard-tools': 4096,
  // the Slider card: its card on the tile's and its English, its editor with the forms (1.11.1, #77)
  slider: 8192,
  // the Cover card (1.22: it left core): the blind's, the garage door's, the gate's and the valve's card and its sheet,
  // the tilt's slats, its presets, its numbers turned round (#203)
  cover: 8192,
  // the Vacuum card (1.20: it left core, 1.4 KB of what every page loads): the robot's and the mower's card, which
  // robots a hand can drive and how (#178), the drive pad's English
  vacuum: 8192,
  // the drive pad (1.20, #178): the ring with Stop in its middle, a robot's remote control from its start to its stop,
  // its sheet; fetched by the first Vacuum card that draws a Drive command
  'vacuum-drive': 8192,
  // the robot's map and the card's presets (1.26, #265): the map's element with its picture moved and enlarged, what
  // reads a map's calibration and rooms, each integration's calls for a room, a zone and a point, the presets' chips
  // and their runs, the map's English; fetched by the first Vacuum card whose config names a map or presets. Measured
  // at 13.0 KB
  // 15 KB since 2026-12-13 (1.29: the map cropped to its picture, turned and opened zoomed, #355): measured at 14.4 KB
  'vacuum-map': 15_360,
  // the ring (1.20): the disc of four arrows round a middle key the TV remote and the drive pad both draw
  ring: 4096,
  // the Thermostat card (1.21, 2026-11-14: it left core, 4.9 KB of what every page loads): the climate's, the water
  // heater's and the humidifier's card and its rules, 5.6 KB, and what says what a thermostat is doing with what it
  // reads of its valve, its window and its battery (#185), which a tile and a room's row reach here; measured at
  // 7.3 KB. 9 KB since 2026-11-19 (1.23: the room as the large figure with the target's stepper, the modes as icons
  // and the readouts under the value, #215): measured at 8.7 KB
  // 10 KB since 2026-12-09 (1.28: a room's temperature from another sensor, #306, the compact card's value row stacked
  // under half a column, and temperatures in each person's unit, #316): measured at 9.1 KB
  climate: 10_240,
  // what says what a thermostat is doing (1.29: its action, its valve, its window, its battery, and the tones of its
  // modes and actions, which left the Thermostat card's chunk), fetched as the bundle starts: measured at 1.4 KB
  doing: 2048,
  // the TV remote card (1.18, #143): the card, its keys and the integrations' commands for them, the platforms it
  // knows by name, its English; its editor goes with the forms. Measured at 11.2 KB
  remote: 16_384,
  // the platforms' logos (1.18, #143): Simple Icons' and Material Design Icons' marks on the grid and Fluvy's
  // monograms, fetched by the first remote card that draws an app
  'app-logos': 24_576,
  // the Vehicle card: the card (three layouts, its editor), what finds a car's entities on thirteen integrations and
  // folds their words, its glyphs and its English (1.13, #84); measured at 20.2 KB. 26 KB since 2026-11-15 (1.22,
  // #207: a car that burns fuel, its tank, a plug-in hybrid's two gauges, AdBlue, oil and the next service, and the
  // words of five more integrations, 3.6 KB: measured at 24.0 KB)
  vehicle: 26_624,
  // the Heating schedule card (1.23, #229): the card, the week and the automation it reads and writes, how a preset
  // looks, its store and its English; its editor goes with the forms. Measured at 12.0 KB
  schedule: 16_384,
  // its sheet (1.23, #229): a day's times, a day copied to others, the presets and what Save writes, fetched the first
  // time the card is tapped. Measured at 6.6 KB
  'schedule-sheet': 8192,
  // Fluvy's own details sheets (1.20, #162): the light's, the thermostat's, the cover's, the player's and the fan's,
  // what they share (the sheet, its keys and rows, its day) and their English, fetched the first time a card opens
  // one. Measured at 11.5 KB
  details: 16_384,
  // a device's details sheet (1.27, #289): the sheet that holds a robot's, a lock's, an alarm's, a camera's, a
  // printer's, an appliance's or a car's own card, and what finds that card for an entity, fetched the first time one
  // opens. Measured at 2.4 KB
  'details-devices': 3072,
  // the items family: the card, its fields and presets, its English (1.11, #66)
  items: 12_288,
  // the items' sheet: fetched when an item is tapped
  'items-sheet': 8192,
  // the light card's colour controls: the quick colours' table and row, fetched by the first colour bulb, and their
  // grammar, which the light's editor shares. 8 KB since 1.15 (the grammar left core, 0.4 KB): 4 before
  'light-colour': 8192,
  // the room lights' colour sheet (1.18, #137): the room as one bulb, its switch, the hue wheel; fetched when a
  // card's colour round is tapped (its controls are the light card's, in `light-colour`)
  'lights-colour': 8192,
  // the rounds (1.13, #113; 1.23, #224): a room's quick actions, the engine every card draws rounds with (their sets,
  // levels, taps, holds and states) and the list row that ends in them, fetched as the bundle starts. 5 KB since
  // 2026-11-20, measured at 4.3 KB: the list row took a card's control at its end (#230), its chevrons, a row's own
  // room and its rounds in columns (#225); 4 before. 6 KB since 2026-11-25 (1.26: the key a state stands in and the
  // ladder its words go down, rounds across a line, a round's gauge asked for, #257): measured at 5.4 KB
  // 8 KB since 2026-11-28 (1.27: the person's own keys under a device card's commands and its rounds' line, drawn by
  // every card of one device, #284: measured at 7.4 KB)
  // 9 KB since 2026-12-13 (1.29: a round's colour, icon and name by template, live, #356): measured at 8.1 KB
  'quick-actions': 9216,
  // the weather card, and the Compass card since 1.23 (#209: the card and its English; its editor goes with the forms)
  // 14 KB since 2026-11-23 (1.25: the Compass card's classic face, its letters' fit and its chevron, #247: measured at
  // 13.0 KB)
  weather: 14_336,
  // the calendar card: its views, what reads its events, its sheet (1.18: it left core, 9.7 KB of what every page
  // loads, for the release's new card and styles); measured at 11.5 KB
  calendar: 16_384,
  editor: 8192,
  // the fields every card's editor is built of: the schema's helpers, a list's row form, and the editors' English
  // (1.15: they left core, 4.3 KB). 9 KB since 2026-11-15 (1.22: a card's thresholds, #204, its state's colours, #196,
  // and a list's names, #200: measured at 8.3 KB)
  // 10 KB since 2026-11-23 (1.25: exact colours in every editor, #250, the horizontal cover's word, #244: measured at
  // 9.0 KB)
  // 11 KB since 2026-12-09 (1.28: the editors' words and helpers of the round: a row's values, a tile's icon at rest, a
  // unit of temperatures, an entity's picture, a room's sensor, the outside's): measured at 10.9 KB
  // 12 KB since 2026-12-13 (1.29: the To-do card's period and order, #357, the Light card's effects, Discussion #312,
  // the Room card's rows of your own, #353): measured at 11.1 KB
  fields: 12_288,
  // the editors of the cards every page carries: their forms, lists and defaults, fetched with the visual editor
  // (1.11: they left core, 6.3 KB). 14 KB since 1.18 (the TV remote's editor, #143, and the room's colour round, #137,
  // with the sliders' style on every editor that draws one): measured at 12.7 KB; 12 before. 15 KB since 2026-11-13
  // (1.20: every editor's Interactions section, #179, the vacuum's drive pad, #178, the rocker's style, #177): measured
  // at 14.1 KB. 16 KB since 2026-11-15 (1.22: two lines for a head's name, #191, a tile's readouts each with its name,
  // unit and decimals, #197, a list's names, #200): measured at 15.0 KB. 19 KB since 2026-11-19 (1.23: the Rounds
  // card's and the Compass card's editors, a card's own blur, the thermostat's focus, icons and readouts, a chart's
  // states): measured at 17.1 KB, the round's other new cards' editors to come. 20 KB since 2026-11-20 (the Heating
  // schedule's, the Thermostats card's and the Rooms card's editors, the numbers set in place): measured at 19.3 KB
  // 22 KB since 2026-11-23 (1.25: the chips' style and names, #241, the Rooms card's quick actions' taps, #239, the
  // Bars card's limits as text, #253, the Vehicle card's lists of its own controls and small icons, #248 #251): measured at
  // 21.4 KB. 26 KB since 2026-11-25 (1.26: the rows under six cards, discussion #262, the sheets' dial, #258, the
  // Remote card's controller, icons and apps by id, #255, the robot's map and presets, #265, the car's map, parts and
  // liquid, #256 #266, the Room lights card's rows and the greeting's parts, #260 #261, a round's gauge, #257):
  // measured at 25.4 KB
  // 32 KB since 2026-11-28 (1.27: the History bars editor out of the energy chunk and its range, #274 #279, 2.2 KB;
  // every device card's parts, keys and rounds and the Lock, Alarm and Media editors moved in, #284, 2.5 KB; the
  // fold, the head taken away, the reading's style, the tile's line, the stretch switch, the Waste and Room editors:
  // measured at 31.3 KB)
  // 35 KB since 2026-12-09 (1.28: the new fields of the Tile, Tiles, Entities, Template, Slider, Room, Rooms, Heading,
  // People, Items, Weather, Thermostat and Light editors): measured at 34.0 KB, after the judges' fixes
  // 36 KB since 2026-12-13 (1.29: the To-do card's period and order, #357, the Light card's effects, Discussion #312,
  // the Room card's Other devices and rows of your own, #353, the thermostats' windows, #354): measured at 35.1 KB
  forms: 36_864,
  // the fields the forms and the families' editors share (1.29): a chart's Chart section, an Energy date picker's key,
  // the media players' controls. Measured at 1.7 KB
  'shared-fields': 2048,
  // each family's editors (1.29: they left the families' chunks, which every page showing one of their cards fetched),
  // fetched the first time one of its cards is edited. Measured at 2.4 KB (the alerts'), 5.2 KB (the appliances'),
  // 1.4 KB (the automations'), 2.8 KB (the Chart card's), 2.0 KB (the devices'), 3.2 KB (the energy family's), 1.8 KB
  // (the Energy period and Energy usage cards'), 1.5 KB (the Items card's), 0.5 KB (the Now playing card's), 0.7 KB (the
  // weather cards') and 1.0 KB (the web page card's)
  'alerts-forms': 3072,
  'appliances-forms': 6144,
  'automations-forms': 2048,
  // 4 KB since 2026-12-24 (a chart's `show_values`, #399, and `scale`, #407, a field each): measured at 3.1 KB with
  // both
  'chart-card-forms': 4096,
  'devices-forms': 3072,
  'energy-forms': 4096,
  'energy-period-forms': 2048,
  'items-forms': 2048,
  'media-forms': 1024,
  'weather-forms': 1024,
  'web-forms': 2048,
  // 6 KB since 2026-11-13 (1.20: Ukrainian's words for a view's icon, #176, about 400 B; measured at 5.0 KB); 5 since
  // 2026-11-11 (1.19: Russian's, #167, about 800 B); 4 before
  'view-icons': 6144,
  // what a see-through card wears (1.15): its sheet and what writes its fills at its opacity
  glass: 4096,
  // what a card quiet out of reach wears (1.16): its sheet
  quiet: 4096,
  // colours worn as they are named (1.25, #250): Home Assistant's own value for each of its colour names and the family
  // a colour wears exactly, fetched by the first card that asks (or the house), and with the light card's colours.
  // Measured at 1.0 KB
  exact: 2048,
  // what reads a card's thresholds (1.22, #204): their values, the band a reading is in, the stretches a chart colours;
  // fetched by the first card that names one
  thresholds: 2048,
  // what 1.26 gave the Room lights card (#261): each light a list's row, what ends its head as it says; fetched by
  // the first card asked for either. Measured at 0.9 KB
  'lights-rows': 2048,
  // the Light card's effects (1.29, Discussion #312): chips or the running effect's dropdown; fetched by the first card
  // asked to show them. Measured at 1.1 KB
  'light-effects': 2048,
  // the To-do card's period and order (1.29, #357): what keeps the items due within a period and stands them in an
  // order; fetched by the first card asked for either. Measured at 0.8 KB
  'todo-arrange': 1024,
  // what 1.27 gave the Room card (#292): its readouts alone, the room's name over them, the readouts a person lists and
  // their sheet; fetched by the first room asked for any of it
  'room-strip': 2048,
  // the Room card's square (1.28, #343): its anatomy, its corner's and its reading's fit, and its sheet; fetched with
  // the quick actions by the first room asked for it
  // 3 KB since 2026-12-09 (1.28: both looks of the square, its picture's and its icon's, #343): measured at 2.4 KB
  'room-square': 3072,
  // what 1.28 gave the Room card (#319): the rows a person lists, in their order, its blinds' and its fans' among them;
  // fetched by the first room that lists its rows
  'room-rows': 2048,
  // what the greeting draws beyond its words (1.26, #260): its date and its weather as buttons, its quick actions'
  // line and their sheet; fetched by the first greeting that asks for any of it. Measured at 1.2 KB
  'hello-more': 2048,
  // the People card's compact row (1.29, #351): its faces across the card, their batteries' badges and its sheet;
  // fetched by the first card asked for it
  'people-compact': 2048,
  // a list folded behind its "N more" row (1.27, #290): what cuts it and draws the row that opens the rest; fetched by
  // the first card whose config asks for a fold, and with the chunks of the rows that fold
  fold: 1024,
  // the readings beside what a card already says (1.28: a list row's values, #302 #340; a heading's badges, #314; a
  // person's line, #303), their sheet and their English; fetched by the first card whose config asks for one, with
  // the thresholds' reader. Measured at 4.4 KB
  readings: 5120,
  // what draws a round's gauge (1.26, #257): the four styles' sheet, what a gauge reads and its range; fetched by the
  // first card whose rounds name one
  'round-gauge': 2048,
  // the controls that set a number in place (1.23, #218): a row's value between − and +, a figure typed, their sheet,
  // and a number's − and + on its tile (1.27, #297); fetched by the first card that asks for one. Measured at 3.2 KB
  'number-controls': 4096,
  // Home Assistant's own map on a plate of ours (1.26, #266): what makes it through its card helpers once the plate
  // has a box, fits it again as the plate's size settles and tells it the house and the page's mode; fetched by the
  // first Map card drawn as a map and the first Vehicle card asked for one (it left core). Measured at 0.8 KB
  'ha-map': 2048,
  // the slider styles (1.18, #144): the bar, the liquid and a tile's fill the ruler draws when asked, and their sheet
  'slider-styles': 4096,
  // the switch styles (1.20, #177): the wall rocker a tile draws in its switch's place when asked, what a tile's
  // entity makes of it (a cover’s travels) and its sheet; measured at 1.5 KB
  'switch-styles': 4096,
  // a compact tile's line of its own (1.27, Discussion #262): the tile as its own slider, the rounds at its end (its
  // entity's own controls among them) and its sheet; fetched by the first tile asked for either. Measured at 2.6 KB
  'tile-line': 4096,
  // a tile's level as its card holds it (1.27, #297): the one `Level` an entity that a compact tile's own slider and a
  // number's − and + on its tile both set; fetched with the first of the two
  'tile-level': 1024,
  // temperatures in a unit a person or a card chose (1.28, #316): `hass` as a view with every temperature in it, the
  // recorder asked and answered in it, a thermostat's steps in it; fetched as one is first chosen
  temperatures: 4096,
  // the page's background: the layer under a dashboard's view, its marks and its sheet. 4 KB since 2026-11-11 (1.19,
  // #155)
  background: 4096,
  // this device's sidebar beside the page (1.20, #173): what answers the menus' asks
  dock: 1024,
  // what Home Assistant's open dialogs paint (1.25, #242: `__fluvy.shell.dialogs()`), asked for in the console alone;
  // measured at 0.7 KB
  'shell-dialogs': 1024,
  // a list in groups (1.21, #189): the house's rooms and floors or a list's own sections under their labels, the
  // short names inside a group and the scenes as chips; fetched by the first Tiles or Scenes card asked for groups
  groups: 4096,
  // the icon set's own glyphs no page draws at once (1.29: 69 outlines, the 59 core held and the 10 the `icons` chunk
  // did), fetched the first time Home Assistant asks for one of them: measured at 9.0 KB
  'icons-rest': 10240,
  // the index of the icon set's other parts (1.23, #226) and the words its picker finds each glyph by (its 10
  // outlines in `icons-rest` since 1.29): measured at 2.3 KB
  icons: 4096,
  // the icon set's other parts (1.23, #226), each fetched the first time Home Assistant asks for one of its glyphs:
  // measured at 1.4 (appliances) to 3.6 KB (climate, 17 outlines)
  'icons-appliances': 4096,
  'icons-levels': 4096,
  'icons-energy': 4096,
  'icons-devices': 4096,
  'icons-climate': 4096,
  'icons-safety': 4096,
  'icons-outdoor': 4096,
  'icons-home': 4096,
  'icons-rooms': 4096,
  // the glyph sets a card draws by itself (1.23, #226): the rooms', which the Rooms and Thermostats cards draw (#225,
  // #230)
  'glyphs-rooms': 4096,
  // the air conditioner's and the heater's glyphs, which an Appliance card of those kinds draws (1.27, #278)
  'glyphs-climate': 4096,
  // the levels in Fluvy's icons (1.23, #226): what picks a battery's charge, a signal's bars, a valve open or shut, and
  // the twelve glyphs that say them
  levels: 2048,
  // what only the chunks fetched later share (1.20: it left core, 1.9 KB of what every page loads): the local dates
  // and the month grid, the ticker, a sheet's laid width, a name's plain letters, and since 1.21 a person's own
  // picture in a head's circle (the Thermostat card left core, and nothing every page runs reads one); measured at
  // 2.9 KB. 5 KB since 2026-11-25 (1.26: the row across that the Cover card and the details sheets share, #258, and
  // a config's own icon checked once, #255): measured at 4.6 KB
  // 6 KB since 2026-12-09 (1.28: a sheet opened across a phone, #304, and the inks of a value's words): measured at 5.0
  // KB
  shared: 6144,
  // what the pages share: the date picker, the time field, the dropdown; the Activity and History pages' period,
  // sources, layers, CSV and chrome's sheet. 12 KB since 1.10 (those left core, 2.3 KB; the sources in 1.13): 8 before
  pages: 12_288,
  activity: 32_768,
  history: 16_384,
  // our history in Home Assistant's details dialog (1.20, #162): the block, its readers and its English; measured at
  // 7.3 KB
  'details-history': 10_240,
  // 48 KB since 2026-11-15 (1.22: the cards' names and what each card is, #193, 3.6 to 4.4 KB a language: Russian and
  // Ukrainian, the longest, went 2.2 KB over 44); 44 KB since 2026-11-13 (1.20: Customise's words, #170, the details
  // sheets' and dialog's, #162, the drive pad's, the Expander's, the alerts' and the round's editor words, about 3 KB a
  // language: Russian, the longest, went 140 B over 40, and Ukrainian, #176, stands beside it); 40 KB since 2026-11-11
  // (1.19: Russian, #167, whose Cyrillic is two bytes a letter: its catalogue measured 35.9 KB, where no Latin one
  // passes 32); 32 KB since 2026-11-06 (1.16: a card's look when unavailable and its brightness while on, #126 #124,
  // the names' and roles' editor words, #125 #127, which commands ask first, unknown names said: Hungarian and Slovak,
  // the longest, went 64 B over 30); 30 KB since 2026-11-04 (the pet devices' words, #112, and the Vehicle card's, #84:
  // its states, its line, its controls and rows, its editor and the parts a car's entities play, 1.2 KB a language;
  // Hungarian, the longest, went over 28); 28 since 1.11 (the date picker's, the units', a row's real last change's,
  // the web page's and the Items card's words, the flights preset's among them: Japanese, the longest, went 320 B over
  // 24); 24 since 1.9 (the appliances' and the alerts' words), 20 in 1.8, 16 before. 52 KB since 2026-11-19 (1.23: the
  // Compass, Rounds, Rooms, Thermostats and Heating schedule cards' words and their editors', a card's own blur, the
  // thermostat's room first, a chart's states, the icons' levels: Russian, the longest, went 672 B over 48 with half of
  // them). 54 KB since 2026-11-25 (1.26: the robot's map and presets, the sheets' dial, the Remote card's controller,
  // a round's gauge, the Room lights card's rows, the greeting's parts, the car's map, parts and liquid: Russian, the
  // longest, measured at 53.3 KB)
  // 55 KB since 2026-11-28 (1.27: the words of the Waste collection and Stack cards, the reading's style, the fold,
  // the dialogs and the devices' sheets, a card as tall as its row, the History bars' ranges, a tyre's warning, about
  // 1.2 KB a language: Russian, the longest, measured at 54.4 KB, Ukrainian at 54.2 KB)
  // 56 KB since 2026-12-09 (1.28: the round's words, about 0.4 KB a language: Russian, the longest, went 462 B over 55,
  // and Ukrainian 124): measured at 55.5 KB. Every budget above was the whole catalogue's.
  // 1.29: a language in two parts (`packages/bundle/languages.mjs`). What a dashboard draws (`lang-ru`): Russian, the
  // longest, measured at 31.9 KB, Ukrainian at 31.7 KB
  lang: 33_792,
  // the words only the settings panel, the card editors and the pages of ours draw (`lang-ru-pages`), fetched the first
  // time one of them opens: Russian, the longest, measured at 23.5 KB, Ukrainian at 23.4 KB
  'lang-pages': 25_600,
  'rolldown-runtime': 2048,
  'loader.js': 4096,
};
const tag = args[args.indexOf('--tag') + 1];
const problems = [];
const problem = (text) => problems.push(text);

const rootManifest = await readJson(join(root, 'package.json'));
const { version } = rootManifest;
const META = ['license', 'author', 'homepage', 'repository', 'bugs', 'engines'];

for (const file of await workspaceManifests(root)) {
  const manifest = await readJson(file);
  const name = relative(root, file).replace(/\\/g, '/');
  if (manifest.version !== version) problem(`${name}: version ${manifest.version} ≠ ${version}`);
  for (const key of META) {
    const expected =
      key === 'repository' && file !== join(root, 'package.json')
        ? {
            ...rootManifest.repository,
            directory: relative(root, dirname(file)).replace(/\\/g, '/'),
          }
        : rootManifest[key];
    if (JSON.stringify(manifest[key]) !== JSON.stringify(expected))
      problem(`${name}: "${key}" differs from the root package.json`);
  }
}

/**
 * What a page fetches as it starts, before a card asks for anything (gzip): the entry, core, the chunks fetched at
 * start (`AT_START`) and what they import; a language other than English adds its catalogue. Said on every release
 * check, held to nothing yet (1.29: measured at 302.2 KB, 757 KB before the families waited to be asked for).
 */
const PAGE_AT_START = 310 * 1024;

const integration = join(root, 'custom_components', 'fluvy');
const haManifest = await readJson(join(integration, 'manifest.json'));
if (haManifest.version !== version)
  problem(`custom_components/fluvy/manifest.json: version ${haManifest.version} ≠ ${version}`);
if (args.includes('--tag') && tag !== `v${version}`) problem(`tag ${tag} ≠ v${version}`);

if (release) {
  const exists = async (path) =>
    stat(join(integration, path))
      .then(() => true)
      .catch(() => false);
  for (const path of [
    'frontend/fluvy.js',
    'frontend/loader.js',
    'frontend/manifest.json',
    // every face the build ships, under the name the entry asks for (`packages/bundle/scripts/fonts.mjs`), and the
    // licence that goes with them
    ...[...Object.values(builtNames()), LICENCE].map((file) => `frontend/fonts/${file}`),
    'themes/fluvy.yaml',
    'brand/icon.png',
    'brand/icon@2x.png',
  ])
    if (!(await exists(path)))
      problem(`custom_components/fluvy/${path} is missing (run pnpm build)`);
  if (await exists('frontend/manifest.json')) {
    const built = await readJson(join(integration, 'frontend', 'manifest.json'));
    if (built.version !== version)
      problem(`frontend/manifest.json: version ${built.version} ≠ ${version}`);
    if (!/^[0-9a-f]{8}$/.test(built.build ?? '')) problem('frontend/manifest.json: no build stamp');
    // every script under its budget (gzip): what a page pays for what it opens. A chunk is named before its
    // eight-character hash (`chunks/strategy-6-wdQvpS.js` → `strategy`; a language's two parts are `lang` and
    // `lang-pages`); the fonts are not scripts and have no budget here
    for (const [file, { gzip }] of Object.entries(built.files ?? {})) {
      if (!/^(fluvy\.js|loader\.js|chunks\/.+\.js)$/.test(file)) continue;
      const name = file.replace(/^chunks\//, '').replace(/-[\w-]{8}\.js$/, '');
      const language =
        name.startsWith('lang-') && (name.endsWith('-pages') ? 'lang-pages' : 'lang');
      const budget = BUDGETS[language || name];
      if (budget === undefined)
        problem(`${file}: no budget for this chunk (tools/release/check.mjs)`);
      else if (gzip > budget) problem(`${file}: ${gzip} B gzip over its budget of ${budget} B`);
    }
    const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
    const atStart = [...(await startFiles(join(integration, 'frontend')))];
    const pageAtStart = atStart.reduce((sum, file) => sum + (built.files[file]?.gzip ?? 0), 0);
    const [language, words] = Object.entries(built.files)
      .filter(([file]) => /^chunks\/lang-/.test(file))
      .map(([file, { gzip }]) => [file.replace(/^chunks\/lang-(.+)-[\w-]{8}\.js$/, '$1'), gzip])
      .reduce((most, next) => (next[1] > most[1] ? next : most), ['en', 0]);
    console.log(
      `· a page as it starts: ${kb(pageAtStart)} gzip in ${atStart.length} files, ${kb(pageAtStart + words)} in ${language} (budget ${kb(PAGE_AT_START)}, not held yet)`,
    );
  }
  // what Home Assistant sends in a file's place: every text file over 1 KB has its sidecars, and each holds exactly its
  // file's bytes (a stale one would be served for it)
  const frontend = join(integration, 'frontend');
  const shipped = (
    await readdir(frontend, { recursive: true, withFileTypes: true }).catch(() => [])
  )
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
  const present = new Set(shipped);
  for (const path of shipped) {
    const file = relative(root, path);
    const suffix = SIDECARS.find((ending) => path.endsWith(ending));
    if (suffix) {
      const source = path.slice(0, -suffix.length);
      if (!present.has(source) || !travelsCompressed(source, (await stat(source)).size))
        problem(`${file}: a compressed sidecar of nothing the build compresses`);
      else if (!holds(suffix, await readFile(path), await readFile(source)))
        problem(`${file}: does not hold its file's bytes (it would be served in their place)`);
    } else if (travelsCompressed(path, (await stat(path)).size))
      for (const ending of SIDECARS)
        if (!present.has(`${path}${ending}`))
          problem(`${file}: no ${ending} beside it (run pnpm build)`);
  }
}

if (problems.length > 0) {
  for (const text of problems) console.error(`✗ ${text}`);
  process.exit(1);
}
console.log(
  `✓ Fluvy ${version}: versions and metadata agree${release ? ', the integration folder is complete' : ''}`,
);
