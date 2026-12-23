# A dashboard's sidebar

A dashboard can keep a panel beside its views that stays the same on every view: the time and the weather, a menu of
the dashboard's own pages, whatever cards belong to the whole dashboard and not to one view. It stands **beside** the
views (they keep the rest of the width, nothing is covered), its head and its foot stay in sight, and only its middle
scrolls when it holds more than the window. Give it the key `fluvy_sidebar:`. A second, independent panel can open over the
opposite edge on demand. A dashboard without either key stays as it was.

It is not Home Assistant's own sidebar (the one that lists the dashboards), and not a card: it belongs to one
dashboard, and it holds cards. On a wall tablet it is the column that never changes.

You can also [add a fixed header, badges and room popups](dashboard-tools.md) with or without a sidebar.

## In the settings panel

No YAML is needed. *Fluvy › Dashboards*, in each automatic dashboard's card: **Sidebar** (an administrator's). Choose
**Sidebar 1** or **Sidebar 2**. Each has three choices and a picture that follows them.

- **None**: the dashboard as it was. The key is taken out.
- **Clock and pages**: a clock at the head (with the weather where the house has any), the dashboard's views as a
  menu with the open one marked, and at the foot what needs a look in one line (an Alerts card: hazards, what is open
  or unlocked, errors, low batteries).
- **Your own**: it starts from the same, and *Cards* then says what it holds: the pages menu on or off, and the cards
  of its head, its middle and its foot, a list at a time, in Home Assistant's own card editor (a tab a card, its
  picker, move, copy and delete). Where Home Assistant has not loaded that editor yet, the list opens in its YAML
  field; open any dashboard once and come back for the picker.

With a sidebar chosen, *Place* says where it stands: its side, its surface (a panel, one card, or plain), its width on
a tablet and on a desktop (in px, as a share of the screen, or as a share of the dashboard, each a row of figures), what
a phone gets (none, above the view, or a drawer), whether it folds to its icons and
whether the header's tabs give way to its menu. Every change waits in the bar with the panel's others, and **Save**
writes the selected sidebars beside the dashboard's `strategy:`. Only what you chose is written: a choice that is the
default leaves no key behind, and whatever else the configuration holds stays as it was.

The dashboards of your own take one the same way: *Dashboards › Other dashboards*, or a dashboard's chip at the top of
the section. Theirs is written beside their `views:`, read again at the moment of saving, so nothing you changed in
Home Assistant meanwhile is lost. Two kinds are different:

- **A dashboard kept in a YAML file** cannot be saved from the panel: choose as above, and the section shows the YAML
  to copy into its file.
- **A dashboard Home Assistant draws by itself** (an Overview nobody has taken control of) has no configuration to
  write beside, and is not listed until it has one.

What the panel does not edit stays as written: a phone's width, pages written by hand, `views`, `users`, `subviews`,
`card_opacity` and `card_blur`.

## Where the key goes

Beside `views:` in a dashboard's raw configuration (⋮ › *Edit dashboard* › ⋮ › *Raw configuration editor*, or the
dashboard's YAML file), or beside `strategy:` on an automatic dashboard:

```yaml
fluvy_sidebar:
  header:
    cards:
      - type: custom:fluvy-clock-card
        face: digital
        weather: weather.home
        show_forecast: false
  menu:
    items: views
  footer:
    cards:
      - type: custom:fluvy-alerts-card
        variant: banner
        alerts:
          - preset: hazards
          - preset: open
          - preset: unlocked
          - preset: low_battery
views:
  - title: Home
    path: home
    icon: mdi:home
  # …
```

That is a complete sidebar: a clock at the head, the dashboard's views as its menu, what needs a look at the foot.

## A second sidebar for room controls

![A second sidebar open above the dashboard, with room links, music, switches and blinds](images/1.30/sidebar.webp)

Choose **Sidebar 2** in the editor or add `fluvy_secondary_sidebar:` alongside the first one. Each sidebar has
its own cards, menu, view and user restrictions, width, surface and phone layout. You can also use the second
sidebar on its own.

On a tablet or desktop it starts folded at the opposite edge. Its menu icons stay visible in a narrow strip.
Tap the round at its foot to open the full panel over the dashboard. The cards underneath stay in place.
Tap outside the panel, choose a page or press Escape to close it. Without a menu only the round appears.
For the same effect with a menu, set **Folded width** to **None** or use `hidden_when_folded: true`.

