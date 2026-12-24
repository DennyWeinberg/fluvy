# Fluvy — visual language (Linen, v1 draft)

Single source of the rules every sheet is judged against. Numbers are CSS px. Everything sits on a 4 px grid at DPR 1/2/3
(`tools/render/measure.mjs` enforces it, plus control heights, icon boxes, touch targets, baselines, text-in-box, **containment** — no painted box outside its padded ancestor, no unpainted box outside its parent, nothing outside the frame — **pill sides** — badge/chip width − text ∈ [28, 31] — and the rules of text and targets: **overlap** (no word drawn under a control it is not inside, nor over another word in a value row, a readout or a tile's foot), **collision** (no two words laid over each other anywhere else), **midword** (no word broken across two lines, no figure parted from its unit), **cut-figure** and **cut-word** (no figure, and no word but a name's, ending in an ellipsis or a clamp; a `title`
excuses a name's words only — a figure cut behind a tooltip is still cut, and a state or status line is never a name), **pill-cut** (a content-sized pill holds its content, a name included), **clipped** (no line cut by a box with no ellipsis to say so), **raw-key** (no catalogue key on screen) and **head-target** (a head's button keeps a free 44 × 44 beside the controls raised over it); independent review reports were kept for every round; the approved renders are in `design/approved/`).

## Quality bar (the quality checklist, 2026-09-18)

Every screen — our cards and every Home Assistant page under the theme — is judged against these before anything else. When one instance of a flaw is fixed, the same class is hunted everywhere.

1. **One scroll.** A page never scrolls inside a scrolling page. The frame declares its 16 px margins through HA's safe-area insets, so pages sized from the viewport fit it.
2. **Our forms.** Fields, pickers, menus, switches, checks, radios, sliders and code editors speak the cards' idiom (see Form controls); no Material underline, no square field, no system scrollbar inside menus and picker lists.
3. **Aligned text.** Readout rows centred; labels and values on shared baselines; nothing drifts to the left of its column.
4. **Uniform spacing.** One rhythm between siblings (4 px grid; 8 / 12 / 16 / 24 steps); no two fields touching, no uneven gaps in a stack.
5. **Chip rows fill.** A horizontal row of chips or options occupies its row — equal widths or distributed — and leaves no empty tail. (A scrolling strip that overflows on purpose, such as view tabs, is exempt.)
6. **Text stays inside.** Ellipsis for names, wrap for prose; values never ellipsise, never overflow or clip. Japanese prose wraps between its phrases, never inside a word (スケジュールを / 追加, not 追 / 加): `word-break: auto-phrase` on every Fluvy element whose language is Japanese (Home Assistant writes its language on `<html>`), where the browser knows the phrases (Chromium 119+); every other language wraps as it did, Chinese between any two characters, as it is set. Simplified Chinese draws its Han in a Simplified face (PingFang SC, Microsoft YaHei, Noto Sans SC), named before the system's own on every Fluvy element whose language is `zh-Hans`, and Traditional Chinese in a Traditional one in Taiwan's forms (PingFang TC, Microsoft JhengHei, Noto Sans TC) where it is `zh-Hant`; their Latin letters and figures stay Inter's.
7. **Clean motion.** Short, purposeful transitions (transform and opacity only), no jank, nothing replayed on a view change.
8. **Pixel alignment.** Edges, centres and baselines line up to the pixel across a row and down a column.

Code follows the same bar: clean, ordered, reusable, one place per concern. A page never shows a key: a word a lazy
family owns ships with that family's chunk and is said only where that chunk has registered it
(`packages/bundle/src/english.test.ts`; `finish.mjs` refuses a build whose every-page code carries one).

## Surfaces

| Surface | Size / geometry | Notes |
| --- | --- | --- |
| Card | radius 20, padding 20, content column 320 in a 360 card | hairline `inset 0 0 0 1px border`; no resting shadow |
| Compact card | padding 16, rounds 44 | mini media rows, compact climate row, counter row |
| Player card | 48 rounds throughout (transport and the head's round on the 80 art: power for a player that can be switched on or off, else "…") | the one card where the header round is 48, so it centres on the art on the grid; the head keeps one trailing round — two beside the art would leave a title 104 px in a phone's column — and the dialog stays a tap on the head — the art and its words, one button — or a still press on it away; a column that would leave the words under 96 beside the art and the round lets the art go, and the head is then its three lines' 64, the round centred on them (1.22, #191: a width's layout, never what is playing). The line under the title is the player's (who made it; at rest its state and when it last played) unless the person writes their own (`secondary`, 1.13, #101: words, a template, an entity's state with its unit), in every variant, the mini row's too, a name's words that may end in an ellipsis; out of reach it says why whatever was asked. A television that is on and plays nothing Home Assistant names is titled by its app, else its input, else its name, and its line never repeats the title |
| Tile | 172 × 168, padding 16, radius 16 | two per row: 172 + 16 + 172 on the phone (`.fv-grid2`), 152 + 8 + 152 on the desktop, 208 + 8 + 208 on the wall; the foot slot is 40: a 44 ruler hit band drawn 4 up, or two xs readouts |
| Tile · compact | 76 tall, padding 16, radius 16 — the scene tile's geometry: 44 icon, 12 gap, name 15/600 over state 13/500 (36 block centred on the icon); with `name_lines: 2` (1.13, #100) the name takes two balanced lines where one would end in an ellipsis, an ellipsis only past the second, and the tile is 88 (96 inside a card) whatever its name says, so a row stays level | the whole tile is the button — tap toggles what toggles (opens what does not), hold 500 ms opens the details; no switch: the tone fill says "on" (asked for a wall rocker, its plate stands at the row's end and a tap opens the details: § Rocker); a small tile says "Unavailable" without the time |
| Tile · mini | 108 tall, padding 12, radius 16: 44 icon, 8 gap, name 13/600 over state 12/500, centred; 124 with the name in two lines (`name_lines: 2`), the circles of a row level | same behaviour; three or four per row |
| Tiles group | `.fv-tiles`: compact or mini tiles 8 px apart, or large ones (icon circle + switch, ruler or readouts) at the section's gaps; 2 / 3 / 4 per row or `auto` (148 / 84 minimum) | one card, the Mushroom-style pairs and threes; grouped and lone tiles are the same tile. A compact tile under 128 gives its name the icon's room, so buttons people reach for on a phone are large |
| Sheet | 392 wide, padding 16, content 360, radius 24 top | grabber, title/sub + close or switch; in a modal dialog on a phone (every sheet of ours, one frame, `sheetDialog`: a scrim of the darkest neutral at 48 % a finger moves nothing under, the sheet rising from the foot and scrolling alone; 1.21, #190: one rule, `sheetInsets`) its foot keeps the system's bar under its last control (Home Assistant's `--safe-area-inset-bottom`, the Companion app's, else the browser's; 16 at least) and a tall one stops 24 under the top, or under the status bar where it takes more, so there is scrim to tap and its body scrolls — both in the screen's pixels, whatever size the sheet reads at |
| Phone frame | 392, side padding 16, content 360 | status bar, hello, room chips, sections, bottom nav 60 |
| Unavailable | dashed 1 px outline, page fill, neutral ink | card, tile, stat tile, icon ring **and** badge all dashed; value "—", the word "Unavailable" stays — a compact row, which has no second line for the word, says it as its value ("Unavailable", "Unknown", "Not found"; the dash only where the word would not leave the name its room); an entity that is not there draws the `ban` glyph, never a kind's |

**A tile is a button laid over it (1.9).** Every tile's surface taps and holds through one button laid over it
(`pressCover`), last of its parts; a large tile's switch, its circle-switch and its ruler are raised over that button,
beside it, and keep their own taps (never a switch inside a button). The keyboard reaches a tile as one stop: Enter
taps, Shift+F10 or the menu key holds. The same button is a room's photo and row, and a greeting's words. A tile is a
button only where it has something to run (1.10): a compact or mini tile whose tap and hold both do nothing (`none`,
or more-info and a toggle with no entity, as the template card's tile of nothing) draws no button, as a large tile
already did. Its switch, its circle-switch and its ruler say what the entity is; its fill what the tile shows
(`look`): the two are one on every tile but the template card's, whose fill is `active`'s. A stat tile is one too
(1.11, #71): its tap opens its entity's details (more-info: Home Assistant's dialog, with the history) or runs its own
`tap_action`, its hold only where it asks for one (`hold_action`, nothing by default), read as what it says ("Output ·
3.2 kW"); it gives under the finger and takes the hairline under the pointer as a tile does (`fv-tile--tap`). A stat
tile that cannot be read, or whose tap and hold are both `none`, stays a still surface.

**An unavailable tile keeps its size (the owner's rule, 1.9).** Unavailable, unknown or missing, a tile draws the live
tile's own anatomy in every size — the circle (the ban glyph, the off skin), the name, the state line ("Unavailable ·
2 h ago"), its readings as dashes, its switch there and still, its ruler at rest — so a large one never stands shorter
than its neighbours. Only the colours change.

**An unavailable card keeps its configured size (1.9, the owner's rule).** Unavailable, unknown or missing — a device
offline, a sensor with no reading, an entity taken out of the house — a card draws the same anatomy at the same size
as it does live, for the same config and the same column: the circle (the dashed ring, the `ban` glyph where the
entity is not there), the name, the state line ("Unavailable · 2 h ago"), every readout's slot with "—", every control
where it stands, disabled. Only the colours change. A grid of tiles stays a grid whatever state a device is in; a card
never falls back to one quiet line, never hides a row, a chart, a stepper or a set of modes because its entity cannot
be read, and its `layoutHeight` and `getCardSize` never depend on the state (the automatic dashboard lays columns out
before anything is read). What Home Assistant still writes for an unreachable entity — its name, icon, unit, class,
features and its capabilities: a thermostat's modes and range, a fan's presets, a light's colour modes and effects, a
select's options — fills the slots it can; a slot whose content is the state's own (a temperature now, a brightness, a
position, a forecast) keeps its place with "—" or at rest. A list keeps an unreachable row as a row, in its order.
- **The guard.** `tools/render/interactions-unavailable.mjs` mounts every card of the catalogue twice side by side, in
  every variant its editor offers, at 152 and 172 (half a section) or 211, 266 and 360, from its stub and from a
  fuller playground frame where the stub is thin, the second twin with every entity it reads unavailable, unknown and
  missing as Home Assistant writes them (`@fluvy/demo-home/out-of-reach`); the twins may differ by 0.5 px at most, say
  the same `getCardSize`, and the broken one stays within 8 of `layoutHeight` where the live one does.
  `unavailable.test.ts` holds the anatomy itself: the card's root and its parts, in order, are the live card's. The
  playground's `unavailable` sheet shows the owner's four large tiles with the printer gone, then each family live
  and out of reach.
- **Missing: as the page last read it.** An entity that is not in the house at all — its integration not set up yet
  after a restart, a YAML entity reloading, an id renamed — has no capabilities to read. A card draws it from what this
  page last read of it: its name, unit, device and state class, features and capabilities (`resolveEntity` keeps
  them; never its icon or picture, which the `ban` glyph replaces, nor its state's own attributes). One this page has
  never read is drawn from its config and its domain (below). Never one quiet line.
- **Never read.** An entity the page has never read (missing since it opened: an integration still starting, an id
  renamed) says nothing of what it could do: its card draws its domain's usual parts, the ones its `layoutHeight`
  declares where the house is not there to say — a fan's speed with its stepper, its ruler, Oscillate and Direction; a
  cover's position ruler and Open · Stop · Close; a robot's Start · Stop · Return to dock and its battery (a mower's
  Start and Return to dock) — every control disabled and every value "—", as a thermostat draws its configured modes or
  Off · Heat · Cool (`drawnAs`); a robot's configured readouts with "—". One read before it went missing keeps what Home
  Assistant last wrote of it. `interactions-unavailable.mjs --states never` holds the card to that declared height.
- **Controls out of reach.** Every control stays where it stands and takes no tap: a ruler, a dial and a stepper
  disabled at rest; a switch disabled, faded as a stepper is (§ Controls); an option tile or a chip in the dashed skin
  (`unavailable`), so it does not vanish into the card's page fill — the thermostat's modes, presets and fan speeds, the
  alarm's modes, a select's options, the cover's commands and favourites; a lock's latch and a room's own button
  disabled. A card out of reach wears the dashed card itself (`is-off`): the thermostat, the lock and the alarm now as
  the fan, the cover and the robot.
- **No line more.** A row or a field says why it cannot be read on a line it has live: a list row's second line, a
  field's line under its name in the area's place. A field with no such line says it in its control — "—" in a
  number, the word in an empty text field — never on a line it does not have (a list out of reach keeps its size).
- **A scene out of reach** is the scene's own tile (76, its name in two lines in a grid) in the off skin: the dashed
  hairline on the page fill, the `ban` circle, "Unavailable" or "Not found"; a tap opens its details.

**Dashed, or quiet out of reach (1.16, #126).** Dashed is the default, the house's until it chooses and each card's
(`unavailable`), because out of reach is a state worth seeing: the dashed hairline on the page's fill, the faded words
and the ban glyph say at a glance that a device has gone where an off one is resting, and a dashboard must not change
on upgrade. `quiet` is for a home where a device dropping out now and then is noise: the card or the tile draws as it
does while off — its surface, its own glyph in its resting circle, its words, its switch and its controls at full
strength — and keeps everything that is true: its words ("Unavailable"), "—" for every value it cannot know, every
control still and `aria-disabled`, its anatomy and its size. Only the look of being out of reach goes. It is a sheet of
its own (`ui/styles/quiet.css`, fetched with the first quiet card): each rule answers a rule of the dashed skin at that
rule's own specificity (its mark weighs nothing) and gives back paint alone, never layout, on what carries the mark
`data-unavailable="quiet"` — a card's root, or each tile of a group whose tiles say their own. An entity gone from the
house keeps the ban glyph, quiet too: it has no kind to borrow one from.

**What a chart, a figure and a reading keep out of reach (1.9, the sensors and the energy cards).** A chart keeps
the window it had, in the off ink: a sensor's curve, its axis and its minimum · maximum · average, a gauge's ring and
its row, a day's bars, the history bars — history is the past and stays; only the reading now is "—" (the sensor's
bubble at "now" says it). A sensor that is not there at all is read as the recorder keeps it
(`recorder/get_statistics_metadata`: its unit, a sum that counts or a mean that measures), so its bars and its day
are drawn as they were; what the recorder knows nothing of says so in the chart's place. Where a layout is decided
by figures, a figure that cannot be read is laid out as the widest the card still reads, else as a stand-in of its
kind: stat tiles a row as "88.8 kWh" takes, the signed gauge's ring for the ends a 5 kW connection takes ("5 kW out")
— never as the dash, which is narrower than any figure. A row keeps the second figure it last showed (the batteries'
"Full in —"); a meter's row keeps its bar, empty, and its line, the state in it, and a stacked row with no line of
its own says its state beside the dash ("— Unavailable"). A two-way source the balance cannot read at all is listed
once, among what comes in (its way is not known). The weather keeps its hero's line ("Feels — · Wind —"), its hours
and its days ahead with nothing forecast in them (no glyph, "—"). A word in a figure's slot is the short one: a
badge, the weather's condition, a meter's dash say "Not found" where the line says "Entity not found". A name that is
only an id's (a sankey device, a sensor among several) takes no more room than the live name would: the device's
takes its figure's room in its legend's fold and ends in an ellipsis inside its column, the sensor's is the last word
of its id ("…_humidity" is "Humidity").
The score keeps its low-carbon ring while the CO₂ signal is out of reach.

- **A card that hides itself** (a list asked to hide while empty, the alerts while all is clear) does it as Home
  Assistant's own updates and repairs cards: the `hidden` attribute, `card-visibility-changed` whichever way it goes,
  and it stays connected (`connectedWhileHidden`) so it can come back on its own. A stack or any other wrapper loses
  it too (`:host([hidden])`). In the editor's preview it is never hidden: a card nobody can see cannot be edited.
  `selfHide`.

## See-through cards (1.15, #121)

A card's surface may be less than solid: its own `card_opacity`, else the house's (*Appearance › Cards*), else 100.
At 100 nothing of it is on the card; under it the card is one material at that opacity, the view's background showing
through, blurred by default.

- **See-through** — the card's own colours, each at the card's opacity: the card, its off and unavailable fill (the
  page's), a `card_color` wash, a lit light card's wash, a resting `tint: always` wash; a tile that is a card of its
  own; the wells inside (the page's fill, the sunken page, the wash's deeper step) and what is painted to look like the
  card (an icon circle washed into it, the dial's disc, a knob's halo). Wells on a see-through card are a second layer
  of the same material: they read a step denser, as they read a step deeper on a solid one.
- **Solid** — what says a state in its colour (a lit tile, a light card lit whole: the light's colour is the
  information, and over a blue picture it would turn another), what a finger holds (a switch's thumb, a knob: see-through,
  a thumb takes its lit track's colour and vanishes at 0), what sits on a picture (a room's name pill and quick actions
  on its photo) and what lies over the card (sheets, the keypad, menus, dialogs, a chart's bubble; a sheet and a dialog
  see-through only as the house's see-through dialogs make them, below). Their colours are the card's own as they were
  (`--fv-solid-…`, written beside the see-through ones).
- **A knob's halo** stays the card's material: at 50 % it reads as a soft frosted ring that still cuts the tick or the
  line under it; transparent, the arc's ticks would touch the knob.
- **Quiet inks** go towards the main ink as the background comes through: the secondary, the disabled and the
  unavailable ink keep all of their own colour solid and none from 50 % down, where they are the main ink (between,
  in proportion). Measured over the issue's blue and a busy picture, light and dark, blur on and off, against the
  worst pixel behind each word: at 80 % and 50 % every quiet word reads at 3.3:1 or more (it was 1.0:1 at 50 % on
  the blue). A ruler's and a dial's resting ticks go the same way at the card's own pace (half their colour at 50 %):
  they keep about the contrast they have on a solid card and stay under the lit ticks, whose tone the background takes
  down too; at the words' pace they outweighed them. Below about 35 % what reads is the background's to say: dark
  words need a light picture and light words a dark one, the main ink included.
- **The blur** (16 px) is on each outermost surface itself: a layer beneath its content would see the card alone, for
  the card's entrance holds an opacity that cuts it off from the page (a Backdrop Root). What opens from a card lives
  in the top layer (menus, sheets, the keypad), so a blurred card still leaves it the page. A wall tablet that scrolls
  slowly is better without it; the cards stay see-through.
- **At 0 %** a card is clear (1.23, #213): the house's blur leaves it, for a frosted pane is a fill of its own, and a
  card a person set to none must show none. What stays is what draws on it: its words and circles, its hairline (a
  card without its border, nothing round it), and the solid parts above (a lit tile stays the light's colour). A card
  may ask its own blur over the house's (`card_blur`): off at any opacity, or on at 0 % for a pane of frost with no
  tint of its own. A card held by another's surface (an Expander's, a Swipe's, a Stack's, the sidebar's) never blurs
  itself: the holder does, at its own opacity. A device in Lite blurs nothing, whatever a card asks.
- **Never see-through**: Fluvy's own pages (Activity, History, the panel), the screensaver's clock and the dashboard's
  own on the page — the greeting, a heading, the chips card's tabs (1.16: controls on the page, with no surface or
  card colour of their own; a pill under the finger stays solid, as on a see-through card). Home Assistant's cards
  follow the theme's `ha-card-background`.

What a see-through card wears (its sheet's writer and its rules) is fetched by the first card under 100 %: a house of
solid cards never pays for it, and a house under 100 fetches it as the page starts. A see-through card's first frame
waits for it (1.16): on a cold load it is drawn see-through from the start, never solid a moment before.

## As tall as its row (1.27, #276)

In a section of Home Assistant's grid a row is as tall as its tallest card; a shorter card beside it leaves a ragged
foot, which on a wall reads as a mistake. A card that asks (`stretch`, its own, else the house's *Appearance › Cards*;
off, so a dashboard looks as it did) is as tall as its row:

- **The surface reaches the row's foot**, level with the tallest card, its corners and hairline whole; a cell of fixed
  rows (the Layout tab) is filled the same way. Never shorter than what the card holds: a cell too small leaves the
  card as tall as it is, as before.
- **A part that can take the room takes it**: the Chart card's plot (drawn to its new height in whole fours, its
  `plot_height` the least), the Map card's map, the Camera card's picture and the Cameras card's (the rows of tiles
  share it, each picture its tile's share), the Web card's page, the Room card's photo, the Swipe card's pages (their
  marks at its foot). What sits on a picture keeps its corner (Live, the clock, the rounds); what is centred on it (an
  off camera's glyph, a page's waiting words) stays centred, on the 4 grid.
- **Else the card composes the room, never a block left empty at its foot** (the 1.27 review): the head stays at the
  top, level with the heads beside it, with what is joined to it (a period's chips); what it holds under the head
  stands as one group in the middle of the room below, its own rhythm kept (a dial, a diagram and its figures, a gauge,
  a dial over its modes), so the cards of a row share a head line and a middle. A card that holds nothing but a list
  (its rows, its tiles, its inputs: Entities, Rooms, Thermostats, Automations, Updates, Items, Bars, Helpers) reads
  from its head down: its rows stay right under the head and the room is at its foot. A card with no head first is
  centred whole: a line, readouts, a clock, a card whose parts a person ordered with its head among them. A tile keeps
  its icon and its words at its top, where its neighbours' stand, and lays its foot at its foot (its slider, its
  readings, its line); a mini tile is centred; a one-line tile keeps its row in the middle, as it always draws it. A
  Stack's cards are its group, in the middle under its head. Where the cell fits the card, nothing moves: the room
  is shared by two spacers that are then nothing, and the parts keep their own heights and margins as the page lays
  them out.
  The runner-up, kept for the record: the card's figure in the middle and what follows it (its figures, its keys) at
  its foot, so feet stand level as heads do; it pulls a diagram from its own figures and a chart from its axis, and
  needs each card to name its figure, where one rule serves every card.
- **Never a ratchet**: the part's own height is what the card asks of its row; what it draws in the room never makes the
  row taller, so a row that shrinks takes its cards down with it.
- **Only in a section**: a masonry or panel view, a stack, an Expander's or a Swipe's card and the columns of a view
  are left as they are, and a card with no surface of its own (a heading, the greeting) has nothing to stretch.
- **A height chosen in the editor** (the owner's, 1.27): one choice, *Height*, with the card's look in every editor
  (beside *Exact colours*), its words under it saying it acts in a sections view: *Its own* (the default, nothing
  written), *As tall as its row* (`stretch: true`) or a number of the grid's rows. A number is Home Assistant's own
  `grid_options.rows` (what its Layout tab writes, its columns kept, its older `layout_options` moved into it as that tab
  moves them) with `stretch: true`, so the card is exactly that many rows and composes them as a stretched card composes
  its row; one mechanism, nothing new for a card to read. The choice offers only the rows that hold the card whole, read
  from its height as the automatic dashboard counts it (its config, and what the house adds to it: a thermostat's
  presets and fan speeds), from the least up to 12 (the least and three more for a card taller than that), each with
  its height in the theme's grid beside it ("4 rows · 272 px": 56 a row and Fluvy's 16 between two, Home Assistant's 8
  without the theme); rows a config already gives the card are offered whatever they are. Written by hand without
  `stretch`, rows read as *Its own* and draw the card as tall as it is in them, as before; where the house stretches
  every card, *Its own* is said `stretch: false`.

## See-through dialogs (1.27, #289)

A house whose cards are see-through may ask the same of what opens over them (*Appearance › Cards › See-through
dialogs*, off until chosen): Home Assistant's dialogs and bottom sheets, and Fluvy's own sheets (a device's details,
the alerts', the cameras', the keypad, Customise's options…). It acts only where the look covers the app and the
cards are under 100 %; anywhere else, and off, every dialog is solid as before.

- **The material** — each surface's own colour as when solid (Home Assistant's the lifted card in dark, a sheet of
  ours the card's) at the cards' opacity, what lies behind blurred by the cards' 16 px, closed by the hairline of what
  opens from a card (a sheet keeps its hairline whatever the cards' border, as before). Its fields, keys, wells and the
  dial's disc stay solid on it: at 75 % a well's own layer would read 94 % dense anyway, and what a finger holds or
  reads is its colour whole.
- **The floor: 75 %.** A dialog holds forms and long text over anything: under the cards' opacity it never goes below
  75 %. Measured over a bright photograph (snow under a white sky), a dark one (a city at night) and a white kitchen,
  each under the dialog's scrim, every palette in both modes, against the 1st percentile and the worst pixel behind
  the words: at 75 % the main ink reads at 7.4:1 or more (AAA) and the secondary at 4.86:1 or more (AA), blurred or
  not; at 70 % the main ink falls to 6.6:1. That holds because its **quiet words** go towards the main ink as a
  see-through card's do (half way at 75 %, a fifth at 90 %): left as they are, the secondary ink read 3.05:1 at 75 %
  and still under 4.5:1 at 90 %. Home Assistant's own secondary text (`--secondary-text-color`, a dialog header's
  subtitle) is taken the same way inside its dialog; a sheet of ours takes its own where the browser answers a style
  query (Chrome, Edge, Safari, the companion apps) and keeps them as they are elsewhere.
- **Lite** blurs nothing behind a dialog, as behind a card; the floor holds its words at the same contrast against the
  worst pixel, and what shows through is sharper.
- **Never empty (#242).** Home Assistant's surface keeps the look's plain colour under it as a base: the see-through
  surface is written over it as figures (`rgb(40 36 29 / 75%)`, never a variable that could fail to resolve), only in a
  browser that blurs what lies behind and mixes colours, and only once the see-through cards' chunk that draws it has
  landed (a house of see-through cards fetches it anyway); anywhere else the solid base is what paints, and a value
  under the floor or that is not figures draws the base alone. Fluvy's sheets mix their own colour with the opacity
  the look says on the page's root, its fallback the colour whole.
- **A dialog fades by its scrim, a sheet by itself.** A dialog that faded whole would hold an opacity that cuts the
  sheet inside it off from the page it blurs (a Backdrop Root): the scrim fades by its colour, and the sheet rises and
  fades on its own.

## Header pattern (every card except the weather hero)

44 icon circle (20 glyph) · title 16/600 · sub 13/500 secondary · trailing = **one** of: 28 badge (state, content-sized: 14 px sides, text + 28 → 4-grid, tabular numerals), 48×28 switch, 44 round ("…", map, add).
Sub = context or time (`Living room · 46 % RH`, `21:40 by Marta`). Badge = state, once. Never repeat the state in sub + badge + row.
In a narrow column the head is fitted by measure (`HeadFit`), and what gives way has an order: a badge (its state is in the body too), the sub's trailing segments, then the icon circle. **A control never gives way**: a switch stays at every width — two lamps on a phone's line (172 each) read "name · switch" over their ruler.
**A badge the body does not repeat steps down (1.21, #185).** The thermostat's badge says what the device is doing (Heating, Idle, Preheating), and nothing under it says so again: where it cannot stand beside the name and the line, it leads the line instead ("Heating · 46 % RH", "Idle" alone in half a section), the rest of the line giving way after it, and the head is 44 either way. The word is Home Assistant's own for the action where Fluvy speaks the page's language (the integration's, where it has one), Fluvy's otherwise, and Fluvy's too where Home Assistant's is too long for the line even alone. It wears its action's tone, never its mode's: heating, preheating and defrosting the heat's, cooling the cool's, drying the dry's, the fan its own, humidifying the water's, idle and off neutral — "Idle" in the heating tone read as heating. The circle, the dial and the ruler keep the mode's.
**So does a device's state (1.22, #196).** The Lock, Cover (a blind, a garage, a gate, a valve), Alarm and Vacuum cards' badge says the state, and nothing under it says it in words — the slide's side, an arrow disabled, the modes' glyphs, the commands — so in half a section, or a long name in a narrow column, the state was said nowhere. Their badge is a lead (`HeadFit`'s `badge.lead`): where it gives way it leads the line, the line's own words after it, then its shorter forms, then the word alone ("Unlocked · 21:40 by Marta", "Unlocked · 21:40", "Unlocked"); a line of the person's own that says the word already (`subtitle`) is left as it is. A lead in a warning or a danger (unlocked, jammed, triggered, a robot's error) is in its tone's ink (`warned()`, the head's, which the thermostat's battery and window use too: each lead its own tone, the dot before one its own); any other in the line's. The head stays 44. On E-ink, where a colour cannot say it, the word does.

**The head is the card's button (1.9, #42).** Where a card has a tap (`tap_action`, more-info by default), the whole
head row answers it: the circle, the name, the line under it, the room up to what trails them, and a passive badge.
A still press of 500 ms anywhere on it is the hold. The title is the button (`head()`: `<h3><button class="fv-card__tap">
Name</button></h3>`), its overlay (`::after`) stretched over the row: the name it reads is its own words, it is one tab
stop, and the keyboard's focus ring goes round the whole row (radius 12). Enter and Space tap; Shift+F10 or the menu
key hold.
- **A control in the head keeps its own tap**, beside the button and raised over it, never inside it (the room
  lights' rule): the switch, a round ("…", map, add), a readout that is a button. A near miss on a control's own
  44 is the control's. The body keeps its own controls, so a slide is never a tap.
- **Pressed**, the circle gives under the finger (`scale` 0.94 — the individual property, so it composes with a
  spinning fan's `rotate`) and the words dim to 0.7, as a row does; under a pointer the circle rises 1.06, as the
  circle that was the button did. The overlay itself never shrinks.
- **A press that travels is not a tap:** a mouse or a pen that moves more than 8 px between down and up (a drag, a
  selection) runs nothing; a finger's pan is the browser's to cancel. A keyboard's click is never swallowed.
- **A head with nothing to run is no button**: `none`, or more-info and toggle with no entity to act on (a card of
  many has no details of its own) — no tab stop, no pointer, no hover, the plain heading.
- **A head taken away (1.27, #283):** a card of many whose head holds only its circle, its name and its count
  (Entities, Bars, Helpers, Actions, Updates, Openings, Items, Appliances, Alerts' rows, Thermostats, Rounds) draws
  none with `show_head: false`, as a head left with nothing in it draws none: its first part at the card's 20, its name
  read aloud alone, its height without the head and the gap under it. A head that holds a control (a "+", a round, the
  room's switch) or a reading said nowhere else (a total, a device's state) is never offered it; but the People card's
  (1.29, #351), whose count its faces' dots say and whose round to the map goes with it, each face's details holding
  its person's map. What the head answered goes to the rows that open their details where they name none (Entities,
  Bars, Openings, Thermostats, People's faces, as the Alerts card's rows take it); where every row answers its own (a
  helper's control, an action that runs, an update to install, an item's sheet, an appliance's, a round's own tap),
  the card's own taps leave its editor with the head.
- **The circle may give way; the tap never does.** The fitting order is unchanged (badge, the sub's trailing segments,
  the circle), but the circle now goes only where its room makes the name whole, or where the name would otherwise
  end before it had begun (under 96, a row's rule) — a circle that would leave the name cut anyway stays, the name
  taking its ellipsis, read whole on hover (the button's `title`). `show_icon` on every head card: `auto` (this rule —
  the updates', the helpers' and the timer's heads are fitted since 1.9, as every head, the timer's badge going under
  300 as before), `always` (the circle stays while the name keeps its floor — two letters and the ellipsis, 40, or the
  whole of a shorter name — beside it and what trails it: where the full circle would leave less, the head's smaller
  one, a compact row's 40 with a 16 glyph; where not even that, none, as `auto` — a name never vanishes, never a stump:
  beside a switch the smaller circle shows from a 200 card, the full one from 204, so in half a phone's section, 152 or
  172, the name has the row), `never`.
- **A long name in two lines (1.22, #191):** `name_lines: 2` on every head card (the tiles' key and words) takes the
  name in two balanced lines where one would end it in an ellipsis, an ellipsis only past the second, and the head is
  68 whatever the name says — the two lines and the line under them 4 from its edges, the circle 12 from them, on the
  grid — so cards side by side stay level; the appliance's whole head is 88 (its 64 picture, its name's lines of 24).
  The fitting order stands, measured with the room the name needs in two lines (`nameWidth`: the wider of its two
  lines where it breaks best, between words or between any two Han or kana characters), so the badge and the circle
  give way only where two lines would not hold the name. A layout with no head of its own (a tile, a row, a banner,
  the weather's hero) has none to take, and the editor offers it only where it acts (`headLines`, the one rule of the
  drawing, the declared height and the form); a room's and the room lights' `name_lines` is their tiles'. The automatic
  dashboards' *Long names* (`name_lines: 2`) writes it on the cards they name after the house's entities.
- **A name hidden (1.24, #237):** `name_lines: 0` on the same heads hides the name: the circle, the line and what
  trails them keep their places, the line centred beside the circle on its own, and the head stays 44 (its declared
  height is one line's), so cards side by side stay level. The name is drawn at no size, still read aloud and still
  the head's button, whose overlay is the head's whole row; it needs no room, so the badge and the circle keep theirs
  (`nameWidth` 0). The editor offers 0 only where the head names the card (`namesHead`): a tile's name is its tile's.
- **A head left with nothing in it (1.26, #259)** is not drawn: where the config asks the circle away too
  (`show_icon: never`) and switches off the card's line (`subtitle: ''`, or its own switch for it: the Appliances' and
  the Items' count), its badge (`show_badge: false`, or its own key: the openings' and the alerts' `show_count`, the
  energy flow's `badge: none`) and whatever trails its head (the "+" of a list one adds to, `show_add: false`; the "…" of
  an entity's details; the readouts a wide card sets in it), the card is its parts alone, the first at the card's 20
  all round as a list with no head, and declares its height without the head and the gap under it (16 under most
  heads, 4 over bar rows, 20 over a block or rings, 24 over a cover's ruler). One rule decides it (`headless`, beside
  `hidesName`), from the config alone, never from what the house says: a count left empty while nothing runs keeps its
  head while the count is asked for, as a card's height follows its config. Its title is still read aloud where the
  head stood, a heading drawn at no size as the hidden name was (`head()` draws it, told by the card's head actions);
  the head's own tap and hold go with it, each row keeping its own (an alert's row, as in the layouts with no head,
  takes the card's where it has none). A card whose head is its title's (the entities, the rounds, the thermostats)
  draws as with no title. The EV charger and the meters keep theirs: what trails them (the car powering the house, the
  first meter's "…") the house decides.
- **A badge asked away (1.22, #203):** `show_badge: false` on every head card whose head carries a badge of the
  card's own (a state, what it is doing, a count, a total), honoured once in `HeadFit`, read through the card as
  `show_icon` is (`Card.showBadge`): no badge, and no word stepping down into the line either; its room is the name's
  and the line's. A badge of the person's own (`badge`: words, an entity, a template) still shows. The editor offers
  the switch beside the circle's choice, only on those cards; a card whose badge is asked for already (the energy
  flow's `badge`, the openings' `show_count`) keeps its own key. The thermostat's `show_state` is its older name.
  Two cards keep their word with the badge asked away, leading the line as where the badge gives way for room: the 3D
  printer's state and an appliance's (its full card says it in the line already), since what the machine is doing is
  the card's point (1.26, #259's sweep); their head is never left with nothing in it.
- **Custom heads follow the same rule:** a player's art and its words are one button (the head's), a mini row's art
  and words likewise; the now-playing strip's art and titles; a greeting with no avatar (hidden, or no person to be)
  takes the tap and the hold on its words; a room's photo and its row run the room's `tap_action` (its path, or the
  area's settings for an admin, only by default), hold, and answer the keyboard.
- **A picture of the person's own (1.13, #99):** a head card with `image` (the thermostat) draws it in the circle's
  place, in the circle's box (44, the smaller 40), whole on no fill with a control's corners; it gives way where the
  circle would, and out of reach it greys and fades with the card (the dashed ring is the circle's alone). An address
  is loaded only from the web, a path or `data:image/` (`shared/picture.ts`), else the circle stays.
- **A double tap (1.20, #179)**, as Home Assistant's: `double_tap_action` beside every tap (the head, a tile, a row, a
  tab, an item), nothing until set. Where one is set, a tap waits Home Assistant's 250 ms for a second before it runs
  (`tapper` on the card base, by the surface: its entity and part), and two inside them run the double, never the tap;
  without one, a tap runs at once, as before. A hold is a hold whatever came before it; Enter twice is a double tap;
  a surface whose tap is `none` but has a double is still a button. A card's host takes `touch-action: manipulation`,
  so two taps are never the browser's zoom (Safari's included).
- **The circle's own actions (1.20, #179):** `icon_tap_action`, `icon_hold_action`, `icon_double_tap_action` on every
  head and every tile (and its items). Unset, the circle is the head's as above (a tile's that is its switch still
  flips it); set, it is a button of its own — the same circle, nothing drawn differently, raised over the head's
  overlay (`z-index` 1) and over a tile's cover, its press never reaching the surface under it (`pressOwn`,
  `clickOwn`, as a room's rounds), one tab stop named "<name> icon", giving under the finger and rising under a pointer
  as the circle that was the button did.
- **A round in the head, and a short title (1.9):** the people and map cards' head keeps the short title where the
  long one would not hold beside the circle and the round (the map card has one too: "Everyone", `map.title_short`),
  and where not even the short one holds beside the round (half a phone's column, 152) the round gives way to a "Map"
  row under the body — a control never goes, as the automations card's `+` steps to a row. One rule for both cards
  (`shared/map-head.ts`).

## Icon circles

- 44 with a 20 glyph everywhere; **hero 64 with a 32 glyph** only for the weather condition and confirm sheets.
- Glyphs live on the 24 grid with a 1.75 round stroke, ink 3..21 tall and centred on (12, 12) — a glyph that draws smaller (flame, moon) is re-centred with a `<g transform>` or redrawn to the set's height; the flame keeps its inner tongue ≥ 1 unit clear of the outer base.
- Fill semantics: filled pastel = on / active / alert. Off, idle, events (person detected, vehicle) and weather day rows are neutral.
- **A head of a set (1.28, #317)** wears its tone only while something it counts is on, as its badge says
  (`setTone`): the Entities, Helpers and Expander cards' (a list of readings and values alone, nothing in it that can
  be on, keeps its tone), the Room lights', Rounds', Room's, Rooms', Openings' and Automations' heads. On is one rule
  (`isWorking`; `worksIn` in the state a tap expects) for every count, badge, head and line, a room's rows and its lit
  look (the Rooms card's circle, the square), a round's light and an Entities row's circle: a thermostat by what it is
  doing (idle in heat is off), never a value (a select's choice, a counter, words, a date); a player while it is on,
  neither off, in standby nor idle (`playerOn`, #320), a television idle at its home screen and a player paused on all
  the same. A tile's own lit look and its switch are its entity's state, as before.
- **A tile at rest (1.28, #321)** keeps its icon in the accent, as it always has, or draws it grey where the tile, its
  card or the house asks (`rest_icon: neutral`, *Appearance › Cards › Icons at rest*), so only what is on is
  coloured: a tile beside a light card or a player then rests as they do. A band, a tile that is on and one out of
  reach are as they were (one quiet out of reach rests as asked), its `tint: always` wash is its own, and it keeps
  its size.
- Dashed ring = unavailable.
- **Which icon (1.10, the owner's rule: Fluvy's glyphs for as much as possible, Home Assistant's where we have
  none), on every card, row, tile, chip and sheet that draws an entity:** the card's own `icon`; else the icon the
  person set for the entity in Home Assistant — its registry's, or the one its own settings hold where Home
  Assistant keeps it there (a helper's, a scene's, a script's, a zone's, an old group's, a template's: they write it
  into the state as the registry's is, and no integration chooses one for them); else Fluvy's glyph for its kind,
  drawn as it stands; else its integration's (`attributes.icon`); else Home Assistant's own for its state
  (`<ha-state-icon>`: its device class, the state the circle draws, its integration's icon translations); `dots`
  last. Fluvy has no glyph for a domain it does not know, nor for a sensor or a binary sensor of a class it does not
  draw (pm2.5, pressure, vibration: Home Assistant's icon knows the class). One of no class keeps Fluvy's stand-in
  (`trendUp`, `check`) unless Home Assistant knows better: its integration gives it an icon, or names it by a
  translation key (where integrations declare their icons). A lawn mower is the leaf. An entity that is not there:
  `ban`. Where the house's icons show their level (1.23, #226, *Appearance › Cards*, off by default), Fluvy's glyph
  for a battery is its charge (and a battery binary sensor's low or charging), for a signal its bars, for a valve
  open or shut (`levelGlyph`, fetched with the setting: `core/src/icons/levels.ts`); a reading that says no level
  keeps the kind's one glyph. One function, `iconOf(view, own, picture)` (`cards/src/shared/domain.ts`); an Activity entry draws the entity as it
  stood (Home Assistant's icon too, for the state it had); a group there looks like what it holds unless it has an
  icon of its own.
- **What draws a kind keeps its own glyph** (a role, a place, a set — not an entity): a room's and a room's
  lights' head (the area's icon, the home), the weather's condition, the energy flow's nodes, a meter's flame or
  drop, the batteries' battery, the appliances' kinds, a chart's head for a set of sensors (the trend, a class), an
  alert (its preset's glyph, or a split alert's entity's own icon), the lock card's head (lock or unlock as the knob
  stands: it says the state when the badge has given way), the player's art plate, the map's zones, the updates
  card's "Auto-update at night" (the clock), the Energy dashboard's devices (the plug), an automation row (the
  clock for a schedule), the Activity's runs and an event's bell, a scene's check as it runs.
- **What opens and shuts is drawn as it stands:** a door, a gate, a garage and a window — a cover of the class, or a
  `door` / `opening` / `garage_door` / `window` sensor — wear their open glyph while open or opening (a sensor: on)
  and their shut one otherwise; a chart's head (no state) draws them shut. A damper is the fan; a shutter, blind,
  curtain, awning or shade the blinds, open or not. Motion, occupancy, moisture and smoke keep one glyph: the fill
  says on.
- **The opening glyphs:** `door` / `doorOpen` (the frame, its leaf swung in on the hinge, the knob at its free
  edge), `window` / `windowOpen` (four panes; the two sashes swung in), `gate` / `gateOpen` (a braced field gate
  between its posts; its leaf swung toward you on the left post, wide and unbraced, so it never reads as a slashed
  sliver), `garage` / `garageOpen` (a garage, its door shut in two panels — one seam, 4.5 from its head and its foot,
  so it never merges into a bar at 16 px; open, the door rolled up into one band at its top). Same grid, stroke and
  ink box as the set; each read at 16, 20, 24 and 32 in a filled and an outlined circle, light and dark.
- **The glyph sets (1.23, #226):** the set grew toward the icons a house's dashboard names most, in families
  (`packages/ui/src/glyph-sets/`: levels, energy, devices, climate and air, water and safety, outdoors, home, rooms),
  so a wall tablet stays in one icon language. Same grid, stroke, ink box and corners as `bulb`, `door` and `thermo`:
  outlined, friendly, a thing seen from the front (a router's box and antennas, a radiator's panel on its feet, a
  doorbell's plate with its bell), never MDI's drawing. Their rules:
  - **Levels** keep their kind's body. A battery is `battery`'s, filled to its charge from the left (a quarter, half,
    all of it), empty with nothing in it; charging and an alert cross its body with a bolt or an exclamation mark, the
    body cut clear of them (one never crosses another, as the cloud's sun). A signal is `signal`'s four bars at its
    2.2 stroke, the bars it does not reach drawn faint (`opacity` .3; Home Assistant draws that part faint too, its
    `secondaryPath`), off the four faint and crossed in the corner they leave free. A valve is the pipe symbol's bow
    tie on its pipe, its handle on its stem: open hollow, shut filled.
  - **Rooms** are drawn by what each is for, the thing people pick for the area: the kitchen's pot on the boil, the
    bedroom's bed, the bathroom's tub with its shower, a child's teddy bear, the office's desk with its screen, the
    dining room's fork and knife, the laundry label's wash tub, the garden's tulip, the living room's sofa, the hall's
    hanger, the stairs, the toilet. `ROOM_ICONS` says which Material icons of an area each room answers (`mdi:bed` →
    `fluvy:bedroom`), for a card of rooms.
  - **Words where the thing is its name**: CO₂ and UV are written, as their sensors are; CO under a detector.
  - A pair that differs by state differs by a whole part, read at 16: a hollow or filled bow tie, a mercury column
    and an arrow up or down, a drop and an arrow — never a stroke's weight.
  Each is read at 16, 20 and 24 in a filled and a neutral circle, light and dark (the playground's `glyphs` sheet, the
  design lab's `icons`).
- **Home Assistant's icon in a circle** takes the glyph's box: 20 in the 44, 16 in the smaller 40 and a compact
  row's circle, 32 in the hero. A glyph of ours it draws for a card (a `fluvy:` name no chunk has added as strokes)
  comes from the set on the glyph's own ink (`fluvy-card:`), so it sits beside the strokes as one of them.
- **A picture in an icon's place (1.28, #341):** an address written as the icon, an entity's own picture where the
  card asks for it (`show_entity_picture`, Home Assistant's Tile key: a person's face, a pet's, a player's artwork,
  on the Tile, Tiles, Template, Slider and Entities cards and their items) and the Template card's `picture`
  (Mushroom's) fill the circle edge to edge, round and cropped to it (`cover`: a face is never letterboxed), at the
  circle's size whatever theirs (44, the smaller 40, the hero 64); outside a circle (a chip, a readout's label) they
  take the glyph's box, round. The circle's fill and ring sit under it and show only through a picture's clear parts
  (a brand's mark on no ground). While one loads nothing else is drawn; where it will not, the icon it stands for
  (the card's `icon`, else the entity's, as `iconOf` chooses) is drawn in its place, the circle as it was, and it
  comes back once it loads again. Only an address of the web, a path or `data:image/` is loaded (`safePicture`). An
  entity with no picture keeps its icon: a row of people where one has set none stays a row of circles.

## Controls (one idiom per job)

| Job | Idiom | Sizes |
| --- | --- | --- |
| Continuous value | ruler (lit from its origin — left, or bottom on a vertical — up to the knob; value-based ticks: minor 5 %, major 25 %; tile rulers 1/12 & 1/4, temperature tiles 1 °C / 5 °C; fine mode 1 % / 2 %) + knob | ruler 44 high (vertical: 44 wide, ticks and knob centred on the band's centre line); end ticks keep their full 2 px stroke |
| Knob | white disc, tone ring 2 px, centre dot, drop lift (falls on the halo), and a 4 px halo of the surface colour outside the ring (`--knob-halo`); a ruler tick that would meet the halo is omitted — ticks are whole or absent | **28 compact** (tiles, seek bar, small dial) · **36 standard** (card rulers, vertical ruler, large dial) |
| Read-only marker | a needle: the reading's own tick drawn tall and bold in the tone's ink (4 wide, 32 tall), the ticks within 4 of it giving way, standing whole inside the ruler's ends; a lit tick, it glows in dark as they do (1.27). No ring, no dot, no lift: there is nothing to hold, and a knob asks to be moved (the owner's review of 1.26; a ring without its dot until 1.25) | battery, a car's battery or tank, vacuum battery, timer elapsed |
| Read-only bar | a reading's quieter choice (1.27, #271, § A reading as a bar): a track 8 thick with round ends, the inset ground in the hairline, filled to the reading in the tone's ink; no ticks, no knob, no bubble, no focus. The ruler's marks stay on it (a limit, a target, a reserve: a 2 × 16 line across it; a comfort band: a 16 pill round it) | a 16 band (8 + 4 either side) and its scale's figures 8 under it, one group in the middle of the ruler's room (64); the card's own and the house's alike |
| Nudge | stepper pill 96 × 44 (− │ +); with its value (1.23, #215) − 21.5° +: its halves at 44, the value 20/600 in the accent's ink between them on a room laid out from every figure it can show | on the value row; centred under a dial |
| Setpoint | dial: soft disc, tick ring, knob riding the ring, current-temperature dot, min/max labels, stepper below | `dial({ min, max, target | range, current })` — real units, never fractions; a range dial keeps the stepper and marks the selected knob with the focus halo (tap to select); its ring comes from the column (84 where it has 216, down to 56: twice the ring, its ticks and their 12, on the 4 grid), and its figure takes the largest size the disc holds with its unit, measured on what it says at rest (a range's two ends), so a knob under the finger never resizes it; `show_stepper: false` draws none, 56 shorter |
| Toggle | 48 × 28 switch in a 56 × 44 hit; a group some of which is on, where a card asks (1.23, #219: the room lights' `show_mixed`), the tone's fill in its hairline with the thumb in the middle (the tone's ink in dark), `aria-checked="mixed"`, a tap turning it off | tile heads, rows, sheet heads |
| Rocker | a tile's switch as the one on the wall (`switch_style: rocker`, 1.20): a 32 × 44 plate in a 44 × 44 target, its raised half the one pressed next, a bar lit while on (§ Rocker) | a large tile's head, a compact tile's end |
| Modes | option tiles (84 tall, radius 12): a 20 outline glyph top-left, 12/500 label, 16/600 value; active = tone fill + dark ink, **no ring, no dots** | row fills the column exactly: 3 × 104 + 2 × 4 = 320; sheet 3 × 112 + 2 × 12 = 360; desktop 3 × 96 + 2 × 12 = 312; every row is full — a shorter last row splits the column among its own tiles (5 modes: 3 + 2 wider, `optionGrid`) |
| Stats | the option anatomy, read (`tiles()`; the stat tiles card's take a tap, 1.11), 2 × 156 + 8; **compact** (1.5): 64 tall (12 · label 16 · 4 · value 20 · 12), no glyph row, three a row in the mode row's rhythm (3 × 104 + 2 × 4) while the widest label and value fit a cell (`optionColumnsFor`, measured), four as two by two, else two, one a row where not even two cells hold a value — a value never wraps; `columns: auto \| 2 \| 3` | capacity, sub-values of a card |
| Gauge | the dial's tick ring without the disc; uppercase label above the value in the open centre; MIN / MAX / AVG readouts below | solar power, any read-only 0–max |
| Bar row | 76 tall: circle on the title/sub pair, value at the right, a 4 px bar from x 76 to the content edge under the text; a `plain` row is the 60 list row; **compact** (1.5): 48 tall, the 40 circle on the row (4..44), the name and the value on one line (12..32, baselines paired as the one-line rows'), the bar at 36..40 from the text column (52) to the content edge; a plain row the 48 compact list row. **Rows squeezed under what holds a name** (the words' column beside the value under 96, or under the name itself — measured, as the head is): the rows give their circles to the names, every row of the list with them, the bar and the hairline starting the row; a name that still does not fit ends in an ellipsis, as names may, never before it has begun | strings, plants, meters |
| Distribution | one stacked 12 px bar (2 px gaps) + legend rows 36 with 12 × 12 square swatches | what is drawing now |
| Filters / presets | chips: 36 pill in a 44 hit, text only, **content-sized**: 14 px sides → width = laid-out text + 28 rounded up to 4 (a post-render `fit()` pass measures the text in layout; the sheets render only once Inter is in use); same label → same width everywhere | gap 8; **a chip row fills its row** (revised 2026-09-18, quality bar #5): equal cells in as many rows as the labels need (`chipColumns`, measured where the card can: three short words on one line, three long ones as two and one, four as 2 × 2, a shorter last row split among its own chips — never a label cut to make a row); content-sized chips only on request (`*_style: chips`); tab rows (phone rooms, view tabs) use the 14 px face with 16 px sides (text + 32 → 4-grid), ink-filled active, and fill their line when they fit (they scroll — finger, trackpad, wheel or mouse drag — when they do not) |
| Commands | 44 rounds, one filled primary, quiet siblings, 8 gaps, left-aligned row | vacuum, blinds open/stop/close, timer |
| Transport | five equal rounds, `space-between` (5 × 48 in 320, 5 × 56 in 360 → 20 gaps) | shuffle · prev · play/pause · next · repeat |
| Buttons | `.fv-btn` 48 high, radius 12: quiet (page), accent, link (page + accent text) | paired actions always share one width (172/172 in a sheet; keypad pair 124/124); single actions are content-sized (text + 32); a button its row sizes (the row's whole width, an equal cell) takes `fv-btn--wraps`: words its one line cannot hold go onto a second, balanced, inside its 44 or 48 (two 20 lines), never past its sides (Bulgarian "Отваряне на врата" in a 211 lock card) |
| Button family | one sheet (`fluvy/buttons.css`): **round** `.fv-round` 44 circle, 20 glyph — quiet, accent, **on-page** (the card's fill and hairline, for a button on the page's ground; the strong hairline on hover), **bare** (no fill, the colour of its words; a 6 % wash on hover); **action** `.fv-action` (a command row's cell); **button** `.fv-btn` (above) and its **pill** (44, the pill radius, 14/600, width = its measured words); **link** `.fv-link` (13/600 accent text, its 44 target reaching 14 past the words so they end on the column) | **switched on** (`is-on`): in a card the round's glyph takes the accent (shuffle, repeat); on the page's ground the button takes the accent's fill, as an active chip (sources narrowing, Today from another day). One disabled look (40 %, no pointer) and one press (0.94) for every button, from the interaction layer; no card declares its own button |
| Keys | 72 × 56, radius 12, page fill; backspace = quiet key with a glyph | keypad 3 × 72 + 2 × 24 |
| Slide to unlock | 44 pill track, knob at the true start (no halo: nothing to cut), destination ring (the knob's 36 + 2 px geometry in text-secondary ink) with the unlock glyph at the right, hint centred | no ticks — it is not a dimmer |
| Text field | `.fv-field` (one sheet, `fluvy/fields.css`): 44, radius 12, 16 sides, page fill and a hairline (the strong hairline on hover), as Home Assistant's own fields wear the theme; glyph 20 in the secondary ink, 12 from the words (a leading glyph 2 px out, a trailing one 3 px out: optical); a trailing clear button is a 36 bare round 4 from the edge; words 15/500 (16 under a finger: iOS zooms into less), the placeholder 400 in the secondary ink | **on-page** takes the card's fill; focus = the 2 px accent ring inside; a value refused on leaving keeps a danger hairline, one refused while typed turns the words to the warning. The helpers' text, the to-do composer, Activity's search, the panel's hex and the time field are all this field |
| Dropdown | `<fluvy-select>` (`fluvy/menus.css`): the text field as a button — the chosen label 15/500, a 20 chevron in the secondary ink that turns over while open, the 2 px accent ring while open or focused; its menu in the browser's top layer (a popover, over Home Assistant's sidebar and dialogs; the same box fixed under the field where a WebView has no top layer): 4 under the field and as wide as it (192 at least, the window less 32 at most), padding 4, radius 16 on the card's fill with the hairline and the lift, 44 rows at radius 12 (concentric), the name 15/500 and its hint 13/500 in the secondary ink at the end, or under the name where the two would squeeze it, both in the row's 44 (Automatic over English (United Kingdom) on a phone: a name reads whole, a hint is never cut; under 280 the hints leave), the row under the pointer or the keys on the page fill, the chosen one an active tile (accent fill, its hairline, a check); 8 + 44 × n tall (every row up to nine; from ten, eight rows and 24 px of the ninth, on the 4 grid, so the cut row says there is more), over the field when there is more room above than below, only as tall as that side allows (the rest scrolls, no bar); unfolds from its field's edge in 200 ms (opacity, a 0.98 scale and 4 px of travel, no overshoot), leaves in a 120 ms fade — a surface that shrinks as it goes reads as flinching — and follows its field while open (a card still animating in) | opens on a tap, ↓ ↑ Enter Space Home End or a letter; ↓ ↑ never wrap and skip what cannot be chosen, PageUp / PageDown move five, letters find the next name (no diacritics needed, a repeated letter cycles), Tab chooses and moves on, Escape closes with nothing changed and never reaches the page; a tap outside, a scroll or a resize close it; choosing ticks the haptics once. The Preferences tab's language; a helpers card's select past six options (#96), whose row's value pill — its 16 chevron 4 after its words, turned over while open — opens the same menu without a field of its own (`anchored`): 4 under the pill, from its edge on the side of the row it stands on (the pill's end at the row's end, its start where the row stacked it under the name), as wide as its longest name (192 at the least, the window less 32 at most), the focus and the keys in the list while it is open and back on the pill as it closes; the menu's file is fetched the first time one opens |
| Calendar | one component (`monthGrid()` in `cards/shared/days.ts`, `fluvy/days.css`): the weekday row (11/600, tracked, secondary, 8 over the days) over seven columns (the owner's tracks), each day a 44 target — its number 15/500 in tabular figures, weekends in the secondary ink, a 4 px dot for events — whose plate (radius 12) carries its state; the arrows walk the one tab stop (a day, a week; Home / End the week's ends; Page Up / Down a month), turning the month when it leaves it; a new month slides in from its side | **one day** (the calendar card's month and week): the chosen day on the primary fill, today on the palette's mark or, while another day is chosen, the accent's pastel. **A period** (Activity's dates): the chosen days one band on the accent's fill, its ends on the primary, today in the accent with a dot. Hover lays the page's fill on the plate (in a period, an end's plate), focus rings the day inside |
| Artwork | `.fv-art`: the plate a player's picture sits on — the accent's gradient (a solid palette's primary) under a highlight, radius 12 (the hero's 20, lifted), the glyph centred in the plate's ink; the picture fades in over it and the 8 % hairline is drawn again on top; nothing playing, the plate goes neutral (page fill, hairline); a person's own picture (`image`, 1.13, #99) sits whole on the neutral plate (`contain`: a product picture is never cropped) where the player has no artwork, or always (`image_mode: always`), and greys with a player out of reach | the player (80, 44, the hero's 200) and the home's now playing (64) |
| Empty state | a 44 ring on the card fill with a 20 glyph, over one 14/500 secondary line, centred in a 120 panel (page fill inside a card, page-alt on the page) | `emptyState(glyph, text)`; HA's empty lists and drawers take the same idiom through the shell |
| Words as a value | a state written in words ("Grid-Connected, normally", "Niet gedetecteerd") sits at the right edge: one 16/20 line where it fits beside the name, else two 14/18 lines; the name gives way first (its floor leaves the longest word its line, 40 % of the row at least), and prose is clamped at three lines (1.6) | figures stay one line |

Rectangular tappables share **one radius: 12** (option tiles, buttons, keys, fields, toast actions); cards 20, tiles 16, sheets 24, device frames 24, the phone 40. Art thumbnails ≤ 80 are 12, the 200 hero 20. A scene tile on the page is a tile (76 / 16, hairline); inside a card it is an inner tile (84 / 12, page fill, no hairline). Active inner tiles are fill only (no hairline), like option tiles.

- Calendar month + day: the month grid on top, a day label ("Thursday 17 · 4 events") and that day's event rows underneath — the week card's idiom, a month tall; selecting a day swaps the list.
- **Shell (2026-09-18, the sheet's chrome):** the theme colours the sidebar and the header; the rest is the module's shell layer, only while the Fluvy theme is the page's theme: its sheets stay attached and are emptied when it is not. Public properties: `font-family: var(--ha-font-family-body)` on `body` (Home Assistant's template hard-codes Roboto there), `--ha-border-radius-sm: 12px` on `ha-sidebar`. Three adopted stylesheets (never touching elements): the sidebar — our glyphs as masks on the built-in panels (home, energy → bolt, map, logbook → list, history → clock, media → speaker, to-do → check, settings → sliders; custom panels keep theirs), the selected pill in the accent fill, labels 14/500, title 600; the drawer — no hairline between sidebar and content; the app root on ≥ 1024 px — a rounded panel (radius 24, 16 px inset, page-alt behind, hairline around) that contains the header and the drawer. Phones and tablets under 1024 stay full-bleed. `fluvy:` sidebar icons that failed before the module loaded are re-asked. The set's outlines are scaled 10/9 (ink 2..22) to sit beside Material icons at 24.
- **Shell, beyond the sidebar (2026-09-18 night):** the notifications drawer takes a white header without hairline, its title 20/600, the list 16 px in, and the empty state as the cards draw it (a 44 ring on the card fill with the check glyph, one 14/500 secondary line, in a 16-radius page-alt panel, the language's one empty state); notification cards get a 16/600 head and a 14/20 body. The settings lists' icon badges are our icon circle (accent on the accent fill) instead of the frontend's brand colours. Rule for every further page: the theme first (colours, radii, the body font), an adopted sheet only for what the theme cannot reach, always our existing idioms (icon circle, empty state, card head), never new ones.
- **Scrolling in the frame (revised 2026-09-18):** the app keeps the whole window and scrolls as Home Assistant designed it (the window for dashboards, inner lists for tables, logbook and history); the frame is declared as 16 px safe-area insets on `home-assistant-main`, so the header, sidebar, content, floating buttons and every viewport-sized page step inside by themselves, and a fixed, click-through layer paints the page around a 24-radius opening with a hairline. One scroll per page, nothing clipped; the page scrollbar is thin and in the theme's thumb colour. The dashboard's chrome (greeting, tabs) never plays the entrance (`still`), so the same header reads as fixed while the views change under it; a readouts strip is a card of its view, and enters as one (#148).
- **Form controls (HA's own, in Settings, editors and dialogs; 2026-09-18):** every control speaks the cards' idiom. Fields (`ha-input`, `ha-textarea`, `ha-picker-field` — also the face of `ha-select` — and the older composite pickers: labels, entity name, state content, clock format, the time row) are a 12-radius box on the **page fill** with a hairline, the strong hairline on hover, a 2 px accent ring on focus, no Material underline. Menus (`ha-dropdown`, what a select opens) take the sheets' 16 radius and lift, 44 rows at radius 10 in a 6 px inset, page fill on hover/focus, the chosen row as an active tile (accent fill, dark ink). Switches are the cards' 48 × 28 switch (20 thumb; off = page fill in a strong hairline with a card-white thumb, dark = lifted track with the secondary ink as thumb; on = solid accent, card thumb). A checked box or radio is the solid accent with the on-accent mark (radius 6 boxes, 1.5 px rings). Sliders carry the cards' knob (card-white 20 thumb, 2 px accent ring, lift) on a 6 px track. The code editor is a field with a hairline gutter. Buttons use the one tappable radius (12); card headers are 20/600. Where HA exposes a variable the **theme** sets it (switch, checkbox, radio, slider track, button radius, card header size, `--input-*`, disabled fills/inks); the rest are sheets in the component classes' Lit `elementStyles`, emptied when the Fluvy theme is not the page's theme.
- **Forms, second pass (2026-09-19, three explorations of System, editors and dialogs on a live instance — entities, profile, card editors):** a dialog's footer sits on the body's 24 column, 24 under the content, its buttons 48 tall, 8 apart and 112 wide when paired; every creation form (helpers, labels, tags, people, areas, floors) keeps one 16 rhythm (a required field no longer touches the next); a field's hint starts on its text's 16 column; a raised label is 11/500 with the value 16 under it, as the selects'; list rows are the cards' 20 + 16 lines (60 for two); radio options keep no margin of their own (a 44 pitch, a row of them 16 apart, the circle on its label's column); a short choice drawn as a row of radios (Network's Automatic · Static · Disabled) is a row of option tiles; side-by-side form cells line up on their boxes' bottoms, and a picker's label above its box is the fields' 13/500; the card editor's fields, preview and footer share one 24 column; the entities' own toggles are the 48 × 28 switch; code editors run on 20 px lines. A modal drawer (notifications) opens inside the floating frame, in its shape: 16 from the window, the frame's corners on its side, its hairline.
- **Home Assistant's theme is the person's (2026-09-19):** "Everywhere" reaches Home Assistant's pages only while the theme Home Assistant wears for that person is Fluvy (their profile's, or the house's default). Another theme keeps every Home Assistant page (no look, no shell: frame, icons, forms), and the look stays on Fluvy's dashboards as with "only dashboards"; the panel says so and offers the Fluvy theme through the profile's own picker event.
- **Quick search and pickers:** section chips on the page fill without separators (in the quick bar, five equal whole-pixel cells from 601), section titles as the cards' labels (11/600 caps, no grey band), rows of two lines at 60 (14/20 over 13/16), every glyph in our 40 icon circle on the accent fill instead of Home Assistant's brand colours, the tip 13/500 with its link in the accent.
- **Home Assistant's own Material icons (2026-09-19):** the chrome's icons (`ha-svg-icon`, told only a path: undo, redo, help, the ⋮ menu and its items, pencils, close, back arrows, search, copy, delete…) are drawn as our glyphs while the shell is on and the house keeps our icons: a table of 32-bit keys of the Material paths (`tools/icons/mdi-glyphs.json` → `packages/core/src/icons/mdi.ts`, `@mdi/js` pinned to Home Assistant's 7.4.47, only for the generator) tells which glyph replaces each; the Material path is kept on the element and comes back when the icons are switched off or another theme is worn.
- **A dashboard in edit mode:** the edit bar keeps its accent fill, everything on it in the bar's ink; Done is the primary action (36, the tappable radius, never shrunk); the open view is a tile on the card fill holding its arrows and pencil (no underline); frames of what can be edited are a fine dashed hairline; what adds (a title, a badge, a card, a section) is a fine dashed accent outline filling with the accent's wash; what edits is a quiet control on the card fill with a hairline.
- **All of Home Assistant under the theme (exploration of 2026-09-18):** the theme maps HA's whole colour system, not only the accent — the named palette (`--amber-color`… 21 names, which every per-domain state colour, timeline, logbook dot and 2026 summary resolves through), the success / warning / danger scales (`--ha-color-green|orange|red-05…95` from our status inks), off as the quiet strong hairline, weather glyphs, outlines, the edit-mode header (the accent fill), the code editor's syntax (keys accent, values ink, figures info, punctuation disabled). Type: HA's "bold" is our 600, font sizes keep `--ha-font-size-scale`, the old Material components get Inter without tracking (`--mdc-typography-*` from the shell's page sheet, not the theme: 2026.10 retires those names), HA's tiles keep HA's own type, 14/500 over 12/400 at the user's text size (`--ha-font-size-scale`), in Inter without tracking (1.25, #240: our compact tile's 15/600 over 13/500 cut their names short). The shell registry then gives every HA component class its idiom: data tables (14/20 cells, 13/600 secondary headers, 36 toolbar controls), search boxes (card-white 12-radius field), menus, tabs on whole pixels, dialog titles 600 with an ellipsis, dialogs and bottom sheets on the look's plain colour with the theme's surface laid over it as an image (1.25, #242: a variable a device fails to resolve never leaves one see-through), the page's text at the size it is laid out in (`text-size-adjust: 100%` while Fluvy is in use, so Android's text autosizer never grows words past the boxes they were measured for), alerts as status panels (role fill, radius 12), option boxes as tiles, button toggle groups as a segmented track, section and card titles 20/600, card actions on the content column, empty states, Leaflet controls, logbooks that open instead of scrolling inside a scrolling surface, the automation editor (headings, rows, side panel, targets), and the charts' canvas font (the one wrapped builder). a shell health check (see `docs/shell.md`) lists which sheets HA still draws after an update.
- **All of Home Assistant, second round (2026-09-18, night):** Inter is registered at start on every page (not when the first card appears) and inside every same-origin panel frame (HACS), which gets a shell of its own while the page wears Fluvy. HA's charts draw the canvas in the body font and a series HA paints in its own default primary in the page's primary (where Fluvy is in use). The empty-state idiom reaches HA through one shell helper (tables, "No activity found", the area page's lists, the To-do panel, the notifications drawer). A card head that carries icon buttons (the Activity card, the log cards) keeps the standard head line (12 · 34 · 16) and hangs the 48 buttons over it. Option choices in HA become our option tiles with their glyph (the profile's Auto · Light · Dark), view switches our segmented track (Daily / Hourly), paired footer actions one width (112). A required field without a hint keeps no empty row; HA's 10 px step is the 11 px floor. Page titles are 600 everywhere, inactive tabs take the secondary ink, and a tab strip keeps a fixed trailing slot so it never moves between sibling pages.
- **Automatic dashboard:** `strategy: { type: custom:fluvy-home }` builds Home, Lights, Climate, Energy and Sensors from the registries and the energy preferences with the approved `/fluvy-home` layout: lights = `light.*` plus switches whose words say light, appliances = the other switches (one per device, twin outlets dropped) with their power and energy readings, climate = thermostats + weather + temperature/humidity sensors that are not the weather service's, energy = solar/grid/battery power by words + the energy dashboard's devices, sensors = device batteries, phones (mobile_app), people, openings, plants, updates. Names: the entity's own words, the device's name when the own words only say the kind, the area or the device for a reading's place. Capped lists (each with its "N more" row, below), empty sections and views left out, titles in the dashboard's language, `hide: [energy]` to drop a view.
- **Capped lists (1.11.1, #78):** a view shows the first of a long list — lights 6, plug tiles 4, blinds 6, garage doors and gates 2, thermostats 4, fans 2, humidity 3, temperatures 4 (Climate's sensor cards) and 3 (the readouts of Home, the wall and a room), Home's security rows 5 (the wall's 6), alarms 2, locks 4, cameras 4 (the Security dashboard's Cameras view 12), players 6, calendars 3, to-do lists 3, timers 3, things to run 6, scenes 6, batteries 8, phones 8, plants 4, helpers 6, updates 8, the energy dashboard's devices 8 (its Devices view 12), the day's stat tiles 4, power meters 9, a room's other devices 8 (`caps.ts`) — and nothing past the cap is out of reach: the list ends with the house's fold row, "N more" (the `list` glyph in its neutral circle, "{count} more", the chevron; "+N" where the words would not hold beside the chevron), which opens a subview of every one, after the view's path (`climate-humidity`, `room-kitchen-lights`) and back to it, its heading the way back as a room's is. The row is the last row of a list of rows (the entities card's `more` and `more_path`) and a card of its own under a list of cards, kept under the list's last card (a block never splits; a loose card takes its row with it). The subview lays the whole cards of a list of cards over its columns, a list of rows a card a room (the biggest first, as the Security dashboard's Openings view), a run of readings three a card (four share one, two by two). One past the cap of a list of rows or tiles is shown instead, as every fold of the house: it takes the room the "1 more" row would. The Openings cards and a room's Automations card fold their own lists at the list's cap (openings 4, automations 6, as the card's `max_rows`; in full, every one), the rest a tap away on the card, no subview. A chart's series are never capped (the distribution's eight are the palette's), nor the picks of an overview (Home's running thermostat, its first player, vacuum, list and scene). The dashboard's `caps` raises a list's cap (`caps: { lights: 12 }`), lifts it (`humidity: none`), sets one for every list (`caps: 10`, or `all: 10` beside a list's own, which wins: 1.23, #231) or lifts them all (`caps: none`: every list whole, no row); the panel's Dashboards tab offers Long lists: Shortened (the default, writing nothing) · Up to… · In full, the number on the house's stepper (1 to 50, 10 when first chosen) in a 60 row under the chips while Up to… is chosen ("Up to 10 per list", the row's circle given to its words where they would not hold beside the stepper at 50), and a raw configuration's own numbers read as Shortened (Up to… beside an `all`) and stay until In full is chosen. Home's appliance bands keep their own rows whatever it says.
- **A list folded in place (1.27, #290):** a card's `max_rows` draws its first rows and the Automations card's fold row under them — the `list` glyph in its neutral circle (where the rows keep theirs and "+N" holds beside it), "{count} more", the chevron; "+N" where the words would not hold — which opens the rest in place and turns over to "Show less" (its chevron alone where those words would not hold, read whole), one row over drawn as a row (`shared/fold.ts`, `folded` in `shared/lists.ts`). It is a row of the list's own (60, 48 compact); under tiles (a Thermostats card's) a compact one 16 under them, under the Actions card's cells a line of its own across them. It folds what the card draws (a row its condition hides is not counted), a section stands over the rows it shows, the head counts the whole list, and the card declares what it shows folded and the fold's row. A list that ends in the dashboards' row to the rest elsewhere (`more_path`) never folds: that row is its fold. The Openings and Appliances cards keep their own folds, and the Automations card its words.
- **Loading:** a Lovelace resource runs only once a dashboard has rendered; the shell reaches every page (Settings opened cold, History, Map) because the integration also loads the module at start on every page (`add_extra_js_url`, the loader beside the build under `/fluvy-frontend/<version>-<build>/`), and registers the settings panel with that same loader; a build's URL never changes, so no cache serves a stale one.
- **When Fluvy steps aside (1.10, after the HACS review):** what no sheet can reach (the charts' canvas, an icon's
  path, HACS's frame, the settings lists' glyphs, the more-info title's fade, a dashboard's header marks, the
  Activity and History pages) is one wrapped method of a Home Assistant element, and every wrap but two keeps three
  rules. Home Assistant's code runs first, always and unchanged. Ours runs after it only where Fluvy is in use — the
  page wears the Fluvy theme or the look covers the whole app, the dashboard on screen wears the look, or the device
  is a wall; anywhere else Home Assistant's elements stay its own: its chart font and colours, its Material paths,
  HACS's frame without Inter, no attribute of ours (`<home-assistant>`'s frame mark included), the page's background
  and theme colour as its theme left them (a mark a worn dashboard left behind is taken off, and the change that takes
  Fluvy off the page writes the chrome once more, as Home Assistant does, from its theme: Home Assistant wrote it
  while our sheet was still on). Ours is caught: a part that throws steps its patch aside for the session, in its own
  document (HACS's frame and the page apart), said once in the console and listed in `__fluvy.shell.report()`, which
  also sets Home Assistant's version beside the releases the build was checked against — a note, never a stop. The
  two that do not run Home Assistant's code first keep the other two rules: the Activity and History pages draw ours
  *in place of* the panel's render while the page wears Fluvy and the house keeps our pages (the panel's state,
  routes and subscriptions untouched; another theme or the house's choice gives Home Assistant's page back at once,
  and ours throwing gives it back for the session); and on a dashboard that wears the look with its actions in one
  menu, the root is lent `narrow` for the one call that draws them, before Home Assistant's render, which then draws
  them as on a phone (an own value over the property, taken away when the call returns or throws; a lending that
  throws steps aside and the render runs as written).
- **Icon set:** the glyphs are a Home Assistant icon set, `fluvy:<name>` (kebab-case of the glyph key: `cloud-sun`), registered through `window.customIcons`; the paths are the strokes outlined to fills at build time (`tools/icons/outline.py`, shapely, 0.06 simplification) on the same 24 grid, in parts: what a page draws at once in core (`icons/generated.ts`: what Fluvy's chrome names, a Material icon it redraws or a sheet's mask, and what Fluvy hands Home Assistant, its panel's icon and the automatic dashboards' and their tabs'; `AT_ONCE` in `tools/icons/extract-glyphs.mjs` says which); the rest of the set's own glyphs (a fan, the blinds, the garage, the gate …) in an `icons-rest` chunk that `getIcon` fetches the first time Home Assistant asks for one of them (`icons/generated-rest.ts`; one the loader's stand-in was asked for before the build arrived is fetched as core is read); the index of the other parts in an `icons` chunk (`icons/generated-on-demand.ts`); and the appliances a person may pick and each glyph set of 1.23 in a part of its own (`icons/parts/`, `icons-energy` …), fetched the first time one of its glyphs is asked for — written as an absolute start and relative steps in tenths (SVG's shortest numbers: a third of the bytes of absolute points). What a glyph draws faint (a signal's bars it does not reach) is a second path, which Home Assistant draws faint (`secondaryPath`). Inside our cards a `fluvy:` reference draws the stroke glyph inline where a chunk has added it; any other it draws through `<ha-icon>` from the same set registered again, unlisted, on the glyph's own ink (`fluvy-card:<name>`: the outline's grid with Material's 2..22 undone to ours, 3..21), so it sits beside the strokes as one of them, its box the circle's 20 and its faint part as faint as the stroke's (`fv-haicon--fluvy`); elsewhere `<ha-icon>` draws the fill. Our dashboards use `fluvy:` icons in the sidebar; built-in panels keep MDI.
- **Heading icon:** an optional icon before the section title — a 20 px glyph in a 24 box in the accent ink, 8 px before
  the 20/24 title, on its cap height; the title ellipsises before the meta gives way, and a meta longer than its 60 % of
  the row gives its words up to the chevron (its words stay in the button's label): never cut. It replaces emoji in
  titles.
- **Heading styles (1.9, #47; Home Assistant's own `heading_style`):** `subtitle` (the default) is the group's heading
  above; `title` is a page's section title, as the reporter drew "Großgeräte": 27/600 on a 32 row, 16 from a 32 glyph,
  its link 16/500 with a 24 chevron whose ink ends on the column's edge. Where the row is short what gives way has an
  order, measured in the card's own faces: the link's words, the title's size (27 → the subtitle's 20 and its 24 box),
  its glyph, the chevron — so the link gives way before the title is cut; a title that would not hold even alone keeps
  them and ends in its ellipsis, as a name may. 32 tall at any width (`layoutHeight`).
- **Section heading rhythm:** a heading below other cards of its section opens a new group — 24 under the previous cards (the grid's 16 + 8), 16 above its own; a heading that opens a section keeps the column's top line, so columns still start level.
- **Columns end on one line (generated views):** the automatic dashboard cuts its blocks — a heading with its first row, a pair of tiles, a card — into the three columns every possible way in reading order and keeps the cut whose feet are closest (heights measured from the real cards, the first column carrying the greeting and the tabs); single-purpose cards (media, vacuum, to-do) then fill the shortest feet. Tiles go two a row; an odd one out closes its group as a compact tile across the column, so no row is half empty.
- **Tiles squeezed narrow (2026-09-19):** a large tile whose inner width cannot hold its icon circle, 8 and the switch (under 132 px) folds the switch into the circle (the circle becomes the switch, as Home Assistant's own tile's icon is); a sensor's value that would not fit beside the circle goes to the state line; a foot keeps one readout under 120 px of inner width and the ruler is drawn to the inner width. A group of tiles lays out fewer columns when its width cannot hold the ones asked (large 100, compact 128, mini 64 at least); a lone compact tile under 128 gives its name the circle's room, a mini tile under 60 draws a 36 circle. A thermostat's "Target · Now 20.8°" label keeps one line: it is the longest of its forms its room holds (beside the stepper, the row less the stepper and its 12; stacked, the whole row) — the readout is never squeezed under its stepper (§ Value row).
- **Names that must read:** two compact tiles side by side under 200 px step the name to 14 px; a large tile's name that would end in an ellipsis steps to 14 px, and a large tile with nothing under its state line lets the name take two balanced lines; a scenes card goes one tile a row when a name would not read in two lines of a half tile; a pill sized to its text is padded on both sides from the measured text, so its label never ends in an ellipsis; in a list row a state in words wraps between its words once the name is down to its third, figures never wrap.
- **Customisation principle (user, 2026-09-18):** every card exposes what to show (section toggles such as `show_fan`), which items appear and in which order (subset lists such as `modes: [off, heat, cool]`), and at least two more layouts through `variant`. Chip rows fill the row by default and are content-sized on request (`preset_style`, `fan_style`, `suction_style: chips`). Editors show what the card does by default (`formEditor` / `listsEditor` with defaults): the dial, the mode tiles, every mode the device offers; a default the user leaves as it was is never written into the config. The thermostat is the reference: `variant: dial | compact | ruler`, `modes`, `modes_style: tiles | chips | full`, `preset_style`, `fan_style`.
  An option that cannot act is not shown; one that acts only in a style is shown in that style (2026-10-22, #58). The
  editor asks each field, each row of fields and each list when it can act (`when`), from the whole card — the config
  over the card's defaults, its lists too (a camera of the list asked live), so a house default counts as the card's
  own — and the house. A hidden option keeps
  its value, and acts again when it comes back; it is never a required one. The cases (1.10, #58): the light card's
  *How much colour* only while it shows its colour (its own *Show its colour*, else the house's); a compact lock
  without its rows; how whites show (`light_whites`) only beside "in its bulb's colour" while the bulbs show their
  colours, and on the light card not while its own colour or tone stands in for its bulb's; a tile's light colours
  only for a light, a tiles group's and an entities card's while their list holds one, a tile's readouts except under
  a large tile's ruler (a light that dims, a cover set to a position, a fan to a speed); a tile's and a template's
  colour at rest (`tint`) only where something shows then (a colour, or a tone that washes: never a status's at rest,
  never a template that is always on); the room lights card's colour at rest in tiles alone; the Cameras card's
  `max_live` where a picture streams (the card asked live, or a camera of its list); a room's controls, tiles and
  lights' colours except in a row, its picture for the photo alone, its colour at rest with tiles alone, its lights'
  colours not with `controls: none` (the room's never-read `size` and `readouts` are gone from its editor); the
  appliances card's picture for tiles and whole cards, no fold (`max_rows`) for whole cards, and the list's head,
  colours and actions not where whole cards hide an empty list (whole cards draw the list's head only while nothing
  shows). What is wrong where an option was shown and did nothing is fixed instead: the room lights card's tiles honour
  its `tone` and `show_level`, and a tile's `tint: always` acts without a colour.
- **When off (1.7):** a device card can keep to the essentials while the device is off (`when_off: essentials`; the default `all` shows everything): the head, the state (dial, readout or ruler, dimmed as today) and what wakes it — the mode tiles on the thermostat, the switch and the speed ruler on the fan. What hides is what has no use off: the thermostat's presets and fan speeds, the fan's presets, oscillation and direction. "Off" is the card's own (`stateOf()` / `expect()`), so a mode or the switch tapped brings everything back in the same render, before Home Assistant answers, and below the tile under the finger — nothing moves under it; Home Assistant resizes as for any `rows: 'auto'`. Covers (tilt, favourites) and media (sources, volume) keep everything: those are how they wake. The water heater and the humidifier only have modes: nothing hides. `layoutHeight` stays the on height (the automatic dashboard reserves it), and so does the card unavailable, unknown or missing (§ Surfaces).
- **Modes in their order (1.9, #46):** a thermostat draws its modes in the order its `modes` list gives them, and
  without one in a single order (`modeOrder`): a climate's in Home Assistant's (Off first), any other after them in the
  entity's own; a water heater's operations as listed; a humidifier's Off, then its modes — a water heater and a
  humidifier show their first six unless the list names more. That order is also what the editor shows by default,
  as chips dragged into place, offered from the entity's own modes and worded as the card words them (Fluvy's word
  for a climate's seven and for Off, else Home Assistant's own, translated): a check-box list kept the click order and
  never showed it ("Auto · Aus" on HomeMatic after unticking Heat). The alarm's modes alike, from the panel's
  features. A card's select may take its options from the house this way (`static choices`); the form itself stays
  one static schema.
- **The value in force always shows (1.22, #202):** a row of choices that leaves out the value its device runs at
  — a fan speed its firmware does not list, a mode or a preset the card's own list leaves out, a water heater's seventh
  operation, a select's option its row does not offer, a source past a player's six or one it does not list — draws it
  first as one more choice, in Home Assistant's word (else Fluvy's, else tidied): chosen (the active fill or tile, in
  its tone), at full strength and inert — `aria-pressed` and `aria-disabled`, no tap, no press. Never the dashed ring,
  which says a device cannot be read. Where the row is capped and full (a water heater's and a humidifier's six modes,
  a player's six sources, a select's six chips unless its row asks for chips), the last it offers gives way to it.
  `none`, an empty value and a device out of reach mark nothing, and a row that offers nothing stays empty. The
  thermostat's modes, presets and fan speeds, its details sheet's modes, the fan's presets, the robot's suction, the
  helpers' select chips, the remote's and the player's sources (shared `inForce`).
  It is live, so it is not declared: where it adds a row of chips the card grows by it (a player's Bluetooth beside
  TV · HDMI 1 · HDMI 2 takes a second row of two chips: +44), listed in `known-heights.json`.
  The pencil's form and the Dashboards tab say a value of a dashboard's that they do not offer the same way, as it is
  written ("Mini", "15 s"), and keep it until another is chosen.
- **What a thermostat shows:** `show_modes: false` hides the modes and their label (a 128 tile block, 88 as chips);
  `show_current: false` drops "· Now 20.6°" and the dial's sub; `subtitle` replaces the line under the name (empty
  hides it), which otherwise leaves the area out where it is the name ("Garderobe / Garderobe" said it twice).
  `show_stepper: false` with `show_modes: false` is the glance: the head and the readout, the readout the card's tap.
- **Declared heights (1.9):** every card's `static layoutHeight(config)` says what the card draws at a 360 column from
  its config, so the sections grid and the automatic dashboard place cards without gaps or overlaps. The automatic
  dashboard (and `tools/render/heights.mjs`, and the interaction suites that hold a card to its height) count it with
  the house (1.10: `houseHeightOf` in `cards/src/house-heights.ts`, a chunk of its own the strategy imports, so no other
  page carries the reading): what the house says of the card's entity is handed to the card's height function, which
  counts what the entity's capabilities draw — a thermostat's presets and fan speeds, a fan's oscillation and direction
  rows, a cover's position or tilt, a vacuum's readouts, battery, commands and suction, a lock's latch, an alarm's
  modes, a media player's sources, a weather's forecasts, a clock's forecast row, a light's colour or temperature ruler,
  a room's rows and readouts, a helper's range and options, an update that waits or installs. Without the house, the
  config's say and the documented default (Off · Heat · Cool; the oscillation and direction rows; a colour bulb). A row
  the card lays out by measure (filled chips, option tiles, a row of readouts, a legend) is counted with the same rule,
  its words estimated letter by letter (`textWidth` in `shared/heights.ts`, Inter's widths by the kind of letter,
  calibrated on the rows as they draw). A height that depends on live content the config cannot know (a printer's job, a
  calendar's events, the house's appliances, a to-do list's items, the Energy dashboard's devices, a value in force its
  row of choices does not offer) is declared from the config's maximum or its documented default and listed, with the
  reason, in `tools/render/known-heights.json`, which only shrinks. A card that is off, at rest or out of reach is
  reserved its on height.
- **Measured anatomies the declarations follow:** a tiles card is compact by default (76 a row, two a row; `columns`
  held to what a 360 column holds); the alerts and appliances rows start 4 under the head; the photo room card
  starts at its hero (no 20 above) with a 44 readout row 20 under it; the readouts card lays three a row and four as
  two by two; a helpers card is blocks (a number 92, a select's label and chips — its row's own options in their words, #96 — a text's label and field) and groups
  of 60 rows 16 above each group, a time's quick presets 56 under its row; the updates card's rows sit 16 under the
  head (76 installing), its switch a row of its own group; the printer's readouts are rows of three (44, 12 apart)
  and the printing card is 528 with one row; the side clock is 208 analog and 132 digital, its forecast row 60; the
  sensor card is 164 for a word, 276 for several sensors (a line each where a name would not hold its column).
- **Stat tiles a row**: as asked, or measured; and fewer, down to one a row, where a cell would not hold the widest
  figure — a figure never wraps (1.9: the full variant's "21.5 °C" no longer breaks under its number at 211) — or
  would be narrower than a finger's 44 (1.11: three single digits asked in a 172 column were 36 wide; two a row).
- **The readouts card's row is measured (1.27, #294)**: a column for each readout (four two by two in the grid), and
  what does not hold its column gives way first — the names' tracking (the row's, where one would be cut), the
  figures' size (m → s → xs), their arrows, then their unit ("21.4°") — before a column goes, a shorter last row's one
  readout across the row. A name asks its column for 88 at most and ends in its ellipsis past that, as it always did:
  where 88 a column, fixed, laid three as two and one in a phone's 288 (a 360 phone in Fluvy's theme), every name and
  figure that holds 85 keeps one row.
- Energy: see § Energy (1.4) below — the flow, its motion and the companion cards.
- Charts are scrubbable: a mouse over a curve or a bar strip reads the value under it (a finger while pressing, held across the whole chart as it slides; a vertical swipe still scrolls: every surface `scrub()` makes says `touch-action: pan-y` through the engine's sheet, never a card's own rule, 1.27) — the dot, the dashed cursor and the bubble follow, the bubble adds the time ("3.1 kW · 10:15"), the card's big readout shows the scrubbed figure with the time as its label; on leaving, everything returns to now.
- The colour-temperature ruler tints its ticks with a faint warm → cool gradient (amber → cool grey-blue, opacity 0.85) and the knob's dot takes the colour under it; the ring keeps the tone. `temperature_tint: false` gives the neutral ticks of the brightness ruler.
- A row that grows (a wrapped sub, a multi-line to-do) keeps its icon, check and chevron centred on the whole text block (`align-items: center`, never `flex-start` with padding); a control beside a large figure (stepper, play/pause) sits on the figure's 44 line box (`align-items: flex-end` on the row), which centres it on the figure's ink. A row value never wraps; the sub gives way (ellipsis).
- Readout rows in equal columns (legends, totals, min/max/average, the stats strip) are **always centred in their columns**, whatever sits above them — a chart, a gauge, a list — so the row reads as one evenly distributed set (rule of 2026-09-18, replacing the earlier left-aligned-under-a-chart exception). A readout row under a left-aligned title (a tile foot, a meter beside bars) is not a column set and stays left.
- Command rows (cover open/stop/close, vacuum pause/stop/dock/locate) are **action rows**: glyph buttons in equal cells that fill the content column — 2 × 152, 3 × 96, 4 × 68 with a 16 gap — 44 tall, radius 12, page fill, the primary one accent. Never a left-hugging strip of circles, and never a cell under 44: a narrow column first closes the gap (down to 4), then wraps the row into two full rows (§ Narrow columns). Centred media transports stay round.
- Switch off in dark: track `border-strong` (a clear step above the card), thumb `text-secondary`; on = tone track with the dark thumb. Light keeps the page-alt track, hairline and white thumb.
- **A switch out of reach is drawn disabled (1.9):** an unavailable, unknown or missing device's switch keeps its place
  and size and fades to 0.4, as a disabled round or stepper does (`aria-disabled`), in every palette and both modes;
  inside a row that has faded as a whole it fades with the row, as the row's stepper does. A switch shown to someone who
  may only look (the settings panel for a viewer) is read-only, not disabled: full strength, `aria-readonly`.
- Trailing chevrons: glyph right-aligned in its 44 box with a −8 optical margin so the ink sits on the column edge (section meta: −5).
- **Media power and compact controls (1.5):** a player that can be switched on or off carries a power round — the player head's trailing round, the hero's corner (48, on the art's top line and the content's edge; the art gives the corner its 12 px), the mini row and the now-playing strip when `controls` names it. Off, it is the one clear thing to do: "Turn on" in the primary fill, and no dead transport under it (the play round waits for the player to be on). `controls` is an ordered subset of `power · previous · play · next · volume`, each only when the player can take it, drawn in the named order; a row that cannot hold them all lets them give way in an order of need — next, previous, volume, then power; play never, it is the control — as a head's lines do. The mini row holds as many as fit beside a title of 96 (three at a phone's column), its volume round muting where the player can and opening the dialog where it cannot; a column that cannot hold one round beside the art lets the art go first (the compact tile's rule) and keeps one round, the words then being the row's tap. The strip centres the transport, keeps power on its left edge and volume on its right, draws power and volume alone on a player that is off (no dead transport, as the card), and a half column spreads 44 rounds.
  **A player keeps its size (1.9)**: its seek line is always there — at rest, an empty track with its times as dashes,
  while nothing has a length (idle, off, a stream, a player that cannot be read) — and the strip's progress line too.
  Out of reach (unavailable, or gone from the house) it is the whole player in the off skin: the `ban` glyph on the idle
  plate, its name and why ("Unavailable · since 19:00"), the seek line, every round its features offer (the five, and
  the volume and power, for one gone from the house) and the volume, still; the hero's words keep their three lines'
  room; the mini row and the strip their rounds, still. A player gone from the house says so whole: "Not found" where
  "Entity not found" would not hold (the player card); on the strip why it is out of reach takes a second line rather
  than an ellipsis (the art's 64 holds the title and two). The strip's line is its names, each of which may end in its
  ellipsis ("Emily St. John Mandel… · Den", "Hall speaker… · idle"); the state after the speaker stays whole.
- **A robot's readouts (1.9):** the area, the time and the time left are laid out by `statsRow`, as the energy
  family's rows: as many equal columns as hold every label and figure, the last readout across a shorter last row,
  never a cut "Remaining".

## Thermostat: what it is doing (1.21, #185)

One reading (`doing()`, `thermostat/doing.ts`, in the Thermostat card's chunk) for everything that says what a
thermostat is doing: its card's head, its tile, a room's climate row and its details sheet. In order: out of reach (the state's word, the off skin); a window or
a door open (the warning tone); what else holds the heating back (Better Thermostat's own word, neutral); the action
(`hvac_action`, a humidifier's `action`, or another entity's state), in the action's tone; else the mode, in the
mode's. The word is Home Assistant's where Fluvy speaks the page's language, and Fluvy's own is kept as its short
form for a line that holds no more.

- **Nothing new by itself.** A card says the action and nothing else until it is asked: the valve (`show_valve`,
  `valve_entity`, `valve_attribute`), the window (`show_window`, `window_entity`), the battery (`show_battery`,
  `battery_entity`), the action or the humidity from another entity (`state_entity`, `humidity_entity`); a tile and a
  room's row say their mode until `show_action`. What is asked for and not named is found, on the climate itself, on
  its own device, or on the valves a Better Thermostat drives; nothing found, nothing said. A number among a device's
  settings is never taken for a reading.
- **No new rows.** Everything stands in the head: `thermostatHeight` reads none of these keys.
- **The badge** is the word and, beside it, how far the valve is open: "Heating · 42 %", "Idle · 0 %", one pill in the
  word's tone. "Window open" wears the warning's fill. Out of reach the figure goes: the state's word alone.
- **The line** leads with a low battery (20 % or less, `LOW_BATTERY`: "Battery 8 %") in the warning ink
  (`--fluvy-warning`, as a row's warning value), then the card's own (`subtitle`), else the area and the humidity.
  Where the badge steps down (§ Header pattern) the word stands after the battery and before the rest, a warning
  word in the warning ink too: "Battery 8 % · Window open". What follows gives way from its end; in a line that holds
  only one of them the battery stays and the word waits, since a valve whose battery ends does nothing at all.
- **Hidden** (`show_state: false`): no badge and no word in the line; a low battery is still said.
- **A tile** (`show_action`): its line is the word and what it is set to ("Heating · 21.5°", "Idle · 21.5°"), the
  word alone while a window is open or it is off; what does not hold gives way by parts — what it is set to, then the
  word to Fluvy's own, then to the mode — never a cut and never nothing. A large climate tile ends its head with what
  it measures ("20.8 °C", a sensor tile's figure) where it said its mode. Its fill stays its mode's: idle, a heating
  thermostat's tile is still the heat's.
- **A room's climate row** (`show_action`): the same line, fitted to the row. A tile and a row are every page's, the
  reading the Thermostat card's chunk's, fetched as the bundle starts (`doingReading`): until it has landed they say
  their mode, in the same box, and draw again as it lands.
- **The details sheet** says the same word, the valve's figure after it, and a row for each reading the card that
  opened it asked for, between the modes and the options: Valve (`drop`), Window or Door (its glyph open or shut;
  "Open" in the warning ink, "Closed" quiet), Battery (`battery`; low, in the warning ink). They are readings: 60 rows
  with a value at their end, no chevron and no tap.
- **The editor**: one folded group, "What it is doing", on the Thermostat card: the word's switch, then each reading's
  switch beside its sensor's picker, which shows what was found while none is named ("Empty: found on its device").
  What cannot act is not shown: a valve and a window are a climate's, the word's options the word's. A tile's switch
  shows for a climate or a humidifier alone; in a group each such tile has its own, empty until chosen.
- **The automatic dashboards**: one option, Thermostat state: Brief (the default, nothing written) · Detailed, which
  writes `show_valve`, `show_window` and `show_battery` on the thermostats and `show_action` on the rooms.

## Thermostat: the room first (1.23, #215)

After @waphbs's sketch: on a phone the card said the target large and the room as a grey line over it, its modes took
half the card as a 2 × 2 of tiles, and nothing else of the room was said. Each answer is a key, off until asked; the
card a house upgraded to 1.23 draws is the card it drew.

- **The room as the figure** (`focus: current`, the compact and ruler layouts; the dial is left as it is: its centre
  is its knob's figure, and it draws the room already, its dot and its line). The value row's readout is the room's
  reading in plain ink under its caption ("Room"), and the target is the control beside it: the stepper with its
  value between its halves (`stepper({ value, width })`), the value 20/600 in the accent's ink on a room laid out from
  every figure it can show (its ends, a range, Off, a dash), so a step never resizes the pill, under the caption
  "Target". The caption is the readout's label over the pill's 44: the column is the readout's 64, and the row and
  the card keep their height. Beside it, a figure at m keeps the 44 line, so the two captions stand on one line. A
  range says its two ends between the halves, the end it steps in the accent and the other in the text's ink.
  Without a stepper the target stands alone in the accent, the row then the card's tap.
- **Laid out as the value row is** (`fitValueRow`, every figure, never the state): beside, else the target centred
  under the room; where the column cannot hold the pill (a 0.5-step thermostat in half a section on a phone), the
  row is the target's again, the room in its label whatever `show_current` says. Off, the pill stays, still, and says
  Off; out of reach, the room and the target are dashes.
- **Modes as icons** (`modes_style: icons`): the option tile's icon form (`options(…, 'icon')`), 44 tall at the
  tappable radius, its 20 glyph over its 11/14 word, centred, no value, chosen in the mode's tone as the tile is. As
  many a row as keep each 44 wide, 4 apart, the rows as even as they can be (seven in a 320 column: four and three),
  from the count and the width alone (`iconColumns`), so the height the card declares is its count's. Where a cell
  cannot hold every word of the row, the glyphs alone, each word read out and its title.
- **Mode chips in their tone** (`modes_style: chips | full`, a fix): a chosen mode chip wears its mode's tone, as its
  tile and its details sheet's chip do (`modeChoice`); it wore the accent.
- **Readings** (`readouts`, up to four): one row of equal columns 16 under the value (`fv-cols`), each readout
  centred: its sensor's figure in its unit and decimals, in its tone's ink where it names one, under its words as a
  tile's readout says them (`readoutName`: its own name, a measure's word, its sensor's name beyond the card's), or
  its icon where the row's words would not hold (`readoutsRow`). Each is 44 tall at either size and a target that
  opens its sensor's details, or does what it is told. The card declares them as one row of 60.

## A device's state in colour (1.22, #196)

A device card says its state in its circle and its badge (§ Header pattern), and, asked, beyond them: the Lock, Cover
(a blind, a garage, a gate, a valve), Alarm, Vacuum (a mower), Fan and Thermostat cards, in the Light card's words.
Nothing by itself: `tint` is off where the card and the house say nothing, and a house upgraded draws what it drew.

- **The tone is the card's own state table**, as before: a lock's locked and locking the accent, any other state the
  warning; a cover open or moving the accent (a valve's the water's), closed the neutral; an alarm armed the accent,
  arming, pending and triggered the warning, disarmed the neutral; a robot working or returning the accent, its error
  the warning; a fan on its own; a thermostat its action's (the circle, the dial and the ruler its mode's). The card's
  `tone` and `color` stand in for the accent and a domain's tone, never for a status, a warning staying the warning's
  (they did nothing on these six cards before 1.22, though their editor offered them). `state_colors` names a state's
  own (`{ unlocked: danger, locked: ok }`: a tone, a colour, `none`), and the circle, the badge, the word that leads the
  line, the control and the tint all follow it (`stateLook`). A state left out keeps the card's.
- **When** (`tint`): `off`, `on` (while the device is active: unlocked, open or moving, armed or alerting, working, on,
  heating or cooling) or `always` (a rest that has a tone too: a locked lock's accent, an `ok` of the person's). The
  neutral has no colour to show, so a closed cover, a disarmed alarm and an idle thermostat never wash; out of reach a
  card keeps its skin, never tinted.
- **As** (`tint_style`):
  - **`wash`** (the default) is the Light card's lit surface (`litSurface`, `[data-surface]`, § Light colour): the
    tone's fill over the card at the lit floor while active, its rest wash (two fifths of the cap) at rest, its hairline
    the fill's, its inner fills the wash's deeper step, its words at 4.5, the tone's ink at 3 and the hairline at 1.35 on
    every palette and mode — the statuses' too (`litRole` knows the warning, the danger and `ok`, the success).
    The circle and a switch's thumb stand on it as plain-card discs (`is-glow`), as a lit lamp's. Active, the wash is
    over a `card_color`; at rest the `card_color` is its rest. A card's own `color` stands in for its accent here too:
    an accent state washes (and edges) in it, never in the palette's accent beside a knob in the card's (1.27).
  - **What rests on a wash keeps an edge** (1.27, #287): its inner fills stand a plate's step off it (§ A card's own
    surface), and a resting chip, option tile, action key, quiet button and round that is not bare draw the wash's
    hairline round them, as the stepper and the lock's slide always did; a chip chosen or out of reach keeps its own.
    **What is chosen in the wash's own tone** (Heat on a heating card, the active suction on a cleaning robot's accent)
    and what else is drawn in it (the badge, a row's circle) step up with the wash: where the tone's fill stands nearer
    the wash than twice the inner fills' step (a tint near its whole fill), the fill is taken toward its ink until it
    does, its on-fill ink at 4.5 on it and its hairline 1.35 (`chosenOn`, the tone's own `-fill` and `-fill-border`
    redefined on the wash); a tile chosen draws its tone's hairline. A solid palette's fill stands off its wash already
    and is the tone's own. A lit tile's skin (`is-lit`) is no wash: it keeps its rules.
  - **`edge`** is the card's closing hairline alone in the tone's ink (`[data-edge]`, `--fv-edge`, written by the card's
    sheet): 1 px; 2 px on a surface read by its edges (E-ink: `--fluvy-shade` 0, where the edge is an ink already); on a
    card without its border (`card_border: false`) too, the tone being then its only edge.
  - **`control`** is the control alone: the lock's knob, its ring and its dot in the tone (the reporter's mock-up).
    The other five's controls already wear their state (the cover's and the fan's ruler, the alarm's lit mode, the
    robot's command, the thermostat's dial), so nothing more is drawn. The knob takes the tone under `wash` and `edge`
    too: an accent knob on a warning's wash is not gated. Untinted it keeps the accent, a jammed bolt's the warning's;
    tinted, a warning knob says unlocked and jammed alike, unless `state_colors` gives jammed the danger.
- **No dot and no ring is added**; the knob's ring is its own anatomy. The tint eases in (`fv-tint`: background 320 ms,
  the edge's shadow with it), never on the card's first frame, at once under reduced motion.
- **See-through cards** take the wash at their opacity (the see-through writer's), the edge an ink over the background;
  a card the Expander holds draws no surface and no edge of its own (`--fv-held`), so it says its state with its control
  and its words.
- **The editor**: one row after the colours, "Show its colour" (Never · When active · Always) and "Shown as" (Wash ·
  Edge · Control) while the colour shows, then a folded group, "Colours by state", a tone (or None, or a colour typed)
  for each state, named in Home Assistant's own word for it (`stateLabels`). The house's are shown, never written.
- **The house**: fluvy's settings → Appearance → Cards: "Devices show their state's colour" (Never · When active ·
  Always) and, while not Never, "Shown as" (`stateTint`, `stateTintStyle`, settings version 7). The automatic
  dashboards write nothing: their cards follow the house's.
- **One module for a card that shows a tone now** (`cards/shared/state-tint.ts`): `stateLook(accents, config, state,
  usual)` the tone a state is drawn in; `tintOf(accents, config, { tone, accent }, active, house?)` what the card's root
  wears of it (`cls`: `fv-tint`, `is-glow` on a wash; `surface` for `data-surface`, `edge` for `data-edge`; `shown`).
  A card of another kind hands its own house default; a tone that is not a state's (a reading past a threshold) is
  said the same way.

## A gauge's open centre and its badge (1.27, the owner's review of the Stack)

- **The open centre keeps its ink clear of its edge.** Inside a gauge's ticks (`<fluvy-dial gauge>`: the Gauge card,
  an appliance's or a car's dial) and on a read dial's disc, the word over the figure, the figure and its unit and the
  line under them stand 8 inside the ticks' inner ends (4 inside a read dial's disc), measured to their ink, at every
  size. Each line is as tall as its type and 4 more (the figure's 52 at 48, 28 at 24), the word 4 over the figure, the
  lines centred together: a figure that steps down takes its word down with it, into the wider part of the circle. The
  figure is the largest of the dial's sizes (48, 32 on a small dial, then 24, 20, 16) that its disc holds and that
  keeps it and the word clear; its unit steps down with it, three fifths of it (14 at 24, 12 at least), never as tall
  as the figure. Home Assistant's word that stands clear at no size leaves (`dialLabelRoom`, the word as low as it
  goes); a person's label stays on one line, cut with its ellipsis where it stands, the figure stepping down until it
  keeps its first three letters (`NAME_ROOM`, 32), and leaves only where not even those would hold. The ring style's
  word keeps the same distance inside its ring (`ringLabelRoom`).
- **Half a section draws the small dial.** A column that holds no R 48 with the 12 ticks and their 12 of air (the
  card's content under 144) draws a tile's 8 ticks with 4 of air, R 44 at most, the ring and the read dial their tile
  sizes: the dial never runs past the card's padding. The range's two ends keep 16 between them.
- **A badge alone belongs to its dial.** A head that holds nothing but its badge over a ring (no circle, the name
  hidden, no line: the Stack's two voltages) centres the badge over the dial, in the head's 44, so two side by side
  each read as their own dial's. The head's button still spans the row; a passive badge is its face, never a control
  raised over it. The bar keeps its badge at the head's end, over a reading that starts at the left.

## A reading past a threshold (1.22, #204)

A reading may say it is out of the ordinary in a colour: the Gauge, the Sensor card, a Readouts row, a stat tile and a
tile, past a figure the person gives (`thresholds`), the Chart card's list of 1.11 read by the same rule. A card that
names none draws as it did, and never fetches what reads them.

- **The rule** is a pure function of the reading: each threshold colours from its value up (`>=`) or under it (`<`,
  `below`); the reading takes the nearest that claims it, the highest it reaches upward and the lowest it is under
  downward, the nearer of one of each, the one above on an even split; `tone: none` ends a band. Upward alone it is
  the Chart's rule, so its configs mean what they did. No memory, no hysteresis: one reading is one colour on every
  screen and after every view change; a reading that hovers eases between two (the tint's 320 ms), and an alert that
  must not flap belongs to an automation.
- **A value** is a figure, an entity's reading (live, read with the house's states, a unit of its family converted) or
  a template's answer (the card's template feed, the row's entity as `entity`). Pending, failed, empty or words, it is
  left out: never a colour without ground, never a broken card.
- **What takes the colour** is the reading's own marks, and only they: the gauge's dial or bar and ticks, figure and
  circle, its badge saying the band's `label` (the person's own `badge` wins); the sensor chart's curve where it runs
  through a band (the engine's runs, clipped to each band's stretch of the scale, over the sensor's own line), its
  bubble in the band of the value it says (now's, or the finger's), its circle, the label leading its line; the sensor
  tile's figure, circle and spark; a readout's figure; a stat tile's figure and glyph, a stat row's figure and circle;
  a tile lit whole in the band's tone, its fill and on-fill inks a leak's tile's. The rest of a card (its statistics, its
  name, the other readings) keeps its own.
- **A figure in a band is text**: its ink is the band's taken as far deeper (lighter in dark) as it reads at 4.5 on the
  card, the page and the band's own wash (`textInk`, written by the card's sheet on `data-ink`, `--fv-ink`), at the 13
  to 16 px of a stat tile or a readout as at a dial's 48; a status's ink reads so already, a device colour's (held to 3,
  a glyph's) goes deeper in light, never another hue. Its unit stays the secondary ink. The bubble is the classic one
  in that ink, its words the page's, as the plain bubble is the text's with the page's words.
- **Never the colour alone**: a band's `label` and `icon` say it where colour cannot (E-ink, a colour-blind eye). The
  icon stands in the reading's circle (the head's, the tile's, a stat tile's glyph), or 16 in a readout's label line
  before the name; the label leads a line ("High · Voltage · last 24 h", "High · 241 V") or follows a name in its
  label line ("PHONE · LOW", `banded`): the name gives way to it with an ellipsis, the band's words never.
- **The card itself** (`tint`, `tint_style`) is the device cards' design (§ A device's state in colour, the same
  `tintOf` through `bandTint`): `on` while the reading is past a threshold, `always` the same (past none there is no
  colour), as a wash or the card's edge; `control` has nothing to take it. The house's device default is theirs, never
  a reading's. A stat tile fills in the band as a highlighted one does; a Readouts row has no surface of its own and a
  tile is lit already, so neither takes one.
- **The editor** lists a card's thresholds one by one (the rows editor; a row's, Home Assistant's list of objects in its
  form): a tone picked adds one, then its value (a figure, an entity or a template, said under it), under it or from it
  up, a colour of its own, its label and icon. "Show its colour" (Never · Past a threshold) and "Shown as" (Wash · Edge)
  stand over the list while it holds one. The automatic dashboards write none.
- **The reader is lazy** (`cards/shared/thresholds.ts`, its own chunk): fetched by the first card that names a
  threshold, its first frame waiting for it as a see-through card's does for its sheet, so a card is never drawn in its
  own colours a moment before its band's.

## The cover's tilt (1.22, #203)

The Cover card's tilt, asked for (`tilt_style: slats`; `steps`, the readout and its stepper, stays the default), is
the position's twin in the readout anatomy the card already has, with a picture anyone reads at a glance: the window
seen from the room, the blind down. The maintainer's design; the reporter's slats drawing was not understood.

- **The readout**: "Tilt" in the readout's label, the figure (24/28, tabular) with its unit, a degree sign attached
  ("45°"), and after it, 8 apart in the unit's 13/500 ink, the slats' state in words: "Closed" at 0, "Open" at 100,
  "Partly open" between (where the slats turn 135° or more, `tilt_angle`, open is the middle and both ends are
  closed). Where the column cannot hold the words for every figure the tilt can show, the words give way, never one
  figure's and not another's; under the commands at 152 the figure steps down to s, and a label longer than the room
  beside the picture (it-IT "Inclinazione" at 152) stands across the row, over it. Nothing else gives way.
- **The picture** at the readout's end, 44 × 44 on the 4 grid, its bottom on the readout's: a well (radius 12, the
  inset fill) holding a 32 × 32 pane (radius 6) of daylight and five slats across it at a pitch of 6.4. A slat is 1.6
  thick lying level and 5.6 standing, turned about its own middle (`scaleY`), so open is five hairlines over the light
  and shut is the blind's own colour, the slats nearly meeting, the light dimmed to 30 % (`0.3 + 0.7 × open`).
- **Its colours** hold on every palette in both modes, the pane at least 3:1 from a slat (measured over the sixteen:
  the least is 3.2) and each clear of the well: in light the light tone's ink 42 % into the card and the slats the
  text 40 % into the secondary; in dark the light tone's ink half into the text, the slats the text 34 % into the
  card. A see-through card mixes them with its solid card; a surface read by its edges (`--fluvy-shade` 0) draws the
  pane in the card's colour and the slats in the text's ink, their thickness alone saying it. Decorative:
  `aria-hidden`; the ruler carries the value and the words.
- **The control** is the house's ruler 8 under the row, band 44, at the column's width, its ends' words under it
  ("Closed", "Open"; with `tilt_angle` of 135 or more "Closed · Open · Closed"), sending on release as the details
  sheet's does. Dragged, the slats and the light follow the finger; otherwise they ease over 240 ms (transform and
  opacity only), at once with reduced motion. Nothing loops.
- **Where it stands**: in the side column under Position where the column holds the readout and the picture, in the
  first of the column's rooms that does (24 from the ruler and its words, 16, the ruler's words given way). The block
  is then 176 tall where it was 160 and the ruler 176 long, the tilt ruler's words level with the position ruler's
  "Closed": the declared height grows by 16, by config alone. Narrower (211, 172, 152), under the commands at the
  card's width, 16 under them; on a cover with no position, over the commands where the steps stood.
- **Out of reach**: the well in the dashes the commands wear, no light, the slats half turned in the unavailable
  ink, the figure "—", the ruler still. A cover that only opens and closes its slats keeps the stepper.
- **Steps under 200** (a fix on the way): where the side column cannot hold even the stepper's halves, the tilt's
  readout and stepper stand under the commands at the card's width, at the position's size; before 1.22 the stepper
  gave way and the tilt could not be set. Where the column cannot hold the word "Position" either (152, and 172 in a
  long language), its label is the up-and-down glyph, its words read out, and its figure steps down to s where 100 %
  does not hold at m; before, the word ran past the card.

**Presets** (`position_presets`, `tilt_presets`): a control's places as a filled row of chips, 12 under what they
follow, each row adding 12 and its rows of 44 to the declared height. The position's follow the commands that move
it. The tilt's follow its ruler's words where it stands under the commands; beside the position they stand away
from it, after the position's, so they are under its name ("Tilt", the favourites' label: 16, 20, then 8), the row
adding 88. A figure is the card's own
("50 %", "45°"); an end is said in words ("Closed", "Open": the position's in the ruler's own words); the one in force
is lit, as a favourite is.

**A cover counted its own way**: `invert_position` (the cover reports 100 % closed: the figure and the knob are 100
less, what is sent turned back, both commands live), `invert_tilt` (the same for the tilt and its slats) and
`direction: down` (the figure counts how far the blind has come down, "down" after it in the unit's ink where the
column holds it, the ruler lit from the top down to the knob, `origin` 100). Numbers only: the state's word and the
commands are Home Assistant's. `open_label` and `closed_label` name the position ruler's ends; a word of the person's
longer than the ends' 56 ends in an ellipsis.

## The cover across (1.25, #244)

The Cover card's position on one row, asked for (`variant: horizontal`; `full` stays the default): the reporter's
mockup reproduced in the house's forms, the head as every cover's (the circle and its glyph, the name, the room and the
kind, the state's badge). The row is the house's (1.26, #258: one rule and one sheet, `shared/across.ts`): a details
sheet asked for no dial draws its control with it too (§ Details sheets).

- **The row**, 24 under the head: the position's readout at the left in a column as wide as its widest figure (100 %,
  "down" after it where the cover is counted so) or its label, on the 4 grid, and the house's ruler 24 beside it
  taking the rest of the card, band 44, in the house's slider style (`ruler`, `bar`, `liquid`), its knob the ruler's
  ring and dot. The ends' words stand over the ruler's ends ("Closed" at its start, "Open" at its end) on the readout
  label's 16 line, in the ruler words' 11/500 ink; the figure sits 8 under its label, its 28 line centred on the
  band (16 + 8 + 14 = 16 + 22), so the figure reads on the knob's centre line. The row is 60: the declared height is
  228 at 360, by config alone, live or out of reach.
- **Measured, never a threshold**: the ruler keeps 128 beside the readout (a pixel a percent between the knob's stops)
  or the 24 closes to 16, then the word "down" gives way; where not even that holds (a narrow column, half a section),
  the readout stands over the ruler at the card's width, the ends' words on their own line 16 under it. The
  ends say their words where the ruler holds both 8 apart (the person's own words too, `open_label`, `closed_label`),
  else their figures as the card counts them ("0 %", "100 %"; "100 %" at the closed end where it counts down); while
  the fine scale is up, the figures it reads there. The ruler draws left to right whatever the page's direction, and
  its words stand at its own ends.
- **The commands** under the row, 16 apart from it, as the mockup draws them: equal outlined pills, the card's own fill
  and its hairline (as a button on the page's ground stands), at the pill radius of the house's shape, the glyph in the
  secondary ink; the hover, the press, the disabled look and the dashes out of reach are the button family's.
- **The tilt** stands under the commands at the card's width: its readout and stepper, or its slats and their ruler
  (§ The cover's tilt, `under`), its presets under it without a name; the position's presets follow the commands, the
  favourites close the card, as on the full card. A cover with no position draws as the full card does.

## Clocks and calendar

- Analog face = the ruler's ticks bent into a circle: majors R/10 in ink, minors R/20 in border-strong (majors only at R 56); hour hand 0.52 R inside the numerals, minute 0.85 R and second 0.88 R over the numerals to the tick ring, widths 6/4/2 (R ≥ 96) · 5/3/2 (72) · 4/3/2 (56), round caps; only the second hand carries a counterweight (cap radius + 8); the cap is the Fluvy knob without halo or lift, 28 / 20 / 16. Numerals 14/600 secondary at 0.75 R (12/600 at R 56). Plain clocks are accent; a weather clock takes the sky's tone (accent at night, solar by day). Digital time 64/72 at −0.03 em, tabular, ink pulled onto the column (−0.06 em, declared `data-align="optical"`); seconds or AM/PM as a 24 unit on the baseline; date 14/500 secondary — the full date in a 320 column, "Thu 17 Sep" in narrow columns and tiles.
- Calendar: one table of events drives every view. Event rows 60 (time 40 right-aligned + 4 px tone bar 44 + title/sub, past rows quiet); month cells 44 radius 12 on a 46 pitch (today = accent fill, weekends secondary, one 4 px dot per day with events); week columns 44 × 72 with the same one-dot rule (the house's week, "This week"; a rolling week, `first_weekday: today`, #111, is today and the six days after it, "Next 7 days", and rolls over at midnight with the card's minute — a month keeps the house's first day); timeline 24 px per hour, true block heights (12 minimum), pastel blocks with dark ink and a 4 px tone bar, a 2 px accent now-line on the true minute; a block never shows more time than the event has. Calendars never use the accent (accent = today, selection, now, the primary action). A trailing slot may hold a 44 + 8 + 44 command pair.
- **Out of reach (1.9).** A clock whose weather cannot be read keeps its Outside · Tonight · Tomorrow row where it was
  asked for and the weather offers a daily forecast (its features stay written; a weather gone from the house is taken
  at its config), its figures dashes; its line says "Unavailable" (the clock itself never stops). A sun out of reach
  keeps its line and its foot: "Sunrise —". The row is three columns where every label and figure holds its third,
  else two and one (a long language in a narrow column: "HEUTE NACHT"), laid out for the widest degree ("−88"), so a
  reading or its dash never moves it.
- **A calendar at rest (1.9).** While its calendars are read, and while not one of them can be read (unavailable, or
  gone from the house), a view draws itself at rest at the size it declares: its head (the state first in the sub,
  "Unavailable · Thursday 17 September", the date giving way before the state), the month's grid and the week's strip
  without dots, the ‹ › pair still, four event rows as still bars on the page's fill (the loading bars, without their
  shimmer), the agenda's next-day row ("Tomorrow · —"), the timeline's configured hours empty, a tile its date or its
  calendar's name with the word. Only "Could not load events" (every read refused) is still one line under the head; a
  tile then says "Unavailable" at its size.
- **The time steps down before a digit is cut (1.9):** the digital hero's units go first, then the time steps from 64
  to 48 (`.ck-big--s`, the same 72 box); the side clock's time steps from 40 to 32, its units going first, and where
  not even the time alone holds at 32 beside the smallest sheet face (48) the face follows it down to a tile's 24 (the
  face yields to the time); the tile's time steps from 40 to 32 (`.ck-tile__time--s`, the same 44 box) in a tile too
  narrow for it (124 on a phone's 264 section).
- **Lines that are never cut (1.9).** A caption's sky takes the weather card's shorter word ("klare Nacht" → "klar")
  with the date's short form, and after a date it is the first to leave, whole; a weather out of reach says the house's
  word ("Entity not found" → "Unavailable", de's "Offline"). A date with no room even for its short form drops its
  weekday ("18 de set."). The side clock's sun says "Sunrise 07:31", its label's word ("Aufgang 07:31"), then without
  the day period — the form the wider of sunrise and sunset holds at the widest time, so the line never changes with the
  event or out of reach; the face yields to its shortest form as to the time, down to a tile's 24, and where not even
  that holds the line leaves.
- **The calendar in a narrow column (1.9).** The week strip takes the narrow weekdays (as the month's) where the short
  ones would not each hold their column and stand 4 apart. A head lets its circle go, then its badge, for its line's
  shortest form; the week's is "Wk 38" ("KW 38", "Sem. 38", "Sett. 38"), and a state that holds not even alone beside
  the ‹ › pair (out of reach, 211) is the house's dash. The next-day row is "2 events · first at 08:15", "· 08:15", then
  the count alone, which its circle gives way to. An event's place is a name (it may end in its ellipsis, its words in
  its `title`); an upcoming event's time stays whole and its place follows while 40 of it shows. The time column holds
  an all-day event's two words as it holds "12:30 PM", whatever the day holds. "Could not load events" is a sentence: it
  wraps.
- **The temperature outside from a sensor (1.28, #325).** The Weather card, a weather clock and the greeting may read the
  temperature outside from a sensor of the house's (`temperature_entity`: a boiler's outdoor probe), said where the
  weather's figure was, in the sensor's unit and Home Assistant's precision for it (the greeting and the clock's row
  in whole degrees, as theirs). The forecast, what it feels like and the wind stay the weather's. On the Weather card
  the figure is then a button of its own with nothing of a button's look (its pointer, 0.7 under the finger, the
  keyboard's ring): its tap opens the sensor, the circle's still the weather. While the sensor cannot be read the
  weather's own figure is said, never a dash; the hero's large or small fit is measured on what it says.

## Room

- The area card of the ambient sheet, as a card: a **160 hero** bleeding to the card's edges (the room's photo,
  cross-faded in once decoded, under a scrim `rgb(0 0 0 / 0.28) → transparent 55 %` from the foot; without a photo,
  the accent's gradient 90 → 70 → 60), the **name pill** at 20 / 16 from the hero's corner (36 tall, card fill, 15/600,
  a 20 glyph in the accent, 12 before the glyph and 16 after the text, sized to its words on the 4 grid), then **three
  readouts** 20 under the hero in equal columns on one row (what does not hold gives way by measure: below), then the
  room's controls: **category rows**
  (Lights, Climate, Media, All devices — 60, chevron, the hairline from the text's left edge) or **inner tiles** two a
  row. The hero and the rows open the room's page (`path`), or the area's settings for an administrator; nowhere to
  go, no chevron. A row's circle wears its tone only while what it stands for is on (1.28, #318): Lights while a lamp
  is lit (the bulbs' colour where the room shows it), Climate while the thermostat works as what it is doing says
  (heating, cooling; a window open holding it back is the warning), Media while the player is on; out of reach, the
  thermostat's and the player's are the dashed ring; All devices is an index, always quiet.
- **Inner tile** = a compact tile inside a card: 84 tall, radius 12, page fill, no hairline; on = the tone's fill
  alone with the tone's ink and a card-fill circle; off = a card-fill circle with the text ink (a pastel circle on
  the page ground would read as lit). Two a row, 8 apart; a name steps to 14 under 200 and may end in an ellipsis
  (long names belong to `controls: rows`).
- Compact surfaces write degrees without the unit — "4 of 10 on · 21.4°", "Idle · 22.8°" — the readouts keep "°C".
  Where a person or a card reads temperatures in another unit than the house's (1.28, #316), every bare degree of a
  temperature says it, attached as the degree is ("Idle · 73°F", "Now 69.1°F"), so no figure is ambiguous (a
  bearing's and a rate's stay as they are); a pair says it once, after it ("62° / 47°F"). A setpoint there is shown
  as it is, rounded, and a stepper goes to the device's own next setpoint, never a grid of the unit shown. A day's row of the weather gives its circle, then its "Today", to its name and figures before a
  word of the calendar is cut (the weekday in its place, as a column of the strip does).
- **Weather · compact (1.5):** the hero folds into one head row — the 44 condition circle, the name (an ellipsis as names may), "condition · high / low · feels · wind" as the sub, fitted by `HeadFit` (the optional segments leave from the end, then the circle gives way: the words say the condition), the temperature at the end as the compact family writes it ("18.0°", 16/600) — over the hour strip and the days ahead as the strip's 64 columns (the weekday, the day's glyph, the high and its low in the secondary ink), as many as the width holds — fewer while the widest pair would not keep 4 px clear in its cell, `days` the most — starting after today, which the head already says. A condition the line cannot hold even in the circle's room (fr's "Partiellement nuageux" at 211) is the glyph's to say: the circle stays and the line begins with the day's figures, whole.
- The **tile** variant is a head (44 icon circle, the name, the count and the climate as its sub, "opens" as the
  bare 44 chevron with its ink on the column edge) over the inner tiles; the **row** variant is the compact tile
  itself (76), two a row on the automatic dashboards. The head keeps the head's rule (`show_icon`, § Header pattern): at
  211 the circle gives way where that makes the name whole beside the chevron ("Living room", "Wohnzimmer"), which takes
  48 of the line (its 44 and the 12 before it, less the 8 its ink stands past the column edge).
- Compact tiles measure their container's content box: the name steps to 14 under 168 inside (200 outside), the
  icon leaves under 96 inside (128 outside).
- **What a room holds (1.9, #39).** One rule for the card and the automatic dashboard (`areaContents`,
  `holdsSomething`): a room holds something when it shows an entity (one with a state, not hidden, not a config or
  diagnostic entity) or gives a reading. The area's entities come from the registries, never from the states a
  first reader happened to see: an entity whose state arrives late (Home Assistant still starting) is in the room
  the moment it does. A room counts what is on once: its "Devices on" readout, its line ("1 of 1 on · 20.5°") and its
  "All devices" row count the same devices — what the card shows — by the same rule (a heating thermostat and a playing
  speaker are on, a sensor never is), so a room with only a thermostat never reads "0 of 1" above "1 of 1 on".
- **A room's page shows everything its card counts (1.11.1, #76).** The page the card opens (`custom:fluvy-home`'s and
  `custom:fluvy-rooms`'s room subview) starts from the card's own count (`areaContents`) and puts each entity in one
  part (`roomParts`): its thermostats, lights, blinds, garage doors and gates (each a cover card, as the security view
  draws them), fans, players, plug tiles (their power and energy beside them), readings, openings and safety sensors
  — doors, windows, motion, leaks, smoke, gas — on one Openings card titled Sensors for the room (it folds after its
  rows), cameras, and the rest as rows under Devices; an appliance's own entities are its whole card's, across under
  the page. Every list keeps the house's order and its cap with its "N more" row, so "5 devices" on the card is five
  things on the page or a row away from it — never fewer.
- **A room's readings**, as Home Assistant's own area card finds them: the sensor the area's settings name, while it
  has a state, hidden or diagnostic too (the area's settings offer those); else a sensor of that class it shows, the
  first that reads a number (a dead one never hides a working one), else the first, its readout a dash; else its
  thermostat's own temperature (a thermostat or humidifier gives a humidity only where it measures one). Never by a
  unit alone: a "%" is a battery as often as a humidity. The card's `temperature_entity` / `humidity_entity` come
  first, a sensor or a thermostat. A thermostat's reading is written as the thermostat writes it: a tenth of a degree
  in the house's unit, a whole percent.
- **An empty room keeps its anatomy**: "empty" is what would draw nothing — nothing shown, no reading, no tile asked
  for (`controls: tiles` with `tiles`). The photo keeps its hero, the tile its head with the line, the chevron, the tap
  and the hold; the language's empty panel stands where the readouts and controls would be (20 under the hero, 16
  under a head), so the photo card of an empty room stands 60 taller than one with only its two readouts (320 against
  260 in a 360 column, 352 with a two-line hint) — not the same height, and not meant to be. For an administrator,
  when the area keeps entities out, the hint says why and the way out: "2 hidden or diagnostic entities · choose its
  sensors in the area's settings" (never counting a registry entry without a state); the way out leaves first where
  the hint would run past three lines, the whole hint where even the why would — measured as one whole line in the
  hint's type, never in its 380 measure (a probe in that class stops at 380, and every long hint then passed for three
  lines: up to seven at 211).
- **The name pill** gives way as a head does: the glyph first, where the name and the glyph do not both hold the hero
  less its 20 sides (half a section), then the name to its ellipsis in a pill as wide as the hero allows (a name may;
  a content-sized pill never cuts what it holds).
- **The name at the top (1.19, #159).** `name_position: top` stands the same pill 20 / 16 from the hero's top corner:
  it has the hero's whole width (its glyph back where the quick actions had taken its room), and the foot is the quick
  actions' alone, as many as the hero's width holds with nothing before them (five at a phone's 328, three at 211, two
  in half a section, which holds none beside the name). The scrim then falls from both ends: `0.28 → transparent 50 %`
  from the top for the pill, `0.24 → transparent 45 %` from the foot for the rounds. `bottom` is the default: nothing
  moves until it is asked for. The photo's alone (the tile's head and the row have no picture to carry it).
- **The readouts on one row (1.19, #159).** Every readout keeps its equal column, 16 apart, and what does not hold
  there gives way in order, each step measured in the readout's own classes, never by a width (`readoutsRow`): **the
  labels' words to their icons** (16 in the label's own 16 line and ink, centred over the figure: the thermometer, the
  drop, the power sign; the words stay in the readout for a screen reader), **the figures from 20 to 16** (s → xs),
  then **their units to the short form a compact surface writes** ("21.4°" with its degree attached, "3/10"). The
  labels and the figures are decided each on their own line: words that hold stay over figures that shrank (Japanese
  at half a section). Only where the shortest figures still hold no equal column (three in half a section: thirds of
  26 and 33) do the columns give way, as many as hold, a shorter last row taking the whole row; no label, figure or
  unit is ever cut. In a 360 column the words hold in English; a phone's 328 draws icons in English and Dutch alike,
  211 the short units. **The row's height is its config's, never its sensors':** a readout is 44 tall whatever size
  its figures take (its label's 16, 4, the figure's 24), the smaller figure's 20 line standing where the larger one's
  ends, 8 under its label as a readouts card's does, and 24 without its label; and the row is laid out for the figure
  each kind usually writes (two digits and a tenth of a degree, two of a percent, every device on), or for what it
  reads where that is wider — so a dash out of reach, a single digit or nothing on never moves a column, a size or a
  unit, and a figure wider than usual is still never cut. `readout_style: wrap` keeps the words and lets the columns
  give way first, as every other card's row does (`statsRow`) and as the room's did before 1.19; `readout_labels`
  writes the labels one way — `words` (the row wraps where they would not hold), `icons`, `none` (the figures alone on
  the row's top: 20 shorter) — where `auto` is words while they hold. The declared height counts one row (20 and its
  44, or 24 without labels); where the words must stay (wrapped, or asked for as words) it counts the rows they take in
  the reader's language.
- **The category rows** give their circles to their words where a word would not hold beside its chevron (fr
  "Lumières" at 211), every row with them, as every list does (`rowsKeepIcon`); so do the fan's Oscillate and
  Direction rows beside their switch and chevron. "All devices" is a row only where the room has a device: a room of
  sensors alone shows its readings and no rows (its photo stands 244 tall, its tile 84: its height says so too).
- **A plug that files its settings as none (1.13).** A switch counts where its device is a plug: Home Assistant calls it
  an outlet, or its device has none of an appliance's controls — or (some Tuya and Zigbee2MQTT plugs, which leave a
  countdown `number` or a power-on `select` without a category) its one switch stands beside a power or energy reading
  with no control but numbers and selects. An appliance's option switches stay out: it has several switches, or a
  start button.
- **A room's own say (1.13, #95).** `include` counts what the rule leaves out, `exclude` leaves out what the room shows
  (its count, its rows, its readings, its default tiles and quick actions): entity ids, patterns of ids (`*`, matched
  as characters, never as an expression), device ids, domains. An entity or a device named whole comes from wherever its
  area is; a pattern or a domain reads the room's own; what a room includes it keeps whatever it excludes. The
  automatic dashboards take the same per room (`rooms: { <area>: { include, exclude } }`): the room's card, whether it
  is shown, and its page.
- **Quick actions (1.13, #113).** Rounds at the room's end, the room lights' rounds (§ Room lights): 44, 8 apart, its
  glyph, on its colour's fill and a 2 px ring 4 inside its edge to its level from the top while any of it is on, the
  neutral circle while none is, the dashed ring when none of it can be read (no tap; a hold still opens it). By default
  the room's lights (their ring: the room's light as a share of all it could give, an off lamp at 0, a dimmed one by
  its brightness, each lamp once) and its blinds (their ring: their mean position; never a door, a gate or a garage);
  `quick_actions` orders the room's `lights`, `covers`, `fans` (their speed) and `media` (their volume while they play)
  and any entity, each with its own name, icon, tone, colour and actions. A tap is the set's switch in one call — off
  while any of it is on, else on; blinds stop while they move, else close when open and open when closed; players pause
  what plays, else play — and an entity's the house's own toggle (a lock locks at once and asks before it unlocks,
  1.23: Home Assistant's dialog, as anywhere a tap toggles one); a hold opens an entity's details, a set of one's
  too, and a set of several where the room opens (none where it opens nowhere). **Where:** the head's end, before the
  chevron, 12 after the words; the compact row's end, 12 after its words; the picture's foot, 20 from its edge and
  centred on the name's pill (12 from the foot), each round that is off on the card's fill as the pill is. Inside a lit
  row every round is a card disc, as the row's own circle is, a lit one in its colour's ink with its ring. **How many:**
  as many as the line holds once the room's own anatomy has its room — the head's circle (56) and chevron (48), the
  pill's glyph (28) and sides (28), the row's circle — and the name 96, or its whole width where shorter; none in half a
  phone's section (152, 172), and beside "Living room" at 360 two in the head (with its chevron), three on the picture.
  Never a line of their own: the card's height is its config's. A press on a round is the round's, never the room's (its picture's, its row's or its head's button);
  `show_quick_actions: false` hides them.
- **Their states (1.22, #205).** Asked for (a round's `show_state`, else the card's `show_quick_states`; none by
  default), a round grows in its own fill into what holds its state, its words never cut: **a key, its words under its
  glyph** (the default, and the Rounds card's key since the owner's review of 1.25: 64 tall at a tappable's radius, as
  wide as its words and 12 a side, 8 where the line is tight, 44 the least; the glyph 12 from its top, the words 4
  under it in 12/600 on their 16 line — a pill's curve brought "640 ppm" against its edge) or **a pill, its words beside
  it** (`quick_state_position: beside`: 44 tall, the glyph where the round has it, the words 8 after it in 15/600 and
  16 after them), on the 4 grid, tabular figures. Neither has a ring: its words say the level the ring drew. What it
  says: that level where a person reads one ("57 %": a set of several
  lights, blinds or fans, the share its ring draws; a light that dims, a blind that says its position, a fan its
  speed), else Home Assistant's own state as it is drawn (a tap's at once) — a reading with its unit in the house's
  decimals ("21.5 °C", "48 %"), a door's "Open", a light that only switches "On", a set off its first member's word;
  "—" out of reach, in the dashed ring. Off it rests on the neutral fill in the text's ink, lit in its colour's fill and
  ink, as a round; a reading (never on) that names its own `tone` or `color` wears it at rest. The rounds keep their
  count and order; the states go in the room they leave, every one in the longest form they all hold in — whole, then a
  temperature with its degree alone ("21.5°"), a large count in short words ("12K lx") — a key's words 12 from its
  sides in every form before they stand 8 from them, the last left out where even that does not hold, its round a
  round again (beside a phone's row holds two; under, as many as the rounds). A reader hears every state whole,
  drawn or not. Under their glyphs every round stands at the block's top, the glyphs on one line, and the row and the
  head are 20 taller whatever the width draws (96, 64: the config's, as the photo's foot is, where the keys' feet
  stand on the name pill's, 16 from the foot); beside, nothing moves.
- **The readouts alone (1.27, #292).** `variant: readouts` is the photo's row of readouts on the card's own surface,
  nothing else: no picture, no pill, no rows, no quick actions — the card's 20 all round and the row's 44 (24 without
  labels), 84 in all, as the reporter's phone, wall tablet and Nest Hub asked. The card is the room's button (its tap,
  hold and double tap, where it opens as ever; pressed as a tile is), named after the room for a screen reader.
  `show_name` (off by default) stands the room's name over the row: its glyph 16 in the accent, as the pill's, 8 before
  the name in 14/600 on a 20 line, 12 over the labels (116 in all); the glyph gives way first where both do not hold
  the line, then the name to its ellipsis, and `show_icon: never` keeps it off. The row gives way as the photo's does
  (the labels to their icons, the figures to 16, then to their short form), and past that **the last readouts leave**,
  one by one, never a row of their own nor a cut figure: half a section holds the temperature and the humidity of the
  three. A room with nothing to read says so in the empty ink where the row would be, as tall. Out of reach, a dash in
  each figure's place, the row as it was.
- **What the readouts say (1.27, #292).** `readouts` lists them in an order of one's own, under the photo and alone:
  the room's own by their words — `temperature`, `humidity`, `lights` (how many of its lights are on, "2 of 3", the
  bulb), `devices_on` — and sensors, each with its own name, icon, unit and decimals, named as a tile's readout is
  (a power's word, "CO₂" for "Living room CO₂" on the living room's card) with its entity's icon where it names none.
  A word of the room's it cannot give (no lights) is left out; a sensor gone from the house keeps its place, a dash.
  Without a list, the climate and the count as ever (`show_climate`, `show_count`, which the editor leaves to the list
  once there is one). A room that lists its readouts is never empty, as one asked for its tiles is not.
- **The square (1.28, #343, after @zoic21's mockup).** `variant: square` is a room for a grid of rooms, two a row on a
  phone and four in a desktop's section (`grid_options` 6, 3 the least): on the card's own surface and its 20, the
  room's **name** (16/600, the card title's) at the top's start; its **reading** 12 under it on a 44 line, the first of
  what its readouts say that the room gives (`readouts`, else its temperature, its humidity, its devices on, as a
  strip's) as the large readout writes it (40/600, its unit 16 in the secondary ink); at their end the **corner**: the
  room's picture (shown whole, `picture_fit: contain`, for an illustration; filling a tile at a control's radius on the
  page's second fill, `cover`, for a photo) or, without one, its icon's 44 circle, lit while anything of it is on and a
  button of its own where it answers of its own (`show_icon: never` keeps it empty); then a **hairline**
  (`show_divider`) 16 under the top and the room's **quick actions** 16 under it, the room's rounds with every option
  they have (§ Room, *Quick actions*, *Their states*); a room with no round to draw keeps the line's room and draws no
  hairline over it, its top where its neighbours' is. The card is the room's button, pressed as a tile is; a press on a
  round or the circle is theirs, raised over it. **Its height is its config's**, 192 (20, the top's 76, 32, the rounds'
  44, 20), 212 with the rounds' states under their glyphs, 116 without quick actions: a room that gives nothing to read
  keeps its reading's place (the reporter's laundry, which counts nothing), one out of reach writes "—" there, and every
  square of a grid stands level whatever it holds.
  - **What gives way, measured, never by a width**, so every square of one width stands alike: the reading takes the
    largest form the card holds (40, then 24, then its short unit, "21.4°", then 20 and 16; where none holds, as in a
    quarter of a phone's section, it leaves, read out whole, never drawn past the card), laid out for what its kind
    usually reads as much as for what it reads, and never shrinks for the corner; the name is never squeezed by it. The
    corner is as large as the name and the reading leave it beside them both, on the 4 grid, up to the top's 76; where
    that is less than a circle, a picture stands beside the name alone at 32 (the name's line and the 12 under it, over
    the reading's line) and the circle leaves; where even that would squeeze the name, the corner leaves. So a desktop's
    quarter of a section (220) draws a 56 picture beside "22.2 °C", half a phone's section a 32 one beside a short name
    with the reading at 40, and a section's half the full 76.
  - **The quick actions** stand in their line's columns (`quick_align: columns`, the default): the line holds as many
    44 cells, 8 apart at the least, as its width does, whatever the room lists, the rounds edge to edge on them on whole
    pixels, the first on the name's start and the last cell's on the corner's end, the few from the start, as the
    reporter's screenshot stands them, so every room of a grid's width has its lights in one column; a line narrower
    than a round holds none. `across` stands
    them as a line of their own does elsewhere (`roundsAcross`: each in the middle of its share). Asked for their
    states, the columns are as many keys as the line holds (64 the least, a pill 96): keys that fill the line are its
    shares 8 apart, as a line of keys anywhere; fewer stand edge to edge on those columns, each its share on the 4
    grid, as the rounds do.
  - **The second readout** (`show_second_readout`, off): the next of what its readouts say, after the reading on its
    baseline 12 later, its glyph 16 and its figure as an extra-small readout writes it (16/600, its unit 12), in the
    secondary ink; it leaves before anything else gives way.
  - A room with nothing in it says so where its reading would be, in the empty ink, on two lines where one would not
    hold the words.
  - **Two looks (1.28, the owner's review: "the icons, style and colours must be Fluvy's")**, one key
    (`square_style`), the same anatomy below the top and the same heights, so a grid may mix them and stay level. What
    is above is the reporter's (`picture`); **the house's (`icon`)** draws the room as its other cards do: the room's
    glyph in its 44 circle at the start of the top's first line (Fluvy's drawing of that kind of room where the area's
    icon names one, `ROOM_ICONS`: the sofa, the bed, the pot on the boil, the hanger; the card's own `icon` first; Home
    Assistant's where Fluvy has none), its reading at that line's end as what trails a head, and its name under them,
    12 lower, on its own line (its second readout at that line's end, where the name leaves it room). **The card is a
    tile**: while anything of the room is on (its count's rule) it is lit as a tile is (`.fv-card.is-lit` in the
    accent, or the card's colour: its tone's fill, hairline and ink), its circle and its rounds discs of the card's
    fill in their own inks, its hairline the tone's; at rest the card's own surface and the neutral circle. The reading
    takes 40, 24, then its short unit beside the circle, then beside the head's smaller 40, and only then the circle
    gives way (a head's rule) and the reading has its line, down to 16 and then none, as the picture's look; it is laid
    out for what its kind usually reads 12 clear of the circle, what it reads now
    coming as near as 8 (Inter's figures differ by a few pixels round their point, so a grid never mixes circles). So a
    phone's half section draws the circle and the reading at 24 beside it, a desktop's quarter the reading at 40. By
    default a room with a picture takes the picture's look, and one without the house's, as the Room card takes its
    photo where the area has one.

## Map

- The head is about the people (a person glyph in the leading circle); the map is what the trailing round does
  (`/map`). The sub counts who is home.
- **Zones as columns** of whole pixels computed from the content width (320: 4 × 80 with no gap, 3 × 104 with 4
  between, 2 × 160): a 44 icon circle (home = presence tone, a zone = its own icon or the pin, away = the walking
  figure, unknown = a person outline in the dashed off ring), 12, an 11/600 uppercase label, 12, a stack of faces 44
  high. Two faces at most, overlapping by 8 with the card's 2 px ring, initials 13/600; three or more fold to one
  face and a "+N" disc of the same size (page fill, 13/600 secondary). No presence dots in a stack (the column says
  where) and no count row (the fold's number and the sub carry it). Card 228.
  Where nobody can be placed (every tracker out of reach) the places keep their columns, empty — home and the zones,
  asked for or the house's — beside the faces that cannot be placed (1.9: the card keeps its size).
- **Rows**: one a person — the 44 avatar with its presence dot, the name, where they are as the value ("Home",
  the zone's name, "Away · 26 km" only when distance is asked for and the fix is good, "Unknown").
- The **map** variant is Home Assistant's own map card on a plate (16 radius, 1.6:1 or square); it falls back to the
  columns in silence where the card helpers are missing. The map fills the plate (it lays out as in a section's
  grid: in its own square under a 1.6:1 plate, what it fitted to the people sat under the plate's middle, 1.23,
  #220), is made once the plate has a box (in an Expander, a Swipe's page or a sheet), and is fitted to the people
  again each time the plate's size settles otherwise, by one observer of the plate, never a timer. What makes it is a
  chunk of its own since 1.26 (`ha-map`, fetched by the first card drawn as a map), which the Vehicle card's mini map
  shares.

## Compass (1.23, #209, by @twodrops)

A bearing on a 360° ring, drawn as Fluvy's dials are: the wind from a weather station, a car's heading, the sun's
azimuth. Two shapes of its own, its arrow and its chevron, and a classic compass's bezel; every other part is a
control the house already has, read.

- **The ring** is the gauge's: R 96 from a 240 column, in a 240 box, down to the column's on the 4 grid (as the gauge,
  `(width / 2 − 24)`). Its face (`face`) is a classic compass's by default, or 1.24's ring of ticks.
- **The classic face** (1.25, #247, after @twodrops' own design): a bezel band 12 wide (6 under R 72) in the well's
  quiet fill (`--fluvy-inset`, the page's colour on a plain card: the wash's deeper step on a washed one, see-through
  on a see-through one), its outer edge 2 past the ring so the letters outside it keep the ring's box and the card is
  as tall as with the ring; the ticks across it, hanging from its outer edge in the dial's 2 px round-capped strong
  hairline, every 7.5° (three to a sixteenth, every 11.25° under R 56): the rest 5 long, every 22.5° 8, every 45°
  across the band; each cardinal point's bar 3 bold, from the hairline (2 inside the band without one) to 2 past the
  band toward its letter; on a large ring (from R 72) a 1 px hairline in the border round the open centre, 5 inside
  the band (a smaller ring's centre has no room to spare for one). The four letters stand outside the band, 5 clear of
  it where their box meets their bearing, upright wherever `north_offset` turns the ring, 16/700 (14 from R 40 to 56,
  12 under), north in the card's ink and the others in the secondary's. They keep their column: the room from the
  ring's centre to the column's nearer edge across (the ring's box beside a compact card's reading), the ring's box
  down; a long word steps all four down together, 16 → 14 → 12 → 11 (Polish's "Wsch" holds at 16 in a desktop's
  section, at 12 on a phone's), and where none holds (Polish in a narrow column) they stand in the band's place at
  11/600 tracked, the band and its ticks giving way round each in arcs, as the ring's do. The pointers ride the band's
  middle (4 inside the ring on a full one), a dot on it clearing the ticks under it as the arrow does, and lit ticks
  span the band so the bearing's sixteenth reads as one arc. The open centre's lines are as wide as the dial's disc
  holds and, here, as the circle inside the hairline (else the band) holds them where they stand, 3 clear: the word
  over the figure and the line under it (43 from the middle on a large dial, 35 on a small one) and the figure's
  digits (18, 12), so a long word leaves rather than runs into the band. Without ticks the band, the hairline and the
  letters stay: a plain bezel.
- **The ring of ticks** (`face: ring`, 1.24's look): the dial's ticks (2 px, round caps, the strong hairline; 12 long
  every 45°, 7.2 between, every 5°, every 10° under R 64). The four cardinal points stand in their ticks' place, in
  the ticks' band, 11/600 tracked as a dial's label, the weather's words in the page's language, north in the text's
  ink and the others in the secondary's; `north_offset` turns the ring (east at the top for a window facing east) and
  the letters stay upright. Without ticks, a 2 px ring in the hairline is the knob's track.
- **The letters** are words laid over the drawing (each centred where it stands, `aria-hidden`: the line under the
  figure says the bearing), so the measurer reads them as it reads every word: inside their card, over no other.
- **The bearing** is marked by the compass's **arrow** (the default, 1.23 polish: "compasses usually have an arrow"): a
  compass needle's head, isosceles and slim, symmetric about its axis and of one ink, laid across the ring where the
  bearing is and pointing out from the centre to it, as a compass needle's head points on its ring (the owner's call,
  1.23 polish). `arrow_points: inward` turns it, and a second bearing's, the other way round: pointing in at the figure,
  as a bezel's index points at its mark and the wind blows from its bearing. It stands in the knob's place, as long as
  the knob the ring carries is wide (for the thermostat's 36: 35 long and 17 wide, from 12 inside the ring, at the open
  centre's edge, to 23 outside it, past the ticks, gently notched 3 at its base: pointing out, its tip the outer end and
  its base at the open centre's edge; pointing in, the other way round; 28 and 20 on smaller rings in the same
  proportions), so it holds its own beside the 48 figure; its corners rounded by a 1.5 stroke of its own ink, lifted as
  the knob is (0 2 2, the palette's share of it) and glowing in dark as a lit tick. A two-tone facet, a fold down its
  axis or a deep notch reads as a paper plane or a cursor at an angle (248°): none of them. It turns to a new bearing
  the short way round (350° to 10° is 20° clockwise) and settles there on the house's spring (640 ms; still under
  reduced motion). What it covers gives way, never cut: the ticks it would touch (4 clear of their lines) fade out and
  back as it leaves, and a cardinal point it stands on fades as well, as does a point under a knob's halo or a dot,
  where the letters were cut before. Or the **chevron** (1.25, #247, @twodrops' pointer in the house's idiom): the
  knob's disc and 2 ring in the tone's ink (its size: 36, 28, 20) with a chevron of the same ink and stroke in it, 0.4
  of the disc wide and 0.22 deep, pointing out or in as `arrow_points` says; it turns as the arrow does (the short way
  round, on the spring), lifted as the knob is, its halo of the card (6 round its ring, a layer of its own under it,
  turned with it) cutting the band and the ticks; the second's in the secondary ink and flat; in a row the chevron
  alone across the track (8 wide, 5 deep), the circle having no room beside the row's. Or a control read: the
  thermostat's **knob** riding the ring (36, 28 on a small ring; its dot, its lift, its halo cutting the ticks), the
  ring's **ticks lit** across the bearing's sixteenth (11.25° either side, the gauge's lit ticks, glowing in dark), or
  the dial's **dot** outside the ticks (3, as the thermostat's current reading; on the classic face's band). A second bearing to compare against (a 10-minute average, the sun) is drawn under the first in the
  secondary ink: a dot by default; its arrow, where it is asked for one, is the same head unnotched, its outline alone
  (1.5) and flat, never a second filled arrow beside the first (a notched outline is the paper plane again). Each
  pointer is a layer of its own over the ring, the second's under the first's. Nothing is marked where the bearing
  cannot be read.
- **The open centre** is the gauge's dial's: the word over the figure (11/600 uppercase: the person's `label`, else what
  the figure is, which leaves where its line cannot hold it), the figure at the largest of the dial's sizes its disc
  holds with its unit (48, 32 on a small ring, then 24, 20, 16), and under it the point and the degrees ("WSW · 248°",
  13/500, the point 600 in the text's ink), one line in the room the word over the figure has: the degrees leave where
  they would not hold beside the point, and where the point alone would not hold (Polish "Wsch-Pd-Wsch" in a ring of 60,
  which ran under the pointer) the degrees are said alone, or, where the figure is them, the line stays empty in its
  place. The figure is the card's sensor, else a weather entity's wind, else the bearing itself ("291°" over "WNW").
  Under R 56 (half a section) the ring holds the pointers alone, and the figure, the point and the degrees stand under
  it as a readout, as tall in every language and whatever it reads: a word that leaves keeps its line (the gauge's bar's
  rule), and the point's line stays one line, the degrees leaving it where they would not hold beside the point (Polish
  "Zach-Pd-Zach" in half a section).
- **Words**: a bearing is read in degrees or in English's sixteen letters, never another language's (German's O is East,
  Spanish's West); it is said in the page's language, a point between two as the language joins them (`compass.point16`:
  "NNE", 北北東, "Pn-Pn-Wsch"); 359.6° is 0°.
- **Layouts** (`variant`): `full` (the default, above); `compact`, the head, then a small ring at the column's start (R
  28 in a 104 box, the arrow in a tile's 20 knob's place; a classic face's band 6 and its letters 12 outside it within
  the ring's box, a ring's points in its ticks' band) with the readout 16 beside it —
  the word, the figure at the large readout's size where it holds, else the small one (the extra-small one before it
  would be cut), the point and the degrees under it on one line, the stack centred on the ring — the readout under the
  ring where the column does not leave it a room as wide as the ring beside it (under 224 of content: a phone's
  narrowest section, half a section), by the column alone and never by the figure, so a card out of reach is drawn as
  the live one; the readouts at the extra-small size (204, 260 with them; 76 more with the readout under the ring, and
  in half a section each readout a row of its own); `row`, the house's row (76, 16 in, half a section; the printer's, a
  car's mini): the card's circle ringed by the compass 3 clear of it (R 26.5: its track in the hairline, north's notch
  in the text's ink where `north_offset` turns it, the bearing's arrow across the track (the same head, 14 long and 6.8
  wide, from 5 into the circle to no further out than a knob in small reaches: pointing out, its tip past the track;
  pointing in, its tip in the circle it points at), a knob in small where it is asked for, the arc across its sixteenth
  for lit ticks, or a dot, the second in the secondary ink), its name over its figure, its point and its degrees. The
  row's line keeps its figure whole: the degrees leave first, then the point (the ring says it), then a band's words;
  where the figure would not hold beside the circle, the circle and its ring give way. The row is the card's button, its
  circle a button of its own where it has actions (#179); a row draws no head, no readouts and no letters, and its
  editor offers none.
- **The rest** is the gauge's: a figure past a threshold takes its band's colour (the arrow, the knob, the lit ticks,
  the figure's ink, the badge's words, the card's wash or edge by `tint`); the readouts under the ring are laid out by
  the widest figure they write, never a dash; out of reach the ring keeps its ticks and points, the figure and the point
  read "—" and no pointer is drawn. The direction is said once, in the ring: the badge says the band's words or the
  person's own.

## Several sensors (1.6)

- **The card**: up to three sensors on one card (a room's temperature and humidity). The head is the set's: the
  room's name, the trend glyph in the accent, the window.
- **The readouts**: one per sensor in equal columns, 32 apart with a 36 hairline in the middle of the gap, each centred
  in its column (its circle and its words as one, the words left inside). Each is the sensor's circle in its measure's
  tone, then its name (what it says beyond the head: "Temperature" under "Living room") over its value, at the medium
  readout where every value fits.
- **What gives way**, checked on every name at every step: the circles go before a name would end in an ellipsis; a
  readout without its circle carries its curve's key beside its name (a 12 × 2 line in the curve's ink, 8 after the
  name; none where no curve is drawn). Then the gap closes to 16. Then one line a readout: the name and its key at the
  start, the value at the end on the name's baseline, a hairline across between them. A name that still does not fit
  ends in an ellipsis before its key: the name gives way, its key never does (the key is its own part, never inside
  the name's box). A value never shrinks past the extra-small size, and never wraps.
  A sensor that is not there is named by the last word of its id ("sensor.bme280_humidity" reads "Humidity"), unless
  the config names it.
- **The chart**: one curve per sensor, each on its own scale (the units differ, so a line is read against its own
  readout), in its measure's tone. Fills are lighter (16 %) so no curve hides another. A tone that would repeat passes
  to the next spare one. How the curves are drawn, in the house's style or the card's: § Charts (1.11).
- **Two curves never share an ink (1.9):** two curves are never drawn in inks closer than the palette engine's own
  distance between graph series (ΔE2000 ≥ `GATES.graphSeparation`, 8) on the palette the card wears; a curve too close
  to an earlier one takes the first spare tone far enough (`seriesTones`), a curve with a colour of its own keeps it
  and the others keep away from it. `AccentSheet.inkOf(source)` says what a tone or a hex is drawn in; the tokens
  runtime exports `deltaE` and `GATES`.

- **Scrubbing**: every readout says that moment, written at its reading's precision while it stays in the reading's
  unit (the figure never grows under the finger; a moment in a larger unit, 1.23 kW under 505 W, keeps its own). When
  is a pill in the bubble's colours (the text's ink, the page's words) on the axis row, which is 20 tall for it, the
  hours centred in it; kept inside the axis's width, under the cursor, while the hours give way. Past 24 h it says the
  weekday too ("Tue 09:47"), as the single chart's bubble does. No bubble over the plot, so the scale's top is 12 below
  the chart's (the ink from 17.5). The cursor runs from the highest dot down, under the dots, and sits under the
  finger: the scrubbed box is the drawn width. The statistics are one sensor's, so they stay out.
- **The hours under a chart** (one sensor or several): the clock times at the window's quarters ending in "Now", as
  many as keep 12 between every two, measured in their language — five, else three, else the two ends; a window of
  days says its days ago at its start and middle, three, else the two ends.

## Camera (1.6)

- **The picture**: stills that refresh themselves (as quick as half a second), or Home Assistant's own stream
  (`camera_view: live`: its player, WebRTC, HLS or MJPEG as the camera offers). The stream is one element for the
  card's life: it plays while the card is on screen and for 45 s off it (a scroll past the card is not a reason to end
  a camera's session and open another: some cameras go away under that, issue #28), a hidden tab is left to Home
  Assistant's players, and it goes for good with the card or when the card changes its camera or goes back to stills.
  Where Home Assistant gives no player, or the player gives up, the card falls back to stills and asks again a minute
  later, then less often. In full screen the stream shows the whole picture.
- **The shape**: 16:9 by default, or 4:3, 3:2, 1:1, 2:1, 21:9, or the camera's own (read off its first frame). Its
  height lands on the 4 grid.
- **The fit**: the plate fills its shape (`cover`, cropping what overflows), or shows the whole picture
  (`contain`) on the screen's dark, as a player's bands are.
- **Sharpness**: a still is asked at the plate's width in device pixels (sharp, and no heavier than it needs to be).
  Frames under a second apart cut, as a video does: a fade would never finish.
- **While streaming**: no time pill. "Live" stays.
- **A low picture**: under 108 the time pill goes (the rounds would sit on it); "Live" at the top start and the rounds
  at the bottom end never share a column. The plate never goes under 68 (the rounds, 12 above and below).
- **The camera's own shape** is remembered once read, so the plate is laid out in it before the first frame, and
  checked against the first frame: a camera that changed its shape (another profile, turned upright) is taken and
  remembered anew, one reflow.
- **Over a contained picture's bands** (and full screen's) a pill keeps its shape with a light hairline round its wash.
- **Full screen** has the room a low plate lacks: its clock and its snapshot round are back, and its round says how
  to leave it (the close glyph, "Exit full screen").
- **"Live"** is as wide as its word in every language, never under 64, on one line, on the 4 grid.
- **A narrow plate gives way in order**: on a low plate (the rounds share its rows) the snapshot round goes before it
  would come within 8 of "Live"; then "Live" folds to its dot; on a taller plate the clock goes before it would come
  within 8 of "Live".
- **The rounds over the picture** are a light glass with a fixed dark glyph, alike in light and dark; a pointer's hover
  makes the glass a touch whiter, never the glyph.
- **The live dot** is one vivid red (#f0453a) in both modes, ringed in white at 55 %, so it reads on any picture and
  alone, folded. Full screen never folds it: the word is back with the room. A stale "Live" (no frame for a while)
  fades and is hidden from readers too.
- **The rows under the picture** (and the lock's and the alarm's) give their circles together where a name would get
  less than its 96 beside what ends its row — the value's words, a switch's 56, a chevron's 44; an age takes its short
  form ("21 d", "3 h", "12 min") where any row's full words would not fit, every age of the list alike. A row that
  cannot be read says its state's word, never an age — where the word would be cut, its dashed skin says it alone and
  the word is the row's label. A camera's rows are its history (1.10): each says when it last changed, as the time of
  day (its age once it is over half a day old), unless the row's `secondary` asks for another line — its state, its
  area, an attribute, a template, or none — which it then says as every list does (its shorter form where the row
  cannot hold it whole, read in full). A row's own `tone` or `color` shows on its circle; with neither, the circle
  stays neutral. A row with no `tap_action` of its own opens its entity's details, never the card's tap — the lock's,
  the alarm's and the entities card's rows alike.
- **The same rows under a card of one device (1.26, #262):** the Light, Fan, Cover, Thermostat, Media player and
  Humidity cards take them too, at their foot, 16 under their own controls: the same anatomy and rules, each row 60 in
  the declared height. Not on the compact light, fan or cover nor the mini player; a fan's and a thermostat's wait
  with their presets while they keep to the essentials. A dropdown under its name that would not hold the row on one
  line breaks between its words, balanced on two 20 lines inside its 44, never cut; a state in many words is weighed
  as the rows draw it (prose's 55 % cap is none there), so it goes under its name rather than squeeze it to nothing.
- **Out of reach (1.9)**: unavailable, unknown or gone from the house, the camera keeps its head (the `ban` glyph where
  it is gone), its plate in its shape with the camera's glyph and why, and its rows.
- **Back on screen, and a stream that failed (1.9):** a card put back off screen stays out until the viewport says it
  is seen (`attached = false` on reconnect); a stream that played resets the retry wait to a minute (`streams` with
  `hasVideo`); a live card whose stream could not play says "Stream unavailable" where "Live" stood
  (`camera.stream_failed`; the dot the glass's own white; its dot alone where the words would not fit the plate, the
  words its label), the stills showing meanwhile.
- **One feed, one plate (1.10):** every camera picture — the camera card's, the printer's, each tile of the Cameras
  card — is one feed (`camera/feed.ts`) and, where it has pills and rounds, one plate (`camera/plate.ts`). The feed
  fetches stills only while its own plate is on screen and the tab is in front, one request at a time (one unanswered
  after 30 s no longer holds the next back), keeps the last frame through two failures and gives the plate its off skin
  at the third, holds the stream as one element for the plate's life and ends its session when the camera changes or
  the plate goes back to stills; a picture that changes with its job (a printer's preview) is fetched again only when it
  does. The plate gives way by the same rules at any width: under 100 high its rounds share "Live"'s rows and the first
  ones go before they would come within 8 of it, the last one stays, then "Live" folds to its dot; from 108 high the
  clock, where it is 8 clear of "Live". A tile holds one round (full screen), the camera card two (snapshot, full
  screen); either a speaker too, where asked (1.29, below).
- **Sound (1.29, #348):** `show_audio` (off by default; on the Cameras card a camera's own `audio` too) puts a speaker
  round in the plate's corner beside full screen (the camera card's: snapshot, speaker, full screen), only while the
  stream plays and its shown player says it has sound (`streams` with `hasAudio` and `hasVideo`, read from the player
  Home Assistant shows, so a hidden one still connecting has no say). Every stream starts muted. A tap sets `muted` on
  the same element (Home Assistant's players hand it to their `<video>`: no new session, no restart), and one camera
  is heard at a time on the whole page, across cards (one registry in the camera chunk, no polling): the one heard
  before goes quiet in its own card. The sound ends, and the round goes back to muted, when its stream leaves the
  plate (45 s off screen, the camera out of reach, back to stills), when the card goes or an edit takes its round
  away, when the tab is put away (back, it stays quiet), and when Home Assistant's details of a camera open from the
  card (their player has its own sound). Muted, the round is the plate's light glass with the speaker crossed out
  (`volumeOff`); heard, it is the accent with the on-accent glyph (`volume`), so the one camera heard reads at a
  glance across a wall of tiles. Its label is "Sound" in every state, `aria-pressed` saying which (a toggle's label
  never changes). Where the rounds do not all fit, the snapshot goes first, then full screen (both back in full
  screen); the speaker stays last: hearing the camera is what the tile was asked for. A taller plate holds its rounds
  12 from its sides (three need 172), giving them way in the same order. Full screen is the plate itself, so the
  speaker goes with it, heard or not, beside "Exit full screen".

## Cameras (1.10)

- **What it is (#60, the reader's mockup):** several cameras at a glance — the head (the security camera's circle,
  "Cameras", "Live overview", a round `…` at its end), then a tile a camera. A tile is the camera's plate (the camera
  card's own, `renderPlate`) in the card's shape — "Live" at its top start, one light glass round at its bottom end
  (full screen, that tile's picture alone; on an iPhone, the camera's details), a speaker before it where the card
  asks for sound (1.29, the camera card's rules) — and, 16 under it, a 44 row: its circle,
  its name (15/600) over its line (13/500, a 16 glyph beside it). No clock and no snapshot round on a tile: the camera
  card keeps those.
- **The circle:** the camera's own `icon`, else the one set for it in Home Assistant, else its area's icon, else
  Fluvy's camera — `iconOf` — neutral, as the mockup draws it, motion seen or not (the line's glyph and words say
  it); in the camera's own `tone` or `color` while its line says motion is seen, where it asks one; out of reach,
  `ban` on the dashed ring.
- **The line:** `auto` reads the camera's motion sensor (its own `motion`, else a motion, occupancy or presence binary
  sensor on the camera's device): the running figure "Motion detected", or the eye "No motion"; a sensor that cannot be
  read, or none, leaves it to the camera — wifi "Online" (idle), "Recording", "Streaming"; out of reach, `ban` "Offline"
  (unavailable) or the state's word. A live picture whose stream cannot play says so in their place, `ban` "Stream
  unavailable" ("No stream" where that would not hold, read in full): "Live" folds to its dot on a narrow tile, and the
  line is where it is seen; a live line keeps the room of those short words, so nothing moves when a stream fails.
  `motion` and `state` ask for one of them, `none` (or `show_status: false`) leaves the line out — the row stays 44, its
  name alone.
- **What gives way, every tile's together, in order:** first the lines' 16 glyphs (their words say it), so that the
  circles — the icons people choose for their cameras — stand at more widths; then the circles, where a name would get
  less than its 96 or a line's words (the longest it may say: a line that reads a sensor holds room for both its words,
  so nothing moves when someone walks by) would not hold whole beside one, the glyphs coming back where they then hold;
  then a line whose words still would not hold says its glyph alone, its words its label. At a phone's 360 column (tiles
  of 136) and a desktop's (152) the circles give way in most languages; tiles of about 165 to 200 keep their circles
  without the lines' glyphs (English from 168, German from 180); from about 180 in English and 200 in German the
  mockup's whole row stands.
- **Tiles a row (`columns`):** `auto` one under a 320 column, two from 320, as many tiles of 240 as fit up to four on a
  wide band, never more than the card has cameras; a count asked for is held where a tile would come under 120. Tiles
  are one width on whole pixels, 16 apart (8 for the pictures alone), what a third leaves under a pixel.
- **"Live" at a tile's width:** the camera card's rules — as wide as its word, never under 64; on a low plate (a tile)
  it folds to its dot where it would come within 8 of the round (`live + 12 + 8 + 44 + 12`): its dot on half a
  section's tiles (152, 172) and a phone's (136), its word from a 211 card and on a desktop's 152 tiles in English and
  German; faded while stale; "Stream unavailable" where a live tile's stream could not play.
- **Live pictures (`camera_view: live`, `max_live`):** the first `max_live` (four by default, twelve at most) of the
  cameras asked live stream, the others keep to stills; each tile is a feed of its own — stills only while that tile
  is on screen and the tab in front, its stream one element for its life.
- **The head's round** opens the cameras' sheet (its own chunk), "All cameras" to a reader: the card's title over how
  many cameras, a row a camera (an 80 × 44 thumbnail with the live dot, its name over its line, a chevron to its
  details), and at the head's end a switch "Live" that shows every camera live (up to `max_live`), or none, while the
  dashboard stays open — never written to the card; where the title would not hold beside it, the switch steps to a row
  of its own under the head. A card that streams none (`max_live: 0`) has no switch: it would do nothing. A
  `hold_action` on the card that runs takes the round instead, and the round says "More", as every card's round that
  runs the card's own. The head itself is a button only where the card's `tap_action` goes somewhere without an entity
  (a page, a URL, an action).
- **Half a section:** where the title would not hold whole beside the round, the round steps to a compact row "More"
  under the tiles (its circle by the rows' rule): a control never goes; the sub line goes before a word is cut.
- **Variants:** `grid` (the default); `list`, a row of 60 a camera — its thumbnail, its name over its line, a chevron
  (the chevron, then the thumbnail, give way where a name would get less than its 96); `compact`, the pictures alone,
  as many of 96 as fit (three from 320, up to six), "Live" and no round, each with its name under it (8 + 20).
- **Out of reach:** a tile keeps its plate in its shape with the camera's glyph and the word its line says ("Offline",
  or the state's word; the glyph alone on a plate too low for it), and its row with the `ban` circle and that word; the
  card wears the off skin only when every camera is out of reach. With no cameras: the head and the empty panel ("No
  cameras", or `empty_text`); `hide_empty` hides it.
- **Height:** declared from the config alone (`camerasHeight`): its cameras (listed; an area's as the house counts
  them in `house-heights.ts`, two where it is not there to say), rows of tiles of the card's shape at a 320 column,
  a row of 60 each in `list`. A row of tiles is level: one shape for every tile (the card's `aspect_ratio`); with
  `native`, every tile of a row takes the tallest of its cameras' own shapes (16:9 until a camera's first frame says),
  a portrait doorbell beside a 16:9 camera giving the row its shape, each picture filling it or held whole in it.

## Greeting (1.6)

- **It gives way in tiers, never cut**: 28 with the name; 22 where the name is long; the greeting alone (the avatar
  says who), at 28 again where it fits; at 22; and last, where even that would be cut (a phone's column at the largest
  sizes), the language's short hello ("Hello", "Hallo", "Ciao"). The date and the weather give way under it as before.
- **Whose greeting**: without a `person`, the signed-in user's person (name, picture, more-info); a `person` pins one.

### Its parts and its quick actions (1.26, #260)

Each is off until asked: a greeting that asks for none draws as it always did, and none changes its 60.

- **Without its name** (`show_name: false`): "Good evening" alone at 28; the avatar still says who.
- **A part that answers** (`weather_*_action`, `date_*_action`): its weather (run for the weather entity) and its date
  (what needs no entity: a view, an address, an action) are buttons of their own once one is set. The part stays its
  line of words: the keyboard's ring closes round the words alone (2 off them, radius 8), clear of the greeting over
  it, and a finger has a 44 target laid over the line (12 over and under it, at least 44 wide from the edge the part
  stands on); it dims under the finger as a row does. The avatar keeps the card's own actions; an action that cannot
  run makes no button.
- **Quick actions** (`quick_actions`, a line of their own as a car's small icons: `roundsAcross`): 16 under the
  greeting, **across the column**, as many as it holds, the rest giving way from the end: each 44 round in the middle
  of its share of the line, and where they say their states (`show_quick_states`) every cell a key, or a pill beside
  its glyph, as wide as its share, the first and the last flush with the column's edges — never a group at one end
  (the owner's review of 1.26). The card is then 120 tall; 140 where their states stand under their glyphs, 120
  beside them.
- **A round on the page.** The greeting has no surface, so a round stands on the page's own ground, where the neutral
  circle's fill (the page's) would be lost. It is drawn as a small surface, as the tabs under the greeting are: at rest
  a disc of the card's fill inside the surfaces' edge (the hairline, or the edge a palette read by its edges gives);
  lit, its tone's fill inside the hairline a lit tile closes with, since a pastel fill alone is one step from the
  page's grey; out of reach, the dashed ring on the page, as a tab out of reach. Its glyph and its words keep the
  look's own inks whatever ink the page's background asks of the greeting's words, so a disc reads on the page's
  grey in either mode, on a deep colour and over a picture.

## Tabs on the page (1.25, #241)

The chips card's tabs (§ Controls: tab rows) stand on the page beside the greeting; a wall's header holds four or five.

- **Centred** (a fix): in a row that fills its line each tab's glyph and words stand in its middle, the fitted sides
  dropped on both ends (they were dropped at the start only: every tab sat 8 left); words that render nothing (a
  template's empty answer) draw no box, so the glyph alone is the content and no gap follows it; a glyph keeps its 20
  in any pill, the words giving way.
- **Its icon alone** (`show_name: false`, the card's or a tab's own): the glyph alone in the pill (20 + 32, on the 4
  grid: 52), its name the button's, read aloud and shown under the pointer. A tab with no icon keeps its name.
- **Plain** (`style: plain`, the card's or a tab's own; `pill` the default): no pill at rest, neither fill nor
  hairline, the glyph and words in the page's inks (the secondary; the light ink on a deep background or a picture, as
  the greeting's), a wash of that ink (10 %) under the pointer, where the words take the page's primary ink, and
  under the finger. The open view keeps its pill (the ink pill, or its colour's fill), so the row still says where
  you are. A colour at rest (`tint: always`) is the glyph and the words in its ink, no wash. Height 44, the 36 pill,
  the 44 target and the focus ring are the pill's: only what is painted at rest goes.

## Dashboards (the panel's tab)

- The templates as rows in one card: a created one is a row that opens (accent circle, its url as the sub, the bare
  chevron); a missing one carries its description as the sub and a small quiet button at its end ("Create", 36 tall,
  radius 12) — the row is the tap target, the button says what the tap does; while it is being made the sub says so
  and the row takes no second tap. Then one card of options per dashboard the house has, headed by the dashboard's
  own name: its views as rows (the first "Always", the others switches), each choice as a full chip row, the wall's
  rooms as chips that toggle, then the sidebar switch and *Recreate* in two taps (the armed row in the warning tone,
  "Cancels in 4 seconds"). The preview draws the template touched last. Between the templates and the dashboards'
  cards stands the house's order of its rooms (§ Groups by room, 1.21), from two rooms on.

## Customise (1.20, #170; 1.21, #188)

- **Where**: each dashboard's card in the Dashboards tab opens with a *Customise* row (the sliders glyph, the bare
  chevron; the accent circle and "Customised" once it holds an edit; for someone who is not an administrator a line
  that says whose it is, and no tap). The tap gives the tab's cards over to the section, and its address says so
  (`/fluvy/dashboard/<url path>`); the × in its head goes back.
- **The head card**: the sliders circle, *Customise* over the dashboard's name, the ×; one line of prose (what stays
  automatic); *Views*, the dashboard's tabs as a full chip row in the order they will stand; *Pages*, the rooms' pages
  and the appliances' the same way.
- **The view card**: the view's own icon and name over "15 of 16 shown", an *Edited* badge at the head's end once
  anything of it changed. A tab has two rows: *Show this view* (a switch; the first view says *Always*) and *Place
  among the tabs* ("2 of 9" under it, two quiet rounds at its end, earlier and later; from 648 a caret before them).
  A tap on its words unfolds the tabs under it (1.21) as the open panel does a part: *Views*, a compact row a tab in
  the person's order (the handle, the view's icon, its name, its switch; the first says *Always*), and the two rounds
  take the card's fill there. Under them (1.28, #331) the tab's *Name* and *Icon*, Home Assistant's own text field
  and icon picker as its view editor has them, in the house's field face (one label line and one value line each):
  one over the other, side by side from 648 on the 12 gap. Empty, each says the house's name and draws the house's
  icon in its place; a name in the person's words is the view's in the head, the chips and the tabs at once. Then
  *Cards*: a row a part, in the order they are read; over more than eight, the
  language's search field (the glyph leading), which narrows the rows by a card's name, its kind or the view it
  comes from, read by their plain letters; nothing found is the empty state ("Nothing matches").
- **A view of the person's own** (1.28, #331): *Add a view*, a row under the head card's *Views* chips (the plus
  circle, the small quiet *Add* at its end; never on a wall, which has no tabs), opens the house's bottom sheet: the
  plus circle, *Add a view* over the dashboard's name, the ×; the same two fields (the icon's empty face the grid of
  cards); *Cancel* and *Add*, out of reach until it has a name. Added, it is a chip after the tabs and the open view:
  its head counts nothing until it holds a card, it has no *Cards* of the house's, only *Your cards*, and at its foot
  *This view* with the bin and a quiet *Remove* in place of the reset, armed on the first tap as a reset is. No
  *Edited* badge: it is the person's whole.
- **A part's row**: the icon circle (the accent's while it shows, neutral while it is hidden), its name, and under it
  what it is ("Thermostat") or how much of its list shows ("5 of 6 shown"), "Hidden" or "Edited" before it; at its end
  a caret that says it unfolds, then the switch. An edited part carries a dot of the accent on its circle, ringed by
  what it stands on. Rows are never cut: a long name takes a second line.
- **The handle** (1.21, #188): six dots (a 20 glyph, the secondary ink at 56 %, at full strength under the pointer)
  in the gutter before a row's circle — the card's 20, the 12 of an open row's ground — never in the row's own column:
  the rows keep their geometry. It is a finger's 44 wide from the gutter over the circle's start, the row's whole
  height, and takes no scroll (`touch-action: none`); a tap on it is the row's own. Every part, every entity shown and
  every tab has one; an entity left out waits at its list's foot without one.
- **Dragged** (Home Assistant's own sorting, `ha-sortable` without its styles): the row is lifted where it stands —
  the raised card's fill inside a 2 px ring of the accent with the lift's shadow, radius 16, 12 past the column on
  each side as an open row is, no hairline round it, at full strength under the finger — and it stands where it will
  land: the rows between slide out of its way (150 ms; at once where the page asks for less motion). A mouse also
  carries the browser's own image of the lifted row. Dropped, the ring and the lift ease away in 200 ms where it
  stands; nothing jumps, since the page draws the new order on the same row. What is written is the fewest places.
- **Open**, the row and what it unfolds stand on the page's ground as one panel (radius 16, 12 past the card's column
  on each side, no hairline round it): a row of glyph buttons in equal cells on the 8 gap, on the card's fill with its
  hairline, as buttons on the page are (to the top, up, down, to the bottom — a chevron against the bar of an end —
  the sliders for *Options*, the undo for reset: armed, it takes the accent and a line under the row says what the
  second tap does, in the warning's ink; in a column that would leave six under 44, two rows: the four moves, then
  the others); then, for a list, *Entities* (or *Devices*): compact rows, each a handle and a switch, an open one
  unfolding its own row of buttons, and Home Assistant's entity picker to add one.
- **Options**: the house's bottom sheet in the top layer (a native dialog, 480 at most, 24 from the top or the status
  bar's height where it takes more, its foot over the system's bar): the grabber,
  the card's circle and name over *Options*, the ×; one line (only what you change is kept); the card's own form,
  which scrolls between the head and an equal pair, *Reset* (quiet, out of reach until an option is kept) and *Done*.
- **Your cards**: a label, a line of what they are, and a row with the small quiet *Add* button, which opens the
  sheet. What a person added is a row among the view's, its chevron in the switch's place and the bin among its
  buttons: a card of their own (open, its YAML under its buttons; one of Fluvy's has *Options* too, its own form),
  or a card of another view, named as it is there over "From Kitchen", with *Options* of its own on this view.
- **Add a card** (1.21, #188), the same sheet: the plus circle, *Add a card* over the view's name, the ×; the three
  ways as a full chip row fitted to the sheet's own column (*This dashboard*, *Fluvy's cards*, *YAML*), which stays
  while the rest scrolls. *This dashboard*: one line of what it does, the search field, then a label a view and under
  it a row a card (its circle in the accent once picked, its name, what it is, a switch that picks it; never a
  heading, never one already shown here), over an equal pair, *Move here* (quiet) and *Show here too* (the accent),
  out of reach until one is picked. *Fluvy's cards*: the search field and a row a card without a circle (its name as
  the card picker says it, its description under it, the chevron). A tap opens the card's form in the sheet, under
  its name over *Add a card*: the card itself first, drawn as it will be on the real house and never touched, then
  its form, over *Cancel* and *Add*; while the card refuses what the form holds, its own words stand in its place in
  the warning's ink and *Add* is out of reach. *YAML*: one line, Home Assistant's YAML field, *Cancel* and *Add*.
- **The pencil's form** (1.21, #188) stands in Home Assistant's own dialog, in its inks (`--primary-text-color`,
  `--divider-color`, Fluvy's tokens where they are missing): a row on the theme's card radius with a 1 px hairline,
  64 at least, the sliders glyph, *Customise* (16/500) over what it does (14, the secondary ink), the chevron; it is
  a link, firmed in the primary colour under the pointer, ringed 2 px on focus. 24 under it, Home Assistant's form
  with four fields at most: the views shown, then the template's first choices as dropdowns.
- **Reset**: a row at the view card's foot once the view is edited, and a card of its own under it for the whole
  dashboard (*Back to automatic*), each armed on the first tap as Recreate is.
- **The preview** (the side column, from 1184): the open view as the dashboard will draw it with what is pending,
  its real cards on the real house stacked as a phone stacks them (a section's twelve columns on the dashboard's 16
  gap), inert: it is looked at, never touched. It is built again 160 ms after the edit rests; a card whose config
  stays the same keeps its element, so nothing blinks. Under 1184 there is none: the rows are the page.
- Nothing saves on a tap: every change is an edit of the dashboard's `edit`, counted entry by entry in the bar
  ("Fluvy auto · Customise", "3 changes").

## View tabs (1.5, the dashboard header's)

- Home Assistant's own tabs (`hui-root`'s `ha-tab-group`), restyled by marks on the root, never replaced: a tab is
  still Home Assistant's element, its tap and its keyboard are Home Assistant's.
- **Fluvy** (default): the dashboard's name first (20/600, −0.01em, 24 line; 12 after the bar's 12 padding — on the
  view's column, 24 in — and 12 before the tabs; it never shrinks for them, a long one ends in an ellipsis at 40 %), then the views as words 14/600 in the secondary ink, 12 a side; the open one in the text's ink with a
  2 px accent line at the header's foot exactly as wide as its name. No line under the others, no track.
- **Pills**: the room tabs' pill (36 tall, 16 a side, pill radius, the card fill with the hairline; the open one in
  the selected ink, no hairline), 8 apart, centred in the 56 bar. They are Home Assistant's elements, laid out by it
  at text + 32: the 4-grid rounding of Fluvy's own measured pills does not reach them (nothing blurs: the hairline is
  an inset shadow on whole pixels).
- **Content**: the name (an icon tab writes its `aria-label`), the icon (24, Home Assistant's size), or both (a 20
  icon, 8, the name). A view without an icon, asked for its icon, gets the one its name says in any of the ten
  languages (a mask of the fluvy set in the tab's ink, from an on-demand table); a name that says none keeps its words.
- **The dashboard's name** is a switch of its own in every style: before Home Assistant's own tabs too, and with
  hidden tabs the bar may hold the actions alone.
- **Hidden**: no tabs; the name (when shown) grows and the actions keep the bar's end.
- A phone (`.narrow`) drops the name; the row scrolls under the finger and fades 24 px only where it goes on — its
  start once scrolled, its end while there is more — and keeps 24 px at its end. Home Assistant's chevrons give way
  there; on a wide screen they stay (a mouse has no other way along the row).
- Never in the edit mode, a subview or a one-view dashboard (Home Assistant's own title stays), and never on a
  dashboard that does not wear the look.
- **A tab a room** (1.22, #202: the Rooms dashboard's `rooms_as: tabs`, the Lights and Climate dashboards): the
  rooms are ordinary views, so their tabs are these, in the house's order of its rooms after the first ("All rooms",
  "All lights", "Whole home"), each its area's name and icon. A dozen of them is one row that scrolls on a phone as
  any other; nothing is added to the bar. A kiosk has no header: its way between rooms is the greeting's chips
  (`greeting_tabs: show`).
- The panel's card: a header mock on the card fill with the hairline (radius 12, 56 tall), the four styles as option
  tiles with their glyphs, the content as filling chips, the name as a switch row; *Hidden* and *Original* (Home Assistant's own),
  with nothing more to choose, each say why in a hint (*Hidden*: where the automatic dashboards' chips under the
  greeting are switched on).

## The corner (1.5, the sidebar's head and the header)

- Three choices of the house's (or a person's own look): **Home Assistant's logo** — its house in its blue (#18BCF2,
  24 on the 24 grid) on the menu button, which keeps its tap (open and close the sidebar), the name at 16/600 with
  0.01em, as Fluvy's screenshots draw it; **dividers** — the 1 px hairline under the sidebar's head and under the
  header, or none; **the header** — a bar on the card's fill, or on the page's own colour (no bar); **the actions** —
  Home Assistant's four buttons, or its phone's one menu on every screen (it draws them; Fluvy asks for that render),
  its button drawn as Fluvy's "…". All four: the screenshots' corner.
- The sidebar takes them only where the look covers Home Assistant (its sheets fill on `<html>`'s marks and the
  theme); a dashboard's header wherever it wears the look (marks on its root). The edit mode keeps Home Assistant's.
- The panel's card draws the corner: the sidebar's head (at most 256) beside the header (never narrower than its
  actions; the dashboard's name in it only where it holds a word: not on a phone), each on its fill over a band of
  the page, the hairline under both when chosen, the frame above them; four switch rows; under "only dashboards" a
  hint says where the sidebar follows. The tabs card's preview shows the header's actions when the tabs are hidden
  (what the bar then holds); its name is the header's (20/600, an ellipsis at 40 %, all the room when hidden).

## Wall

- A wall is the dashboard alone: no sidebar, no header, the view padded by the tablet's safe area and, when the house
  asks, the wall mesh behind the cards. Nothing of Fluvy's is on it but the **corner**, the way out, a 44 square at
  the top right in one of two presentations the house chooses. The **button** (the default — nobody is locked in a
  wall): a 32 disc on the card's fill at 88 %, hairline and the knob's drop (it floats over whatever the dashboard has
  in its corner), the × glyph 16 in the secondary ink; it is there when the wall comes (6 s) and while someone is (a
  touch, a pointer that moves, a key; 4 s after the last), fades in 200 ms and takes no touch while away — the tap
  that brings it back is the dashboard's, the next one leaves. A tap takes the device out of the wall and a **toast**
  at the foot says "Wall mode off" with "Back to the wall" for 8 s. The **hold**: invisible until pressed; a hold
  fills a 2 px ring (radius 18, the accent, its track at 20 %) over a second and a half and the tablet taps back once
  — letting go before cancels; it pauses the wall, and the toast says "Wall paused" with "Resume" for as long as the
  pause lasts. The toast: 44 tall, card fill, hairline and lift, radius 12, its words 14/600 and a 32 accent button.
  The corner's, the toast's and the way back's words are the core's (`wall`): a wall that never opened the settings
  panel speaks them in every language.
- **The way back from a subview** (1.6): the wall has no header, so Home Assistant's back arrow goes with it. The house
  chooses between two ways back, or none:
  - **The button** (the default): the corner's disc grown into a pill at the top left, on the corner's line. It is 32
    tall in a 44 target, 6 from the edges, on the card's fill at 88 % with the hairline and the knob's drop. It holds
    a 20 chevron in the secondary ink, 4, then the view's title at 14/600, which ends in an ellipsis at half the
    screen. It is there for as long as the subview is. The view keeps the pill's 44 above its cards, and a tap is
    Home Assistant's own way back (`back_path`, else its history).
  - **Home Assistant's header**, in subviews only, with the corner moved under it.
  - **None** (1.23, #222): the subview alone, its cards from the top, as a wall's own views stand. The house asked for
    it, and the panel says how a subview is left then: by its own links (the automatic dashboards' subviews lead back
    from their heading) or by the exit corner, which stays.
- The **screensaver** is a modal in the top layer: the wall mesh (or black), the digital clock in its hero size with
  the date under it in a 480 column, centred; dimmed, the clock is white at 60 %. It fades in over 320 ms and out over
  200; the touch that wakes it reaches nothing under it. At night the wall may lay a black veil at 20, 40 or 60 % over
  the page while awake. A device that asks for it (*Screensaver too*, 1.21, #190) reads the column at its size, as its
  cards: the column zoomed, its 480 and the screen's 16 sides and insets counted in its own pixels, so it is 600 wide
  at 125 % and never wider than the screen; off, it stays at 100 % as the corner, the toast and the way back do.
- The panel's Wall tab: *This device* (the wall switch, its row saying where this browser stands — "On in this
  browser", "Off in this browser" — and, while it is off, one hint under it saying what turning it on does, as the
  switch is the browser's own and kept in no house setting; then the size's chips and, where the size is not 100 %,
  *Screensaver too*, a switch row; then the address with a copy button), *Wall dashboards* (the
  Scope list's idiom), *Screen* (the minutes as chips — five, in two rows on a phone —, two switch rows, a row
  whose button shows the screensaver itself over the page until a tap, and the motion sensor as a dropdown of every
  one the house has, its room as the hint), *Day and night* (four option tiles in 2 × 2 with a value line each, two
  time fields for the hours, the veil's share as chips), *Background* (two chips) and a preview of the clock over
  two tiles on the background chosen — in the night's tokens, under the night's veil, when the settings would make
  it night now. Its chip rows are written for a phone of 320 at least, in every language (a word that would not fit
  a chip there takes a shorter one). Every wall control edits the latest wall (`editWall`): two taps before a render never lose the
  first.

## Size (a device's, 1.5)

- A tablet across the room reads larger: 90, 100, 110, 125 or 150 % — the device's own, like the wall switch
  (`?zoom=125`, or *This device · Size* on the Preferences tab and the Wall tab's device card: five chips in one row,
  three over two on a phone).
  It is CSS `zoom` on the dashboard's view alone: the cards, their type and their controls scale together and the
  layout follows (a column that held three cards holds two); every rule of ours is written in the view's own pixels,
  so nothing is laid out twice.
- What does not scale: Home Assistant's header and sidebar, its dialogs, and the edit mode (a dashboard is edited at
  the size it is laid out in). A card's own dialog (the keypad) and a menu in the top layer scale with the view and
  are placed in its pixels.
- A gesture under zoom is read in the control's pixels: a drag travels by the control's own length (`trackDrag`'s
  `dx`, `localPoint`), a tap or a scrub by its fraction of the box. At the same column width the size never makes a
  new ellipsis; a bigger size makes a phone's column narrower (two thirds of it at 150 %), and the cards then give way
  as they do in any narrow column, by their own rules.
- The header's dashboard name follows the view's column at every size (its margin is the view's 24 grown with the
  size, less the bar's 12). A hairline inside the view is drawn at the size too: at 110 or 125 % it can straddle two
  device pixels — a known softness of a scaled page, the price of one layout for every size.
- An appliance's whole card is 376 at a 360 column for every big kind (Home Assistant's six grid rows) in every state
  and whatever of its kind's rows it has, so a row of them on a dashboard ends level whatever each holds. What it draws
  beyond the slot — a hob of five plates (two rows), a fridge of three compartments, its compartments' steppers, the
  quick modes, buttons and programmes asked for — its declared height says, read from the house
  (`applianceHouseHeight`, the appliances chunk's, which the automatic dashboard reads through `house-heights.ts`: its
  kind from its device, a second drum's line under a compact or dial hero, the rows
  its plates, chips and tiles take by their words); without the house, the family's from the config alone. The
  appliances card's whole cards are each theirs, one a row 16 apart.

## Dashboard sidebar (1.21, #187)

A dashboard may keep a column beside its views that is the same on every view (`fluvy_sidebar:` in its configuration,
beside `views:` or `strategy:`): what belongs to the whole dashboard and to no one view — the time, the weather, its
pages, what needs a look. It is the dashboard's own chrome, as the header is, and it must read as if Home Assistant
had always had it: it stands in Home Assistant's view row, under the header, and the views keep the rest.

- **A second panel (1.30, #362).** `fluvy_secondary_sidebar:` opens over the opposite edge. Its folded menu keeps a
  fixed 56 px strip, with a 44 px circle centred in each row and a round at its foot. With no menu or with
  `hidden_when_folded` only the floating round stays. Opening or closing the drawer never changes the width of
  the dashboard. On phones the drawer keeps the floating round alone.
- **Three parts.** A head and a foot that stay, a middle that scrolls between them when it holds more than the
  window: the one place where a column scrolls beside the page, because a clock and an alert must stay in sight. The
  middle shows no scrollbar; it fades 24 px only where it goes on, under the head once scrolled and over the foot
  while there is more, and it says so the moment a card in it grows (an Expander opened). A hairline in the column
  parts what stays from what scrolls, 20 from each.
- **Taller than its surface (1.22, #195; 1.23, #211).** The head and the foot stay while they fit the column with the
  middle's own padding (40 on a surface), the middle scrolling between them however little of it is left; a head and
  a foot that would spill past it so (an Expander open in one, ten pages pinned on a 1024 × 600 tablet, a phone's
  drawer) take the whole column with them: the column scrolls as one inside its surface,
  fading at its own ends the same 24, and stops at its ends (a finger or a wheel past them moves nothing). The surface
  never leaves the window, and the page is never made longer by it, so the sidebar never rides up with the page.
- **Panel** (the default): the card's fill from edge to edge, from the header's foot to the window's, square, closed
  by one hairline laid over its inner edge (`--fluvy-edge`, else the border) — the header's bar and Home Assistant's
  own sidebar turned the corner. Its column is 20 in: 240 in a tablet's 280, 280 in a desktop's 320.
- **Card**: one card (radius 20, the hairline), the view's own gaps above, under and before it (the sections' 24 in
  Fluvy's theme) and none after it, where the view brings its own.
- **Plain**: no surface. The cards keep theirs, a section's 16 apart, and the menu stands on the page: its names in
  the ink the page's background asks for, a resting circle on the card's fill with the hairline, as a round on the
  page.
- **Cards on a surface** (panel, card) are held as the Expander holds them: a card of Fluvy's draws no surface and
  turns its padding out, so its circle stands under the menu's; a tile, a chip or a title keeps its own; one of Home
  Assistant's wears none. They stand 40 apart with a hairline in the middle of that room, over every card that has
  something above it in its list, never over a list's first.
- **The menu**: rows 44 tall, 8 apart: the 44 circle with its 20 glyph, 12, the name at 14/600, a name that may end
  in its ellipsis. At rest the circle is neutral and the name in the secondary ink; the open page has the accent's
  circle and the text's ink, and says `aria-current="page"`; under the pointer a name takes the text's ink, under the
  finger the circle gives (0.94), and the keyboard's ring goes round the row (radius 22). Each row is a link, so a new
  tab is the browser's. A view with no icon takes the one its name says (the tabs' table), else the grid.
- **Folded** (`collapsible`): a rail of the menu's circles, 60 wide (44 between 8 a side; the view's gap more as a
  card or plain), each read out by its page; its cards leave the page. A quiet round at its foot, on a row of its own
  at the inner side, folds it and unfolds it: the chevron points to the edge it folds to, away from it folded. Nothing
  slides: the view is laid out once.
- **A phone** has none unless asked. *Above the view*: the head's cards on their own surfaces in the phone's 16
  gutters, then the menu as one row of pills 44 tall (the glyph, the name, 16 after it; the card's fill and
  hairline, 8 apart) that scrolls sideways to the window's edges; the open page's glyph in the accent's circle.
  *Drawer*: a 44 round floats at the side's foot, 16 from the window's edges above the safe area, on the card's fill
  at 88 % with the hairline and the knob's drop (the wall corner's disc), the sidebar's glyph in the secondary ink.
  The drawer is the sidebar on the card's fill, 320 wide (never nearer than 56 to the far edge), as tall as the
  window, its column inside the status bar, the system bar and the screen's edge at its side (the insets the
  Companion app hands Home Assistant, else the browser's, in the screen's pixels at any size, as a sheet takes them),
  its inner corners 24, over a scrim (`neutral-05` at 48 %); it comes from its side in 320 ms and leaves in
  200, at once where motion is reduced. Its close round stands exactly where the round that opened it was. It is a
  dialog in the top layer: the focus stays inside it, and Escape, a tap beside it or a page chosen close it. It is
  always solid, as a sheet is.
- **See-through.** Beside the views its surface is a card's: the house's opacity, or its own (`card_opacity`),
  blurred as the house blurs.
- **Never in the way.** The edit mode has none. A wall has it from the top of the screen. It stands inside the
  floating frame and after Home Assistant's own sidebar, grows with the device's size, and wears a view's theme.
- **Its width** is px (160 to 560), a share of the dashboard (`24%`: of what Home Assistant's sidebar leaves) or,
  since 1.25 (#249), a share of the screen (`25vw`: of the whole window, the same share at any of the device's sizes,
  where its px grow with them); a share is held 10 to 50 and between 160 and 560 px. A phone keeps none unless its
  own width is written.
- **In the panel.** A dashboard's card in the Dashboards tab has a *Sidebar* row under *Customise* (the sidebar's
  glyph; the accent's circle once the dashboard has one, and its sub then says so), and the tab's first card an
  *Other dashboards* row where the house has dashboards of its own. The row opens a section in the tab's place, as
  Customise does, closed by the head's ×: one card with the dashboards as chips, a picture and three option tiles
  (None, Clock and pages, Your own: the glyph, what the choice gives in the secondary ink on one line or two, its
  name on the tile's last line; three in a row on a wide screen, one a row on a phone). The picture is the
  dashboard in small, 148 tall on the page's fill with the control's radius and the hairline: a header strip, the
  view as tiles, and the sidebar at its side as chosen (a panel to the picture's edges with one hairline, a card
  with the view's gap round it, or its blocks alone), its pages as three circles with a line each, the open one in
  the accent, its head and foot as blocks. *Place* and *Cards* are ordinary cards of chips and switch rows (a
  device's width two rows of chips under its label: its unit, px, % of the screen or % of the dashboard, then its
  figures in that unit, None first; a unit chosen gives a quarter, px its device's own width); a
  list's cards are Home Assistant's stack editor, 12 under the hint, or its YAML field. A dashboard kept in a file
  gets a *YAML* card: the text on the inset fill in the mono face 13/20, selectable whole, and a quiet button that
  says it copied.

## Palettes that travel

- Two more gallery lines after Electric: *Yours* (the house's saved palettes) and *Community* (the shipped ones, six
  shown and a "Show all (n)" chip), each swatch titled by its file with "by <author>" under the name (11/500,
  secondary, 16 line); the Custom entry is active only when the draft equals none of them. The *Share* card follows
  the custom editor: two labelled text fields (title, author) in a pair, the pair "Share this palette" (disabled until
  a title) | "Import a palette", and for an administrator one row — save (accent circle) or remove (its title as the
  sub) — or the reason there is no room.

## Energy (1.4, approved 2026-09-30 after four judge rounds)

**One colour rule.** A lane is coloured by where its energy came from: the sun's surplus going to the grid is gold,
the grid charging a battery is lilac, a battery selling to the grid is green. Destinations — the house, its
consumers — are ink (`--fluvy-text` at 62 % over the card). Figures and words are never coloured; the direction lives
in the unit slot, in the secondary ink ("0.4 kW out", "0.6 kW charging"). *In / out* is said of the grid only; a
battery or a car is *charging / discharging* (*charged / discharged* over a period, in kWh). A meter that cannot know
where its energy came from (a phase, a signed gauge) uses the grid's colour both ways. Head icons use the accent (the
lilac `energy-home` tone no longer marks a head), but the energy card's: it wears its line's tone (below).

**The house.** A 44 neutral disc; its supply as 3 px arcs at r 26.5 (outer edge 28), one per origin, in the order
sun · battery · generator · car · grid, 4 px apart; they slide to a new mix in 700 ms (the one dash animation,
declared). Nothing is estimated: when a source cannot be read and the house has no meter of its own, the house reads
"—" and the arcs rest. The node the flows end in may be the person's own (1.27, #277: `home_name`, `home_icon`, a heat
pump, a garage): its name in its label, in the list's row and where its circle is read aloud, its icon in the disc.
Its words keep the column the house's own word and its widest figure take, so the lanes and the stage are those of the
house; a longer name runs on leftwards as far as no lane passes within 4 px (never into the sources' words, beside
consumers within its place's 120) and, where it would not hold there, hangs lower, 4 px at a time, as far as the
stage the card declares holds it, else at the roomiest on the way, ending in an ellipsis (a person's text). A named
node's rest is "Other devices", a consumer's share the bare percentage.

**Ways.** A figure says which way it flows after it in words ("in", "out", "charging", "discharging": `ways: words`,
the default), by its lane's own head in the lane's ink (`icon`, the glyph the rows fall back to, carrying the word for
assistive technology) or not at all (`none`: the lanes' heads still say it); a source's own `way` over the card's.
The rows and the list measure each node by the ways it may take, so a card keeps its lanes or its list whatever it
says.

**Lanes and arrowheads.** A lane is 6 px, its origin's ink at 40 % over the card, round caps. Its arrowhead is a
solid triangle 9 long and 11 wide, its corners rounded by its own 1.5 px stroke (the vertex at −0.75 so the tip is
the true end): the head's tip IS the lane's end, 6 px off what it reaches, and the lane stops 7 px before the tip
(split by de Casteljau), so its round cap ends inside the head and nothing shows past it. Legs and rail: a 2.5 px
lane with a 6 × 7 head, trimmed 5. A lane that reverses (a battery, a car, the grid) draws a body and a head for each
way and crossfades them — and its colour — in 400 ms.

**States.** At rest (below the source's threshold, 10 W by default): the lane at 50 %, its head at 35 %, no pulse,
the node's circle neutral, its figure in the secondary ink. Stale (no reading for 10 minutes): everything rests, the
arcs at 50 %, the sub says "Updated 12 min ago", no badge. Unreadable: a 1 px dashed hairline with no head, the node
a dashed ring, its figure "—", the sub "Grid · unavailable · since 19:47" (in segments, on every energy card: the time
leaves whole first), the badge "Unavailable". Nothing is taken away in any state, so nothing reshuffles.

**Rows (the default).** Sources stacked on the left, one pitch (80) apart from TOP 42 (one pitch under the head's
icon centre); words centred on their circle (lines 16 · 20 · 20), a node with a line under its figure (a pair's
second, its way) standing as its three lines whatever it says; every lane leaves 12 px after the widest words of the
column, measured as they can read (the label with a full charge, a usual figure, 8.9 kW, with each of its ways) and
as they read now, and meets the house's ring (34 = 28 + 6) at a slot: 20 px of arc between neighbours (lane 6 +
head 8 + 6 clear); a grid that can import and export at once (read per phase, or by two sensors) is a pair of
parallel lanes 16 px apart, its second lane shown only while it does both; the window is 90° above the house's left
point and 48° below it (its words hang there, lower where a lane would pass within 4 px; where that would take them
past the stage the card declares, the fan leans up 4° at a time, as far as 90° above); when the slots cannot fit,
a pair shares one contact; a pair level with the house arrives level at ±8. A figure wider than the usual moves the
lanes' start only as far as each lane stays 56 px. Before the card lists, its words give way (1.19.1): a node says
its way on the free line under its figure, a pair, which has none, by its lane's own head beside each figure in the
lane's ink, the head carrying the way's word for assistive technology; and in each of those ways a long name first
tries its label on one line, then on two (1.20, #183): broken where the two lines come out the most even, at a space
or between two Chinese or Japanese characters (never before a small kana, never leaving one alone on a line: where
every break would, the charge takes the last line alone, under the name whole, "电池" over "64 %", or on its two
lines, "バッ / テリー / 64 %", 1.23), never inside a word of another script, its charge ending the second line; the
column is the widest of the label's lines and the figures'; the block grows by 16 (8 above, 8 under, inside the
stage), so a pair's 72 still keeps 8 to its neighbour at the 80 pitch. Only where a long name leaves no lane on one line or two in any of its ways does it take
three (1.22, #202: a phone read at 110 or 125 %), by the same breaks, its widest line the narrowest it can be, and
only for a block that stays within 72 (a node with no line under its figure: 36 + 32), so a card that draws today
draws as it did; its lanes stay 56, or,
the long name's last resort, 48 where its three lines leave less; each only where the stage the card declares holds
the lanes and the house's words. Words that are no long name ("Battery · 62 %") never shorten the lanes under 56.
A lane shorter than that even so is no lane: the card lists its nodes,
spread over the height the diagram takes, each saying its way the same way where its line would not hold beside its
circle (a label keeps its first segment — "Battery · 62 %" → "Battery"); below Home Assistant's own minimum the rows
drop their circles. The arrangement and the height hold for a config at a width, whatever its figures say.
Consumers (≥ 560 of content) mirror the sources on the right, the house in the middle, their lanes in ink; narrower,
they are rows with ink bars, "64 % of the house", and the rest of the house as its own row.

**Cross.** Home Assistant's arrangement: sun above, grid left, house right, battery below, mirror-symmetric about the
middle of the grid and the house; diagonals leave at ±45° and arrive radially with one pull (44). Each source's lane
into the house is always there (at rest when idle); the lanes between sources (sun → grid, sun → battery,
grid ↔ battery) appear only while they carry energy. The house's words hang under its ring, lower where the battery's
lane would pass within 4 px (1.20); the battery's words say its way by its lane's head where the word would leave
the card ("10,4 kW descarregando" on a phone), never on a line of their own. The grid → house lane bridges the sun → battery lane: it is
drawn over it with a 12 px card-coloured edge, and its pulses travel over the other's.

**Motion.** Pulses are comets (a 26 × 6 capsule, its head the lane's cap in full ink, its tail fading into the lane)
carried by the Web Animations API — transform and opacity only, the lane sampled once — at a constant pace in px/s:
24 → 72 px/s as the flow's share of the house's peak (`max_power`, 6 kW by default; square root, so a trickle still
moves), one pulse under 1 kW, two under 3 kW, three above, one more per 140 px of lane, eight on a card at most
(the strongest flows first). A new reading retunes the pace without moving a pulse (`updatePlaybackRate`); a lane
that changes its way or colour fades its pulses out and the new ones in (400 ms). Off screen and in a hidden tab
every pulse pauses. `motion: calm` keeps one slower pulse a lane; `off` and reduced motion keep none (the lanes and
heads stay). A figure animates only when its text changes.

**Legends and blocks.** Distribution's idiom: a 12 px bar of segments with 2 px gaps and 6 px end radii; 12 × 12
squares, the name 14/500 and the figure 16/600 under it, in equal centred columns — measured: when a name does not
fit its column, or two neighbours' names would stand closer than 8, the row folds (four into two by two, three or
fewer into one a line). A block is its LABEL (11/600
caps) and total on one 20 px line, the bar 8 under, the legend 12 under that.

**Phases.** A row per phase: its name (and voltage) in 40, a bar centred on zero in the grid's colour both ways
(out to the left, in to the right, a 2 × 16 zero mark), the figure in 96 on the right; the axis "← out · in →" under
them.

**Sankey.** One px-per-kWh scale for every bar and ribbon (true proportions); rows Grid · Battery · Solar → House ·
Charged · Exported, so no ribbon crosses another; the house's own ribbons leave 56 px under its bar, under its words,
at 24 %; labels packed by their measured width (at the bar's start, else its end, else a second tier), 16 px apart.
Since 1.21 (#190) the words keep their bars' order in every row: one tier where each stands at its bar's start or end;
else the fewest tiers that keep each over its own bar (8 px of the bar under its words at least: each word a room, from
its end 8 into its bar to its start 8 before the bar's end), each tier the longest run of words that fits its rooms,
16 apart. In its tier a word stands at its bar's start, pushed right by the one before it and pulled left by what
follows it; where that leaves one outside its room, the tier settles from the right, each word as near its bar's
start as the next allows. A word pulled left of its bar is right-aligned toward it (a tier's last then ends where the
column does), so a word never stands at the column's end over another's bar. A word under the pointer or the focus
(every word is reached by the keyboard) lifts its bar and ribbons; the rest of the diagram rests at 45 % (200 ms,
none under reduced motion). Since 1.23 (#210, by @waphbs) the house's devices have no words over their bars, which a
meter of a few hundredths of a kWh draws one or two pixels wide: they are named in the energy legend under the
drawing, 12 under it (a square in its bar's grey, dashed for what no meter accounts for as its bar is, the name, the
figure under it, in equal columns folded where a name does not hold one), each item a finger's 44 round its 40 of
words (laid out as the 40), reached by the keyboard, lifting its bar and ribbon as a word does, a meter's opening it.

**Glyphs.** `tower` is the grid in every state (the head keeps the bolt), `generator` a fuel can, `swap` two opposed
arrows (the balance), `oven`.

**Honest figures (2026-10-01).** A group's state of charge is weighted by capacity, so batteries that do not all state
theirs have no group charge ("—", the ruler asleep), and a group whose batteries go opposite ways has no "full in"
or "empty in": at those powers it never gets there. A row of a meter that cannot be read at all is the unavailable
row (the dashed ring, "Unavailable" opening its line); a state after "·" is lower case. A signed meter that is not
power (a temperature) has no default badge: "Active" is not a state of −4.2 °C. One precision runs through a row of
figures ("1.0 kW out" beside "2.2 kW out"). Out of reach (1.9), a group keeps the time it last showed beside its
charge, "—" in it ("Full in —" when the card opens so), and a source the balance cannot read at all is listed once,
among what comes in.

**Modes.** An option Home Assistant does not translate is worded, never shown as an id ("pv" → "PV", "minpv" →
"Min PV"); a mode with no meaning to say puts its name on the tile's value line, so the values share a baseline. A
chip chosen in half a column takes the same tone as its tile (the sun's for a solar mode).

**Stacks of arrays.** Four steps of the ink (100 · 45 · 72 · 30); the forecast of a stack is hollow (a 1.5 px outline
at 45 %), so no array is mistaken for hours to come. A legend of arrays folds by the legend rule, names and figures
measured.

**Forecast days (1.20, #183).** Production's `day: tomorrow` and `day: ahead` are today's card with nothing made in
it yet: the same head, value row, 80 px of bars, axis row and three readouts, at the same height (344, compact 204; a
forecast day draws no arrays). Every bar is the forecast's in the card's style and nothing else — in classic the ink
at the ramp's light step (45 % toward the card, what the arrays' forecast wears: the bars are the day itself, not a
ground behind what was made, and the page's other fill would sink into a dark card), in a style the hollow bar (the
engine's bars to come: now stands before them all, so none is lit and no now is marked). Figures and words stay ink;
nothing but the bars says "forecast" in colour.
- **The head** leads with the day and says what it is after it — "Tomorrow · forecast", "Next 7 days · forecast" —
  as today's says "Today · vs forecast": a column that lets the sub's last segment go keeps the day. No badge; a
  compact card, which writes no figure under its head, wears the total as its badge.
- **Tomorrow**: 24 bars as today's. The value row reads "Tomorrow" with today's forecast at its side ("Today"), both
  the hour's while one is read; the readouts are the best hour, when, and the hours of sun (the hours that draw a
  bar).
- **The days ahead**: a bar a day, 40 % of its slot (2 to 40 wide, corners min(4, w/2)), centred in it; its weekday
  under it ("Sat") in the axis row, centred on the bar and kept inside the column, every one where they stand 12
  apart, else every second, third … counted from the first (tomorrow is the day people look for). The value row is
  the total, or the day read, by its name in the longest form the column holds ("Saturday, Nov 14" → "Sat, Nov 14" →
  "Sat"); the readouts the daily average, the best day and the lowest day by their weekday (with the day of the month
  where the bars run past a week). A style's hairlines at the quarters are a day's hours: a row of days draws none.
  Only the days the forecast holds, and never a last day it only begins (one that stops more than an hour earlier in
  its day than the day before it).
- **Narrow.** Classic's hourly bars are 8 across and thinner where 24 of them would not stand 2 apart (half a
  section), today's as well; the axis keeps its ends and noon.
- **No forecast.** The head stays and the empty panel — the sun's ring over "No forecast", the way out as its hint
  where the panel holds it — stands for everything under it, at the card's height (244 under a full card, its words
  on 24 px lines so the ring stays on the 4 grid however they wrap; 104 under a compact one: the ring and one line).
  Never the off tone: nothing failed. A meter out of reach changes nothing, as a forecast day does not read it.

**By source (1.5).** The house's power today: its use stacked by origin above the line (the sun first, the grid
last); under the line, from it down, what went into the battery (the battery's ink) and out to the grid (the grid's
ink), both at 60 % — Home Assistant's "Power sources" convention, where a sink sits below zero. Drawn from the power
sensors' five-minute means when the Energy dashboard names one for every source (as Home Assistant draws its own
graph), else from the meters in 15-minute blocks (30 or 60 when their step — 0.1 kWh — would show as a saw-tooth); a bucket without the grid or the battery is a gap (the curve
stops, the cursor reads "—"), never a zero. "Right now" is the house's own use, allocated live as the flow card does.
Its scale and gridlines are the whole house's (below); scrubbed, its legend gives each origin's power at that moment,
one unit for the row, as the whole house's does.

**The whole house (1.6).** Home Assistant's "Power sources" convention, kept whole:
- **Above the line**, every source's power stacked from the line up: the sun's whole production first, then the
  battery's discharge, a generator, a car, the grid's import.
- **Below it**, from the line down, the battery's charge, a car's and the export, at 60 %.
- **The house's use** is a 2 px line in the text's ink, under the bands' edges: each band keeps its own edge in its
  colour, so where the house uses everything the sources give, the top of the stack is the top band's colour, not the
  house's ink (issue #49 read the house's line at the top of the stack as the battery's).
- **The batteries' charge** is dashed (2 px, true 4 · 4, butt ends) in the battery's ink on its own scale: 100 % on
  the tag's line (28 under the chart's top: the power's top tick), read on its own scale at the end (below), or by a
  "100 %" tag at the top right (untracked) where that scale has folded, 0 % on the kW zero line, which is
  the chart's foot when nothing left the house: the charge always lives in the positive half, and only the areas of
  what went out are drawn under the line (1.7, issue #28). A 4 px
  card-coloured edge under it lets it read over the areas it crosses. Each run is laid out a whole number of dashes
  long, starting and ending on one, so a gap reads as two ends.
- **The scales (1.9, issue #49)**, on both stacked charts, the history bars' look (`energy/axes.ts`):
  - **The power's**, at the plot's start: the history bars' nice ticks (Heckbert's 1 · 2 · 2.5 · 5, four intervals
    at most, zero always a tick) over the day's highest stack and its deepest outflow, in W below a kilowatt and kW
    above (the power the chart draws, never kWh, from the meters too); 11/500 in the secondary ink, 8 from the plot (the
    hours under the plot with them: a scale reads in one ink), right-aligned, a true minus below the line; the unit
    rotated in a 16 column at the card's edge. The top tick sits on the tag's line (28), the lowest on the foot.
  - **The charge's**, at the card's end, right-aligned on its edge, 8 from the plot: 0 % on the zero line, 100 % on the
    top tick, labelled on the power's own gridlines — 0 · 25 · 50 · 75 · 100 % on four lines above zero, 0 · 50 ·
    100 % on two, 0 · 100 % on one; a positive half of three lines gets a fourth on top so the charge never reads 33 %;
    that fourth is one of the four intervals, so where a tick below zero leaves it no room the scale takes the next step
    (−5 … 15 is −10 … 20). Only where the charge's line is drawn.
  - **The gridlines**: a dashed hairline (`--fluvy-border`, 3 · 3, on the pixel grid) across the plot at every tick but
    zero; zero is the plot's baseline, a solid hairline in the strong border, always drawn under a scale.
  - **Where they fit**: the plot keeps 200 with both scales and 120 with the power's alone. The charge's folds first,
    into its readout and the "100 %" tag; then the power's; the gridlines stay across the whole width. The hours sit
    under the plot, each centred on its hour where the scales leave it the room (else flush with the card's edge), five
    where they keep 12 apart so placed, else three.
  - **Under a scale** the tag under the line goes: the scale's negative ticks and the legend say what is below.
  - `show_axis` and `show_grid` (both on): with both off, the chart is 1.6's, on the day's own extremes, with its tags.
- **Stacked or not.** The sources stack from the line up (the default): the battery's band starts where the sun's
  ends, so its top is the two added. `stack: false` draws every band from zero on its own, seen through (its ink at
  24 % over nothing, so two bands that overlap both read), the house's line over them as before.
- **Line width.** `line_width: thin` draws the bands' edges, the house's line and the charge's dashes 1 px (its card
  edge 3), and a lone curve's line; `regular` (2 px) is the default.
- **The tags** are never crossed by a line: the house's line, the charge and the cursor give way round each tag's box
  (4 round), in every stacked energy chart; the areas pass under the tag's text halo; the dots are drawn over the tags,
  never under their words. The tag under the line sits at the chart's start, or at its end where the charge crosses
  the start; where it crosses both, there is no tag (the legend names the areas).
- **The cursor** starts under the tag row (16 + 4), in every stacked energy chart. At "now" the house's dot is its
  ring; the charge's is a small solid dot (r 3) in the battery's ink with a 1.5 card edge, drawn over the ring, so it
  reads cleanly beside it, on its rim or inside it. While the chart is read, each band's edge at the cursor has a dot
  of the same idiom in its own ink (stacked, the stack's height through it; unstacked, its own value), but where the
  house's ring already is — so the sun's 5.6 kW reads under the battery's top at 9.8. Where the charge's dot would cover
  a band's (its centre within the charge's 4.5), the band's is the house's ring in its own ink (r 5, 2 px, the card
  inside) round the charge's dot, so both read (issue #49 at 11:57: the sun's 5.6 kW under a 56 % charge).
- **The pointer** reads the plot: over a scale it reads the plot's end beside it.
- **The foot**: the scale ends a pixel above the chart's foot, so the lowest area's 2 px edge is drawn whole.
- **The top row** is "Right now" (the house) with the charge now as its side readout. Each readout carries the key of
  its line beside its label, on the side away from the column it is aligned to: after a label on the column's start,
  before one on its end. So the words stay on the column (a 12 × 2 line; 12 × 2 dashes, 4 · 4 · 4). With no live
  power for the house (meters only), the chart ends on the last bucket whose meters have closed (an open one reads
  low, so it is not drawn), and that is the moment the row reads at rest: its time as the label ("21:15"), its power,
  the house's key, the charge then; the cursor and its ring sit there, on the line's end (a bucket's point sits at its
  middle, so it has closed half a bucket after it). The row is always there: with nothing to read yet (the Energy
  dashboard still loading, no data), "Right now" reads "—", so the row never comes and goes over the chart. The
  house by source reads a house with meters only the same way, so its height never changes under the finger.
- **Scrubbing** stops at the chart's end (now, or the last closed bucket) and the cursor sits on the bucket it reads,
  so its ring is always on the line; across a gap it reads "—".
- **The day axis** writes its five hours where they keep 12 apart in the chart's width, else three (00:00 · 12:00 ·
  24:00), as the sensor chart thins its own.
- **The title**: "House power" where it fits beside its round, else "House" (each language its short one).
- **The legend** is a square per area drawn. At rest it gives the day's energy (from the power's integral, or from the
  meters' hours as the Energy dashboard allocates them). Scrubbed, it gives each flow's power at that moment, one unit
  and one precision for the row; the readouts read that moment too ("12:30 · 522 W", "Battery 77 %").
- **Gaps**: a gap stops every series, and a charge that cannot be known (two batteries without their capacity) is
  "—" with no line.

**The line's tone (1.11.1).** The energy card's line and its head wear one tone: the card's own (`tone`, `color`),
else the tone of what the line shows, read from the Energy dashboard's settings — a source's sensor (its power or its
meter) that source's (the sun's, the grid's, a battery's, a generator's, a car's), an individual device's the house's
(`energy-home`), any other sensor the accent, as the Chart card's lone series. Never from a reading: a curve keeps its
colour whatever it says, and is the accent until the settings are read. Every one is a colour of the palette — on a
lime palette a grid's power is its slate grid, never the sun's amber, the card's tone before 1.11.1 whatever it drew.
The stacked charts keep the accent in the head: each band is its own source's colour. A meter that reads negative
while it imports is read the other way round (`invert`, the flow's rule): its "Right now" and its curve are what comes
in. A legend item of a meter that keeps counting reads its day with `period: today` — the statistics' change since the
house's midnight (a followed picker's range), "7.5 kWh" where its state says "12.5 MWh" — and "—" until it is read.

**Empty.** An energy card's empty panel sits 16 under its head and says what is missing in one line ("No batteries
yet"), with how to fix it as the hint under it ("Add them here, or give the Energy dashboard its batteries").

**Out of reach (1.9).** The energy card whose sensor is unavailable, unknown or missing keeps its anatomy and its size:
the head (the missing one says "Entity not found" under its name), "Right now —", the chart's room (its history where
the recorder has it, else "No history yet" in the same 120), the hours and the legend. A missing sensor's cost row is
measured at the widest a house says (10 kW), as a curve's widest figures are measured otherwise.

**Modes and the sankey in a narrow column (1.9).** An energy device's modes (the batteries' and the charger's) are
option tiles only while every name holds its cell (`optionsHold`, as the thermostat's modes); else the chips, which
never cut a word. The sankey in half a column (under 200): a tier holds its words at the column's start and at its end
only (since 1.21 its first at the start and its second at the end, read in order; a word alone at the end where its
bar is in the right half), so the words stand in two columns in their bars' order, instead of a start per bar (five
columns of words where the eye reads two). A device gone from the house keeps the room of the name
it had (the friendly name the page last read, or the registry's), so its legend keeps its rows (its tiers before 1.23);
only a name that is the id's alone takes no more than its figure's room and ends in its ellipsis in its column.

**Following a date picker (1.11, #62).** An energy card given a `collection_key` follows that picker's range and
draws Home Assistant's own figures for it: the statistics Home Assistant fetched once for the whole view, allocated as
the Energy dashboard allocates them, so a Fluvy card and Home Assistant's beside it say the same numbers and move
together. Its Day · Week · Month chips are gone (the picker is the control) and its subtitle says the range in the
house's words: "Today", "Yesterday", a date ("24 Oct"), a span ("17 – 23 Sep", "17 Sep – 3 Oct"), a whole month
("September"), a whole year ("2026") — the year only when it is not this one; a week is Home Assistant's calendar
week. A day card (Production, Water & gas) draws the range's last day and says its date. Until the picker's
collection exists the card draws today without chips, at the height it declared: a follower's height is the chip-less
one whatever `show_period` says. The Grid card, a live card, leads its subtitle with the range while its totals follow
one (the last segment to go when the column is narrow). The Energy card over more than a day labels its axis with the
range's first, middle and last dates (the two ends where three do not hold) and its readouts with the moment's date
and time.

**Half a section (1.28).** An energy card stands as tall in half a section as in a full column, which is what it
declares. What a full column lays in rows keeps those rows: the period's chips, the legends of the balance, the usage
and the sankey, the rows of readouts (the balance's money, the score's totals), the score's rings. Where their items
no longer hold them, they stand each at its own width on one line that scrolls as a tab row does (finger, trackpad,
wheel or mouse drag), fading 24 px only where it goes on, the chosen chip in view (`ScrollRows`). The balance's head on
two lines (its title over its total) takes its 16 from its legend, whose items then say their figure beside their
name; the sankey's ribbons give their room to its words' further tiers, down to 24 a band, so its drawing is a full
column's and never taller than the card declares; a ring's word keeps its one line; the sankey's title is its short
word ("Flows") where its own would end in an ellipsis.

## Energy period (1.11)

The Energy period card (#62) is the Energy dashboard's date picker as a strip: it drives an Energy date picker's
collection — the dashboard's own (`energy_<its url>`) unless `collection_key` names another — so Home Assistant's
energy cards and Fluvy's that follow it move together. Where no picker holds the key it has Home Assistant make its
own date card, hidden inside the strip, so the collection is made and fed by Home Assistant's code.

- **The strip.** The Energy dashboard's date picker as one row: ‹ the span › in one capsule on the inset fill (the
  steps 44 round its ends, the span's words 14/600 between them, centred; the capsule takes the row up to 360, on its
  start), then the Today pill (14/600, its words and 16 a side) and, asked for, Compare (a pill, `aria-pressed`).
  Today shows only away from today, in the tone's fill (the pages' "a day away from today"): on today the capsule says
  it, and its room is the capsule's; Compare takes the tone's fill while on. A row of 44 in the card's 20 (84).
  `compact`: the capsule alone, 36 tall in 12 (60), its words 13/600, its parts a finger's 44 reaching 4 past it.
  `stacked`: the row, then 8 under it the chips of its grains, filled (Day · Week · Month · Year — custom is the
  sheet's), the span's grain lit, no wider than the capsule (136). Where the four do not hold one line (half a
  section) they keep it and scroll, content-sized, the tab rows' fades at a side with more behind it and the span's
  grain brought into view: the strip is 136 at every width.
  `bar` (1.20, #182): the band across a wide section — the card asks its section's whole width (`columns: full`) — as
  one row of 44 in the card's 20 (84): the capsule (360 at most, on its start), 8 after it the chips of its grains
  in a row of their own, each as wide as the widest word and 16 a side (a finger's 44 at least), the span's grain lit,
  and Today and Compare at the band's far end. The chips give way first (they hold beside the widest form or not at
  all), then the row's own steps below; its height never changes with its width.
- **What gives way** (measured, never a width threshold): Compare's words for its glyph (bars), Today's for its glyph
  (the clock), the span's short words ("24 Oct", "Sep", "Sep 25" for another year, "2026", a span's two dates in
  figures), Today, Compare, and last the arrows — the span's words alone, the long ones where they hold. The sheet
  behind the words has all of them.
- **The sheet** (the cameras' modal bottom sheet, in the card's chunk): "Energy period" over "What this view's energy
  cards show"; ‹ the span (15/600, centred, wrapping at its words) ›, the quiet rounds, › off at today; the presets
  of its periods as filled chips (Today · Yesterday · This week · This month · This year · Custom; the span's own
  lit, Custom while the grid shows); for Custom the pages' date grid in whole days — no hours, no presets of its
  own (the sheet's are over it) — and Show; Compare as a switch row where the card offers it; Close. A preset picks
  and closes; the arrows walk and keep it open; Show picks the grid's days and closes. ‹ › walk the span by its own
  grain (a day, a week from the house's first weekday, a month, a year), as Home Assistant's picker walks it, never
  past today.
- **Following the collection.** The strip draws the span the collection holds now (it moves at once, the figures
  follow), today while the collection is being made, and "Only on a dashboard" (13/500, the secondary ink, centred
  across the capsule, wrapping at its words) where no dashboard is there to make one, every button off, at its size.
  Home Assistant's date card on the same view moves it, and it moves that one; a preset is remembered where Home
  Assistant remembers its own.
- **On the automatic Energy dashboard** the bar leads the Today view, across its columns before the first, and the
  day's flow, sankey, score and balance follow it, their chips gone, with the range's Energy usage: the electricity's,
  then the water's and the gas's where the Energy dashboard meters them (1.20, #181).
- Its chunk is its own (`energy-period`, with the Energy usage card): every page carries only their tags and
  heights (`energy-family.ts`).

## Energy usage (1.11)

The Energy usage card (#62) is Home Assistant's energy usage graph in the house's idiom, from the Energy dashboard's
statistics allocated bucket by bucket (an hour, a day, a month: Home Assistant's grain for the range) as the dashboard
allocates them, so its figures are Home Assistant's.

- **The chart.** A column a slot — an hour of a day, a day of a week or a month, a month of a year (Home Assistant's
  own grain for the range) — stacked from the zero line up by where the house took it from (the sun at the foot, the
  battery, the grid on top) and down by what went into the battery and out to the grid, each part in its source's
  energy ink (`--fluvy-state-energy-*`; a person's `color` over it, a colour of the palette's by its token); what went
  out is the same ink at 60 %. One column a slot, its parts flush, only its outermost end on each side of the line
  rounded — whatever the house says of a bar's ends, which is about single bars (the chart engine's columns in every
  style: `classic` in the inks, `soft` each part at 72 % of its ink over the card; `columns` would be classic's look
  under a second name, so it is not offered, and a card that names it draws classic). The scale hugs the
  columns: of the nice steps (1 · 2 · 2.5 · 5 × 10ⁿ), the one whose outermost tick on each side (the first multiple at
  or beyond that side's extreme) spans the least, three to five ticks in all, the more where two span alike — a week
  rising to 18 and falling to 9 reads −10 · 0 · 10 · 20; the unit rotated beside its ticks, the gridlines the
  style's. The plot 160 (compact 96, the mini strip 48) with 12 over it for the top tick and 8 under it; the axis 8
  under, 16 tall, starting where the plot does: a day's hours at 0 · 6 · 12 · 18 · 24 (0 · 12 · 24, or its ends,
  where they do not stand 12 apart), else a label centred under each column — a week's days by name (their initials
  where a name does not hold its column), a longer run of days by number, the months by name — every n-th from the
  first where they would crowd, kept inside the plot, never fewer than two: the first and the middle (Jan · Jul) at
  the most, else the ends (Jan · Dec; the months' initials where even those would not stand 12 apart).
- **What it says.** The head's badge is what the house used over the range (it gives way first in a narrow head; the
  title "Energy usage" takes its short word, "Usage", where it would be cut). The legend (the energy family's: the
  square, the name 14/500, the figure 16/600 under it) lists the sources drawn and what went out (Charged, Exported,
  their squares at 60 %), each with its total; it keeps the rows the card declares for its sources even where the
  house lacks one of them. "Other" (the house's ink) folds the last sources past `max_sources`, two at least.
- **Reading it.** A pointer, or a finger held on the chart, reads the slot under it; ← → walk the slots (Shift five),
  Home and End its ends, Escape lets go. The bubble (the text's ink, the page's words, radius 10, 8 · 12 padding,
  lines of 18): the slot's time ("13:00 – 14:00", "Mon, Sep 14", "September 2026") and what the house used in it,
  13/600; then each part of the stack from its top down and what went out from the line down, 12/500, an 8 square in
  its ink; then the same slot of the period before. Beside the cursor where it holds, else on its other side, inside
  the card — it may rise over the head, never past the card. In a card too narrow for its lines (half a section) it
  leans up to 16 into the card's padding (4 short of its edge, as it rises 4 short of its top), the time stands over
  its total, the parts' figures go bare (their unit said once, by the total, as the scale says it beside its ticks),
  and a line that still does not hold puts its figure under its words, at the end.
- **The period before.** `compare` (or a followed picker's Compare) draws it as one quiet column a slot behind the
  bars — what the house used up, what went out down — 1.8 × the bar's width (never wider than its slot less 2), the
  text's ink at 9 % (14 in dark mode), the bars' ends; the scale reaches it.
- **Nothing to draw.** A range with nothing recorded keeps the chart, its zero line and its legend of zeros, "Nothing
  recorded for this period yet" across the plot (13/500, secondary). No Energy dashboard, or statistics that cannot be
  read: the energy family's panel (in the mini strip its words alone, at the strip's height).
- **Heights.** Full = 100 + the chips 60 (not while following, `show_period`) + 180 (the plot and its 20) + 24 (the
  axis) + the legend: 16 and its rows (`legendRows` of its names in a 360 card's 320, 40 each, 12 between) — 412 for
  the Energy dashboard's three sources and their two returns, 472 with the chips; compact 240; mini 168. Half a
  section holds compact, mini and the full chart without its chips and legend at every width.
- **Water and gas** (1.20, #181, `kind`). The same chart of the house's water or gas: a column a slot stacked by meter
  in the kind's energy ink (`--fluvy-state-energy-water`, `-gas`) — the first meter at the foot in the ink itself,
  each after it a shade that stands apart from its neighbours, a step towards the card and a step towards the text
  in turn (58 % over the card, 66 % over the text, 32 %, 44 %, 18 %), a person's `color` over it; its "Other" the
  house's ink. The head's circle and badge wear the kind's tone (drop, flame), the title its words ("Water usage",
  short "Water"). The figures are in the kind's unit, Home Assistant's (the meters' where they agree, kWh for gas
  metered as energy, else the house's litres or gallons, cubic metres or feet), never cut. A meter whose figures stop
  a whole bucket short of what has happened of the range (a utility's, imported a day or two behind) is said in the
  head's line in the outage's segments: "Gas · figures up to 11 Nov" (its hour on a day's chart, its month on a
  year's). Nothing yet in the range: the chart, its zero line and its legend of zeros, "No gas figures for this range
  yet" across the plot. The legend keeps the rows its config declares (a meter of the house's counted by its kind's
  word, the Energy dashboard's one row): where the house names more meters than they hold, they take as many columns
  as hold each figure whole, their names ending in an ellipsis, and the last fold into "Other" where even that would
  not. No "now" and no typical day: Water & gas keeps those.

## History bars (1.8)

A sensor's last days, weeks or months as bars from Home Assistant's long-term statistics (issue #38's mock-up,
matched by default; every element the person's).

- **The data**, by what the sensor is and what a bar shows (`stat`). A meter's change as Home Assistant counts it
  and a measurement's mean, highest and lowest are its long-term rows: one `recorder/statistics_during_period` per
  sensor, window, way of reading, unit and hour, shared by every card of that sensor for five minutes. A counter that
  starts again on a cycle (`reset: day | week | month | year`; unset, it is counted as Home Assistant does), a lifetime
  meter (`never`), a reading at the end (`stat: state`) and a counter's extremes come from its **readings** (see
  History bars readings); a sensor with no state class, a measurement's reading or change, or `source: history`, from
  the recorder's **history** (every state since a step before the window, no attributes, reduced at once). Buckets
  are counted on the house's calendar (a day from the midnight Home Assistant shows, a week from its Monday, a month
  from its first; a 25-hour day is one bucket) and a row belongs to the bucket its `start` falls in, never to its
  position. **A bucket before the sensor's first statistic is empty** (a stub; "—" under the pointer), a meter's
  bucket after it with no row gained nothing, a measurement's has no bar. With no statistics the card says "No
  statistics yet" and how they come; read from the history, "No history yet". A read that fails is never kept: the
  bars on screen stay, and with none the card says "Couldn't read the recorder · Asking again in a minute" and asks
  again a minute on. The card has a clock (the shared ticker: never off screen, in a hidden tab or under a test's
  `_now`): it asks again a minute after the hour turns (Home Assistant compiles an hour ten seconds into the next)
  and when the window rolls at midnight, for a sensor whose state never changes too. The bucket in progress is drawn
  only when asked (`include_today`) and is **live** on every state change, with no question to the recorder; a
  sensor unavailable now keeps the compiled value. A scalable unit scales up by a typical bar — the middle of the
  finished bars that have something in them, by size (the bar in progress where none has) — so a Wh meter reads in kWh
  and Home Assistant's spike (a restart's whole reading counted again) reads in the days' unit ("18,280.2 kWh"), never
  writing them "0.0 MWh"; never down; `unit` converts within energy, power, volume and distance (the live reading and
  the history with it) and is ignored otherwise, the editor says so. Caps: 92 days, 52 weeks, 24 months. A sensor that
  is no longer in the house is asked as the recorder keeps it (its unit and whether it counts or measures,
  `recorder/get_statistics_metadata`), its card kept in the off skin; one the recorder knows nothing of shows the empty
  panel in the chart's place.
- **The head**: the icon circle, the name, "Last 7 days" (with "· Today" when the running day is drawn; an
  unavailable sensor opens the line with its state and keeps its history). The readouts (`head`, the total and the
  average by default; a measurement's average and highest) sit beside the title, right-aligned, a hairline between
  them, **only on a column of 440 or more where nothing of the head gives way for them**; on a phone they take their
  own row under the head (44), left-aligned with the hairline, folded into equal centred columns where even that row
  would not hold them in a line. Under the pointer they become one readout — the bar's date and its value — and come
  back when it leaves.
- **The chart**: a 120 plot (80 compact) over a nice scale (Heckbert's 1 · 2 · 2.5 · 5: the smallest step whose whole
  ticks hold both ends in four intervals at most — a signed scale widened to its ticks takes the next step rather than a
  fifth; zero always a tick), dashed `--fluvy-border` gridlines across, the ticks 11/500 in the secondary ink (as the
  dates: a scale is read, 4.5:1 and more), the unit rotated beside them (one look with the energy card's charts:
  `energy/axes.ts`, classes `ax-grid`, `ax-tick`, `ax-unit`);
  bars 40 % of their slot (2–40), rounded at the top only (4) and flat on the zero line (a bar that hangs is rounded at its foot), a pastel of the card's tone — the ink at 60 % over the card at the top, 48 % at the foot, negative bars hanging from zero, a bucket with nothing a quiet 2 px stub;
  the bar in progress lighter (its fill at 50 %), edged with a dashed line of its ink (1 px, 3 · 2): it is still
  growing; the bars below zero and the one in progress may wear colours of their own (`negative_color`,
  `current_color`, each with its own gradient; the card's by default);
  the values 12/500 in the text's ink, 4 above the bars, **all or none** (none where one would not hold its slot: thirty days write none); the dates (12/500, secondary ink) thinned to every n-th bar so neighbours keep 12 apart, the last bar always read, a label kept inside the plot at the ends.
  Bars grow in with an 18 ms stagger. Scrubbing lights the bar under the pointer and quiets the rest to 40 %; ← →
  Home End Escape walk the bars from the keyboard.
  The scrub reads the bar in progress by its word ("Today · 33.3 kWh"). Without a head (`show_head: false`) the
  chart is the card's button: a still tap (under 8 px of travel and 500 ms) runs its `tap_action`, Enter and Space
  too; a press that travels or holds reads the bars. The mini sparkline draws its bars on a zero line where the
  values put it: a bar below zero hangs from it in its own colour, never cut to nothing; the one in progress is
  lighter.
- **The facts strip**: a page-filled panel 24 under the dates (radius 16, padding 16) of cells 44 tall — a circle, an
  11/600 caps label and a 20/24 figure with its unit — in equal columns 24 apart with a hairline in the gap. Columns
  by measure, the circles first: three, two or one columns with their circles — the first whose cells hold a circle
  with every label and figure (two at a 360 column, the third fact alone on its row; three at the mock-up's width) —
  else one column with the glyph alone before the words, the figure at the extra-small size and then no glyph at all
  before a figure would ever be cut. A neutral circle is the card's own disc with a hairline on the page's surface; a
  coloured fact's circle wears its tone's wash. A fact's label is a name and may end in an ellipsis in a column too
  narrow even for that. Each fact is a button: its `tap_action`, else the sensor's more-info (a share opens the sensor
  it is a share of). Icons per kind: bolt, chart, trend up, trend down, calendar, leaf, globe, car, grid, tag, text; a
  fact's own `color` is its circle's accent.

- **Honest figures**: the average, the highest and the lowest are the **finished** buckets' — a day still running
  is not a low day — over the buckets that have a value (a day before the sensor was there has none); the total adds
  the bucket in progress where it is drawn, and a `today` readout or fact is that bucket, live, drawn or not. Bars
  that do not add up (a mean, an extreme, a reading that is not its bucket's own count) have no total, money, CO₂,
  trees, kilometres or share: "—". The head by default says a total and an average where the bars add up, an
  average and the highest where they do not. A share is summed as the card's own bars, by its sensor's state class
  and reset; the equivalents (CO₂ 0.4 kg a kWh, 22 kg a tree a year,
  5 km a kWh, money at the house's price) are rough, named "est." where they are money, each factor editable, and
  only shown when asked for; a kind without its ground (no kWh, no price, no other sensor) reads "—". Money is the
  figure then the symbol, two decimals; a share whole percent; CO₂ and trees one decimal; kilometres none.
- **Ranges** (1.27, #279): `range` spans the month in course (a bar a day so far, today's among them, drawn as the
  bucket in progress whatever `include_today` says), the year in course (a bar a month so far, this month's among
  them), last month or last year whole, or a chosen `year`'s twelve months (one that has not gone by yet is the year in
  course; left out, last year); unset or `rolling`, the last days, weeks or months as before. A span gone by has no
  bucket in progress (a `today` readout reads "—") and is asked of the recorder up to its end. The head's line says the
  range in words: "This month", "This year", a span gone by as a card following a date picker names it ("September",
  its year where it is not this one; "2025"). A month's days read by their number alone ("3", `date_format` by
  default), thinned as every row of dates is (31 bars at a phone's column every fourth, the last always read); the
  scrub reads a bar by its date ("Oct 03") and the one in progress by its word. The editor shows only the fields
  that act on the range chosen. The declared height counts a year's bars as months.
- **Heights** (360): full 40 + 44 + 60 + 20 + 20 + 120 + 24 + 24 + 32 + 44 × rows + 12 × (rows − 1) = 484 by default
  (two rows of facts); compact 272; mini 148 (the head and one 48 row of readouts beside a sparkline, a readout giving
  way before the sparkline, the sparkline before the last readout). The declared height counts the strip's rows by its
  labels and its figures (two a row with their circles at 360, three where both are short, one where either runs
  long: a caps label is about 7.4 px a character, a figure's digit about 13.5 at 20/600 — a whole digit more for a
  week's bars, two for a month's, one for a total — and its unit about 8 a character at 13/500); a figure the config
  cannot foresee (a minus sign, "MWh", a day of 27.7 that is a pixel wider than 27.4) can fold the strip once more
  than declared, and the "No statistics" and "Couldn't read the recorder" panels are shorter.

## History bars readings (1.9)

How a counter is read when Home Assistant's sum is not the truth (issues #44, #45). Home Assistant compiles a
counter's sum from every state it records: a `total_increasing` that falls below 90 % of its last reading is a new
meter that starts from zero, so a reset that comes as two writes (two inverter counters summed by a template) or a
restart that reads 0 for a moment counts the reading in between again, every night, in the Energy dashboard too; a
`total` without `last_reset` counts its reset as a fall below zero. `reset: auto` keeps Home Assistant's count, the
Energy dashboard's numbers; any other reset reads the counter by its readings.

- **Readings**: the counter's value at the end of each step (its `state` rows), asked from one step before the window
  so the first bucket's baseline is known, in a chunk of their own (`history-bars-readings`, fetched by the first card
  that reads this way). Readings are end values: a glitch or two writes a moment apart never land on one.
- **The step** keeps every reset in sight: a day counter by the hour for days, by the day for weeks and months (each
  day read at its close is its own count); a week's, month's or year's counter by the day, by its own length where a
  bar is a whole cycle (and a year's months by the month); a lifetime meter and a reading at the end by the bars'
  period; a counter's mean, highest and lowest by the hour for days, the day otherwise.
- **A step's gain** from reading p to r: r − p — except a lifetime meter, whose fall is a fall (a restart's glitch
  nets out on the recovery); a step that is a whole cycle, which is its reading; a fall at the cycle's boundary,
  which is a fresh start (0.30 → 0.28 at midnight reads 0.28); and a fall below 90 % of p anywhere, Home Assistant's
  own rule (an inverter that resets at sunrise). A smaller dip is a dip and comes back on the recovery. The meters'
  day reads its live hour by the same rule (`history-bars/gain.ts`).
- **A boundary whose reading rose** (p ≤ r: a dry month, then rain on the first) cannot be told from its two readings:
  the finer reading just after the boundary (five minutes in an hour, an hour in a day) says whether the counter fell,
  and the step then reads r. One small question each, once per boundary; at most four in a window — a counter that
  rose at more of its boundaries does not start again on that cycle, and keeps its rises.
- **The first reading** counts from zero where its whole cycle lies in its bucket (a day counter first read that
  evening gained its reading that day); otherwise it is where counting starts.
- **Live**: as Home Assistant counts it, the bucket so far is its own `recorder/statistic_during_period` (five minutes
  old at most, asked every five minutes a minute after each is compiled, only where the bucket in progress is read)
  and one step on from its newest five-minute reading, by the state class (`total_increasing` by the 10 % rule, a
  `total` anew when its `last_reset` changed, anything else r − p); read by its readings, one step of the same rules
  from the last compiled reading (a cycle boundary since then makes any fall a fresh start); a reading at the end is
  the reading now, an extreme takes it in, a mean stays.
- **When it resets** (`reset`, "When it resets"): unset, the card counts as Home Assistant does (`auto`), and the
  editor shows that; its helper says what the sensor is: a `total` without `last_reset`, a utility meter's cycle
  (read from its `last_reset` and `next_reset` where it starts where the house's calendar does), or what a reset
  does. A reading at the end of a counter adds up when its reset is the bars' period; the helper under the stat
  says so.
- **Limits, said in the docs**: a glitch that lasts exactly over an hour's end can still be read as a reset (as Home
  Assistant would); a daily counter shown as weeks or months is read at each day's last state, so a device that
  resets before the house's midnight loses that day (day bars read it by the hour); a history is kept ten days by
  default; day rows follow the server's midnights, the hourly readings do not.

## Charts (1.11)

**One engine.** Every chart and gauge is drawn by one set of rules (`packages/cards/src/chart/engine/`, its own chunk
`chart`, fetched as the bundle starts): one Catmull-Rom (tension 1/6, `toFixed(2)`), one bar path, one time-axis
labeller, one nice scale. A card names a **style** (`chart`) or takes the house's (fluvy's settings → Charts); a
**fine key** changes one thing of the style and is offered only where the style draws it. One rule resolves them: the
card's own key › the house's setting › the style's own default. `classic` is 1.10's chart, path for path, and takes
nothing from the house but motion (and, on the Chart card, the house's series colours): it is the factory style, so
nothing changes on upgrade.

**The styles.**

| `chart` | Line | Under it | Its end | Grid | Now · forecast | Bars |
| --- | --- | --- | --- | --- | --- | --- |
| `classic` | smooth, 2.5 | gradient 28 → 0 % | the dot (r 5, the card's stroke 3) | none | — · dashed where a card has one | one cap, gradient 60 → 48 % |
| `soft` | smooth, the house's line | gradient (the house's 18 %) + the soft copy (+5 px, stroke + 4.5, the ink at 55 % over the card at 35 %) | Fluvy's knob (or the dot) | hairlines at the quarters | knob on a hairline · dashed 4·5 | the house's ends, the highest in the ink, the rest the border's grey, its dashed MAX line |
| `glow` | smooth | the blurred copy (one feGaussianBlur 3 on the static copy only) | Fluvy's knob (or the dot) | none | knob · dashed | — |
| `minimal` | smooth, one step thinner (≥ 1.5) | none | the dot | none | — · the line's ink at 35 % | — |
| `step` | each reading held across its slot | flat (two thirds of the fill) | none; the lowest (ok) and highest (danger) marked | horizontal, on a nice scale | knob · dashed | — |
| `bars` | — | — | — | horizontal, nice scale | hairline · hollow bars | the house's ends, the ink, the highlight's lit, the rest quiet |
| `columns` | — | — | — | horizontal, nice scale | hairline · hollow | stacked by sign: with the house's ends `top` its parts flush and only the outermost rounded, with `both` (the factory's) each part a pill |
| `band` | straight | the band of lows and highs 14 % | the dot | horizontal, nice scale | knob · dashed | — |

**Geometry.** A chart 120 tall: 44 of headroom (the bubble's room) over the plot and 8 under its floor, the plot the
68 between; the spark 24 tall, 4 in. The bars' ends are the house's (`caps`: both from the factory, or the top alone);
classic keeps its one.
Scales: a lone curve on its own ends, several on a shared one with a tenth of air (each sensor its own where units
differ), a nice one (1 · 2 · 2.5 · 5, four intervals at most) wherever a horizontal grid or bars are drawn. A nice
scale spans the readings' own range — a day at 17 … 23 °C reads on 16 · 18 · 20 · 22 · 24, on whole steps where one
fits (never 15.0 · 17.5 · 20.0), whole ticks written whole; a band counts only where the style draws one — and holds
zero only where bars stand on it, where the readings reach or cross it, or where the quantity starts there (a
counter, power, energy, rain, a price, a battery); a temperature, a humidity or a pressure never forces it. A card
may lay its own nice scale and hand it over (`ChartSpec.ticks`: the Energy usage card's, which hugs its stacks).
**Bars** stand for what adds up (a counter, energy, power, rain, gas, water, a price — never a measurement of a
state): a window reads in at most 24 of them (an hour each over a day), each a slot's mean, or what a counter gained
in it. A bar is 40 % of its slot, 2–40 wide, corners min(4, w/2) (under a line 60 %; several side by side share 70 %,
§ Chart → Columns and lines together). A `null` reading breaks the line.

**Clipping and what stands proud.** Every line, area, copy and bar is clipped to the plot (after the scale's column,
the line's half width either side for its round caps). Only the dot, Fluvy's knob and the bubble stand proud of it,
by their radius, inside the headroom and the card.

**Marks.** The lowest and highest readings (`step`'s highlight) are marked over what has happened, never on the
forecast: the knob at now is the only ball there, and a forecast's line ends bare.

**Knobs.** No circle of the engine's own: the end of a line and now are Fluvy's knob (`.fv-knob`, the thermostat's
ball: card fill, 2 px ring in the tone, the dot a quarter of it, the lift on a 6 px card-coloured halo that cuts the
line), 16 across in a chart; where the end of the past is now there is one ball. The classic dot stays the classic
dot.

**Text by rule.** The axis's labels: the first flush with the plot's start, the last with its end, the others centred
on their tick; under a scale the axis row starts where the plot does. The scale's ticks (11/500, secondary ink)
right-aligned on one column 8 before the plot, each centred on its tick, the zero line the strong border. A bar's
value centred over it: where the style lights some (a highlight, the MAX bar), over the lit ones alone; else over
every bar where the slot holds 30, over none where it does not. The bubble centred on its x and kept
inside the plot's width — its tail moves, not the pill (the classic bubble leans 16 into the card's padding, as 1.0
drew it).

**Colours.** A lone series wears its card's colour › its tone › the accent; several on the Chart and Energy usage
cards wear the palette's six series colours (`--fluvy-graph-1…6`, ΔE2000 ≥ 8 pairwise, icon contrast on the card) or
the house's saved set, unless the card names its own; the sensor card's several sensors keep their measures' tones
(§ Several sensors), the History page its hashed graph colours. A saved set's colour is **one of the palette's** or **a hex of its own**. One of the palette's
is named, not copied — its twelve series colours (`graph-1` … `graph-12`), its accent, the statuses (`ok`,
`warning`, `danger`, `notice`), the lit light (`light`) and the energy states (`solar`, `grid`, `battery`, `water`,
`gas`, `home`) — and worn by its token (`var(--fluvy-graph-3)`, `var(--fluvy-state-energy-solar)` …), so the set
**follows the palette and the mode** at draw time, with no fitting and nothing per frame: choose a green palette and
the charts wear that green. A hex is **fixed**: the person's hue as chosen, and each mode wears it **fitted** to its
card, as the palette's own six are built and as the house's statuses are — a colour that does not hold 3:1 on that
mode's card goes away from it (deeper in light, lighter in dark) at its hue, only the lightness moving (and the
chroma sRGB cannot hold there), as far as the gate asks, then up to a twentieth of the scale further where that sets
it 8 apart from the colours before it, the palette's among them; a colour that already holds both is worn as picked.
A set is fitted once per set and palette (the look's), never per frame; a series of hexes carries both colours
(`fc-set`: `--fc-light`, `--fc-dark`) and the engine's sheet wears the mode's (`:host([dark])`, `[data-mode='dark']`),
its legend's square too. The check reads both modes as they are worn, so two of the palette's own that sit together
(Linen's accent and its first series colour) are said by their words. A series of the Chart card and a source of the
Energy usage card may name one of the palette's colours in their `color` the same way (a colour name or a hex stays
as it is). The fills, the soft copy and the bars derive from the ink once, in the engine's sheet: fill top the
house's % (several 16 %), the band 14 %, the copy the ink at 55 % over the card; dark mode +6 points. The new tone
`ok` (the success role) is what is good or cheap.

**Gauges are Fluvy's controls, read.** `ticks` (the gauge card's ring since 1.0, `<fluvy-dial gauge>`), `dial` (the
thermostat's dial read — `<fluvy-dial readonly>`: its disc, its knob, no stepper; in a tile a 20 knob its ring can
carry, touching the disc's rim, the reading whole inside), `ring` (the border's circle lit to the value, round caps,
Fluvy's knob at its end, the reading in its middle with the unit under it), `ruler` (`<fluvy-ruler readonly>`, lit to
the value, its knob whole). Every knob is the thermostat's ball — its dot, its lift on its halo — never the read-only
marker. Nothing is lit, no knob, "—" when there is no reading.

**The gauges that move.** Seven more gauges, each a small scene whose motion is its sensor's own variable, drawn only
where a card's sensor is of its kind (else the card's ticks): `liquid` (a percentage, a humidity: two slow waves, 9 s
and 14 s, a wavelength across the box, the reading in the larger of water and air), `thermo` (a temperature: no water
— a sky over the ground tinted by the comfort's tone, cold the fifth series colour, mild the accent, warm the warning,
extreme the danger at 16 % where the rest are 11 %; snow falling on a drift under 16 °C, a mild sun turning in 36 s
and a fair cloud drifting across over a hill (the fourth series colour) to 24, a stronger sun (18 s) and heat haze off
dry ground to 35, a blazing sun (9 s, its halo breathing at 2.2 s) over dunes with saguaros from 35; the reading in
the sky's top left, the comfort's word under it — Cold, Cool, Comfortable, Warm, Hot, Extreme heat), `tank` (a volume
or a level: quicker, shorter waves, bubbles in its right part while it fills, twice as many and as fast from a third
of the tank an hour), `battery` (its charge as a level in the battery's tone, the warning's under 40 %, the danger's
under 20 %; bubbles and the glowing bolt while it charges, faster as it fills faster), `pulse` (power: a disc in the
tone with the bolt, rings that beat in 3.2 s under a kilowatt, 1.8 s under three, 0.95 s above), `air` (wind, a
ventilation's flow: streamlines in a band of the page's colour over the reading, 4.2 s calm under 10 km/h, 2.2 s a
breeze under 30, 0.9 s strong wind) and `sun` (what the sun gives: rays that lengthen with its share and turn in 60,
34 or 16 s, a breathing halo). How fast a tank fills or a battery charges is read over the window's last two slots
(its last hour over a day). Bubbles are white at 75 % in both modes; a drift and a cloud white at 60 % over the card.
- **The reading is placed by rule**: in a box (the liquid, the tank, the sky) on the 4 grid, 16 in (12 in a tile),
  never across the waves' reach (the line, `wave` either side of it, and 4 more) nor any sweep of the weather (a flake
  down its fall, the cloud across its drift, the haze up its rise, the sun's rays and halo); the sun keeps the corner
  beside the reading, else stands under it, smaller where it must. Under a mark (the battery, the pulse, the air, the
  sun) the reading is centred. A reading is the figure (32/700, 24 in a tile, 20 at the last) with its unit and a word
  under it (13/500, 12 in a tile): the word gives way where it does not fit, the figure never.
- **Room.** On the gauge card a moving gauge takes the column's width and the dial's height (its range's labels'
  too), so the card keeps its size; on the humidity card the liquid takes the ruler's room and its labels' (64), the
  figure the readout's over it.
- **Motion** is CSS alone, one keyframe set in the engine's sheet, on transform, opacity and the dash offset; no SVG
  filter. Told not to move (`animate: false`, the card's, else the house's), or asked for less by the system or the
  house, a gauge rests on its first frame — still a wave, never a flat line — and what exists only moving (bubbles,
  rings, snow) is gone. Out of reach it keeps its room and its anatomy, grey and still, "—".

**The cards that take them.** A card is offered only the styles it draws, and a style it does not draw is its classic
(the house's soft leaves the history bars and the arrays as they were).
- **The sensor**: classic, soft, glow, minimal and step, and `bars` and `columns` alone where its readings add up; a
  tile's spark `minimal` where the card's style is, else classic.
- **The energy card's line**: classic, soft, glow, minimal, step — a stepped power on a nice scale from zero in the
  unit the card's figures take for the window's peak (kW for a house that peaks at 3 kW), the hours under the plot
  after the scale's column; a classic line asked thin keeps 1.10's one pixel. **Its stacked charts** (by source, the
  whole house): classic, soft (the bands' fills at 24 % over the card where classic's are 40 %, the house's hairlines
  in place of the dashes), step (each bucket held across it); their lines thin 1, regular 2, bold 3.
- **The history bars**: classic (1.10's gradient), bars (the ink, flat, rounded as the house's bars are, a highlight
  lighting the highest, the lowest or the bar in progress and the rest the border's grey), columns; the mini row's
  sparkline classic or minimal (a thin line through the bars' values, its dot at the end).
- **Production**: classic (1.10's bars over the forecast, the arrays in the ink's ramp), soft for one meter (an hour a
  bar, the best hour in the ink, the rest quiet, the hours to come the forecast's hollow, now marked), columns (the
  arrays stacked in the series' colours, the legend's squares in them); a forecast day in each is all to come
  (§ Energy → Forecast days).
- **The gauge card's ring**: ticks (1.10's dial), dial, ring — in the dial's room (its box wide, as tall as the dial
  down to its range's labels: `dialLabelTop`), so the card keeps its height — or a moving gauge that reads its sensor;
  the bar and the signed ring have one look each. **The humidity's ruler**: ticks (its marker, the classic), ruler
  (read lit to the reading, Fluvy's knob on it) or the liquid; a dial or a ring has no room in its band.
- **The distribution's stack and the bars card**: classic or soft (each part of the stack a pill, a bar's ink
  deepening along it from 60 %). The score's rings are the engine's arcDash and keep their one look.
- **The History page** draws in the house's style and has no setting of its own: classic is its 1.10 plot, any other
  style its lines through the engine over the page's room and rules, on the page's own scale (its two rules keep their
  figures), a lone line in the accent and several each in its entity's graph colour.

**Motion.** A chart draws itself in (900 ms), its marks fade in after; once it has been read, the marks a read brings
and takes away (the cursor, the mark on each line, now's knob back at rest) come at once in the short fade (120 ms), as
the bubble does. `animate: false` (the card's, else the house's) or the system's reduced motion draws its resting frame
at once. The fade owns `opacity`: a layer's own strength is its `stroke-opacity` / `fill-opacity`.

**Reading.** A pointer over the plot (a finger held on it) reads it: the cursor (classic's dashes, a style's hairline),
the mark there, the bubble saying when; ← → (Shift five) Home End read it from the keyboard, Escape lets it go.

**What not to do.** No rainbows of series; no glass knobs or circles of a chart's own; no SVG filter on anything that
moves; no mixing styles in one view (the house's one style governs; a card may differ on purpose); no fill or copy past
the plot.

## Chart (1.11)

The Chart card (#68) draws any time series on one chart, from what has happened to what is to come: a sensor's
history or its statistics, a list in its attributes (a price's day and tomorrow, a solar forecast), a weather's
forecast. It is the engine's (§ Charts) in its house's style or its own.

- **The window** (`span`) rolls to now (24 hours, any hours or days) or is the house's day, alone or with tomorrow —
  which is today alone until tomorrow's prices are published. Its readings lie on equal slots, each what was in force
  across it weighted by how long (an hour of four quarter prices reads their mean; a meter drawn as bars reads what it
  gained), a line's points between the slots so its ends sit on the window's: a stepped price holds its own slot
  beside a smooth forecast. A stepped line is one path a run, its slots never under 5 across on a round length of
  time (a phone's card reads a day of quarters by the hour, a wide one keeps the quarters): a step narrower than its
  line is a bead, not a step.
- **Series**: six at most, each a line, an area, columns (under the lines, on one nice scale that reaches every
  reading) or its band; a lone series wears the card's colour, several the palette's series colours, and a series'
  own `color` may name one of the palette's (§ Charts → Colours); the forecast of several keeps its series' ink,
  dashed, where a lone one's is the style's.
- **Thresholds** colour a line from a value up to the next one: the line drawn again in each one's ink, clipped to its
  stretch of the scale, so it changes colour exactly where it crosses — a bar takes the ink of the threshold its value
  reaches; `ok` is the good, cheap one.
- **Marked windows** (`highlight`, a lone series): the lowest and the highest mean of `highlight_hours` over what is to
  come (from now's slot, where three windows' worth of readings lie ahead, else over the whole window), each a stretch
  of the plot behind every layer in its tone's fill at 55 % (a price's cheapest the ok tone, its dearest the danger's,
  any other series' its own) and a pill that names it — "Cheapest Fri 13:00–15:00 · 0.078 EUR/kWh" — in one of four
  forms, longest first (without the unit, without the figure, the hours alone), every pill in the same form; where the
  row holds none, the stretches say it alone.
- **The value row** (full, 16 + 64): the first series' reading now at the largest readout size (l or m, whichever lets
  the pills say the most) with its change on the period before as a neutral pill on the value's foot ("+5 %", a
  rolling window against as long a stretch before it, a calendar day against the day before; from the recorder only),
  the marked windows' pills at its end — or, for two or three series, the legend's lines with each reading at their
  end; four or more name themselves under the axis in two lines of two or three columns (+44).
- **Reading it.** Under a row that says the reading, the plot rises to 12 under the chart's top (the knob's room), and
  while the chart is read the row reads it — the value with the time as its label, or the legend's lines each with its
  reading and the time a pill on the axis under the cursor, the hours giving way (the several sensors' card's) — and
  no bubble is drawn: the cursor and its mark on the line alone, the marked windows' pills where they were. Where the
  row has nothing to say the chart takes its room (200) and keeps the bubble's 44; without the head (`show_head:
  false`) the bubble reads the chart in its 44 above the plot, under a row of the pills alone too.
- **Compact** is the head, the chart and its axis; **the tile** the reading over a spark of every series. The scale's
  column folds where it would leave the plot under 120 (half a section).
- **The axis of a calendar window** says the day of a midnight between its ends ("Thu 00:00 · Fri 00:00 · Sat
  00:00", never a bare 00:00 that could be either day), and where the times do not stand 12 apart, the days alone
  (Thu · Fri · Sat).
- **Heights** by variant and series count only: 320 (364 with a legend or readouts of four or more), 240, 168;
  loading (the skeleton), empty (the ring and "Nothing to chart in this window" on the page's fill) or out of reach,
  it keeps them.
- **Following a date picker** (1.20, #181, `collection_key`). The window is the picked range, its subtitle the range
  in the energy cards' words ("September"), its statistics in Home Assistant's grain (a meter's change by the hour,
  the day or the month; a measurement by five minutes, the hour or the day), a range of days marked by its dates. While
  the picker compares, the range before it lies behind the first series as a ghost, as the Energy usage card's: one
  column a slot, 1.8 × the bar (never wider than its slot less 2), the text's ink at 9 % (14 in dark mode) behind
  columns, a line of 2 in the text's ink at 24 % behind a line; the scale reaches it.
- Its chunk is its own (`chart-card`, beside the engine's `chart`): every page carries only its tag and height
  (`chart-family.ts`).

### Columns and lines together (1.27, #273)

Where a line stands over columns, the columns are the ground and the line the figure (`ChartSpec.combined`, both
drawings told), in every style.

- **The columns** take 60 % of their slot (a lone series' 40 %), rounded as the house's bars, in their colour mixed
  38 % into the card's (20 % for the period still running): solid, so a band behind them never shows through and a
  see-through card keeps them whole. The ones the style lights keep their ink (the soft style's highest, the step
  style's lowest and highest), and the column read is lit in its ink whatever the style quiets: it is the cursor, and
  no line is drawn across the plot. No bar's value is written over every column: only over the ones a style lights.
- **The line** has no fill nor soft copy of the style's (a series' own `fill`, and `kind: area`, keep theirs). A smooth
  one is monotone (Steffen's slopes): through each point, flat where it turns, never past the two points a stretch
  joins, so it never bulges over a peak no column reaches; its points stand on the columns' middles. A line's band
  stands behind the columns (the columns' drawing draws it). A line over columns is one of several: it marks no lone
  line's lowest and highest in the ok and danger tones.
- **The keys.** In the readouts a series drawn in columns is keyed by a column (6 × 10, its top round), a line by its
  line.
- **The scale** is the columns' (a column's height is its value on it); a line of another unit stands on one of its
  own, unlabelled. A card may write it for the line instead (`scale: line`, #406), where the line is what is read
  and the columns can say their own figures: the first line's unit takes the ticks, the gridlines and the card's ends
  (`y_min`, `y_max`), a measurement keeping to its own range (below zero too); columns of another unit stand on a
  nice scale of their own from their own zero, unlabelled, and the zero line is their floor, the ticks' zero a
  gridline as any. Every figure stays in its series' unit.
- **Two kinds of columns** stand side by side in their slot, a lane a series in the series' order, across 70 % of it,
  2 apart; the `columns` style stacks them, each unit's stack in a lane of its own.
- Seen and set aside (2026-11-30): the columns fading to the floor under a ring of the card round the line. The fade
  takes away a column's foot, where its value starts, and the ring cuts the columns and paints the card's colour over a
  see-through card.

### A series of states (1.23, #228)

A series may be drawn as its states (`kind: states`): a switch's on and off, a door's open and closed, a heat pump's
mode as words, on the same time as the numbers over it — so the reason a number moved stands under it.

- **The strip.** One a series, under the plot and over the axis: 12 tall with 4 above it, corners of 4, on the track's
  own fill (the inset, as the History page's state lines), from the plot's start to its end (after a scale's column),
  so a stretch lies under the readings of its time. Each stretch is painted by the house's rule for a thing's states
  (`stretchTone`, § History page): on in the series' own colour (its legend's), doing something quieter the neutral,
  resting the track's fill, `unavailable` and `unknown` the neutral striped — a gap, never "off". A series may give a
  state its own colour (`state_colors`, the devices' key: a tone, a colour, `none` for the track's fill; its editor
  folds one under "Colours by state" for each state its entity lists, a select's options or a climate's modes, else
  on and off, each named in Home Assistant's words). A stretch
  with a look keeps 2 px (a minute's open door is a mark); two side by side of one look are parted by a hairline of
  the card's fill. Out of reach the track is edged in the unavailable border, the card being the page's fill.
- **Its place among the series.** It stays out of the scales and the plot: the lead is the first series of numbers
  (its reading heads the row, its change, its thresholds and marks). It takes a series colour and a line in the
  legend like any other, its swatch the colour it shows on (its `on`'s, else the first state it names a colour for).
- **Reading.** The chart's cursor runs on down the strips in its look (a style's hairline, classic's dashes), and a
  pointer on a strip reads the chart as one on the plot does. The legend's lines, the value row and the spoken label
  say the state then in Home Assistant's words ("Open", "Heating"), "—" where nothing was known.
- **States alone.** With no series of numbers (or none with a reading in the window) the strips take the plot's
  room, each as tall as the room leaves them, 4 apart, corners the controls'; under a row that reads the chart the
  row says the state ("Closed", large), else the bubble does, over the strips. A tile of states alone says its state
  now over its strip, 12 tall, 4 over the spark's floor.
- **Heights.** 16 more a series of states, from the config alone (`chartHeight`); loading or empty, the skeleton and
  the empty panel take the strips' room too.
- **Motion.** A strip draws itself in from the start as the line does (a clip, 900 ms after 120), at once where the
  chart may not move.

**What a history reads (`stat`, #228).** A slot or a point of a sensor's history reads its mean by default; a series
may ask for the lowest, the highest or the last reading instead — a template sensor's 0 and 100 drawn with `stat: max`
and `curve: step` reads 0 or 100, never a mean between.

**A gap.** A sensor that said `unavailable`, `unknown` or no number at all is a gap from then until its next number:
its line breaks, its area under it, its columns stand empty where none of their slot was known, and the value row
reads "—" there; a slot that knew part of its time reads that part.

### A statistic's line, and the pointer on the plot (1.27, #273)

- **A line of a statistic whose step is its bucket** (a day's, a week's, a month's; an hour's where the plot holds
  them) is drawn bucket by bucket: each bucket's own value in its middle, where its column stands — never the mean of
  two buckets on their boundary, half a bucket early — and one point on each of the window's ends, the bucket in force
  there. A day is as long as it is (25 hours the night the clocks go back), a week from its Monday, a month to the
  next one's first; a bucket the recorder did not keep breaks the line where the one before it ends. A finer bucket
  than the plot holds is drawn as before: the mean around each round time, a calm line. The Energy card and the
  details sheets draw theirs the same way.
- **Read by the bucket.** A statistic is read by the bucket under the pointer, from its start (Home Assistant's 12:00
  is the bucket from 12:00), its mark on its point; a sensor's own history at the round time nearest the pointer. Over
  columns the lines are read by the slot as the columns are: the cursor stands on the slot's middle, each line's mark
  on its point there, every series that slot's, the slot that holds now what it has so far. A slot or a bucket of a
  day or more is said by its date ("Tue, Sep 8"), never its midnight.
- **The pointer on the plot.** Where a scale's column stands before the plot, the pointer is read along the plot after
  it (`scrub(controller, left)`): the cursor stands under the pointer, and a pointer over the scale reads the plot's
  start — on the Chart card and on the Sensor card whose style draws a scale.

### A series' own thresholds, its lowest and highest points, a readout each (1.26, #264)

- **Thresholds of its own.** A series may name its `thresholds`, read in the unit it is written in (its `unit`, else
  its sensor's): they colour its line or its columns in the card's place, the card's still colouring the other series
  of the lead's unit. Its figure takes its band's ink where the row says it (the readout, the legend's line, the lone
  series' reading); the card's colour a figure in the readouts alone, so a card that names none of its series' looks
  as it did.
- **Its lowest and highest points** (`highlight: min | max | both` on the series; the card's `highlight` marks windows),
  across all it draws, what is to come too: its band's lowest low and highest high where its band is drawn, else its
  readings' own, which a point's or a slot's mean averages away (ten seconds at 254 V read 254 V, a statistic's from
  each bucket's own lowest and highest), the reading now among them where the window holds it, so the highest is never
  under the reading beside it. The figure is the reading's; its mark stays on what is drawn, at the point or the slot
  that holds it, and its time is the reading's own moment on a line through time, the slot's start on columns and steps.
  On the plot, dots alone, never words (they would meet the lines and the bubble): a lone series' in the ok and the
  danger tones, each of several in its own ink (its band's where a threshold claims the point, as its line there),
  ringed in the card's colour so it reads on its line. Columns light the two (the rest go quiet) with their figures over
  them, as a lone bar chart does; a stack of columns marks none, and its readouts keep no room for them. A flat
  series' lowest is its highest: one point, marked and said once, as its highest. When a point was is said in the
  house's time format, with its weekday on a window longer than a day, its date past a week, its date alone for a slot
  of a day.
- **Said in the row.** A lone series says its points as pills at the row's end, a row each way: the marked window and
  the point of its kind side by side ("Cheapest …" beside "Low …"), each led by its glyph (the chevron up or down, in
  its tone's ink) where a window's pill has its dot, in one of four forms every pill shares, longest first: "High 5.4
  kW · 13:00", "5.4 kW · 13:00", "5.4 kW", "5.4". Under a readout they are a 16 line, 12/500 in the secondary ink,
  each figure 12/600 in the text's (its band's past a threshold) after its glyph, the lowest first (1.27: as a range
  reads and the pills' rows stand), the times giving way first, then the lowest; one form for every readout. The words
  whole go to a reader, and into the chart's spoken label.
- **Beside a series of states** (1.27, #268). A strip is no series the points count: a lone series of numbers keeps its
  pills beside a series of states. Where the row is the legend's lines (two or three series), the first series that
  marks its points says them on one line over them — "↓ 18.6 °C 17:25  ↑ 21.5 °C 21:00", the 16 line of a readout's,
  8 over the lines, the times giving way first, then the lowest — its glyphs and figures in its dots' colours: the ok
  and the danger tones on the plot's lone line, else the series' own (a band's ink past a threshold wins). Two lines
  and it stand in the row's 64; a third takes 16 from the plot, the card its height.
- **The card's thresholds** colour the series written in the lead's unit — in no unit, the series of no unit alone.
- **A readout each** (`readouts: true`, the full card with its head over two series of numbers or more): the several
  sensors' row (§ Several sensors) in the value row, in place of the legend: equal columns, three to a line at most
  (four series two lines of two, five and six two of three), a 36 hairline between two of a line, none before a
  line's first; each its name and its key (12 × 2 in the series' colour) over its reading, every reading at the size
  they all hold (m, s, xs), 48 tall, 64 where its points are said under it, 12 between two lines. They are fitted on
  all each may say (its reading now, its lowest and its highest, a state's every word), so a read never moves them;
  where a name would be cut in its column (half a section), the legend's lines come back, one a row. Read, each says
  that moment and the time is a pill on the axis; its points stay. Four series or more take the card's 364 whatever
  the legend says; what two lines of points take past it is the plot's.

## People (1.6)

- **Each their own**: a name, a colour (a 2 px ring round the avatar, 2 clear of it on the card: a picture would hide a
  fill), and a tap and a hold of their own (a page of theirs, by default their details).
- **The title** is the card's own where it fits beside the map's round, a shorter one where it does not ("Who is
  home" → "At home"); a typed one is the user's (a name, which may end in an ellipsis).
- **A person's line** keeps their state; its detail (the zone, the time) goes, whole, where the column cannot hold
  both: a state never ends in an ellipsis. Where a state would not hold its grid column even alone, the card lays its
  people as rows. Rows give their avatars together, as every list's circles (the hairline then starts the row); a
  battery stays whole and its detail goes first; a state that would leave a name under 40 is a dash, its word the
  row's label.
  Someone out of reach says a word that holds the grid's column — their state, else "Unavailable", else a dash — and
  never turns the grid into rows (1.9).
- **A phone's charge** (`show_battery`, or a battery named by hand): the set's battery glyph (20, 16 in a row's sub)
  filled to its level, 12 wide inside and never under 3 so a low one shows, then the figure ("78 %", "—" unread). At
  20 % and under, glyph and figure take the warning ink; on its charger (Android's charging sensor, iOS's battery
  state, a tracker's word) a bolt crosses the glyph with a card edge and it is never low. The grid puts it under the
  state line, 4 below; a row before its detail ("▮ 78 % · 19:47"). Found from the tracker the person is seen by, else
  any of theirs, else a tracker's own `battery_level`.
- **A phone's row (`variant: compact`, 1.29, #351):** everyone across the card in equal columns, as many to a row as
  hold a face (48: its 44 and 2 a side, so a 360 phone's card holds six); more than that share the rows they take
  evenly (seven on a 360 phone are four and three), every row in the same columns, a short one from the first, 16
  apart; never a scroll, never a squeeze. A face is the 44 avatar with its presence dot over its name (13/600, which
  may end in an ellipsis) and its state (12/500), on 16 lines, the mini tile's words: the zone, else the word ("Away"
  where a zone's name would not hold), else "Unavailable", else a dash, never cut; a person's line (#303) takes the
  state's place in the state's ink. A colour's ring is drawn inside the face (2, then 2 of the card), so faces 4 apart
  keep it clear of each other. The phone's charge is a 24 × 20 badge on the face's top right corner, 4 above and 2 out,
  as the dot is on its bottom right: the battery glyph alone, its figure read aloud, low and charging as above, a
  phone that says nothing its empty glyph in the disabled ink (never read as a flat battery). The row says no time
  unless `show_time: true` asks, then a third line, how long they have been as they are ("2 h", "47 min"), the rows a
  line taller. The head stays unless `show_head: false` takes it away. Its height is its config's: 84 a row, 16
  between, at a 360 column's six.

## Openings (1.6)

- **Each row its own**: a name, an icon, a colour, a tap and a hold. Its colour is who it is: its circle wears it at
  rest. What needs acting on (open, wet, smoke) fills the circle in the warning tone and says its state in the
  warning's ink, whatever its colour; events (motion) and the rest stay neutral.
- **Layouts**: rows (60, the time under each name: "14 min" open, "2 h ago" since — gone, whole, where it would not
  fit beside the value), compact (48, the name and the
  state on one line; a value never wraps), or tiles (two a row, 84 inner tiles, columns at the dashboard's gap and rows
  8 apart: the circle, the name, the state and its time; an open one fills in the warning, a coloured one wears its
  rest wash; a tile's time goes, whole, where its tile cannot hold it; where a state would not fit even alone, or a
  name beside the circle would end before it had begun (96, or the name), every tile gives its circle's room to its
  words, and where a state still would not fit, one tile a row — measured in the tile's own type, at the grid's own
  gap). `show_time` takes the times away.
- **Half a section (1.23):** a row's state stands as every list's does (`fitValue`): beside the name while the name
  keeps 96 (or itself), on its two lines where it is a few words, and under the name, at its start, where beside it the
  name would be cut under 40 (German's "Geschlossen", Russian's "Обнаружено" at 152), the row growing by its line, its
  time kept; a compact row's too. A tile's state that no tile one a row would hold at its 13 takes the mini tile's 12.
  Never cut.
- **A sensor that cannot be read** (gone, unavailable or unknown) is a dash on its tile — on the dashed skin of
  anything gone, on the live skin when unknown — so its state never lays the tiles out otherwise; its word is said
  where the time would be when it fits, and is always its label.
- **The "all sensors" row** gives its circle with the rows'. Folded, it says what it hides and any alert among it
  ("2 more · 1 open"; compact, "+2" in the warning's ink); its chevron turns up when it is open.
- **The head** keeps its badge (the card's alert) before the sub's last part, then gives way as every head; the
  sheet's "Openings & motion" where it keeps both its circle and its badge, else "Openings".
- **The same sensor twice** keeps both rows (rows are by position, never by entity).
- **A row's own class and words (#102):** a row may read its sensor as a class of its own (`device_class`), which
  gives it the class's words, its icon open or shut as it stands, and whether its on needs acting on; its own words
  for a state (`states`) come before the class's, in the row, the tile and the label alike. The class decides what
  counts: words alone never make a sensor an alert (a tilt sensor reads "Tilted", calm), a borrowed window does.
- **What is detected, as an alert (1.23, #223):** motion, occupancy, presence, a vibration or a sound is an event and
  stays neutral, until the card counts its class (`alert_classes`, a multi-select of Home Assistant's classes that are
  no alert by themselves, offered while a row is read as one) or a row says so (`alert: true`, or `false` to silence a
  row whatever its class or the card says; the row first). It then alerts as an opening does: its circle and its
  state in the card's tone (the warning's unless `tone` says), a tile filled, its time how long it has been on, and
  the count — "2 detected" where every alert is something detected, "2 alerts" with an opening or a leak among them,
  as the "All sensors" row says what it hides.
- **The real last change (1.11, #67):** a row's time — the openings card's "2 h ago" or "14 min", a list row's *last
  change* line (entities, lock, camera, alarm), a tile's (a tiles group's, a room's), a template's, a person's, a
  helper row's — is Home
  Assistant's `last_changed` unless the row says where the real one is read (`since`: an entity whose state is a
  timestamp, ISO or an epoch in seconds or milliseconds, or `attribute:<name>` of the row's own entity), and the
  openings card names one for every row at once (`since_pattern`: `sensor.{id}_real_last_changed`, `{id}` the row's
  object id, `{entity}` its whole id; a row's own wins; no default pattern). Empty, unknown, unavailable, unparsable
  or missing falls back to `last_changed`. The sensors a card reads this way are watched. The editor's `since` is a
  select of the house's timestamp sensors (`device_class: timestamp`), any other value typed; the openings card's
  `since_pattern` shows while its rows say their times (not compact, not with the times off).

## 3D printer (1.6)

- **Full**: the head; the picture; the progress row; the bar; its line; the readouts; the filament unit's trays; the
  buttons. **Compact**: the head, the bar and one line, the readouts at the extra-small size. **Row**: the compact
  anatomy (76, 16 in), the printer's circle ringed by the job, its name over what it does, pause or resume. Narrow,
  it gives way in order: the line's trailing parts (the ring says the progress), then the round (where the state or a
  name's 96 would not hold beside it), then the name takes an ellipsis; the state is never cut.
- **The head**: the printer's glyph (the warning's when it failed, so a failure never reads as a pause), its name, the
  job (the stage while it prepares: "Heatbed preheating"), the state in the badge. The badge gives way first, as
  badges do, and the state is then said at the head of the sub ("Failed · Hook"): the state is never left unsaid.
  The job is the file sensor's name without the slicer's extension; a printer without one (Creality) says it in the
  status's own attributes, and a "None" (FlashForge at rest) is no job.
- **Why it failed**, in the integration's words, is a line of its own under the head: 13/500 in the warning's ink,
  two lines at most. The failed job keeps its bar where it stopped. A printer without an error of its own says the
  code its status carries (Creality's "2004").
- **Who it is**: a printer of an integration the card knows (OctoPrint, PrusaLink, Bambu Lab, Moonraker, Creality,
  Elegoo, Anycubic, Snapmaker's U1 and its older line, FlashForge) is read by its own words, the entity known most
  surely to play a role playing it (a "print status" over a "wifi status"); a printer of any other is known by what
  it has — a status, a heater and a job's measure together — so a washer with a progress is never one. A duration is
  read in its sensor's unit (minutes, seconds, Elegoo's milliseconds) or as a clock ("01:02:03", the older
  Snapmaker's). A system button, an emergency stop and a unit's own readings are never a role.
- **The picture**: the camera (stills, or Home Assistant's stream with `camera_view: live`), else the job's preview
  (`image` picks); its shape and fit as the camera card's (16:9 by default), never taller than 360 — capped, it keeps
  its shape, centred. A preview is fetched again only when its picture changes.
- **The card's colour** stands in for the accent only: paused and failed keep the warning, whatever its colour (as an
  item's colour never covers a status anywhere: an open window's tile stays the warning's).
- **Narrow** (where a heater's widest pair, "888 / 888 °F", would not hold half the column at the extra-small size;
  measured, never a fixed width): every heater reads alone and the layer writes its total as its unit ("112" with
  "/ 240"), so two readouts hold a row where their figures fit.
- **The progress row**: the progress at the large size and the time left beside it on its baseline; where the two (a
  label or a figure, the wider) and 16 do not fit, the time left goes under, on the column's start, 12 below.
- **The bar**: 8 tall, radius 4, in the phase's tone; under it one line: "Ready at 22:59" (the integration's finish
  time: it does not drift), the time printed so far, the layer where no readout says it — its parts left out whole,
  from the end. Finished: "Finished at 21:17", from the finish time or when the state changed, never now; another
  day's moment says its day by the calendar ("Ready Fri at 05:27", a date from six days out), a job finished before
  today how long ago ("Finished yesterday", "Finished 2 days ago").
- **The readouts**: equal columns, as many a row as hold every label and every value — at the small size, else the
  extra-small, before one fewer a row (two at the extra-small beat one at the small) — never leaving one alone on a row of three or four (four as two by two, five as three and two); a last
  row that cannot fill is centred. A heater says "142 / 220 °C" from 3 °C off its target (5 °F), and its reading alone
  from 1 °C (2 °F) (no flicker between); it is always measured as its widest form ("888 / 888"), so a drifting heater never moves the
  card. Each readout opens its entity. Any entity of the printer can be one more (`sensors`).
- **The filament unit's trays** (Bambu Lab's AMS, Creality's CFS, Anycubic's ACE — on the printer's device or on one
  of their own reached through it; the unit's slots in their number, the spool outside it last): a 44 cell a tray,
  its colour as a 12 swatch and its type (by the words the units use: `type`, `material`, `name`, else the state), the
  one printing (`active`, `selected`, `loaded`) ringed in the accent (a 2 px ring and its words in the accent's ink,
  never a fill: the action row keeps the one loud fill, and it says so to a reader, `aria-current`), an empty one
  (said so, or holding no type) with a dashed ring (a shape of its own); every swatch has a ring in the text's ink at
  about half, so black filament on a dark card and white on a light one still show. Four a row where every
  type fits its cell, else two, else the swatches alone (the type is each one's label and tip), four across where each
  keeps 44, else two by two. Cells with a hairline: a state, not buttons. The trays and the buttons share one gap, 8 to 16 (never wider
  than the 16 between the two groups): the first that lands both rows on the 4 grid, else the one nearest 16 that
  lands them on whole pixels; 4 only where nothing wider keeps every cell 44.
- **The buttons**: pause or resume (the primary, in the row too), stop (asked first, in Home Assistant's dialog), the
  light (the glyph takes the accent while it is on). Never a system button or an emergency stop.
- **Tones**: printing, preparing and finished in the accent; paused and failed in the warning (failed with its own
  glyph); at rest and stopped neutral; offline at rest (below).
- **The ring** (the row): 2 px at r 26.5 round the 44 circle, 3.5 clear of it, from twelve o'clock.
- **The row** with its ring is the card's button as the bare row is: a cover over the whole row taps and holds (the
  head's rule, #42), its pause or resume round raised beside it, its own.
- **Out of reach (1.9)**: a printer whose status cannot be read (unavailable, unknown, gone from the house) stands at
  the size of a job in the unavailable skin: the head with its badge, the picture's plate in its shape (the camera's
  glyph and why; also where only its camera is out of reach), the progress and the time left as dashes over an empty
  bar and a "—" line, its readouts (the layer too) as dashes, its trays, and pause, stop and the light still. The time
  left is measured as its widest form ("100 %" beside "88 h 88 min"), the layer as the job's count of digits, a tray as
  at least the empty one's word: a job counting down, a layer counting up or a tray emptied never moves the card.
- **Off screen (1.9)**: the stills pause (the period is 0 while the holder says the card is not seen) and the card
  back on screen pulls one at once, as the camera card does; the job's preview waits for the screen too.

## Appliances (1.9)

**One appliance card for every kind, one list for the house's.** A washer, a dryer, a washer-dryer, a dishwasher,
an oven (steam ovens too), a microwave, a hob, a hood, a fridge, a freezer, a wine cooler, a coffee machine, a kettle,
an air fryer, a toaster, a blender, a sandwich maker, or an appliance on a plug: the anatomy is one (a head with its
state, its times, its maintenance, its buttons), and each kind changes only its hero — a cycle's progress, a
temperature on its way, a hob's plates, a fridge's compartments, a state and its counters.

- **What it is**, asked in order: the card's `kind`; Miele's model, which is the appliance's type in English ("Washing
  machine", "Coffee system"); LG's model, which ends in its device type ("WM4000 (DEVICE_WASHER)", the older
  integration's "(TOWER_DRYER)"), a WashTower being two devices named "… washer" and "… dryer"; the keys only one kind
  has (salt is a dishwasher's, i-Dos a washer's, a cavity's temperature an oven's, Home Connect's programmes name their
  appliance, a Matter setpoint that tops out under 30 °C is a compartment's); the words of its name in any of the ten
  languages, read with its accents off (a "Sandwichtoaster" is a sandwich maker before it is a toaster). **Never
  one**: a vacuum (Home Connect's robot has no vacuum entity, only its keys; LG's robot and stick), a charger, a 3D
  printer (the printer card's: a washer is never a printer, a printer never an appliance), a hair dryer, and — until
  1.10 — a warming drawer, LG's Styler, a kimchi fridge.
- **Who plays what**: by the integration's own translation key (LG ThinQ, Home Connect and Home Connect Local, its
  appliances on the house's own network with every key its platform's, SmartThings and LocalThings, Samsung's on the
  house's own network, Miele, Matter, Whirlpool, Tuya), then the keys they share, then the end of
  an id (hOn, Electrolux, LG's SmartThinQ: the community's, read and never written to), then what an entity is (a door
  by its class, a power reading by its unit). Both LG integrations are known by what they say, never by their names; the
  older one is read by its device sensor's attributes as well (the time left, the course, the step, an oven's cavities,
  a cooktop's zones, a fridge's temperatures: most of its own sensors are off by default). An id is read without the
  device's name, so a Miele coffee machine nobody renamed — the "Coffee system", every id saying "system" — is never
  taken for a system's. A system entity (firmware, reboot, identify, wifi) is never a role; nothing filed under
  diagnostics acts. A second drum or cavity on one device (SmartThings' upper washer and second cavity, Whirlpool's
  lower oven) is read apart, never silently left out. A card that scans nothing (`scan: false`, #98) reads only the
  entities it names (`entity` and `roles`): its device still names it and says what it is and whose it is.
  `device: none`, the way until then, reads no device at all, as it always did: the card is named after its entity and
  is what its `kind` or its entity's name says (1.13.1; 1.13.0 read its entity's device), and one that names only its
  roles shows them, known by the first of them. Its editor has no scan switch then: there is nothing to search.
- **What it is doing** folds every integration's words into the card's few: off, ready, scheduled, running,
  preheating, paused, needs attention, done, error, offline. The words shown stay Home Assistant's (its translation of
  the state: "Spülen", "Rinsing"); where they say nothing (hOn's numbers, the older LG integration's plain English),
  the card's own, in the house's language. A stopped machine whose job says finished is done, and a machine that
  runs while its phase waits for a delayed start, preheats or says it finished is waiting, preheating or done (a
  Samsung's runs before its cycle and on after it); an LG washer that
  powers off when done is done for two hours after it said so (LG's sleep is off, a rinse hold is paused, night dry a
  dry). A failure the appliance says outright (Miele's flag, Matter's error, LG's error event for half an hour, Home
  Connect's aborted programme) is the status, said in its own words where it has them.
- **The steps**: a washer washes, rinses and spins (prewash first when it prewashes), a washer-dryer dries after, a
  dishwasher prewashes, washes, rinses and dries (its drain is its rinse), a dryer dries, cools and keeps the load from
  creasing. Each integration's phase words are folded into them; a word no step holds says no step.
- **The times** are the printer's, shared (`shared/job-time.ts`): the time left from the remaining time or the finish
  time, when it ends from the finish time (it does not drift), the whole from a total or what has run and what is
  left, the progress as the appliance says it or from those — never a guess at zero. An appliance's "1:35" is an hour
  and 35 minutes. "Ready at 14:32", "Ready Fri at 05:27", "Starts at 02:00", "Finished yesterday": the shared `job`
  words, worded for any job; the printer keeps its own, which agree with its noun.
- **Done, and unloaded**: a washer's, a dryer's, a dishwasher's finished cycle waits to be unloaded from half an hour
  after it finished (`unload_after`) until its door opens after the finish (or shuts: it was opened), LG says its door
  was opened, the person taps "Unloaded" for that finish, or — with no door to say so, as LG's washers and dryers have
  none — two hours after the finish (`done_for`). A dryer keeping the load from creasing asks to be unloaded now.
- **A door left open** (a fridge's, a freezer's, a wine cooler's) is said after a minute (`door_alert`), with how long.
- **Looking after it**: one item a thing (salt, rinse aid, detergent, softener, filters, machine care, descaling,
  cleaning, the water tank, beans, the drip tray, milk, a leak), the most pressing of what says it, due before soon
  before fine. Home Connect's present is due, its confirmed due and seen to, its off fine; a level is due at half the
  low level (`low_level`, 20 %) and soon at it; a filter used is read as what is left; LG's notifications count for a
  day, its rinse aid level is empty due and the last step soon, its tub-clean count due at the thirty cycles its
  machines ask at.
- **Compartments** are known by their key, LG's raw location ("fridge", "freezer" in every language), an id, else by
  their range (a setpoint that tops out under −5 °C is a freezer's, under 3 °C a chiller's, from 14 °C a wine
  cooler's, any other a fridge's), each its setpoint, its reading and its door, the fridge first. A range's burners
  are named by where they sit: left front, left rear, centre, right front, right rear.
- **Writes are pinned or absent.** Start, pause, resume, stop, power, a programme and a setpoint are offered only for
  an integration whose exact service and data a contract test pins from its source: LG's operation select and power
  switch, Home Connect's active programme (it starts the one chosen) and its buttons, Miele's buttons and power,
  SmartThings' operating state (its remote control on) and buttons, LocalThings' buttons, power switch and lamp (its
  Smart Control on for what runs its machine, never for its stop), Home Connect Local's Start (it starts the programme
  chosen), pause, resume and abort buttons, power switch, light, setpoints and quick modes (its programme select is
  read, never chosen: choosing may start it), Matter's buttons and power, Whirlpool's oven stop and light, Tuya's
  kettle. Beyond them, the start, pause, resume and stop a role names — a device's button found by
  its key or named by hand, a helper's button, a script — are pressed for any integration as Home Assistant's own
  button would be (#97); a paused appliance resumes by its start where it names no resume. A select's option is
  offered only when the select lists it. Start needs the appliance at rest and its remote start on (else the cell is
  disabled, titled so); stop asks first, and so does switching off one that runs. hOn, Electrolux and LG's older
  integration are otherwise read only.
- **Discovery's cost**: the house's appliances are read again when the registries change, never on a state's tick.
- **The whole card is the reporter's (#47)**, in the theme's tokens: what the mockup draws in its lavender and blue,
  every palette draws in its own, light and dark. `full` (the default for a big appliance: washer, dryer,
  washer-dryer, dishwasher, oven, hob, fridge, freezer, wine cooler, coffee machine, air fryer; a microwave, a kettle,
  a toaster, a blender, a sandwich maker and an appliance on a plug start as a `row`, a hood `compact`): 20 over the
  head, the hero 16 under it, the rows 20 under that, 16 under the last row (its circle keeps 2 of its 44, so the foot
  reads as the head's 20). Every big kind is **376 at a 360 column**: the hero's region is 108 whatever it holds and
  the rows are three, so the hairlines, the rows and the feet of a dashboard's row of appliances are level — padded with
  the kind's next rows, else a dash in a row's place, never stretched. `compact` (the head, the hero's bar — or its
  compartments as readouts, a hob's plates — the line, one row of extra-small readouts) and `ring` (the head, a dial in
  gauge mode whose disc says the time left with when it will be ready under it — an oven's temperature on its way to its
  target, what a plug draws, each compartment of a fridge its own dial side by side where two R 56 hold — the line and
  the buttons) keep their own anatomy. Their line is one line whatever it says: its parts fitted to it, the first whole,
  an integration's long words for a failure ending in an ellipsis with the whole in their title; a second drum's line
  the same, its unit measured in its own weight. A compact head's line is never cut: a hob's plate on that would not
  hold says how many are on ("1 of 4 on"), a programme or a quick mode that would not gives way (the hero and the rows
  say it). The cycle's step said alone sits on its own 16 line under its segment, never over the line below it. The
  anatomy is the kind's and the config's, never the state's: an appliance out of reach keeps every section, its values a
  dash, its buttons disabled (a fridge with no state of its own is out of reach when nothing of it can be read).
- **The head**: the picture (64 where the whole name holds beside it at 20; 44, then 32, where it holds at 20, then at
  16; else none, the name at 20, then 16 — the picture gives way before a letter of the name does, and only a name
  that holds nowhere ends in its ellipsis, beside no picture; `picture_min` keeps the least it asks, 32, 44 or 64,
  the name at 16 ending in its ellipsis beside it while a slot of 72 holds, #103), the name 20/700 over what it does
  16/400, and the
  power round (48). What it does is what asks for attention first (why it failed, a door left open, a load waiting,
  with how long; never a reminder, and not where an alarm row says it), in the warning's ink; a hob's zones on ("Zone
  1 on", "2 of 4 on"); a fridge at work "In operation"; else its phase while it works, else its state. What it does is
  one line: beside the name where its slot holds at least 120 (two thirds of the design's 180 at a 360 column, measured
  with the head's 16 gaps), else under the head at the card's width — by the column and the config, never by the words,
  so a row of appliances stays level whatever each says; its lesser parts (how long) give way first, then its shorter
  forms ("1 of 4 on" for a plate's name that would not hold, a step's status for its phase, "Empty" for a load, "Error"
  for a failure); a figure is never cut. The head is the card's button (#42); the round is
  raised beside it.
- **The picture** is the kind's product drawing (`picture: art`, the default; the `appliance-art` chunk): brushed
  stainless, white enamel, black glass and chrome, lit from the top left on a soft contact shadow, on a 64 grid —
  crisp at 32 to 64 and at twice that, no brand. One drawing serves both modes: on a dark card the shadow deepens, a
  rim light runs along its top and left edges and a soft glow sits behind it, so black glass never sinks into the
  card. `picture: icon` is the kind's 64 circle, `none` leaves the head to its words, centred in its 64, so the card
  stays level with its row; `image` is the person's own picture (an address, or an entity whose picture it is). Out of
  reach the picture greys and fades with the card.
- **The power round** (48; 44 in the row) is tinted by what the appliance does: the accent (the card's colour) while
  it works or waits to start, the success's green while it is on and ready (a fridge cooling, a coffee machine
  ready), the warning's while it needs a hand, quiet while off, the dashed skin out of reach. It switches the
  appliance only through the integration's pinned commands (switching off one that is not at rest — at work, waiting to
  start, failed — asks first in Home Assistant's dialog, and so does switching off what keeps food cold, whatever its
  compressor does); else it opens the appliance's details; `power_action` stands in for both. While a load waits to
  be unloaded, "Unloaded" (the accent's check) takes its place.
- **The heroes**, in a region of 108: a cycle's **time left** over its whole ("Remaining · **1:12 h** · of 2:45 h";
  when it starts, when it finished; `time: end` says when it ends) — the label and the line under it 16/400, the
  figure 32/700 in hours and minutes — then the **bar**, 12 tall, its share in the card's colour softened (42 % of it
  over the card) on the page's second surface, its percentage at its end in a room as wide as "100 %" (the bar keeps
  its length whatever it says), the cycle's steps instead where `progress_style: steps`. An oven's **temperature**
  and its target ("Target 200 °C"), its bar its programme's progress where the oven says it, else its heat on its
  way. A plug's power and what this cycle used. A fridge's **compartments** as inner tiles (84, radius 12, the
  page's fill) two a row: a 40 snowflake circle 8 from the name 15/400 over the setpoint 22/700 — the circles give
  way together before a word would, then one a row (`setpoint_style: stepper` keeps the rows with steppers: a row a
  compartment, its name with its reading now, its setpoint at m, the 96 stepper on its line, stacked and then halved
  as every value row is). A hob's **zones** on a soft panel (radius 16, the page's fill, 12 · 44 · 4 · 20 · 20 · 8):
  a 44 ring in the heat's ink 3 thick while it cooks, a disc at rest, the zone's name and its level in Home
  Assistant's words under it (the level in the heat's ink while on), all on one row where each holds its words (four at
  most), else three, two (four two by two) or one a row. A coffee machine's **drinks**: tiles (84, radius 12) as even as
  their words allow — the row's room shared equally, a tile whose words need more (8 a side) taking only what they
  need — so the row ends on the column's edge, a cup over each name
  (a wide cup for one with milk), and a 48 tile "…" for the rest; a tap starts the drink where the integration lets a
  card choose, else opens the programme. A hero the appliance cannot fill keeps its anatomy, a dash in each place: a
  coffee machine that offers no drinks its three tiles and "…" (disabled), a hob none of whose plates is found its panel
  of four, a fridge none of whose compartments is found its kind's tiles (the fridge's and the freezer's).
- **The rows** under a hairline (12 under the hero, 8 over the rows): three where the card names none, the kind's in
  the order it takes them among those the appliance has and its hero does not already say (a cycle's time left and its
  end, an oven's or a kettle's temperature and target, a plug's power and what this cycle used, a hob's plates on;
  the card's own `rows` say what they name) (`KIND_ROWS`: a washer its programme with its temperature,
  its water, its energy; a dryer its programme, its energy, its lint filter; a dishwasher its programme, water and
  energy; an oven its heating, the time left and when it ends; an air fryer its target and its programme; a fridge its mode, its filter, its alarm; a coffee
  machine its last drink, its water, its beans; a hob its zones on, its power, its energy), then its next ones where it
  has fewer (its times, what it draws, its alarm), then a dash in the place of a row it still lacks, said by its slot's
  most general word ("Filter —", "Water —", "Power —"): every whole card of a kind has its three rows, live, at rest and
  out of reach alike — what the appliance has is its registry's, never its state's. A reminder that falls due and is not
  among them takes the place of the last row it lacks, else the last row's. A row is a 40 circle in a soft tint (an eco
  programme the success's green, laundry's and water the water's blue, the rest quiet), 16 from its words 16/400, and
  its value: **beside them** (the figure 600 in the text's ink, its unit in the words', "Water **8.5** l"), **at the
  end** ("Energy …… 1.2 kWh"), or **one phrase** with them ("Filter OK", "No alarm", "Normal operation"), as the kind
  says (`row_values`); a reminder due says what to do in the warning's ink (its phrase, "Replace the water filter",
  where the row is a phrase or sits beside it), its circle quiet. The circles give way together where a row's words
  would not hold beside one. At the row's end, a value that would not hold beside its words even then goes under them,
  in the row's 44 ("Descalcificación" over "Descalcificar"); a value is never laid over its words. A row opens what it
  says (or does the card's own `tap_action`); a reminder's hold resets it where the integration lets a card, after
  asking. A second drum or cavity is a row over two of the kind's, as the reporter's oven holds its second cavity in the
  slot; beside the card's own `rows` it is one more. `rows` (the rows editor) names them and their order: a reading
  (`program`, `temperature`, `target`, `water`, `energy`, `power`, `remaining`, `end`, `elapsed`, `mode`, `alarm`,
  `last_brew`, `zones`, `spin`, `dryness`), a reminder, or any `entity` (a span in hours and minutes), each with its
  name (empty: the value alone, "200 °C"), icon, colour and actions. A meter of the machine's years is never its
  programme's (LocalThings', 1.13; SmartThings', 1.13.1; Home Connect Local's, 1.27): its energy row and readout say
  what this cycle added to it,
  as a plug's do, and its water meter has no row.
- **Reminders** beyond the rows (`maintenance_style`): as chips that fill the row (as many a row as hold their words
  with their glyphs, down to one, the glyphs alone only where not even one does), or as rows (what to do whole, on
  the lines it needs; its level or "Due · Soon · Fine" at the end). One item a thing, by the entity that says it, in
  the card's order and words where it names them (`maintenance`: key, name, icon, colour, tap, hold); a hold resets
  it after Home Assistant's own dialog has asked, where the integration lets a card (SmartThings' and Matter's
  filters), else opens it.
- **Buttons** (`show_controls`, the dial's by default): by what the appliance can do at all, never by what it does
  now, so the row keeps its cells — start and pause share the primary (start, resume or pause as it stands; the
  accent fill only while it can act), stop, power, the light; a cell that cannot act now is disabled, its title saying
  why ("Remote start is off on the appliance"). Stop, and switching off one that runs, ask first in Home Assistant's
  dialog. A stepper shows each tap at once, holds it until the appliance answers (5 s at most) and sends one call once
  the taps settle (650 ms): ten taps, one call.
- **Part by part**: `show_power`, `show_hero`, `show_progress`, `show_zones`, `show_drinks`, `show_rows`; one choice
  away: `setpoint_style: stepper`, `show_modes` (a fridge's quick modes as chips that fill the row, on in the cold's
  fill; tiles where every word holds its tile), `show_controls`, `show_programs`.
- **Its editor, by kind (1.27, #269, with @sebfrie's work)**: under the appliance, its kind, its layout and its name,
  seven folded sections (Head, What it shows, Buttons, Reminders, On a smart plug, Appearance, Interactions), each
  setting offered where it acts on that appliance and that layout: a fridge its compartments, its quick modes where it
  has some and its door, never a button it could not press; an oven its target's stepper where its integration lets a
  card set it; a coffee machine its drinks; a cycle its steps and its unload reminder; a plug's appliance its watts;
  the compact and ring heads their circle, badge and readouts, the row its picture and round. The buttons offered are
  those the appliance can do and any its config names; where the editor cannot tell what the appliance is (no kind
  named, nothing of it found), it offers everything, as before. A section keeps its title over what it has left, and
  one left with nothing is not drawn (every card's editor).
- **"Unloaded"** is remembered in the browser per appliance and per finish (a new finish asks again); every card on
  the page follows at once.
- **A second drum or cavity** (`unit`): a line under the first — its unit in the text's weight, what it does, its
  time — alone in its place (`sub`), or not (`main`).
- **On a plug**: running from `running_power` (5 W); finished where the power stayed under half of it for
  `finished_after` (3 min), a soak or a pause under it the same cycle; when it started and finished from one raw
  history call over the last twelve hours, then the live states; a threshold helper's sensor says it outright; what a
  cycle used is its meter's gain since it started, else what it drew. Its hero is the plug's whatever its kind. What
  keeps food cold (a fridge, a freezer, a wine cooler) draws in its compressor's bursts and never finishes: on a plug it
  is in operation while switched on — never running, finished or done, no cycle's energy — and switching it off always
  asks first ("Switch it off? It stops cooling.").
- **The clock**: the shared minute's ticker while something is under way, waits to start, finished less than two
  hours ago, has waited (a door, a load) — never off screen, in a hidden tab or under `_now`; a door opened now is
  said the moment it has stood its `door_alert`.
- **The row** (`row`): 88 with its picture (12 · 64 · 12), the name 15/700 over what it does 15/400 4 under it, the
  round that matters now — "Unloaded", else start, resume or pause for a cycle a card can start, else the power
  round (44): the reporter's bottom line. What gives way, in order: the line's trailing parts, the round, the picture
  to 44, then 32, before a letter of the name would go (measured against the row's own 16 in, not the card's 20: in
  Home Assistant's desktop band a one-word name like "Sandwichmaker" was cut by 3 px with the picture kept at 64),
  then the picture; the state is never cut, and the 96 still counts for what else may go (the round, the ring): a
  long name is cut before they are lost, so two rows side by side on a phone (182 each) keep their pictures (#103).
  `picture_min` keeps the least it asks beside a name cut however short, giving way only for the state.
  `picture: icon` keeps the circle ringed by its progress (76). What asks for attention is said in its own words
  where the bare row holds them (beside the least picture the card keeps), else in its state's (the warning's ink
  says the rest). The whole row is the card's button (a cover over it), the round raised beside it.
- **The house's appliances** (`fluvy-appliances-card`): every appliance of the house (or those it names, each with
  its name, glyph, colour and tap and hold), what needs a hand first (waiting to be unloaded, a door, a failure, a
  reminder), then what runs, ending soonest, then what waits to start, what is done, what rests; the head counts them
  ("2 running · 1 done · 3 at rest"). Bar rows (76; 48 compact) — the circle in the status's tone, what it does and
  when, the time left or its state at the end, its progress as the bar — or tiles two a row with the pictures (88;
  `picture: icon` the ringed circles, 84) whose pictures step down (64, 44, 32) and give way together before a word
  would be cut, or keep the least `picture_min` asks, every tile's need then saying its short state. Over
  `max_rows` (6) a "{n} more" row; `show: active` lists only the busy ones; its own empty words ("No appliance found",
  "Nothing running", `empty_text`) and `hide_empty`. A row's line keeps its first words whole: the circles give way
  together where one would not hold beside them, then its shorter forms ("Rinse aid", then "Refill", for "Add rinse
  aid"; "Empty" for "Waiting to be unloaded"; "42 min" for "42 min running"), then the segments after it. Tiles go one a
  row where half a row would not hold whatever a tile may say — every state's word, the longest time left, its figures
  at their widest — in two lines at most (1.28): by what they may say, never by what they say now, so the card keeps
  its size whatever its appliances do, out of reach too. A state too long for one line takes a second, broken between
  its words; a word of the house's own too long for two says the state in Fluvy's. The head counts each in its number
  ("1 läuft · 2 fertig", "1 terminado").
- **The house's appliances as whole cards** (`variant: cards`): each listed appliance its whole card — its item is
  the appliance card's config, so it takes any of its keys, the list's `picture` and `picture_min` where it names none
  (its `roles` and `scan` the rows and tiles read too) — side by side
  as many as hold: a whole card 300 at least (four across a desktop's band, 360 each), a row 240 (five), 16 apart as
  Home Assistant's section spaces its cards; no head, no surface of its own. The cards keep their places (`sort:
  none`, the order given, their default; by name where asked); its height at a 360 column is its cards' one under
  the other.
- **On the automatic dashboards (#47)**: the house's appliances (the card's own search) leave the plug tiles and the
  rooms' readings (an oven's or a fridge's temperature is not a room's; the energy views read the plugs' power as
  before). Home lays them across under its three columns, as the reporter drew them: "Large appliances" — a section
  title (`heading_style: title`: 27/600 beside its 32 glyph, "All appliances ›" 16 at its end) — over the whole cards
  side by side, two rows of four at most, what keeps food cold first, then what cleans, what cooks, the coffee; then
  "Small appliances" ("Show all ›") over a row of five, every small one a row whatever its kind would draw alone. Both
  lead to a subview of every appliance (never a tab; back to Home). A room has its own the same way across its columns
  (a wall's two), its headings leading nowhere: the room holds them all. A house without appliances is as it was. The
  band is one section across the view's columns, which Home Assistant narrows to a screen's; its cards are the
  appliances card's, which shares the band out itself: a card's share of a section is fixed, and four across a desktop
  would leave a tablet's band a quarter empty.
- **"Tell me when it's done"** (an administrator's, `show_notify`; never for what does not finish a cycle — a fridge,
  a freezer, a wine cooler, whose compressor on a plug would say "done" each time it rests, a hob, a coffee machine): on
  the whole card, a bell beside the figures,
  centred under the power round — the glyph alone in the text's second ink until it is on, then the accent's round
  (the power round's working tint). A tap writes a native automation through the automations store: when the
  appliance finishes — its integration's word that a cycle completed (LG's), else its state (or its phase) turning to
  a word that means finished, else a plug's power under half its running power for its minutes, else a running sensor
  going off — a notification titled with its name ("Dishwasher is done.") on the administrator's phone (Home
  Assistant's app on a device their person tracks), else among Home Assistant's own notifications. On at once, until
  the house lists it; then a tap turns it off and on, and a hold readies its removal — the warning's round, the bin,
  "Tap again to delete" — which a tap does within four seconds. Its shape is narrow, as a schedule's is (`fluvy_done_`
  and the appliance); Home Assistant lists, edits and deletes it as any other automation. Never for a guest, nor where
  nothing says the appliance finished (a fridge, a hob, a coffee machine); out of reach it keeps its place, disabled;
  where the figures' words would not hold beside it (half a column) it gives way.
- **Glyphs**: the ten kinds (washer, dryer, dishwasher, oven, microwave, hob, fridge, coffee, kettle, air fryer), the
  three small ones' and the rows' (a shirt, warm air, a cup, a wide cup, a bean, a filter, chips) are drawn by the
  family's chunk, which adds them to the set as it lands; the six a person would pick are outlined in the icon set
  (`fluvy:washer`, `fluvy:dryer`, `fluvy:dishwasher`, `fluvy:fridge`, `fluvy:oven`, `fluvy:coffee`). A hood is the
  fan, an appliance on a plug the plug.
- **Out of reach, as Home Assistant writes it (1.9)**: unavailable, unknown or gone from the house, an appliance draws
  the live card's parts at every column — its roles are its registry's (LG's older integration's attributes, which Home
  Assistant stops writing while the device is away, are remembered from while it could be read), a missing entity's
  capabilities (a setpoint's range, a select's options, a sensor's unit and class) as they were last read
  (`@fluvy/core`'s `capabilitiesOf`, beside `resolveEntity`'s view), and an entity gone from the house counts as out of
  reach as an unavailable one does (the status offline, the card's dashed skin). The house's appliances are found in its
  registries: their entities gone from the house leave every row, tile and whole card in place.

### Pet devices (1.13, #112)

**A feeder, a water fountain and a litter box are appliances**, so they take the family's whole anatomy — the picture,
the head and its round, a hero of 108, three rows, the buttons a card asks for, every layout, the list and the
dashboards' bands — and change only their hero and their words.

- **What it is**: PetKit's device type (its model id: `D3`…`D4SH` a feeder, `T3`…`T7` a litter box, `W4`, `W5`,
  `CTW2`, `CTW3`, `W7H` a fountain), PETLIBRO's product code (`PLAF` a feeder, `PLWF` a fountain, `PLLB` a litter box),
  else the keys only one of them has (a meal now, a litter state, a filter's percentage), else its name in the twenty
  languages ("Futterautomat", "Arenero", "自動給餌器"; a glitter lamp is no litter box). A pet of PetKit's own is a device
  too, never an appliance. Both integrations are the community's (HACS) and named by their translation keys; their
  buttons, texts and switches are pinned from their source as Home Assistant's own are.
- **What it is doing**: a feeder feeds while PetKit's flag says so; a litter box's work state is folded as every
  appliance's (cleaning, levelling, dumping at work; a clean paused for a cat paused, its reason in Home Assistant's
  words); PetKit's box with its light on is at rest ("Light on", a word its translations lack), and only a clean, a
  dump and its maintenance pause: a calibration, a reset, a levelling or a deodorizing is at work with no pause
  (1.13.1); a device that says it is not reached (PetKit's device status, PETLIBRO's Wi-Fi flag) is out of reach;
  PetKit's error message (not its "No error") and PETLIBRO's dispenser fault are a failure. What is out — the food, the
  water, the litter, a full waste bin — is said in the head in the warning's ink ("Refill the food"); a feeder at rest
  counts down to its next meal ("Next meal in 1 h 13 min", its status's word the shorter form), on the minute's clock.
- **Its meals**: PETLIBRO's last and next feed are sensors of their own, their amounts beside them; PetKit's are the rows
  of its plan (its "Feeding schedule" switch's attributes, the same shape as PETLIBRO's plan): the last of today's
  given, the first still to come (one due a minute ago is on its way), else tomorrow's first on its weekdays; a plan
  switched off has none to come. The plan's times are the house's (its time zone), as the device keeps them. Amounts in
  the plan's unit: grams, or portions where the feeder counts them so.
- **The hero is two tiles** (`tiles`, the rows editor's, any number two a row): the compartments' tiles (84, radius 12,
  the page's fill, the name 15/400 over the value 22/700), the circle 16 from its words and ringed by what is left
  where the part says it in percent (2, 6 out of the circle, on the border's track, in the tile's tone). A part's tile
  is the kind's tone while fine (a feeder's and a litter box's the accent, a fountain's water), the warning's when it is
  soon, the danger's when it is out, its value in that ink. A feeder's food and next meal (its time: the row says the
  amount), a fountain's water and its filter, a litter box's litter and its waste bin. Compact, they are its readouts;
  on a dial the first that says what is left fills its ticks.
- **The rows** never repeat a tile, and a part due that a tile says never takes a row: a feeder's last meal with its
  amount, what it gave today and its desiccant; a fountain's drinks today, its last drink and the water it purified; a
  litter box's last use and by whom ("21:05 · Luna"), its uses today and its deodorant. A part's days left are said as
  days ("12 d"), in the warning's ink within `low_days` (seven), the thing to do when none are left.
- **The round is the button that matters**: a meal now (PetKit's amount written to its text, its smallest unless the
  card names one, `feed_amount`; PETLIBRO's button gives the amount set on the device), a litter box's clean, or a
  resume while a cat has paused it, a pause while it cleans; a fountain's power. A meal, a clean and a levelling ask
  first in Home Assistant's dialog ("Feed 20 g now?", "Clean the litter box now? Check that no pet is inside."); a
  deodorizing does not. `show_controls` adds the rest (deodorize, level, pause); the dump that empties a whole box is
  never a card's. A reminder's hold resets a filter, a desiccant or a deodorant, after asking.
- **The pictures**, in the family's hand: a feeder in white enamel, its hopper's smoked window on the kibble, a steel
  bowl in its base; a fountain whose water wells up on its steel top over a clear tank; a self-cleaning litter box, its
  dome, its dark entry with the litter at its foot, its drawer. Their glyphs: a hopper over a bowl, a tank under a drop,
  a dome over its entry; a paw for the pets.
- **On the automatic dashboards** the pet devices are a band of their own after the small appliances ("Pets", whole
  cards side by side), never "Large appliances". The list says what a feeder, a fountain or a box has left at a row's
  end ("64 %") and its next meal or last use under its name.

### An air conditioner and a heater (1.27, #278)

**What conditions a room's air is an appliance where a card says so** (`kind: air_conditioner`, `kind: heater`), and
only there: it takes the family's anatomy — the picture, the head and its round, a hero of 108, three rows, every
layout and the list — and changes its hero, its rows and its words. Nothing finds one by itself: no model, key or name
says either kind (their words are the card's, never the naming words), so no device becomes an appliance on the
automatic dashboards, no thermostat leaves the Thermostats card and no switch named "heater" joins a room's lamps.

- **What it reads**: its thermostat (a `climate`, the card's `entity` or its device's) is the appliance itself; on any
  other kind a device's thermostat plays no part. Its smart plug (the device's switch and power) says what it draws,
  and, where the thermostat tells no action, whether it is at work. With no thermostat it is read from its plug alone,
  as every appliance on one is, but never finishes: at work while it draws, idle between its thermostat's bursts.
- **What it does** is its thermostat's action in the Thermostat card's words and tones ("Cooling" in the cool's,
  "Heating" in the heat's, "Idle" quiet): an air conditioner that heats is the heat's, whatever its kind's cool. Where
  the thermostat tells none, what its mode does while its plug draws, else its mode ("Cool"); off is its Off.
- **The hero** is the room's temperature over its target ("Temperature · **26.5 °C** · Target 23 °C", a range while
  it holds one, "20–24 °C"), to the tenth where it reads one, the − and + of its target on the figure's line at the
  column's end (`show_stepper`): its thermostat's step, else a half degree (a whole one in Fahrenheit), each tap shown
  at once and sent once the taps settle; still while it is off or out of reach; gone where the figures would not hold
  beside it in any form they take. As tall as a plug's hero in every layout. On a plug alone, the plug's hero (what it
  draws, what this time at work used). A dial's ticks are the room's temperature in the thermostat's range; a row
  says the room and, while it works, where it is taken ("26.5° → 23°"); the list says the room at a row's end.
- **The rows** are its mode (its glyph and tone: a snowflake, a flame, damp air, the fan, both ways; off the power's),
  its fan's speed, what it draws, its preset, what it used, the room's humidity, in Home Assistant's words; what only a
  thermostat says is left out where it has none, never a dash in its place (a heater with no fan has no fan's row). On a
  plug alone: how long it has been at work, the room's temperature (a sensor the card names), its alarm.
- **The round** switches its thermostat as Home Assistant's own toggle does (`climate.turn_on`; off by its own off,
  else its Off mode), never by its plug, which would cut what the thermostat runs; on a plug alone, the plug's switch.
  Nothing asks first unless the card says so (`confirm`): it is switched on and off all day and loses nothing by it.
  A tap on the card opens the thermostat's sheet; what the Thermostat card sets beyond a target (a mode, a fan, a
  preset) stays that card's and its sheet's.
- **The pictures**, in the family's hand: a wall unit in white enamel, its intake, its display, its open louvre and
  the cool air falling from it; an oil-filled heater in white enamel, its fins on their tubes, its panel's dial and
  lamp, its castors. Their glyphs are the set's own air conditioner and radiator (`fluvy:aircon`, `fluvy:radiator`).

## Light colour (1.7)

- **A colour bulb's controls** (`supported_color_modes` with `hs`, `rgb`, `rgbw`, `rgbww` or `xy`) live under the
  brightness block of the full layout: **one ruler slot** and **a row of quick colours**. The slot holds the
  colour-temperature ruler while the bulb is white (`color_temp`) and a **hue ruler** (`tint: hue`: the hue circle
  along the ticks, the knob's dot the hue under it, 0–360 in whole degrees) while it glows a colour, or always where it
  has no white to set. A release sends `hs_color` at the bulb's own saturation (100 where it reports none).
- **The quick colours** are 44 rounds, 8 apart, from the left, wrapping (six fill a phone's column): each its colour
  with a 1 px edge of that colour a shade deeper (`color-mix` 86 % with the text ink), the one the bulb is on with a
  check in black or white by luminance. A colour sends `rgb_color`, a white `color_temp_kelvin`, both wake an off
  bulb; **the swatches are the mode's switch** (a white brings the temperature ruler back). The bulb is "on" a swatch
  within ±12 a channel, or within 15 % of its temperature range. The default six are warm and cool whites (2700 and
  5000 K, clamped to the bulb; each round shown beside a neutral 4000 K, so the cool one reads as a cool white and
  the warm one warm — a black body's 5000 K is a peach cream on a screen) then red, orange, green, blue; a bulb without a white gets red, orange, green, blue,
  purple, pink. The house lists its own (`colors`: `warm`, `cool`, a Home Assistant colour name, `#rrggbb`,
  `[r, g, b]`, `picker`, a white in kelvin — `{ kelvin: 2700 }` (1.28, D#312), kept to the bulb's range, sent as
  `color_temp_kelvin`, its round the white's as `warm` and `cool` are drawn (a `color` beside it changes the round's
  look alone) and said by its temperature ("2700 K") where it has no name — or any of those with a name —
  `{ color: '#ff2d55', name: 'Lila' }`, 1.8); a colour name is
  Home Assistant's own bulb colour, not the palette's tone — a bulb wears no palette. **The list is the house's, any
  number, any mix, any order** (1.8): no cap and no minimum, the rounds wrap by count (three one short row from the
  left, twelve two rows of six at a phone's column), the card's height follows the rows, `colors: []` draws no row,
  and the picker is a peer of the rest, wherever it is put. **What a round says** (its title and accessible name,
  the picker's input): the name the config gave it; else a white's word, the picker's, a colour's word where the
  catalogue has one, a hex as itself (canonical, `#ff2d55`), any other Home Assistant colour as words ("Deep purple").
  **The editor edits the list row by row** (the rows editor, reorderable): a row is a colour — the words, the
  picker, Colour temperature (Home Assistant's own temperature ruler in kelvin under it, D#312), or Custom colour,
  which shows Home Assistant's colour well under it with its word as the helper (the well
  paints its whole box, so it carries no floating label; nothing is typed into the select — Home Assistant's select
  with a typed value says the value, not the word; a Home Assistant colour name still reads from YAML) — and a name; the bulb's default six show as rows until the list is touched, and the YAML
  stays the smallest that says the same (a word alone bare, a custom colour its hex, a name wrapping it as
  `{ color, name }`). **`picker`** is a round ringed in the hues (the colour wheel's conic) that opens the browser's own colour
  picker: an `<input type=color>` fills the round unseen, so the tap and the keyboard reach it; a colour chosen there
  is sent as `rgb_color` 250 ms after the last change (a drag in the picker is not a call a move). The round holds
  the bulb's colour, checked, inside a 3 px ring of the hues while the bulb is on a colour none of the other rounds
  has — a white is never the picker's — and opens on Home Assistant's orange otherwise.
- **The hue ruler's words** are its colours by value — red, green and blue where it holds them (0°, 120°, 240°) — as
  many as its column keeps 8 apart: green gives way first (Portuguese in a narrow column), then the others; the row
  keeps its place. A colour bulb **compact by its width** (half a section, a zoomed phone) keeps one row of its quick
  colours, as many as fit at 44 + 8, the picker kept last; `variant: compact` asked for keeps the ruler alone.
- **The card's colour (1.9, #41)** decides by whether a colour resolves, never by whether a key is written: its own
  `color` (a name, a hex; Primary or Accent is the palette's accent, named; Home Assistant's State, the editor's
  default, follows the light), else its `tone`, else **the light's**: the finger's choice while held (five seconds or
  until the bulb reports it, as a level is), what the bulb glows (`rgb_color` in a colour mode), a group's lit members'
  colours by their brightness (`entity_id`; each white by its warmth, or — `light_whites: palette` — adding nothing as
  the palette shows whites, so a red bulb among them glows red where Home Assistant's own mean would wash it to a beige
  and its majority mode call it white), and, while a flip waits for Home Assistant, the colour it last glowed (kept for
  the page), so it never flashes the palette's light first. Glowing none, the palette's lit light
  (`state['light-active']`, the accent's twin, never the name amber, an amber of the palette's own). The icon circle,
  the switch and the rulers take it through the lit-light family `data-accent` remaps; `compact` too.
- **Whites** (`light_whites`, 1.10, #58): `temperature` (the default since 1.10, the owner's call) shows a lit white
  on one scale, from Home Assistant's own colour for its temperature (its `rgb_color`, marked a white: `WHITE`): its
  hue, and as much of the band's chroma as its share of a candle's (2,200 K) — a candle the warmest, 2,700 K plainly
  warmer than 4,000 K, 5,000 K nearly neutral, daylight (6,500 K) neutral, a cool white (above it) as cool as it is
  far from daylight — fitted to every gate a colour clears, never the grey ladder (`accentFamily(…, white)`); each
  step of the ladder at least a just-noticeable difference from the next. `palette` shows it as the palette's lit
  light. A white Home Assistant gives no colour for, a light that only dims and one that only switches have no colour
  of their own: the palette's lit light, whatever the setting. A group of whites is a white (their mean by
  brightness), one with a colour bulb among them a colour. The same key, the same default, on the light card, the room
  lights card, a tile, a tiles group, a room and an entities card (`litColour`, `cards/src/shared/light.ts`).
- **One rule for every light drawn (1.10, #58)**: a light's own `color`, else its own `tone`, else its bulb's colour
  (where the card shows bulbs' colours: `light_colors`), else the card's `color`, else the card's `tone`, else the
  palette's lit light (`lightLook`, `cards/src/shared/light.ts`). A bulb's colour and the card's are drawn in the
  lit light, which a colour's family redefines (the card's reaches it as the card's accent); an item's own in the
  accent, as every item's colour is. On a card of one light (the light card, a lone tile) the card is the item: its
  colour and tone come first. A light group wears its lit members' colours by their brightness on every card
  (`entity_id`), its members watched with it; a room's lights row is the mean of the room's lights, each lamp once (a
  group in the room counts as its members, `lampsOf`). In the editors an
  item's colour on a card of lights, tiles or rows shows none chosen — its default is its bulb's, else the card's, never
  the palette's accent — and the line under it says so (`accentField(…, { bulb })`); a default is never written.
- **The card shows its colour (1.9, #41)** — `tint`: `off` (never), `on` (while the light is on), `always` (at rest
  too); where the card says none, the house's (§ Settings panel → Lights; off). `tint_strength`:
  - **`full`** (the default) is **a lit tile's skin, rule for rule** (`.fv-card.is-lit` beside `.fv-tile.is-on`):
    the tone's fill, its hairline, the on-fill ink for the words and the state line at 80 %, a plain-card circle and
    switch thumb, the rulers on the fill (`on-fill`: their ink, their knob, their resting ticks), the stepper a
    plain-card pill. So it matches a lit tile on every palette, solid ones included (Volt's lamp is a solid fill with
    black on it). Its labels — the level's, the rulers' and their words — take the state line's ink (the secondary ink
    falls just short of 4.5 on Sage's and Harbour's fills); the temperature ruler's warm and cool ends take half the
    fill's ink; a quick colour's edge is the fill's ink over it (40 %), whatever its own colour.
  - **`soft`** and **`brightness`** are a wash (`litSurface`, `[data-surface]`): the role's fill over the card, its cap
    the most of it at which the words read at 4.5, the role's ink (the glyph, the switch's track, the ruler) at 3 and
    the fill's hairline at 1.35; lit it takes `rest + (cap − rest) × max(0.6, level)` (rest is two fifths of the cap),
    quantised to 5 %: a lamp at 10 % reads lit (1.13–1.22 from the card on the tints, 1.36–1.48 on the dark solids)
    and lit never equals rest. `soft` is that floor whatever the level; `brightness` follows the level, and the finger
    while it drags. On a wash a ruler's words take the secondary ink, its resting ticks half the wash's hairline, the
    inner fills the wash's deeper step (`--fluvy-inset`) a plate's step off it with the wash's hairline round what rests
    there, what is drawn in the light's own colour stepped off it (§ A device's state in colour, 1.27), and lit the
    circle and the thumb are plain-card discs.
  - **`full_brightness`** (1.17, #131) is the whole fill as much as the lamp is bright (`litFull`, `[data-surface]`
    `full <colour>-<level>`): from the soft wash (the floor's share) at the lowest step to `full` itself at 100 %, the
    very card, in 5 % steps that follow the finger. Two sets of inks take turns on it: the card's (a wash's, as above)
    and the fill's (a lit tile's skin: the on-fill ink, its state line at 80 %, a solid fill's ink on its switch and
    rulers). The card wears the fill's from the step where they clear their gates (words 4.5, the ink 3) at least as
    well as its own: from the first on the tints and the light solids, at 25–40 % on the dark solids (Volt, Mint, Noir:
    light words on a dim wash, dark ones on a bright fill). Where neither reads (from about a quarter to three quarters of a dark solid's fill)
    those shares are left out and each side's levels spread over what reads, so the inks and the surface change once,
    at one step, the same up and down — tied to the step, they cannot flicker. On the fill's side the step redefines
    what the role is drawn by (its fill and hairline: the accent's and the lit light's for a colour), so the thumb, the
    knobs and a quick colour's edge wear the step, and the hairline keeps 1.35 from it on the side it sits at 100 %.
  - **At rest** (`always`) every strength shows the rest wash of its own colour (or of the palette's light), unless the
    card has a `card_color` — that is its rest. Lit, the light's surface is over a `card_color`. A light that cannot be
    read keeps the unavailable skin: a state is never covered.
  - The surface eases in (background 320 ms, as a tile's) once the card has drawn — never on its first frame, which is
    drawn in the colours it ends in — and at once under reduced motion. No glow, no shadow.
- **A light that cannot be read keeps the card (A7)**: unavailable, unknown or gone, the head with its disabled switch
  and "Unavailable", the level "—" with its still stepper, the brightness ruler, the temperature ruler and the quick
  colours, faded and out of reach (a light Home Assistant has not described draws as a dimmer). Its height is its
  config's, whatever its state.
- **Heights** are the config's: the slot (100) when a temperature or a hue ruler may show, the row (8 + 52 a row of
  six) when the colours may; a white bulb under the same config draws less. `show_color: false` is the white bulb's
  card. The controls' table and row come in their own chunk the first colour bulb fetches.
- **A bulb that only switches is its head alone (1.11, #65):** a light whose `supported_color_modes` is `onoff` alone
  draws the light card as its head — the circle, the name, the state line (the area, else the state), the switch — in
  every style, `full`, `auto` and `compact` alike: 20 + 44 + 20 = **84** (`sl-card--switch`, `min-height: 0`), where
  1.10 left the head alone in a dimmer's 256 box (the automatic dashboards draw such a light as a tile). Its editor
  offers only what the bulb does: the layout, the stepper and the
  live update while the bulb dims; the temperature ruler and its tint with a white; the colours' switch and the quick
  colours with a colour; how whites show with either; everything for an entity the house has not described. A light
  Home Assistant has not described (gone, or unavailable since it started) still draws as a dimmer (268); one that
  only switches and cannot be read keeps its on/off anatomy (the attributes Home Assistant keeps), its switch
  disabled.

## Light effects (1.29, Discussion #312)

- **Asked for** (`show_effects`, or `effects` named among the card's parts, #284), under the quick colours or where
  the parts put it: the label (Effect) and, 8 under it, the light's effects as **chips** that fill their row (`full`)
  or content-sized ones (`chips`), the house's chip rows; or as **the one running** in the link-button shape across
  the column (44, its 16 chevron 4 after its words; its words a name's, the ellipsis their last resort), which opens
  Fluvy's dropdown on the list, anchored, as a select's row does (#96). Left to the card (`auto`): chips for a list of
  six or fewer the config names on a whole card, the dropdown for every effect the light lists (a Hue lamp's ten, a
  strip's hundred) and in half a section, which keeps to one row as its quick colours do.
- **The list** is the light's `effect_list` (a light that takes no effects, or lists none, draws none), or the
  config's own in its order (`effects: [candle, { effect: fire, name: Fireplace }]`), each by its own name, else Home
  Assistant's word for the effect, else the effect tidied. The one running is the active chip (Home Assistant's
  `off`, an older integration's `None`, marks nothing); one the list leaves out stands first, marked and still
  (#202). A choice sends `light.turn_on` with `effect`, waking a lamp that is off, held as chosen until the light
  says it.
- **Out of reach** the part keeps its place, still: the chips in an unavailable chip's dashed ring, the dropdown "—"
  in the same ring. Its height is the config's (the label's 20, 8, rows of 44, content-sized chips 8 apart; the
  dropdown one such row); its code is a chunk of its own, the card's first frame waiting for it.

## Automations (1.8)

**The card lists, Home Assistant automates.** `fluvy-automations-card` is every automation of the house as a row: a
clock circle for a Fluvy schedule, the automation glyph for the rest, the name, and under it the schedule's days,
its window and its next run ("Workdays · 06:45–08:00 · Next in 9 h") or the plain automation's last run ("Ran
07:00", "3 days ago", "Never run"); the switch at the end (`show_switch`, a chevron without it), the row's tone the
card's accent while it is on, the Unavailable skin with an inert switch when it cannot be read. A schedule that
cannot run (Home Assistant could not load it: its id stays written) keeps its line without a next run, so its row
stands as it did; a listed automation gone from the house is a row that says so. The tiles go one a row where a value
would be cut — measured with the words a tile says out of reach as well ("Unavailable", "Entity not found"), so one
dropping out or coming back never lays them out again (1.9). **Rows** (60),
**compact** (48, the name and its switch), **tiles** (two a row of 84: the name and its next or last run, the on
ones lit; one a row where a line would be cut). Long lists fold after `max_rows` into "{count} more" / "Show less".
The head: the icon circle, the title, "{on} of {count} on", and **one trailing element** — the `+` round for an
administrator (`show_add`); the head itself is the card's button for its `tap_action` and its hold (#42), so it has no
"…" of its own. `show_filters` puts the chips All · Schedules · On under the head (44, 16 under); `show: schedules`, `area`,
`sort` (name, next, last; a listed `entities` keeps its order under name) narrow and order the list. **Days as
people say them**: "Every day", "Workdays", "Weekends", a run of three or more with an en dash ("Mon–Fri", "Fri–Mon"
across the week's end), the rest one by one ("Mon, Wed, Fri"); the short weekdays are the language's own. Moments:
the house's clock ("09:05", "09:05 AM"), "Sunrise", "Sunset −30 min", "Sunrise +1 h 15 min"; a window is its two
moments with an en dash ("09:00–11:00", "Sunrise +15 min–Sunset −30 min"). **A narrow row's line gives way in an
order, each form whole, never a segment cut**: the next run says itself in fewer words ("In 10 h") and then goes,
the sun's offsets go ("Sunrise–Sunset"), the end goes, a long day list becomes "4 days"; the days' word and the start
never go, and where even that least line ("Every day · Sunrise") would not hold beside the switch (whose 56 is
reserved before anything) it takes a second line and the row grows. An empty house: the empty panel ("No automations", "Tap + to
add a schedule" where there is a `+`); an emptying filter says "Nothing here"; an empty card's head
counts nothing (never "0 of 0 on"), as every list's. Everyone sees the list and the switch; only an administrator
reads configs (Home Assistant allows no one else), sees the `+` and opens the sheet — a tap is Home Assistant's own
dialog for the rest.

**A card for one lamp (`targets`, 1.9).** A popup's card is about a few entities, not the house: `targets` (an
ordered list, each an entity with its name, icon and what a new schedule for it does — its verb, a light's level, a
thermostat's temperature) and the list shows **their schedules and the automations Home Assistant relates to them**
(`search/related`, which anyone may ask: what names them in a trigger, a condition or an action; their device too
where it drives nothing else — never a group or a scene they are in). `show: schedules` is the strict view; with
`targets`, `area` and `domains` say nothing. **Nothing flashes**: until Home Assistant's first answer the body keeps
the empty panel's room blank (`aria-busy`), the head's line its place. **The head speaks for the lamp**: on one target
(an administrator's, `show_next`) its line is what the lamp does next and when, by the soonest change of the schedules
listed that are on — "Turns on in 9 h · 1 of 2 on", "Closes Mon 07:15", a window's end doing its `after` — the count
giving way first, and where even that change would not hold, the count alone (never cut). Empty: "Nothing scheduled
for Kitchen lamp yet" ("Kitchen lamp +2" for more); "Entity not found" when the house has none of them, the `+` there
and still (an unavailable card keeps its anatomy). A long name breaks inside the panel, never past it. A schedule is a
schedule to everyone: one a guest cannot read is known by its `fluvy_` id (the clock, `show: schedules`), and an
administrator's never shows as plain before its config lands.

**The sheet** (`fluvy-schedule-sheet`, a chunk of its own fetched on the first tap) is the keypad's modal bottom
sheet: 392 wide, 16 padding, radius 24, the scrim behind it; the dialog is the viewport and **the sheet scrolls
inside it** — its footer ends the content, nothing sticky, so it opens whole on a phone at 150 %. Sections 24 apart,
a label (11/600 caps) 8 above its control. **What**: a live search field (the search glyph trailing; keys typed in it never reach Home Assistant's shortcuts),
the targets chosen as content-sized chips with a close glyph, the candidates as compact rows grouped by area ("No
area" last) — **six matches, then "{n} more · keep typing"**, never an inner scroll; **a candidate that shares no verb
with those chosen is not offered**, so Do is never empty. **A card's targets** (`only`) take its place: **one is a
fixed row** — a row, not a chip, because it is information, not a control: its icon, its name, "Kitchen · On", the
Unavailable skin when it cannot be read — and a new schedule starts on its verb (its own, else its domain's first) with
its level or temperature, so `+` then Save is a working timer; **two to six are chips that fill their row and press
where they stand** (nothing moves under the finger), one that shares no verb with those pressed disabled; more are
searched among themselves; a target from elsewhere (a schedule written for the lamp and the hall) stays as a chip that
removes it, never dropped unseen. **Do**: the verbs the targets share as tiles (Turn on · Turn off · Open · Close · Run; chips where a
word would not hold its tile), the chosen one carrying its value ("70 %", "21 °C"); a light turned on gets a
Brightness row with a stepper in fives from "As it is", a thermostat a Target row in the house's unit; dimmed until
a target is chosen. **When**: four tiles — Every day · Workdays · Weekends · Custom, 2 × 2 — **Workdays always
available**, its second line "Workday sensor" when the house has one and "Mon–Fri" when it has not (the data layer
writes the sensor condition or the weekday list); **a tile's value is one line, measured**: where it would not hold
its cell it takes its shorter word ("Sensor", "4 days"), else goes — dropped, never wrapped — so every row of tiles
stays 84 ("70 %" under Turn on by the same rule); a value that describes rather than measures ("Workday sensor",
"Mon, Wed, Fri") is set as a word — the label's ink at 13/500 on the value's line (`.fv-option__value--word`) — never
at a figure's weight; Custom shows **the seven days as chips in one full row** (four
and three where seven short words would not hold), from the day the house starts its week on, each named in full
for a reader. Start: At a time · Sunrise · Sunset, then the time field (its arrows move the minutes by `time_step`,
five by default) or the Offset row ("Sunset −30 min · Today 19:11", a stepper by the same step within ±3 h). Until:
a switch that reveals **the quick ends** (its row their label: "Until" is said once; 15 min · 30 min · 1 h · 2 h after
the start, a chip row that fills — two and two where four would cut a word; the one the end is now pressed; one a sun
start's offset could not reach past ±3 h disabled), then the end's chips and field and, with two verbs to choose from, a
compact "At the end" row defaulting to the opposite; hidden for Run. **The end follows the start until it is set by
hand**: a window starts an hour after a clock start (within the day) or at the sun's other event, a quick end keeps its
span while the start moves (past midnight it runs into the next day), and "At a time" comes back to the time a moment
last had, never 08:00. The three mode chips go two and one where three would cut a word. **Name**: a text field that
suggests itself ("Kitchen lamp · Mon–Fri 09:00–11:00", "+1" for more targets) until a name is typed. **Footer**: for an
existing schedule a full-width Delete in the danger ink that **arms on the first tap** ("Tap again to delete" on the
armed button, § Colour, Armed; forgotten after four seconds), then the pair Cancel · Save — **one width for both**: the
design's 172 where the row holds two of them and the 16 between, else the row's equal share while the longer label holds
it ("Abbrechen" on a phone at 150 %), else the label's own and the two stacked — **Save disabled until the schedule is
whole** (a target, a verb, a start; an end before a clock start is "until tomorrow" and allowed).
Saving is honest: the sheet dims and locks, a success closes it and the row appears the moment its entity does, a
refusal keeps it editable with Home Assistant's message under the footer. The focus goes to the verb chosen (an existing schedule's, a card's one target's), else to the search or a card's
first target, on opening, and back to the row on closing; Escape and the scrim close. **The sheet reads the card's
clock** (a new schedule's next whole hour, "Today 19:11", "2 days ago"). **In a popup** (Bubble Card's, which closes on
a window's Escape and slides closed from a touch on itself) Escape closes the sheet alone and a touch that starts in it
is its own — the keypad's dialog likewise. **Details** (a
plain automation): the name, "last run · On", the switch in the head, "Open in Home Assistant" and "Traces" as rows
(with a config id), the pair Close · Run — Run reads "Done" for a beat, as the actions card does.

**Heights** at a 360 column: the head (100), the filter chips (60) when shown, then 60 a row, 48 compact, or the
tiles two a row (84, 8 apart) with the fold row (16 + 48) under them; the empty panel (132 with its hint) under the head.

## Heating schedule (1.23, #229)

**The week lives in Home Assistant; the card draws it and writes it.** `fluvy-schedule-card` is a room's heating week
on Home Assistant's own schedule helper (`schedule.*`: per weekday, times from and until, each with `data: {preset:
comfort}`, its attributes while it is on), applied by one native automation Fluvy writes in a strict shape of its own
beside the automations card's (`schedule/automation.ts`: the helper's state and Home Assistant's start as triggers, the
helper on or off as the condition, one `choose` branch a preset under its name as the branch's alias, the base preset
of the gaps as the default under its name; a step sets the target, a range-only unit's low end with its top as the
high, or the thermostat's own `preset_mode`; template-free, so Home Assistant's editor shows every part as it is). It
runs with every browser closed. Edited by hand past the shape, the automation is Home Assistant's: the card draws the
week and its sheet says where to change it; a helper kept in YAML likewise.

**The head** is the header pattern: the circle in the preset in force's glyph and tone while the schedule is on
(Comfort the home in the heat's, Eco the leaf in the good's), the calendar's neutral otherwise; the room as the title
(the card's `name`, else the thermostat's area, else its name); the line what the thermostat is doing (`doing()`, its
word and nothing else of it), the preset in force and its target, the room now ("Heating · Comfort 21° · Now 20.6°"),
giving way from its end, the doing word never cut (Fluvy's shorter word, else the line goes); and **one trailing
element, the schedule's switch** (the automation: anyone may switch it, as Home Assistant has it; switched on it runs
once, so the time it is now takes effect). Schedule off, the line says so in the preset's place ("Schedule off").

**The week** (`variant: week`, after the owner's review of 1.23's notes: "the volume and brightness scroll is
premium; this looks basic"): a line a day, from the day the house starts its week on (`first_weekday`, the calendar's
grammar), the days' short words in a column as wide as the widest of them on the 4 grid (today's in the text's ink at
600), each beside its line, a **drawing in the ruler's language** (`schedule/lines.ts`, `data-measure="drawn"`: its
places are the plan's minutes on whole pixels, never the 4 grid's). The line is the day's 24 hours as the ruler's
ticks (2 wide, round caps, `--fluvy-border-strong`): one an hour, 6 tall, 0 · 6 · 12 · 18 · 24 at 12, centred on its
24 — one every 2, 3 or 6 hours where an hour's would stand closer than 8. **The ticks are the gaps, and so the base
preset**: its legend chip's swatch is three of them. **A time is a block**: a solid tile of its preset's ink (radius
6; a preset's own colour through the card's accent sheet), lit a little from above and set on its own soft shadow of
the tone, two that meet parted by 2 of the line, never narrower than 4 (a quarter of an hour on a narrow line is still
a tile, never a sliver, never a circle); its start at its left and its end at its right in it (11/600, tabular, the
house's ink on a solid accent, `--fluvy-text-on-accent`), with 6 to spare at each side and 8 between, else its start
alone, else nothing — a time is never cut. Every block says its preset and its times as a tooltip. A tick is whole or
absent: none within 3 of a block, nor within 4 of the needle, nor under the knob's ring and halo. **Today's line** stands
on the accent's wash (4 round it, 8 past its ends, radius 16: the calendar's "accent is today"). **Now** is the ruler's
knob (20, its 2 ring the line's 24, its 5 halo in what it stands on) in the accent on today's line, over its blocks;
from it **the needle** (2 dotted, the accent, under the blocks: seen in the gaps) crosses the week down to the hours,
where **the time it is now** stands in its bubble (the accent's pill, 20 tall, 11/600, its ink on the accent), the hours
it would stand on gone whole. A block's words the knob would cover go: its end, then its start. The hours stand 8 under
the lines (0 · 6 · 12 · 18 · 24, a 12-hour clock's "6 AM"; three, then the two ends where the line is narrower), then
**the legend** (`show_presets`, 16 above it): one centred line of the house's 28 chips, each its swatch (the block in
small, 12, radius 4), its name (13/600) and its temperature (13/500, tabular; a tenth where any preset has one), the
preset in force in its tone (its fill, its hairline, its on-fill ink); as many as the line holds, the rest said by their
count ("+2"), never a word cut. **Motion**: the blocks draw themselves in from the day's start as a chart's strips do
(a clip, 700 ms after 120, each line 40 later than the one above), and the knob, the needle and the bubble arrive as
they end; nothing moves where the person or the system asks for less. **Today** (`variant: today`): today's line
alone, 32 tall (ticks 8 and 16, blocks radius 8 with 8 sides, 12/600 times, the knob 28 with the needle from it to its
bubble), no day column — for half a section. **The preset in force** is said in its tone's ink in the head's line
("Heating · **Comfort 21°** · Now 20.6°") and the row's ("**Comfort** · 21° · Eco at 22:30"), where the line says it
whole.
**Row** (`variant: row`): the house's row (76, 16 in, half a section; the printer's, the compass's): the
room's circle as the head's, its name over the preset in force, its target and the next change ("Comfort · 21° · Eco
at 22:30", another day's with its weekday, "Comfort Fri at 06:30"; "Schedule off · 18°" while it is off; why there is
no week where there is none), the schedule's switch at its end. Narrow, it gives way in order: the next change, then
the preset's name, the figure kept whole; then the circle, where the name would end before it had begun (under 96, or
under the name itself) or the line's first words would not hold beside it; then the switch, the circle back where that
leaves it room; the name takes an ellipsis, as names may. A change into the gaps' preset a guest cannot know is not
said. The row is the card's button (a tap opens the sheet on today, a hold the thermostat's details), its circle and
its switch buttons of their own; it draws no head, no lines and no legend, and its editor offers none of theirs.

**The sheet** (`fluvy-heating-sheet`, a chunk of its own fetched on the first tap; the schedule sheet's modal, scrim,
insets, grabber and pair): a tap on a day's line opens it on that day, a tap on the head or Enter on today's. Its
head: "Heating schedule" (a word wider than its line steps it to 16, then its short form, "Schedule"), the room under
it, the close round. **Day**: the seven days as chips that fill one row (four and three), the one shown pressed; under
them the day's line as Today draws it, with its hours. **Heating times**: each time a well (radius 16, 12 padding) of
its preset as a dropdown with the remove round beside it, and from – until as the house's time fields on the quarter
hour (until may be 24:00); in a column too narrow for the two side by side, the preset on a line of its own and from
and until under it, the round beside until. "Add a time" (two hours in the day's first room from 06:00, else its
longest gap; "The day has no room left" when there is none) as a full-width quiet button whose words take a second
line rather than leave it. **Two times that overlap are refused in words** ("08:00–18:00 overlaps 17:00–22:00", the day
named where it is not the one shown) and Save waits. **Copy this day to**: the other days as chips chosen one by one
(the day shown disabled), then Copy, then "Copied to Tue–Fri". **Presets**: each its circle (its glyph in its tone),
its name over its temperature in the house's unit ("21.0 °C · Between times" for the base, the figure alone where both
would not hold), the remove round (a preset no time names and that is not the base) and the stepper by the
thermostat's step within its bounds; where the name or the figure would not hold beside them, the round and the stepper
take a line of their own under them. A preset of the person's own has its name as a text field under its row (its name
is its key: renamed, the times that named it name it again). "Add a preset" opens a dropdown of Home Assistant's
presets the plan has not (Home, Sleep, Boost, Activity) and "One of your own". **Between times** chooses the base;
**Use the thermostat's own presets** (shown only where the thermostat has one of the plan's) sets its own instead of a
temperature, the row saying "The thermostat's own". A field whose title would not hold beside its control puts the
control under it. **Footer**: Cancel · Save (one width for both). Save first reads the helper again (`schedule/list`)
and the automation as last heard: where either changed in Home Assistant since the sheet opened, nothing is written,
"Changed in Home Assistant since you opened it" stands under the footer and Save becomes Reload (the sheet again on the
plan as it is now, on the day shown). Otherwise Save writes the helper (made where the thermostat has none: "Bedroom
heating", named after the room) and the automation, each only where it changed (a time made by hand with seconds is
written back with them while it keeps its minute), closes, and runs it once; refused, the helper goes back to what it
was (one just made is deleted), the sheet stays with Home Assistant's words under the footer. **Read only** for anyone but an administrator, a YAML helper or an automation edited by hand: the
same sections with the times as rows (a swatch, the preset's name, its times), the presets with their temperatures
where they can be read, the reason under the head ("Only an administrator can change the schedule"), "Open in Home
Assistant" for the automation edited by hand, and Close. The day's line under the chips is Today's, without the knob,
and a read-only time's swatch is its block in small.

**No week**: the lines' room keeps its height as one panel (the empty state's ring, "No heating schedule yet", the
hint "It runs in Home Assistant, every browser closed", and for an administrator "Create a schedule", its short form
"Create" in a narrow column), its content set on the 4 grid from its top; the first answers on their way keep the room
blank. Out of reach (the thermostat), the card keeps its anatomy in the off skin: the week (its blocks at half), the
legend (its chips edged in the unavailable border, the card being the page's fill, as a chip is), the switch.

**Heights** at a 360 column, from the config alone: 40 + the head (60, `show_head`) + the week (216) or today (32) + the
hours (24) + the legend (44, `show_presets`): 384 by default, 200 for today; the row 76, whatever it shows.

## Alerts (1.9)

**One definition drives an alert: its count, its list and what can be done about it.** `fluvy-alerts-card` takes
`alerts`, a list where each alert is one line for what a house usually wants — `preset: low_battery`, `unavailable`,
`open`, `unlocked`, `hazards`, `errors`, `updates`, `lights_on`, `ha_alerts`, `repairs`, `notifications` (1.28) — or
the person's own matcher (`custom`, the editor's word, or no preset: 1.28, #327), and anything over it: a name, an icon, a severity, a tone, a colour, more scope (`area: kitchen`), `for`.
The count, the list in the sheet and the buttons all read that one definition, so they never drift apart.

- **The grammar.** A clause is the AND of its keys; `match` is a clause or a list of them (any matching). Scope:
  `entity` / `entities` (ids, or objects naming one), `entity_id` (`*` and `?`, or `/regex/`), `domain`,
  `device_class`, `integration`, `area` and `floor` (id or name; the entity's area, else its device's), `label` (on
  the entity, its device or its area), `device` (id, name or a name's pattern), `exclude`. Conditions: `state`,
  `not_state`, `above` / `below` (strict, as Home Assistant's numeric state), `attribute` (Home Assistant's: it points
  `state` and the numbers at the attribute; alone, there and truthy), `attributes` (1.20, #184: attributes by name,
  each one of its values, beside the state; compared as `state` is, a number as a number). Modifiers: `for`,
  `unchanged_for`, `include_unavailable`, `hidden`, `diagnostic`. With a preset or `match`, the alert's own matcher
  keys narrow every clause (but the preset's parameters: `below`, `phones`, `acknowledged`), and its modifiers are
  every clause's default before the preset's. A config entity matches only when named by its id; unavailable and
  unknown never match unless `state` names them or the clause includes them. A key no alert or clause takes
  (`attribute_value`) is left out and said once in the console.
- **Honest time.** `for` counts from when the state last changed (a restart resets it, as in Home Assistant); a
  number or an attribute counts from the first moment the card has seen it hold, seeded with the entity's last
  change or update — a lower bound, never a guess. `unchanged_for` is "neither state nor attributes changed": the
  frontend never sees when an entity last *reported*, so a sensor that repeats one value looks unchanged too.
- **The presets' sense.** Low batteries are 20 % and under (the battery glyph's warning), a battery that says "low",
  a battery binary sensor on; charging ones wait, phones stay out unless asked; counted by device, the lowest first.
  Unavailable waits five minutes (a restart's flapping), counts a dead node as one device of six entities, and never
  lists buttons, events, scenes or diagnostics. Open waits five minutes (a door walked through is not left open: Home's
  "Needs attention" never jumps at one): doors, windows, openings, and door, garage and gate covers (a row's Close).
  Unlocked waits ten minutes (Lock on a row, Lock all asked first). Hazards are critical. Errors: a vacuum or mower in
  error (Dock), a jammed lock, a problem sensor. Updates are information (Install for an administrator, while the update
  can be installed from here). Lights on: Turn all off, asked first. Home Assistant's alerts are one alert each
  (`split`), acknowledged through Home Assistant (`alert.turn_off`). Repairs are for administrators; a repair's own
  severity raises the alert's. Hazards, errors, updates, low batteries and lights on are news at once; `for` says
  otherwise (`for: 0` at once).
- **Severity sets the order and the tone; a colour is identity.** Critical, then warning, then info (then the
  config's order; `order: config` keeps only that). Critical is the danger tone, warning the warning's, info the notice
  — the accent where it never reads as a warning or a danger, else the palette's blue (§ Colour, Information). A tone
  asked for by name outranks the severity's (as everywhere: only a tone by name outranks a status); a `color` paints the
  alert's circle and rest wash, never the severity's fill, never its place in the order. `escalate: {for, count}` raises
  an alert (to critical unless said): a door open five minutes is a warning, at thirty critical.
- **When it applies.** `conditions` are Home Assistant's own visibility shapes, pasted as they are: state, numeric
  state, screen, user, time (the house's zone, across midnight, weekdays), location, and, or, not. `admin_only`
  shows an alert to administrators only.
- **Snooze and acknowledge** are the person's: kept in Home Assistant's user data, so they follow them to every
  device (`snooze: device` keeps them in this browser, `house` for everyone and written by administrators only,
  `off` none). An hour, eight, until eight tomorrow in the house's zone, or until it changes — each entity comes back
  the moment it changes again. A snoozed alert waits in the overview, with Wake.
- **Cost.** The card watches the whole house and pays for what changed: states compared object by object, only the
  changed ids tested again against the alerts that can match them, every clause compiled once; one timer for the
  earliest deadline (a `for` reached, an escalation, a snooze over, a time window's edge); the same answer — and no
  redraw — while nothing it says changes.
- **Five ways to show them.** `variant: tiles` (default): compact tiles on the page as a group's (two a row, 8 between
  rows, the section's gap between columns; `columns` 1–4 or `auto`, never narrower than 128), each alert filled in its
  tone — its circle, its name over its line, its count. `mini`: 108 tiles, the circle over the name and the line, three
  a row. `chips`: a strip of filled pills, glyph, name and count, in equal cells — as many a row as hold every name
  whole, else two a row (a long name ending in its ellipsis), else every pill its glyph and count alone, the name its
  label. `rows`: a card, its head "Needs attention" (its short "Attention" where the long one would not hold whole)
  with the count of alerts as a badge in the gravest tone, then a 60 row an alert — circle in its tone, name, line,
  count in the tone's ink, chevron; `compact: true` the 48 rows, name alone. A narrow column gives way in an order,
  every row together: the circles, as every list's; then, where a name would still end before it had begun beside its
  count and the chevron (half a section: 152, 172), the row's end — the count moves into the line as a tile's badge does
  ("Hall spots +1", "4 devices"), the chevron goes (the whole row is still the press), and the name has the row; compact
  rows say the name alone. `min_columns` stays 6, as every list's. `banner`: one tile, the gravest first, turning to the
  next every `rotate` seconds (6) with the words cross-fading; a pointer on it, the focus in it or a tab not shown holds
  it; held still (no motion, `rotate: 0`) it shows the gravest and says how many more. `max_alerts` folds the rest into
  a "2 more" tile, chip or row that opens the overview.
- **A tile's line says who, then what.** One match: its name with how much or how long ("Front door · 6 min", "Hall
  sensor · 12 %" — a number is how much), else its name alone, the time going first. Nothing is said of how long in a
  match's first minute (never "1 min" of a leak a moment old), on a tile, a row or in the sheet. Several: as many names
  as hold whole and how many more ("Hall spots, Balcony light", "Hall spots +1"); where the count is said beside the
  line (a tile's badge, a row's value) the names alone, the first ending in its ellipsis where it must; where not even
  that holds, how many ("4 devices"). A split alert (a Home Assistant alert) is its own entity: its line says how long.
  `show_culprit`, `show_duration` and `show_count` turn each part off.
- **Words from each entity (1.20, #184).** An alert's `name`, `icon` and `secondary` may be read off each entity it
  matches, `attribute:<name>` or a template rendered for it (`entity`, `user`); `name_by: attribute:<name>` names the
  rows while the alert keeps its own name. A split alert's tile is its entity's: its name, its glyph (an icon the words
  name, `mdi:…` or a Fluvy glyph, else the entity's own), and a line "message · 6 min" where the message is the
  person's text and may end in its ellipsis, the time or the figure staying whole; too narrow for both, the time alone.
  In the sheet the message is said whole in the text's ink, over where and how long, and its row grows from its 60 to
  hold it. A template not answered yet holds a blank name (never the entity's id flashing first) and no message; one
  that answers nothing gives the entity's own words back. `severity: attribute:<name>` reads each row's severity in
  its entity's words, folded onto the three (error, alert, emergency, danger, high critical; warn, medium a warning;
  notice, low information); success and ok are information in the ok tone, an alert of several in it only where every
  row went well, never once escalated. A row's own severity inks its state in the sheet, as a repair's does, and its
  circle too (each notice as grave as it says), but under a tone asked for by name.
  `since: attribute:<name>` reads its time (ISO, Unix seconds or milliseconds; else its last change). Where its words
  come from its entities, "until it changes" waits for the entity's next update: a new message is news.
- **What gives way, in a tile.** The count's badge first, as a head's: it stays only where the name is whole beside it.
  Then the circles, all together, as a head's circle: where dropping them makes a name whole, or where a name would
  end before it had begun beside one (96, or the name itself). A compact tile under 128 hides its circle by its own
  rule.
- **Severity's tone, the alert's colour.** Critical is the new danger tone, warning the warning's, info the notice;
  `tone` by name (the alert's, else the card's) outranks it. An alert's `color` is its circle's glyph on the card's fill
  (on a tile, a row's circle family) — never the fill, never the order.
- **Hidden while all is clear.** The card steps aside (`hide_empty`, true for this card: `selfHide`, said to the
  dashboard both ways, kept connected so a `for` reached shows it again), never in the editor — there it draws "All
  clear" over "Hidden on the dashboard while all is clear" — and never while its sheet is open. `hide_empty: false`
  keeps the quiet "All clear" tile, chip or the head over its empty panel; `empty_text` says it in the house's words.
- **The sheet** (the schedule sheet's pattern: a modal bottom sheet, 392 at most, its own chunk fetched the first time;
  Escape, the scrim and the close round close it, the focus goes back to the tile). A tap on an alert opens its sheet:
  the alert's circle, its name, "4 devices · oldest 2 h"; a 60 row a match — or a device and its entities when it
  counts devices ("3 entities · Office · for 6 h") — its glyph (the dashed ring when it cannot be read), its name, where
  and how long, its state in the tone's ink; a source item's word (a repair's "Warning" beside a critical one) in its
  own severity's ink; a row's button (Lock, Close, Install, Dock, Acknowledge) raised beside the row's press, the state
  then said first under the name. A row's tap opens its entity's details (a device of several: its page, for an
  administrator), the sheet stepping aside first; a hold, the device's page. Rows give their circles to their names
  together, as every list does. The footer's buttons share one width, two a row (one where a label would not hold half —
  decided on every label the footer can say, the armed one too, so the first tap moves nothing): Snooze, then the
  alert's own, the first the accent; alone, beside Close. A button that acts on every match asks first in the sheet
  itself — "Tap again to confirm" on the armed button (§ Colour, Armed), its own confirmation text over the footer — and
  Home Assistant is not asked again. Snooze opens a filled row: 1 h · 8 h · Tomorrow · Until it changes (not for a
  source with no state to wait on, the repairs), and Cancel. A button that clears the last match leaves the sheet saying
  "All clear" over Close; the card steps aside once it closes. While the sheet is open, the times it says move on with
  the minute. The sheet wears its card's mode (`dark`, `no-theme`), kept in sync while it is open, so its own rules for
  dark (an off switch's thumb) apply as on the card — the schedule sheet and the keypad likewise.
- **The sheet's words are never cut**: what its head says under the alert's name, and a row's line (a lock's state
  beside its button, "3 entities", "Snoozed until Fri 00:47"), take a second line where one does not hold them (a row's
  60 holds two). What gives way first: the alert's circle in the head (never the round back to the overview), the rows'
  circles together where a state or a count would not hold beside one, a state at the row's end that would leave the
  count no room (said first under the name instead), a button's words where its state would not hold beside them (its
  glyph alone, a 44 round, its words its label), Wake's words where the snoozed line would take more than two lines.
- **The overview** (an alert's hold; the rows card's head): every alert that applies — what needs a look with its count
  and a chevron to its own sheet (and back), what is snoozed ("Snoozed until 18:00", "Fri 08:00", "Snoozed until it
  changes") with Wake, and what is clear, quiet.
- **Repairs** are read for an administrator (an alert of others never asks): Home Assistant's own list, the ignored ones
  left out, read again half a second after the registry last spoke, one read per connection however many cards; each
  titled in its integration's words (`loadBackendTranslation('issues')`, `component.<domain>.issues.<key>.title`, its
  placeholders filled), else its id made readable; error and critical are critical. A row opens the repairs page.
- **Notifications (1.28, #344)** are Home Assistant's own (`persistent_notification`), heard as its bell hears them
  (`persistent_notification/subscribe`: one subscription per connection however many cards, every person's), an
  information alert of a row each, the oldest first: its title (else its message's first line, in plain words), the
  next words of its message whole under it, how long, and Dismiss. A row's tap opens its message whole in the sheet:
  its title over when it came ("03:00 · 19 h ago"), Home Assistant's own Markdown where the page has it (asked for once
  through its card helpers), else its words line by line in the text's ink, then its Dismiss (the accent) beside Close;
  the head's round goes back to the rows (to the overview, opened from it). `split` makes a tile of each, its message
  after its title ending in its ellipsis before how long; its tap opens its message at once, its circle in the head.
  Dismiss all asks first and dismisses what the alert lists, one by one, never one it leaves out
  (`notification_id`: ids or patterns). A source (the repairs, the notifications) is read only while an alert this
  person can see lists it.
- **An alert written wrong (1.28, #327)** stands in its place as "Configuration error" (Home Assistant's error card's
  words), in the warning tone with the warning glyph, its line saying why ("alerts[3]: unknown preset …", ending in its
  ellipsis), counting nothing and never snoozed; its sheet says why whole under its title, over Close. The card and its
  other alerts work on; the console says it once.
- **The editor**: the alerts in the rows editor, each picked as a preset (or Custom), its form showing what that alert
  reads — the preset's parameters, its scope, time, counting and naming, its look and taps — or, custom, the whole
  matcher; conditions, escalation, buttons and `match` as Home Assistant's own YAML. A custom alert that matches nothing
  yet is written `match: []`: a list still empty, never a mistake.
- **Home** (the automatic dashboard) opens with "Needs attention": hazards, open, unlocked, errors and low batteries,
  and for an administrator the updates and the repairs; three tiles, the rest under a fold; hidden while all is clear.

## Room lights (1.4)

A room's lights on one card. **Row** (the default): the head's anatomy — the room's own icon (the area's, else `home`:
never a light's glyph), its name and "2 of 3 on · 63 %" — with a 44 round a light at its end, 8 apart. The room's
switch is a button under the whole card (a tap: every light off when one is on, else every light on, in one call; the
card gives under the finger, `scale` 0.985 — its entrance holds `transform`); the head lets a tap through to it, the
rounds and the gaps between them take their own — a round's hit reaches 4 px into the gaps, the rest of a gap is dead,
so a near miss never switches the room. The card is a group of the room's button and a switch a light (never a switch
inside a button). A lit round takes its colour's fill and ink, as a chosen chip or an on tile — by the rule every
light follows (§ Light colour): its own colour, its bulb's (a colour mode's, derived as an accent family so its ink
holds 3:1; a white's warmth by default, #58), the card's colour, the card's tone, else the palette's light — and a 2
px ring 4 inside its edge (on its fill, in its ink) to its level from the top, all the way round for a light that does
not dim or when the level is not shown: every lit round has a ring, no off one has. The ring follows a new level in
`--fv-base` (its one animation, declared). An off round is the neutral circle; an unreadable one the dashed ring,
which takes no tap and gives nothing under the finger (a hold still opens its details). Rounds that would leave the
name less than 96 (its own width when shorter) take their own line, 16 below the head, on whole pixels: the first
under the head's icon, the last on the content's edge, six a line at most, the lines balanced and sharing one set of
columns; the icon circle gives way first. **Chips**: the room's switch in the head (its hit is 56: the head keeps that
room), a filled chip a light (its glyph and name, chosen in its colour; an unreadable one the dashed ring), columns as
the names hold whole (three: two and one). **Tiles**: the room card's inner tiles (84), two a row; an odd last one
takes the row; one a row where a tile would be under 120, and under 136 a tile gives its name the icon's room. The
tiles take the card's tone and colour where a lamp shows none of its own, say their level as the card's line does
(`show_level`), and show their colour at rest only here (`tint: always`; the rounds and the chips have no surface to
wash — the editor offers it in tiles alone).
`show_brightness` puts one ruler for the room under the head (16 + 44 + 20; the 16 above it is the ruler's own, never
the room's): the average of what is on; a change sets what is on (everything when nothing is). An empty card's panel
sits 16 under its head. `lamp_switches: true` (1.23, #219; the room card's too): an area's switches whose names say
they are lamps ("Workbench lamp", 工作室 电灯) are among its lights, by the automatic dashboards' own rule
(`shared/lamps.ts`, in the naming words' chunk, fetched by the first card that asks), drawn as lights that only switch
and switched as switches; a kettle on its plug never; a list of the card's own wins. Off by default.

### In rows, and what ends the head (1.26, #261)

- **Rows** (`variant: rows`): the head as the chips and the tiles have it, then a list's row a light, drawn as the
  Entities card draws one and on its grid (60 tall, the 44 circle, the words 12 after it, a hairline between two from
  the words' edge): the light's glyph in a circle that wears its lamp's colour while it is on (the rule every light
  follows), the neutral circle off, the dashed ring out of reach; its name over its state and level ("On · 70 %";
  "On" for one that only switches, or with `show_level: false`). Nothing ends the row: a tap anywhere on it is its
  light's switch, drawn at once, and a hold its details; out of reach it takes no tap, as a round does not. In a column
  where a name would end before it had begun beside its circle, every circle gives its room to the names together
  (the lists' rule), and a level goes before its state is cut. 92 and 60 a light tall, 80 more with the room's ruler,
  which stands between the head and the rows; a light out of reach keeps its row.
- **What ends the head** (`control`, for chips, tiles and rows; the rounds stand there themselves): `switch`, the
  room's switch; `badge`, how many are on in the light's tone ("2 on"; "On" where the card counts none), "Off"
  neutral; `none`; `auto` (the default) the switch over chips and tiles, as ever, and the badge over rows. Beside a
  badge the line does not count again: it says the room's lights and their level ("3 lights · 63 %"), and never
  leaves the head (a head whose line came and went would move its name as the lights turn). A badge gives way first
  in a narrow column, and the line then counts as it does without one ("2 of 3 on"). Out of reach there is no badge:
  the line says so. The head is the whole room by its tap whatever ends it; the colour round stands before the
  switch or the badge, and steps to its row under the body where the name would lose its floor.

## Rounds (1.23, #224)

Any entities as the room lights' rounds (§ Room lights), one engine for every card that draws them
(`shared/rounds.ts`: a room's quick actions, this card, a row's rounds): its glyph, lit in its kind's tone (a light in
its bulb's colour) with a 2 px ring of its level while on — a light's brightness, a blind's position, a fan's speed,
all the way round for what has none — the neutral circle off, the dashed ring out of reach (no tap; a hold still opens
it). **A tap flips what a second tap undoes** (`SAFE_TOGGLE`, core: lights, switches, fans, blinds, valves,
humidifiers, sirens, automations, remotes, groups — the rows' switches of the Entities and Water & gas cards read the
same set); **a lock locks at once and asks before it unlocks** (Home Assistant's own dialog, wherever a tap toggles one:
a tile, a round, a row; `confirmation: false` its way out); a vacuum, a player, a scene, a script and a button open
their details, never started by a slip (a room's quick action runs what it stands for, as before). A hold opens the
details. An item's own name, icon, tone, colour, actions and `show_state`. **Its name, icon and colour may each be a
template** (1.29, #356), on every card that draws rounds: rendered with the round's own entity as `entity`, live, and
read as a written one is (a tone or a colour on the card's palette, an icon by its id or a glyph's name); until it
answers, and where it gives nothing, no icon or no colour, the round is its own: never a flash of another, never a
broken colour.

- **Rounds** (the default): in lines, 44 each, 8 apart; as many a line as hold (`columns` asks for fewer), the lines
  balanced (seven are four and three), each line from its start, in its middle or from edge to edge on one set of
  columns (`align`); placed on whole pixels. `show_names`: a name under each round, 4 under it in 12/500 and the
  secondary ink on its 16 line, to its ellipsis in its cell, the lines 16 apart. **Rounds with words under them fill
  their line** (`align: fill`, the default, "Evenly", as a row of chips fills its line): every cell an equal share
  of the line, the first on its start and the last on its end, every line of the card in the same columns (the last
  one's few in the first columns), each round or key centred in its cell; asked to stand from the start, in the
  middle or from edge to edge, a cell is the line's share up to 96 (64 the least). Rounds alone stand from the
  line's start by default, as the room lights' do.
- **Labels**: each round grown into a key in its cell (the owner's review, 1.23), the rounds' own key (§ Room, *Their
  states*: 64 tall, its glyph 12 from its top on the rounds' glyph line, its words 12/600 4 under it and 12 from its
  foot, at a tappable's radius); every key of the card one width, the widest's on the 4 grid (64 the least: as wide
  as it is tall), centred in its cell (the line's share), so the keys read as one set of buttons across the card; a
  cell where keys say their states is 72 at the least (a key and a word such as "Locked" 12 from each side). Lit, its
  colour's fill and ink, as an active option tile (no ring: its words say its level); at rest the neutral fill; out of
  reach the dashed ring round its corners and "—"; the focus ring 2 outside its corners. A round's own `show_state`
  asks for its key in any layout, and `false` takes it away.
- **A key's words go down one ladder** wherever a card sets its keys' width (`keyStates`, the owner's review of 1.25:
  no word against an edge; this card's cells, the Vehicle card's foot): every state in the longest form they all hold
  in **12 from each side** of their keys (a temperature's degree alone, a count's short words), else **8** (the
  radius leaves the words a straight side: the key is then its cell's width); else each in its own longest that holds;
  else **a word ends in an ellipsis** 8 from the sides ("Geschlos…": the one text besides a name that may, `.lt-said`
  to the measurer), and **a figure is never cut**: its key keeps its glyph alone, on the keys' glyph line. A reader
  hears every state whole.
- **Row**: a list row each (60), its circle lit as its round, its name over its state; the whole row its round's tap
  and hold.
- **The head** only where the card has a title: its icon (`grid` by default) lit while any is on, "2 of 6 on" under it
  (`show_count`); no title, the rounds stand alone, the card's 20 all round.
- **Its height is its config's**: the lines its items take at a 360 column (44 a line, 64 with states under, 20 more
  with names), never its states; the rows' 60 each; the empty panel and its hint where it lists nothing.
- **A row's rounds** (`shared/rounds-row.ts`, for the cards that end a list row in them): the row's circle, its name
  over its line, a value, then its rounds, 12 after; what does not hold gives way in order — the line's last segments,
  the rounds from the end, the value, then every row's circle together (`rowsKeepIcon`'s rule) — the name keeping 96 of
  itself (all of a shorter one) and its line's first segment whole. A row never stacks: 60 tall, 48 compact; a round's
  state beside its glyph, never under it. A press on a round is the round's: the row does not dim under it. A row
  that opens a page may end in the rows' chevron after its rounds, where its list asks (`arrows`): its 44 and the 12
  before it, less the 8 its ink stands past the column edge; a row that opens nothing keeps that room empty, so every
  row's rounds end on one line, and the chevrons give way before a round, every row's together. Where its list asks
  (`columns`), the rounds stand in columns: every row's n-th round under the others' (a room's lights under every
  room's lights), a kind a row lacks leaving its 44 empty, a place no row fills drawn on none, and every row as many
  places as the tightest holds, so its values stand in one column too. Where an empty place would cut a row's name
  (de "Kinderzimmer" beside a room's three places in a phone's 328), the places give way first: the list stands its
  rounds packed at that width, every row together, never one row out of its columns. A list a round of which says
  its state keeps its rounds packed, the pill pushing no column apart.

## A round's gauge (1.26, #257, after @zokmedov's proposal)

A reading drawn on the round itself (`gauge` on a round; `shared/round-gauge.ts`, a chunk of its own), on every card
that draws rounds: the Rounds card, a room's quick actions, the Rooms card, a thermostat's rounds, a car's small
icons. **One layer in the round's own shape** — the 44 circle, a key, a pill, a list row's circle — over its fill and
under its glyph and its words: the round's box, its line's widths and every declared height stay what they are.

- **One family of two parts: a line is the ink, 3 px along the round's edge; an area is the wash**, 20 % of that ink,
  on which a resting glyph and a key's words keep 3:1 in every palette, light and dark. A track is 16 %. Its ends are
  cut square, as its track's are: the layer follows whatever shape the round has, where a cap has no place.
- **Arc** (`arc`): its share of a whole turn from the top, clockwise, on its track.
- **From zero** (`zero`): zero at the top under a tick (2 × 7, the ink), a reading over it to the right and one under
  it to the left, each side 135° of the turn and its own scale (the Gauge card's signed sweep, `fractionOf`), the two
  ends apart at the foot. What the issue asked for: a room's drift of −0.24 °C an hour on a range of ±2.
- **Sector** (`sector`): its share of the turn washed, its rim the ink; no track.
- **Fill** (`fill`): washed from the foot up to its share, the edge it wets the ink. No waterline: a line across the
  round strikes through its glyph, and through a key's words.
- **Its colour** is its reading's band's (`thresholds`: the band's tone or colour, its icon in the glyph's place, its
  label said), else the round's own `tone` or `color`, else its kind's. **The round itself rests**: a reading that
  names a tone is not lit by it where it draws a gauge, its gauge wears it. On a round that is on (a lamp's
  `brightness`, a fan's `percentage`) the gauge takes the fill's ink, in its level ring's place.
- **What it cannot draw**: out of reach, the dashed ring alone; no number, or no range known, its track alone (an arc,
  from zero) or nothing (a sector, a fill), the state's words saying the rest; past an end, it stands on it.
- **Its range**: `min` and `max`, each a number, an entity or a template (a figure of the card's own, `readFigure`);
  left out, the entity's own `min` and `max`, else 0 to 100 for a share (a percentage, a battery, a humidity, a
  moisture); from zero, `min` is `max` below it. `attribute` reads a number of the entity's attributes in its state's
  place, its unit as Home Assistant writes it.
- **Its reading is always said** to a reader with its band's name ("Drift, −0.24 °C/h, Cooling"), drawn or not;
  `decimals` (0 to 3) writes it in exactly that many, with a real minus, and a reading rounded to nothing has no sign.
  A rate keeps its unit whole ("0.4 °C/h" has no "0.4°").
- **In a key or a pill** (a round that says its state) **the key is the gauge's ground**: the line runs along its
  border from the top's middle, the wash stands in its body, its glyph and its words where they are. A 44 gauge
  inside a 64 key would leave its words no room, and outside a key they would stand bare on a room's photo.
- **Motion**: it eases to a new reading in `--fv-slow` with the house's easing (its share is a registered custom
  property; an engine that registers none steps), at rest under reduced motion.
- **In the editor** its style is chosen from tiles, each a small drawing of it (Home Assistant's boxes, Fluvy's
  tiles: no radio dot), "None" first; its range, attribute, decimals and thresholds show once one is chosen. A list
  inside a room's or a thermostat's form offers the styles from a dropdown, its thresholds YAML's.
- A set (a room's lights, its blinds) draws none: a gauge is one entity's reading; its level ring says the set's.

## Rooms (1.23, #225)

Every room of the house in one card, as the issue's picture draws it: the **head** (the `rooms` glyph, "Rooms", "6
rooms · 20.9° average", the average giving way first; its chevron and its tap open every room where the house's rooms
open on a dashboard), then **a row a room** (§ Rounds: a row's rounds): the room's glyph in its 44 circle — the area's
own icon drawn as the set's room where it names one (`mdi:sofa` the sofa, `mdi:bed` the bed: `ROOM_ICONS`), the
person's `icon` before it, the house else — lit in the room's tone or colour while anything of it is on (the Room
card's count: a heating thermostat is on), its name (a name: its ellipsis), its line "21.4° · 48 %" (the readings as
the compact surfaces write them: the degree alone, a percent with its space; "—" for one out of reach, in its place;
`show_count` adds "3 of 5 on" after them, and the readings give way from the end), its rounds at its end and the
chevron where it opens a page. The hairline from the text's left edge, as every list.

- **Which rooms**: the person's `rooms`, in order (an area's id, or an entry with its own name, icon, tone, colour,
  readings, rounds, path and actions); none, every area with something to show (`holdsSomething`, the Room card's
  rule) in the house's order of its rooms (`areasInOrder`), `max_rooms` the first of them. An area the house no longer
  has stays a row: the dashed circle and the ban glyph, "Not found" (the short word), no tap.
- **Its rounds** are the room's quick actions (§ Room): none unless asked — `default_actions` for every room that
  names none (its `lights`, its `climate`: its first thermostat, its `covers`, `fans`, `media`), a room's own
  `quick_actions` over them — each set its own room's, a tap flipping what is safe to flip (a set all of it at once), a
  lock locking at once and asking before it unlocks, the rest opening their details (§ Rounds). A room's colour is its
  lights' round's too, where the house shows no bulb's colour. The rows stand them in columns, as the issue's picture
  does (§ Rounds: `columns`): each in the place its list gives it, a kind a room lacks (no blinds, no thermostat)
  leaving its place empty, so every room's lights and every room's temperature stand in one column, packed where an
  empty place would cut a room's name; a tile keeps its own packed.
- **Where a tap goes**: the room's own `tap_action`; else its `path`; else its page on the automatic dashboard the
  house's rooms open on — the one the card stands on, else Fluvy's Rooms dashboard, else Home's while it keeps its Rooms
  view (read once a page from those dashboards' configurations, nothing written) — where the room has one; else the
  area's settings for an administrator; nowhere for anyone else (no chevron, no button). A hold runs its
  `hold_action`; without one it is a tap, as Home Assistant's.
- **Compact**: 48 rows, the line gone, the temperature at the row's end as its value (the humidity where it has
  none; "—" out of reach). **Tiles**: an inner tile a room (the page's fill, the control radius, no hairline; 144 tall: 16, the room's
  glyph big in the hero's 64 circle with its rounds beside it from the end, 12, its name's 20 and its line's 16, 16),
  two a row from a column of 320 on whole pixels (156 + 8 + 156), an odd last one taking the row, one a row under
  320; at rest its circle and its rounds wear the card's fill, as an inner tile's do; the tile is its room's button,
  its rounds raised over it, and it does not give under a round.
- **Its height is its config's**: a 60 row a room (48 compact) under the head's 44 and 8, else 8 into the card's
  padding at each end; tiles in their lines of 144, 8 apart, 16 under the head; the empty panel and its hint. Where it
  lists none, the house's rooms with something to show (the automatic dashboard counts them, `house-heights.ts`), four
  where the house is not there to say.
- **Folding** a card of rooms, or a room, under a head is the Expander's (§ Expander), which remembers it.

## Thermostats (1.23, #230, #219)

Every thermostat of a house, a room or a list in one card (@xoatrash's picture, @waphbs's house card): a row each
through the rounds' row (§ Rounds), as the room lights' rounds are drawn, its parts all the house's own.

- **A row**: its room's glyph (the area's icon as Fluvy's rooms draw it, `ROOM_ICONS`: a sofa, a bed, a teddy bear;
  else the area's own icon; else the thermostat's), filled in what it is doing's tone while it does anything (heating
  the heat's, cooling the cool's, a window open the warning's), quiet while idle or off, the dashed ring out of
  reach. Its name is its room's where it is the card's only thermostat there (`names: area`, the default), else Home
  Assistant's; its line says what it is doing, its preset and its target ("Heating · Eco · 21°", `doing`'s word),
  giving way from its end; its value what the room measures ("20.5°", "—" out of reach); then its rounds, the first
  the thermostat itself (its glyph, lit while it is on: a tap opens its details), then the person's own. The whole
  row opens its details; out of reach it takes no tap, its hold still opens them. 60 a row, 48 compact (the name and
  the figure).
- **The stepper** (`control: stepper`): the row ends in the Thermostat card's pill (§ Thermostat: the room first),
  − and + at 44 with the target between them, each unit's own step and range, sent once the taps settle (650 ms); the
  room's reading leads the line ("20.5° · Heating · Eco"). One pill for the whole card, as wide as the widest figure
  any of its thermostats can show (its ends, a range, Off, a dash), so the pills stand in one column and a step never
  resizes one. It goes before the circles do: where a row could not hold it beside its name's 96, the circles give
  it their room; where even that would not hold, every row ends in the room's reading again. Off it says Off, out of
  reach a dash, its halves still.
- **Tiles** (`tiles`): option tiles (84, 8 apart) two a row where each keeps 120, an odd last one the whole row: the
  room's glyph, its name, what it is doing after it where both hold whole, the room's reading as its figure; filled in
  its tone while it does anything, the dashed tile out of reach.
- **The head**, where asked: "2 of 4 heating" (else cooling, else on, else how many there are, of those that can be
  read) and the house's average ("19.7° average"); its circle in the heat's tone while any heats.
- **The house's actions** (`house_actions`, in their order): filled chips over the list, 16 under the head. All off
  carries the power glyph and asks first in Home Assistant's own dialog ("Turn off the 3 thermostats that are on?"),
  then turns off each that is on as it takes it (its own off, else its Off mode), held while none is. A preset chip
  is a preset the thermostats that can be read offer between them, in Home Assistant's word, saying how many offer it
  where some do not ("Boost 3/4"); chosen where every one that is on and offers it is in it; a tap sets each of those
  to it, never one that is off (a preset never changes power), held while none is on to take it. No scenes, boosts or
  timers of the card's own.
- **Its height is its config's** (and the house's where it lists none): 20 and the head, the chips' rows, the rows or
  the tiles' rows, 20; a row never stacks, so the stepper and the rounds change nothing.
- **A room read from another sensor (1.28, #306):** a thermostat whose own reading is wrong or missing (a stove's by
  its flue) names the sensor its room is read by (`current_entity`, here per thermostat, on the Thermostat card its
  own). The model reads it (`thermostatModel`), so the row's figure, the average, the Thermostat card's dial and value
  row and the details sheet (its "Now", its day's line) all say the sensor's, a sensor in the other unit converted;
  while it cannot be read, the thermostat's own is said, never a dash for a room that measures. Nothing moves: the
  figure stands where it stood.

## Waste collection (1.27, #282)

The days the bins go out, as @Gnomi2's picture draws them (`fluvy-waste-card`): a type of waste is an entity that
says its next collection, and the card says when, in days the house counts.

- **The head** is the header pattern: the bin in the card's tone (quiet while no type can be read), "Collection days"
  (the card's `title`), and under it the person's own line (`subtitle`) or the house's name.
- **The next collection** is a well (the inner tiles' fill, radius 16, 16 in): its label (`.fv-label`, "Next
  collection"; untracked, then "Next" where its words would not hold), the types collected then in large type (40/600
  on a 44 line, -0.02 em; 32, then 24 where their names would not hold, a name's ellipsis past that; two of a day said
  as the language lists them, "Residual and Organic"), and 4 under it its day with the days to go on a 20 line
  ("Monday 30 November · in 4 days", then "Monday 30 Nov", "Mon 30 Nov", "30 Nov", then the days alone). 120 tall.
- **The days ahead** (`days`, 14 by default, 7 to 31): their words ("Next two weeks", else "Next 21 days"), 8 under
  them the line (4 tall, the hairline's colour, radius 2) with a marker on each day that has a collection (16, radius
  6, its type's colour, the neutral types' in the secondary ink; several types of one day side by side in one marker;
  a ring of the card's fill sets a marker off its neighbour), its ends half a marker in; under it "today", the middle
  day and the last (12/500, secondary). A type its entity lists several days of (a calendar, Waste Collection Schedule's
  list) has a marker on each. 64 tall; read aloud as the days it marks.
- **A row a type**: an inner tile 60 tall (radius 16; its 44 circle 8 in, its end 12 from its end, 8 between two),
  its glyph in its colour on the colour's fill (a type of no colour: the card's fill on the well, the inner tiles'
  rule), its name over its day, and the days to go at its end (16/600) in its colour's text ink ("In 4 days";
  "Today", "Tomorrow" capitalised there, in lower case after a date); the row washed in its colour at rest with the
  fill's hairline (the `tint: always` wash of an inner tile). `label: date` swaps them: the date at the end, the days
  to go under the name. Every row's day takes one form, the longest each line holds; where an end would leave a name
  under 96 the circles give way, then the ends join their lines ("In 4 days · 21 Sep"). The rows are the soonest first
  (`sort: none`: as written), a type with no day after them.
- **A type's look** is its own `icon` and `color`, else the person's icon in Home Assistant, else its kind's, told by
  its name's words in the languages Fluvy speaks (`waste/kinds.ts`, the longest of overlapping words winning): residual
  the bin in no colour, organic the leaf in green, paper a newspaper in blue, packaging a bottle in yellow, glass a
  stemmed glass in teal (three glyphs of the set's hand, added by the card's chunk), recycling the outdoors' arrows in
  blue (`fluvy:recycle`, outlined as Home Assistant fetches it); of two kinds' words the first listed wins ("paper
  recycling" is paper).
- **Any colour** (the owner's review of 1.27: "si alguien quiere poner un amarillo y no un azul, pueda"): a type's
  `color` is `#rrggbb` or `rgb(…)`, a Home Assistant colour's name or a tone of the palette's (`water`, by its ink), in
  the editor Home Assistant's picker or a hex typed into it. A hex or `rgb(…)` is the person's exact choice and is worn
  as typed, that type alone (`waste/typed.ts`: the family a card worn as named has, `data-accent="typed #f2c200"`, its
  washes at a see-through card's opacity); a name or a tone follows the palette, as every colour does, and
  `exact_colors` keeps its meaning for them. What is worn as typed or as named and would melt into the card is drawn
  so it reads: its glyph in its words' ink (the colour where it reads, a step of it where it would not: a yellow on the
  light card, a black on the dark), each marker edged by a hairline halfway from the colour to that ink (none to see
  where the colour reads, a cream's on the light card, a black's on the dark).
- **The reminder** (`reminder`, off): from `reminder_from` (18:00) the evening before a collection, and on its day
  until `reminder_until` where one is set, the panel's label says "Put out tonight" ("Put out now"; "Tonight", "Now"
  in a narrow well) in the type's text ink, the well washed in its colour with its hairline; the next collection
  hidden, the head's line says it ("**Put out tonight** · Organic"); a tile's line says it on the tile's wash.
- **What it reads, never guessed** (`waste/sources.ts`): a sensor's state as a date or a date and time (a timestamp's
  UTC read on the house's wall), its `next_date`, the dates it lists (Waste Collection Schedule's details, each type by
  its `match`), the days it counts (`days_until_collection_date`, `daysTo`, `days`), a whole number of days; a
  calendar's events from yesterday to a year on (the calendar card's reads, shared), a type by its events' words. A
  day is the house's (`time_zone`), counted from the start of today. A type that says nothing it can read keeps its
  row: "No date" and a dash; out of reach the row is dashed ("Unavailable", "Not found" and the ban glyph), quiet where
  the card is.
- **Compact** (`variant: compact`): the head and the next collection, 220 at a 360 column. **Tile** (`tile`): the
  compact tile (76), the next type's glyph in its colour, its name, the days to go and its day ("In 4 days · Mon 30
  Nov", giving way from its end); its circle gives its room to the words where they would not hold beside it.
- **Heights from the config alone**: 20, the head's 44, then each part shown 16 under the one before (the well's 120,
  the days ahead's 64, the rows' 60 a type and 8 between), 20; the empty panel and its hint where no type is listed.
  Out of reach, unread or empty, the same parts at the same size.

## Template (1.10)

The template card (#59) is the tile card's tile — compact (76, the default), mini (108) or large (168), the same
anatomy, the same heights — whose name, line, icon, colour and fill are Home Assistant templates or words of the
person's own; the tile says only what it shows otherwise (two hooks: its look, its line), so with no template it is
the tile card's tile of the same entity, byte for byte.

- **With an entity** the tile is that entity's: its glyph, its tone, its state line, on a large tile its switch, its
  ruler and its readouts; a template reads it as `entity`, and the person looking as `user`. The fill follows
  `active` (`auto`: as the entity is; `always`; `never`; a template, on by the house's rule — any state not among the
  off ones, a number not 0, `true`/`yes`); the switch, the ruler and the flip still follow the entity, so a large
  tile never says its light is off while it is on.
- **With none** (a tile of nothing) it wears the resting skin, never the off one; it has no reading in its head, toggles
  nothing, and is a button only for what runs without an entity (navigate, a URL, an action, Assist). Its circle is the
  template's code braces (`code`) until it is given an icon — never the three dots, which say "more" on a round that is
  a button.
- **Pending.** Until Home Assistant answers, the tile shows what its entity would — its glyph, its palette, its fill —
  and a blank line (a no-break space) of the name's or the line's height where the words will land: nothing moves
  when they do. A template edited, or the card back on the page, keeps its last answer until the next lands. A
  warning (a name the template reads that is not defined) is not an answer.
- **A template that fails** shows nothing of itself (never its text): no name (its line kept, blank, as while it was
  pending, so a large tile's line never climbs into its place), no line, the entity's own icon and colour; a reader
  hears the entity's name, else "Template". An icon that names no icon (`mdi:…`, a glyph's name) and a colour no palette
  knows are the entity's own.
- **Colour.** A template's answer is a tone of the palette by its name (`warning`, `heat` …) or a colour as the
  card's palette draws it (a Home Assistant colour's name, `#rrggbb`, `rgb(…)`), never handed raw to a lit surface;
  `tint: always` keeps it at rest.
- **The line.** `state` (the default with an entity: the tile's own state line, fitted part by part), `area`,
  `last-changed`, `none` (the default without one), or the person's words — written or a template's: they lose their
  last ` · ` parts first, as a state line does, then what is left ends in an ellipsis as a name does (`data-name`),
  never left out. An entity that cannot be read says so on its line, whatever was asked.
- **The line in two or three lines (1.29, #352): `secondary_lines`.** The line wraps between words over the lines asked,
  each break of its words (`\n`) a line of its own (a blank one never), and the last allowed ends in an ellipsis (a
  word too long for a line breaks inside it, never cut against an edge); nothing is left out of it as a line of one
  leaves its last parts, and each ` · ` is kept to the part before it, so no line starts with a dot. The tile is a line
  of the line taller for each past the first, whatever the line says, so a row of them stays level: a small tile 16
  (compact 92 and 108, the card look 100 and 116, mini 124 and 140; with the name in two lines too, both added), a
  large one 20 (188, 208; its fill covers the whole of it). Its words stand centred in a compact tile as one line does.
  A state, an area, a time take the lines too. The editor offers it beside the line wherever the tile has one.
- **Mushroom pastes in:** `primary` → `name`, `icon_color` → `color`, `layout: vertical` and its later `vertical: true`
  → mini (`horizontal`, `default` → compact), its `double_tap_action` the tile's own (1.20), `multiline_secondary: true`
  its line in three lines (1.29, #352); `fill_container`, `multiline_secondary: false`, `entity_id` let go when the
  editor saves; `picture` and `badge_*` kept, not drawn (a follow-up). Its actions are the tile's, not
  Mushroom's: Mushroom's do nothing unless given one, the tile toggles what toggles on a tap and opens its details on a
  hold; `tap_action: { action: none }` keeps a pasted card still (the docs' paste paragraph says so).
- **Editor:** entity (not required), name and icon, the line (a keyword or a template), style and *Shows as on* on one
  row, tone and colour, the card's colour, *Show its colour* only with a colour, readouts only for a large tile, the
  actions; helpers under the name, the line, the icon, *Shows as on* and the colour (a colour template goes in YAML).
- **The card look (1.23, #220): `variant: card`.** The compact tile at a card's 20, its corners and its height (84,
  96 with its name in two lines): its circle stands where a head card's does, and in a section it lines up with the
  cards beside it as they do with each other. A compact tile keeps the tile's 16 and 76 (the rows' too), and on the
  surface of an Expander, a Swipe or the sidebar it stands on the card as a tile, with its surface and its 16 inside
  the column; the card look is held there as a card is: at rest it draws no surface of its own and turns its 20 out, so
  its circle stands under the head's (for a head, where the head's own would) and its words in the column. Lit, tinted
  or out of reach it wears the tile's skin, from the surface's edge to edge where it is held, as a lit light card does;
  for a head beside the Expander's round it keeps its 20 on the round's side (`--fv-held-bleed-start`,
  `--fv-held-bleed-end`), at rest too, so its skin ends 12 short of the round with its own corners, never under it.
  Its words give way as a compact tile 8 narrower (its sides are 4 wider), what its sheet's container rules read too.
- Its chunk is its own (`template`, 2.1 KB of 8): every page carries only its tag and height (`template-family.ts`).
- **Chips (1.13, #87).** A chip of the chips card takes the same templates for its words, its icon and its colour (the
  chip's `entity` is `entity` in them; never JavaScript: `[[[ ]]]` is words), one subscription a template, let go when
  the row leaves the page. Pending, a chip holds its pill with a blank where the words will land; an icon that names no
  icon and a colour no palette knows are none. A chip whose words render nothing keeps its icon, and one with neither
  is left out of the row: a chip that shows while there is something to say. The row stays one line, 44 tall, whatever
  the words; a pill whose icon comes or goes is drawn afresh, so it is fitted to its content again.

## Web page (1.11)

The web page card (#61) frames a page — a map, a chart, a site of the person's own — on a plate: the devices sheet's
plate (`.dv-cam.fv-plate`) under a head with the page's host on its line (`plate`, the default), alone on the card
(`frame`: the card's 20 above and below it) or with no card at all (`bare`: the plate alone, with a card's corners and
a card's entrance).

- **The plate** keeps the shape asked for (`aspect_ratio`, 16:9 by default; the camera's shapes, Home Assistant's
  `56%`, or `fill` for the view's height in a panel or grid view) or the `height` written (on the 4 grid, never under a
  plate's floor of 68), which wins. Heights are the config's alone: `plate` = HEAD + the plate across 320 (16:9 → 280),
  `frame` = 40 + plate (220), `bare` = the plate across 360 (204). The page may be drawn smaller (`scale` 0.5–1: a
  dense map at 0.75 shows more of itself) and asked for again every so many minutes (`refresh`), only while the tab is
  shown and the card on screen (the shared ticker).
- **The rounds** sit at the plate's bottom end as a camera's do (44, 8 apart, 12 in): reload, open in a new tab, full
  screen — the open and the full-screen ones by default. A plate too narrow for them gives them up in order, the
  reload first, then the open; the full-screen round stays, and every one is back in full screen. Full screen is the
  plate's own (`requestFullscreen` on the plate, as the camera's); a phone that has none (iPhone) opens the tab.
- **Loading.** A skeleton covers the plate until the frame's `load`; twenty seconds without one, counted from when the
  plate is on screen (the frame loads lazily: a card scrolled to late has its twenty seconds), the plate says "Still
  loading · Open in a new tab", the tab a link of 44 over the skeleton where the line holds it (the open round is the
  way where it does not). A card taken out of the page stops its clock; put back, its frame asks for the page anew,
  under the skeleton, and the clock starts afresh. A page that refuses to be framed loads all the same, blank: no card
  can tell from outside (the docs say the open round is the way out). A config whose address, sandbox and
  permissions are unchanged keeps the loaded frame (the frame is keyed by them and by its reload count); a change
  asks for a new one.
- **Insecure.** On an https dashboard an http page is never asked for (the browser refuses it without a word): the
  off plate at its size — page fill, dashed hairline, the globe on the off circle over "This page needs https" — its
  reload and full-screen rounds disabled, its open round alive. The address itself is read once, on `setConfig`: a
  scheme no page can be framed from (`javascript:`, `data:`, `blob:`, none) is refused with a readable error; a
  relative address resolves against the dashboard.
- **A state's words never sit under the rounds** (`stateLayout`): they are centred in the room the plate leaves over
  its rounds' 56, 8 at least above and below, on one line — the globe over the words in full, then over their short
  form ("Needs https"); the slow line with its link, then without it; the words alone, in full, then short ("Loading");
  beside the rounds at the plate's start where the plate is wide and low (a `height` of 68 across a full card); the
  globe alone. Where nothing holds (a half card's plate of 68 or 76, a bare one of 84) the skin, the skeleton and the
  rounds say it.
- **The looks.** `page` (the default) is the page's own colours; `dark` inverts the frame (`invert(.92)
  hue-rotate(180deg)` — the one thing that reaches a cross-origin page; pictures invert too, said in the docs); `auto`
  inverts only while the card is dark.
- **The sandbox** is Home Assistant's own set by default (`standard`: its `IFRAME_SANDBOX`), with
  `allow_open_top_navigation` adding its token; `strict` drops `allow-same-origin`, pop-ups, modals and downloads;
  `off` writes no sandbox. The frame sends no referrer (`referrerpolicy="no-referrer"`), loads lazily and takes
  `allow: fullscreen` as its permissions policy.
- **Home Assistant's iframe card pastes in** (`type: iframe`): `hide_background: true` → `variant: bare`,
  `disable_sandbox: true` → `sandbox: off`; both let go.
- **Editor** with `when`: the head (title, icon, its circle, subtitle) and the actions with the plate variant alone;
  the colours on a card (never bare); the shape only while no height is written; top navigation only while there is a
  sandbox; helpers under the look and the sandbox.
- **Two glyphs**: `external` (an arrow leaving its box by the top end corner) and `refresh` (a circular arrow), in
  the design lab and the set, outlined lazily with the 1.10 glyphs.
- Its chunk is its own (`web`, 4.5 KB of 8): every page carries only its tag and height (`web-family.ts`).

## Items (1.11)

The Items card (#66) lists the items of one sensor's list attribute — the aircraft a FlightRadar24 sensor keeps in
`flights`, a departures board, parcels on their way — where every other list of the house draws one row per entity.

- **The list.** `attribute` names it; `auto` takes the first attribute that holds a list (`flights`, `items`,
  `entries`, `list` first, then the first list of objects). `items_template` gives it instead: one Jinja template a
  card, one subscription, its answer read as JSON — any sensor becomes a list. An item is an object read by dot paths
  (`altitude`, `airport.city`, `legs.0.from`).
- **The fields.** `item_name`, `item_secondary`, `item_value`, `item_unit`, `item_icon`, `item_image`, `item_url`: a
  path, or words with `{path}` in them, `{a|b}` taking b where a is empty. A number is written in the house's locale
  (0 digits whole, 1 otherwise), an ISO date and time as a moment (its time today, its short date and time otherwise;
  a preset's Unix times too), a truth as On/Off; a " · " segment that says nothing goes, and so does the arrow a blank
  field leaves at its edge ("AMS →"). A name left unmapped takes `name`, `title`, `label` or `id`.
- **Presets.** `preset: auto` (the default) draws flights where the attribute is `flights` or the items carry a
  `callsign` or a `flight_number`, and hides the `item_*` fields in the editor (its helper says what `auto` found);
  `none` keeps the mapping; `flights` asks for it. The flights row: the callsign (else the flight number) over
  "AMS → BCN · Boeing 737-800", the altitude in feet with `trendUp`/`trendDown` before it (the vertical speed past
  ±100 ft/min) or "On ground" in the quiet ink, the aircraft's small photo in its circle, the nearest first. The head
  says "Flights nearby" and "3 aircraft" — "Flights" where even the circle's room would leave the full words cut (a
  preset's title is the card's own words, not a name, so it takes its short form, measured, as the Dutch score's
  word does; a title of the person's own keeps a name's ellipsis); the empty panel "No aircraft nearby". The units are the integration's (ft,
  kt, ft/min, km), as it reports them.
- **Variants.** `rows` (60, the default), `compact` (48: the name and the value, the 40 circle with the glyph),
  `tiles` (76 inner compact tiles, two a row from a 288 column — a 360 phone's card — one under it).
- **Every row is laid out alike**, by the column and the widest value the card can show — the preset's ("On ground",
  a five-figure altitude with its arrow), else the widest the whole list holds — never by one item's words: where that
  value would leave a name under its 96 even without the circle (211 and under, for flights), every row puts its
  value under its name in the line's place (the name's 20, 4, the value's 20: the row keeps its 60); else the circles
  give way together where a name needs their room, and the lines give way by their segments. The tiles share their
  room the same way, every tile together: the circle where each name keeps 48 beside it and each value the card can
  show holds whole — the value's arrow gives way first, then the circle, and the arrows are back once the circles
  have gone (half a section).
- **Several values a row (1.27, #272):** `item_values` lists them, each a pattern of the item's fields with its `name`,
  its `unit`, its `decimals` (every digit written, so a column's figures line up) and its `color` (a tone, a colour,
  a field of the item in braces or a template's answer, its figure's `data-ink`); where a config has both it wins
  over `item_value`, which is a list of one. They end the row in columns 12 apart (the row's gap), each as wide as its
  widest value over the whole list or its heading, its figures tabular at its end, centred on the name and its line
  as one value is. What gives way, every row's together: the circles (as for one value), then the names down to 64
  (their first letters and the ellipsis) with each line's first part whole, then the columns from the last; one
  left is a row of one value, drawn and given way as 1.26 draws `item_value` (under its name below 96). The columns'
  headings (`show_columns`) are a row of labels (`.fv-label`, 20) 16 under the head, each over its column and as
  wide, at the row's start over values under their names; they count in the declared height (rows only), and stay
  out of reach over a dash in every column. Compact rows and tiles say the first value, in its colour; the item's
  sheet lists the named values first as the row says them, then its other fields (those the values read, and those
  that only say a colour, left out); a reader hears each value after its name, those given way too.
- **The value's glyph** is a `listRow` option of its own (`valueGlyph`): a 16 glyph before the figure, the two centred
  on the value's line 4 apart (`.fv-row__value--glyph`), weighed with the value wherever a row fits its words.
- **A state as its icon (1.24, #234):** an entities row whose end is its state may say it as the icon its state names
  (`state_display: icon`, `state_icons`, the row's own else the card's), a `listRow` option of its own (`valueIcon`):
  the 20 glyph at the row's end, its ink on the column's edge as a value's words are (`.fv-row__state`), in the
  state's tone (`state_colors`; ok, warning and critical say theirs) through the value's `data-ink`, else in the
  value's ink; read aloud in its words. It is an end of its own width (20), counted as every end is, so the name and
  the line have the rest; a state with no icon keeps its words, and a switch, a dropdown or a number's control stays
  what ends its row.
- **Heights.** `max_rows` (1–20, five) is the card's height, never the list's length: HEAD + 60 × n (five → 400),
  HEAD + 48 × n, HEAD + rows × 76 + 8 between (`itemsList`). The list's box holds that height at every width whatever
  it shows: fewer items, the empty panel — as tall as its words lay out across the card (120 at least: a German "Keine
  Flugzeuge in der Nähe" takes four lines in half a section), in the box's middle rounded down to the 4 grid; in a box
  shorter than the panel, its words alone at the box's height — and a sensor out of reach (resting dashed rings, "—"
  names and values, as many rows as declared, the state under the title). The tiles one a row under 288 hold
  `max_rows` rows of them there, whatever the list holds: the one width at which the card draws taller than it
  declares at 360 (half a section, a third of one).
- **The head** counts from the sensor's state ("3 aircraft"; the whole list's length where the state is no number;
  `subtitle` wins, `show_count: false` drops it). Its title is the card's, else the preset's, else the sensor's name;
  its tap is the sensor's details.
- **Out of reach, the card keeps its anatomy** (an unavailable card keeps its size and anatomy): a sensor out of reach
  cannot say what it lists, so under `preset: auto` the preset is the one the config names (`attribute: flights`),
  else the one the sensor's attributes still say, else the one the list was last drawn by while it answered (kept for
  the session, on this view or another) — "Flights nearby" with the plane in the head's circle and in every resting
  ring, its rows laid out as the live ones are. Where nothing is known (a dashboard opened while the sensor is out of
  reach) the card is the plain list it would be — the sensor's name, the list glyph — and stays so until the sensor
  answers: no word is guessed to be taken back.
- **Pictures** (`show_image`, on by default) fill a 44 circle (`object-fit: cover`); one that will not load gives way
  to the glyph, in the row and in the sheet. Home Assistant's own paths go through `hassUrl`.
- **Bare items (1.28, #311):** `show_item_icon: false` draws every row, compact row and tile without its circle (its
  icon, its picture): the rows bare (`fv-row--bare`), their names and lines in the circle's room, the tiles laid out
  as a tile squeezed narrow is, words alone; out of reach, the resting rows bare too. The head keeps its own circle,
  the sheet its item's, and the heights are the same (60, 48, 76). Its editor offers no pictures while it is off.
- **The sheet** (`item_tap: sheet`, the default; `none` makes the rows still): the cameras sheet's shape — a modal
  bottom sheet, Escape, the scrim and Close, the focus back where it came from — fetched the first time an item is
  tapped (its own chunk). Its head: the picture or the glyph, the name over the line (its segments giving way), and a
  `globe` round to the item's link where both hold beside it; else the link is a quiet button above Close, its word
  shorter where the full one would not fit ("Open on Flightradar24" → "Open the link"). Then the fields, a label over
  its line (64 a field, a line more for each that wraps, hairlines between): the flight's airline, flight number,
  callsign, route by city, aircraft, registration, altitude, ground speed, vertical speed, heading, distance,
  position, departure and arrival (the real time, else the estimated, else the scheduled); a plain item's every field
  that is a line, labelled by its own name. The sheet keeps its item while the list moves under it (by the item's
  `id`, else its name, among the whole list, not only the rows shown); an item gone from the sensor says "No longer
  listed".
- **No per-item tone**: the rows are what the sensor lists, live; their circles rest in the neutral, the card's
  colours are its head's and its sheet's.
- Its chunks are its own (`items`, 8.9 KB of 12; `items-sheet`, 2.3 KB of 8): every page carries only its tag and
  height (`items-family.ts`) and the value's glyph.

## Slider (1.11.1)

The Slider card (#77) is the light card's anatomy for any value: a soundbar's volume, a calibration offset, a pump's
speed, a fan's. Its design page (owner's OK, 2026-10-28) is the spec; its decisions: the mute in the head (A), the
figure big with − + in the full card and on the line in the compact one (B), a tick a step up to twenty steps (C), a
signed range lit from zero (D), the house's tile (F); no vertical form ("too much empty space on the right").

- **The anatomy is the light card's**, piece for piece and in shared code: the head (`HeadFit`; the circle, the name
  16/600, the line 13/500, the control), the value row (`levelRow`: the label 11/600 and the l figure with its unit,
  the 96 × 44 stepper; the ladder in a narrow column — beside at l, beside at m, stacked, the halves at 44), the 40 the
  bubble rises into, the ruler (44, knob 36: relative drag, slower away from the axis, the fine scale on a hold, the
  keys) and its words 11/500 under it. The level is held until the entity reports it, a stepper's taps are one call
  once they stop, a drag is sent on release or as it moves (`live_update`): the light card's `Level`. Heights by the
  config alone: full 268, compact 164 (the head, 16, the ruler and its words: the 40 is 16 there, and the bubble rises
  on over the head's foot, as a compact fan's does; 1.27, #295), tile 168.
- **What it sets.** A media player's volume (0–100 %, `volume_set`), a `number` or an `input_number` (its range, step
  and unit; `set_value`), a fan's speed (its speeds as stops, the fan card's words under them; `set_percentage` on the
  speed's floor). `min` and `max` narrow the range within the entity's; ends that make no range are let go. `label`
  names the figure: Volume, Speed or Value by default.
- **Ticks.** One a step where the steps are no more than the ruler's own ticks (twenty on a card, twelve on a tile) —
  every tick a value the knob stops at — the majors on the quarters, else the halves, else the ends; else the ruler's
  5 % and 25 % (a tile's 1/12 and 1/4). A fan's are the fan card's: its speeds the majors. The words under the ruler
  are the majors' figures, written briefly ("−2", "0", "+2"); a compact card or a column under 260 keeps the ends and
  the middle, and the measure keeps what stands 12 apart (`heldLabels`).
- **A signed range** (one that crosses zero) is lit from zero to the knob, either side (the ruler's `origin`), and its
  figures are signed: the typographic minus (−1.0; Intl's hyphen is loose in Inter) and a plus (+0.5), zero plain.
  Every figure the card writes takes the true minus; the value row is laid out for its widest figure, the ends of its
  range (and the word for off for a fan or a player).
- **The head's control** (`control: auto`): a player's mute as the 44 round (`volume` / `volumeOff`, "Mute" /
  "Unmute", held until the player says so), a fan's switch, or `toggle_entity`'s switch — another entity's power beside
  the value (the discussion's soundbar: a `number` for its volume, a switch for its power). `mute`, `switch` and `none`
  ask for one. The control never gives way; the line steps aside, then the circle (`HeadFit`).
- **The line.** Full: what the player plays, else its source, else the room ("Bluetooth"; muted, "· muted" after it);
  a number's room; a fan's room. Compact and tile: the same with the figure after it ("Bluetooth · 30 %", "Living room
  · −1.0 °C", "Muted · 30 %", "Off · 65 %" for a number whose switch is off, "Off" for a fan that is off); where it
  does not hold whole, the figure alone ("45 %" in half a phone's section; "−1.0 °C" on a tile of 156 or 172): the
  words before it give way, never the figure.
- **States.** Muted: the level stays, the ruler, the circle and the figure go neutral (the figure in the secondary
  ink), the knob stays up. A number whose switch is off: the same, its knob up. A fan or a player that is off: the
  word for off where the figure stands, the ruler asleep (a fan's wakes under a drag, a player's does not; its stepper
  and its round are still). Out of reach: the same size and anatomy — the ban on the dashed circle, "Unavailable · 2 h
  ago", the figure "—", the stepper, the round and the switch still, the ruler at rest.
- **Colour.** The tone of what it sets: `media` for a player, `fan` for a fan, the accent for a number; `tone` and
  `color` as the light card's. `tint` as the light card's: the colour on the surface while something is on (a player
  sounding, a fan running, a number's switch on) — `on`, the tile's default — at rest too (`always`), or never (`off`,
  the full and compact card's default).
- **The tile** (`variant: tile`) is the house's large tile (the card is built on the tile card): the circle and the
  control, the name, the line, the ruler at its foot (knob 28). The tile card and the tiles group learn the same ruler
  for a player's volume and a number's value: awake while the player is on (a number always), neutral while muted, a
  number's figure on its line after its room — alone where both do not hold (`keepsFigure`), the room giving way —
  and never also in its head; a player's line keeps its state ("Playing"), as a light's, its volume giving way. A lit
  tile's rounds stand on it as plain discs (`--fluvy-inset`), as a lit card's stepper does; the circle at rest and the
  knob's halo are the house's tile's.
- **Editor** with `when`: the − and + with the full card, the circle's option off the tile, `toggle_entity` while the
  control may be a switch, `min` and `max` off a fan (it stops at its speeds); helpers under the control and the other
  entity's switch. Its words are its own part (`slider.json`); `mute` and `switch` are option words of core's, as
  `common.volume` (the tile's).
- Its chunk is its own (`slider`, 3.8 KB of 8, its editor with the forms): every page carries only its tag and height
  (`slider-family.ts`).

## A reading as a bar (1.27, #271)

A reading nobody can move draws a needle on the ruler since 1.26, so it never looks like a control. The bar is its
quieter choice (@sebfrie's sketch: a thin rounded bar, nothing else), drawn by the read-only ruler itself
(`<fluvy-ruler marker look="bar">`, from the slider styles' module), so each card only says which and declares the room.

- **The drawing.** A track 8 thick with round ends (radius 4) on the inset ground in the hairline, so it reads on a
  card out of reach whose ground is the page's; the fill the tone's ink from the start to the reading, with no handle,
  no ticks and no bubble: nothing a finger would reach for. It is an image that says its reading as the needle does
  ("Battery · 64 %"), not focusable, and no control's target. Nothing to read (a level that cannot be read): the track
  alone. Vertical, filled from the foot.
- **The marks a ruler carries stay on it.** A charge limit, a target or a reserve (`markedRuler`) is the mark's 2 px
  line in the text's ink, 16 tall across the bar, 4 past it on each side, and is never hidden (there is no needle to
  stand over it); its word stands under it where the scale is said. The humidity's comfort band is its pastel pill,
  16 tall round the bar between the thresholds, so the band reads where the fill covers it. A low battery is its
  warning's colour, as on the needle; the card's `color` is the fill's.
- **One room.** Every look stands in the ruler's room (`fv-reading`: its 44 band, 4, its figures' 16), so a card is
  as tall whichever look it has, the card's own or the house's (Settings › Appearance › Sliders), and cards side by
  side keep their rows level (the owner's review of 1.27). The needle's band fills it over its figures, as in 1.26;
  the bar's band (16) and its figures stand as one group in its middle, 8 between them, so the bar sits 28 under the
  label over it and its figures 28 over what follows; without the figures (`reading_scale: false`) the band, the
  needle's or the bar's, stands alone in the middle. The timer's elapsed time has no figures: its bar is centred in
  the ruler's 44. An unavailable card keeps the room it has while it reads.
- **The car's looks.** The Vehicle card's battery and tank take any look a reading has (`reading_style`): the needle,
  the bar, the gauges' liquid (1.26, #256) or a ring, every one in that room (the value row's 64 and the ruler's 76),
  a hybrid's two alike, one over the other. The ring is the gauges' ticks (`<fluvy-dial gauge>`, the small figure)
  at the column's radius up to 60, its ticks (from their top to the ends of their opening) in the middle of the room,
  the limit's dot never over it; its word and its range in the disc where the disc holds them, else over the ring and
  under it (a narrow column), the ring as large as the room then leaves it; the room the ruler's look has at that
  width (its value row stacked in a narrow column). 1.26's `hero: liquid` and `hero: ring` read as these looks (the
  1.26 ring stood 208 tall and now stands in the room); a hybrid's `hero: ring`, which 1.26 drew as its rulers, stays
  its rulers.
- **Where.** The Vacuum card's battery, the Batteries, Car charger and Vehicle cards' charge (each of a hybrid's two),
  the Timer card's elapsed time and the Humidity card's comfort band; and the ruler style of the house's gauges, which
  drew a knob on a reading until 1.27 and now draws the needle, or the house's bar. A slider a person can move is not
  touched by any of this.
- **The editor** offers the style as a dropdown (House (Needle), Needle, Bar; the Vehicle card's Liquid and Ring
  too, as "Battery as"), beside "Show the scale" where the look has a scale, and the liquid's motion beside the liquid;
  only where the card draws a ruler (not beside the humidity's liquid).

## Rocker (1.20)

A tile's switch as the switch on the wall (#177, an idea by @maxhayim): `switch_style: rocker` draws a plate standing on
end where the toggle stood, for what a house only ever turns on and off. It is drawn in the language's own idiom — a
recess, a hairline, the tones — with no gloss and no gradient; its only shadow is the lift a toggle's thumb has, at
the palette's share (`--fluvy-shade`: none on a surface read by its edges).

- **The plate** is 32 × 44 at the control radius: the recess the rocker sits in, one step under the surface it stands
  on — the inset ground in the strong hairline on a card, the page's deeper step on a tile inside a card, the fill a
  step deeper on a lit tile (12 % of the fill's ink, its hairline 24 %). Its target is 44 × 44, centred on it and
  reaching 6 past each side, so a head holds it beside its circle down to 84 (a 116 tile).
- **The rocker** is one paddle in two halves of 24 × 18, 4 inside the plate and concentric with it at their outer
  corners (8), square at the hinge they share (2). The raised half is the one a finger presses next, the upper one
  while off and the lower one while on: a key of the card's colour, lifted as a toggle's thumb is. The pressed half
  lies in the recess, the same key let through at 40 %. Under a finger the two lie level (70 %, no lift) until it lets
  go and they flip in 120 ms (`--fv-fast`), at once without motion.
- **The bar** is the pilot light on the upper half: 12 × 4, 8 under the plate's top, the strong hairline's ink at rest
  and the tone's ink while the entity is on (the fill's ink on a lit tile).
- **Dark**: at rest the key is the lifted surface (the strong hairline's step over the card) and the resting bar the
  disabled ink; on a lit tile the key is the card's colour, as the tile's circle is. **Read by its edges** (E-ink),
  where nothing casts a shadow, the raised half is drawn by its edge (`--fluvy-edge`). **On a solid fill** the key
  stays the card's colour, the recess and the bar in the fill's ink.
- **The tile switches and nothing more**: no ruler at its foot (free for its readouts, or for a name's second line)
  and no level on its line; a tap on the tile opens the details, as a large tile's does. Under 116 a large tile's
  circle is its switch, as with the toggle. A compact tile draws the plate at its row's end from 132, 12 after its
  words, and gives its circle to its words under 228; a mini tile keeps its circle and its tap.
- **A cover and a valve travel**: the raised half says where the next tap takes it (up from closed, down from open;
  stopped part of the way, back the way it came, as Home Assistant's own toggle goes), the bar is lit while it is not
  closed and breathes while it travels (1.6 s, down to 32 %), when a tap stops it there. One target of 44: two halves
  of 22 would each be half a finger.
- **Out of reach** it is the off skin, faded to 40 % as a switch is and still; quiet, at full strength.
- **In the editor** the style is a dropdown of the two, as every editor's choice is, offered only where a switch is
  drawn, the word under it saying what a rocker leaves out; a tile of a group says its own, empty until chosen.
- **Its chunk is its own** (`switch-styles`: the drawing, its sheet, what a cover makes of it), fetched by the first
  tile asked for a rocker. The tile keeps the plate's box meanwhile, so nothing moves when it lands, and keeps its
  toggle where it cannot be fetched.

## A tile's readouts (1.22, #197)

A large tile's foot draws two or three readouts as its width holds; a compact or a mini tile says its first on its
line after its state, as it always has. Asked, a small tile says more of them, and nothing about it moves: its height
is its config's.

- **A readout's own words**: a readout may name itself (`name`), in the Grid card's shape. The name stands before its
  figure on the line ("CPU 55 °C"), so two of one measure read apart, and is its label in a large tile's foot, where a
  name may end in an ellipsis and a measure's word ("Power", "Today") never does. Its `unit` and `decimals` are the
  one rule of units (§ Readouts and text).
- **On the line** (`line_readouts: all`): every reading that can be read joins the line in its list's order, after
  the state and the level, each a " · " segment ("On · 70 % · 12 W · 0.4 kWh"). The line is the tile's one unwrapped
  line, fitted as it always was: the last segment gives way first, a reading whole or not at all, a word never cut. A
  reading that cannot be read is left out; a tile that cannot be read says its word alone.
- **At the row's end** (`readouts_layout: end`, a compact tile): the readings stand as columns at the row's end, each
  a foot's xs readout (11/600 label over its 16/20 figure, 40 tall in the row's 44), set to the right, 16 apart and
  16 from the words (the row's 12 and 4 more), before a rocker's plate where it has one. Each column is as wide as
  its label or its figure, measured; as many stand as hold whole while the words keep theirs (the name's 96 or less,
  the state line whole), from the first, and the rest join the line. Under the width of one column the tile is the
  line's. Out of reach the columns keep their places, each figure a dash.
- **The editors** list a tile's readouts item by item (the rows editor; a group's or a room's tile, Home Assistant's
  list of objects in its form) and offer over them the layout on a compact tile and the line's choice on a small tile
  with two or more, never at the end, where the line says what the columns leave.

## A row of one line (1.27, Discussion #262)

A compact tile can be its own slider and end in small rounds (asked by @frankchief123, whose dashboard lives on a
phone): a room on a few lines that still sets every level and runs every control. Bubble Card's rows are the idea;
the tile is the house's own compact tile, its height its config's (76, 88 with two name lines, 84 inside a card or in
the Template card's card look), and nothing of it changes without the keys.

- **Its own slider** (`slider`): the house's Fill at a row's height. The tile's ruler covers it, first of its parts,
  and its circle, its words and its readouts stand over it and take no press: a drag is the ruler's (relative, never a
  jump on grab; slower away from its axis; a finger that sets off across it is the page's scroll; hold to slide
  holds), a still press the tile's tap (its toggle) and one of 500 ms its hold (the details). Its line says the figure
  under the finger as it moves, and the choice until the entity reports it; where the whole line does not hold, its
  state gives way and the figure stays. Asleep, the tile is its plain self and a drag wakes it at the level (a lamp, a
  fan; a player's volume waits for the player). Only what is set to a level slides (`ruled`: a light that dims, a
  cover with a position, a fan's speed, a player's volume, a number); a rocker's tile switches and nothing more. Never
  the house's slider style alone: every compact tile of every house would change.
- **The Fill's look** (the owner's review of 1.27: one colour in two strengths, after Google Home's tiles rather than
  a bar laid on a card), the same on a large tile asked for the Fill:
  - **Lit**, the tile is its tone's wash, two fifths of its fill over the card (four fifths on a solid palette, so the
    fill's words read on it too: every palette's words clear 4.5 on both), with the lit tile's words, its state line
    at 80 % and its hairline; the level is the tone's whole fill from the tile's start. At 100 % the tile is the plain
    lit tile, so a group that mixes sliders and plain tiles reads as one family. A lamp shown in its own colour
    (`light_colors`) washes and fills in its bulb's.
  - **Its end** is round at the tile's own corners (16; a card's tile 12, the Template card's card look 20), so the
    level reads as a shape in the tile, never a cut, and no line stands on it; read by its edges (E-ink), the end is
    the edge's line. The tile's hairline is drawn over the level, round the whole tile.
  - **Under the finger** a handle holds the end: a 4 × 32 pill in the tone's ink 8 inside it, in the middle of the
    tile, growing from its middle as the finger moves (120 ms) and over hold to slide's wait; at rest it is not there,
    so nothing stands in the words.
  - **Awake and not lit** (a number, a paused player's volume) **or quiet** (a muted player's), the level is the words'
    ink at 6 % on the tile's ground: what is not on says no colour.
- **The circle** is the lit tile's (the card's disc and the tone's ink) and the resting one's elsewhere; inside a card
  the wash is over the page's fill, as an inner tile's ground at rest.
- **Rounds at its end** (`quick_actions`): 44 rounds 8 apart and 12 after the words, as a room's row ends in its quick
  actions, above the band and the tile's press (a press on one is its own; the tile under it does not give). As many
  stand as hold beside the name, all of a short one and 96 of a long one (a row's rule beside its quick actions), and
  a slider's figure at its widest, which the line gives way to and never cuts; never by what the line says now, so a
  blind's stop never comes and goes as it travels. The last give way first, and a kind's own set gives way whole: a
  phone's column holds a blind's open, stop and close, two a row hold none. The circle stays, so a group's names keep
  one column.
- **A kind's own controls** by one word (`controls`), each a plain round of its glyph: a blind's or a valve's open,
  stop and close (stop steps aside first, as on the Cover card; then the set); a player's play or pause and next; a
  robot's or a mower's start or pause and its dock. A light has none: its tile is its switch and its slider. An
  entity's round is a room's quick action: lit in its tone with a ring of its level, its tap what it stands for (a
  scene, a script, a button; a select steps to its next option), its hold its details, its own name, icon, colour,
  state (beside its glyph: the tile keeps its height) and actions.
- **A round is quiet until a finger needs it**: at rest a disc of an ink at 10 % on whatever passes under it (the
  level, the wash, the tile's ground, the page's fill out of reach), one step off any ground in light and dark, never
  a slab on it nor a hole in it, and no hairline: on a lit tile the tone's ink (the fill's on a solid palette), a
  deeper step of the tile's own colour with its glyph in the lit words' ink; elsewhere the words' ink. Under the
  finger 20 %. A round with nothing to do now (a blind all the way open cannot open) keeps its place and its disc, its
  glyph at two fifths of the ink, and takes no tap. A round that is on is lit in its own tone, closed by its tone's
  hairline.
- **Out of reach** the tile keeps its anatomy: the band takes nothing, its tap opens the details, its own controls are
  dashed in their places; another entity's round stays live, its quiet disc on the off skin.
- **The editors** offer the switch only where it can act (a compact tile whose entity is set to a level, without a
  rocker) and the rounds as the rows editor every card with quick actions has, "Acts on" its own controls or an
  entity; a group says the slider for its tiles and each tile its own (empty: the group's), each tile its rounds in
  Home Assistant's list of objects. The Template card's compact tile takes both; a Room card's tiles take the slider
  (two a row inside a card, a round never holds beside a name).
- **Its chunk is its own** (`tile-line`: the band, the controls, the sheet), fetched by the first tile asked for
  either; the tile card, which every page carries, only asks it what to draw.

## A number's − and + on its tile (1.27, #297)

A tile of a number or a helper may take the Entities row's stepper (`show_stepper`, asked by @SentinelXS): the
house's pill, "− 21.5 °C +", its halves at 44 and its figure between them in the room laid out for it. Off until
asked; the tile keeps its height (168, 76, 108), its own tap and its hold.

- **A large tile** ends its head with the pill, where a light's switch stands, and keeps its ruler at its foot: the
  figure between the halves where the head holds them beside the circle, its line then the room, the figure said
  once; else the halves alone (a tile of 172), the figure on its line as before; under 172 the halves across the
  head, the circle giving way. From 172 a large tile keeps its circle: a grid of large tiles reads by them.
- **A compact tile** ends its row with it, as a row ends in its control: the figure between the halves where the row
  holds them beside the name (all of a short one, 96 of a long one), the circle giving its room to the name before
  the figure leaves the halves (the rows' rule: what ends a row is never cut, the circles give way first); else the
  halves alone and the figure on the line, where the name and the line's figure at its widest hold beside them; else
  none, the tile as it was: two a row on a phone hold no control beside a name.
- **A mini tile** draws the halves in its circle's place, across its width, its sides giving way from 12 to 8, from
  104 wide; three a row on a phone of 360 are 98 each and stay as they were. Its figure stays on its line.
- **One layout a group:** the form is decided by the tile's width and by the names and every figure (their ranges'
  ends) of the card's stepped tiles together, never by the figure one shows now: a step moves nothing, a group's
  pills are one width in one column, and its names keep one column too.
- **A step** is the entity's own, shown at once and sent once the taps stop (650 ms: one call for a burst, one for a
  half held down). The figure is written as the tile writes it ("−3 dB", a plus on a signed range). A press on the
  pill is its own, on a half or on the figure between them: never the tile's tap, and the tile does not give under
  it.
- **With its slider:** the ruler at a large tile's foot and a compact tile's own band (`slider`) set the same level
  as the pill (`settingOf`): the knob travels to a step, the figure follows a drag under the finger, and each counts
  on from the other's choice. On a tile that is its own slider the pill is the rounds' quiet disc, an ink at 10 % on
  whatever passes under it, its figure in the words' ink; rounds at its end stand before it where the row holds both.
- **Lit** (past a threshold) the pill is the card's plain disc on the fill, as a lit card's stepper is. **Out of
  reach** it keeps its place, its halves disabled and its figure a dash, and the tile's tap opens its details.
- **The editors** offer the switch for a number or a helper alone: the tile's, the group's where it holds one, and
  each tile's own say (empty: the group's); never a room's tiles, two a row inside a card.
- **Paid for where asked:** the numbers' chunk draws it (`number-controls`), the tile's first frame waiting for it;
  the tile card, which every page carries, only asks it what to draw.

## Vehicle (1.13)

The Vehicle card (#84) is an electric car on the charge cards' anatomy: the head, the battery on the car charger's ruler,
the line under it, a row of rounds, rows and the tyres. Nothing in it is a new idiom but the car from above (the tyres'
panel) and the controls' row (the map's zone columns as buttons: a circle and its word under it).

- **Who plays what** (`vehicle/roles.ts`): the appliances' and the printer's rule. A role is known by the integration's
  own translation key (Tesla Fleet, Teslemetry and Tessie share one table; Renault, Volvo, Škoda; Kia's and Hyundai's
  kia_uvo, MySkoda, Polestar), then by a key it holds as a second choice (Tessie's usable charge, an estimated range
  beside the rated one, a lock's sensor beside the lock), then by the end of its id without the device's name (MG,
  Volkswagen's two and BMW's CarData name their entities in English), then by what it is (a battery by its class and
  percent, a plug, a lock, a climate, a tracker, an update). The integration's own plays a role over a helper attached
  to its device; `roles` wins, and `scan: false` keeps those alone. **Never a role**: what wakes, sounds, flashes or
  lends the car, opens a garage, starts its engine or drives it keyless, forces a report (it drains the 12 V battery),
  the route's tracker, a charge cable's latch (never the car's lock), a cabin's overheat guard (never its climate), a
  12 V battery or a fuel level that wears the battery's class. A car's doors, its windows and its tyres' warnings are
  gathered, each by its wheel.
- **What it does** (`vehicle/state.ts`) folds every integration's charging words into the card's few — charging,
  complete, stopped (the cable in, no charge), waiting (for its time, starting), unplugged, error, and idle (not
  charging, nothing said of the cable: its plug sensor says the rest) — a charge plugged in at its limit being complete.
  The car drives in a gear other than park, at a speed or by its motion sensor; sleeps where its state says so (Tesla's
  connectivity off, Volvo's power saving, MG's "likely asleep"); is out of reach where its battery, range, lock, place
  and charge all are.
- **The head**: the car's glyph in its circle (the badge's tone while it charges or drives, neutral at rest; the dashed
  ring out of reach), or its picture in the circle's place (64 × 44, the whole car, `image_position: head`); its name;
  the line — its address where it is away and its integration says one, else the place where no row says it — and
  "Updated 2 h ago" once its last report is older than `stale_after` (30 min), in the secondary ink: never an alarm. The
  badge says what it does: "Charging · 7.2 kW", "Driving · 64 km/h", "Charged" (the success's), "Plugged in", "Parked",
  "Asleep", "Unavailable". The badge outranks an address (`badgeFirst`): one that would take its room gives way to the
  place's word, then the time alone.
- **The battery** is the car charger's (`valueRow` and `markedRuler`): "Battery 64 %" at l, "Range 312 km" at s on its
  baseline (stacked where the column cannot hold both), the read-only ruler with the charge limit marked and named
  ("Limit"), in the card's colour, the warning's while the range is low. `reading_style: ring` (1.26's `hero: ring`) is
  the appliances' gauge in the ruler's room (R 60 at a 360 column, from the column; R 88 and 208 tall until 1.27), the
  charge in its disc, the range under it, the limit a dot outside the ring (§ A reading as a bar: the car's looks). The
  battery is a button of its own (its details; `hero_tap_action`, `hero_hold_action`).
- **The line under it** (13/500, one line, its parts fitted, a short form before a part goes) says the most pressing:
  why charging failed (warning); while charging, when it will be at its limit — the clock time, its day when another,
  how long from now and how fast its range grows ("80 % at 22:59 · 1 h 12 min left · +46 km/h"), "Full at" where the
  limit is 100 %; a low range (warning); a window, a door, the boot or the front boot left open (warning: a round may
  have given way); its limit reached (success); waiting to charge; plugged in, not charging; a cabin too cold (5 °C,
  41 °F) or too hot (35 °C, 95 °F) while the climate is off (the cool's and the heat's ink); unplugged and its limit;
  else its limit.
- **The controls**: the lock, the climate, the charge, the boot, the windows, the front boot, sentry (the doors and the
  port on request), each a 44 circle and its word under it (12/500, 4 between), the two one button. Equal cells that
  touch, at least 56 each, a word keeping 2 of its cell clear: as many a row as the column holds with every word at
  its widest (a state that changes never moves the row) — five at a 392 card in English, four at 360 — the car's own in
  one row, those that do not hold it giving way in their order, the card's own list in rows as even as they come (nine
  are five and four, the shorter centred). The circle in its state's tone (the lock locked in the card's colour,
  unlocked in the warning's; the climate in the heat's or the cool's while it runs; charging in the card's colour,
  charged in the success's; an opening open in the warning's; sentry on in the armed's); the word its state — "Locked",
  "21 °C", "Charging", "Off" — but an opening's, which is its name while shut ("Boot", "Windows") and "Open" (warning)
  while open, so a row never says "Closed" five times; the climate off on a cold cabin says the cabin's temperature in
  the cool's ink. A tap acts on the car where its integration lets a card (a lock, a climate, a switch, a cover, a
  button), asking first in Home Assistant's dialog where it matters — unlocking, opening or closing the boot, opening
  the front boot, venting or closing the windows, stopping a charge, turning sentry off — and `confirm` asks for any;
  a lock or a switch moves under the finger; what it cannot act on opens its details. The charge cannot start
  unplugged: the round is still, its title saying why. Hold: its details. Out of reach: the dashed circle and "—",
  disabled.
- **The rows**: compact rows (48: the 40 circle, the name 15/600, the value 16/600 at the end); their circles give way
  together, then every value goes under its name in the row's 48. Location (the place's word), odometer (whole,
  grouped, in the range's unit), inside, outside, charging power and rate, the limit, the time to full, the software,
  the speed, the fuel, or any entity — each named, glyphed, coloured and given its actions in the rows editor.
- **The tyres**: a soft panel (96, radius 16, the inset's fill) with the car from above in its middle (40 × 72, the
  set's stroke; a wheel with a warning in the warning's ink) and each pressure by its wheel (16/600, the unit 12/500; a
  bar's one decimal, psi's and kPa's none), low ones in the warning's ink; where only a warning is read, "OK" or "Low";
  where the column cannot hold a pressure beside the car, the car gives way.
- **Compact**: the head (its range leading the line), the battery as a 12 bar with its limit a 2 px mark and its
  percentage at the end (in a room as wide as "100 %"), the line, the rounds without their words. **Mini** (76): the
  car's circle ringed by its charge (the printer's ring, the card's colour, the warning's when low), its name over its
  charge, its range, what it does and where (the line's trailing parts give way first), and its first control's round,
  which gives way where the words would have less than 96; the strip is the card's button.
- **Glyphs** (`vehicle/glyphs.ts`, added as the chunk lands): the boot and the front boot (the car's side, its nose to
  the left, the end solid while shut, its lid up while open), a car's door and window (shut and open), the charge port,
  the odometer, a tyre.
- **Heights** by the config alone (`vehicle-family.ts`): full 460 (its picture over the battery 176 more, a ring 68
  more, its tyres 112 more, a row 48, the card's own controls 76 a row more; a liquid as the ruler, a mini map 176
  more), compact 200, mini 76. A car out of reach keeps every part.
- Its chunk is its own (`vehicle`): every page carries only its tag and height. Its editor went with the forms in 1.25
  (`vehicle-editor.ts`, fetched the first time a card is edited), so a dashboard never loads it.

### A car that burns fuel (1.22, #207)

A petrol or diesel car is the same card with its tank where the battery is: nothing new in the anatomy, one new idiom
(the strip's ring in two halves) and two glyphs.

- **What it runs on** (`energy`, `state.ts` `energyOf`): `auto` draws a tank where the car has one (a level, a range on
  it, its litres) and no battery the card reads, else the battery — so every car drawn before 1.22, a plug-in hybrid's
  battery among them, draws as it did; `electric`, `fuel` and `hybrid` say it outright. A lone tank and a battery are
  the same height; a hybrid's second gauge is declared by its config (16 + 140 on the whole card, 8 + 20 on the
  compact), never by what the car has.
- **Who plays the tank** (`roles.ts`): `fuel` (its level), `fuel_range`, `fuel_volume` (litres, gallons), `fuel_low`
  (its warning), `adblue` (a level, how far it lasts, or a warning), `oil` (a level or a life, or a warning), `service`
  (how far to it, or a warning's words) and `service_time` (days, or its date) — in the words of the integrations the
  card already reads (their nulls became roles: Renault's fuel autonomy and quantity, Volvo's tank, Kia's fuel range
  and low warning, MySkoda's combustion and AdBlue ranges, MG's fuel level that wears the battery's class, Volkswagen's
  two) and of Toyota's, Ford's, Mercedes-Benz's, Stellantis's and Volvo's own from HACS, whose keys the card knows only
  in part (`PARTIAL`: their other entities are read by the ends of their ids, as before). A tank's ends of ids come
  before the range's, which a fuel range shares. Never the car's battery: a 12 V battery that wears the battery's class
  (Ford's and Stellantis's on a car that burns fuel); a plug-in Toyota's usable charge plays over the one it reports;
  an inspection plays the service over the oil's, a service's warning second to its distance; an engine's hours to a
  service are never its days.
- **The tank** is the battery's hero (`valueRow` and `markedRuler`): "Fuel 62 %", its range at s ("Range 418 km": its
  own on the tank, a lone tank's the car's whole range where it says no other), no mark. Its tone is the gas tone (a
  lone tank's the card's colour where the card names one), the warning's when low — its own warning on, else under
  `low_range`, else at 15 % — the range in the warning's ink with it. A car that says only its litres (Renault, Volvo)
  fills the ruler from `tank_size`; without it the litres are the figure ("29 L"), the ruler still. A ring draws the
  tank in the appliances' gauge.
- **The line** puts a tank's calls after a charge's and before what stands open: low fuel; AdBlue low (15 %, or
  1,000 km; "AdBlue low · 850 km", its figure giving way first); "Check the oil" (its warning, or 15 %); "Service due"
  (no distance or no day left, or its warning) — each in the warning's ink. At rest it says what is in the tank and
  when the service is ("29 L in the tank · Service in 4,200 km"), each giving way from the end ("29 L" its short form).
- **A front boot over an engine is a bonnet**: its round and the line say "Bonnet" and "Bonnet open" on a car that
  burns fuel, a hybrid's too.
- **A plug-in hybrid** (`energy: hybrid`): the battery's hero as an electric car's (its limit marked, its electric
  range), 16 under it the tank's (its range on fuel); one line, the charge's first. A hybrid's battery running down is
  no warning: its tank takes over. Its two gauges take one look, each in its room (1.27: two rings one over the other,
  as two rings would not hold side by side on a phone's half column). **Compact**: two bars 8 apart, each led by its 20 glyph (the battery, the pump)
  in the secondary ink; the head leads with how far both take it (their ranges added). **The strip**: its ring in two
  halves, each 2 px on the strip's r 26.5, filled from the foot up, 8° clear of the other at the foot and the head — the
  battery's on the left (the line's first figure), the tank's on the right — then "64 % · Fuel 54 % · 558 km".
- **Rows**: `fuel_range`, `fuel_volume` ("In the tank 38 L"), `adblue` ("850 km", "Low"), `oil` ("70 %", "OK",
  "Check"), `service` ("4,200 km · 63 d", "Due"), each in the warning's tone when it calls; the `fuel` row wears the
  pump where the card draws a tank (the drop it wore before, elsewhere).
- **Glyphs** (`vehicle/glyphs.ts`): the pump (its column on its foot, its display, its hose looped down, the nozzle hung
  at its top) and the oil can (its body, its cap, its spout raised, a drop under it: the dashboard's oil light); the
  service is the set's wrench, AdBlue its drop.

### Its own controls, tyres, badge, small icons and picture (1.25, #248, #251, #254)

Asked by @SentinelXS for a GWM car: nothing new in the anatomy but a line of small rounds at the foot and an engine
glyph; every addition is off until a config asks for it.

- **The engine** (`roles: engine`, a switch or a button): never found (the `NEVER` list keeps an engine's start and
  stop out of discovery), named by hand. A control of its own after the lock, the set's new glyph (the dashboard's
  engine light: its block, its cap on its stem, its intake, its manifold; 24 grid, 1.75 stroke). A switch says "Off"
  or "Running" (lit in the card's colour) and asks before it starts and before it stops ("Start the engine?", "Stop the
  engine?"); a button says its name and asks before it starts. Its `confirm: false` says never.
- **An entity among the controls** (`controls: [{ entity }]`): the car's own cell — its round and its word under it —
  drawn by the rounds' engine (`roundOf`): its name the word (cut to an ellipsis, as a name may be), its glyph, lit in
  its tone or its colour while on, the dashed circle out of reach; a tap on and off where its kind takes one (as a
  room's quick action: a switch, a script, a scene, a button), else its details; `confirm: true` asks before the tap
  acts. Its name never widens the row: the cells are laid out by the car's own words, and it counts as a cell where
  they give way and wrap. The editor's picker offers it as "Entity", its form the entity's own.
- **The tyres**: all four in one count of decimals (`tyre_decimals`; else their sensors' display precision; else one
  under 10, none above: 2.0 bar, 36 psi), the car from above giving way by the widest figure they run to in their unit
  (whatever they read now), then each unit under its figure where two columns would not hold it beside (half a
  section: the row's 36 holds the figure's 20 and the unit's 16). A tyre is low where the integration's warning says
  so, or under `tyre_low` (a figure in the tyres' unit, an entity in its own unit of pressure, converted, or a template
  read once answered): its figure and its wheel in the warning's ink, and the line says "Low tyre pressure" ("Tyres"
  where it would not hold) between a service due and what stands open. The integration's own warning is said on the
  line whether the tyres are drawn or not.
- **The badge** (`badge`): words, an entity's state or a template in place of what the car is doing, in the head
  (stepping into its line where it would not hold, as a person's own badge does) and on the strip's line; none while
  its template is asked, the car's own where the answer is empty, "Unavailable" first.
- **Small icons at the foot** (`quick_actions`): a room's rounds across the column (`roundsAcross`; the owner's review
  of 1.25: a row fills its width, no word against an edge), as many as one line holds by the list and the width alone,
  those that do not giving way from the end. Each an entity's 44 round **in the middle of its share of the line**, as
  the controls over them stand. Asked for their states (`show_quick_states`, a round's own `show_state`), **every cell
  is a key** — the rounds' key, 64 tall, its words under its glyph — 8 from the next, the first and the last flush
  with the column's edges, 64 wide at the least (352 holds four of 82, a phone's 320 four of 74, 226 three of 70),
  its words down the keys' ladder (§ Rounds); `quick_state_position: beside` draws pills as tall as a round, 96 at
  the least, glyph and words in their middle. A round that says none among them is a key with its glyph alone, **in
  the key's middle** (never over an empty foot); and the keys are for a line that draws one that says its state: where
  the first to ask stands past the keys the line holds, the line is rounds in their shares, as many as it holds. 16
  under what they follow, in the whole card and the compact one; the line is declared by the config (44, 64 with
  states under), kept while none of them can be drawn.
- **The picture at its own size** (`image_size`): a share of the card's width (`50%`, its plate 2:1 that wide,
  centred) or a height (`120px`, the plate that tall across the column, the whole car inside it); the plate's height
  is on the 4 grid at every width, the card's height following it. `show_head: false` and `show_hero: false` hide the
  head and the battery: the first part then stands at the card's padding, and the line, with no battery over it, 16
  under what it follows; with every part hidden the card is the picture alone, and the picture its button (the head's
  tap, hold and double tap).
- **Roles as a map** (`roles: { fuel: sensor.x }`) read as the list they mean, in the card and in its editor.

### A liquid, a mini map and its parts in an order of its own (1.26, #256, #266)

Asked by @SentinelXS. Three looks on one card, each off until a config asks: the card of 1.25 draws as it did.

- **The battery or the tank as a liquid** (`reading_style: liquid`, 1.26's `hero: liquid`): the gauges' water (§ Charts: the liquid) in the marked
  ruler's room, so the card keeps its height — the value row as it was (the figure and its unit, the range at its
  side), 12 under it the band, 64 tall across the column, the drawing alone (`bare`: the row says the figure), in the
  water's own corners (16; 12 in a column under 168). Its tone is the ruler's: the card's colour for the battery, the
  gas tone for a tank, the warning's while it runs low (the water, the range's figure and the line together), the grey
  empty band out of reach or without a level. A hybrid draws both as liquids.
  - **Bubbles while the battery charges**: the tank's quicker waves and its bubbles, as many and as fast as it fills —
    what is left to its limit over the time the car says it takes, a home charger's pace (10 % an hour) where it says
    none, twice the bubbles from 30 % an hour (a fast charger). None at rest, none on a tank, none where motion is off
    (the house's, the card's `animate: false`, the system's): the water then rests on its first frame, still a wave.
  - **The charge limit** is a hairline across the band at its level (1 px, the text's ink at 32 %), no word: the line
    under the band says "Limit 80 %". A limit of 100 % is the brim itself and has none; `show_limit: false` hides it.
- **The mini map** (`map`): Home Assistant's own map card on the picture's plate (`map_size`, the grammar of
  `image_size`: 2:1 across the column, a share of it, or a height; 128 at least where it names none, so its marker
  stands clear of the pill in a narrow column), radius 16, the inset's fill under it. Home Assistant's card is drawn
  square in the plate's corners (its hairline, its corners and its shadow are not drawn there: the plate clips it),
  made once the plate has a box and fitted again as its size settles, by the Map card's own controller
  (`shared/ha-map.ts`, a chunk both fetch as they first draw a map). It is fitted to its trackers, at `map_zoom` where
  the card names one, with the trail of `hours_to_show`, in the card's own mode or the one it asks for (`map_theme`).
  Nothing is geocoded and no key is asked: the car's position never leaves the house.
  - **Where it is**: a pill over the plate's foot, 8 from its start and its foot and ending at the latest 8 short of
    Home Assistant's folded attribution (its 24 "i", 10 from the plate's end: the plate's width less 50, map drawn or
    not), 28 tall, the card's fill with its hairline, 13/600, the set's pin at 16 in the accent, 12 a side, inside a
    button 44 tall that opens the tracker's details. It says the car's address away from home where its integration
    gives one, else its tracker's place in
    Home Assistant's words ("Home", a zone's name, "Away", "Unavailable"), the dash where it has no tracker. Never cut:
    an address gives its trailing parts up whole, at its commas ("14 Station Road" of "…, Cambridge CB1 2JB"), then
    gives way to the place's word, then the pill is its pin alone; a reader always hears it whole. The head's line no
    longer says where the car is while the pill does. `show_address: false` hides the pill.
  - **Still** (`map_interactive: false`): no finger moves the map, and the plate is one button that opens the tracker
    (the way out of a map that holds a phone's scroll), the pill raised over it.
  - **Home Assistant's own keys** on the plate, as its map card draws them (2026.11: MapLibre's zoom keys 10 in from
    the top left, its card's fit key under them, the tiles' attribution folded to its "i" 10 in from the bottom right):
    the fit key is never drawn (the map fits itself to its trackers; with it goes the grouping key two trackers bring),
    the zoom keys only where a finger moves the map, and the attribution always, where Home Assistant puts it: nothing
    of ours moves its furniture onto the marker it keeps in the middle. Open (for some seconds as the map loads, or
    after a tap on its "i"), the attribution's strip of words reaches left along the plate's foot and may meet the end
    of a long pill: Home Assistant's transient, left be. One sheet of ours in the map card's root and its map's,
    nothing else of Home Assistant's touched; the Map card asks none.
  - **Nothing to draw** (no tracker, out of reach, no coordinates, no card helpers): the plate keeps its size with the
    set's map glyph at 32 in the secondary ink, the pill saying the state.
  - It stands after the tyres and before the small icons; `sections` puts it anywhere, the picture's place among them.
    The whole card alone, as the picture.
- **The parts in an order of its own** (`sections`): `head`, `image`, `map`, `hero`, `controls`, `rows`, `tyres`,
  `quick_actions`. Those named are drawn, in that order, each once; a part left out is not drawn; a name the card does
  not know is dropped; none named (an empty list names none), all of them as they stand: the order of 1.25, the map
  before the small icons. The status line is the battery's: it travels with `hero`, 8 under it, or stands alone in its
  place where the battery is hidden. A `show_…: false` still hides a part the list names; naming the tyres asks for
  them. Every part stands 16 under the one before and the first at the card's padding — a head that is not first as
  any part — so the height is the parts' own, whatever their order (`vehicleSections`, one rule for the card and its
  declared height). The compact card draws its own parts of the list (the head, the battery, the controls, the small
  icons); the strip has none. With no head, the picture is still the card's button; a map first with no head opens the
  card on its plate. In the editor the list offers the parts the card can draw and shows today's order until one is
  chosen; a part's own switch is shown while no list is set, and while it is off.

## Drive pad (1.20, #178)

A robot that can be driven by hand gains a Drive command on the Vacuum card (`show_drive`; idea by @maxhayim), and
driving it is **a mode of the card, never a taller card**: the battery and the suction give the pad their room and
come back with Done. The owner gave his OK up front, without a design page; its decisions: the remote's ring for the
pad (one drawing for both cards), the mode at the card's own size, Stop in the middle, no power switch (Start and
Return to dock are in the row), the compact card's pad in a sheet.

- **The command.** Drive is the row's last cell (the set's four-way arrow, brought by the card's chunk); in a compact
  card it stands second, after Start, so half a section's two cells keep it. It is drawn only where the card knows how
  the robot is driven (its integration's actions, or the config's own `drive`), and stays, disabled in its row's
  skin, while the robot is out of reach: a robot found drivable once keeps its command for the page's life, so the
  row keeps its cells. While driving it reads Done (the check) and is the row's one filled cell: Start goes quiet.
- **The mode.** The battery (96 under its 16) and the suction (72 with one row of chips) stay in the card, hidden,
  for the room they take; the commands step under them (`order`: the same buttons, Done where Drive was tapped); the
  pad lies over the two, 16 under what precedes it as their labels are (`.vc-body`). The card is as tall as it was
  whatever the column, the language or the robot's speeds do, by construction. A row of five commands that a narrow
  column cannot hold on one line is three and two, the shorter row's cells sharing the column on the gap both rows
  land on. A robot sent to work or home (Start, Pause, Stop, Return to dock) is driven no more: remote control ends
  first, then the command goes; Locate leaves the mode alone.
- **The ring** is the TV remote's (`shared/ring.ts`, a chunk both fetch): a disc of the inset ground, four chevrons
  at 44 targets 28 inside its edge, the pressed arrow's quadrant in the accent's fill (180 ms after a tap, as long as
  it is held), and a middle key of the card's colour on its hairline with its lift. The remote writes OK in it; the
  pad draws the stop glyph. It is 176 with a 64 middle; where the room or the column holds less, the largest on the 4
  grid down to 144, its middle the ring less 112 held between 44 and 64, so no arrow's target is laid under it
  (`ringMiddle`). In a 360 column with one row of chips the room is 184: the ring stands 20 under the head and 20
  over the commands.
- **No room, or asked: the sheet.** A card that draws no battery or no suction (one alone leaves 96 or 72), a
  column under 144 of content and the compact card have no room for the ring: the pad opens in the house's bottom
  sheet, as it does where the card asks (`drive_style: sheet`): the robot's name, the 176 ring 16 under the head,
  "Hold an arrow to keep moving" 16 under the ring (13/500 in the secondary ink, centred, on two balanced lines
  where a language or a narrow sheet needs them: prose, never cut), and a quiet Done 24 under it across the sheet.
  Escape, the scrim and Done close it; it leaves in 200 ms and the card is at rest behind it.
- **A press.** A tap is one step. An arrow held 400 ms repeats every 400 ms, never before Home Assistant has
  answered the last move, and stops the robot as it is let go (a move that goes nowhere), so the robot stops under
  the finger and not a step later; Stop sends the same. The arrow keeps its pointer wherever the finger slides
  (`touch-action: none`: a held arrow never scrolls the page). The pad takes the focus as it comes, on Stop, so the
  keyboard drives from the first key: its arrows hold as fingers do, Enter and Space on an arrow are one step, on
  Stop they stop the robot, and Escape is Done, the focus back on Drive.
- **What ends it**, each telling the robot once: Done; ten seconds without a press (the clock stands while an arrow
  is held); the card off the page; the page hidden; the robot out of reach; a call refused, which leaves the head in
  the warning tone for three seconds while Home Assistant's own toast says what was refused.
- **Motion.** The pad comes in over 220 ms (opacity, a scale from 0.94); none with reduced motion, the system's or
  the person's. The sheet moves as every sheet.
- **The editor** folds the pad's fields under "Drive pad": the Drive command's switch where the robot can be driven,
  else a line in its place saying why ("This robot's integration has no remote control in Home Assistant"); the
  speed and where the pad opens once it is on (the second never on a compact card); the robot to drive where it is
  another; the robot's own calls, as YAML. While the Drive command is asked of a robot no way is known for
  (`show_drive: true` on a robot whose integration cannot be driven), the line under the robot to drive says so and
  the way round it: the same robot through an integration that can, picked there (a Roborock on Xiaomi Home: Xiaomi
  Miot Auto beside it; 1.26, by @maxhayim). It shows in that case only.
- **Guards.** `drive.test.ts` holds each integration's calls to their exact data and the config's own profile to
  numbers only; `drive/session.test.ts` the mode's life on a clock (a tap, a hold, each way out);
  `drive-card.test.ts` the card (its cells, its parts kept, the calls in order, the sheet, the editor); the
  playground's `vacuum` sheet draws the mode held (`_drive`) and the sheet docked (`_sheet`), and
  `interactions-vacuum.mjs` drives it in a browser: the card's height before and in the mode, a held arrow, Done.

## A card's parts in its own order, its own keys and small icons (1.27, #284)

Asked by @SentinelXS: the Vehicle card's three options on every card of one device. Each is off until a config writes
it, and the card without them is the card of 1.26 to the pixel. One engine for all of them: what every page carries
(`shared/parts.ts`: the parts a config draws, what they add to its height, from the config alone), what draws the keys
and the rounds (`shared/buttons.ts`, with the rounds' chunk, fetched by the first card that names one) and their
editor (`shared/parts-editor.ts`, with the forms).

- **The parts** (`sections`): the card's parts as a list, drawn in its order, each once; a part left out is not drawn,
  a name the card does not know is dropped, an empty list names none. A `show_…: false` still hides a part the list
  names. Every part stands 16 under the one before and the first at the card's padding, whatever it holds over its own
  top (a label, a row of chips: the card's own rule says it), a head that is not first 16 under what it follows as any
  part (`is-ordered`, `orderedStyles`): the height is the parts' own sum in any order (`partsHeight`), a head left
  with nothing in it adding nothing. In the editor the list is dragged into order and offers the parts the card can
  draw for its config, today's order shown until one is chosen; a part's own switch steps aside while the list is
  set, and stays while it is off.
- **The keys** (`buttons`): under the card's commands, the Vehicle card's control cell — a 44 round and its name 4
  under it in 12/500, equal cells across the column, touching, rows as even as they come and the shorter last row
  centred (`keysRow`; the Vehicle card's controls are this drawing). An entity's key is drawn as every round is: lit in
  its tone or its colour while on, the dashed circle out of reach, a tap that presses a button, runs a script or a
  scene and switches what switches, else its details; `confirm: true` asks first. An action's key (no entity) is never
  lit: its colour is its glyph's at rest, its tap and hold its own. The name is a person's own text: it ends in an
  ellipsis where its cell is narrower, never widening a cell (five a row at a 360 column, 64 tall, 12 between rows).
- **The small icons** (`quick_actions`): the Vehicle card's line of rounds across the column (`roundsAcross`), 16 under
  what they follow, 44 tall or 64 with their states under them, lit by their state; a tap switches what is safe to
  switch (a round's own rule, a lock asking before it unlocks), a hold opens the details.
- **Vacuum**: `head`, `map`, `presets`, `readouts`, `battery`, `controls`, `buttons`, `suction`, `rows`,
  `quick_actions`, `drive`; the compact card's are its head, its commands, the keys and the small icons. The battery, the
  commands, the keys and the suction that follow one another are the robot's body (`.vc-body`): the Drive command's pad
  takes the room of the battery and the suction of the body its commands stand in, the commands and the keys stepping
  under it, else opens in its sheet. **`drive` named is the pad in a place of its own**: the ring at the column's
  width (176 at most, 192 with its 16), at rest, the focus never taken: its first press starts remote control and is
  one step once the robot has answered, and ten seconds after the last it rests again; still while the robot is out of
  reach; in a column too narrow for its 144 the Drive command across it opens the sheet. The Drive command leaves the
  row: the pad is there.
- **Lock**: `head`, `controls` (the slide), `open` (the latch's Open door, where the lock has one), `buttons`, `rows`,
  `quick_actions`. **Alarm**: `head`, `modes` (their label and tiles, the compact card's chips), `buttons`, `rows`,
  `quick_actions`. The keypad is a sheet, never a part.
- **Thermostat**: `head`, `target` (the dial; the value row over its ruler; the compact card's readout), `readouts`,
  `modes` (their label and tiles, icons or chips), `presets`, `fan`, `buttons`, `rows`, `quick_actions`, on every
  layout.
- **Cover**: `head`, `position` (its ruler with the tilt beside it where the side column holds it; the horizontal
  card's row, 24 under what it follows for its knob), `controls` (the commands), `position_presets`, `tilt` (its own
  row: on a cover with no position, under the horizontal card's commands, where the side column cannot hold it),
  `tilt_presets`, `favorites`, `buttons`, `rows`, `quick_actions`; a cover with no position stands its tilt over its
  commands where its config names no order. The tilt left out goes from beside the position too; its presets still set
  it, and away from its row they stand under their label. The compact card: its head, its commands, the keys and the
  small icons.
- **Fan**: `head`, `speed` (the figure and its stepper over the ruler; the compact card's ruler), `oscillation`,
  `direction`, `presets`, `buttons`, `rows`, `quick_actions`. The oscillation and the direction that follow one
  another are one list, as they always were (`joinedRows`); apart, each a list of its own. The compact card: its head,
  its speed, the keys and the small icons.
- **Light**: `head`, `brightness` (the level and its stepper over the ruler; the compact card's ruler, the 16 over it
  its own, #295), `color` (the temperature's ruler or the hue's), `colors` (the quick colours: a row of rounds of their
  own without the ruler, 16 under what they follow), `buttons`, `rows`, `quick_actions`. Shown while on (`when_on`),
  each run of the brightness, the colour and the quick colours that follow one another folds where it stands; a fold
  that starts the card lets the part under it stand at the card's padding while it is closed, easing down as it opens. A
  fold reaches 20 over what stands above it, taking no finger there, so a compact card's bubble over the head's foot is
  whole. The compact card: its head, its brightness, the keys and the small icons.
- **Media**: `head` (the art and what plays; the hero's art and its words, its 24 over it wherever it stands), `seek`,
  `transport`, `volume`, `sources`, `buttons`, `rows`, `quick_actions`, on the player and the hero; the mini row has
  none, and its editor offers none.
- **Humidity**: `head`, `value` (the reading, its dew point or temperature beside it), `band` (the comfort ruler or the
  liquid: 8 under its value, 16 under any other part), `trend`, `humidifier`, `buttons`, `rows`, `quick_actions`; the
  trend and the humidifier that follow one another are one list.

## A remote's controller buttons (1.26, #255)

The TV remote card's `gamepad` group, for a console (an Xbox; Android TV Remote takes the same keys as its gamepad
codes): only where the config lists it, never among the default groups, so no card of 1.25 changes.

- **The face buttons** are four 44 rounds in a diamond on a lattice of 44 (132 square): Y over X and B, A under them,
  as on the controller. Each is a key of the remote's (its tap, its repeat while held, its disabled look where the
  device has no command for it) with its letter where a glyph stands: 17/600 in Inter on the glyph's 20 box, its
  capital's ink centred on the round's middle within a fifth of a pixel. In the console's colours (`gamepad_tint`, the
  default) the letters wear their tone's text colour (`--fluvy-accent-text` of Y amber, X blue, B red, A green: the
  palette's tones of them, or the colours as named with `exact_colors`), legible on the round's fill in both modes;
  `plain`, the card's ink. The rounds keep the remote's fill: a colour is the letter's, never a coloured disc.
- **Their keys** (`gamepad_keys`, View, the Xbox button and Menu by default, three at most) stand on the same lattice,
  the Xbox button over the other two as on the controller, centred on the diamond's rows; each set is centred in its
  half of the column, the two mirrored on its middle. Below 280 of content the two do not hold side by side: the
  diamond stands centred and its keys go 16 under it in the remote's equal cells (one row, two where a narrow column
  needs them); in a column under 132 the diamond closes up on the 4 grid down to 112, its rounds still 4 apart.
- **Glyphs**: View is the set's two squares (`copy`); the Xbox button wears the console's mark from the logos' chunk
  (`app:xbox`), fetched the first time a card draws it. A key wears the person's icon over its own wherever it is drawn
  (`icons: { assistant: mdi:microsoft-xbox }`), a letter included.
- **Height**: the diamond's (132, less where it closes up), and the row of cells under it where it has one: by the
  config and the column alone (`remoteHeight`), whatever the device says; out of reach the same, in the dashed skin.

## The robot's map and its presets (1.26, #265)

The Vacuum card draws the robot's map under its head and its cleaning presets as chips under the map (`map`,
`presets`; asked by @SentinelXS). Fluvy's own design: no card was a model. The map is **a plate with the least on it
that says what will be cleaned**: the picture, the names of what can be picked, two rounds for what a hand may mark,
and one bar at its foot once something is picked. A card whose config names neither is 1.25's, pixel for pixel; the
compact card draws none of it.

- **The plate** is the house's (`fv-plate`, radius 16), 16 under the head, as wide as the content and 4:3 unless
  `map.aspect_ratio` says another shape: its height comes from the config alone, never from the picture, whose first
  frame would move the card. The picture is whole inside it (`object-fit: contain`), on the plate's ground; a small
  one enlarged keeps its pixels' edges. What is laid over the picture is laid in the picture's own box, through the
  map's calibration.
- **Cropped, turned, started enlarged (1.29, #355; asked by @bladecell).** A robot's picture can hold its map small in
  its middle (the Roborock image entity of #355), and a tall map lies small in a wide plate. `crop` lays the part the
  map fills (what stands out from the ground the picture's corners agree on, clear or one colour, read once a frame
  off a canvas; a speck left out; none to read, the picture whole) as large as the plate holds it, 12 from its edges;
  `rotate` turns it clockwise a quarter at a time, the plate keeping its shape; `zoom` and `focus` start it enlarged
  about a place, the hand's zoom from there and Whole map back to all of it. One affine map lays it (`frame.ts`):
  the shapes are drawn in the picture's box and turn with it, while the names, the pin and the bar stand upright on
  the plate where the same map puts them, and a finger comes back through its inverse. Whole and upright it is the
  1.26 plate to the bit. A cropped or turned map stays out of sight (its skeleton) until its picture is laid so, never
  seen whole first. Where one of the picture's pixels takes two of the screen's or more, cropped or not, its edges
  stay sharp (`image-rendering: pixelated`); under that it is smoothed, as a photograph is.
- **Rooms and saved zones.** A room is its outline, clear at rest (the picture already paints it): only its name
  stands on it. A saved zone is nowhere in the picture, so it is drawn at rest too: a dashed line of 1.5 (5 on, 4
  off) in its preset's colour over a 12 % wash of it. A shape smaller than a finger takes its taps from a band round
  it, as wide as it is short of 44.
- **Names** are pills of 24 in targets of 44: the card's colour at 92 %, a hairline, 12/600 in the ink. A room's
  stands at its middle; where another's lies there it steps 28 or 56 up or down inside its own room, and where no
  step is free it is not drawn until the map is enlarged (the room still takes its taps). A zone's is a tab at the
  zone's head corner with the zone's colour at its edge, so a room's name and a zone's inside it never read as one;
  a saved point's with no room for its name is a dot of 12 in its colour. `controls` without `names` leaves the
  shapes alone.
- **A pick.** A tap picks, a second tap lets go; several rooms together, or several zones, never the two kinds at
  once (the robot takes one call). What is picked keeps the picture's colours inside a line of 2.5 in its colour,
  cased in the card's colour 5.5 wide so it reads over any picture, light or dark; the rest of the map steps back
  under a veil of the plate's ground at 64 %. Its name's pill takes the accent's fill. No dots, no rings, no ticks.
- **The rounds** stand at the plate's foot end, 8 from its edges and 8 apart (`fv-round--on-page`): Mark a zone and
  Pick a point, each only where the robot has a call for it and `controls` keeps it, and only as many as leave half
  the plate's width to the map. While the map is enlarged, Whole map stands at the head end.
- **The foot bar** takes the rounds' place once something is picked: a pill of 44 across the plate, 8 from its
  edges, the card's colour at 94 % over a blur. Clear (×) at its start, the names of what is picked in 13/600 on one
  line (cut with an ellipsis: a list, not prose), and the action at its end as a 36 pill in the accent's fill: Clean,
  or Go here for a point; where the plate is too narrow for its word, its glyph alone in a 44 round. It comes in
  over 200 ms from 8 below; none with reduced motion. Where a zone or a point marked by hand lies under the foot, the
  bar stands at the plate's head instead, so what was just marked stays in sight.
- **The modes.** Mark a zone: the bar reads "Drag across the map" in the secondary ink and lets the finger through;
  a drag draws the zone (the card's colour at 36 % inside the accent's line), let go it is picked as "Zone", and a
  new drag draws it again: no handles. Pick a point: "Tap where to go", a tap sets the pin (the accent's dot of 16 in
  the card's ring of 3) and the bar offers Go here. Clear leaves the mode. In a mode the shapes and the names take
  no taps and the cursor is a cross. What a mode waits for is said whole or not at all: in a column with no room
  for it (211), the bar is its cross alone, a round where the rounds stood.
- **Enlarging.** One finger scrolls the page, always: the plate never takes it (`touch-action: pan-x pan-y`; `none`
  only while a zone is being marked). Two fingers enlarge up to four times and move the map; with a mouse, Ctrl and
  the wheel or a double click enlarge and a drag moves; with the keys, + and −, the arrows, and 0 for the whole map.
  The picture never leaves its plate (its edges stop at the plate's).
- **Presets** are chips 16 under the map (or under the head on a card with no map), with no label over them, laid
  as the house's filled rows of chips are: rows of 44 (a 36 chip in its touch, 8 apart to the eye), equal cells, as
  many across as hold the longest name, a last row with fewer sharing the width (`presets_style: chips` sizes them
  by their words). Each wears its icon in its colour at rest and the chip's own skin. A tap runs it (asking first
  where `confirmation` says so, in Home Assistant's own dialog); a long press shows it on the map as a pick, ready
  for Clean; a double tap is its `double_tap_action`. A preset that names nothing starts the robot. `presets: areas`
  is one chip for each area the robot has mapped in Home Assistant.
- **Rows** (`rows`, #262) stand 16 under the map and before the presets, so a floor's select sits beside the map it
  changes; on a card with no map they close the card, as on Lock and Camera.
- **The order**: head, map, rows, presets, readouts, battery, commands, suction (`show_suction: false` hides the
  last where the presets say enough).
- **At work** the map's camera is read every 5 seconds, at rest every 60; an image entity when its state changes; a
  plain picture once.
- **No picture** (the entity gone, the address refused, the robot unavailable): the plate at its size in the
  unavailable skin (the page's ground, a dashed hairline), the map's glyph and "No map" in the secondary ink. The
  presets keep their rows: they still run where only the picture is missing, and stand disabled while the robot is
  out of reach. A map with no calibration shows its picture and its presets and offers nothing to pick on it.
- **Heights** from the config alone: 16 and the plate; 16 and 60 a row for the rows; 16 and 44 a row for the chips
  (content-sized ones 8 apart). The chips' rows are counted from their names as written, so the automatic
  dashboard's columns know the card before it draws.
- **Widths.** The full card's floor is a 211 column (its `min_columns`); there the rounds are one (the first
  `controls` lists: a zone, unless it says otherwise) and the bar keeps its cross and its action: the names give way
  first, then the action's word to its glyph where a language's word has no room. Half a section draws the compact
  card, which has no map.
- **Guards.** `map/calibration.test.ts` (three points, four, a flat picture, what is refused), `map/calls.test.ts`
  (each integration's calls to their exact data), `map/config.test.ts`, `map/selection.test.ts`,
  `map/presets.test.ts`, `map/pan-zoom.test.ts`; `map-card.test.ts` the card (off by default, the order, the
  heights, the chips, the editor); the playground's `vacuum-map` sheet holds every state (`_map`), and
  `interactions-vacuum-map.mjs` drives it in a browser: a room, a zone through the calibration to its exact numbers,
  a point, the presets, two fingers that enlarge without scrolling the page and one that scrolls it.

## Details sheets (1.20)

What a Fluvy card opens for an entity's details (#162), where Home Assistant's dialog opened before: one family of
sheets, each built round **one control, a dial** (a ruler in its place where it is asked for, 1.26), for the kinds
whose card is built round one too — a light, a thermostat (a climate, a water heater, a humidifier), a cover (and a
valve), a player and a fan. Every other entity, and every card that is not Fluvy's, keeps Home Assistant's dialog. The
house may keep it for all (`sheets`), an action may say its own (`details`).

- **The sheet.** The language's sheet (392 at the most, 16 sides, a content column of 360, radius 24 at the top, the
  grabber), opened on the page's body as a modal dialog over a 48 % scrim: at the foot of a phone, rising 320 ms; on a
  screen that holds 600 × 600 of the sheet's own pixels, **a dialog in the middle** of what the system's bars leave —
  every corner 24, no grabber (16 over the head), a lift under it (`0 24px 64px -24px` at 40 % of the palette's shade),
  rising 12 px as it fades in, 240 ms. It reads at the size of the card that opened it (1.21, #190: the view's size a
  device reads larger, 100 % from an edit mode or the panel), in the look the page wears and Home Assistant's mode.
  Taller than the screen, the sheet scrolls as one; nothing inside it ever scrolls. Reduced motion: no rise, no fade.
- **The head** (44). The entity's circle in its tone while it is doing something (neutral at rest, the off skin out
  of reach; a player's artwork in its place), its name 20/600 over its line 13/500 — its area, where that says more
  than the name, its state, and what the state adds ("Living room · On · 72 %", "Heating · 46 % RH"; a player's line
  is what plays, a name) — then two quiet rounds, 8 apart: **…**, Home Assistant's own details of the entity (its
  settings, its history, what it relates to), and **Close**. The line is fitted by measure: what the state adds gives
  way first, then the area, never the state's own word. In a column that would leave the name under 96 beside the
  circle and the rounds, or the state's word no room, the words go under them and take the whole column. No switch in
  the head: the sheet's own two rounds are its trailing, and the entity's switch is a key.
- **The dial.** 16 under the head, centred: the thermostat's dial, ring 96 with 12 ticks in a 240 × 224 box (the
  large dial: a 48 figure, a 36 knob), without its own stepper; the ring follows the column
  (`min(96, max(56, ⌊column / 8⌋ × 4 − 28))`) and is the small dial (a 32 figure, a 28 knob) under 80. It says the
  figure and its unit, the words for what it sets under them where the disc holds them whole (Brightness, Position,
  Volume, Speed; a thermostat's "Now 20.8°"), and its ends under the sweep. A lamp's dial wears the lamp's own colour.
  Off, the figure is the word ("Off") and the knob rests at the start: dragging it wakes the device at that level, the
  figure following the finger. A kind with nothing to set — a light that only switches, a fan with no speeds, a cover
  with no position, a player with no volume — draws the ring alone, every tick lit while it is on, its state's word in
  the middle. **Why a dial for a cover**: the family is one control, and a position from 0 to 100 reads on the sweep as
  the card's figure does; the cover card keeps the vertical ruler, where up and down are the blind's.
- **The keys.** 16 under the dial, one row of equal cells that fill the column (the action row: 44 tall, radius 12,
  the gap that lands the cells on the grid — 12 for three, 16 for two, 20 for five at 360), each a glyph named for a
  reader: a light's and a fan's − · switch · +, a thermostat's − · +, a cover's open · stop · close, a player's switch ·
  previous · play · next · mute. A step repeats while it is held and a burst of steps is one call; a switch that is on
  wears its tone's fill and hairline, as a lit tile does, and says so (`aria-pressed`); a command that would do
  nothing is still. Never two rows: where a player's five do not hold 44 each, they give way in the players' own
  order (next, previous, mute, the switch; never play).
- **Under the keys**, what the entity has and nothing more: a label (16 over it) and a ruler — the light card's own
  colour controls (the hue ruler or the temperature ruler in one slot, the quick colours), a cover's tilt — or a
  thermostat's modes as chips that fill the row, each with its glyph, the chosen one in its mode's tone; then rows of
  60 with hairlines, 8 under what stands over them: a choice among options (a preset, a fan speed, a swing, an effect,
  a source, a sound mode) ends in its value, which opens the dropdown; an oscillation in a switch; a direction in a
  chevron, its way on the line under its name; a tilt that only opens and closes in two steps. A row's name is a label
  and is never cut: the rows give their circles to their names together, and a value that still would not hold goes
  under its name.
- **The day.** At the foot, 16 under what stands over it, a hairline and 12: "Last 24 hours" (the label's 11/600
  capitals) and what the day amounts to (13/500, with a 16 chevron: "On · 5 h 12 min", "19.5 – 21.7 °C"), then a
  drawing 48 tall by the chart engine in the house's chart style and the kind's tone, and the window's clock under it.
  For a state it is the share of each stretch spent on (open, in use); for a thermostat what it measures. The line
  ends on what the entity reads now. The whole strip is one button to Fluvy's History page for the entity. Where the
  label and the words do not hold on one line the words go under the label, and a state's word gives way before a
  figure is cut. The house may leave it off a kind (1.25, #243: a speaker's day says little), an action may ask it or
  not (`history`): the sheet then ends on what its body holds, its own padding under it, and asks the recorder
  nothing. In the panel the kinds are a chip row under the sheets' row, every one chosen as before.
- **A ruler in the dial's place (1.26, #258).** Asked, a sheet draws its one control as the row across (§ The cover
  across) and nothing else of it moves: who asks is the action (`dial: false`), else the kind's own card for its own
  entity (`sheet_dial`), else the house (the kinds it keeps the dial for, a chip row under the row of the last 24
  hours; every kind until chosen). Nothing changes by itself: a sheet nobody speaks of keeps its dial.
  - **The row**, 24 under the head, 60 tall: the figure at the left in a column as wide as the widest it can say (its
    ends' figures, the word for off) or its label, on the 4 grid, and the house's ruler 24 beside it (16 where 24
    leaves it under 128), band 44, in the house's slider style, a hold to slide where the person asks for one. Its
    label is what the dial said under its figure (Position, Brightness, Speed, Volume, Target); the figure sits on the
    knob's centre line and follows the finger; a state's word stands for it at rest ("Off"), a dash out of reach. In a
    sheet too narrow for the two (a card read at twice its size), the figure stands over the ruler, the ends' words 16
    under it, and a label wider than the sheet is its glyph, read out still.
  - **Over the ruler**, on the label's line, its ends in the ruler words' 11/500: a cover's "Closed" and "Open" (the
    card's own words, its figures where the words do not hold), a light's and a player's "0 %" and "100 %", a fan's
    stops by name where they hold 12 apart (Off · Low · Mid · High, else the ends and the middle, else the ends), a
    thermostat's "15°" and "30°" with what it measures between them at its place on the scale ("Now 20.8°": it takes
    an end's place where it would run into that end's figure, and gives way where the ruler holds no reading). While
    the fine scale is up, the figures it reads there.
  - **A word after the figure** in the unit's ink, which gives way before the row stacks: a cover counted as it comes
    down ("35 % down", its ruler lit from the open end), a player "Muted".
  - **A range** is two rows, its low end over its high one, 16 apart; each figure is a button with a finger's 44 round
    it that gives the keys to its end, the end they step in the accent's ink, as on the Thermostat card; the end a
    ruler moved last is theirs.
  - **The keys** under it are the same keys in the row across's look: equal outlined pills on the sheet's own fill, a
    switch that is on in its tone's fill. **Nothing to set** (a garage door, a light that only switches, a fan with no
    speeds, a player with no volume): no row, the keys alone 16 under the head.
  - **A cover's sheet is its card across**: under the tilt the card's favourites as chips under their label, the one
    it stands at lit (`show_favorites`, `favorites_style`); they never stand under the dial. On a phone its sheet goes
    from about 500 to about 350.
- **As its card reads it (1.26, #258).** A sheet opened from a Cover card reads that cover as the card does, with its
  dial or without: a position reported turned round (`invert_position`: its figure, its knob and what it sends, both
  commands live), one counted as the blind comes down (`direction: down`: the dial counts so too, 0 at its start), a
  tilt turned round or in degrees (`invert_tilt`, `tilt_angle`: "0° · 45° · 90°" under its ruler). A tile, a row and a
  card of another cover say nothing of it: the sheet then reads Home Assistant's own figures.
- **Out of reach.** The sheet keeps its anatomy: the head in the off skin saying why, its rounds alive; the dial at
  "—" with no knob (a ruler at rest, its figure a dash), the keys and the rows still, the chips dashed, all faded as
  one; the day in the neutral ink.
- **Focus.** It opens on Close; Tab walks the sheet and nothing behind it; Escape, Close and a tap on the scrim close
  it and give the focus back to what was tapped; leaving the page closes it too.
- **A device's sheet (1.27, #289).** A robot (a vacuum, a mower), a lock, an alarm, a camera, a 3D printer, an
  appliance and a car have a sheet too, only where the house turns their kind on (a chip row under the sheets' row,
  first among them: none until chosen) or an action asks for Fluvy's (`details: fluvy`). **Its body is the device's own
  Fluvy card**, never a second drawing of it: the card stands on the sheet's surface as a card stands in an Expander,
  with no surface, padding or head of its own (`_held`), in the sheet's column, 16 under the sheet's head — its parts,
  its order, its keys, its rules for what asks first (unlocking, disarming with a code, a robot's and an oven's start)
  all the card's, so the sheet offers nothing the card does not. A printer, an appliance and a car are found by the
  device of whatever entity was asked for; opened from the device's own card, the sheet's card keeps what that card
  says but how it is laid out (its name, a map, its parts in the person's order; a compact card's parts are its compact
  layout's and stay behind). Where no such device has the entity, or its card cannot be had, Home Assistant's dialog
  opens as before.
  - **The head** says what the card's head would: the device's name, what it is doing in the card's words (a printer's
    job, a car's place), its circle in the card's tone; a round the card's head ends in (an appliance's power) stands
    before **…** and **Close**, 8 apart, and where it would cut the name the words go under the rounds. **…** opens
    Home Assistant's details of the entity asked for; an entity's details asked from inside the card (a row's tap) are
    Home Assistant's too, the sheet stepping aside, or another kind's sheet in this one's place with the way back.
  - **The day**, where the kind has one worth drawing: how long the robot worked, the door stood unlocked, the alarm was
    armed, the printer printed and the appliance ran (each in the tone its card draws that state in), a car's charge
    (its tank's level where it burns fuel) as a line. A camera has none: its picture is its day. The house's chip row
    of the last 24 hours offers a device's kind while its sheet is on.
  - A sheet is never taller than the screen: a robot's map and a printer's picture scroll with the rest, as one.
- **A light group's lights (1.27, #280).** Where the house asks (a switch under the sheets' chip rows: off until
  chosen) or an action does (`members`), a light that is a group (its `entity_id` attribute) lists its lamps under its
  own controls: a label (the rooms' "Lights") and a row of 60 for each, in the group's order — the lamp's circle, its
  name (the person's own: it may end in its ellipsis) over its state and its level, the level giving way first, and
  its switch, circle and switch in the lamp's own colour while it glows where the house shows lights' colours, in the
  light's tone otherwise. A switch moves its lamp alone; a tap on the row opens **that lamp's own sheet in the group's
  place, its circle the way back** (a chevron, read as "Back · Downstairs"), which opens the group's again. A lamp out
  of reach keeps its row, dashed, its switch still.
- **Buttons of one's own (1.27, #299).** Where the action that opens a sheet lists them (`buttons`: a name, an icon,
  a tap), on a sheet of every kind, a row under its controls and over its day: **the keys' own cells**, never chips
  (chips choose; these run), 44 tall, radius 12 (outlined pills on a sheet across, as its keys are), each its glyph
  20 and its name 14/600 in the text's ink beside it, 8 between, centred in the cell, 8 at its sides at the least.
  Equal cells fill the column with the gap that lands them on the grid, as many a row as hold every name whole on one
  line, the rows as even as they come and a shorter last row split among its own (two side by side at a phone's
  column, a third across under them). Where one a row cannot hold a name beside its glyph, the glyphs give way
  together; words one line still cannot hold go onto a second, balanced, inside the 44, and a name two lines cannot
  hold ends in its ellipsis. 16 under what stands over the row, 8 under rows (whose 60 hold their 44 8 in). A
  player's **Browse media** (`browse`, where it browses: Home Assistant's media browser for it, the grid glyph) comes
  first; it fades with the player's controls out of reach, the person's own stay alive, as the head's rounds do. A
  tap runs as a card's: a page to go to closes the sheet first, an entity's details open its sheet in this one's
  place with the way back (Home Assistant's dialog, the sheet stepping aside, where it has none), what asks first
  asks over the sheet.

## Expander (1.20, 1.21)

The Expander card (#180) folds any cards away under a head: what is seldom used stays one row until it is asked for.
It is a head card whose body is other cards, and it adds nothing of its own between them but room and a hairline.
Since 1.21 (#186) its head may be cards too, its chevron may stand at the foot or be larger, and another card may
open it by its name: each a key, and a config without them draws as it did.

- **The head** is the card's button, as every head (§ Header pattern): the 44 circle (the `grid` glyph until it is
  given an icon), the title 16/600 — the person's own, a name that may end in its ellipsis and is read whole under
  the pointer — and one line under it: the person's words (`subtitle`: words, an entity's state, a template, held
  blank until Home Assistant answers) and after them the count of `entities` in the house's words ("2 of 5 on",
  "5 devices"). It says `aria-expanded` and what it folds (`aria-controls`), and under the pointer what a tap will
  do ("Open Garden", "Close Garden"). On its surface the button reaches the card's edges round the head, so the
  folded card is one tap, its focus ring the card's, and a card a quarter of a section wide keeps a target of 44. What gives way in a narrow column has the head's order: the count (the line's
  last part), then its shorter forms ("2/5 on", "2/5") where it stands alone, then the circle; the person's words end
  in an ellipsis as a name does. The chevron says the state and stays through half a section (152); it gives way
  last, only where the name would not keep its floor beside it (40, or the whole of a shorter name: a third or a
  quarter of a section), for the name is what the head is.
- **The chevron** is a mark of the button, not a control: a 20 glyph in a 44 box whose ink lands on the column's edge
  (the box 8 past it, the glyph 4 back), in the secondary ink, the text's under the pointer. It points down while the
  card is folded and up while it is open: half a turn, with the fold. At the start (`chevron_position: start`) it
  stands before the circle, its ink on the column's start, 16 from the circle. A head with a tap of its own
  (`tap_action`: a page to go to) leaves the fold to the chevron, which is then a round of its own (44, quiet on the
  card, the card's fill and hairline on the page), raised over the head's button, named "Open Garden"; a tap of
  `none` leaves the head no button at all, and the round still folds. `show_chevron: false` draws none: with a head
  that is no button either, nothing on the card folds it, and it opens from elsewhere.
- **Larger (`chevron_size: large`)**, for a hand at a wall: the mark's glyph is 28 in the same 44 box, so the head
  keeps its fit; the round is 56 (a control's next height) with a 24 glyph, about the line the 44 stood on; the
  foot's row is 56, its words 15/600 and its glyph 24. The head is no taller for it.
- **The foot (`chevron_position: bottom`)** is the fold's button after what it holds, for a group long enough that
  its reading ends far from its head: a row of 44 the column wide, its words 13/600 and a 20 chevron 4 after them,
  centred, in the secondary ink (the text's under the pointer; dimmed while pressed, as a head's words are — a row
  the card's width does not shrink under the finger). It says what a tap will do, "Show more" while folded and
  "Show less" while open, the chevron down and up with them; where the column holds neither word beside the chevron
  (half a section, in the longer languages) the chevron alone says it, the words its accessible name, fitted for
  both words so opening it never changes its form. On the surface it is the card's last row, under a hairline in the
  column like each card's — folded, the head, the hairline 20 under it, the foot: 128; open, 20 under the last card.
  On the page (`plain`) it stands 8 under what is over it, in the page's ink, with no hairline: 96 folded. The head
  of words stays the button it was, so the fold has two stops; folding from the foot brings the head back into view
  (`scrollIntoView`, nearest, smooth unless motion is reduced), clear of Home Assistant's header.
- **Cards for a head (`head_cards`)** stand where the words would: a clock, a weather tile, a player — no circle, no
  title, no line, no count. They are in the page while the card is, folded or not, in the columns and the room of
  the cards under them, held as those are: on the surface without one of their own, turned out by their padding, a
  hairline over each but the first row (the surface's edge is over that one) and one between the head and what it
  holds; on the page with their own surfaces, 16 apart. The group is named by the `title` (`role="group"`) and is no
  button: each card keeps its taps. What folds it is the chevron as a round of its own, in a column of its own (44
  and the head's 12) after the cards or before them, on the line a card's head stands on — the surface's 20, a card's
  own 20 on the page; the larger one 4 over that line, on the 4 grid — named "Open Today" and "Close Today"; or the
  foot; or, with no chevron, a card that asks (below). Where the round's column would leave a card less than its
  least width (148: half a section), the chevron stands at the foot by itself, so a clock keeps the width it was
  drawn for. While every card of the head is hidden and nothing under them shows, the expander hides.
- **Opened by another card (`id`).** Any card's `fire-dom-event` action that carries `fluvy_expander: { id, action }`
  opens, folds or toggles (the default) every expander in the page with that name — the same view, a subview, a
  popup — as a group: a toggle opens them all while any is folded. It is heard as Home Assistant sends it
  (`ll-custom`, from Fluvy's cards and its own) by one listener on the window, there with the first named expander in
  the page and gone with the last; the expander-card's own payload (`expander-card: { data: { expander-card-id,
  action } }`) is answered too, so a dashboard that comes from it keeps its buttons. A card the expander holds, in
  its head or under it, asks without a name (`fluvy_expander: toggle`): the expander that holds it answers and the
  ask goes no further, so the clock that is a head can be its button. A name is only ever compared, never put in a
  selector. An ask is the person's doing: remembered, by the view and the name alone where it has one, no longer its
  condition's to fold, and its clock starts. The editor's preview answers none.
- **One surface (`style: card`, the default).** The head stands in the card's 20: folded, the card is the head
  (84). Open, the fold reaches the surface's edges and the cards stand in the head's column, the first 40 under the
  head and each 40 under the last (`gap`), a hairline in the middle of that room, in the column: the first where the
  folded card's foot was. The cards draw no surface of their own, so the group reads as one card:
  - a card of Fluvy's is held (`--fv-held: none`: no fill, no hairline) and turns its own padding out
    (`--fv-held-bleed`, by its `--fv-pad`: 20, a compact row's 16, the Energy period strip's 12), so its circle
    stands under the head's and its controls end on the head's chevron; it keeps its own size, so its declared
    height is what it draws there too;
  - what stands on the page elsewhere (a tile, a set of tiles, a scene, a chip, a title) stands on the card here,
    in the column, with its own surface and the card's inks;
  - a card of Home Assistant's wears none through `--ha-card-background`, `-border-width`, `-box-shadow` and
    `-backdrop-filter`, its corners a control's 12 (`--ha-card-border-radius`: what clips a picture), and is turned
    out by what it pads its content by, so that stands in the column (`held.ts`, by the card's type): Home
    Assistant's own 16 as most have it (12 above and below, a header's), a calendar's 8, a gauge's 12, a heading's
    4. A picture, a map and a web page fill their card and stay in their place, and so does a card that holds
    others (a stack, a grid, a condition): what it holds stands out by itself. What Home Assistant draws as a tile
    (its tile, button and area cards, a player) stays in its place on a surface of its own, a tile of Fluvy's: the
    card's fill, the hairline, a tile's corners;
  - an expander inside is held as any card: a head in the column, its fold a part of the outer one's.
- **No surface (`style: plain`).** The head stands on the page, in the ink the page's background asks for
  (`--fluvy-page-ink`), 44 tall; the cards keep their surfaces, 16 under the head and 16 apart, as a section's.
- **Columns.** `columns` 1–4 lays the cards side by side, as many as asked for while each stands 148 at least (on
  the surface: its column and the padding it turns out): two on a phone, three or four across a desktop. A hairline
  stands over each card, so a row of columns is ruled column by column.
- **Motion.** The fold is a grid row from 0fr to 1fr, 240 ms on the house's ease, the chevron's half turn with it;
  it is clipped only while it moves, so at rest a card's focus ring and its entrance reach past its box. The cards
  are built by the first opening and enter with their own entrance, 30 ms apart; folding, they stay under the fold
  until it has closed and leave the page then. Reduced motion: at once. A section's rows are the card's own (`rows:
  auto`), so what stands under it moves with the fold and never jumps.
- **Colour.** `tone` and `color` are the circle's as on every head; `color`, being the card's, is also the accent
  of the cards of Fluvy's it holds that name none, so a group can have a colour; `icon_color` is the circle's alone.
  `card_color` washes the surface, and what it holds stands on the wash.
- **Heights** are the config's alone: the card declares its head (84, 44 plain), whatever it holds and however it
  was left, and under it its foot's row where the chevron stands there (44, 56 large; 8 more on the page). With
  cards for a head it declares what they declare (`layoutHeightOf`), row by row in the columns a 360 section holds
  beside the round, each row as tall as its tallest: on the surface a row's own padding is the surface's and the
  hairline's room, so one clock of 136 is a card of 136; a card of another maker counts as the head it stands for.
  What stands on the page keeps the surface's padding round it (a tile for a head on a surface is 40 taller than
  declared): the one drift a config cannot say. A masonry view counts its head's rows folded (one for words) and its
  cards' more open; a section gives it all twelve columns, three at least.
- **Hidden, previewed, empty.** While every card it holds is hidden — by its own `visibility`, or by itself — the
  open expander hides too, as a stack does, and comes back with the first that shows; folded, it cannot know, and
  shows its head. In the editor's preview it is always open. With no cards yet, the open fold says so in one quiet
  line.
- **By itself.** It stands as the person left it (`remember`: this device by default, the person on every device,
  or not at all; a card that is as its config says is not kept); `open_when` opens it as its condition starts to
  hold and folds it again when it no longer does, unless a person touched it meanwhile; `close_after` folds it after
  so many minutes, leaving it to its condition while that still holds.
- **Editor.** Fluvy's form for the head and the options, with `when`: the count's switch with entities to count,
  the chevron's place and size with a chevron, the surface's wash, opacity and border on a surface, and what is a
  head of words' alone (its icon, its line, the entities it counts, its circle's tone and colour, its actions) only
  while no cards stand as the head. The `id` says under itself the action another card opens it with, as one line of
  YAML with the name as typed. Under the form the cards, each list in Home Assistant's own stack editor (a tab a
  card, its picker, copy, cut, move, delete, its code view), its own Title field left out: "Cards in the head", then
  "Cards". The head's is one quiet Add button until it has a card or one is asked for — a head of cards is a thing
  to turn on, and an empty stack editor is a whole card picker; emptied, its key leaves the config. Where that editor
  is not to be had, or refuses a list, the form's code field edits it.
- Its chunk is its own (`expander`), its editor's too (`expander-editor`, fetched when one is edited): every page
  carries only its name, its height and the three figures of its layout that height is counted with
  (`expander-family.ts`), and the two rules a held card reads (`fluvy/surfaces.css`).

## Swipe (1.22, #206)

The Swipe card holds any cards, one a page, in a row a finger or a trackpad turns: a wall's cameras, a room's cards,
the house's energy. It is light by construction, as the owner asked of a gesture after the swipe between views (1.2.0,
gone in 1.2.1): the row is the browser's own scroll, snapped a page at a time (`scroll-snap-type: x mandatory`, each
page `scroll-snap-stop: always`), so no frame of a swipe is drawn by script; where it is is read where a page crosses
half the row and where one shows whole (an intersection observer on the row, never a scroll listener); only the
pages in view and the next one on each side hold their cards.

- **The row.** Its pages side by side in the card's column, `gap` apart (on the surface 40, a card's 20 on each side
  of the line between them; on the page 16, a section's; 40 at most, on the 4 grid), half the gap standing outside
  the first and the last, so a page's card reaches the column's edges and the next one is never seen at rest. It
  never scrolls past its ends into the page (`overscroll-behavior-x: contain`), so a swipe past the last page never
  turns the browser's history. `columns` shows up to four cards at once, as many as the width holds at the Expander's
  least width (148): one on a phone, two or more across a desktop; the row then turns a card at a time.
- **The marks.** Under the cards, centred, a row of targets of 44, one a stop: in each a bar 16 by 4 (radius 2) in
  the strong hairline's ink, the stop it is on 28 wide and lit in the card's colour (the palette's accent by
  default), the bar growing in its place (the house's base duration; at once with reduced motion). Not dots, and not
  options: each is a button to its page, its name "Page 2 of 4", the lit one `aria-current`, and only the lit one a
  stop of the Tab key (the arrows go along them). On the surface the row's 44 take the 20 under the cards', so a bar
  stands 20 under them and 20 over the surface's edge: the card is its cards and 24; the row reaches 12 into the
  surface's padding at each side, a target at its end keeping its glyph on the column's edge; on the page the row is 44 under
  them, in the ink the page's background asks for (the lit bar the page's ink over a background, the accent without
  one). `show_indicators: false` draws none, and one stop draws none.
- **Marks that say their page (1.27, #286).** `indicators: icons` makes each mark its page's icon (20, in the
  secondary ink; a page in view lit in the card's colour, as the lit bar), a mark a page that shows, so two side by
  side light two, and a tap goes to the stop that shows its page first; `labels` adds the page's name under its icon,
  4 under it in 12/500 on its 16 line (the rounds' names), to its ellipsis in its share of the column (64 to 96 a mark;
  the lit one's name in the text's ink), the row 20 taller and kept in the column on the surface, so no name comes
  near its edge. A page with no icon to read keeps its bar. Its name is the mark's, read aloud and shown under the
  pointer. Where the width holds fewer of them than it has pages (a target each, a name's 64), the counter stands in,
  as for the bars. `dots`, the bars, is the default.
- **A page's own words.** What a mark says of its page is the page's own (`page: { id, name, icon }` beside its card in
  `cards`, a key of the Swipe card's that it takes off before the card is held, so no card ever reads it), else what
  the card says where it can be read (its title or its name, its icon), else its entity's (watched, so a lamp's
  glyph follows it), else its area's; a template is its own card's to render and is not read. With none, the bar and
  "Page 2 of 4".
- **The counter.** Where the width holds fewer targets than there are stops (seven fit a phone's column, three half a
  section), the marks give way to "3 / 12" (13/600, tabular, in the secondary ink) between a turn back and a turn on:
  chevrons of 20 in targets of 44, no round of their own, in the marks' room, so the card keeps its height; a turn
  that cannot go further (the first, the last, without `loop`) is faded.
- **Turning.** A finger or a trackpad turns it as the browser scrolls; a mark or a turn glides to the next page
  (smooth scroll), and to one further fades the row out (120 ms) and in (180 ms) where it stands, never a long slide
  past pages that are not built. The page a person turns to is the one it is on at once: its mark lit, its
  neighbours built. With reduced motion every turn is at once.
- **A slide to any page (1.27, #291).** On a card that turns by its header or by its pages' icons, one card in view,
  a turn further than the next page slides as a swipe does: the page asked for is laid beside the one in view, on
  its side (CSS `order`; the one in view never moves, so the row stands where it stood), its card built, and glides in
  once the row has changed, as the next page does (#235: WebKit drops a glide begun in the frame its pages change); the
  pages between never show and nothing fades. Once the glide has ended (never under its last pixels) the row is laid
  out in its order again, standing on the page. The clock's turn from the last page back to the first still fades, as
  does any far turn on a card with neither, side by side, or while a slide is under way. Chromium and WebKit alike
  (`interactions-swipe-header.mjs`).
- **The header (1.27, #291).** `header: chips | rounds` stands its pages over them (`header_position: bottom`: under
  them, after their marks), an item a page that shows, each a button to its page, the ones in view marked
  (`aria-current`) and the item of the page it is on the only stop of the Tab key, the arrows going along them as on
  the marks. **Chips** fill their line, as a row of modes does, the page in view the Chips card's tab pill (the ink),
  its colour's fill where the card names one; on the page a pill at rest is the card's fill inside the surfaces' edge,
  as a tab's. **Rounds** stand from edge to edge, every line in the same columns, 8 apart (#291's mockup), the page in
  view lit in the card's colour with its ring all the way round, as a lit round's; on the page a round at rest is a
  small surface, as the greeting's. Their icons alone, as both mockups draw them; `header_names` adds each page's
  name, beside a chip's icon (where the widest name does not stand beside its icon, the icons give way, `chipRow`'s
  rule) or under a round in its cell, the cells then equal and each round in its middle, the lines 16 apart (§ Rounds).
  A page with no icon says its name in its chip, its number in its round. As many a line as hold at the least width
  (44, a round with its name 64, a chip with its name 96, 8 apart), the lines balanced, so the lines are the config's.
  On the surface the header stands in its padding and 20 from the pages' own edge (a photo that reaches a card's top
  stands 20 under it, a card's words 40, as two cards on one surface; the mockups' air); under the marks it follows
  their row, which keeps its 20 under the bars; on the page 16 from the cards. None for one page.
- **A header of the person's, and any card's ask.** `header: { type: … }` holds any card there, as a page is held
  (its surface given up, its padding turned out in its own box), told the house and hidden with its conditions. Any
  card the Swipe card holds, in a page or as its header, asks for a page with Home Assistant's `fire-dom-event`
  action (`fluvy_swipe: { page }`, or the page alone): a page's `id` (`page: { id }`), `next` or `previous`, or its
  place counted from 1; heard by the Swipe card that holds it and no further, an ask for a page it does not have going
  on to one round it. Such a header turns the pages but is not told which is in view (a protocol its card would carry
  in every page): the built-in ones mark it, and the bars stay with a card's.
- **Going round (`loop`).** The pages are laid out round the one it is on (CSS `order`: it stands in the row's
  middle), so the next one is always beside it and a swipe from the last goes on to the first; once the row is at
  rest it is laid out again round the page it came to, the row standing where it stood against that page, so nothing
  moves. Never a rewind.
- **What a finger keeps.** A drag that sets off on what takes a sideways drag for itself is that thing's: a ruler or a
  dial (their `touch-action` already says so), Home Assistant's sliders and map, a field, a row that scrolls sideways
  (a row of chips, at its end too), anything marked `data-swipe="off"` — the rule the swipe between views kept. The
  row holds still under such a finger (it scrolls no way sideways until the finger lifts). A drag that leans down is
  the page's scroll.
- **The keys and a reader.** The arrows turn it on the marks, Home and End go to the first and the last, the focus
  going with the lit mark; an arrow from a page turns it where no control there keeps the arrows (a ruler, a field, a
  slider, a list of choices), the focus going to the page it came to. Each page is a group named by its place ("Page
  2 of 4"); those out of view are inert; where a turn comes to rest is said in a polite live region.
- **Its cards.** Any cards, held as the Expander holds them (`held.ts`: Home Assistant's own wrapper, so any card
  works, with its own `visibility`). On one surface (`style: card`, the default) they draw none of their own and
  stand in the column, turned out by their padding (Home Assistant's by the Expander's table of its cards); what
  stands on the page elsewhere (a tile, a set of tiles, chips) stands on the card here in the surface's 20 and keeps
  its own surface. `plain` leaves each card its own surface, the row on the page. A card it holds is built the first
  time its page comes near (in view, or the next on either side) and leaves the page as the row goes on, told nothing
  of the house meanwhile; at a width whose height it has not read (its first, and each new one), every card stands in
  the row until their cards have drawn what they measure (a frame after the faces are ready, and the frame they draw
  again in), so its height is read with each of them, then those far off leave; a card with conditions of its own is
  built from the first frame, so the row knows whether it is a page. A card hidden by its conditions, or by itself,
  is no page and has no mark, and stays built to show itself again; every card hidden, the swipe card hides, as a
  stack does.
- **By itself (`autoplay`).** A wall's cameras may turn by themselves, a page every so many seconds (3 at least, time
  to read one), on to the first from the last (a fade where the row does not go round). The clock waits while a
  finger, the pointer or the focus is on the card and while it is out of sight or the page is hidden, starts again
  where a person turned it, and never runs with reduced motion or in the editor's preview; its own turns are neither
  said nor remembered.
- **Where it stands.** It opens on `start` (counted from 1). A swipe never writes the config: where a person left it
  is kept in this tab while it is open (`remember: session`, by the view and the cards' types and entities, the
  page it starts on never kept), so a reload or a view opened again shows the same page; `remember: off` keeps
  nothing.
- **Heights** are the config's: its tallest card as each declares itself (with the house, where the automatic
  dashboard reads it so), its marks (24 on the surface, 44 on the page; 20 more with names) and its header (a chips'
  or rounds' line 44 and the 40 round it on the surface, 16 from the cards on the page, its lines at a 360 column; a
  card's as it declares itself; 20 less under the marks). It stands as tall as its tallest page at its width from the
  first, a page far off included (a shorter page leaves room under its card, top-aligned), so turning a page, to the
  next or to one a header's chip names, never moves what is under it. A card with no surface held on the surface
  keeps the surface's 20 round it: 40 taller than it declares, the one drift a config cannot say.
- **As tall as the page in view (`auto_height`, 1.27, #286).** The row stands as tall as the page it shows (the
  tallest of those in view, side by side), read as it comes into view and as it grows after it is drawn (a chart
  that loads), never from the house; the change is eased in the Expander's fold (240 ms), at once with reduced motion,
  so what is under the card moves once a turn. A page counts as at rest by its width alone, however much of it the
  shorter row shows on the way. It declares its tallest page still: a column planned for it never overflows.
- **Colour.** `color` is the lit mark's, and that of the cards of Fluvy's it holds that name none; `card_color`,
  `card_opacity` (see-through: one blur, its cards draw no box) and `card_border` are the surface's.
- **Editor.** Fluvy's form: the style and the cards side by side; with two cards or more, the room between them, the
  page it opens on, the marks and what they are, its height, its header, where it stands and its names, going round,
  where it is remembered and its clock; the colours, and the surface's own on a surface. A header of the person's is
  its code field, in the select's place. Under it the cards in Home Assistant's stack editor, a tab a page ("Cards",
  "One a page, in this order"), the Expander's own editor with its one list; the code field where that editor is not
  to be had. Where something draws its pages' words or a header asks for them, a row a page over the stack editor,
  numbered as its tabs are, holds each page's name, icon and id (`page`), the id's line saying the action another card
  opens it with (by its number until it has one): the stack editor never sees the key, and each card has it again as
  it comes back, edited, moved or not.
- Its chunk is its own (`swipe`, which reaches the Expander's for `held.ts`), its editor with the Expander's
  (`expander-editor`): every page carries only its name, its height and the figures that height is counted with
  (`swipe-family.ts`).

## Stack (1.27, #275)

The Stack card joins any cards into one block, with no gap of the page between them (#275, asked by @SentinelXS:
the electricity cards that show one thing from several angles, the locks of a door): Home Assistant's stacks drawn
as one card of Fluvy's, its radius and its hairline, in place of a stack of another maker whose `ha-card` is not the
theme's.

- **One surface (the default).** Its cards stand on the card's surface and draw none of their own, held as the
  Expander holds them (`held.ts`: Home Assistant's own wrapper, so any card works, with its own `visibility`; a card
  of Fluvy's turns its padding out, one of Home Assistant's is turned out by what it pads its content by, what Home
  Assistant draws as a tile keeps a tile's surface). They stand in the card's column and follow one another 16 apart,
  the rhythm a card's own parts have, so the block reads as one card. `divider: true` sets a hairline between them,
  in the middle of 40 (a card's 20 on each side of it, as the Expander's), across the column; `gap` sets that room
  (on the 4 grid, 64 at most). What one hides by its conditions leaves no room and no hairline: the hairline stands
  before each card but the first that shows.
- **Side by side (`direction: row`).** The cards share the column by their `weights` (`[2, 1]`, or "2 1" as the
  editor writes it; 1 where it says none), the hairline down between them, as tall as the row. Where the narrowest
  card would be narrower than `wrap` (148 by default, the Expander's least width: half a phone's section) the row is
  a column, so a phone never draws slivers: two side by side on a phone, three only from a wider column. A card that
  hides gives its share to those that show.
- **Each its own surface (`keep_cards: true`).** The cards keep their surfaces, their colours and their opacity, and
  the stack draws none: it joins them, square where they meet, one hairline between two (the first pixel of the card
  after it, down the row in a row) and one round them all, the block's corners the card's (20). A card of Fluvy's is
  built without its own border, whose place the block's hairlines take; `card_border: false` takes them all. Side by
  side, each card of Fluvy's fills its place (the base's `fill`), so a shorter card's surface reaches the block's
  foot and the block has no hole. The room between the cards and the divider are a surface's and are not offered.
- **A head.** A `title` gives it a head, as the Rounds card's: its circle (`icon`, `tone`), the title and its line
  (`subtitle`), the head's own actions where the config gives it some; under it the first card, 16 below (40 with a
  hairline between). Over joined cards the head stands on the page, in the page's ink. A head left with nothing in
  it (#259) is read aloud alone.
- **Nested.** A stack in a stack is held as any card: a row of two gauges under a flow, on one surface. Each writes
  its own columns, so the inner one never takes the outer row's.
- **Colour.** `tone` is the circle's; `color` is the card's, and the accent of the cards of Fluvy's it holds that name
  none; `card_color`, `card_opacity` (see-through: one blur, its cards draw no box) and `card_border` are the
  surface's. Joined, the wash and the opacity are each card's own.
- **Heights** are the config's: its cards as each declares itself (with the house, where the automatic dashboard
  reads them so), one under another with the room between them, or the tallest of a row where a 360 column holds
  it; on the surface a card's padding is the surface's, and what stands on the page or a row keeps the surface's
  padding round it past its own (`onSurface`); a card of another maker counts as a head. Over them its head, 44 and
  the room under it. A masonry view counts that height in rows of 50; a section gives it all twelve columns, six at
  least, and a card given more height than it takes (a section's row) gives it to its cards.
- **Hidden, previewed, empty.** Every card hidden, the stack hides, as Home Assistant's stacks do, and comes back
  with the first that shows. Its cards are told the editor's preview. With no cards yet it says so in one quiet line.
- **Editor.** Fluvy's form: the title, and the head's icon, line, circle and actions once there is one; the
  direction and `keep_cards`; the shares and the least width for a row of two cards at least; the hairline and the
  room between cards, and the surface's wash, opacity and blur, on one surface; the colours. Under it the cards in
  Home Assistant's stack editor, a tab a card ("Cards"), the Expander's own editor with its one list; the code field
  where that editor is not to be had.
- Its chunk is its own (`stack`, which reaches the Expander's for `held.ts`), its editor with the Expander's
  (`expander-editor`): every page carries only its name, its height and the figures that height is counted with
  (`stack-family.ts`). What a holder says to the cards it holds is one sheet (`heldStyles`) the Expander, the Swipe
  card, the Stack card and a dashboard's sidebar share.

## Groups by room (1.21)

Which room a light or a scene belongs to (#189, asked by @darrenhaken, whose own card grouped his scenes by room as
chips): a list in groups, each under a quiet label, and the scenes as chips. Off until a person asks: a config without
its keys, and a dashboard without its options, draw as 1.20 did.

- **The label** (`.fv-group`) is a group's name over what it gathers: 13/600 in the second ink on a 20 line, in
  sentence case as the house wrote it (a room's name is a name: it may end in its ellipsis, never wrap), from the
  column's edge to the column's edge. It is quieter than a heading (20/600, the first ink) and no control: no glyph,
  no count, no chevron, nothing to tap. It stands **8 over its group and 16 under the one before it**, whatever the
  gap between the rows it sits among (a group of small tiles' 8, the scenes' 16, the section's between large tiles
  and between cards): the label belongs to what follows it. The first label of a list has nothing over it.
- **On the page**, between lone cards, the label is the Heading card's `heading_style: label`: its title alone. It
  draws the cards under it 8 up, so it counts 12 of its column (`layoutHeight`), and where the columns are cut it
  rides with its group's first row, never alone at a column's foot. On a page background of its own its words take
  the page's second ink, as a heading's take the first.
- **Among tiles** (the Tiles card, the Scenes card's tiles) the label spans the grid's columns and its group's tiles
  start a row of their own under it; an odd tile out keeps its half, as in a list without groups. No hairline stands
  on the page: a `line` or a divider of a list's sections draws nothing here.
- **Scenes as chips** (`variant: chips`) are one card, the card's 20 round it, the Scenes card's title over it as
  over its tiles: under each label its scenes as filled chips, the language's pill (36 in a 44 hit, 13/600, the
  page's fill inside the card), 8 under the label, the rows 44 apart, 16 before the next label. **A chip row fills
  its row**: as many chips as hold every name whole (four in one row, else three, else two; a shorter last row shares
  the width among its own), measured in the row's own face, so "Concentrate" never ends in an ellipsis while three a
  row would hold it. The **last run** scene is the chosen chip, on the accent's fill (its own colour's where it has
  one): one at most on the card, as one tile at most is filled. A scene out of reach is the dashed ring, which takes
  no tap; a still press on any chip opens its details. A chip is its name alone; the config's own `icon` stands
  before it where it gives one. With no groups the card is its chips alone, 20 round them.
- **Short names.** Inside a group that is a room or a floor of the house, what a name repeats is left out: the
  group's name at either end, as whole words and with the marks and joining words that tied it there ("Kitchen ·
  Pendant", "Lampe im Wohnzimmer", "Luz de la cocina", 「キッチンの照明」), then a first word every name of the group
  shares, three names at least ("Lights Cooking", "Lights Dinner", "Lights Evening"). Each keeps a word; no two names
  come to read alike; a short word nobody can tell from a joining one leaves the name whole ("Ceiling fan Kitchen");
  a name written by a person is never touched. Under a section of a person's own words ("Night") nothing is
  shortened unless they ask (`short_names: true`): "Good night" stays.
- **Order.** The groups of the house stand in the house's one order of its rooms (the panel's *Rooms in order*):
  each list's own until the house chooses, Home Assistant's, A to Z, or its own; what is in no room comes last
  ("Other" on a card, "Whole home" over the automatic dashboards' scenes, "Indoor" and "Outdoor" over their lights).
- **Heights** are the config's: a label 28 (its 20 line, 8 under it) and 16 over each but the first, each group's
  tiles in rows of their own, each group's chips in the rows their names take (`chipRows`); the automatic dashboards
  write their groups as sections, so nothing live decides them. The groups the house makes of a card that asks for
  them (`group_by`) are counted where the house is read (`house-heights.ts`).
- **In the panel** the house's order is a card of the Dashboards tab: its four choices a filled chip row, and under
  *Your own* the rooms as rows — the circle is the grip (the up-and-down glyph, `grab`), the name, its floor under
  it, and two bare rounds of 44 at the row's end, up and down, for the keyboard and for a finger that would rather
  tap; the first cannot go up, the last cannot go down, and the focus stays on the room that moved. A room in the
  hand is its row lifted (the card's fill, the lift's shadow, radius 12), the place it left at 40 %.
- **Its chunk is its own** (`groups`: what makes the groups, the short names, the chips), fetched by the first card
  asked for groups, and with the automatic dashboards; every page carries the label's rule and what declares a
  grouped card's height. A card asked for groups draws nothing until it lands, and its list as it stands where it
  cannot be fetched.

## Value row (1.9)

A card's reading — its big figure — and what goes with it share one 64 row, 16 under the head: the control that sets
it (the stepper, a timer's rounds) or a second readout that qualifies it (when it is full, the time left). The row is
fitted, never squeezed: `fitValueRow` (shared/value-row.ts) decides it once from the content width, the label's forms
and **every figure the row can show** — the target's min and max, its range where the device can hold one, the word for
off — measured in the card's own classes. Never from the state: stepping 9,5 → 10,0, a mode tile, the device going off
or unavailable move nothing (the control stays, disabled), and two cards of one entity type side by side draw alike.

- **The ladder:** beside the control at l → beside it at m → **stacked**: the readout centred on its own row at the
  largest of l · m · s · xs the column holds, the control centred 12 under it (the dial's column without its ring) →
  under 96 of content the stepper's two halves at 44 (88) → under 88 the readout alone, which is then the card's tap.
  A row without a control is the readout alone at the largest size that fits.
- **Beside:** the readout at the start, the control at the end, 12 at least between them (`column-gap` — the gap is
  in the layout, not only in the sums; a miss shows as containment, never as words under a control).
- **The label** is the longest of its forms that fits its room ("Target · Now 20.6°", then "Target"): beside, the row
  less the control and its 12; stacked, the whole row.
- **Stacked height:** the readout keeps a 64 block at every size (label 16 · 4 · the 44 line box, the figure at its
  foot), so l, m, s and xs stack to the same 120 and a narrower figure never changes the card's height.
- **One alignment rule:** a control is centred, and the readout over it is centred with it; readouts alone keep the
  column's start, as the head's words do. So a side readout that goes under the reading (the charge cards' "Ready by",
  the printer's time left, the energy overview's battery) stays at the column's start, 12 below — measured on every
  form it takes (the words at rest and while a chart is read, its widest figure, a chart key beside its label:
  `sideStacked`), so reading the card never moves the row.
- **Who draws it (1.9, #46):** the thermostat's compact and ruler variants (the target, "Target · Now 20.6°" over it),
  the full light's level, the fan's speed, a tilt-only cover's tilt, the timer's time left (its rounds are the
  control: a running timer's two, 96) — each fitted with `fitValueRow`, never with a width threshold. The figures it
  is fitted on are every one the card can show: a thermostat's min and max, its range where the entity can hold one
  (`heat_cool`/`auto` with the range feature), the word for off where it can be off; a light's 100 % and its Off; a
  fan's 100 %; a timer's whole length. So 9,5 beside 19,5 draws one size, and 9,5 → 10,0 moves nothing.
- **The control stays:** a device off, unavailable or with no target keeps its stepper in its place, still
  (disabled) — it never leaves the row, so turning a thermostat off from its mode tile moves nothing under the finger.
- **A range's ends are buttons** (the readout "20.0 – 24.0 °C"): each a 44 hit round its figure, `aria-pressed`, the
  end the stepper drives in the accent's ink — the low one at first (the high one while cooling), then the one
  pressed; a step keeps it a step clear of the other end, which stays. The dial's range knobs work alike.
- **Without its control** (`show_stepper: false` on the thermostat, the light and the fan; `show_actions: false` on
  the timer; a column under the stepper's halves) the readout stands alone at the column's start and is the card's
  tap and hold: a button laid over the row (`readoutTap`, `pressCover`), named by what it says ("Garderobe · Target
  19.5 °C").
- **A side column's readouts** (the cover beside its ruler) keep to m: the tilt's stepper beside its readout, else
  under it at the column's start (its halves at 44 under 96). Where the column cannot hold them with the ruler's
  words and 24 between, the 24 closes to 16, then the ruler's Open/Closed give way — its knob and the position say
  where the cover is, the commands under them which way it opens (fr at 211: 171 of content, the side 111).

## A number set in its row (1.23, #218)

- **The pill with its figure:** a number's row on the Entities card may end in its value between − and +
  (`number_control: stepper`): the house's stepper with the figure it sets between its halves (`stepper({ value })`,
  "− 21.5 °C +", the Thermostat card's own: the halves at 44, the figure 20/600 in the accent's ink, its unit 13 in
  the secondary ink). A counter steps by its own increment and decrement.
- **The figure to type** (`entry`, and the Helpers card's `number_entry`): the figure on the link-button shape, 44
  tall, which opens the house's field in its place, as wide, on the decimal keypad, the figure chosen whole and its
  unit beside it. Enter or leaving it sends a figure on the number's grid and inside its range (a point or a comma as
  the decimal mark); one that is not stays in the warning's words and is not sent; Escape lets it go. Never a
  counter's: it keeps its − and +.
- **Laid out once:** each control is as wide as the widest figure it can show (its ends; a figure now where an end is
  open), the controls of a list one width a kind, so a step never moves them and they stand in one column. Where one
  of them would leave its row's name under its room even without the circle, every number of the list says its plain
  value instead: rows stay 60 (48 compact), and nothing is cut. Out of reach, the control stays in its place, still,
  its figure a dash, and the row opens its details; usable, the row is no button of its own, its control is.
- **Paid for where asked:** the controls and their sheet are a chunk of their own (`number-controls`), fetched by the
  first card that asks for one, its first frame waiting for them; a dashboard that asks for none never loads them.

## A row's values (1.28, #302, #340)

- **After its own reading, before what ends it:** an Entities row may say more than its value (`values`): each an
  entity (the row's own where it names none), one of its attributes, a template's answer or words, 12 apart, the row's
  own reading first and its switch, chevron, dropdown or number's control at the column's edge after them, so a list's
  switches stay in one column. `state_display: none` takes the row's own reading out (a row that only opens a page,
  or whose values say it all).
- **Each as it asks:** its figure in the row value's face (16/600, tabular), its 20 icon (`icon`; `auto` is the icon
  its state names, else its words), or its 16 glyph 4 before its figure (`both`: "☀ 21 W"). Its colour is its
  threshold's band, else its state's (`state_colors`), else its own (`color`: a tone, a colour, a template); an icon
  with none wears its entity's tone while it is on (`isWorking`, the house's one rule: a thermostat by what it is
  doing) and the quiet ink at rest (a radiator red while it heats, grey while it idles), and in `both` the colour is
  the glyph's, the figure staying in the value's ink unless a band colours it.
  The row's own reading keeps the look #234 gave it. One that cannot be read says "—" in its slot.
- **Names over them** (`show_names`, the card's or the row's; a multiple-entity-row pasted in draws them): 12/16 in
  the secondary ink over each value, the two centred on each other in a 36 column inside the 60 row; the row's own
  reading is named by what it measures beyond the row's name, or by nothing. A compact row never shows them; a reader
  hears each value after its name everywhere.
- **A tap of its own:** a value with an action is a button over its row, its 44 round it, pressed as a circle with
  actions of its own is (#179); one without is part of the row.
- **Giving way:** each value is measured whole before the row is drawn, so the list's circles give way for them as for
  any end (`rowsKeepIcon`); where even without its circle a row's values would leave its name under its room (96, or
  the name itself), they go under the words across the row, one line, the row growing by it (8 + words + 4 + 20 + 8),
  the last ones left out first and read aloud. The card's declared height never counts them.
- **Paid for where asked:** the values, a heading's badges and a person's line are one chunk (`readings`), fetched by
  the first card that asks for one, its first frame waiting for it.

## A heading's badges (1.28, #314)

- **After the title, before its chevron:** `variant: badges` draws each entity the heading lists as Home Assistant's
  own heading does: a 16 glyph (20 in a page's title), 4, then its words in the meta's face and ink (14/500, 16/500 in
  a page's title), 12 apart, on the heading's one line (24, 32): its height never changes. The glyph wears its
  entity's tone while it is on (`isWorking`; `color`: another, `none`: none), else the quiet ink; a threshold colours
  glyph and words.
- **What it says:** its state (`state_content`: or when it changed, or an attribute; a list joins them with a dot);
  `state_display` says glyph and words (the default), the glyph alone or the words alone, and where it says nothing
  Home Assistant's `show_state: false` is the glyph alone, `show_icon: false` the words alone; `show_when` shows it
  on a condition.
- **Each a button** to its entity's details, the finger's 44 round it.
- **Giving way:** where they would not stand beside the whole title, the last ones' words go first, one by one (their
  glyphs stay, the words read aloud), then the last badges; only where not even one stands does the title end in its
  ellipsis, keeping the smaller of its own width and 96.

## A person's line (1.28, #303)

- **Under their state:** a third line on each face (4 + 20, 13/500), a 16 glyph 4 before its words, centred under
  "Home · 17:21" and over the phone's battery; in a row, the zone's or the time's place after the battery. The first
  entry of the person's `line` (else the card's) whose condition holds — read on the person's state unless it names
  another entity — is drawn: how long they have been as they are (`duration`: "For 4 h 26 min", a minute's clock
  keeping it), an entity's reading or a template's answer in the words' ink, the person's own words and the span in
  the quiet one; the glyph quiet unless a colour is given.
- **Its height is kept:** in the grid every face keeps the line wherever anyone on the card has one, blank where no
  entry holds, so the card is 24 taller per row of faces, always; in rows nothing grows.
- **Giving way:** its glyph goes first; a span says itself without its "For", a reading is left out where it would be
  cut, and both are read aloud with the person; the person's own words end in their ellipsis, as a name may.

## Narrow columns (1.7, the 1.6.1 list)

**Where a card must hold.** A half-section card holds at **152** (a 320 section with Fluvy's 16 gap; 156 under Home
Assistant's own 8) and a full card at **211**, the floor a phone's zoom and a narrow desktop column make. The measurer
draws these widths as cards, not as windows: half-section cards at 152 and 172 (half the design's 360), full cards at
211 and 266, a 360 and a 412 phone as Home Assistant lays them out (their sections 328 and 380, halves 156 and 182) and
a desktop at the design's 360 — in every language, and a card's `min_columns` is a promise it keeps at that many
columns of the narrowest section.

What a card does at those widths, beyond the rules above — never a word cut, never a word under a control:
- **Option tiles** (an alarm's modes, a thermostat's and a water heater's) stay tiles only while every word holds its
  cell at the columns `optionColumnsFor` gives; else the row is the compact layout's chips, which give way in their
  order (glyph and word, the words, the glyphs alone). `optionsHold`.
- **A tile's foot** holds two (or three) readouts only while every label holds its equal cell (8 apart); else the first
  readout has the foot to itself (fr's "PUISSANCE · AUJOURD'HUI" on a phone).
- **A row of statistics** (the sensor's and the gauge's min · max · average, a charger's session, the balance's money,
  a legend, the flow's totals, the production's peak and sun hours) is one measured decision, never a width
  threshold: as many equal columns as hold every label and figure, the size every figure fits its room at (s, else
  xs), a shorter last row's one readout taking the whole row — and held to the whole row, not to a column, so three
  in half a column are two and one while the first two hold their halves (fr's "MOYENNE" under "MIN · MAX"), one a
  line only where not even those two do. Never a word wrapped onto its figure, never a unit past its readout.
  `statsRow`, the odd row `fv-cols--odd`; the energy family draws it through `statsCols`. A legend's names count as
  words.
- **A side readout goes under its reading by measure:** what qualifies a reading (the energy card's cost, the
  production's forecast, the humidity's dew point, the charge cards' "Ready by", the printer's time left, the
  overview's battery) stays beside it while the reading at l and the side at s, 16 apart, hold the column — measured
  on the widest figures the row can show and on the words it says while its chart is read, so reading it never moves
  the row — else it goes under the reading, on the column's start, 12 below (`sideStacked`,
  `.fv-value-row.is-stacked`). A reading's label with a short form takes it before the side goes under ("So far
  today" → "So far": fr's "Jusqu'ici" keeps the forecast beside it at 266), and alone in half a column the label is
  the longest form the column holds.
- **A head's line in segments**: the flow's dead source reads "Solar · unavailable · since 19:47", the weather's
  "Feels 16° · Wind 12 km/h NW", a keypad's "Enter your code · 29 s" — the segments after the first go from the end.
- **A head's line has shorter forms** (`HeadFit`'s `shorter`): where not even its first segment holds, the next form
  that does — a stale "Updated 32 days ago" is "32 days ago", the day's "Since midnight" is "Today", "Last 7 days" is "7
  days", "Entity not found" is "Not found" — and where none does, a line that is the card's own words lets go (the
  stacked charts' "Aujourd'hui · toute la maison" beside the round in half a column: the day axis says today; a missing
  energy sensor in half a section: the dashed card and its "—" say it). A card's own title takes its short one where it
  would be cut ("Score"), as the people's and the map's do.
- **A row's figure is its words' first claim** (`rowsKeepIcon`'s `sub`): a share, a time, a state's short word is what
  of a row's second line must stay whole; the circles give way to it as to the names, then the line takes its short form
  ("36 %", "21:47", "Not found"). A label over a figure never wraps onto it: "Right now" is "Now", "Net import" is
  "Import", measured on the column. An empty panel's line holds two lines broken between words, else its short form
  (`emptyText`).
- **An action's cell** keeps its glyph and its play while every name keeps its 96 (or itself) and the language's "ran
  07:00", "Never run" and "Running now" hold one line beside them; else the play goes, as side by side, then the glyph —
  decided from the column, never from a state. A line that would not hold says what the action does over when it ran:
  the first a name (the owner's words, the area's) that may end in its ellipsis, the second the line's fact, whole.
- **A compact head's state** (a light's, a fan's "Encendida") is said only where it holds beside the switch: else its
  level ("70 %"), else the line keeps its place, empty — the switch says on or off, and the name never moves when it is
  flipped. A count's line has its short forms ("3/4 encendidos", "3/4"); a lock's "32 days ago by Marta" lets who did it
  go, then says "32 d ago".
- **A sheet's title** wraps at its words; a word wider than its line steps the title down to a card's 16; where not even
  that holds, its short form, at the size it holds at (it "Programma", a new schedule's too). A link row's word too
  wide for the bare row takes its short form (de "Ablauf"); a keypad's prompt its own ("Code eingeben").
- **An uppercase label wider than its whole column** (one column left: a 152 card's statistics, a compact
  thermostat's Preset, a large tile's one readout) drops its tracking, and where that is not enough takes a second line
  at its words (`fv-label--untracked`, `fv-readout__label--untracked`, 1.23): da "Forudindstilling", it "Media
  giornaliera", never painted past its box.
- **Words between two arrows** take the longest form whose every word holds the room the arrows leave: the date
  picker's month long, short, then in figures ("Sep 2026" at 211); the energy period's span, and its Compare beside the
  switch, at 13 where a word would not hold at 15 (fr "Aujourd'hui", hu "Összehasonlítás", 1.23).
- **The cover ruler's words** take the column the house's words need, 56 at the least (de "Geschlossen", bg
  "Затворено"); the side column beside them counts it. **A dial's scale ends** are as wide as their words, held by the
  edge under the arc's end, so a long one ("100,000 lx") grows away from the dial's middle (1.23).
- **The panel's option tiles** stand in fewer columns where a value's word would not hold its tile (de
  "Sonnenuntergang", bg "Заоблени" on a phone): a value wraps at its words, never inside one (1.23).
- **An appliance's figure** steps from 32 to 28, on its 40 line, where it would not hold the card's column (zh-Hans
  "0 小时 42 分" at 211, 1.23). **An appliance tile's label** wider than the one tile a row it is given goes onto a
  second line at its words, inside the tile's 84 (ru "Следующее кормление" at 211).
- **A pair of equal buttons** stands one over the other, each as wide as its bar, where the longer label would not hold
  its half (the panel's apply pair in French on a phone; measured by `pairStacks` in the Charts tab's set editor and
  Customise's sheets, 1.23: de "Satz speichern", bg "Преместване тук").
- **A speed ruler's words** are the ones that stand 12 apart, measured: all, else the ends and the middle, else the ends
  (`axisHolds`, as the energy axis); no width threshold.
- **A room's head line** is fitted in the head's own class and room (the circle, the gap, the chevron's 44); a scene
  tile's line is dropped, never cut; a map row keeps its word and lets the distance go when both would not hold 55 %.
- **The lock's slide hint** hides where it would not fit between the knob and the end ring (the glyphs say it, the
  status line reads it out); **the camera's off text** takes a second line on a narrow plate; **the keypad** closes its
  gaps to 8, then, in a sheet too narrow for 56 keys (a 211 column: 179 of content), its keys give way on the 4 grid,
  never under a finger's 44 (`min(72px, max(44px, round(down, (100% − 16px) / 3, 4px)))`, 1.9).
- **The energy card's rolling axis** keeps its middle label only where the three stand 12 apart (`axisHolds`, shared
  with the sensor); **a long panel tab** keeps its words and the other tabs share what is left.
- **A fold line that hides an alert** says so in the warning ink in every layout; a short age ("21 d") is read in
  full; a layer's comets go at once when the layer changed size, never fading along the old lanes.
- **A glyph-alone chip is never under 44** (`widestOf` counts one 44): a compact alarm's five modes in a 211 column
  take two rows of glyphs rather than 36-wide chips.
- **Three chips go two and one** before they go one a line: a filled row of three that cannot stand in one line
  takes two columns, the third chip across the line under them (the thermostat's modes, a fan's presets, the schedule
  sheet's moments); one a line only where not even two hold. Five lamps and more in the lights card keep three a line
  at most.
- **An action row wraps before a cell goes under 44:** where not even 4 apart keeps every cell a finger's, the row
  takes two full rows — 3 + 2, 2 + 2, 2 + 1 with the last cell across — the gap the same between the rows as between
  the cells (the vacuum's four commands at 171: two rows of 78, no longer four of 36.75). `actionGap` / `sharedGap`
  give the gap and the columns; `actions()` takes the columns as `chips()` does.
- **An option tile's value is dropped, never cut**: a value of several words wraps, a word longer than the cell (de's
  "Bereitschaft" under Off, nl's "Overbrugging" under Away, de's "Überschuss" under a charger's sun mode) is let go —
  the thermostat's and the mode row's tile by tile (`valuesHeld`), the alarm's every value or none (`valuesHold`); a
  tile whose value is its only word keeps it.
- **A row's end is never cut** (helpers, updates): what ends a list row — a switch, an action's "Run" or "Install", a
  value's button ("06:45", a long select's option), a state's words — keeps its width. Where it would leave a name
  under 96 (or under the name itself) beside its circle, every row of the list gives its circle to its name, and a
  value's button then takes the circle's room too (`rowsKeepIcon`): at 211 a time no longer reads "0." and a switch
  no longer stands 8 px past its row. Every end counts — a chevron's 44, a state's words, Install's — and where even the
  row without its circle would leave the name (or its line's first segment) under that room, the end goes under the
  words, at their start, as wide as its own words (`rowStacks`, `.fv-row--stack`): de "Installieren" at 211, the sun's
  "Above horizon" under "Sets at 20:12"; the entities card's state in words likewise, where not even its longest word
  leaves the line its short form. Names and lines wrap at their words, never inside one.
- **A value's pill is capped (1.11)** (68 % of the row less the circle's room, less the one gap once the row gave its
  circle, on the 4 grid — `valueCap` mirrors the sheet's CSS) and holds what it shows whole: a date names its month
  ("10 de nov.") where the cap holds it, takes its figures ("10/11" — the profile's order, the two-digit year once it
  is not this one) where it does not, so the row keeps its line; where even the figures run over the cap the row
  stacks, and under the name the pill has the whole row. A time ("06:45") never reaches the cap; a select's option, a
  name, keeps its ellipsis as its last resort. The cap weighs for the circles too: a pill that would not hold within it
  gives the circles to the names, as a squeezed name does.
- A head's circle gives way; its tap never does (#42): the whole head is the card's button at every width. Compact
  light, fan, lock, gauge (bar) and room (row) cards hold at half a section and never less (`min_columns: 6`, as
  Home Assistant's own compact cards): in a third the switch left the name no room.
- A room's photo at half a section: the name pill drops its glyph before its name is cut ("Wohnzimmer" at 152 and
  172), and the empty panel's hint keeps the why and lets the way out go ("2 ausgeblendete oder
  Diagnose-Entitäten"), or goes whole where even that would run past three lines.
- **Half a section is a card's floor where its minimum is six columns** (152 at Fluvy's 16, 156 at Home Assistant's
  8, 112–206 of content across sections of 320–500): the compact thermostat holds it like the compact light, fan, lock
  and gauge (`min_columns: 6`, as Home Assistant's own thermostat; a card stored at four columns draws at six). A value
  row there stacks (the readout at l, the stepper centred 12 under it), the figure keeping its size from its
  neighbour's; at 150 % on a phone (about 66 of content) the readout stands alone and is the tap. The compact
  thermostat's row stacks in every column under 260 (`HALF_COLUMN`, 1.28), whatever its words: at 226 it stood beside
  its stepper in one language and under it in another, a row taller or shorter than its neighbours; under the same
  260 a light set to `auto` takes its compact layout. Both declare what they draw there from the columns their grid
  options give them (`columnOf`), as the remote and the compass do. A forced full light
  in half a section says "Temperature" over its warm-to-cool ruler where "Colour temperature" would wrap, and labels
  its level 0 · 50 · 100; a humidity reading says "Humidity" (de "Luftfeuchte") where "Relative humidity" would run
  onto its figure, beside its dew point or alone.
- **Every list keeps its circles by one rule (1.9):** the grid's price row, the distribution's rows, the humidity
  card's trend and humidifier rows, the meters' rows (the `w < 200` threshold is gone), the entities card's rows, the
  calendar's "Tomorrow" / "+N more" rows and the map's rows follow `rowsKeepIcon`, as the fan's, the room's, the
  helpers' and the updates' do: a column too narrow for a row's name beside what ends it (a figure, a switch's 56, a
  chevron's 44) gives every row's circle to the names together. The map's rows also take the people card's rule for a
  word that would leave the name under 40: a dash, the word the row's label.
- **The weather hero's figure** is drawn at 40 while it holds its column beside the 64 circle (measured), at the
  readout's 24 where it would cut its unit (a 230 column with "−12.5 °C"). The circle gives way (1.28) where the hero
  would not hold beside it what it says: the figure at 24, read on the widest figure of its shape (a sign, two whole
  digits, its decimals) so it never comes and goes as the temperature moves — half a section does not hold one — or a
  word the label may say (any condition's, or a state's) wider than its column beside the circle (a 211 column) —
  read on every such word, so the hero never changes with the sky. The label and the figure then take the hero's row,
  which keeps its 64, the figure answering as the circle did (the weather's tap and hold, unless it is a sensor's);
  the label wraps at its words only. The line under the hero leaves out a part that does not hold whole even alone
  (bg's "Усеща се като 16°" in half a section), never cut, the line keeping its place. The day rows
  take the short weekday (`Seg.`) for every row where a long one (pt-BR's "Segunda-feira") would not hold beside its
  figures even without its circle; long otherwise. A day's line is measured in the row's class, its rain chance leaving
  whole; where a condition the language may say would not hold beside the figures, every day's condition runs under
  them, across the row, the figures on the day's line.

## Empty lists (1.9)

A card of a list (bars, entities, tiles, updates, stat tiles, helpers, distribution, actions, scenes, openings, tabs,
the map, people, readouts, room lights) with nothing in it — a filter that matches nothing yet (auto-entities), the
last entry taken out in the editor — is a card, never a configuration error (#48). Only a list that is not one
(`rows: sensor.x`) is still an error, said with the card's name ("must be a list").

- **Anatomy.** The head stays — the title, the user's subtitle, the circle, the head's tap and hold — and the empty
  panel stands where the list would be, in the list's own 16 under the head: the 44 ring with the card's own glyph over
  one line in the card's words ("No sensors", "No people", "No readings"). A head counts nothing: no badge ("All good",
  "Off", "All clear") and no "0 of 0" or "0 sensors" in its line. An empty card is never unavailable: no faded card, no
  off tone, as nothing in it failed. In a list of 60 rows (`.fv-rows`, the entities card's), whose box sits 8 under the
  head with its circles 8 into their rows, the panel's own 16 folds with the box's 8: 16 under the head and the card's
  20 under it, as every list's (`lists.css`); with no head, the card's 20 all round.
- **Its own words.** `empty_text` says what nothing means there ("All closed", "Nobody home"). The updates card keeps
  its quiet row ("Everything is up to date") and the room lights their panel with its hint, which goes when the card
  has words of its own.
- **On the page.** A card with no surface of its own (a group of tiles, the scenes, the tabs) draws the panel on the
  page, 120 tall, in the page's other fill (`emptyState(…, page)`); the scenes' title stays over it. A bare entities card
  and the readouts strip keep their card round it (20 + 120 + 20).
- **Height.** `layoutHeight` says the empty card, never the rows it might have: the head and the panel 220, the panel
  alone 120, in its card 160, the lights with their hint 232, the updates' quiet row 160. A section's title or a
  divider among a list's entries is no row (`entryCount`).
- **Hiding.** `hide_empty: true` lets the card step aside while it is empty and come back as soon as something is
  listed (`selfHide`, § Surfaces): off by default, so an empty card stays in sight, and never in the editor. The
  updates card has nothing to show while nothing waits, as Home Assistant's own updates card, so it steps aside then
  too, and its `empty_text` is its quiet row's words.
- **auto-entities.** Its matches arrive under `entities`, each an object with options of its own: every card of a list
  reads them so (`itemsOf`; the bars as their `rows`, the stat tiles as their `tiles`). Handed none and then its
  matches again on the same element, a card draws the panel and then its rows — never the rows it had.

## Readouts and text

- Readout = 11/600 uppercase label (0.06 em) + tabular value + unit on the baseline; a unit has its own line box (`line-height: 1`) so it never grows the value's box. Sizes: xs 16/20 (tile foot), s 20/24, m 24/28, l 40/44.
- Trend arrows in secondary ink (green is reserved for confirmations and the presence dot).
- Paired readouts of different sizes are baseline-aligned (`data-baseline` group); side readouts get the padding that puts them on the big value's baseline.
- A 16/600 value beside a 15/600 title or 14/500 legend name (list rows, bar rows, legend rows) carries `top: −1px`: Blink floors the half-leading, so in the same 20 px box the 16 px baseline lands 1 px low. One-line rows pair title and value in a `data-baseline` group; two-line rows (title + sub) centre the value on the pair instead.
- **A label in a control is centred on its capitals (1.15, #122)**: one line of words in a box of fixed height (a
  button, a chip, a badge, a pill, a dropdown's value, a row's value pill, a month's day, a view tab) is trimmed to its
  capitals and its baseline (`text-box`) and padded back to its line's height, its baseline on a whole pixel half its
  capitals under the box's middle (`fluvy/labels.css`): where Chromium drew it already and WebKit (Safari, Home
  Assistant's iPhone app) drew it up to a pixel lower. Words that wrap keep their line boxes; a readout's value, a
  head's title, a row's text and a week strip's stacked day are laid out by their line boxes and are not trimmed.
  `tools/render/engines.mjs` reads both engines.
- Percent always with a thin space: `70 %`. Temperatures in compact surfaces: `21.5°`; on dials `21.5 °C`.
- **One rule for units and decimals (1.11, #69)** (`shared/units.ts`): a set read together is written in the unit the
  card asks for (`unit`, of the figures' class) else the one its largest figure asks for; its decimals are the card's
  (`decimals`, fixed, so a live figure keeps its width), else the sensor's own precision where the shown unit is the
  sensor's, else what the figure's size asks for (three significant places at most, a scaled figure keeping its one
  decimal). A unit of another class is ignored, never written on figures it does not measure. An item of a list (a
  legend's, a readout, a device row, a meter) may ask for its own, over the card's. Money keeps its cents: a card's
  `decimals` is for its energy figures. The editor offers both on one row, the last before the actions, the units of
  the sensor's class; a sensor whose unit converts to nothing shows no unit to choose.
- Celsius or Fahrenheit: a sensor's figure in its own unit, a climate's and a water heater's in the house's (Home
  Assistant hands them in it). Nothing assumes Celsius: a range, a step or a threshold an entity does not give is Home
  Assistant's own in the house's unit (a thermostat 7–35 °C by halves or 45–95 °F by whole degrees), and a readout is
  measured as wide as the unit makes it (a chamber's 104 °F has three figures).
- Compact family (tile + row): value `22°`, sub `Heating · 21.1°`. Dial family: value `21.5 °C`, sub `Now 20.8°`.
- Segments after `·` are lowercase unless proper nouns. Never ellipsis on a value.
- Chart bubbles: dark pill, tail on the cursor; charts reserve 44 px headroom so the bubble never touches the curve (a
  chart of several curves has no bubble: when is a pill on its axis row, so it keeps 12); the cursor sits at "now" and the fill stops there; the axis is the full 24 h (`00:00 … 24:00`) with labels placed by value (`axis()`), first left-aligned, last right-aligned — same rule as ruler labels.
- **A card's clock rests while nobody can see it:** what a card says about time ("Live · 5 s ago", "Ready in 12 min",
  a period's totals asked for again) is kept by one shared ticker — a minute unless the words need finer steps — that
  stops off the page, off screen and in a hidden tab, and asks at once when the card is back. A card under a test's
  clock never ticks. `shared/ticker.ts`.
- Legends without dots unless each dot is a plotted series. Empty states: a 44 neutral ring on the card fill + one line of secondary text, centred in a 120 page-filled panel; the way out, when there is one, is the hint under it (it may wrap). An unavailable icon circle is the dashed ring alone, unfilled in every palette.
- **A list that cannot be read keeps its rows (1.9)**: an update that cannot be read keeps its row in its order ("—"),
  and the head says how many cannot be read, never "Up to date"; a to-do list unavailable before its items came, or
  gone, keeps its head, a still "+" and the five rows it declares, still bars on the page's fill; a room keeps its
  humidity's place while its thermostat cannot say whether it measures one. A room's things and the house's
  automations are found, not named: one gone from the house is gone from them (#39).
- Flow diagrams: see § Energy (1.4) — contacts on the house are slots 20 px of arc apart, every arrowhead ends its lane.

## Colour — one theme, palettes chosen live

- **One theme, "Fluvy"**, carries the default look (Linen, Soft). Every other palette and shape is applied live by the bundle's look engine from Fluvy's settings (the house's, or a person's own): no palette has a theme file of its own, and nothing has to be picked in a profile. The engine and the theme file are written by the same function (`@fluvy/tokens/runtime` `lookDeclarations`).
- **Two lines.** *Pastel* (the soft pool: Linen, Sand, Sage, Mist, Clay, Slate, Harbour, Dusk, Ember) and *Electric* (the tint trio Blaze, Flamingo, Iris; the solid pair Volt, Mint; Noir, dark first). A palette is a seed: page, card, accent, fill, on-fill, and for the electric line `character: 'vivid'`, `fill: 'tint' | 'solid'`, an optional `highlight`, and the device colours it moved aside (`states`, `statuses`) or made its accent (`twin`). The seed is what ships: the build adjusts nothing on the electric line.
- **Electric = the accent is a graphic colour.** It draws icons, strokes, curves and fills at full chroma (>= 3:1); its text form `--fluvy-accent-text` (links, link buttons, a calendar's month) is the same hue taken to 4.5:1. In a soft palette the two are one colour. It keeps at least 80 % of the chroma sRGB holds at its hue and lightness in both modes. Device colours keep their own hues (no pull towards the accent), and the accent is never mistaken for one (ΔE2000 ≥ 8): the one it lands on becomes its **twin** (Mint's "home" is its green), the others step aside.
- **Solid fills** are the colour itself with black or white on it by contrast; a resting icon circle then carries only a wash of it (`--fluvy-wash`, up to 32 % over the card in light, backing off where an ink would drop under 3:1; in dark the lifted neutral surface, `--fluvy-wash-base`), so only what is on is loud. A status's fill sits a step deeper than the device colours' (a warning never reads as gas), and any two fills stay ΔE2000 5.5 apart. What is drawn on a solid tile takes the fill's ink (`--fluvy-solid` 100 %: a black switch track with a thumb in the tile's colour, black ticks and knob ring, no glow; labels and units in the on-fill ink at 72 %); on a tint (`--fluvy-solid` 0 %) the tone's own ink reads, as it always has. A tint plate always lets its own ink read as an icon (3:1): the plate steps paler until it does.
- **Primary action** (`--fluvy-primary`, `-hover`, `--fluvy-on-primary`): the round play button, the "+", a command row's first, a checked to-do, the calendar's selected day. Its hover steps away from the ink on it. The accent with its ink on a tint palette; on a solid one the fill with its black (ref Volt's black-on-periwinkle), never a black glyph on a mid-tone.
- **Information** (`--fluvy-notice`, `-fill`, `-fill-border`, `-on-fill`; the `notice` tone, a severity's, never a
  card's choice): what is information, not a warning (an alert of severity info). It is the palette's accent — its text
  colour as the ink, so a count reads at 4.5 — where the accent's fill and ink stand ΔE2000 5.5 from the warning's and
  the danger's in both modes, else the status info (the blue): Ember, Sand, Clay, Blaze and Flamingo take the blue, the
  rest their accent. One choice for the palette, the same in light and dark; a status, so a card's own colour leaves it
  be. Gated in the build (`roles/notice-separation`, its ink as text, its on-fill) and over every preset, the
  community's palettes and custom ones of each character, base and fill, warm accents among them.
- **A surface read by its edges (1.19, #154).** A palette says how a card stands off the page: `surface: fill` (the
  default, every preset's: the card a step lighter than the page), `line` or `ink`. On a line surface the page and the
  cards are one colour, the ground a card rests on (the card's white in light, the page's charcoal in dark; a dialog,
  a menu and a sheet too), and what sets a card off is its **edge** (`--fluvy-edge`): the strong hairline taken as
  deep as its gate asks, 3:1 against the page in both modes (WCAG's bar for what is not text; the strong hairline is
  1.9), or with `ink` the text's ink, as on a printed sheet. The edge closes what stands on the page's ground (a card,
  a tile on or off, a scene, a chip, a button or a field there, the dashboards' pills) and what lifts off it (a menu,
  a sheet, a drawer, a toast, the wall's corner and its way back); out of reach, the same edge dashed (a quiet card,
  the edge whole). **Nothing casts a shadow**: `--fluvy-shadow-lift` is that edge as a ring, the knob's drop is none,
  and every shadow or glow a card draws itself is taken at the palette's share of it (`--fluvy-shade`, 0 there:
  `rgb(0 0 0 / calc(0.25 * var(--fluvy-shade, 1)))`); the mesh is flat (every stop the page). **Inside a card nothing
  moves**: the two steps the page and the card stood apart by are both still on screen, the second as the **inset**
  (`--fluvy-inset`: the page's grey in light, the card's in dark), which is what the page's fill drew inside a card (a
  chip, an option, the stepper, a field, a track, a resting neutral circle, a room's inner tiles) — so every ink,
  hairline, fill and status is the one the same palette has filled, each on a ground it was fitted to. Every rule that
  filled a control with the page reads `var(--fluvy-inset, var(--fluvy-page))` (the name a washed card already gave
  its inner fills, 1.9), a closing hairline `var(--fluvy-edge, var(--fluvy-border))`; a filled palette declares
  neither, nor the shade, so it draws as before to the value. Gated in the build: `surface/edge-on-page` in place of
  `surface/card-on-page`, every `-on-page` ink again `-on-inset`, the dark lift read off the inset. Home Assistant's
  names follow (its cards' border and its bottom sheet's the edge, its fields and resting switch the inset, a line
  under the header, the edge between the sidebar and the page). The community's **E-ink** is the first: `#ffffff`
  with `#95958e` (3.01), `#0f0f0c` with `#60605d` (3.04).
- **The house's status colours (1.9).** Warning, danger, success and notice are each **Auto** — the palette's own,
  exactly as before, the default — or a colour the house picks (§ Settings panel, Status colours), over every palette, a
  person's own too. A pick is the status's whole family on the palette it sits on, in each mode, derived as the
  palette's own statuses are and at the hue picked: only lightness moves (and the chroma sRGB cannot hold there), and
  only as far as the gates ask. The ink is the pick itself, taken deeper (lighter in dark) until it reads as text on the
  card and the page (4.5) and as a glyph on its resting circle (3) — #47's `#dc630b` (3.5:1 on white) is `#b04c00` in
  light (5.4) and itself in dark (4.9). The fill is the palette's plate for a status (a pale tint at the profile's fill
  lightness; on a solid palette the colour itself a status's step from the device colours) in the pick's hue and chroma,
  paled until the ink reads on it at 3; its hairline 1.35; its ink 4.5 and its 80 % state line 4.5. Warning, danger,
  success and notice stand ΔE2000 5.5 apart, fill from fill and ink from ink, in both modes: a pick too close to another
  status first takes more of its chroma into its plate (up to 2.5×), then a deeper plate (up to 0.06 L towards its ink),
  and its ink up to 0.05 L deeper — never another hue; where that does not set them apart, it stays as it was and the
  panel says so. The family is written where the palette's is: `--fluvy-<status>`, `-fill`, `-fill-border`, `-on-fill`,
  and Home Assistant's `--warning-color`, `--error-color`, `--success-color`, its `--ha-color-*` status scales and quiet
  fills; Home Assistant's colour *names* (red, orange, green) stay the palette's (`named`): a name is a colour, a status
  a role. `--fluvy-palette` carries the picks after the palette's key (`linen|warning=#dc630b`), so a card that derives
  a colour in script (a lit surface in the warning, a series' ink) derives it on them, and a change of them is a new
  key: every card looks again. Gated in the build over every preset, the community's palettes and custom ones of each
  character, base and fill, both modes, with an orange, a yellow, a red, a green, a grey, a blue near the accent and the
  accent itself as the pick, for each status.
- **Armed** (`.fv-btn--armed`): a button whose second tap acts at once (an alert's bulk action, a schedule's Delete)
  says so on the danger's fill in its on-fill ink — 4.5 and more on every palette and mode — under the pointer and the
  focus too: the hover only firms its hairline in the danger's ink, as a filled tile's does.
- **Highlight** (`--fluvy-highlight*`): a second brand colour, the accent where a palette has none, always a **fill with its on-fill ink** (never a stroke, text, chart or the primary action), at most one per region. It marks *here*: `--fluvy-selected` / `--fluvy-on-selected` fill the open tab (ink on a soft palette, the highlight on Volt and Iris); and, only on a palette that has one, *you* and *today* (`--fluvy-mark` / `--fluvy-on-mark`: the avatar, the calendar's today). Where a palette has no highlight there is no mark, and those places keep their accent design (on a solid palette its fill, never a dark ramp of it). Today keeps its colour when it is the selected day; another selected day takes the primary fill. Beside the mark (the greeting's avatar) the rooms' "here" is the ink pill, so the region holds one highlight: on a palette with a mark the rooms row always takes the ink pill, and the highlight's "here" is left to the settings panel's tabs.
- **Custom palettes** go through the same derivation and gates, whatever colour is picked: an electric pick keeps its share of the gamut when its line has to go deeper to be seen (a pastel pink becomes a hot pink on white), the device colour it lands on becomes its twin, and crowded status or device colours turn a few degrees aside (at most 32° for a device, 24° for a status: a warning stays amber) until nothing is too close. "Electric" is asked of the accent only as far as the pick is: a dusty rose stays a dusty rose.
- **Colour per card (2026-09-28; on the first frame, 1.9).** A card's `color` is *which colour that card is*: one of Home Assistant's colour names (its picker's, and the three its YAML knows besides — `primary-text`, `secondary-text`, `disabled`: the palette's own inks), or a colour typed — a hex of any length (an opacity is dropped: a colour is drawn solid, so its gates hold; none at all is no colour), `rgb(…)`, or any CSS colour the browser reads (through a canvas; nothing where there is none). `primary`, `accent`, `none` and `state` are nothing: the card keeps the palette's accent. It stands in for the palette's accent inside the card (its chart's line and fill, its icon circle, its gauge's ring, its lit light — the accent's twin — its primary action, its ramp and graph series; the highlight too where the palette has none of its own), and nothing else: surfaces, text, the neutral ramp, the status and device tones and every Home Assistant name stay the palette's. The family is derived on the very palette the card wears (`--fluvy-palette`, written by the theme, by a look applied live, and by the cards' own fallback where no look reaches them) in the mode it is in, through the palette's own accent arithmetic (`deriveAccent`: the same ink fitting, fill legibility, on-fill and graph gates; a pick whose series sit too close stretches their tone stagger until they stand apart), and written into the card's shadow root on its children — never on the host, whose computed values the card reads — without `!important`. **The palette is read once the fallback is on the host:** `no-theme` and `dark` are reactive but never reflected by Lit (a frame late); `syncTheme` writes them itself (`wear()`) before it reads a token, so a card derives on its palette from its first frame — on a dashboard that does not wear the look, and in the card editor, whose preview is a new card on every edit (#40). A grey is drawn on the grey ladder (below). A part with a colour of its own and no tone is drawn in the accent (`toneOf`); a device tone (a fan, a heater, a speaker) is never recoloured. An item whose `color` is `primary` or `accent` wears the palette's own accent (`data-accent="accent"`), inside a card with a colour of its own too; an item with none wears the card's. Home Assistant's colour names resolve through one table (`NAMED_COLORS`), the same the theme writes them from, each in the tone Home Assistant gives it (pink the armed rose, cyan the water, teal the presence green, brown the gas): a card asking for teal is the teal every Home Assistant surface shows. The editor offers Home Assistant's colour picker. Its swatches show the palette's colours where the edit dialog wears the look — on a dashboard that wears it, the dialog is marked as its panel is, and the preview looks for the theme again whenever that mark moves; elsewhere they are Home Assistant's own (black and white as `#000` and `#fff`) while the card draws the ladder (recolouring them is not built). A `card_color` reads None in the picker until one is chosen.
- **The grey ladder (1.9, #40).** Black, dark grey, blue grey, grey, light grey and white — and any pick that close to grey (chroma under 0.03, or within the palette's own greys' peak, whatever its rounding) — are six rungs of one ladder in the palette's own greys, never lifted into the accent's chroma band, where a grey read as a colour nobody chose (Linen's black a beige, blue-grey violet, blue or green on Iris, Volt and Mint; white a near-black glyph on the electric palettes). A pick's place on the ladder is its OKLCH lightness between the names' own (the neutral ramp's 05, 40, 50, 60, 80 and 95), so a typed `#000`, `#333` or `#fff` lands on it too (`ladderPosition`). Each rung keeps the palette's greys' hue and chroma; a grey that leans elsewhere keeps its lean as a whisper: blue-grey is Home Assistant's own cool (#607d8b's hue, chroma 0.022), in the theme's `--blue-grey-color` too.
  - **Light:** black is the text's glyph (a black glyph) on the deepest grey plate its near-black words and their 80 % state line still read on; each rung up is lighter in its glyph and its plate; white is the palest plate an "on" surface may be (5.5 off the card, as any colour's fill) with the palest legible glyph, and **an outlined disc** at rest: its plate's hairline round its resting circle (`--fluvy-accent-ring`, the accent tone's `--tone-ring`; every other family says transparent, so an item in a white card has no ring).
  - **Dark:** black is the plate under the card (5.5 below it, or as deep as there is) with the dimmest glyph still legible — it never turns white; the other rungs lift above the card, white a near-white glyph on the palest plate a light word still reads on.
  - Between the ends the plates stand an equal CIEDE2000 step apart and the glyphs an equal step in lightness. A plate seen on the card (1.6) keeps a rest wash that is seen too (1.18), as `tint: always` asks. A solid palette's resting circle is still its wash of the plate (none in dark: the glyph alone tells the rungs apart there).
  - **Gates** (build tests, every preset, the community's palettes and a custom one of each character, base and fill, both modes): never above the softest colour's chroma (0.038); glyph 3:1 on the card, the page and its resting circle; on-fill 4.5 and its 80 % state line 4.5; hairline 1.35; on vs off 5.5; plates and glyphs strictly ordered; neighbours 5.5 apart, plate and glyph together; the lit light (the accent's twin) the rung itself.
- **Exact colours (1.25, #250).** A card may wear the colours it names as they are named, not as the palette's tones
  of them: its own `exact_colors: true`, or the house's *Exact colours* (§ Settings panel, Cards; off by default, and a
  card's own `false` wins). A name is Home Assistant's own value (`HA_STANDARD_COLORS`, the table a bulb asked for a
  name glows too: amber `#ffc107`, deep orange `#ff6f22`), a hex is as typed. It reaches every colour a person names —
  the card's `color` and `card_color`, an item's, a state's, a threshold's, a chart's series, the house's set of series
  colours (`--fc-exact` beside the two fitted ones, worn under `:host([exact-colors])`), a lit bulb's own — and none of
  the palette's (its accent, its statuses, a device's state, an item named `primary`). The family is drawn in the colour
  and kept legible (`build/exact.ts`): the ink (a glyph, a line, a bar, a ring, the first graph series) is the colour
  itself, whatever its contrast — a pale yellow line on white is as faint as Home Assistant draws it; the fill is the
  colour on a solid palette and a fifth of it over the card on a tint one, as Home Assistant's tile draws its icon's
  plate, its hairline fitted 1.35 off it; the words on the fill and on the colour are the palette's black or white,
  whichever reads, taken to 4.5; the text form (a figure, a link, a reading in its band) is the colour taken lighter or
  deeper, lightness only, only as far as 4.5 on the card and the page; the hover, the primary action, the ramp and the
  other series follow from the colour's own hue and chroma, never the palette's band; the rest wash, the lit surfaces
  and a card's own surface are derived from that fill as any colour's are. The table and the arithmetic are a chunk of
  their own, fetched by the first card that asks (its first frame waits for it, as a see-through card's does for its
  sheet), never by a house of palette tones; the derivations a card keeps are kept apart from the palette's
  (`|exact` in their keys).
- **A card's own surface (1.7, the second exception).** `card_color` tints the card itself: `--fluvy-card` becomes a
  wash of the colour's fill over the palette's card (`surfaceWash`: as much of the fill, up to 40 %, as keeps the
  primary and the secondary ink at 4.5 and the fill's hairline at 1.35 over it; with none to spare, the card itself),
  and `--fluvy-border` becomes the fill's hairline, so the card's edge and every divider in it say the colour. Both are
  written by the card's `AccentSheet` on its children, beside the accent's family, so everything that paints with the
  card's fill (a knob's halo and face, a resting icon circle's mix, the focus ring, a chart's strokes and halos)
  follows without a rule of its own. It is independent of `color`: the surface and the accent are two choices. The
  page fill, the inner tiles' ground, the inks, the tones and the statuses stay the palette's; an item that is on keeps
  its full fill; a card that is off or unavailable keeps the neutral skin (a state is never covered). Not on the
  greeting, a heading or the tabs, which have no surface of their own. The gate runs in the build for every palette,
  mode and pick.
  What sits inside it on the page's fill — a round, an action, the stepper, an option, a chip, an inner tile, a
  resting neutral circle — takes the wash's own deeper step (`--fluvy-inset`: the same share of the fill over the
  page, down to where the words read at 4.5; the page's fill on any card without a wash), never a hole of the page's
  colour in it (1.9). Where the words would not read on the wash's deeper step, it gives up some of its colour (less of
  the fill over the page) while it keeps half of it (a grey any of it: it has only its depth to keep); past that (Volt's
  light page leaves a colour no room over it) it keeps the colour whole and gives up depth instead, the share over a
  ground lifted from the page toward the card as far as the words need, flush with the wash at the most: never a hole of
  the page's grey in a coloured card. Then it **stands off the wash** (1.27, #287: a wash near its whole fill, a tint's
  lit thermostat, left its chips and tiles the card's colour): at least as far as the page's fill stands off a plain
  card, a plate's step at the most (`GATES.feedback`, ΔE 3; `insetApart`), its lightness alone walked deeper while
  its words read, else the wash lifted as far (a light wash at its words' limit, as most tints are lit: a raised plate,
  the plain-card discs' side). Gated on every palette (presets, community, custom) in both modes, a card's own colour,
  every tone, a lit light in every bulb colour and white, at rest and lit: the words at 4.5, never the bare page, at
  least half of the wash's colour kept over the page (a raised plate a plate's step off the page), and the step off the
  wash. On a tiles group the colour is each tile's surface: the group has none of its own.
- **An item's colour, at rest too (1.6, the one exception to "surfaces stay the palette's").** Lists of things
  people tell apart by colour take a `color` per item: tiles, scenes, tabs, people (a ring round the avatar: a picture
  would hide a fill), openings (its circle), rows, bars, stat tiles and lights. Its fill shows while the item is on (the
  default), and the house may ask for it at rest too (`tint: always`, on tiles, a tiles group, a room's tiles, room
  lights' tiles, scenes and tabs). A tile with no colour of its own takes its tone's rest wash, as a light card at
  rest does (`data-surface`, `litSurface` at rest: two fifths of the most of the fill everything on it reads on; an
  inner tile its deeper step over the page, with the tone's hairline) — 1.10, #58; a scene and a tab with none keep
  the card's surface. A colour never covers a status: an open window, a jammed lock stay the warning's, circle, fill
  and words. Only a `tone` asked for by name outranks a status (the house's choice): the circle and the fill take it.
  At rest it is the item's rest wash (`--fluvy-accent-rest`, `-rest-inner` over the page on an inner tile) with the
  fill's hairline; on, the full fill as ever. The rest wash is as much of the fill, up to 40 %, as keeps the words on
  it — the primary and the secondary ink — at 4.5, derived per palette, mode and colour and gated in the build for all
  of them: a tint palette's pale fill takes the 40 %; a solid one in dark gives about a quarter, still 1.18 or more
  from the card. In a tint palette the whole way from the card to the fill is about 1.25, so the rest wash and the
  fill are close in lightness: on and off are told apart by the icon circle (filled when on), the fill's step and the
  state's word. The words keep
  their usual ink. A named colour is Home Assistant's tone on the palette (amber is the lit light's own hue, 1.25,
  #250: a light that is on is the palette's accent, amber never is): the palette keeps its harmony, and a hex picks its
  hue (exactly, with exact colours, above).
  **A lit light in its bulb's colour (1.9, #41)**: tiles, a tiles group, a room's tiles, a room's lights row (the
  colour of what is lit, by brightness) and an entities card's light rows wear a lit colour bulb's colour
  (`light_colors`; the house's where the card says none, off), a white its warmth (`light_whites`, 1.10), an off light
  the palette's — by the rule every light follows (§ Light colour): an item's own `color`, then its `tone`, then the
  bulb's, then the card's `color`, then its `tone`. The room lights card keeps its own default (on), and its rounds
  and chips, like every surface of a light, show the colour a light last glowed while a flip waits.
- Text on a filled surface uses that surface's on-fill ink (a tile's state line, a scene row's time), never the page's secondary.
- Gates (build and tests, every preset and custom combinations): text 4.5, icons and graphics 3, ink on fill 4.5, icon on its resting circle 3, hairline 1.35, card vs page 1.18 (light), dark card lift 4–6 pp, ΔE separation of series and roles. The grey ladder's own gates are in its bullet above.

## Settings panel

- One centred column of cards (760 at most; the phone's 16 gutter). Its breakpoints are its own width (inside Home Assistant the sidebar takes part of the screen): from 648 it is laid out as on a desktop (12 gaps, the wide tabs); the preview takes the desktop card sizes when it has 672 of its own (a 760 panel); from 1184 the preview leaves the column for a 400 side column of its own, sticky (scrolling within itself when taller than the window) and on every tab — the look's preview, or the automatic dashboard's on its tab. Narrower, the preview closes the tabs that have one.
- **The Dashboard tab's preview** draws the lights in the chosen size, the thermostat in its variant and the energy flow in its style — on the house's own meters when it has any (the automatic dashboard's detection: the energy preferences, then the words), on made-up ones (sun, grid, a charging battery) when it has none.
- **Settings file**: Export writes everything Fluvy keeps — the house's settings, this person's, the automatic dashboard's options (not the house's own entities), the version and the date; Import restores them (the dashboard's options when the house has an automatic dashboard).
- **Backups keep everything (1.11)**: every setting of the house's or a person's lives in their settings (parsed, defaulted, versioned: `HouseSettings`, `PersonalSettings`), which Home Assistant keeps in its frontend data, so a Home Assistant backup and the settings file both carry it — the Charts tab and the house's series sets too (`panel.test.ts`, "exports every setting"). A setting of one device (*This device · Size*, a wall) says it stays on that device.
- **Tabs**: Appearance, Charts, Scope, Dashboards, Wall, Preferences — a tab row (14 px face) on the card surface, the open one in the selected ink. A phone scrolls content-sized pills and keeps the open one in the middle, fading only where the row goes on; a wide panel fills the column with the six equal tabs on one line. Fluvy's own facts (the About tab until 1.4) are Preferences' last card, *Fluvy*: its version as the head's sub, the look in use and the Home Assistant pages it styles as rows, the settings file as a label over the equal Export · Import pair with its hint under, and the house's reset row (an administrator's).
- **The panel wears the look being chosen**: a tap on a palette or a shape re-skins the page it was made on; the preview shows the real cards at their real size (desktop tiles 152 beside the thermostat's 312).
- **Nothing saves on tap (2026-09-19)**: every tab edits, and the edit is shown before it is saved — the look on the panel itself; where it applies, the frame and the menus' icons on the whole screen (the look engine's preview); the language and motion of the cards on the page. An edit back to the saved value is no edit, and an edit clears itself when Home Assistant hands the saved value back (no flicker to the old one). The Dashboard tab previews its cards (the lights as large tiles or rows, the thermostat in its variant).
- **Pending changes**: a bar in a dock at the foot of the column, in the flow (it never covers the last card) and sticky (at hand while scrolling), on every tab: what changes (one change in words, each part from → to: "Linen → Volt · Soft → Round", "Floating frame · Off"; several: "3 changes"), Discard, and how to save: a changed look as an equal pair, for the house or only for me (one accent "Apply for me" for someone who may not change the house's), the pair sharing the row while both words hold half of it with 8 on each side, as a chip's do, else one a row, each the whole width (French and English at 360, German and Dutch at 412); anything else one accent Save. The "Saved" notice sits in the same dock. Enter 220 ms, leave 160 ms, transform and opacity only.
- **Gallery**: three a row at every width (108 / 216 cells), Linen first; each palette a miniature of the product (its page, an on tile in its fill with an icon circle and lit ticks, an off tile in its card, its highlight); the chosen one on the accent fill with a check. Custom is a builder row of its own under both lines.
- **The Charts tab (1.11)**: the house's charts chosen as the look is — every change shown at once on the tab's own
  drawings and on every card of the page that names no style (the look engine's preview sets the house's chart
  settings), saved from the bar ("Charts · Style · Soft"). Four cards and the preview: **Style** and **Gauges** as the
  house's Apple-like tiles (the palettes' swatch: a picture over its name, the chosen one in the accent's fill with a
  check), two a row on a phone and four on a wide panel, a last row short of them sharing the width among its own
  (the eleventh gauge takes a phone's row whole, the last three share a wide panel's); each picture is the engine's
  drawing on the card's surface in the fine settings chosen — a day of temperature with its forecast after two thirds
  (the bars styles on a day of energy, twelve slots), a control gauge on 62 % in a 116 picture that is the small dial's
  own height (its disc on the grid; the ring and the ruler centred), each moving gauge on a reading of its kind
  (21.5 °C, 620 of 1,000 L, 1.8 kW …), moving as it would.
  **Details**: the fine settings the chosen style draws with, a label over a row of chips each, never one it does not
  draw with (the engine's `HOUSE_ACTS`); classic offers none and says so in one line; the Waves of a moving gauge
  while the house's gauge moves; **Motion** as the last row, a switch. **Series colours**: rows as the custom
  palette's (a picture of six rounded columns in the colours, the name, a check when worn) — the palette's six first
  (its `--fluvy-graph-1…6` as the look being chosen derives them in the mode on screen), then the house's sets; under
  them *Edit this set* (the one worn) and *New set…*, or the line that says twelve are kept.
- **A set of series colours**: its editor is a card of its own under them — the name (24 at most); **Colours**, the
  set's six as dots on the picker's columns (six a row on a phone, the first six of twelve on a wide panel), each a 36
  dot in its 44 with its **mark** — the palette's glyph where it follows the palette, a lock where it is fixed — the
  one being picked ringed in the accent with the card between; under them the colour being picked: its number
  (15/600) and its mark in words as a pill at the row's end (*Follows the palette* in the accent's fill, *Fixed* in
  the neutral one, fitted, 14 px sides, its glyph 16); then the **picker**: *Series* (the palette's twelve), *Tones*
  (the accent, Success, Warning, Danger, Notice, the lit light), *Energy* (Solar, Grid, Battery, Water, Gas, House),
  each a label over a row of the house's colour dots (six a row on a phone, twelve on a wide panel, every group on the
  same columns), each dot drawn by its token in the look being chosen and the mode on screen, named by its word (its
  tooltip and its label), the chosen one with its check; and *Custom*, the hex field with the system's well (on a
  colour of the palette's it shows that colour's hex here, to start from; a hex typed makes the colour fixed). **New
  set…** starts on the palette's six, named, so a new set follows the palette until a colour is made fixed. Then the
  check (two colours closer than 8 ΔE2000 as each mode wears them — "#2563eb and #2463ea …", "Series 1 and Accent are
  too close to tell apart" — on both cards, or on the one where fitting brought them together, in a warning panel; or
  one quiet line when every colour passes), the two modes side by side drawing six lines as each wears them, Cancel ·
  Save set as an equal pair, and *Delete this set* for one the house keeps. A set keeps its hues and each mode wears it
  as § Charts (1.11) → Colours says, so the check says only what fitting cannot fix. A set's row pictures it as the
  mode on screen wears it: a palette's colour by its token, so choosing another palette recolours a set that follows
  it at once, and leaves a set of hexes as it was. It is kept at once (as palettes are) and worn as an edit for the
  bar.
- **Both modes side by side** (the Charts preview, the set's check): two equal cards, each in its mode's colours (the
  look scoped to `.pn-day` and `.pn-night`), its mode's name as a label over its drawings — a sensor's day 120 tall
  with its bubble where the style shows one at rest, the day's energy as bars 64 tall, the house's gauge (a dial or a
  ring at most 112) — the light half keeping a light card's fills in a dark panel. Motion off: every drawing its
  resting frame, the bubble with it.
- **Custom palette builder**: the accent examples are the style's own — twelve pastels (L 0.85, C 0.08) or twelve electric colours, hue for hue, so changing the style keeps a listed pick's place; any colour can still be typed or picked. The highlight says what it does under its label (you and now: the avatar, today, the open tab), and the preview carries the greeting, whose avatar wears it. A colour dot's edge is its own colour a shade deeper (a grey ring stair-steps round a saturated dot).
- **Only on dashboards while Home Assistant wears Fluvy**: when the profile's theme (or the house's default theme) is Fluvy itself, every page wears it whatever the scope. Choosing "Only dashboards" then shows why in a note, with Home Assistant's own way back: the profile's theme picker event (`settheme`, theme `''` = the default) for the person; `frontend.set_theme` for an administrator when it is the house's default.
- **Scope → Everywhere** offers what belongs to the whole app: the floating frame and **our icons in the menus** (the sidebar's glyphs and Settings' icon circles; off, Home Assistant draws its own). Both are the house's, apply live on every screen, and are shown read-only to someone who is not an administrator.
- **Appearance → Lights (1.9, #41)**: what a card of lights does where its own config says nothing — *Show their colour*
  (Never · When on · Always: a light card's `tint`) as a full row of chips under its label, and *In their bulb's
  colour* (a switch: `light_colors` on tiles, rows and rooms) — a white then by its warmth, each card's own
  `light_whites` (no house setting). The house's, an administrator's (read-only for
  everyone else), off until chosen; shown on every card of the page at once, saved from the bar ("Lights · Show their
  colour · When on"). "Never", not "Off", beside "Show their colour": a light's own off is another thing.
- **Appearance → Status colours (1.9)**: one card under Lights, a block a status — Warning, Danger, Success, Notice —
  each its label over a full row of two chips, *Auto · Custom*. Custom opens the house's colour picker under them: six
  dots round the wheel (red, #47's orange, yellow, green, blue, violet; a row of six at every width, filling it) and the
  hex field with the system's well; it starts on the status's own (the warning on the orange, the danger on the red, the
  success on the green, the notice on the blue) and keeps a colour already picked. Where a picked status still sits
  close to another after the engine has moved it, the house's helper text says so under it ("Close to Danger: the two
  may be mistaken for each other") — nothing is turned aside. The house's, an administrator's (read-only for everyone
  else: the chips still, the dots and the field read only), Auto until chosen; shown on the panel and on the page at
  once, saved from the bar ("Status colours · Warning · #dc630b", "… · Auto").
- Choices inside a card share one rhythm (8 between cells on a phone, 12 on a desktop) and are laid out by measure, as a card's chips are: as many a row as their labels suggest while every word holds its cell, else fewer (three go two and one, the third across both: pt-BR's "Quando ligado" and es' "Al encenderse" on a phone), never a word cut; a label binds to the row under it; prose wraps; a destructive action (Reset) arms on the first tap and says so ("Tap again to reset", "Cancels in 4 seconds").
- **Preferences (2026-09-28)**: the language is the dropdown above — *Automatic* first, with the language it resolves to as its hint, then Fluvy's languages by their own names with the English name beside (eight chips before); the panel speaks the chosen language at once, before it is applied. Under the switches, a row opens the translating guide (`docs/translating.md`) in a new tab.

## Activity page (`/logbook`, 2026-09-19)

- **One scroll, and the rail is its scrollbar** (the native one is hidden). The time rail is the vertical ruler of the language: 2 px ticks centred on the axis (an hour, a label every three on the near side, "24" at the end of the day; over 36 h a tick per day and the day's number in the middle of its band), the histogram on the far side growing outward (whole pixels, a square root so a quiet quarter stays readable beside a burst of hundreds), the **part on screen lit** — drawn on the axis itself, a 2 px accent line from the knob to the foot of the screen (at least 8 past the knob's halo, so it never vanishes — but at the very end of the scroll, where the knob rests on the rail's foot and there is no room below it), with its ticks and bars in the accent — and the **36 knob** with the page's colour as its halo. **Whole or absent:** a tick, bar or label the halo would reach goes, whole (opacity, 120 ms), while the knob is over it; the dotted future stops 6 short of each tick it crosses. At rest the scale is the secondary ink at 80 % (3 : 1 on the page, a graphic); lit, the accent. The histogram is scaled to the busy stretches (twice the 90th percentile), not an outlier's: a restart's hundreds run the whole room with a 2 px notch, and the rest of the day keeps its shape; a bar eases to a new count (a filter, a live entry), and another period's histogram crossfades in over the last one, which holds its place while the next loads. The bubble sits left of the knob with its tail on it: the time, and how busy that stretch was. A mouse scrubs from anywhere on the rail (a click in the track jumps); a finger only from the knob (its target is 52) — elsewhere it scrolls the page, and a tap jumps. Keys: ↑ ↓ a quarter hour, Page an hour, Home now, End the oldest entry. It is felt as the lamps' rulers are: a light touch when the knob is taken (or a tap jumps), a selection tick at every hour crossed (every day over a long period), a medium one at either end. Every haptic of Fluvy — cards, rulers, dials, the rail — goes through `@fluvy/ui`'s `haptic()`: the person's Haptics preference holds for all of them, and ticks from one source are thinned to one per 60 ms. Desktop rail 88 wide beside the 720 column; phone 44 with the axis 28 from the screen's edge and, while a finger holds it, a strip of the page's ground (faded in over 12 px, never a hard cut) with the hours — a week's days — on it.
- **The scroll ↔ time map** runs through the rows (a row settles right under the pinned hour header), each hour's header (the quiet part of an hour is its header) and the start of the day, which is **the end of the scroll**: the last screen is the oldest hour, its header pinned over its rows and the start of the day (the page's foot leaves exactly that room, measured), and whatever lies past it maps there. An hour off screen is not laid out (content-visibility) and keeps the room of its rows at a real row's pitch; a long jump **chases its row** — measured again each frame as the hours it passes are laid out — until it sits under the header. After a scrub, a tap or a key the knob is pinned to what is shown until the reader scrolls by hand. Under the start of the day, the way on to the day before (a quiet button with its date).
- **Timeline rows** are the two-line list rows: 64 tall (12, the 40 circle, 12), the time 52 (72 for a 12 h clock) right-aligned, the 40 icon circle (20 glyph) for what people look for and an 8 dot for the house's small print (sensors, settings), name 15/20 over 13/16; a wrapped line stays on the 4 grid (84). **One spine** runs through every node and every hour header (an 8 hollow node on it), dashed across a quiet half hour, down to the start of the day. The hour header: its time in the time column, its count and a hairline in the text column; pinned, it gets its edge.
- **State pill** (the timeline's): 20 tall on the name's line, 8 sides, the from pill quiet, the to pill in the state's tone when it is on, dashed when unavailable; "from › to" is one unit and wraps as a whole. Moments (a button pressed, a doorbell) are neutral circles; runs of automations take the accent.
- **Folding**: restarts (the stop, what was written while down, the start, what came back in the next ten minutes — never what a person or an automation did), bursts and repeats are one row with a chevron; a row's detail opens under it (a card on the text column: When / Change / Trigger / Cause / Where, then equal 48 buttons — More info, Only this, History or Traces, Device). The buttons' layout is **measured, not a breakpoint**: one row of equals when every label fits its cell (12 px sides) in the page's language, else the main one alone and the rest in pairs, else one a row. The cause is a way in (its glyph, its name · what it is, ›); what it is goes when the line has no room for it. **Only this** is a quick look, not a choice of sources: the day narrowed to that device, nothing remembered, and the narrowed line's **Back** returns to the filter and the sources it came from.
- **The floor is 320** (a phone at its smallest, or zoomed): every moment is checked from 320 up, page and card. A button whose label cannot keep its 12 px sides even alone takes 8, then two balanced lines; the eyebrow drops the weekday ("Today") when the line cannot hold both; the way to the day before takes the date's short form, then "Previous day".
- **Text is never cut** but for names: the day's title steps down (32 → 24 on a desktop; the phone's short form 24 → 20; still too wide, its two ends — or its words — go on two balanced lines), state pills never shrink and are sized in layout (the canvas knows no font features; `@fluvy/ui`'s `textWidth` measures with them), "from › to" wraps as a unit and breaks after its arrow only when wider than its whole line, a burst's or a repeat's entry puts its change under its time on a short line, a line of parts ("135 changes · 3 runs · 1 restart", a detail's date · time) drops the "·" of a part that starts a line. The desktop layout starts at 720 (where its day header fits).
- **Filters** are the language's chips (a 36 pill in a 44 target): on a desktop, one row or two balanced rows of equal cells (5 · 5) — never more; when two rows cannot hold the labels, and on a phone, a strip of fitted pills (wheel and mouse drag too, faded at its ends). A filter that would change nothing is not offered: no row for one entity, on an empty day, or when every chip would show the same count; while searching, the counts are the search's.
- **Dates**: presets on top (Today · Yesterday over Last 7 days; a week is two taps on the grid, so the presets stay one short row), the language's calendar choosing a period, on seven equal cells (44 in the popover, wider in a phone's sheet, 41 wide × 44 tall on a 320 phone), the chosen days one band (its ends filled), the hours of the first and last day in **our time field** (hh : mm in the house's clock, and the day's half on a 12-hour one; digits, ↑ ↓, a whole segment moves on; a whole last day reads 24:00, or 11:59 PM on a 12-hour clock, where 12:00 AM would read as the day's start), one accent Show — kept back, with the reason under it, while the end is not after the start. Field labels are the fields' 13/500. A popover (radius 16) on a desktop; a bottom sheet with a grabber, its title and close on a phone, Show 24 over the phone's home bar on both pages (`fv-drawer--dates`, 1.21, #190: the History's stood on its 16, the bar's inset left out). The picker says only the pages' shared words (`page`), so every page that opens it holds every word it says (the History page showed the raw "from" and "to" in 1.8.0, when the two were the Activity page's own). **Sources**: a drawer out of the floating frame in its shape, hosting Home Assistant's own picker.
- **Who did it** (1.25, the house's `activityWho`, off until chosen): the person behind an entry is a **face** — their picture, over their initials that show wherever it will not load; a person's initials on the accent fill, an account's (a tool's, an integration's) on the card's fill with its hairline, as the quiet circles. In a row it is 16 and fills the second line's 16, so **a row never grows**: after a run's (or an action's) name when a person's tap fired it ("Good night ⊙", spoken "By Ana", Home Assistant's own words), else in place of the person glyph, before the name. In the detail, **Who** follows Cause: a 20 face, the name · what they are, › to the person's details (an account is only named); a cause that is that person already takes the face instead. The one reading is "You". Nobody is invented: no account, no face. **By person** is a 44 round beside Sources (the chosen one's 28 face in it, on the accent fill), opening the language's dropdown: Everyone, the one reading, then the busiest; it narrows as the search does.
- **On a card** (a person's preference): the column in its own card (radius 20, hairline), its controls on the page's fill; the room at the foot stays outside the card.
- **A period across midnight** names each day above its first hour, and dates its start ("Start of the period · Sep 16"); a more-info's "Show more" reads **Last 24 hours**, the entity's name as the eyebrow.
- **Motion**: another day — its title turns in from where the day went while the list leaves that way (160 ms; the summary says "Loading…" meanwhile), a skeleton holds the place, the new rows rise (30 ms apart, 10 at most). A live entry opens its place from nothing (grid rows 0fr → 1fr, 320 ms; its clip has no padding, so the row and its spine are where every row's are) with a ring that grows and fades (transform, 1.4 s); counters roll up. "N new" sits in the pinned header's 40 band, whose count steps aside meanwhile. Fluvy's Reduce motion reaches the rail's and the dates' shadow roots too. While the view's file loads, the takeover keeps our bar (Home Assistant's menu on a phone, the page's name) — never a blank page. Layers leave with **keyframes of their own** (an animation that keeps its name is not restarted: a reversed direction alone never ends, and a click-catching scrim would stay) and a timer that removes them regardless.

## History page (`/history`, 2026-09-20)

*(approved at its fifth review round. Three rules it settled hold for every chart of
ours: a mark placed by value sits at its value, a curve drawn from samples reaches the window's own highest and
lowest reading, and nothing is read past the end of the record.)*

- **A card per measure, one scale.** Everything a house measures in the same unit and device class shares one chart and one scale: our smooth curve, drawn only as far as the record goes — a window that runs into the future keeps its room and stays empty, and nothing is read past that end, by pointer or by key. A lone curve takes the card's accent, gets the area under it (a gradient in its own colour, fading to nothing), the band a summarised reading moved between, and MIN / MAX / AVERAGE beneath; several curves take the palette's graph colours — each series the one its entity id hashes to, so a search keystroke, a "+N more" or another window never recolours a room's line — and a legend of a row each (dot, name, its reading at the cursor), with the rest folded behind "+N more" until it is asked for. A chart never draws more series than the palette has colours to tell apart. 44 of headroom over the highest reading is the bubble's, as on every chart of ours.
- **One unit, one precision per card.** The unit is the one a typical reading takes — a house averaging 592 W reads watts in its head, its legend, its bubble, its readouts and its scale marks; one averaging 4 kW reads kilowatts everywhere — so three readings of one measure can be compared by eye. The decimals follow what the card's readings reach in that unit (Home Assistant's own precision wins while the unit is untouched), and a measure that only ever reads whole numbers is written whole. A reading that is not there is a dash, never a zero.
- **What a height means**: two hairlines at what the window actually reached, high and low, each with its figure and its unit at the left. A card of one measure with no device class is named by that measure's own name, not by its unit.
- **One cursor.** A finger on any chart reads every chart at the same instant: the dashed line, a dot on each curve — placed on the curve the chart drew, never on a reading the line does not pass through — the bubble (only where a single curve makes it unambiguous, and leaning into the card's padding rather than let its tail leave the dot), the card's big readout with the instant as its label, and every legend row and state line at that instant. A finger lifts and the page reads now again; a mouse keeps the reading until it leaves. The instant is named at the window's own resolution: the clock through a day, the day and the hour through a week, the day alone through a month of daily averages. Both the charts and the state lines take the keys — ← → a step (Shift, five), Home, End, Escape — and the page says what it reads on one live line.
- **The state lines** are what is not a number: a row each, the busiest first — its name and what it was under the cursor over the window as a bar of stretches, at the card's full content column, so their cursor lands exactly where the charts' does. A stretch spent on takes the accent; one spent doing something else (paused, idle, returning, docked) the neutral ink; one the recorder knew nothing of, that ink striped; a resting one the page's own fill. Under them the same axis the charts carry, and "+N more" for the lines a card will not draw — the same button, in the same place, as the legend's.
- **The window** is the last 24 hours and follows the clock, so a page left open all morning still says what it shows; ‹ Today › walks it by its own length and never into the future, and the calendar opens the pages' shared picker (a popover on a desktop, a sheet on a phone). How it is read follows how wide it is: its own states up to two days, the hour's statistics up to eight, the day's beyond — a month of hourly means draws a comb, not a curve — and a summarised chart says which it is under its title.
- **The axis** names the window's own ends (saying which day they are when the clock alone would print the same words twice) and puts round marks between them — hours through a day, whole days beyond — as many as the width affords, each costing its own measured ink and a gap: three labels on a 320 phone, five or six at 1440, never a label outside the card's column.
- **Its sources** are Home Assistant's own picker in our drawer, with Clear and Done at its foot, and what is picked is kept where Home Assistant keeps it — its links (`?entity_id=…&start_date=…&back=1`) open the same window ours writes.
- **Nothing to draw** says which nothing it is: nothing picked yet, a window with no history, or a search no measure and no state answers — each one panel (the page's other fill) holding its line and its reason, with the way out under it.

## Details dialog (1.20, #162)

*(Direction 1 "Tarjeta" of the design page of 2026-11-09, with Direction 4's rule for meters.)* Home Assistant's
details dialog stays Home Assistant's — its head, the gear, the menu, the state row, a light's controls, the logbook —
and only its **History** block is ours: a card's anatomy without a card's surface (the dialog is the surface), on
Home Assistant's own 24 sides, so its words start on the column the state row and the logbook start on. The same block
in the dialog's main view and in the history view a light's chart button opens.

- **The head** is the card's head: the 44 circle (the chart glyph; a thing's states the list glyph), "History", what
  the chart reads under it ("5-minute averages", "Gained each hour", "Running total", "Open for 40 min"), and at its
  end what the window says as an **m readout** — a meter's day so far ("Today +8.63 kWh"), a measure's change over the
  window ("Change +0.2 °C"); never the state, which the dialog's row says once. A column that cannot hold the readout
  beside the words whole (the head's fitting: the sub's segments, then the circle) stands it under them, on their
  start. A figure that is not there is a dash alone, no unit.
- **The window**: a full chip row (equal cells) of the house's window (*Charts*, 12 h from the factory), a day and a
  week, each once, 12 under the head; a meter's two readings (**Per hour · Total**, *Per day* over a week) a second
  full row 4 under it. The window chosen is kept for the next dialog on the page.
- **The chart** is the engine's in the house's style (§ Charts), 168 tall (44 the bubble's, 8 under its floor), its
  clock under it from where the plot starts, read by hand (the bubble, its tail on the cursor; ← → Home End Escape).
  No bubble at rest: the dialog's row already says the reading now, and the line ends on it.
- **A measure** is its line through time (`timeLine`, on the house's round times); in a style of bars, where its
  readings add up, a slot's mean. Under it its **Min · Max · Average** as the stats row (`statsRow`).
- **A meter** reads what it gained: a bar a slot (an hour, a day over a week; at most 24), the slot still running so
  far (paler), from the recorder's five-minute (hourly over a week) `change`, which follows the meter's sum through a
  reset, and the reading now added to the running slot. Its **Total** is the running total as a line that **breaks at
  every reset** — a gap at the reset, the mean point that would mix two days a gap too — marked by a dotted hairline in
  the strong border's ink across the plot; a smooth line never runs down a cliff. Under it **Gained · Best hour ·
  Average** (Best day over a week).
- **A thing's states** are one track (32 tall, under the bubble's 44, the controls' 12 corners) of its stretches,
  painted by the engine's rule (`stretchTone`, the History page's too): on the accent, doing something quieter the
  neutral ink, unknown striped, resting the track's own fill. A stretch with a tone keeps 2 px (a minute open in a
  day is a mark, never nothing); two of one tone side by side are told apart by a hairline of the dialog's fill.
- **Open in History** closes it: a 44 row of the accent's words (14/600) with the chevron at the column's end, its
  hover the page's fill, leading to the History page on the same entity and window.
- A climate, a humidifier and a water heater keep Home Assistant's block (their history is their attributes). Out of
  the house's look, kept by the house, or an element Home Assistant reshaped: Home Assistant's block, at once.

## Shape

- Three shapes, one scale each (sm · md · control · lg · card · xl): **Soft** 4 · 8 · 12 · 16 · 20 · 24 (approved), **Round** 6 · 10 · 16 · 22 · 28 · 32, **Crisp** 2 · 6 · 8 · 12 · 14 · 18. Cards, tiles, controls and sheets use the role variables (`--fluvy-radius-card|lg|control|xl`); Home Assistant's radius names refer to ours, so a shape moves them too. Circles never change; the small functional radii (bars 2, bubbles 10) do not either.
- **Buttons (the pill-shaped things), chosen apart from the shape (2026-09-19)**: **Pill** (approved, fully round), **Soft** 12, **Crisp** 6, **Square** 0 (1.28, #332: the tabs, chips and badges with square corners) — `--fluvy-radius-pill`, and through it Home Assistant's `--ha-border-radius-pill`. Chips, tab rows, badges, the bottom nav, the panel's notice, HA's assist and filter chips and the more-info centre button follow it; a switch stays a capsule and a circle a circle. Square's tile draws its box with mitred corners, where the set's hand rounds them.
- **A look inside another declares what it lacks**: the names only some palettes write (a solid primary's edge, the highlight's mark) are declared `initial` by a look that has none, so a look worn inside another (the panel wearing the look being chosen, a dashboard inside a themed page) never shows the outer one's through.

## Colour (Linen)

- On/active = filled pastel surface with dark ink. Never a tinted icon on white.
- Warning is an amber (`--fluvy-warning`, hue 58, chroma ×1.15), distinct from the gold accent; used for open sensors, unreachable devices, and the `⚠` glyph, which is reserved for alerts. The house may give it, the danger, the success and the notice a colour of its own (§ Colour, The house's status colours); the amber is Auto.
- Danger (`--fluvy-danger`, its fill, hairline and on-fill, gated as the warning's) is what is wrong now: a leak,
  smoke, a critical alert's tile. It is a tone a card may be given (`tone: danger`, in every editor's dropdown), never a
  device's colour; the warning keeps what wants a look (open, unreachable, low).
- Energy tones: solar gold, grid lilac, battery green, generator the gas tone, a car the vehicle teal; destinations (the house, its consumers) are ink. See § Energy (1.4).
- Dark mode is re-derived, not inverted; glow on filled ticks only; no neon; no backdrop blur.

## View backgrounds

Generated, opaque, no images: the page colour plus three radial stops in the palette's own hues (`design/approved/backgrounds`). Light = **Paper** (warm mesh) or **Plain** (page alone, the default); dark = **Charcoal** (page + an amber breath); wall panels = **Wall** (Charcoal one step deeper). Cards keep their hairline separation on every one; no blur, no photo by default (room photos are an opt-in, processed 1.6:1 with a tinted scrim).

## Compositions

- **Phone** 392: side padding 16, content 360; status bar 44, hello 60, room tab chips (14 px, ink active, content-sized), section titles 24 with a "4 devices ›" meta, tiles 2 × 172, cards 360, bottom nav 60.
- **Desktop** 1440 × 1024: the HA shell drawn as HA draws it and only coloured by our tokens — sidebar 256 with HA's fixed logo on the icon column and a colourable title (brand row 44), items 40 high / radius 4 / 24 icons, selection = the selected-icon colour at 12 %, foot ending on the sections' bottom line; toolbar 76 with the dashboard name sized by content, view tabs as text with a 2 px accent selection bar, bare 44 icon buttons at the right. Content 1184 with 32 padding → three 352 columns (content 312) and 32 gaps, 16 between cards; first nav item top = first card top (84); all three columns end on one line (992). Cards stretch to the column: tiles 152 + 8 + 152, rulers 120 / 312, options 3 × 96 + 2 × 12, readout columns 96 with 12 gaps, five 56 transport rounds with 8 gaps, scene tiles 84, presence as three 60 rows (success dot = presence), the plug foot 56 + 64.
- **Tablet / wall** 1024 × 768 (HA's header 76 kept when the tablet is not a wall — title, text tabs, bare icon buttons; no invented bar; as a wall the header and the sidebar are gone and the dashboard fills the tablet, the wall template's two columns): 8 between the header and the first row, 24 at the bottom; content 960 → two 464 columns (content 424) ending on one line (84–744, 660 of content); tiles 208 + 8 + 208, rulers 176 / 424, readout columns 128 with 20 gaps. Type tiers for a panel read from 1–2 m: glance = the clock 40/44 in the hello card and the dial value 48 (dial drawn large at R 88), approach = 24 readouts and the 22 greeting (card titles stay 16, rows 15), touch = 13 subs. Dark is the default for a wall panel; a day/night theme schedule is a product setting, not a design.
- **Review sheets**: explicit 392 / 392 grid with a 48 gap on a 900 canvas (1504 / 1088 for the compositions); frames start-aligned; rows top-aligned. Sheets are the storybook of the implementation. Every sheet also renders with `--frame dark`.
