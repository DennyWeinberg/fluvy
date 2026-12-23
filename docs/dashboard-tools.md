# Dashboard headers, badges and popups

All three are optional. A dashboard keeps its current layout until you add a header. A popup opens only on
the device that runs its action. A badge can sit in a view with no header or popups.

## A header with a room shortcut

![Greeting and three badges above the view with navigation on the left](images/1.31/header.webp)

In the dashboard's raw configuration, add the following keys beside your existing `views`. Replace the example
entities with your own. The greeting uses the signed-in person's name. You can also use plain text.

```yaml
fluvy_header:
  title: "Hello, {{ user }}"
  subtitle: "{{ now().strftime('%A, %d %B') }}"
  badges:
    - entity: sensor.living_temperature
      align: start
      color: orange
      icon: mdi:thermometer
    - entity: sensor.living_humidity
      align: start
      color: blue
      icon: mdi:water-outline
    - entity: light.ceiling
      name: Living room
      icon: mdi:lightbulb-outline
      show_state: false
      tap_action:
        action: fire-dom-event
        fluvy_popup:
          id: living

fluvy_popups:
  - id: living
    title: Living room
    icon: fluvy:home
    width: 580
    cards:
      - type: custom:fluvy-light-card
        entity: light.ceiling
      - type: custom:fluvy-media-card
        entity: media_player.living
```

The header stays below Home Assistant's toolbar and spans the content beside the sidebar. On a phone the
badges move below the title and scroll horizontally if needed. Omit the title, subtitle or badges independently.
Use `align: start` for the leading group and `align: end` for the trailing group (default). The aliases `left`
and `right` follow those groups in reading order. Both groups can appear at the same time.

## A badge on its own

Add **Fluvy** to a view's badges, or add this entry under its `badges` list. A badge shows the entity icon and
formatted state with units. Set `show_name: true` for its entity name or write a `name` of your own. A supplied
name is shown unless `show_name: false`. `show_icon` and `show_state` can each be turned off.

```yaml
- type: custom:fluvy-badge
  entity: binary_sensor.garage_door
  name: Garage
  state_colors:
    "on": danger
    "off": green
  tap_action:
    action: more-info
```

`color` supplies the icon colour when no state matches. Use a theme tone, a Home Assistant colour name or a quoted
`"#rrggbb"` value. Names, icons and colours can use templates with `entity` and `user`. The same options work in
the header. A tap opens the entity's details unless you set `tap_action`. Use `action: none` for an indicator.

## Open a popup from another card

<p align="center"><img src="images/1.31/popup.webp" width="760" alt="Living room controls above the dashboard"></p>

Any card that supports Home Assistant's `fire-dom-event` action can open a configured popup. A button inside
the popup can close it with the same ID.

```yaml
tap_action:
  action: fire-dom-event
  fluvy_popup:
    id: living
    action: toggle
```

- Give each popup a unique `id` using letters, numbers, underscores or hyphens and a non-empty `cards` list.
  Use `open` (default), `toggle` or `close`. Only the dashboard configuration supplies the cards.
- The close button, Escape and a tap outside the dialog close it. Set `close_after` to a number of seconds
  (up to 86400) for automatic closing. Omit it or use zero to keep the popup open.
- `width` defaults to 580 px on larger screens, from 280 to 1120 px within the viewport. On a phone the sheet
  opens at the bottom. `gap` sets the space between cards from 0 to 64 px, with 32 px by default.
- The header and each popup accept `background` and `title_color`. The header also takes `subtitle_color` and
  the popup takes `icon_color`. Use quoted six-digit hex colours and check contrast in both modes. Omit these
  options to follow the theme.
- Limit a header, an individual header badge or a popup with `views: [home, kitchen]` (view paths or the index
  as a string when a path is absent), `users: [user_id]` or `subviews: false`. These filters control display.
  Home Assistant permissions still govern access. Editing the dashboard hides both the header and popups.
