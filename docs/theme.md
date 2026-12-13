# The theme

Fluvy's theme is generated, not written: one set of design tokens (`packages/tokens`) is derived into the theme file
Home Assistant reads, the CSS the cards are drawn with, and the look engine that recolours everything live. What you
see in a card and in a Home Assistant dialog comes from the same numbers.

## The file

`themes/fluvy/fluvy.yaml`, installed by the integration, holds three themes, one look in each:

| Theme | Its mode |
| --- | --- |
| **Fluvy** | light or dark, as Home Assistant decides from your profile (Auto, Light or Dark) |
| **Fluvy Light** (1.20) | always light |
| **Fluvy Dark** (1.20) | always dark |

The file carries the default look, Linen; every other palette and shape is applied on top of it by the panel, live,
without a reload — the theme file is what paints the first frame and what Home Assistant's own dialogs and pages
follow. Wherever Home Assistant applies one of the three, the look goes over it: your profile's theme, a view's or a
section's *Theme*, a card's `theme:` all wear the palette you chose, never the file's Linen, in the theme's mode. A
view or a section themed **Fluvy Dark** is dark on a light page, its cards too, and one themed **Fluvy Light** is light
on a dark page; a wall that holds a mode of its own ([*Day and night*](wall.md): Dark, Sun or Hours) holds every view
to it.

The profile's Auto, Light and Dark choice is **Fluvy**'s alone: Home Assistant shows it only for a theme with both
modes, and holds Fluvy Light and Fluvy Dark to theirs. Each of the three is the Fluvy theme to *Scope → Everywhere*,
and the panel's *Scope* tab names the one in use.

### Light by day, dark at night