```yaml
fluvy_sidebar:
  header:
    cards:
      - type: custom:fluvy-clock-card
  menu: views

fluvy_secondary_sidebar:
  width: { tablet: 280, desktop: 340 }
  phone: drawer
  views: [home, lights]
  header:
    cards:
      - type: custom:fluvy-heading-card
        title: Rooms
  menu:
    items:
      - title: Kitchen
        icon: mdi:countertop
        path: kitchen
      - title: Office
        icon: mdi:desk
        path: office
  cards:
    - type: custom:fluvy-room-card
      area: kitchen
    - type: custom:fluvy-room-card
      area: office
  footer:
    cards:
      - type: custom:fluvy-alerts-card
        alerts:
          - preset: open
```

On a phone, Sidebar 2 starts as a drawer. Set `phone: none` to hide it or `phone: top` for the head and menu
above the view. To keep both panels beside the view on larger screens, turn off **Open over the view** on
Sidebar 2 and choose widths that leave room for the dashboard. Set `collapsed: false` to start expanded.

## Every key

```yaml
fluvy_sidebar:
  position: start             # start | end
  width:                      # or one figure for both: 300, '25vw' or '24%'
    phone: 0                  #   0 = none on that device
    tablet: 280
    desktop: 320
  phone: none                 # none | top | drawer
  style: panel                # panel | card | plain
  collapsible: false          # true for Sidebar 2
  overlay: false              # true for Sidebar 2
  collapsed: false            # true for Sidebar 2 and overlays
  collapsed_width: 60         # 56 for Sidebar 2
  hidden_when_folded: false
  header:
    cards: []                 # stay at the top
  menu:
    items: views              # or a list of pages, below
    pinned: false             # true: the menu stays under the head too
  cards: []                   # the middle: scrolls when it is taller than the window
  footer:
    cards: []                 # stay at the foot
  views: [home, lights]       # only beside these views (their paths); all of them without the key
  subviews: true              # false: not in a subview
  users: []                   # only for these people (user ids); everyone without the key
  hide_tabs: false            # true: the header's tabs give way to the menu
  card_opacity: 100           # its surface alone; the house's cards' without the key
  card_blur: true             # what shows through it see-through, blurred; the house's cards' without the key
```

