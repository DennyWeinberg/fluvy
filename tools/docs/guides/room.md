The room card draws a room from its `area`: its lights, powered switches, fans, covers, players, thermostats and
vacuums. Never a sensor.

```yaml
type: custom:fluvy-room-card
area: kitchen
exclude: [switch.dishwasher_*] # ids, patterns, device ids or domains
include: [switch.coffee_machine] # from any area
```

### Quick actions

![Rooms with rounds for their lights, blinds and a fan, each ringed by how much is on](../images/1.13/quick-actions.webp)

Rounds at the end of the head, each switching its set and ringed by how much is on. By default the room's lights and
blinds.

```yaml
type: custom:fluvy-room-card
area: living_room
quick_actions:
  - lights            # or climate, covers, fans, media, vacuum
  - scene.movie_night # a scene or a script runs on a tap
  - entity: switch.kettle
    name: Kettle
    color: '#e2725b'
```

A tap turns a set off while any of it is on, else on; blinds open, close or stop; players pause or play. A hold opens
the details. `climate` is the room's thermostat. `vacuum` sends the robot to clean the room's area (Home Assistant's
`vacuum.clean_area`), lit while it cleans: the card's `vacuum`, else the house's robot that cleans by area. A round's
`confirm: true` asks before its tap acts.

