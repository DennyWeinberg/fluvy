Who is home: a face for each person with where they are and since when, their phone's battery, and the map a tap
away. Each may have a line of their own under it, and on a phone they may all stand in one short row.

### A line of their own

```yaml
type: custom:fluvy-people-card
line: # everyone's, where theirs says none
  value: duration # "For 4 h 26 min"
  show_when: { state: home }
people:
  - person.michael
  - entity: person.robin
    line: # the first that holds is drawn
      - value: "{{ states('sensor.robin_travel_time') }} min home"
        icon: mdi:car
        show_when: { state_not: home }
      - value: duration
```

![The People card in light and dark with a line of its own under each person's state: Michael, Home · 17:21, For 4 h 29 min; Robin, Away · 19:30, a car's icon and 18 min home](../images/1.28/people-line.webp)

- An entry's `value` is `duration` (how long they have been as they are), an entity whose state it says, a template
  or your own words; `show_when` is read on the person's state unless it names another entity.
- In the grid every face keeps the line, blank where no entry holds, so the card keeps its height; in rows it takes the
  place of the zone or the time.
- In a narrow column the icon goes first; a reading then says its shorter form or is left out and read aloud, and your
  own words end in an ellipsis.

### A phone's row

![The People card's compact row on a 412 phone, light and dark: seven people across the card without its head, each a round face with a presence dot, a phone battery badge on some, the name and where they are under it, the seventh starting a second row](../images/1.29/people-compact.webp)

```yaml
type: custom:fluvy-people-card
variant: compact
show_head: false # the title and the map's round go
show_battery: true
people:
  - person.michael
  - person.robin
  - person.kim
```

- Everyone stands across the card in one row, as many as hold their face (six on a phone); more take a second row
  laid out the same, never a scroll.
- Each face says the person's name and where they are; their line, where they have one, takes the place of where they
  are. Their phone's battery is a badge on the face, in the warning colour at 20 % and under.
- The head stays unless `show_head: false` takes it away (in any layout). `show_time: true` adds how long each has
  been as they are ("2 h"), a line under the rest.
