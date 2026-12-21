A list of entities, a row each: its circle, its name and its line, and what ends it — a switch for what can be
switched, the value for what is read, a chevron for the rest. A row may say more than its own value: its `values`
stand after it, before its switch or its chevron.

```yaml
type: custom:fluvy-entities-card
title: House overview
rows:
  - entity: sensor.nursery_status
    state_display: icon # its own state as the icon `state_icons` names
    state_icons: { ok: mdi:check-circle-outline, warning: mdi:alert-outline }
    values:
      - entity: climate.nursery # the radiator: red while it heats, quiet while it idles
        attribute: hvac_action
        icon: mdi:radiator
        state_display: icon
        state_colors: { heating: danger }
  - entity: sensor.garden_solar
    state_display: none # its own value out: the one below says it
    values:
      - entity: sensor.garden_solar
        icon: fluvy:sun
        state_display: both # "☀ 21 W"
        decimals: 0
  - entity: sensor.bedroom_temperature
    show_names: true # each value under its name, as a multiple-entity-row draws it
    values:
      - entity: sensor.bedroom_humidity
        name: Humidity
      - value: "{{ states('sensor.bedroom_co2') | int // 10 * 10 }}"
        name: CO₂
        unit: ppm
        thresholds: [{ value: 800, tone: warning }]
        tap_action: { action: more-info, entity: sensor.bedroom_co2 }
```

![Two Entities cards with several values on a row. In light, House overview: each room says its temperature, humidity and absolute humidity under its name and ends in values drawn as icons, a green check or a warning sign and a radiator lit red while it heats, and the Garden ends in a sun and 21 W. In dark, Readings: the bedroom's Temperature 18.2 °C, Humidity 44 % and CO₂ 812 ppm each under its name, the printer's Printing, Left 47 min and Done 62 %](../images/1.28/entities-values.webp)

- A value is an entity (the row's own where it names none), one of its `attribute`s, or a `value`: your own words,
  an entity whose state it says, or a template. `state_display` says it `auto` (the icon its state names in
  `state_icons`, else its words), in words (`text`), as an icon, or `both`. Its `icon` is an id, or a template whose
  answer names one.
- Its colour is its threshold's, else its state's (`state_colors`), else its own (`color`, a tone, a colour or a
  template). An icon with none wears its entity's tone while it is on (a thermostat by what it is doing: idle in
  heat, it is at rest), and the quiet ink at rest.
- `show_when` shows it while its condition holds, read on its own entity. A value that cannot be read says "—".
- A value with an action of its own (`tap_action`, `hold_action`, `double_tap_action`) is a button over the row; one
  without is part of the row.
- In a narrow column the values give way as every row's end does: the circles first, then they go under the name
  across the row, the last ones left out and read aloud. The card's height never changes for them.
- A multiple-entity-row pastes in as it is: its `entities` are the row's values, `show_state: false` takes its own
  value out, `format: precision1` is `decimals: 1` and `template` is a `value`.

### Group toggle and two lines of readings

![Two lines of readings in the Study and Landing with just the high figures picked out](../images/1.30/readings.webp)

With `tap_action: {action: toggle}` on the card, tap the title to switch the visible lights, switches, input
booleans, fans and humidifiers together. If any is on, the tap turns them all off. Unavailable and hidden rows
are skipped. The switches on the rows still work independently.

In the regular layout, `secondary_2` takes the same keywords, attributes and templates as `secondary`.
Set one colour for the line or give each reading its own colour, in order, splitting the text with a middle dot.
Use `none` for the usual text colour. A template can change a colour as a reading crosses a threshold.

```yaml
type: custom:fluvy-entities-card
title: Upstairs
rows:
  - entity: light.office
    name: Office
    secondary: "{{ states('sensor.office_temperature') }} °C · {{ states('sensor.office_humidity') }} %"
    secondary_colors: [none, "{{ 'warning' if states('sensor.office_humidity') | float(0) > 70 else 'none' }}"]
    secondary_2: "{{ states('sensor.office_co2') }} ppm"
    secondary_2_colors: "{{ 'danger' if states('sensor.office_co2') | float(0) > 1000 else 'none' }}"
```
