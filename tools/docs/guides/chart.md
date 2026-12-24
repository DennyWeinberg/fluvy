![Today's and tomorrow's electricity prices, stepped, the cheapest and the dearest hours marked](../images/1.11/chart-card-nordpool.webp)

Up to six `series` on one chart: a sensor's history, its statistics, a list in its attributes, or a weather's
forecast. The past is solid, the future dashed.

```yaml
# Nordpool prices: raw_today and raw_tomorrow are read by themselves
type: custom:fluvy-chart-card
title: Electricity price
series:
  - entity: sensor.nordpool_kwh_nl_eur_3_10_021
    tone: ok # the line's colour where it is cheap
span: today+tomorrow
chart: step
thresholds:
  - { value: 0.18, tone: warning }
  - { value: 0.26, tone: danger }
highlight: both # the cheapest and the dearest window ahead
highlight_hours: 2
```

```yaml
# the measured temperature, then the forecast after it
type: custom:fluvy-chart-card
title: Temperature
series:
  - entity: sensor.living_room_temperature
    name: Living room
  - entity: weather.home # its hourly forecast
    name: Outside
    color: graph-4 # the palette's fourth series colour
span: today+tomorrow
```

```yaml
# a wall tablet's battery, its charger's plug as a strip under the chart
type: custom:fluvy-chart-card
title: Hall tablet
series:
  - entity: sensor.hall_tablet_battery
  - entity: switch.hall_tablet_charger
    kind: states # on and off as a strip, on the chart's time
    name: Charger
span: 24h
```

```yaml
# the supply's voltage before and after a voltage optimiser: a readout each, each in thresholds of its own
type: custom:fluvy-chart-card
title: Supply
series:
  - entity: sensor.grid_voltage
    name: Input
    highlight: both # its lowest and highest points
    thresholds:
      - { value: 245, tone: warning }
      - { value: 253, tone: danger }
  - entity: sensor.house_voltage
    name: House
    highlight: both
    thresholds:
      - { value: 216, tone: warning, below: true }
span: 3h
readouts: true # a readout each over the chart, in place of the legend
```

![A chart of three series with a readout each over it in place of the legend, and in dark each series' highest point marked and said under its readout](../images/1.26/chart-readouts.webp)

### Series

- `source`: `history`, `statistics`, `attribute` or `forecast`. Left out: a weather's forecast, else a known list in
  its attributes, else its history.
- Lists read by themselves: Nordpool, Tibber, ENTSO-E, Frank Energie, Solcast (its 10 % and 90 % as a band), and any
  list of times and values. `time_key` and `value_key` name other keys.
- `kind`: `line`, `area`, `columns`, `band` (lows and highs) or `states`: any entity's states (a switch, a door, a
  heat pump's mode) as a strip under the chart. On takes the series' colour, `unavailable` and `unknown` are striped,
  and `state_colors` gives a state its own: `{ heating: heat, hot_water: water, standby: none }` (`none` leaves it
  empty).
- `stat` on a history: `mean` (the default), `min`, `max` or `last`, what each point or step reads. A template sensor
  of 0 and 100 drawn with `stat: max` and `curve: step` reads 0 or 100, never a value between.
- A sensor that was `unavailable` or `unknown` leaves a gap in its line and its columns.
- `unit`: one the sensor's converts to, or the unit its list is written in (Solcast's kW under a kWh sensor).
- `color` takes a colour or a palette name that follows the palette: `graph-1` to `graph-12`, `accent`, `ok`,
  `warning`, `danger`, `solar`, `grid`, `battery`, `water`, `gas`, `home`.
- `highlight`: `min`, `max` or `both` marks the series' lowest and highest points with a dot, what is to come too, and
  says them in the value row ("Low 0.2 kW · 04:00"), or on a line over the legend where the legend stands there (a
  strip of states beside it too); columns light up with their figures over them. The figures are the readings' own: a
  peak of a few seconds the line smooths over still reads, the reading now counts, and statistics read each period's
  own lowest and highest.
- A line of statistics by the `period` (a day, a week, a month) stands each period's own figure in its middle, over
  its column, and reads the period under the pointer.
- Under a line, columns are drawn in a softer tone of their colour and the one read lights up; the line over them has
  no fill and never curves past its points, and a band stands behind them. Two series of columns stand side by side
  (the `columns` style stacks them).
- `thresholds` on a series are written in its own unit and take the card's place for it.