Home Assistant's `frontend.set_theme` action sets the house's default theme by its name, never a mode: an automation
switches the mode by switching between Fluvy Light and Fluvy Dark. Set your profile's theme to **Use default theme**
(in Home Assistant's profile, *Theme*), and let the sun choose:

```yaml
alias: Fluvy follows the sun
triggers:
  - trigger: state
    entity_id: sun.sun
    to: below_horizon
    id: night
  - trigger: state
    entity_id: sun.sun
    to: above_horizon
    id: day
actions:
  - action: frontend.set_theme
    data:
      name: "{{ 'Fluvy Dark' if trigger.id == 'night' else 'Fluvy Light' }}"
```

Every browser on the default theme turns dark at sunset and light at sunrise; a person whose profile names a theme of
their own keeps it.

## Palettes

Fifteen presets in two lines, each with a light and a dark mode that are derived, not inverted:

- **pastel** — Linen (the default), Sand, Sage, Mist, Clay, Slate, Harbour, Dusk, Ember (designed dark first);
- **electric** — Blaze, Flamingo, Iris, Volt, Mint, Noir (dark first).

Or a **custom** accent: a base (warm, neutral or cool), an accent colour, an optional highlight, a fill (tint or
solid) and a surface (filled, outlined or ink: [below](#a-page-read-by-its-edges)). Every palette — preset or
custom — goes through the same generator and the same contrast gates: text at 4.5:1 at least, icons and large text
at 3:1, cards separated from the page and from their borders. An accent that cannot carry text at 4.5:1 gets a
darker ink for text and keeps its full colour for icons and charts.

### A page read by its edges

A palette says how a card stands off the page, with `surface` (1.19):

| `surface` | In the panel | The page and the cards | What closes a card |
| --------- | ------------ | ---------------------- | ------------------ |
| `fill` (the default, left unsaid) | Filled | the card a step lighter than the page | its hairline (1.35:1 on the card) |
| `line` | Outlined | one colour: white in light, the page's charcoal in dark | its edge, a line that clears 3:1 on the page |
| `ink` | Ink | the same | its edge in the text's ink, as on a printed sheet |

`line` and `ink` are made for e-paper panels and for walls that should read like a page: nothing casts a shadow (a
menu, a sheet and whatever else lifts off the page is closed by the edge instead; a knob keeps its own ring), and a
card out of reach dashes that same edge. Inside a card nothing changes: the hairlines between rows, the fills of
what is on, the inks and the status colours are the palette's as ever, and what the page's grey drew there (a chip,
an option, the stepper, a slider's track, a room's tiles) keeps that grey, so it still reads on a white card. Home
Assistant's own cards, dialogs, fields, header and sidebar follow: its cards take the edge, its fields the grey, and
a line runs under the header and beside the sidebar, which are the page's colour too.

The gates follow the surface. Where a palette is filled, its card must lift off the page by itself (1.18:1 in
light, 4 to 6 points of lightness in dark); where it is outlined, its edge must, at 3:1 against the page in both
modes, and every ink that is gated on the page is gated on the grey inside the cards too. The community's **E-ink**
palette is outlined: in light its page and cards are `#ffffff` and its edge `#95958e` (3.01:1), in dark `#0f0f0c`
and `#60605d` (3.04:1).

## Status colours

The palette also decides the statuses — the warning's amber, the danger's red, the success's green and information's
notice colour. The house may give any of them a colour of its own in the panel's *Appearance → Status colours*
([how](settings-panel.md#status-colours)): the theme then writes that status's tokens in it — `--fluvy-warning` and
its `-fill`, `-fill-border` and `-on-fill`, the same for `danger`, `success` and `notice`, and Home Assistant's
`--warning-color`, `--error-color`, `--success-color` and their `--ha-color-*` scales — fitted to the same gates as
the palette's own, on every palette and in both modes. `--fluvy-palette` then names them after the palette
(`linen|warning=#dc630b`), so a card that works a colour out for itself does so in them too.

## Share a palette

A custom palette travels as a file. In the panel's *Appearance* tab, with a custom accent chosen, the *Share* card
takes a title and an author and writes `<name>.fluvy-palette.json`; *Import a palette* reads one back onto the
gallery, where it is the palette chosen. An administrator may **save** it to the house's palettes — up to twelve,
shown under *Yours* in every browser of the house — or remove it. The palettes the community has contributed ship
with Fluvy under *Community* (six shown, *Show all* for the rest), each with its author beside it; a draft that equals
one of them is that palette, not "Custom". [How to contribute one](../CONTRIBUTING.md#contributing-a-palette).

## Shape and buttons

Three shapes set the radii of cards, tiles and controls: **soft** (20 / 16 / 12 px, the default), **round**
(28 / 22 / 16) and **crisp** (14 / 12 / 8). Circles and the rulers' 2 px lines never change. The buttons — the
pill-shaped things: chips, tabs, badges, the panel's notice — are chosen apart from the shape: a true **pill** (the
default), the corners of a **soft** (12) or a **crisp** (6) button, or **square** ones (0); a switch stays a capsule
and a circle a circle.

![An automatic dashboard at a desktop's width with Buttons set to Square, light over dark: the tabs, the chosen one filled, and the energy flow's 54 % solar badge with square corners, the cards and their circles as they were](images/1.28/pills-square.webp)

## A colour per card, and per item

A card's `color` is the accent inside that card. Lists of things you tell apart by colour also take a `color` on each
item: tiles, scenes, tabs (the chips card), people (a ring round their picture), openings (their circle), rows, bars,
stat tiles and lights. By default an item's colour shows while it is on. A colour can be:

- one of Home Assistant's colour names, from its picker (`teal`, `deep-orange`, `black` …), or the three its YAML
  knows besides: `primary-text`, `secondary-text` and `disabled`, your palette's own inks;
- a colour typed in: `#rrggbb`, `#rgb`, `rgb(…)`, or any CSS colour the browser reads. An opacity is dropped: the
  colour is drawn solid, so its words keep their contrast;
- `primary` (or `accent`): your palette's accent. On an item it is the palette's accent even inside a card with a
  colour of its own.

Cards work out their colours on the palette they wear, from the moment they are drawn: on a dashboard that wears the
look, and on one that does not (it then wears the look your house chose), in its editor too.

`tint: always` makes a coloured item show its colour at rest too, as a quiet wash of it with a hairline in the same
colour. It works on the tile card, a tiles group, a room's tiles, room lights' tiles, scenes and tabs; a tile without
a colour of its own shows its tone's wash (1.10) — but a status at rest (a shut door, a dry leak sensor, a clear smoke
alarm: their warning and danger tones) never washes —, and a scene or a tab without one keeps the card's surface. The wash is
as strong as the words on it allow (they always read at full contrast), so it is softer in a dark, vivid palette. On, the item still takes its full fill:

```yaml
type: custom:fluvy-tiles-card
size: compact
tint: always
tiles:
  - entity: light.hall
    color: red
  - entity: switch.kettle
    color: '#e17055'
```

**A colour for the whole card** (1.7): `card_color` tints the card's own surface — a quiet wash of the colour as its
fill, its edge and dividers in the colour — so cards can be told apart at a glance: every light warm, every cover blue.
It is independent of `color`, so a warm card can still hold a teal item. The wash is as strong as the words on it
allow (they keep their full contrast), what is on inside keeps its own fill, and a card that is off or unavailable
goes back to the neutral surface: a state is never covered. What sits inside it on the page's fill — a round, the − and
+, an option, a chip, a resting circle — takes the wash's own deeper step instead (1.9), always a clear step off the
wash (1.27). On a tiles group the colour is
each tile's surface, as the group has none of its own. In the editor it reads None until you choose one. With
`card_border: false` (1.19) the card keeps its wash and loses its edge, the dividers inside it still in the colour.

```yaml
type: custom:fluvy-lights-card
area: living_room
card_color: amber
```

A colour name is Home Assistant's tone for it on your palette — amber, for one, is the lit light's own hue, even
where a light that is on wears your palette's accent (1.25) — so the whole dashboard stays in harmony. A `#rrggbb`
keeps its hue, its strength fitted to your palette (a pastel palette pales it). To wear either exactly, ask for
[exact colours](#exact-colours).

**Black, the greys and white** (1.9) are six steps of one ladder in your palette's own greys: black, dark grey, blue
grey, grey, light grey, white, each a step lighter than the one before, and never a colour (blue grey keeps a hint of
cool). In light mode black is a black icon on a grey plate, and white an outlined pale disc; in dark mode black is a
plate deeper than the card and white a bright icon on the lightest plate. A grey you type in (`#000`, `#333333`,
`#ffffff`) lands on the same ladder by how light it is.

Because names follow the palette, two of them can land close: on every palette's pale fills, in light and in dark,
neighbours on the wheel (red and deep orange for one) are hard to tell apart at rest. For items that must stay apart,
choose names far apart on the wheel (teal and deep orange, blue and pink), give them hex colours, or wear them exactly.

### Exact colours

`exact_colors: true` on a card, or **Exact colours** for the whole house in the [settings
panel](settings-panel.md#cards) (1.25), wears every colour the card names as named instead of your palette's tone of
it: a name is Home Assistant's own value (`amber` is `#ffc107`, `teal` `#009688`, `deep-orange` `#ff6f22`), a hex is
as typed. It covers the card's `color` and `card_color`, an item's `color`, a state's colour, a threshold's, a chart's
series and the house's sets of series colours, and a lit bulb's own colour; your palette's own colours (its accent, its
statuses, a device's state) stay the palette's. A card's own `exact_colors: false` keeps its palette's tones in a house
that wears them exactly.

The colour is drawn as named and kept legible:

- lines, bars, glyphs and rings are the colour itself (a pale yellow line on a white card is as faint as it is in Home
  Assistant: you asked for it);
- a fill is the colour on a solid palette (Volt, Mint, Noir) and a fifth of it over the card on a tint one, as Home
  Assistant's tile draws its icon's plate;
- words on a fill are black or white, whichever reads at 4.5:1;
- a figure or a word written in the colour on the card keeps the colour, taken lighter or deeper only as far as it
  needs to read at 4.5:1 on the card.

```yaml
type: custom:fluvy-light-card
entity: light.kitchen_pendant
color: amber
exact_colors: true
```

## Dashboard tabs

The view tabs in a dashboard's header — Home Assistant's own, the ones you pick a view with — take the look on every
dashboard that wears it, as the house chooses in *Appearance → Dashboard tabs*:

| Style | What the header shows |
| --- | --- |
| **Fluvy** (default) | the dashboard's name, then the views as words; the open one in the text's colour with the accent under exactly its name |
| **Pills** | the views as pills, the open one filled |
| **Original** | Home Assistant's own tabs, untouched |
| **Hidden** | no tabs (the views are reached from the dashboard itself) |

With Fluvy's tabs or pills, each tab shows the view's **name** (default), its **icon**, or **both**; a view without an
icon gets the one its name says, in any of Fluvy's languages ("Luces" a bulb, "Hab 1" a room), and keeps its words
when its name says none. The **dashboard's name** before the tabs is a switch of its own, in every style; on a phone
it gives way to the tabs, which scroll under the finger and fade where the row goes on; under a mouse, in a narrow
window too, Home Assistant's chevrons page the row. The edit mode, a subview and a dashboard of a
single view keep Home Assistant's header. A person who keeps their own look keeps their own tabs too.

## Sidebar and header

*Appearance → Sidebar and header* sets the corner of every page: **Home Assistant's logo** in the sidebar's head in
place of the menu icon (a tap on it still opens and closes the sidebar), the **dividers** under the sidebar's name and
under the header, the **header on the page** (no bar, the page's own colour) and the **actions in one menu**: add,
search, Assist and edit behind one "…", as Home Assistant draws them on a phone. All four on is the corner of Fluvy's
screenshots. The sidebar takes them where Fluvy styles all of Home Assistant (*Scope → Everywhere*); a
dashboard's header takes them wherever the dashboard wears the look. The edit mode keeps Home Assistant's header.
How the sidebar opens is each screen's own: a tablet can keep it hidden and open it beside the page
(*Preferences › This device*, see [Sidebar beside the page](settings-panel.md#sidebar-beside-the-page)).

*Appearance → Lines in the sidebar* (with *Scope → Everywhere*) lists the sidebar's items, the dashboards first: each
one switched on gets a line after it, the hairline under the sidebar's name, to set a group apart — the dashboards from
the tools, say. The line belongs to its item, not to a place: it follows the item wherever a person's own order (Home
Assistant's *Edit sidebar*) puts it, and a hidden item takes its line with it. A person who keeps their own look keeps
their own lines too.

## Fluvy's icons

Fluvy's glyphs are a Home Assistant icon set: `fluvy:<name>` goes wherever Home Assistant takes an icon — a card's
`icon`, an entity's icon in its settings, a dashboard's view, the icon picker, which lists them all and finds them by
what they draw too ("sofa" finds `fluvy:living-room`, "rssi" a signal's bars) — so a wall tablet stays in one icon
language. A Fluvy card draws them at its own size, beside the glyphs it draws by itself; Home
Assistant's own cards draw them at Material's. The set's everyday glyphs (`bulb`, `plug`, `thermo`, `door`,
`window-open`, `garage`, `lock`, `camera`, `speaker`, `wifi`, `battery`, `signal`, `sun`, `cloud-sun` and the
rest) are there as a page opens: those Fluvy draws in Home Assistant's sidebar, settings and tabs come with every page,
the others in one small fetch the first time one is asked for (1.29); the families below, and the appliances a person
picks (`washer`, `dryer`, `dishwasher`, `fridge`, `oven`, `coffee`, `hob`, `microwave`, `kettle`, `fryer`, `toaster`),
are fetched the first time one of them is asked for (1.23, #226):

| Family | Names |
| --- | --- |
| Levels | `battery-empty`, `battery-low`, `battery-half`, `battery-full`, `battery-charging`, `signal-none`, `signal-weak`, `signal-fair`, `signal-good`, `signal-strong`, `signal-off`, `valve-open`, `valve-shut` |
| Energy | `battery-alert`, `solar-panel`, `battery-home`, `ev-plug`, `electric-meter`, `gas-meter`, `water-meter`, `socket` |
| Devices | `router`, `ethernet`, `bluetooth`, `phone`, `tablet`, `laptop`, `desktop`, `watch`, `speaker-smart`, `remote`, `game-controller`, `server`, `printer` |
| Climate and air | `radiator`, `boiler`, `aircon`, `dehumidifier`, `purifier`, `ceiling-fan`, `co2`, `air-quality`, `particles`, `voc`, `pressure`, `uv`, `rain-gauge`, `thermo-high`, `thermo-low`, `humid-high`, `humid-low` |
| Water and safety | `tank`, `leak`, `flood`, `doorbell`, `intercom`, `siren`, `smoke`, `co-alarm`, `alarm-panel`, `keypad`, `fingerprint`, `safe`, `parcel` |
| Outdoors | `mailbox`, `fence`, `pool`, `sprinkler`, `mower`, `plant`, `tree`, `palm`, `bbq`, `outdoor-light`, `recycle` |
| Home | `ceiling-light`, `desk-lamp`, `led-strip`, `curtains`, `shutter`, `awning`, `freezer`, `hood` |
| Rooms | `kitchen`, `bedroom`, `bathroom`, `kids-room`, `office`, `dining`, `laundry`, `garden`, `living-room`, `hallway`, `stairs`, `toilet` |

Where a card draws Fluvy's own glyph for an entity (no `icon` of its own, none set in Home Assistant), the glyph is its
kind's one: a battery sensor the battery, a signal's strength the bars, a valve the drop. With **Icons show their
level** on (*Appearance › Cards*, off by default) it says what the entity reads: a battery's charge (`battery-empty`
to 10 %, `battery-low` to 35, `battery-half` to 70, `battery-full` above), a low battery (a battery binary sensor on)
and one charging, a signal's bars (`signal-none` to `signal-strong`, in dBm as a phone counts them or by the quarter in
%), a valve open or shut. A signal draws the bars it does not reach faint, in Fluvy's cards and in Home Assistant's.

## Using the theme on its own

The theme works without the cards: choose it in your profile and every Home Assistant page takes Fluvy's colours,
type and radii. The cards, the shell and the pages need the integration; the theme alone is a theme.

## Tokens for your own cards

Every colour, radius and spacing Fluvy uses is a custom property, `--fluvy-*`, set on the page while the look is
applied (and on Fluvy's dashboards when the scope is "only dashboards"). A card of your own that reads
`var(--fluvy-accent)`, `var(--fluvy-card)` or `var(--fluvy-warning)` follows the palette and the house's status colours; the full list is what `packages/tokens` emits
(`pnpm build` writes it to `packages/tokens/dist/`). Three names exist only on a palette read by its edges, so read
them with what a filled palette has behind them: the line that closes a card, `var(--fluvy-edge, var(--fluvy-border))`;
what fills a control inside a card, `var(--fluvy-inset, var(--fluvy-page))`; and the share of a shadow of your own
the palette casts, `rgb(0 0 0 / calc(0.25 * var(--fluvy-shade, 1)))`, which is none there. Home Assistant's own variables (`--primary-color`,
`--card-background-color`, the `--ha-color-*` scales, the state colours, the chart colours) are all set by the theme
file, so anything themed the Home Assistant way follows too.

### The tones a card wears

A part that is on wears a tone: four variables, its ink (a line, a glyph, a figure), the fill of an "on" surface, that
fill's hairline and the ink on the fill. A card of your own wears the same by their names, and follows the palette, its
mode and the house's colours with Fluvy's cards:

| Tone | Ink | Fill | Hairline | Ink on the fill |
| --- | --- | --- | --- | --- |
| Heat | `--fluvy-state-climate-heat` | `--fluvy-state-climate-heat-fill` | `--fluvy-state-climate-heat-fill-border` | `--fluvy-state-climate-heat-on-fill` |
| Cool | `--fluvy-state-climate-cool` | `--fluvy-state-climate-cool-fill` | `--fluvy-state-climate-cool-fill-border` | `--fluvy-state-climate-cool-on-fill` |
| Dry | `--fluvy-state-climate-dry` | `--fluvy-state-climate-dry-fill` | `--fluvy-state-climate-dry-fill-border` | `--fluvy-state-climate-dry-on-fill` |
| Fan | `--fluvy-state-climate-fan` | `--fluvy-state-climate-fan-fill` | `--fluvy-state-climate-fan-fill-border` | `--fluvy-state-climate-fan-on-fill` |
| Water (humidifying) | `--fluvy-state-energy-water` | `--fluvy-state-energy-water-fill` | `--fluvy-state-energy-water-fill-border` | `--fluvy-state-energy-water-on-fill` |
| Light | `--fluvy-state-light-active` | `--fluvy-state-light-active-fill` | `--fluvy-state-light-active-fill-border` | `--fluvy-state-light-active-on-fill` |
| Accent (auto, heat and cool) | `--fluvy-accent` | `--fluvy-accent-fill` | `--fluvy-accent-fill-border` | `--fluvy-accent-on-fill` |

A thermostat's mode takes the tone of its name (`heat_cool` and `auto` the accent, `off` none); what it is doing takes
its action's: heating, preheating and defrosting the heat, cooling the cool, drying the dry, the fan its own,
humidifying the water, idle and off none. Home Assistant's own names stay set by the theme too
(`--state-climate-heat-color`, `--state-climate-cool-color`, `--state-climate-dry-color`,
`--state-climate-fan_only-color`).

```css
.my-row.heating {
  background: var(--fluvy-state-climate-heat-fill);
  box-shadow: inset 0 0 0 1px var(--fluvy-state-climate-heat-fill-border);
  color: var(--fluvy-state-climate-heat-on-fill);
}
```

A row of your own opens a thermostat's details as Fluvy's do, its sheet where the house asks for them:
`window.__fluvy?.openDetails(entityId, { from: this })` ([Details sheets](customising.md#details-sheets)).
