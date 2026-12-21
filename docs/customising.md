# Customising the cards

What every Fluvy card shares, and the options that work the same way on many of them. Each card's own page lists
every key it takes; [the cards](cards.md) has them all.

## Options every card takes

A card is its type, its entity and any option its editor offers. The editor shows an option only where it acts, with
its default, and never writes a default into the configuration.

```yaml
type: custom:fluvy-tile-card
entity: light.living_room_lamp
```

| Option | What it does | Example |
| --- | --- | --- |
| `name` | Your own words, or Home Assistant's parts (below). Left out: the friendly name. | `name: Sofa` |
| `icon` | An `mdi:` icon or a Fluvy glyph's name ([the list](theme.md#fluvys-icons)). | `icon: fluvy:living-room` |
| `title` | The head of a card that lists items. | `title: Batteries` |
| `tap_action`, `hold_action`, `double_tap_action` | Home Assistant's actions: `more-info` (the default), `toggle`, `navigate`, `url`, `perform-action`, `assist`, `fire-dom-event`, `none`. | `tap_action: { action: toggle }` |
| `icon_tap_action`, `icon_hold_action`, `icon_double_tap_action` | Makes the head's circle a button of its own. | `icon_tap_action: { action: toggle }` |
| `tone` | A colour from the palette's tones. | `tone: heat` |
| `color` | A colour name or `#rrggbb`. | `color: teal` |
| `card_color` | The card's surface in a quiet wash of a colour ([theme](theme.md#a-colour-per-card-and-per-item)). | `card_color: '#2a9d8f'` |
| `card_opacity` | 0 to 100; under 100 the view's background shows through. | `card_opacity: 80` |
| `card_border` | `false` leaves out the hairline. | `card_border: false` |
| `card_blur` | Under 100, whether what shows through is blurred. | `card_blur: false` |
| `stretch` | In a sections view, as tall as its row, so the cards side by side end level; with `grid_options.rows`, as tall as that many rows ([below](#as-tall-as-its-row)). | `stretch: true` |
| `exact_colors` | `true`: the colours the card names as Home Assistant draws them and a hex as typed, not the palette's tones ([theme](theme.md#exact-colours)). | `exact_colors: true` |
| `unavailable` | Out of reach: `dashed` (the default) or `quiet` (as when off). The card keeps its size either way. | `unavailable: quiet` |
| `show_icon` | The head's circle: `auto`, `always` or `never`. | `show_icon: never` |
| `name_lines` | `2`: the name may take two lines; the head is a line taller whatever the name. `0` hides the name; the head keeps its circle and its line, and a head with nothing left in it (`show_icon: never`, its line and its badge off) is not drawn. | `name_lines: 2` |
| `show_badge` | `false` hides the badge (a state or a count). Your own `badge` still shows. | `show_badge: false` |
| `show_head` | `false` takes the whole head away (1.27) on a card whose head holds only its circle, its name and its count: the Entities, Bars, Helpers, Actions, Updates, Openings, Items, Appliances, Alerts (rows), Thermostats and Rounds cards, and the People card (1.29), its map's round with it. Its name is still read aloud. The Entities, Bars, Openings, Thermostats and People cards' rows then take the card's own tap and hold, as the Alerts card's do; the others' rows each answer their own. | `show_head: false` |
| `names` | How a list names items with no `name`: `full`, `entity`, `device`, or Home Assistant's parts. | `names: entity` |
| `slider_style`, `slider_words` | `ruler`, `bar`, `liquid`, `fill` (a tile) or `house`; the figures under the slider: `ends` or `none`. | `slider_style: bar` |
| `reading_style`, `reading_scale` | A reading nobody can move: `needle`, `bar` or `house` (the Vehicle card's also `liquid` or `ring`), the card as tall in each; whether the scale's figures stand under it. | `reading_style: bar` |
| `temperature_unit` | The card's temperatures in `c` (Celsius) or `f` (Fahrenheit; `F` and `°F` read alike), whatever each person chose; left out, each person's unit, else the house's ([below](#temperatures-in-your-own-unit)). | `temperature_unit: f` |
| `empty_text`, `hide_empty` | What an empty list says; `hide_empty: true` hides the card until something is listed. | `empty_text: All closed` |

- Left out, `card_opacity`, `card_border`, `card_blur`, `stretch`, `exact_colors`, `unavailable` and `slider_style`
  are the house's ([settings panel](settings-panel.md#cards)).
- **A card at 0 %** is clear: nothing of it is frosted, whatever the house's blur, so only its words, its circles and
  its hairline stand on the view (`card_border: false` takes the hairline too). A lit tile and a light card lit in its
  light's colour stay solid, and the cards an [Expander](cards/expander.md), a [Swipe](cards/swipe.md) card, a
  [Stack](cards/stack.md) card or a [sidebar](sidebar.md) holds wear its surface, not their own. `card_blur: true`
  frosts a card at any opacity, 0 included; a device in Lite blurs nothing.

```yaml
type: custom:fluvy-room-card
area: living_room
card_opacity: 0     # clear: no fill, no frost
# card_blur: true   # a frosted pane with no fill of its own
```
- **Exact colours** (1.25): every colour the card names (its `color` and `card_color`, an item's, a state's, a
  threshold's, a chart's series, the house's set of series colours, a lit bulb's) is worn as named: Home Assistant's
  own `#ffc107` for `amber`, a hex as typed. Lines, bars, glyphs and fills are the colour itself (a tint palette's fill
  is a fifth of it over the card, as Home Assistant's tile draws it); words on a fill are black or white, whichever
  reads, and a figure written in the colour is taken only as much lighter or deeper as it needs to read.

```yaml
type: custom:fluvy-tiles-card
exact_colors: true
tiles:
  - entity: light.kitchen_pendant
    color: amber        # Home Assistant's #ffc107
  - entity: light.bedside_lamp
    color: '#e91e63'    # as typed
```
- `show_badge`: the lock, alarm, cover, vacuum, thermostat, appliance, 3D printer, vehicle, humidity, timer, updates,
  gauge, distribution, bars, energy balance, grid, car charger, batteries, energy devices, energy usage and production
  cards (the thermostat's older `show_state` still works).
- `names`: Entities, Tiles, Room lights, Openings, Bars, Readouts, Stat tiles, Distribution, Helpers, Actions, Scenes,
  Cameras, Updates, Waste collection, Thermostats (whose rows are named by their room by default, `names: area`, where
  a room holds one of them).
- `slider_style`: the light, slider, tile, tiles, lights, media, fan, cover and helpers cards.
- `reading_style`: the vacuum, batteries, car charger, vehicle, timer and humidity cards ([below](#readings-as-a-bar)).
- `rest_icon` (1.28, #321): a tile's icon at rest, `accent` (as before) or `neutral` (grey, so only what is on is
  coloured), on the Tile, Tiles (the card's, and each tile's own in `tiles`), Template and Slider (`variant: tile`)
  cards; left out, the house's ([settings panel](settings-panel.md#cards), *Icons at rest*).

![Six tiles three times: the icons at rest in the accent as before, then grey at rest in light and in dark, where only the heater, which is on, keeps its colour; every tile keeps its size](images/1.28/rest-icons.webp)

- `slider` and `quick_actions` (1.27): a compact tile, the Tiles card's and the Template card's, its own slider and
  small rounds at its end; a Room card's tiles their `slider` ([Tiles](cards/tiles.md#a-row-of-one-line)).
- `show_stepper` on a tile (1.27): a number's or a helper's − and + on the Tile card and on a tile of the Tiles card,
  as a row's on the Entities card (`number_control: stepper`), off until asked
  ([Tiles](cards/tiles.md#numbers-you-can-step)).
- `hide_empty` helps a list filled by [auto-entities](troubleshooting.md#a-list-filled-by-auto-entities).
- To fold a card away under a head (a [Room](cards/room.md), [Rooms](cards/rooms.md) or any other), put it in an
  [Expander](cards/expander.md): a tap opens it, and it remembers whether it was open.

![The same tiles and list named by friendly name, then by Home Assistant's parts](images/1.22/names.webp)

**A name from Home Assistant's parts**: `entity`, `device`, `area`, `floor`, or `{ type: text, text: … }`, one or a
list joined by a space.

```yaml
name: { type: entity } # a light "Baum" on the device "EG_GA_L_Baum": "Baum", not "EG_GA_L_Baum Baum"
# name: [{ type: entity }, { type: area }]  ->  "Baum Garten"
```

An item's own `name` always wins; a helper (no device) keeps its name. Two items that read alike stay alike, so name
those yourself. On the automatic dashboards, see [names](automatic-dashboard.md#names).

**An icon left out** is the one set for the entity in Home Assistant, else Fluvy's glyph for its kind (a door drawn
open or shut; a battery's charge, a signal's bars and a valve open or shut where the house's icons show their level,
[*Appearance › Cards*](settings-panel.md#cards)), else its integration's.

**Taps.** The head is the card's button: a tap runs `tap_action`, a still press `hold_action`. A switch or a "…" in
the head, and the body's controls, keep their own taps. With a keyboard: Enter taps, Shift+F10 holds. An action with
a `confirmation` asks first.

**A lock locks at one tap and asks before it unlocks**, wherever a tap toggles it (a tile, a round, a row): Home
Assistant's own dialog, its words naming the service. An action's own `confirmation` asks in its place, and
`confirmation: false` unlocks at once:

```yaml
tap_action:
  action: toggle
  confirmation: false # this lock unlocks without asking
```

**A tile asks first** wherever its toggle does: its switch, its wall rocker and its circle where it is the switch run
the toggle its `tap_action` (else its `icon_tap_action`) names, `confirmation` and all. `confirm: true` ("Ask first")
makes whatever switches it ask in Home Assistant's dialog, on the Tile and Template cards, a Tiles card (or one of its
tiles) and a Room card's tiles; its details and its slider never ask:

```yaml
type: custom:fluvy-tile-card
entity: switch.printer
confirm: true
```

A row's switch (the Entities and Water & gas cards) and a round of the [Rounds](cards/rounds.md) card, where it names
no tap, flip only what a second tap undoes: lights, switches, fans, blinds, valves, humidifiers, sirens, automations,
remotes, groups (and a lock, as above), as the quick actions of the Vacuum, Lock and Alarm cards do. A vacuum, a
player, a scene, a script and a button open their details there; a room's quick action, a
[greeting](cards/hello.md)'s, an entity among a [Vehicle](cards/vehicle.md) card's controls or quick actions, and a
card's own `buttons`, runs what it stands for (a scene, a vacuum, a player, a script). Any round, a room's quick
action or a card's, asks first with `confirm: true`, as a card's `buttons` do.

**The greeting's parts** answer on their own once an action is set: `weather_tap_action`, `weather_hold_action` and
`weather_double_tap_action` run for its weather entity, `date_tap_action` and its kin for what needs none (a calendar's
view, an address). The avatar keeps the card's own actions:

```yaml
type: custom:fluvy-hello-card
weather: weather.home
weather_tap_action:
  action: more-info
date_tap_action:
  action: navigate
  navigation_path: /calendar
quick_actions:
  - light.hall
  - lock.front_door
  - scene.good_night
```

### As tall as its row

In a sections view, cards side by side are each as tall as they are, so a shorter one leaves a ragged foot under it.
`stretch: true` (1.27) makes a card as tall as its row: its surface reaches the row's foot, level with the tallest
card beside it, and it composes the room: its head stays at the top, level with the heads beside it, and what it holds
stands in the middle of the room under it (a card with no head, such as a clock, in the middle of the card; a list of
rows right under its head, the room at its foot; a tile keeps its icon and its name at the top and its slider at its
foot). The Chart card's plot, the Map card's map, the
Camera and Cameras cards' pictures, the Web card's page, the Room card's photo and the Swipe card's pages take the
room instead. A card of a number of rows (Home Assistant's
*Layout* tab) fills them the same way; without `stretch` it is as tall as it declares, under them. Nothing changes in a
masonry or panel view, in a stack, or across the columns of a view. For every card at once, turn on *As tall as their
row* in [*Appearance › Cards*](settings-panel.md#cards); a card's own `stretch: false` keeps it as tall as it is.

```yaml
type: custom:fluvy-chart-card
series: [sensor.electricity_price]
stretch: true # level with the thermostat beside it, the chart taking the room
```

Every card's editor offers it under *Appearance › Height*: *Its own* (as before, nothing written), *As tall as its
row* (`stretch: true`), or a number of rows, 3, 4, 5 and so on, each with its height beside it (in Fluvy's theme a row
is 56 px and 16 lie between two, so 4 rows are 272 px). A number of rows writes Home Assistant's own `grid_options.rows`
with `stretch: true`, so the card is exactly that tall and fills it; its columns stay as the *Layout* tab set them. The
editor offers only the rows that hold the card whole, up to 12, and *Its own* takes the rows out again. Rows set by hand
without `stretch` keep the card as tall as it is in them, as before.

```yaml
type: custom:fluvy-gauge-card
entity: sensor.incoming_voltage
stretch: true
grid_options:
  rows: 5 # 344 px, level with the clock beside it in five rows too
```

![Electricity, a ceiling light and the front door, each set to four rows in a section, their heads level and each composing its room, in light and in dark](images/1.27/height.webp)

![A row of two voltage gauges beside the house's electricity in a section: ragged as before, then level with stretch, the flow's diagram in the middle of the room under its head, in light and in dark](images/1.27/stretch.webp)

### Temperatures in your own unit

Each person may read every temperature in °C or °F, whatever Home Assistant's own unit
([settings panel](settings-panel.md#temperatures-in)), and a card may keep one of its own:

```yaml
type: custom:fluvy-thermostat-card
entity: climate.lounge
temperature_unit: f   # this card in Fahrenheit, whoever reads it
```

- Its readings, a thermostat's and a weather's figures, the forecast, the charts and their history and statistics are
  shown in that unit, and a bare degree says it (`71°F`) where it is not the house's.
- A setpoint is shown as it is, rounded to what the device's step needs (a whole °C device shows 25 °C as 77 °F, 26
  °C as 79 °F); a stepper goes to the device's own next setpoint shown as another figure, and sends Home Assistant its
  own unit.
- The figures you write (`min`, `max`, `y_min`, `y_max`, thresholds, a schedule's targets) stay in the unit Home
  Assistant reports the entity in, and are converted where they are compared.
- Left out, each person's unit; nothing changes for a person who keeps the house's.

![The same thermostat and temperature sensor twice, in the house's degrees and in a card set to Fahrenheit, in light and dark: Lounge heating, target 21.5 °C now 20.6°, beside target 71 °F now 69.1 °F with its Heat tile saying 71°F; the lounge temperature 21.4 °C beside 70.5 °F](images/1.28/temperature-card.webp)

## Details sheets

A `more-info` on a Fluvy card (a head's tap, a row's tap, a tile's hold) opens Fluvy's own sheet for these kinds. Any
other entity, or a card that is not Fluvy's, opens Home Assistant's dialog.

![The details sheets of a light, a thermostat and a speaker](images/1.20/details-sheets.webp)

| Kind | The dial | Under it |
| --- | --- | --- |
| Light | Brightness | −, switch, +; colour or temperature ruler, quick colours, **Effect** |
| Climate, water heater, humidifier | The target | −, +; modes; **Preset**, **Fan**, **Swing** |
| Cover, valve | Position | Open, stop, close; **Tilt** |
| Media player | Volume | Power, previous, play, next, mute; **Source**, **Sound mode** |
| Fan | Speed | −, switch, +; **Oscillate**, **Direction**, **Preset** |

Its **…** opens Home Assistant's details; its foot shows the last 24 hours, and a tap there opens
[History](pages.md#history). The house turns the sheets off in the settings panel (Appearance → Details sheets), and
chooses there which kinds keep their last 24 hours (*Sheets show their last 24 hours*: every kind until chosen). One
action chooses with `details` and `history`:

```yaml
type: custom:fluvy-tile-card
entity: light.floor_lamp
tap_action:
  action: more-info
  details: home-assistant # this tile keeps Home Assistant's dialog; `fluvy` asks for the sheet
```

```yaml
type: custom:fluvy-tile-card
entity: media_player.kitchen_speaker
tap_action:
  action: more-info
  history: false # its sheet without the last 24 hours; `true` shows them where the house does not
```

A sheet without its last 24 hours asks Home Assistant's recorder nothing.

### A ruler in the dial's place

A sheet can draw its one control on a ruler across it, the figure beside it, in place of its dial: shorter on a phone,
and set with one thumb (a range is two rulers, low over high). Every sheet keeps its dial until one of three says
otherwise, the nearest first: the action (`dial`), then the card built round that control (`sheet_dial` on the Cover,
Thermostat, Light, Fan and Media cards, for their own entity; *Dial in the details sheet* in their editors), then the
house (*Sheets with a dial* in the settings panel, Appearance → Details sheets: every kind until chosen).

```yaml
type: custom:fluvy-cover-card
entity: cover.living_room_blind
variant: horizontal
sheet_dial: false # its sheet on a ruler, as the card; `true` keeps the dial where the house does not
---
type: custom:fluvy-tile-card
entity: light.floor_lamp
tap_action:
  action: more-info
  dial: false # this tile's sheet on a ruler, whatever the house keeps
```

An entity with nothing to set (a garage door, a light that only switches) is its keys alone. A cover's sheet on a
ruler is its card across: its ends in the card's words and the card's favourites under the tilt.

![A blind's details sheet twice: round its dial, and on a ruler across the sheet with its tilt and its card's favourites, much shorter](images/1.26/sheets-ruler.webp)

A sheet opened from a Cover card reads the cover as that card does, with its dial or without: a position reported
turned round (`invert_position`) or counted as the blind comes down (`direction: down`), a tilt turned round or in
degrees (`invert_tilt`, `tilt_angle`).

### A device's sheet

A robot vacuum or mower, a lock, an alarm, a camera, a 3D printer, an appliance and a car open Home Assistant's dialog
until the house turns their sheet on (*Devices with a sheet* in the settings panel, Appearance → Details sheets, each
off until chosen) or an action asks for it with `details: fluvy`. Their sheet is the device's own Fluvy card under the
sheet's head: the robot's map, commands and suction, the lock's slide, the alarm's modes and keypad, the camera's picture, the
printer's, the appliance's and the car's readings and controls, each asking first where its card asks. A printer, an
appliance and a car open theirs from any entity of their device; opened from the device's own card, the sheet keeps
what that card says (its name, its map, its parts in your order). Its foot shows the last 24 hours where the kind has
one worth showing: how long the robot worked, the door stood unlocked, the alarm was armed, the printer printed and the
appliance ran, the car's charge.

```yaml
type: custom:fluvy-tile-card
entity: lock.front_door
tap_action:
  action: more-info
  details: fluvy # the lock's sheet, whatever the house says
```

![A washing machine's sheet, its card under the sheet's head and its last 24 hours at the foot, and in dark a car's sheet while it charges at home](images/1.27/device-sheets.webp)

### A light group's lights

A light that is a group can list its lights in its sheet, under the group's own controls: each with its name, its
state and level and its switch, in its own colour where the house shows lights' colours, a tap opening that light's
own sheet with the way back. The house turns it on (*A group's sheet lists its lights* in the settings panel,
Appearance → Details sheets: off until chosen), and one action with `members`:

```yaml
type: custom:fluvy-tile-card
entity: light.downstairs
hold_action:
  action: more-info
  members: true # this group's sheet lists its lights, whatever the house says
```

![A light group's sheet in light and dark: its dial and colours, then its five lamps, each with its state, its level and its switch in its own colour, one out of reach](images/1.27/group-sheet.webp)

### Buttons of your own

The action that opens a sheet can add a row of buttons under the sheet's controls, on a sheet of every kind (a
speaker's "Browse Spotify", a light's "Scenes", a thermostat's "Schedule"): each with a `name`, an `icon` and its own
`tap_action`, the actions Fluvy's cards take. A button that goes to a page (`navigate`) closes the sheet first, and
the page is one of Home Assistant's own (a path such as `/lovelace/scenes`); one that opens an entity's details
(`more-info`) opens that entity's sheet in this one's place, its circle the way back; one that asks first
(`confirmation`) asks as a card's tap does. On a media player's sheet, `browse: true` adds **Browse media** first,
which opens Home Assistant's media browser for that player, where the player can browse. Both are written in YAML,
as `details` and `history` are, and a sheet without them is as it was.

```yaml
type: custom:fluvy-media-card
variant: mini
entity: media_player.family_room_speaker
tap_action:
  action: more-info
  details: fluvy
  history: false
  browse: true # Browse media: Home Assistant's media browser for this player
  buttons:
    - name: Browse Spotify
      icon: mdi:spotify
      tap_action:
        action: navigate
        navigation_path: /media-browser/media_player.family_room_speaker
```

![A speaker's sheet with Browse media and Browse Spotify under its controls, and in dark a floor lamp's with a Scenes button](images/1.27/sheet-buttons.webp)

The buttons fill the width of the sheet, as many to a row as hold their names whole.

A card of your own opens the same, by the house's choice: Fluvy's sheet where it has one, else Home Assistant's
dialog. Pass your card's element as `from`, so the focus comes back to it, `history` to say whether its last 24
hours show, `dial` whether it keeps its dial, `members` whether a group lists its lights, and `buttons` and `browse`
as an action writes them:

```js
window.__fluvy?.openDetails('climate.living_room', { from: this });
window.__fluvy?.openDetails('media_player.kitchen_speaker', { from: this, history: false });
window.__fluvy?.openDetails('cover.living_room_blind', { from: this, dial: false });
window.__fluvy?.openDetails('light.downstairs', { from: this, members: true });
window.__fluvy?.openDetails('light.floor_lamp', {
  from: this,
  buttons: [{ name: 'Scenes', icon: 'mdi:palette', tap_action: { action: 'navigate', navigation_path: '/lovelace/scenes' } }],
});
```

## Customisation

Every card lets you choose what it shows:

- `show_*` keys show or hide a part (`show_fan`, `show_presets`).
- Subset lists pick and order a row's items: `modes: [off, heat, cool]`.
- `variant` (on a tile, `size`) picks another layout.
- Chip rows fill their row; `preset_style: chips`, `fan_style: chips` or `suction_style: chips` makes them
  content-sized.
- `modes_style: icons` draws a thermostat's modes as one row of 44 tiles, an icon over each word.
- `when_off: essentials` keeps an off thermostat to its head, value and modes, and an off fan to its switch and ruler.
- `current_entity` reads a thermostat's room from another sensor where its own reading is wrong or missing (1.28): on
  the Thermostat card, and each thermostat of the Thermostats card; its dial, its row, the average and its details all
  say the sensor's, and the thermostat's own while the sensor cannot be read.
- `temperature_entity` says a sensor's temperature in the weather's place on the Weather, Clock and
  [greeting](cards/hello.md) cards (1.28): a boiler's outdoor probe, a garden thermometer. The forecast stays the
  weather's, a tap on the Weather card's figure opens the sensor, and the weather's own is said while the sensor
  cannot be read.
- A bars row is low under its `low` and high over its `high` (a battery or a soil's moisture: under 20 %).

![Temperatures read from a sensor of their own. In light, the Lounge thermostat's dial at 21.0 °C saying Now 21.1° from the room's sensor, and under it the Lounge and the Snug in half a section, each saying the sensor's Now. In dark, the Weather card's hero saying Outside · Clear 16.4 °C from a garden thermometer while its hours and days stay the weather's, and under it the greeting's 16° Clear and the Clock card's Outside 16 °C](images/1.28/sensors.webp)

A row of choices always shows the value in force, first and chosen, even when your list leaves it out:

![A fan speed and a preset the card does not offer, shown first and chosen](images/1.22/in-force.webp)

### Tiles: two lines and readouts

![A compact tile with one, two and three readouts on its line, then as columns at its end](images/1.22/readouts.webp)

```yaml
type: custom:fluvy-tile-card
entity: switch.nas
size: compact
name_lines: 2       # compact 88 px instead of 76, mini 124 instead of 108
line_readouts: all  # every readout on the line: "On · CPU 55 °C · Disk 41 °C · 0.12 kW"
readouts:
  - entity: sensor.nas_cpu_temperature
    name: CPU       # its label, before its figure
  - entity: sensor.nas_disk_temperature
    name: Disk
  - entity: sensor.nas_power
    unit: kW
    decimals: 2
```

- Without `line_readouts: all`, a compact or mini tile says only the first readout; a large tile shows them in its foot.
- `readouts_layout: end` stands a compact tile's readouts at its row's end, as columns.
- The sensor card names its readouts by their measure; `label` names its own sensor, an entry its `name`.

### Charts

A chart uses the house's style ([settings panel](settings-panel.md#charts)) unless the card sets `chart`:

| `chart` | Looks like |
| --- | --- |
| `classic` | The factory style |
| `soft` | A soft fill, hairlines at the quarters, a knob at the end |
| `glow` | A glowing line |
| `minimal` | A thin line ending in a dot |
| `step` | Each reading held across its slot |
| `bars`, `columns` | Up to 24 bars: what a meter gained, or the slot's mean (sensors that add up only) |

```yaml
type: custom:fluvy-sensor-card
entity: sensor.living_room_temperature
chart: soft
line_width: thin # fine keys: curve, fill, line_width, glow, show_points, show_grid, show_axis, highlight
hours: 24        # the house's window (12 hours) unless the card says; the Chart card says `span`
points: 30m      # a point every 30 minutes, each Home Assistant's reading then
```

- The card's key wins over the house's setting. `animate: false` draws it still.
- The energy, history bars, production, distribution and bars cards take `chart` too ([energy cards](energy.md)).

### Gauges

`gauge` on a gauge card: `ticks` (the default), `dial` (the thermostat's), `ring`, or one that moves with what it
reads:

| `gauge` | For | Moves |
| --- | --- | --- |
| `liquid` | A percentage, a humidity | Two slow waves |
| `thermo` | A temperature | A sky: snow, sun, a desert from 35 °C |
| `tank` | A volume, a level, or the rain fallen (`mm`, `in`) | Bubbles while it fills |
| `battery` | A charge | A level, the bolt while charging |
| `pulse` | Power | Rings, faster with more |
| `air` | Wind, airflow | Streamlines |
| `sun` | Solar power | Rays |

```yaml
type: custom:fluvy-gauge-card
entity: sensor.terrace_temperature
gauge: thermo
stats: [max, average] # the row under it; show_stats: false leaves it out
```

A moving gauge on a sensor it does not fit draws the ticks; `animate: false` rests it. The humidity card takes
`ticks` (its ruler) or `liquid`; its older `ruler` is the same ruler, the reading's needle on it.

A tank fills to its `max` (else the highest it read in its window): a day's rain gauge reads well at `max: 50` (mm),
or `max: 2` (in).

```yaml
type: custom:fluvy-gauge-card
entity: sensor.garden_rain_today
gauge: tank
max: 50
```

![The Gauge card's tank drawing a day's rain, in light and dark: Garden with 12.4 mm and Porch with 0.49 in of precipitation in a teal tank under a wave, with the day's minimum, maximum and average under each](images/1.28/rain-tank.webp)

### A gauge on a round

A round draws its reading on itself wherever rounds are drawn: the Rounds card, a room's `quick_actions`, the Rooms
card, a thermostat's `rounds` and a car's small icons.

```yaml
type: custom:fluvy-room-card
area: living_room
quick_actions:
  - lights
  - entity: sensor.living_room_humidity
    gauge: arc # or zero, sector, fill
  - entity: climate.living_room
    gauge: fill
    attribute: current_temperature # a number of its attributes, in its state's place
    min: 15
    max: 25
```

- `min` and `max` take a number, an entity or a template. Left out: the entity's own range, or 0 to 100 for a
  percentage. `zero` runs left under zero and right over it.
- `decimals` sets how its reading is written; `thresholds` colour it ([Thresholds](#thresholds)).
- More in [the Rounds card](cards/rounds.md#a-gauge-on-a-round).

### Readings as a bar

A reading nobody can move (a battery's charge, a car's tank, a timer's elapsed time, a room's humidity) stands on a
ruler with its needle. `reading_style: bar` draws it as a thin rounded bar filled to the reading instead, no ticks and
nothing to hold, its scale's figures under it. The card stays as tall: the bar and its figures stand in the middle of
the ruler's room, so cards side by side keep their rows level whichever look each has. A charge limit, a target or a
reserve stays a line across the bar, the humidity's comfort band a pale pill round it, and a low charge keeps its
warning colour.

```yaml
type: custom:fluvy-batteries-card
reserve: 20
reading_style: bar      # needle, bar, or house (left out)
# reading_scale: false  # no 0 · 50 · 100 under the bar
```

![A robot vacuum's battery as a needle on its ruler, then as a thin bar with its scale, the card as tall, in light and in dark](images/1.27/reading-bar.webp)

- On the vacuum, batteries, car charger, vehicle (each gauge of a hybrid), timer and humidity cards.
- The Vehicle card also draws its battery and its tank as a `liquid` or a `ring` (1.26's `hero` still reads), in the
  same room ([Vehicle](cards/vehicle.md#its-battery-and-its-tank-in-any-look)).
- Left out (or `house`), the house's choice ([settings panel](settings-panel.md#sliders)).
- `reading_scale: false` takes the figures from under the needle or the bar, the reading in the middle of its room.
  The timer's elapsed time has none to show.

### Lights

```yaml
type: custom:fluvy-light-card
entity: light.sofa_lamp
show_brightness: when_on       # true (the default), false (the head alone), when_on
tint: on                       # the card in the light's colour while it is on; always: at rest too
tint_strength: full_brightness # full (the default), soft, brightness, full_brightness
colors:                        # quick colours, in this order
  - warm
  - color: "#ff2d55"
    name: Lila
  - color: [0, 128, 128]
  - deep-purple
  - kelvin: 2200               # a white at this temperature, kept to the bulb's range
    name: Candle
  - picker                     # the browser's colour picker
```

![The Light card with whites in kelvin among its quick colours, in light and dark: brightness 75 %, the colour temperature ruler toward Warm, and the chosen warm white ticked; in dark a second lamp, Wohnzimmer, with four whites and a blue](images/1.28/light-kelvin.webp)

- A white in `kelvin` is sent as that colour temperature, its round the white's (1.28); a `color` beside it only
  changes how the round looks. The room lights card's quick colours take it too.
- A white shows its warmth, a candle's warmest; `light_whites: palette` uses the palette's lit colour.
- `light_colors: true` puts the bulbs' colours on tiles, a room's tiles and entities rows (the room lights card does by
  default).
- Which colour a light wears: its own `color`, its `tone`, the bulb's colour, the card's `color`, the card's `tone`.
- Left out, `tint` is the house's (settings panel → Appearance → Lights).

`show_color: true` on the room lights card adds a colour round that colours every light of the room at once
(`color_control: wheel` for a wheel):

```yaml
type: custom:fluvy-lights-card
area: living_room
show_color: true
colors: [warm, cool, red, orange, '#8e44ad', picker]
```

`variant: rows` on the room lights card lists each light as a row, its name over its state and level: a tap on a row
switches its light, a hold opens it. `control` says what ends the head over chips, tiles and rows: the room's `switch`,
a `badge` that says how many are on (the rows' own), or `none`.

`lamp_switches: true` on the room lights and room cards counts an area's lamps on plugs among its lights: a switch whose
name says it is a lamp (Workbench lamp, 工作室 电灯), read in every language as the automatic dashboards read it. A
kettle on its plug stays out. A list of your own `lights` wins.

### History bars

The history bars card reads a sensor's long-term statistics: `days` bars of a `period` (days, weeks, months). `head`
and `facts` list what to say: `total`, `average`, `highest`, `lowest`, `today`, `co2` (× `co2_factor`), `trees`, `km`,
`money` (× `price`), `share` (`of` another sensor), `template`.

```yaml
type: custom:fluvy-history-bars-card
entity: sensor.grid_export_energy
price: 0.19
facts:
  - kind: share
    of: sensor.solar_energy
    name: Share of production
  - kind: money
    name: Revenue (est.)
```

```yaml
# a counter that starts again from zero: read by its own readings
type: custom:fluvy-history-bars-card
entity: sensor.rain_this_month
days: 28
include_today: true
reset: month  # day, week, month, year; never for a lifetime meter
unit: in
```

- `stat: state` draws each bar as the reading at its end: a monthly rain gauge with `period: month` shows each month's
  rain.
- `range: this_month` or `this_year` shows the month or the year so far, today's bar or this month's dashed while it
  runs; `last_month` and `last_year` show them whole, and `range: year` with `year: 2025` a year gone by, its twelve
  months. Left out (`rolling`), the last `days`.
- `entity`, and each sensor `entities` sums, takes a statistic an integration imports with no entity behind it
  (`linky:consumption`): the editor picks one in Home Assistant's statistic picker.
- The equivalents are rough and yours to set: 0.4 kg of CO₂ a kWh (`co2_factor`), 22 kg a tree a year, 5 km a kWh.
- A sensor with no state class has no statistics: its bars come from the recorder (`source: history`).

![The sun's production this month by the day, today's bar dashed, and in dark this year by the month](images/1.27/history-bars-range.webp)

## Templates in row text

In any list of rows (entities, lock, alarm, camera, bars, stat tiles, actions, helpers), `secondary` may be a Home
Assistant template, kept live. `entity` is the row's entity, `user` the person looking.

```yaml
type: custom:fluvy-entities-card
rows:
  - entity: climate.living
    secondary: "{{ state_attr('climate.living', 'current_temperature') }} °C · {{ states('sensor.humidity') }} %"
```

A row's "2 h ago" is Home Assistant's `last_changed`, which a restart resets. `since` reads the real one from a
timestamp sensor or `attribute:<name>`; the openings card names one for every row with `since_pattern`.

```yaml
type: custom:fluvy-openings-card
since_pattern: sensor.{id}_real_last_changed # {id}: the row's object id; {entity}: its whole id
rows:
  - binary_sensor.front_door
  - entity: binary_sensor.garage_door
    since: attribute:last_opened # a row's own wins
```

## Extra rows on a card

The Light, Fan, Cover, Thermostat, Media player, Humidity and Vacuum cards take `rows`, as the Lock, Alarm and Camera
cards do: any entity as a row under the card's own controls (a robot's under its map, where it draws one). A select
opens its dropdown, a switch has its switch, a sensor says its value.

```yaml
type: custom:fluvy-light-card
entity: light.sofa_gradient_strip
rows:
  - select.sofa_gradient_strip_scene # Hue's gradient scene, chosen from its dropdown
  - entity: button.sofa_strip_next_scene
    icon: mdi:skip-next
    tap_action: { action: toggle } # a press: the button is pressed
  - sensor.living_room_light_level
```

![A Light card with a gradient scene's dropdown, a button and a light level as rows under its colours, and in dark a Thermostat card with a schedule's switch and a preset's dropdown under its modes](images/1.26/extra-rows.webp)

- A row takes what a Lock card's row takes: `name`, `icon`, `secondary`, `since`, `tone`, `color`, its own actions, and
  a select's `options` and `labels`. `show_rows: false` hides them all.
- A button, a script or a scene opens its details until its row's `tap_action` says `toggle`, so a slip never runs it.
- The compact Light, Fan and Cover cards and the mini player draw no rows. With `when_off: essentials`, a fan's and a
  thermostat's rows wait for it to run, as its presets do.

## Parts in your own order, buttons and small icons

The Vehicle, Vacuum, Lock, Alarm, Thermostat, Cover, Fan, Light, Media and Humidity cards take three more keys, each
changing nothing until it is written:

```yaml
type: custom:fluvy-vacuum-card
entity: vacuum.robot
sections: [head, battery, readouts, suction, controls, buttons, drive, quick_actions]
buttons:
  - entity: button.robot_empty_bin # pressed
    name: Empty bin
  - entity: switch.robot_do_not_disturb # switched
  - entity: script.clean_the_kitchen # run
    confirm: true # asks first
  - name: Hallway
    icon: mdi:door
    tap_action: { action: navigate, navigation_path: /dashboard-home/hallway }
quick_actions:
  - sensor.robot_filter_left
  - binary_sensor.robot_bin_full
show_quick_states: true
```

![A robot vacuum with its keys under its commands and small rounds at its foot, and in dark a thermostat with its modes over its dial and its keys and rounds under it](images/1.27/parts.webp)

- `sections` lists the card's parts in the order they are drawn; a part left out is not drawn. The Vacuum card's are
  `head`, `map`, `presets`, `readouts`, `battery`, `controls`, `buttons`, `suction`, `rows`, `quick_actions` and
  `drive` (the drive pad in a place of its own, its first press starting remote control); the Lock card's `head`,
  `controls` (its slide), `open` (the latch), `buttons`, `rows`, `quick_actions`; the Alarm card's `head`, `modes`,
  `buttons`, `rows`, `quick_actions`. The Thermostat card's are `head`, `target` (the dial, or the value over its
  ruler), `readouts`, `modes`, `presets`, `fan`, `buttons`, `rows`, `quick_actions`; the Cover card's `head`,
  `position`, `controls` (its commands), `position_presets`, `tilt`, `tilt_presets`, `favorites`, `buttons`, `rows`,
  `quick_actions`; the Fan card's `head`, `speed`, `oscillation`, `direction`, `presets`, `buttons`, `rows`,
  `quick_actions`; the Light card's `head`, `brightness`, `color` (the temperature's or the hue's ruler), `colors` (the
  quick colours), `buttons`, `rows`, `quick_actions`; the Media card's `head`, `seek`, `transport`, `volume`,
  `sources`, `buttons`, `rows`, `quick_actions` (the player and the hero; the mini row has none); the Humidity card's
  `head`, `value`, `band` (the comfort ruler or the liquid), `trend`, `humidifier`, `buttons`, `rows`,
  `quick_actions`. The Vehicle card's are in [its page](cards/vehicle.md).
- Each button can have a `show_when` condition (1.30). On a Light card, `show_when: {state: 'on'}`
  follows the light, even when the button itself runs a scene. Set `show_when: {entity: sensor.lux, below: 50}`
  to follow another entity. The condition accepts the same comparisons as a row's below.
- `buttons` are keys under the card's commands, each a round with its name: an entity is pressed, switched or run by
  what it is, an action runs as it says. Each takes `name`, `icon`, `color`, `confirm` and its own actions.
- `quick_actions` are small rounds across the card, lit while on: a tap switches what is safe to switch, a hold opens
  the details. They take what a [Rounds](cards/rounds.md) card's rounds take, and `show_quick_states` and
  `quick_state_position` say their states, as a room's do.
- A round's `name`, `icon` and `color` each take a template (1.29), wherever rounds are drawn: a card's
  `quick_actions`, a room's, a tile's, the Rounds card's items. It is rendered with the round's own entity as
  `entity`; its colour is read as a written one (a tone such as `cool`, a colour's name, `#rrggbb`, `rgb()`), its icon
  as an icon (`mdi:fire`). Until it answers, or where it gives nothing, the round keeps its own.

## Sections and rows on a condition

The Bars and Entities cards' rows can stand in sections, and each row can show only on a condition.

![Batteries in Downstairs and Upstairs sections, all and only the low ones; a kitchen's rows in sections](images/1.19/sections.webp)

```yaml
type: custom:fluvy-bars-card
title: Batteries
show_rows_when: { below: 30 }   # every row that names no condition
empty_text: Nothing under 30 %
rows:
  - type: section
    label: Downstairs
  - sensor.front_door_battery
  - entity: sensor.kitchen_window_battery
    show_when: { below: 50 }    # a row's own
  - type: divider               # a hairline alone
  - section: Upstairs           # the short form
    line: true                  # a hairline over the label
  - sensor.leak_sensor_battery
  - entity: sensor.guest_room_battery
    show_when: { entity: input_boolean.guests, state: 'on' }
```

- `show_when` takes `above`, `below`, `state` (a word or a list), `state_not`, and `entity` to read another entity.
  Every part must hold; it is plain data, never a template.
- A section with no row showing is not drawn. The head's count reads only the rows that show.

## A long list folded

`max_rows` (1.27, #290) shows the first rows of a list and folds the rest behind a "3 more" row, which opens them in
place and then reads "Show less", as the Automations card's list does. It folds the Entities, Bars, Updates, Actions,
Helpers, Thermostats and Rooms cards' lists, the Room lights card's rows, and the
[extra rows](#extra-rows-on-a-card) of the Light, Fan, Cover, Thermostat, Media player, Humidity, Vacuum, Lock, Alarm
and Camera cards.

```yaml
type: custom:fluvy-entities-card
title: Kitchen
max_rows: 3     # left out, every row
entities:
  - switch.kettle
  - switch.coffee_machine
  - switch.dishwasher
  - switch.extractor_fan
  - switch.under_cabinet_lights
  - switch.water_softener
```

![A kitchen's list folded after three rows behind a "4 more" row, and in dark open, every row with "Show less" at its foot](images/1.27/fold.webp)

- One row over the fold is drawn as a row, never "1 more". The rows a condition hides (`show_when`) are not counted,
  a section stands over the rows it shows, and the head still counts the whole list.
- A list the automatic dashboards cut, which ends in its "N more" row to a page of every one (`more_path`), never
  folds: that row is its fold.
- The card declares the height of what it shows folded, its fold's row with it.
- The Automations, Openings and Appliances cards fold their own way (their own `max_rows`); the Items card keeps its
  window of rows, the rest in its sheet, and the Distribution and Energy devices cards gather the rest into "Other".

## Groups by room

The Tiles and Scenes cards can show their items in groups, each under a quiet label.

```yaml
type: custom:fluvy-scenes-card
variant: chips       # the scenes as pills on one card
group_by: area       # or floor; group_order: name sorts them A to Z
scenes:
  - scene.living_room_relax
  - scene.kitchen_cooking
  - entity: scene.kitchen_dinner
    name: Dinner for two # your own words are never shortened
  - scene.good_night     # in no room: under "Other"
```

```yaml
type: custom:fluvy-tiles-card
tiles:
  - section: Kitchen     # a section of your own
  - light.kitchen_pendant
  - section: Evening
  - light.living_room_floor_lamp
```

- Rooms follow the house's order ([settings panel](settings-panel.md#rooms-in-order)). While `group_by` is set, your
  own sections are not read.
- In a room's group, names drop the room ("Kitchen Pendant" reads "Pendant") and a first word they all share.
  `short_names: false` keeps them whole.
- A Heading card with `heading_style: label` is the same label on a dashboard of your own.

## Pictures of your own

The thermostat, media and appliance cards take `image`: an address (`/local/tv.png` for a file in Home Assistant's
`www` folder) or an entity with a picture (an image entity, a camera, a person).

```yaml
type: custom:fluvy-media-card
entity: media_player.lounge_tv
image: /local/lounge-tv.png # or image.lounge_tv
image_mode: fallback        # only while there is no artwork; always for always
```

**An entity's own picture in the circle (1.28).** The Tile, Tiles, Template, Slider and Entities cards take
`show_entity_picture: true`, Home Assistant's Tile key: a person's face, a pet's, a player's artwork, filling the circle
where the entity has a picture, its icon where it has none or the picture will not load. A tile of a group, a room's
tile and a row may say it for themselves. An address written as the `icon` fills the circle too, and the Template card
draws Mushroom's `picture` (an address, an entity or a template that gives one) in its place:

```yaml
type: custom:fluvy-tiles-card
show_entity_picture: true
tiles:
  - person.amelia
  - person.oliver
```

![Pictures in the icon's circle. In light, person tiles with their faces, Amelia at Home, Oliver Not home and Grace at Work, and Harry, who has no picture, with his icon. In dark, Template cards with a picture as their icon, Gas and Gas supplier with a flame, Amelia with her face, and under them two whose picture will not load, showing the icons they stand for](images/1.28/entity-pictures.webp)

## What counts as on

Every count, head, circle and round says on the same way (1.28). A thermostat is on only while it works (heating,
cooling, drying, its fan), so five idle in heat read "5 thermostats"; a television at its home screen and a paused
player are on; a value (a select, a counter, words, a date) never is. A list's head circle wears its colour only while
something in it is on.

![Counts that say on as the rows do. In light, an Entities card with everything off, its head circle grey and its badge Off, and another with the desk lamp on, its circle lit and 1 on. In dark, a Rounds head saying 4 devices, a Helpers card saying 3 helpers and an Expander saying 3 devices, all quiet with nothing on. On the right, the Media card's mini rows: a television on HDMI 1 and one idle at its home screen lit, a speaker idle and a television in standby at rest](images/1.28/counts-heads.webp)

## A device's state in colour

The lock, cover, alarm, vacuum, fan and thermostat cards can show their state's colour beyond the circle.

![Locks, alarms, a blind and a robot vacuum washed, edged or with their control in their state's colour](images/1.22/state.webp)

```yaml
type: custom:fluvy-lock-card
entity: lock.front_door
tint: always        # off (the default), on (while active), always (at rest too)
tint_style: control # wash (the default), edge, control
state_colors:       # by Home Assistant's state: a tone, a colour or none
  unlocked: danger
  locked: ok
```

- Active means unlocked, open or moving, armed, cleaning, on, heating or cooling.
- Left out, `tint` and `tint_style` are the house's ([settings panel](settings-panel.md#cards)).
- On a wash the card's resting controls (modes, presets, commands, favourites, the − and +) stand a clear step off it
  with its hairline, and what is chosen in the wash's own colour a step deeper, so both read while the device works.

![A thermostat heating in its state's wash, light and dark: its − and +, its modes and its presets each standing off the wash, Heat chosen a step deeper](images/1.27/tinted-controls.webp)

## Thresholds

The gauge, sensor, readouts, stat tiles, tile and tiles cards, a room's tiles and the Chart card can colour a reading
past a figure.

![A grid voltage gauge in the warning and danger colours, and its curve on a sensor card](images/1.22/thresholds.webp)

```yaml
type: custom:fluvy-gauge-card
entity: sensor.grid_voltage
thresholds:
  - value: 230                # from 230 V up
    tone: warning
    label: High               # said beside the colour
  - value: sensor.max_voltage # or an entity, or a template
    tone: danger
    label: Too high
    icon: mdi:flash-alert
tint: on                      # the card itself in the band's colour
tint_style: wash              # or edge
```

- `below: true` colours under the value. `tone: none` ends a band. `color` is a colour of your own.
- The reading takes the nearest threshold it is past. A value that cannot be read is left out.
- On a list, a row takes its own `thresholds`:

```yaml
type: custom:fluvy-readouts-card
rows:
  - entity: sensor.phone_battery
    thresholds:
      - { value: 20, below: true, tone: danger, label: Low }
```

- On the Chart card, a series takes its own `thresholds` too, in its own unit, in place of the card's.

The colour changes the moment a reading crosses. For an alert that must not flap, give the card a threshold helper's
state.