![A room's temperature beside its heating as a strip, its lowest and highest said on a line over the legend, in light and dark](../images/1.27/chart-268.webp)

![Thirty days of use as soft columns with a line of the same statistics over them, each day's point over its column, the day under the pointer lit, in light and dark](../images/1.27/chart-273.webp)

### Window

`span`: the house's window (12 hours), `<N>h` or `<N>d` rolling to now, `today`, or `today+tomorrow` (today alone until
tomorrow's prices are out). A rolling window runs 90 days at most, and two years where every series reads its
statistics by the day, the week or the month: `span: 365d` with `period: month` draws a year's twelve months, each
said by its name and year where the chart is read. A chart is never crowded: where days or weeks would draw more
columns than it holds (48, 4 px each at least), or a line past 90 days points closer than its stroke draws calmly, it
reads the statistic by the next coarser period, a year of days as columns its twelve months, as a line its weeks. A
column of several days is said by its days ("16–17 Sep"). With `collection_key` it follows a
[date picker](../energy.md#following-home-assistants-date-picker).

![Statistics charts under the pointer, in light, dark and light: Grid import over the last 365 days drawn as twelve monthly columns, the pointer on November 2025; the Wallbox over 84 days by the week, the pointer reading Sep 7 to 13; and History bars over 12 months reading January 2026, 727.0 kWh](../images/1.28/chart-labels.webp)

`readouts: true` gives two series or more a readout each over the chart, in place of the legend, as the sensor card
does for several sensors; where a column would cut a name, the legend's lines come back.

`plot_height` sets the chart's height in the full and compact layouts (120 by default, 80 to 480): the card grows or
shrinks with it. With [`stretch: true`](../customising.md#as-tall-as-its-row), in a sections view, the card is as tall
as its row, or as the rows Home Assistant's Layout tab gives it, and its chart takes the room, never shorter than its
`plot_height`.

`y_min` and `y_max` set the scale's ends, either alone, in the first series' unit: the same on several cards puts them
on one scale, to be compared at a glance. A reading outside them still stretches the scale, so nothing is cut. Under
gridlines the ends are ticks where a round step lands on them (40 to 100 by 20), else the scale rounds out to its next
tick (30 to 100 reads from 20); columns always stand on zero.

```yaml
# one of four bathrooms, each card on the same scale
type: custom:fluvy-chart-card
title: Main bathroom
series:
  - entity: sensor.main_bathroom_humidity
  - entity: switch.main_bathroom_fan
    kind: states
y_min: 30
y_max: 100
```

![Four bathrooms' humidity, each on a scale of its own where a still room fills its chart as a shower does, then on one scale of 30 to 100 %, in dark](../images/1.27/chart-range.webp)

`thresholds` are written in the first series' unit and colour the series written in it
([thresholds](../customising.md#thresholds)); the chart style and its fine keys are the sensor card's
([charts](../customising.md#charts)).

### Looking ahead

Use `span: next24h` for the current hour and the following 23 hours, or `span: next7d` for today and the next
six calendar days in Home Assistant's time zone. Other lengths such as `next12h` and `next3d` work too, up to 90
days. Forecasts and lists in attributes use the same window. Available values depend on your provider.

```yaml
type: custom:fluvy-chart-card
title: Weekly forecast
span: next7d
day_marks: true
series:
  - entity: weather.home
    value_key: temperature
    name: High
  - entity: weather.home
    value_key: precipitation
    kind: columns
    name: Rain
```

With `day_marks: true` hourly windows mark midnight and daily windows shade weekends. Leave it out to keep
the plot plain. Existing `24h` and `7d` windows still look back from now, and take `day_marks` too
([looking back](#looking-back)). A statistics series with `stat: change`
shows the change in the current slot at rest. A missing change is left blank.

### Looking back

`day_marks: true` works on a rolling window of a day or more as well. It draws a line at every midnight inside the
window, so you can tell which day something happened on. From `48h` on, Saturdays and Sundays are shaded too, a
weekend day at either end as far as the window reaches. The axis keeps its labels.

```yaml
type: custom:fluvy-chart-card
title: Garage door
span: 7d
day_marks: true
series:
  - entity: sensor.garage_door_position
    curve: step
    stat: max
  - entity: binary_sensor.garage_door
    kind: states
```

On a long window the lines give way where days stand closer than 12 px, so a month on a narrow card shows its weekends
alone. Windows under a day and a date picker's range (`collection_key`) have no day marks.

### Tap

A tap or hold on the head opens the first entity's details, as does the more button. Choose either or both options
independently when you have several series.

- `history_all: true` opens Home Assistant's History over the chart window for all distinct entities. It needs
  at least two available entity IDs. A custom tap or hold action still takes priority for that gesture.
- `legend_actions: true` gives each entity in the full card's legend a 44 px button that opens its details.
  The legend needs to be visible. Separate readouts still take priority.

To choose one series for a tap, use `tap_action: { action: more-info, entity: sensor.cellar }`.