![A robot vacuum per room. In light, the Rooms card with a robot round beside each room's lamp, lit in the Living room, Kitchen and Office where it is cleaning. In dark, the Room card for the Study with its thermostat and its robot among the quick actions, over its Lights and Blinds rows](../images/1.28/rooms-robot.webp)

### Quick actions with their state

![Rooms whose rounds say a temperature, a humidity, a light's level and an open door](../images/1.22/room-states.webp)

```yaml
type: custom:fluvy-room-card
area: hall
show_quick_states: true      # or show_state: true on one round
quick_state_position: beside # under (the default) makes the head 20 px taller
quick_actions:
  - lights
  - binary_sensor.front_door
  - entity: sensor.hall_co2
    show_state: false        # this one stays a round
```

### Rows of your choosing

`rows` lists the rows under the head or the readouts, in your order: `lights`, `climate`, `covers` (the blinds, never
a door or a gate), `fans`, `media`, `all` (every device), `other` and rows of your own, each drawn where the room has
it. Left out, the lights, the climate, the media and every device, as ever.

```yaml
type: custom:fluvy-room-card
area: study
rows:
  - lights
  - covers # "2 of 5 open", "Closed", "Opening"
  - row: fans
    name: Ceiling fans
    tap_action:
      action: more-info
      entity: fan.study_ceiling
  - all
```

![The Room card's rows. In light, the Study in the default order, Lights, Climate, Blinds 1 of 3 open, Media and All devices, and under it the same room with rows of its own, Shutters, Fans, Lights and All devices. In dark, three rooms with their blinds as they stand: 2 of 5 open, Closed and Opening, and a fan's row lit while it turns](../images/1.28/room-rows.webp)

`other` counts the devices no other row of the card counts: with Lights and Climate listed, every device but the
lamps and the thermostats, a fan or a plug no row shows among them, and no row where that is none. A row of your own,
`custom`, counts the entities it names (from anywhere in the house) and the room's devices of its `domain` and with
its `label` (their own or their device's); `other` then leaves them out too. The head's count stays every device.
The **Other devices** icon lights up while any of those devices is on. Set its `tone` or `color` in the
row editor to choose the highlight. It returns to neutral when all are off.

```yaml
type: custom:fluvy-room-card
area: office
rows:
  - lights
  - climate
  - row: custom
    name: Plugs
    icon: mdi:power-socket-uk
    label: plugs # and/or domain: switch, entities: [...]
  - other # what Lights, Climate and Plugs leave
```

![Room cards for an Office, 7 of 12 on: in light, Lights, Climate and Other devices, 4 of 9 on, counting only what the other rows leave; in dark, rows of your own, Plugs by label and Fans in their colour, then Other devices](../images/1.29/room-other-devices.webp)

A row opens the room; one with its own `tap_action` does that instead and loses its arrow. The blinds' row is lit
while one is open, the fans' while one turns. The lights' row wears its colour only while a lamp is lit, the
climate's while the thermostat works and the media's while the player is on; one out of reach is a dashed ring.

![The Room card's rows. In dark, a bathroom where nothing is on: in 1.27.2 its Lights and Climate rows still wear their colours, in 1.28.0 they are at rest. In light, a living room whose rows are lit while a lamp is lit, the thermostat heats and the player plays, and a landing out of reach with its thermostat and player in dashed rings](../images/1.28/room-tone.webp)

In a narrow column (half a section, a tablet's column) a row's circle, then its chevron, give way to its line, so it
reads whole; a count is said in figures ("2/4") only where its words hold nowhere.

![Half a section in a narrow column, 1.27.2 then 1.28.0 in light and in dark: the Outside sensor's hero, where the moon's circle covered the figure's unit, now gives way to the figure and its unit; and two German Room cards whose rows were cut with ellipses now drop their circles and chevrons so every line reads whole, Licht 1 von 2 an, Rollos 1 von 3 offen, Alle Geräte 3 von 9 an](../images/1.28/narrow-columns.webp)

### Picture and readouts

```yaml
type: custom:fluvy-room-card
area: living_room
variant: photo
name_position: top    # the foot is left to the quick actions
readout_labels: icons # auto, words, icons or none
```

On the automatic dashboards, `rooms` (by area id) tunes each room the same way:

```yaml
strategy:
  type: custom:fluvy-home
  room_name_position: top # every room
  rooms:
    kitchen:
      exclude: [switch.dishwasher_*]
      name_position: bottom # this room
```

### The readouts alone

`variant: readouts` draws the room's readouts on their own, without its picture or its name: a card as tall as their
row, for a phone, a wall tablet or a grid of rooms. A tap opens the room as ever. Where a narrow card cannot hold them
all, the last ones leave.

```yaml
type: custom:fluvy-room-card
area: living_room
variant: readouts
show_name: true # the room's name over them
readouts:       # what they say, in order, under the photo too
  - temperature
  - humidity
  - lights      # how many are on; devices_on counts every device
  - entity: sensor.living_room_co2
    name: CO₂
    icon: mdi:molecule-co2
```

![A room's readouts alone, its temperature, humidity and devices on, over the photo card they come from, in dark and light](../images/1.27/room-readouts.webp)

### The square

`variant: square` is a compact room for a grid of rooms, two a row on a phone: its name, its picture at the top's end
(else its icon), its first readout large, a hairline and its quick actions under it. Every square is as tall, so a
grid stays level.

![Room cards as squares, two a row on a phone, in light and dark: the picture look, the room's name over its temperature in large type with its picture at the top's end, beside the icon look, the room's icon in its circle beside the temperature and its name under them, the whole square lit while anything in the room is on; under a hairline each square's quick actions, every square as tall as its neighbours](../images/1.28/room-square.webp)

```yaml
type: custom:fluvy-room-card
area: study
variant: square
picture: /local/rooms/study.png # else the area's picture
picture_fit: cover              # contain (the default) shows it whole
readouts: [temperature, humidity] # the first large
show_second_readout: true       # the second small beside it
quick_align: across             # columns (the default) keeps a grid's rounds in line
show_divider: false
grid_options:
  columns: 3 # four a row in a section
```

![The same four rooms as squares four a row in a desktop's section, the picture look over the icon look, in light and then in dark: Study, Shower room, Gym and Hallway with their temperatures, their quick actions in the line's columns under the hairline, the rooms where something is on lit in the icon look](../images/1.28/room-square-desktop.webp)

The picture gives way first: it shrinks so the name and the reading keep their room, and leaves where they need it
all. `show_icon: never` keeps the corner empty.

`square_style: icon` draws the square as Fluvy's other room cards do: the room's icon in its circle beside its
reading, its name under them, and the whole card lit while anything in the room is on. A room without a picture takes
it by itself; `square_style: picture` keeps the picture's look.

```yaml
type: custom:fluvy-room-card
area: living_room
variant: square
square_style: icon
```