| Key | What it does |
| --- | --- |
| `position` | The side it stands on: `start` (the left, in a language read from the left) or `end`. `left` and `right` are read as `start` and `end`. |
| `width` | How wide it is beside the views, for each device: in px (160 to 560), as a share of the screen (`'25vw'`, 10 to 50: of the whole window, Home Assistant's own sidebar included, and the same share at any of the device's sizes) or as a share of the dashboard (`'24%'`, 10 to 50: of what Home Assistant's sidebar leaves). A share stays between 160 and 560 px. A **phone** is a window under 600 px wide, a **tablet** under 1280, a **desktop** above. `0` is no sidebar on that device. One figure is the tablet's and the desktop's; a phone keeps none. |
| `phone` | What a phone gets while its width is 0: `none`; `top`, the head's cards and the menu as a row of pills above the view; `drawer`, the whole sidebar in a drawer over the view, opened by a round at the foot of its side and closed by a tap beside it, by Escape or by choosing a page. |
| `style` | `panel`: from edge to edge on the card's fill, a hairline at its inner edge, under the header as Home Assistant's own sidebar is beside it. `card`: one card, with the view's gap round it. `plain`: no surface, each card on its own. On a surface (`panel`, `card`) the cards draw none of their own and stand in one column, a hairline between them, as in the [Expander](cards/expander.md#guide). |
| `collapsible` | A round at its foot folds it to a rail of the menu's icons, and unfolds it; each device remembers how it left each dashboard. |
| `overlay` | On a tablet or desktop, open over the view. The open panel uses the device's width, leaving space to tap outside. Drawers use a solid surface for legibility. |
| `collapsed` | Start folded. A panel beside the view remembers the last fold on this device. An overlay uses the configured starting state each time the dashboard opens. |
| `collapsed_width` | Width of the folded menu in pixels, from 52 to 120. |
| `hidden_when_folded` | On an overlay, keep only the round in sight while closed. The menu appears inside the open panel. |
| `header`, `cards`, `footer` | Lists of cards, any card: Fluvy's, Home Assistant's own, a custom one. The head and the foot stay in sight while they fit the screen together; taller, the whole sidebar scrolls as one (below, *How it behaves*). |
| `menu` | `items: views` lists the dashboard's own views: not its subviews, and not a view Home Assistant hides from the person (`visible`). The open view is marked, and inside a subview the view it goes back to. A view without an icon takes the one its name says. |
| `views`, `subviews` | Where it shows: only beside the views named by their paths, and not in subviews when `subviews: false`. |
| `users` | The people it is drawn for, by their user id (Settings › People › Users). |
| `hide_tabs` | With `menu.items: views`, Home Assistant's tabs leave the header while the sidebar is in sight (never while it is a drawer: the menu is then a tap away). |
| `card_opacity` | How opaque its surface is, 0 to 100. Without it the sidebar follows the house's cards (*Appearance › Cards*): see-through where they are, with what shows through blurred. |
| `card_blur` | Whether what shows through its surface is blurred while it is see-through; without it the house's cards', none at 0 %. |

### A menu of your own

```yaml
fluvy_sidebar:
  menu:
    items:
      - title: Home
        icon: mdi:home
        path: /wall-tablet/home      # an address inside Home Assistant
      - title: Lights
        path: lights                 # a view of this dashboard, by its path
      - title: Good night
        icon: mdi:weather-night
        tap_action:                  # or what a tap runs, as on any card
          action: perform-action
          perform_action: scene.turn_on
          target:
            entity_id: scene.good_night
```

A page needs its `title`, and a `path` or a `tap_action`. A `path` is an address inside Home Assistant (it starts with
one `/`) or one of this dashboard's views by its path; anything else is left out. The page the address names is marked.

## How it behaves

- **Taller than the screen.** The head and the foot stay in sight for as long as they fit the screen together, the
  middle scrolling between them however little room it has. A head and a foot that would not fit (an Expander opened
  in one, a long pinned menu on a short tablet, a phone's drawer) scroll with the rest: the whole sidebar then scrolls
  as one inside its own surface, with a wheel or a finger, down to the foot's last card, and the page under it never
  moves. The middle fades where it goes on as soon as a card in it grows, an Expander opened by a tap among them.
- **The edit mode** hides it: a dashboard is edited at its whole width.
- **A wall** (see [Wall mode](wall.md)) draws it from the top of the screen, as it has no header, also when the wall
  comes on after the dashboard has opened. A kiosk that hides the header by another means is followed too: the
  sidebar starts where the view does.
- **A phone in the Companion app**: the drawer and the round that opens it keep clear of the status bar and the
  system bar the app tells Home Assistant about, at any of this device's sizes.
- **The floating frame**, Home Assistant's own sidebar docked, folded or hidden, and this device's *Sidebar beside the
  page*: it stands inside the dashboard's own area, after Home Assistant's sidebar, and moves with the view.
- **This device's size** (*Preferences › This device*): it grows with the view.
- **A view with a theme of its own** themes the sidebar with it.
- **A language read from the right** has its start on the right.
- **Sections and masonry views**: a sections view counts its columns from the room it has, so it loses a column
  beside the sidebar and stays tidy. A masonry view counts from the window, so its columns get narrower: sections
  views are the better company.
- **This device may opt out**: *Preferences › This device › Hide dashboard sidebars* hides every dashboard's sidebar
  on that screen alone.

The sidebar is drawn by a file of its own that only a dashboard with the key fetches. Should a future Home Assistant
reshape its dashboard page, the sidebar steps aside for the session (the console says so once) and the dashboard is
whole without it.

## What does not go together

- **sidebar-card** on the same dashboard: two sidebars. Rename its `sidebar:` key to `fluvy_sidebar:` (below) and
  take its resource out, or keep it on other dashboards only.
- **Home Assistant's per-view `sidebar:`** (a sections view's own column) is another thing and keeps working: it is
  written inside a view, scrolls with it and is that view's alone.

## Coming from sidebar-card

| sidebar-card | Here |
| --- | --- |
| `sidebar:` | `fluvy_sidebar:` |
| `digitalClock`, `date`, `weatherEntity` | a Clock card in `header.cards` (`face: digital`, `weather:`) |
| `presence` | a People card (`custom:fluvy-people-card`) |
| `template` | a Template card (`custom:fluvy-template-card`) |
| `sidebarMenu` (`name`, `icon`, `tap_action`) | `menu.items` (`title`, `icon`, `path` or `tap_action`), or `menu.items: views` |
| `menuStyle`, `showLabel` | the menu is rows of a circle and a name; `collapsible` folds it to its circles |
| `cards`, `bottomCard` | `footer.cards` (they stay) or `cards` (they scroll) |
| `glanceBar` | an Alerts card in `footer.cards` (`custom:fluvy-alerts-card`) |
| `trends` | a Chart card (`custom:fluvy-chart-card`) |
| `width: {mobile, tablet, desktop}` (shares) | `width: {phone, tablet, desktop}` (px, `'25vw'` of the screen, or `'25%'` of the dashboard) |
| `breakpoints` | fixed: a phone under 600, a tablet under 1280 |
| `hideOnPath` | `views:` (where it does show), `subviews: false` |
| `hideTopMenu`, `hideHassSidebar` | [Wall mode](wall.md), or Home Assistant's own kiosk |
| `style`, `cardStyle`, `accentColor` | `style: panel`, `card` or `plain`; its colours are the look's |
