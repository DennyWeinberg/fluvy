A tile whose `name`, `secondary`, `icon`, `color` and `active` may each be a Home Assistant template. With an `entity`
it is that entity's tile, and `entity` in the templates; without one it is your words alone.

```yaml
type: custom:fluvy-template-card
entity: sensor.washer_power
name: "{{ 'Washing' if states(entity) | float > 10 else 'Washer' }}"
secondary: "{{ states(entity) | round }} W"
icon: mdi:washing-machine
color: "{{ 'blue' if states(entity) | float > 10 else 'grey' }}"
active: "{{ states(entity) | float > 10 }}" # when the tile looks on
```

- `active`: `auto` (as its entity), `always`, `never`, or a template (on unless it gives `off`, `false`, `no`, `0`).
- `color` takes a colour or a tone (`warning`, `heat`); `tint: always` keeps it at rest. A template colour goes in YAML.
- Without an entity, a tap runs only an action that needs none: `navigate`, `url`, `perform-action`, `assist`.
- `variant: card`: the compact tile at a card's padding, as tall as a card's head (84), so it lines up with the cards
  beside it; in an [Expander](expander.md)'s column, or for its head, it stands in the column as the other cards do,
  where a compact tile keeps its own surface.
- `secondary_lines` (1.29): `2` or `3` lets the line under the name take that many lines, wrapping where one is long
  and ending the last in an ellipsis; a line break in its words starts a line of its own. The tile is a line taller for
  each line past the first, whatever the line says (16 a small tile, 20 a large one).
  Choose `auto` (1.30) for a block that grows past three lines and keeps blank lines. Use YAML's
  literal block `|-` to keep line breaks. On compact and card layouts this puts the icon beside the title
  and gives the text the full width below them. A folded block `>-` joins lines before Fluvy receives them.
- `quick_actions` (1.29): a round's `name`, `icon` and `color` each take a template too, with the round's own entity
  as `entity`; until it answers, or where it gives nothing, the round keeps its own.

![Template cards with more than one line under the name, light and dark: a car parked over its street, a person at the office over a two-line address, a washer and the post each on two lines](../images/1.29/template-lines.webp)

```yaml
type: custom:fluvy-template-card
entity: device_tracker.car
name: Car
icon: mdi:car
secondary: |-
  {{ states('sensor.car_state') }} · {{ states('sensor.car_range') }} km
  {{ states('sensor.car_location') }}
secondary_lines: 2
quick_actions:
  - entity: sensor.car_cabin_temperature
    show_state: true
    color: >-
      {% set t = states(entity) | float(0) %}
      {% if t < 5 %}cool{% elif t > 30 %}heat{% endif %}
    icon: "{{ 'mdi:snowflake' if states(entity) | float(0) < 5 else 'mdi:thermometer' }}"
```

![A maintenance note in the same card on 1.29 and 1.30. The full note now fits below its heading.](../images/1.30/notes.webp)

### From Mushroom

A Mushroom template card pastes in. Change its type, and keep it still if it should be: Fluvy's tile toggles a light
or a switch on a tap, and opens its details on a hold.

```yaml
type: custom:fluvy-template-card # was custom:mushroom-template-card
entity: light.kitchen
primary: "{{ 'Cooking' if is_state(entity, 'on') else 'Kitchen' }}" # read as name
icon_color: "{{ 'amber' if is_state(entity, 'on') else 'grey' }}"   # read as color
layout: vertical             # the mini tile (vertical: true too)
tap_action: { action: none } # as Mushroom: no tap until you give one
hold_action: { action: none }
```

`multiline_secondary: true` is read as `secondary_lines: auto`. `fill_container`, `multiline_secondary: false`,
`double_tap_action` and `entity_id` are dropped when the editor saves.
