Every thermostat of the house, of a room or of a list, a row each: its room's icon and name, what it is doing, its
preset and its target, what the room measures, and the round that opens its details.

```yaml
type: custom:fluvy-thermostats-card
title: Heating
show_count: true # "2 of 4 heating"
show_average: true # "19.7° average"
house_actions: [all_off, presets]
thermostats: # left out, every climate of `area`, else of the house
  - climate.living_room
  - entity: climate.bedroom
    rounds: # after the one that opens it
      - entity: schedule.heating
        icon: mdi:calendar-clock
        tap_action:
          action: navigate
          navigation_path: /dashboard-home/climate
```

The head counts a thermostat as on only while it is at work (heating, cooling, drying, its fan), and its round is lit
only then: five idle in their mode read "5 thermostats", and one an open window holds back is not counted.

![The Thermostats card before and after, then in dark: five thermostats idle at 15° read 5 of 5 on with every round lit in 1.27.2, and 5 thermostats with the rounds at rest in 1.28.0; in dark, 2 of 5 heating, the Living room and the Bathroom lit, the Bedroom with its window open not counted](../images/1.28/thermostats-count.webp)

- A row is named by its room where it is the only thermostat of the card there; `names` (or its own `name`) names it
  by its entity instead.
- `control: stepper` ends each row in the target between − and +, each unit with its own step and range, sent once
  the taps settle; the room's temperature then leads the line. Where a row cannot hold it, every row ends in the
  room's temperature again.
- `house_actions`: `all_off` asks first, then turns off each thermostat that is on (its own off, else its Off mode);
  `presets` are the presets the thermostats offer between them, each saying how many offer it ("Boost 3/4"), and a
  tap sets that preset on each one that is on and offers it. A preset never turns one on.
- A thermostat out of reach keeps its row, greyed with "—", counted nowhere and left out of the house's actions.
- What it does not do yet: boosts, timers and scenes of its own temperatures. A schedule is the Heating schedule
  card's; give a row a round that goes to it.

### Windows

Each thermostat says "Window open" while its window is: by its own word for it, else by a window or door sensor of its
device. On a device several thermostats share (a relay board), a sensor is a thermostat's only where it is set in the
thermostat's own area, or its id carries the thermostat's (`binary_sensor.kitchen_window` for `climate.kitchen`); else
none is. Name a thermostat's sensors where that finds none or the wrong one: a thermostat of this card is its own
config, and never takes a Thermostat card's. A sensor that cannot be read says "Window unknown", never closed.

```yaml
type: custom:fluvy-thermostats-card
show_window: true # the default, for every thermostat that says nothing of its own
thermostats:
  - entity: climate.kitchen
    window_entities: # "Window open" while any is open
      - binary_sensor.kitchen_window
      - binary_sensor.back_door
  - entity: climate.study
    window_entity: binary_sensor.study_window
  - entity: climate.bathroom
    show_window: false # no window for this one
```

![A Thermostats card of four rooms on one shared relay board, light and dark: the Kitchen says Window open by its own sensor, the Snug heats, the Study says Window unknown for a sensor that cannot be read, and the Dining room is idle](../images/1.29/thermostats-windows.webp)
