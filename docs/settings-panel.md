# The settings panel

**Fluvy** in the sidebar, at `/fluvy`: six tabs, in one row. What belongs to the house is an administrator's to change;
everyone else reads it, and changes their own (a palette of their own, their preferences, this device).

| Tab | What it holds | Whose |
| --- | --- | --- |
| **Appearance** | palette (fifteen presets, the house's saved palettes, the community's, or a custom accent — shared as a file), shape (soft, round, crisp), button style (pill, soft, crisp or square), the dashboards' tabs (Fluvy, pills, original or hidden; names, icons or both; the dashboard's name), the sidebar and header (Home Assistant's logo, dividers, the header on the page), lines in the sidebar after the items chosen; the fields of Home Assistant's forms and dialogs (soft, outline, filled with outline or Home Assistant's own: see [Fields](#fields)); the page behind the cards (plain, the palette's gradient, a colour or two, a picture — see [Background](#background)); the cards (how opaque, and the blur behind a see-through one, Home Assistant's too), what a card opens (see [Details sheets](#details-sheets)), the sliders (the style every slider is drawn in), the lights, where a card says nothing, and the status colours (see below); a live preview on real cards (its little house answers a tap itself: nothing at home changes) | the house; a person may keep their own palette and shape |
| **Charts** | the style every chart is drawn in and the gauge every gauge reads in, each a tile the chart engine draws; what the style lets the house tune; motion; how much of the past every chart shows and how far apart a line's points stand; the series colours (the palette's six, or a set of the house's own, made and checked here); a preview of a chart, its bars and a gauge in both modes side by side — see [Charts](#charts) | the house |
| **Scope** | dashboards only or everywhere; which dashboards when "only"; the frame, our icons in the sidebar and in Settings (a switch each — see [Our icons](#our-icons)), the Activity page (and who did each entry in it, see [Activity](pages.md#activity)), the History page, our chart in the details dialog (see [the details dialog](pages.md#the-details-dialog)) | the house |
| **Dashboards** | the automatic dashboards: create any with one tap, open it, **Customise** it (its views and cards hidden, moved and tuned, its tabs named in your words and icons, its lists thinned out and added to, cards and views of your own: see [Customise](automatic-dashboard.md#customise)), its **Sidebar** (none, *Clock and pages* or your own, beside its views on every one: see [A dashboard's sidebar](sidebar.md#in-the-settings-panel); the dashboards of your own take one too, from *Other dashboards*), its options (its background among them: the house's, or its own), its sidebar entry, recreate it | the house |
| **Wall** | what this device is (a wall panel or not, said for this browser, its size and, where the size is not 100 %, whether its screensaver follows it, and its address to open on the tablet), which dashboards are walls, the screensaver (with a preview of it), the way out (a × in the corner, or a long press), the way back from a subview (a button with its name, Home Assistant's header, or none), day and night, the background (plain, the wall mesh, or the dashboard's own: the house's page background or the wall dashboard's); the preview shows the wall as it would be now, in its night when it is night — see [wall mode](wall.md) | the house; *this device* is the tablet's own |
| **Preferences** | language of the cards (a dropdown: *Automatic* follows Home Assistant, American English in a house in the United States, or one of Fluvy's, English (United Kingdom) and English (United States) first), the unit of temperatures (see [below](#temperatures-in)), motion, hold to slide (see [Sliders](#sliders)), haptics, a link to improving a translation; *This device · Size*: how large this screen reads its dashboards (90 to 150 %, the view alone — see [wall mode](wall.md)); *This device · Sheets*: Standard or Full width (see [Sheets on a phone](#sheets-on-a-phone)); *This device · Performance*: Auto, Full or Lite (see [Lite](#lite)); *This device · Sidebar beside the page* (see [below](#sidebar-beside-the-page)); *This device · Hide dashboard sidebars*: no dashboard draws [its own sidebar](sidebar.md) on this screen; *Fluvy*: the version, the shell's health, export and import of the settings, the house's reset | each person; *this device* is the screen's own; import and reset are an administrator's |

## House and person

The **house settings** are what an administrator sets: everyone sees them. The **personal settings** are each person's,
on every device they sign in on: a palette, a shape and tabs of their own, or the house's; language; motion; hold to
slide; haptics. The look a person sees is the house's, with their own choices on top. A **device setting** belongs to
one browser alone — whether it is a wall panel, the size it reads at (and whether its screensaver follows it), how
wide its sheets open, how hard it works (Lite) and how its sidebar opens — and never follows a person.

## Background

What lies behind the cards of every dashboard that wears the look (1.19, Discussion #155; `background` in the house's
data). From the factory it is **Plain**, the page's own colour, as every page was: nothing changes on upgrade. Four
tiles choose the kind, and under them only that kind's rows:

| Kind | Rows | What the page draws |
| --- | --- | --- |
| **Plain** | — | the page's colour, as before |
| **Gradient** | — | the palette's own gradient: three soft stains in the page's hue over its colour (the wall mesh's family), in either mode |
| **Colour** | *Colour* (a hex, or the system's picker); *Two colours* on: *Second colour* | the colour, or a gradient from the first at the top to the second; in dark mode a pale colour is taken to the dark page's lightness (its hue kept), a deep one stays as it is |
| **Image** | *Picture*: a path of Home Assistant's (`/local/backgrounds/garden.jpg`, a file in `config/www/backgrounds/`) or a web address; *Dim*, 0 to 80 % in 5 % steps (40 by default), on a ruler; *Blur* (off by default) | the picture covering the view, held still while the page scrolls, taken towards the page's colour by its dim (towards light in light mode, towards dark in dark mode) so the words on the page read, and out of focus where asked |

The words that stand on the page — the greeting, a section's heading, the header when it is on the page's colour — take
the light ink on a deep colour, as a filled tile's do; the cards keep their own. A picture's address is checked before it
reaches the page: a path that starts with one `/`, or an `http` or `https` address, with no spaces, quotes, parentheses,
backslashes, semicolons, braces, angle brackets or invisible characters such as a zero-width space (a file name with a
space is written `%20`; the two joiners Persian and the Indic scripts write their words with, ZWNJ and ZWJ, are letters
of the name); `data:` and every other scheme are refused, and so is a name or a password before the host
(`https://user:pass@…`), which a browser never sends for a picture. One it cannot draw turns the field's words to the
warning, and nothing is kept.

The header on the page's colour (Appearance › Corner) lets the background through, frosted (a colour's header is the
colour itself); a header as a bar stays a bar. The background holds under the tabs, beside the sidebar and inside the
floating frame, in a subview and in the edit mode, and it never moves while the page scrolls: it is one layer of its
own, painted once. A view or a dashboard with a background of its own in Home Assistant's settings keeps it. On a wall
the wall's own choice wins (Wall › Background): plain or the mesh, unless it is *As the dashboard*. Fluvy's own pages
(Activity, History, this panel) and Home Assistant's own pages stay plain.

An automatic dashboard may have its own (Dashboards › its card › *Background*: *As the house*, or *Its own* with the same
four kinds), saved in its strategy as `background` ([the dashboard's options](automatic-dashboard.md)). The house's and
each dashboard's travel in the settings file, and in Home Assistant's backups with the rest of the house's settings.

## Cards

How solid every card is, whether it draws its border, whether it is as tall as its row, how one looks while a device is
unavailable, when a device shows its state's colour, whether its icon shows a level and whether it wears the colours it
names exactly, where a card says nothing of its own (1.15, 1.19, 1.27, 1.16, 1.22, 1.23, 1.25), whether the dialogs
are as see-through as the cards (1.27), whether Home Assistant's own cards are too (1.28) and the colour of a tile's
icon at rest (1.28). Solid, bordered, as tall as it is, dashed, never, off and the accent until chosen, so a dashboard
looks as it did. What a card opens has a card of its own, [Details sheets](#details-sheets):

| Setting | Values | What a card takes from it |
| --- | --- | --- |
| **Opacity** | 0 to 100 %, in 5 % steps, on a ruler with its figure beside it (100: solid) | `card_opacity`: under 100 the view's background shows through the card |
| **Blur what shows through** | on · off (on by default) | `card_blur`: what shows through a see-through card is blurred, so its words read over a busy picture; it covers every see-through card above 0 % (a card at 0 % is clear), the house's and one that sets its own `card_opacity` |
| **See-through dialogs** | on · off (off by default; shown while the look covers all of Home Assistant and the cards are under 100 %) | Home Assistant's dialogs and bottom sheets (an entity's details, a script's fields, a picker on a phone) and Fluvy's own sheets wear the cards' surface (1.27): the cards' opacity, never under 75 % so their words keep their contrast over any picture, what shows through blurred as behind a card (nothing blurred on a device that draws Lite), the hairline of what opens from a card, and their quieter words written nearer their main ink. A browser that cannot blur what lies behind keeps them solid. Off, every dialog and sheet is solid, as before. Stored as `seeThroughDialogs` |
| **Border** | on · off (on by default) | `card_border`: off, a card draws no border, the hairline round it — round each tile where the card is a tile or a group of them — so it stands on its fill alone, or on its content alone where it is see-through at 0 % |
| **Home Assistant's cards too** | on · off (off by default) | Home Assistant's own cards on the dashboards (a tile, an entities card, a picture, the Energy cards, a calendar…) and the view's badges wear the opacity, the blur and the border above (1.28): the card's colour at that opacity, what shows through blurred (nothing blurred on a device that draws Lite), no hairline where the border is off, and inside a card its quieter words written nearer their main ink as a see-through card's are (a heading's words, and whatever lies on the page itself, keep the page's inks). It goes through Home Assistant's own variables (`--ha-card-background`, `--ha-card-backdrop-filter`, `--ha-card-border-width`), so cards from HACS built on Home Assistant's card (Mushroom's and most others) follow too. Settings and the other pages keep their solid cards. Stored as `cards.native` |
| **Grid spacing (px)** | 8 · 12 · 16 (default) · 20 | The space between cards, across and down in a Home Assistant section |
| **As tall as their row** | on · off (off by default) | `stretch`: in a sections view, every card as tall as the tallest card of its row, so the cards side by side end level — see [as tall as its row](customising.md#as-tall-as-its-row) |
| **When unavailable** | Dashed · As when off (Dashed by default) | `unavailable`: `dashed` draws a card or a tile out of reach on the page's fill in a dashed hairline, its words faded and the ⊘ glyph in its circle; `quiet` (As when off) draws it as it is while off — its own surface, its own glyph, its words and controls at full strength — still saying "Unavailable", every value it cannot know a dash, every control still |
| **Icons at rest** | Accent · Neutral (Accent by default) | `rest_icon`: a tile's icon while the tile is at rest (a switch off, a sensor clear, a player asleep) in the accent, as before, or grey, so only what is on is coloured, as on a light card or a player — on the Tile, Tiles, Template and Slider (`variant: tile`) cards and a Room card's tiles. A tile that is on, one in a threshold's band and one out of reach look as they did, and every tile keeps its size. A tile of the Tiles card may say its own (`rest_icon` in `tiles`). Stored as `cards.restIcon` |
| **Devices show their state's colour** | Never · When active · Always (Never by default) | `tint` on the lock, cover, alarm, vacuum, fan and thermostat cards: their state's colour beyond the circle while the device is active (unlocked, open, armed, cleaning, on, heating), or at rest too where the rest has a colour (a locked lock) — see [a device's state in colour](customising.md#a-devices-state-in-colour) |
| **Shown as** | Wash · Edge · Control (Wash by default; shown while the colour shows) | `tint_style`: a quiet wash of the colour over the card, its edge alone in the colour, or the control alone (a lock's knob) |
| **Icons show their level** | on · off (off by default) | where a card draws Fluvy's own glyph for an entity (no `icon` of its own, none set in Home Assistant), what it reads: a battery sensor's charge (empty to 10 %, low to 35, half to 70, full above), a low battery (a battery binary sensor on) and one charging, a signal's bars (in dBm or %), a valve open or shut — see [Fluvy's icons](theme.md#fluvys-icons). Off, each is its kind's one glyph, as before 1.23. Stored as `levelIcons` |
| **Exact colours** | on · off (off by default) | `exact_colors`: every colour a card names worn as named, Home Assistant's own value for a name (`amber` is `#ffc107`) and a hex as typed, where off each is your palette's tone of it — see [exact colours](theme.md#exact-colours). The palette's own colours (its accent, its statuses, a device's state) stay the palette's. Stored as `exactColors` |

![A light's sheet over a dusk picture with See-through dialogs on and the cards at 60 %: the sheet at 75 %, what lies behind it blurred, in light and dark](images/1.27/see-through.webp)

![Home Assistant's own cards on a striped, colourful background with Home Assistant's cards too on, in light and dark: four tiles, an entities card and another with its title, each wearing the house's see-through surface, its blur and its border](images/1.28/ha-cards.webp)

A change shows on every card of the page at once, before it is saved, and the preview stands its cards on a picture
while they are see-through; a card that sets `card_opacity` or `card_border` keeps its own (its editor shows the
house's until a value is chosen, and never writes it). It applies to every Fluvy card on a dashboard, a wall included, and to its preview in
the card editor and the card picker; not to Fluvy's own pages (Activity, History, this panel), nor to what opens from a
card (a sheet, a menu, a dialog), which stay solid (a sheet takes the dialogs' surface while **See-through dialogs**
is on). Home Assistant's own cards follow the theme's `ha-card-background`,
not this setting, unless **Home Assistant's cards too** is on. A card that draws no surface (a heading, the greeting,
the chips card's tabs, the web page card `bare`) is unchanged.
Inside a see-through card its wells and washes go see-through with it, one material; a lit tile, a light card lit
whole, a switch's thumb and a knob keep their colour solid (a light's colour is what it says). Its quieter words (a
line under a name, a ruler's figures) darken in light mode and lighten in dark mode as the card goes see-through, and
from 50 % down they are written like its names, so they read on the background. Below about 35 % the background
decides what reads: in light mode pick a light picture, in dark mode a dark one.
Without its border a card loses only the hairline round its own surface, in whatever colour it wears (a `card_color`,
a lit tile): the tiles and wells inside it keep theirs, the ring of the keyboard's focus and a press stay, a tile under
the pointer still firms a hairline, and what opens from it is unchanged. A card out of reach in the dashed look keeps
its dashes, the only line that draws its shape on the page's fill; the quiet look draws it as it is while off,
without a border.

What shows through is the view's background: Home Assistant's *Background* in a view's settings (a picture, its size,
alignment and opacity), else the page's background chosen above (the dashboard's own, else the house's), else the
theme's `lovelace-background`, else the page's colour. Fluvy never paints over a view's own; on a wall the view's own
background shows, and the wall's (the mesh, the plain page, or the dashboard's) where the view has none.

Blur costs a tablet's graphics: on an older wall panel that scrolls slowly, turn it off (the cards stay see-through),
or set that tablet alone to [Lite](#lite).

## Details sheets

What a tap on a card opens for its entity (*Appearance › Details sheets*, 1.28: gathered from the Cards card, where
these were; nothing a house set changes): Fluvy's own sheet or Home Assistant's dialog, which devices open one too,
which sheets end with their last 24 hours, which keep their dial and whether a light group's lists its lights. The
house's, an administrator's to set. At its foot, *This device* says how wide this screen opens a phone's sheets and
takes you to where that is set ([Sheets on a phone](#sheets-on-a-phone)).

| Setting | Values | What a card takes from it |
| --- | --- | --- |
| **Fluvy's details sheets** | on · off (on by default) | whose details a `more-info` opens for a light, a thermostat (a climate, a water heater, a humidifier), a cover or a valve, a media player and a fan: Fluvy's own [sheet](customising.md#details-sheets), or, off, Home Assistant's dialog as for every other entity. An action's own `details: fluvy` or `details: home-assistant` wins. Stored as `sheets: fluvy` or `sheets: home-assistant` |
| **Devices with a sheet** | Vacuum · Lock · Alarm · Camera · 3D printer · Appliance · Vehicle, each on or off (none by default; shown while the sheets are on) | which devices open [a sheet of their own](customising.md#a-devices-sheet) too (1.27): the device's Fluvy card under the sheet's head, a printer, an appliance and a car from any entity of theirs. A kind left off opens Home Assistant's dialog; an action's own `details: fluvy` opens the sheet whatever this says. Stored as `sheetsDevices` |
| **Sheets show their last 24 hours** | Lights · Climate · Blinds · Media · Fans, and each device turned on above but a camera, each on or off (every one by default; shown while the sheets are on) | which sheets end with the last 24 hours (1.25): a kind turned off draws its sheet without them and asks Home Assistant's recorder nothing. An action's own `history: true` or `history: false` wins. Stored as `sheetsHistory` |
| **Sheets with a dial** | Lights · Climate · Blinds · Media · Fans, each on or off (every one by default; shown while the sheets are on) | which sheets are built round their dial (1.26): a kind turned off draws its control on [a ruler across the sheet](customising.md#a-ruler-in-the-dials-place), shorter on a phone. A card's own `sheet_dial` wins, and an action's own `dial: true` or `dial: false` over both. Stored as `sheetsDial` |
| **A group's sheet lists its lights** | on · off (off by default; shown while the sheets are on) | whether a light group's sheet lists [its lights](customising.md#a-light-groups-lights) under its own controls (1.27), each with its switch, a tap opening its own sheet. An action's own `members: true` or `members: false` wins. Stored as `sheetsMembers` |

## Sliders

The style every slider is drawn in where a card says nothing of its own (1.18, `sliders` in the house's data): the
light card's brightness and colour temperature, the Slider card, a large tile's ruler and a group's, the room's
brightness on the Lights card, the media card's volume, the fan's speed, the cover's position and a helper's number.
From the factory it is the **Ruler**, the slider every card drew before 1.18: nothing changes on upgrade. Each style
lives in the ruler's slot, so no card or tile changes height with it.

| Setting | Values (the factory's first) | What it draws |
| --- | --- | --- |
| **Style** | Ruler · Bar · Liquid · Fill | `slider_style` where a card names none (`house`): the **Ruler**, ticks by value lit from the origin to the knob, and the fine scale on a hold (1 % ticks); the **Bar**, Home Assistant's idea in the same slot, the track the inset ground, the fill the tone's ink and a 4 × 20 handle of the card's colour 8 inside its end (a colour temperature's is the gradient itself, the handle alone); the **Liquid**, the bar's slot with its fill as water, two slow waves at its edge that rest when motion is off (Charts › Motion, or the system's reduced motion); the **Fill**, a tile's: the whole tile is the slider, lit in a pale wash of its colour with the level the whole colour from its start, its end round at the tile's corners and a handle there only under the finger, the figure in its line and the foot free for its readouts. Fill acts on tiles (the tile card, the tiles card, the Slider card's tile); a card asked for it draws the ruler, and a card's editor offers it only where the card draws a tile |
| **Words under a bar or a liquid** | Ends and middle · None | `slider_words`: the figures under a bar or a liquid say the ends and the middle (a ruler says its own); none leaves the row empty, so no height moves |
| **A reading is drawn as** | Needle · Bar | `reading_style` where a card names none (`house`, 1.27, #271): a reading nobody can move (a battery's charge, a car's tank, a timer's elapsed time, a room's humidity) as the **Needle** on the ruler's ticks, the one 1.26 drew, or as a thin **Bar**, a rounded track 8 thick filled to the reading in its colour, with no ticks and nothing to hold, its scale under it. The bar stands in the ruler's own room, so **no card changes height** with this setting, nor with a card's own `reading_style` |

Every style keeps the ruler's gestures: the drag is relative (grabbing never jumps the value), a finger drifting away
from the axis slows it to a tenth, the bubble reads the value while dragging, the keys step, page and go to the ends,
and a tap goes there. Only the Ruler holds still for the fine scale: a bar cannot zoom without lying about the level,
and a still press on a tile's fill is the tile's own (its tap, or its hold of 500 ms for the details). On a touch screen
the page's scroll comes first (#166): a finger that sets off across a slider (up or down the page past a ruler, a bar or
a fill) scrolls the page and leaves the slider where it was, a drag the browser takes for a scroll on its way sends
nothing, and the − and + of a stepper take their step as the finger lifts, so a scroll that starts on one steps nothing.
A change shows on every card of the page at once, before it is saved; a card that sets `slider_style` keeps its own (its
editor shows the house's until a value is chosen, and never writes it).

**A reading** is not a slider: nobody moves a battery's charge, so it is never drawn with a knob. The cards that show
one on a ruler (the Vacuum card's battery, the Batteries, Car charger and Vehicle cards' charge or tank, the Timer
card's elapsed time and the Humidity card's comfort band) draw the house's choice, and keep whatever marks the ruler
carries on a bar too: a charge limit, a target or a reserve is a line across it, the comfort band a pale pill round
it, and a low charge its warning colour. A card that wants the bar whatever the house says, and the room it saves, says
so itself ([customising](customising.md#readings-as-a-bar)).

**Hold to slide** (*Preferences › Just for you*, 1.19, #166) is each person's, off from the factory, and acts on a
touch screen alone: a slider moves only after the finger has stood still on it for 200 ms. Meanwhile a ring of the
slider's ink closes round the knob (a bar's handle grows to 28, a liquid's handle surfaces at its level, a tile's fill
grows the handle at its level's end from its middle); a finger that moves more than 10 px first is the page's scroll,
and one lifted before is a tap, which never moves a value (a tile's fill keeps its tap and its hold of 500 ms). Armed,
the slider buzzes and takes its drag look, and the finger is its whichever way it goes: the page stays still under it.
On the Ruler the fine scale comes 450 ms after the slider is armed, 650 ms after the press. It holds for every slider:
the four styles, the cover's position, the thermostat's dial, the room's hue wheel and the History page's time rail;
with it on, the dial's knob and the hue wheel let the page scroll from them too. A mouse and the keys never wait, and
the steppers' − and + stay taps.

**When unavailable** covers every card that shows a device: a tile, the tiles of a group (each may say its own: a
tile's `unavailable` in `tiles`), the light card, rows, rounds, chips, a room's tiles, an appliance's and a printer's
head, and the rest. As when off, only the look of being out of reach goes: the card keeps its size and its anatomy,
says "Unavailable", writes "—" for what it cannot know, and takes no tap where it cannot act. An entity that is not in
the house at all keeps the ⊘ glyph: it has no kind to borrow one from. A card that sets its own `unavailable` keeps it
(its editor shows the house's until one is chosen, and never writes it).

A card on a dashboard that opens in a see-through or an as-when-off house draws its first frame in that look, never
solid or dashed a moment before.

## Temperatures in

**Temperatures in** (*Preferences › Just for you*, 1.28, #316) is each person's: *House* (Home Assistant's own unit,
named beside it, the factory's: nothing changes), *°C* or *°F*. Every temperature Fluvy draws for that person is then
in the unit chosen: a sensor's reading, a thermostat's, a water heater's and a weather's figures and forecast, a
chart's history and statistics, the History page; a setpoint is shown as it is, rounded (25 °C is 77 °F), and a
stepper goes to the device's own next setpoint, sent to Home Assistant in its own unit; a temperature's bare degree
says the unit where it is not the house's ("71°F"). A card may keep a unit of
its own ([customising](customising.md#temperatures-in-your-own-unit)). Home Assistant's own dialogs, a template's
words and the history in its details dialog stay in the house's unit.

![Fluvy's settings at Preferences, light over dark: Just for you with Temperatures in as three choices, House (°C), °C and °F, with °F chosen, and the preview beside it reading in Fahrenheit, the bedroom's thermostat at 71 °F, now 69.4 °F](images/1.28/temperature-preferences.webp)

## Fields

How Home Assistant's fields look in its forms and dialogs (a card's editor, a helper's form, Settings), wherever Fluvy
draws Home Assistant's own pages (the house's, `fields` in its data). Home Assistant 2026.11.3 draws every picker as a
filled box with a line under it around the box Fluvy drew, so a form showed two boxes and a line; every face below is
one box, no line under it, the same height and the same column for its words, and the accent ring inside it while it is
focused or open; a picker's arrow is Fluvy's chevron where Home Assistant draws a triangle, whatever icons the house
keeps. From the factory it is **Soft**.

| Face | What it draws |
| --- | --- |
| **Soft** (the default) | one box on the page's fill, with no line: the calmest, like the cards' own buttons and chips; focused, it takes the card's fill and the accent ring |
| **Outline** | no fill: a fine line closes the box on whatever is under it, darker under the pointer, the accent while focused |
| **Filled with outline** | the page's fill closed by the line: the most defined of the three |
| **Home Assistant's** | the fields as Home Assistant draws them: Fluvy's field sheets stay empty |

Whatever the face, a hint stands 4 px under its box on the words' column, every label over a box (Entity, Name, a list
of chips, a YAML field) reads in one size and the secondary ink, a form's switch sits in the middle of its row, and the
search boxes of tables and pickers keep their own white box. On a phone, the card editor's footer puts *Show code
editor* on a line of its own and *Cancel* and *Save* in two equal halves under it, where the three were cut at the
dialog's edge.

## Sheets on a phone

*Preferences › This device › Sheets* (1.28, #304): **Standard** (the factory's) or **Full width**, remembered by the
screen alone. A sheet of Fluvy's (a light's details, the alerts', the keypad, the robot's drive and the rest) opens at
the foot of a phone 392 wide at most, and reads at the size of the card that opened it: on a large phone, or one read
zoomed out (the companion app at 85 %), it leaves the page showing on its sides. Full width opens it across the whole
screen of a phone held upright (under 600 wide), its top corners round and its foot clear of the system's bar as
ever; a tablet's or a desktop's dialog in the middle of the screen keeps its size.

![Sheets across the whole phone. In light, a floor lamp's sheet on a 430 px phone, its dial at 72 %, its quick colours laid across the line; in dark, a thermostat's sheet on a phone read at 85 %, both reaching both edges with their top corners round. On the right, Appearance › Details sheets](images/1.28/sheets-full-width.webp)

## Lite

*Preferences › This device › Performance* (1.19, #165): **Auto** (the factory's), **Full** or **Lite**, remembered by
the screen alone, so an old tablet can draw Lite while the phones do not. Lite turns down what exists, for that screen:
nothing is blurred behind a see-through card (it stays see-through) nor over a page's background (its picture stands
in focus and the header over it solid), no card enters as a view opens, every chart and gauge rests (a liquid on its
first frame), and motion is reduced as with *Reduce motion*, whatever the person chose.
Colours, sizes and what every card can do stay as they are, and the house's and the person's own settings are kept:
Full wears them again. **Auto** is Lite where the system asks for reduced motion, or where the browser says the device
has 2 GB of memory or less (Chromium's `navigator.deviceMemory`, which rounds 3 GB down to 2; Safari does not say, so
there Auto follows the motion alone).

## Sidebar beside the page

*Preferences › This device › Sidebar beside the page* (1.20, #173), for a tablet held sideways or any wide screen that
wants its width for the page: off from the factory and remembered by the screen alone, so a desktop keeps Home
Assistant's own way. On, the sidebar stays hidden until a menu button asks for it; it then stands beside the page,
which moves over for it, and the next tap of the menu hides it again. Without it, Home Assistant opens a hidden sidebar
as a drawer over the page, and folds an open one to its icons.

Every menu button asks: the header's, the sidebar's own, an app's (an add-on's panel) and a panel in a frame, by a tap,
a touch or the keyboard (Enter or Space). A long press on the sidebar's menu button still opens Home Assistant's *Edit
sidebar*. The two states are Home Assistant's own (*Profile › This browser › Always hide the sidebar*, and the sidebar
open), so the browser remembers the one it was left in, after the switch is turned off too. A phone (870 px wide or
less) keeps Home Assistant's drawer, and so do a kiosk, a wall and the companion app's own sidebar.

While the sidebar is hidden, every page has a menu button to bring it back, Fluvy's own pages too (the settings panel,
Activity, History). In the floating frame it stands where the sidebar's own menu button does, so the menu stays under
the finger as the sidebar comes and goes.

## Lights

Two of the house's settings (1.9) decide what a card of lights does where its own config says nothing. Both are off
until chosen, so a dashboard looks as it did:

| Setting | Values | What a card takes from it |
| --- | --- | --- |
| **Show their colour** | Never · When on · Always | a light card's `tint`: its light's colour on its whole surface, while the light is on, or at rest too |
| **In their bulb's colour** | off · on | `light_colors` on tiles, a tiles group, a room's tiles and rows, an entities card's rows: a lit bulb in its colour, a white in its warmth |

A change shows on every card of the page at once, before it is saved; a card that sets the key keeps its own. The
room lights card keeps its own default (its lights in their colours), and the automatic dashboards write neither.
How a white shows in its bulb's colour is each card's own (`light_whites`, 1.10): by its warmth, from a candle's to a
neutral daylight and a cool white, unless the card asks for the palette's lit light (`palette`); there is no house
setting for it.

## Rooms in order

The house keeps one order of its rooms (1.21), in the *Dashboards* tab, and every list by room reads it: the automatic
dashboards' Rooms view, the Lights view's groups, the lists a "N more" page splits by room, Home's lights and scenes
by room, a wall's rooms and its room picker, and the Tiles and Scenes cards that group by area
([Groups by room](customising.md#groups-by-room)).

| Choice | What it does |
| --- | --- |
| **Automatic** | each list as it always sorted: the rooms floor by floor and A to Z, a list by room its biggest room first. The default: nothing changes until another is chosen |
| **As in Home Assistant** | the order of Home Assistant's own areas and floors (*Settings › Areas, labels & zones › Reorder*): its floors as it lists them, each one's areas, those on no floor last |
| **A to Z** | by name, in the person's language; the floors keep their own order |
| **Your own** | the rooms as rows: drag one by its circle, or move it with its two arrows (the keyboard's way). A room added to the house later follows them |

Floors keep their order: by level, or Home Assistant's own where the rooms follow it. The card shows from two rooms
on. It is the house's setting, an administrator's to save from the bar; a backup and the settings file carry it
(`rooms`: its `sort` and, for an order of its own, the area ids in `order`).

## Status colours

Four of the house's settings (1.9) colour what a card says about the state of things, over every palette — a person's
own palette too:

| Status | What wears it |
| --- | --- |
| **Warning** | what wants a look: an open door or window, a low battery, a reminder due (an appliance's "Clean", "Refill"), an alert of severity warning, the warning tone a card or an item may be given |
| **Danger** | what is wrong now: a leak, smoke, a critical alert, the danger tone |
| **Success** | what is fine: an appliance ready, an eco programme, someone at home (the dot on their picture) |
| **Notice** | information: an alert of severity info |

Each is **Auto** — the palette's own, as before 1.9, so nothing changes on upgrade — or **Custom**: one of six colours
round the wheel (the orange is issue #47's), or any colour typed as a hex or picked from the system's picker. Fluvy
keeps the hue you picked and moves only its lightness — and the chroma the screen cannot show there — as far as it must
to read: the words in it at 4.5:1 on the card and the page, its icon at 3:1 on its circle, the words on its fill and
the fill's hairline as every status's. In light mode an orange like `#dc630b` (3.5:1 on white) becomes `#b04c00`
(5.4:1); in dark it is itself. From it come the status's whole family in both modes — its words, its icon, its fill,
the fill's edge and the ink on it — on every card and sheet, and in Home Assistant's own status colours
(`--warning-color`, `--error-color`, `--success-color` and their scales). Home Assistant's colour *names* (`orange`,
`red`, `green`) stay the palette's: a card asked for orange is still orange.

Where a picked colour sits too close to another status (warning, danger, success and notice stand 5.5 apart, CIEDE2000,
fill from fill and words from words, in light and in dark), Fluvy first takes more of its colour into its fill and
its words a step deeper; where that is not enough, the panel says so under it ("Close to Danger") and changes nothing
else — a hue is never turned aside. The settings are an administrator's (read-only for everyone else), shown on the
panel and the page at once, and saved from the bar ("Status colours · Warning · #dc630b").

## Charts

The house's chart settings (1.11, `charts` and `chartSets` in the house's data) decide how every chart and gauge is
drawn where a card's config says nothing — the sensor's chart and tile, and each chart card as it takes the styles;
the automatic dashboards and the History page write no chart key, so they follow the house too. From the factory the
style is **Classic**, the chart every card drew before 1.11: nothing changes on upgrade.

| Setting | Values (the factory's first) | What it draws |
| --- | --- | --- |
| **Style** | Classic · Soft · Glow · Minimal · Steps · Bars · Columns · Band | a card's `chart` where it names none; a style a card cannot draw (bars over several sensors, a band without one) is drawn Classic |
| **Gauge** | Ticks · Dial · Ring · Ruler · Liquid · Sky · Tank · Battery · Pulse · Air · Sun | a gauge's `gauge`: the dial's ticks, the thermostat's dial read, a ring lit to the value with Fluvy's knob at its end, the ruler read — every knob the thermostat's ball — or a gauge that moves with what it reads, drawn where a card's sensor is of its kind (a percentage, a temperature, water stored or rain fallen, a battery, power, wind, the sun's power) and the card's ticks elsewhere; each tile on a reading of its kind |
| **Line** | Regular · Thin · Bold | a style's line (2.5, 1.5 or 3 px); a card's `line_width` wins |
| **Soft shadow** | 5 px · 3 · 7 under the line, 35 % · 25 · 45 | the soft copy of the line in Soft and Glow |
| **Fill** | 18 % · 12 · 24 | the gradient under a line at its top (a flat fill two thirds of it); dark mode six points more |
| **Gridlines** | Hairline · Dashed · None | the hairlines a style draws |
| **Line's end** | Knob · Dot | Fluvy's knob (the thermostat's ball) or the classic dot where a style marks the end |
| **Now** | Knob · Line | where the past meets the forecast: the knob on the line over a hairline, or the hairline alone |
| **Bars' ends** | Both · Top | a bar rounded at both ends, or only away from its axis |
| **Bubble** | Dark · In the series' colour | the value's bubble over a chart |
| **Series colours** | From the palette · a saved set | the six colours of a chart's several series: the palette's (`--fluvy-graph-1…6`) or a set of six of the house's own, each colour one of the palette's (it follows the palette and the mode) or a hex of its own (fixed: its hue kept and each mode wearing it fitted to its card as the palette's are built); two still closer than ΔE 8 are said |
| **Waves** | Medium · Low · High | how tall a moving gauge's waves stand (4, 7 or 10 px); offered once a gauge that moves is chosen |
| **Motion** | On · Off | whether a chart draws itself in; a card's `animate` wins, and the system's reduced motion always holds |
| **Time shown** | 12 h · 4 h · 24 h · 48 h · 7 d | how much of the past a chart shows where a card names none (1.18; 24 hours before): the sensor's chart and tile, the energy card's line, a Chart card's `span`; a card's `hours` (the Chart card's `span`) wins — `hours: 24` is the energy card's day |
| **A point every** | Automatic · 5 min · 15 min · 30 min · 1 h | how far apart a line through time draws its points (1.18); a card's `points` wins. **Automatic** is a calm line for each card's width and style: its points on the house's round times (12:00, 12:30 …), the finest step that keeps them 5 px apart (4 for a thin line, 6 under a glow), each the mean of the readings around its time. A **fixed** step draws Home Assistant's reading at each of its times, so the line passes through what Home Assistant says at 12:00; down to a pixel apart, the line drawn thinner (to Home Assistant's own 1 px) where its points stand closer than its stroke reads, and no finer than the readings come (an hour's statistics by the hour) |

Wherever a line through time is read — a finger or a mouse on it — it says the reading itself, never the line: the time
snapped to the round one nearest (a statistic's five minutes, or what a pixel of the plot holds) and the reading Home
Assistant has then, so 12:00 says Home Assistant's 12:00 whatever the line draws there; the dot stands on the line.

Classic takes none of these but motion, the time shown and the points. The rule is one, everywhere: a card's own key wins over the house's setting,
which wins over the style's own default.

### The Charts tab

The tab chooses them as the Appearance tab chooses the look, and every change is shown at once — on the tab's own
drawings and on every card of the page that names no style — and saved from the bar with the rest ("Charts · Style ·
Soft"); Discard puts the saved ones back.

- **Style** and **Gauges**: a tile each (two a row on a phone, four on a wide panel, a last row's few sharing its
  width), the engine drawing the style on a day of temperature with its forecast (the bars styles on a day of energy)
  and the gauge on 62 %, in the fine settings chosen; the chosen one in the accent's fill with its check.
- **Details**: the fine settings the chosen style draws with, a row of chips each — no other is offered (the engine's
  `HOUSE_ACTS`). Classic takes none, and says so; then **Motion**, which every chart has.
- **Time**: **Time shown** and **A point every**, a row of chips each, every style's ("Charts · Time shown · 24 h"),
  and a line under them on what the two kinds of points draw.

  | Style | Line | Soft shadow | Fill | Gridlines | Line's end | Now | Bars' ends | Bubble |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | Classic | | | | | | | | |
  | Soft | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
  | Glow | ✓ | ✓ | | | ✓ | ✓ | ✓ | ✓ |
  | Minimal | ✓ | | | | | | ✓ | ✓ |
  | Steps | ✓ | | ✓ | ✓ | | ✓ | ✓ | ✓ |
  | Bars, Columns | | | | ✓ | | | ✓ | ✓ |
  | Band | ✓ | | | ✓ | | ✓ | ✓ | ✓ |

  A style's bars' ends count wherever a card of slots (the history bars) draws it; the bubble is every style's while a
  chart is read.
- **Series colours**: the palette's six (its swatches as the look being chosen derives them, in the mode on screen),
  then the house's own sets, each pictured as the mode on screen wears it; a tap wears one. **New set…** opens on the
  palette's six, named: a dot each, the one being picked ringed, and under them its picker — the palette's twelve
  series colours, its accent with the statuses (Success, Warning, Danger, Notice) and the lit light, and the energy
  states (Solar, Grid, Battery, Water, Gas, House), each drawn as the look being chosen has it in the mode on screen —
  and **Custom**, a hex typed or picked from the system's picker (on a colour of the palette's it starts on that
  colour's hex). Each colour of a set is one or the other, and says which:
  - **Follows the palette** (the palette's mark on its dot): the set names the palette's colour (`graph-3`, `accent`,
    `ok`, `solar` …), so a chart wears that palette's own in each mode — choose another palette and the set changes
    with it, the same green in the charts as everywhere else. A new set follows the palette until a colour is made
    fixed.
  - **Fixed** (a lock on its dot): a hex of the house's own, its hue kept as chosen whatever the palette, and each mode
    wearing it fitted to its card as the palette's own six are built: a colour that does not read at 3:1 there is
    lifted (dark) or deepened (light) only as far as it takes, at its hue, and a little further where that sets it 8
    apart (ΔE2000) from the ones before it; a colour that reads is worn as picked. So a navy is lifted on the dark
    card and a cream deepened on the light one.

  Only what fitting cannot fix is said, on the colours as each mode wears them: two closer than 8 ("#2563eb and
  #2463ea are too close to tell apart", "Series 1 and Accent are too close to tell apart"), or brought together on one
  card ("… on a light card"). The two cards show the six lines side by side, as each wears them. **Save set** keeps it
  with the house at once (up to twelve, as its palettes) and wears it, an edit for the bar; **Edit this set** renames
  or recolours the one worn in its place, and **Delete this set** lets it go — charts that wore it wear the palette's
  again.
- **Preview**: a sensor's day with its bubble, the day's energy as bars and the house's gauge, drawn in the settings
  being chosen, in the light mode and the dark one side by side (under the cards, or in the side column on a wide
  screen). With motion off, every drawing is its resting frame.

Someone who is not an administrator sees the house's choices and the preview, and changes nothing.

## Where they are stored

In Home Assistant's own frontend data, not in a file of Fluvy's: the house under `frontend/set_system_data`
(key `fluvy`, writable by administrators), the person under `frontend/set_user_data` (key `fluvy`). Every browser
subscribes to both, so a palette changed on the desktop recolours the phone at once. What is stored is parsed and
never trusted: a value that does not make sense falls back to its default. A copy of the last applied look is kept in
the browser (`localStorage`, `fluvy:look`) only so that the page paints in the right colours before Home Assistant
answers.

**Backups.** Because both live in Home Assistant's frontend data, a Home Assistant backup keeps every setting of
Fluvy's and a restore brings them back: the look and the saved palettes, the cards' opacity and blur, whether they wear their colours exactly, the sliders' style, the fields' face, the statuses' colours, the lights' defaults, the order of the rooms,
the wall, the Charts tab (the style, the gauge, every detail, motion, the time shown and the points), the house's
own series colours, and which of Home Assistant's pages and its details dialog's history are Fluvy's. The panel's
*Preferences › Fluvy › Export* writes the same to a file — the house, the person and the options of every automatic
dashboard — and *Import* (an administrator's) reads it back on another house; a file from an earlier version brings
what it holds and leaves the rest at its defaults. What a screen keeps for itself (*This device · Size*, *Sheets*,
*Performance*, *Sidebar beside the page* and *Hide dashboard sidebars*, a device's wall and its *Screensaver too*)
stays in that browser and travels with neither. A card's own choices (its `chart`, its colours) are part of the
dashboard's configuration, which Home Assistant's backups keep as well; so is what *Customise* changed on an automatic
dashboard (its `edit`), which the settings file leaves where it is.

## "Everywhere" and the theme

Home Assistant's own pages take Fluvy's design only while the theme Home Assistant wears for that person is **Fluvy**,
**Fluvy Light** or **Fluvy Dark** ([the three](theme.md#the-file)) — their profile's theme, or the house's default. With
another theme, every Home Assistant page keeps that theme and the look stays on Fluvy's dashboards, as with "only
dashboards". The panel says so, naming the theme in use, and offers the Fluvy theme through the profile's own theme
picker; it never changes anyone's theme by itself.

## Our icons

With the look everywhere, Fluvy draws its own icons in Home Assistant's menus, in two places the house chooses apart
(1.19), each on until it is turned off:

| Switch | What it covers | Off |
| --- | --- | --- |
| **Our icons in the sidebar** | the sidebar's own pages, the apps people add most, the notifications, Settings' item and the menu button | Home Assistant's icons in the sidebar |
| **Our icons in Settings** | Settings' lists (their icon circles, About's, the restart dialog's) and the Material icons of Home Assistant's own pages, HACS's among them: the menus, the pencils, close, back and search, the edit bar's | Home Assistant's coloured circles and its icons |

So a house can wear Fluvy's icons in the sidebar and keep Home Assistant's in Settings, or the other way round. A house
that had turned the one icons switch of 1.18 off finds both off, one that left it on finds both on: nothing changes on
upgrade, and a settings file exported from 1.18 imports the same way.
