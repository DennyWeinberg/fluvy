import { FluvyTemplateCard } from '../../../../packages/cards/src/template/template-card.js';
import type { StateSeed } from '../hass.js';
import type { SheetSpec } from '../scenes.js';

// its chunk lands after the page has drawn: the sheet defines the card from its module, as the alerts sheet does
if (!customElements.get('fluvy-template-card'))
  customElements.define('fluvy-template-card', FluvyTemplateCard);

const TEMPLATE = 'custom:fluvy-template-card';

/** #352: a car's state, its range and where it is, on two lines. */
const CAR =
  "{{ states('sensor.tp_car_state') }} · {{ states('sensor.tp_car_range') }} km\n{{ states('sensor.tp_car_place') }}";
/** #352: where Amelia is and since when, and its address, on three lines. */
const AMELIA =
  "{{ 'At the office' if is_state('person.tp_amelia', 'Office') else states('person.tp_amelia') }} · since 09:12\n14 Clerkenwell Green\nLondon EC1R 0DP";
/** #352: what the washer draws, and when it ends. */
const WASHER =
  "{{ states('sensor.tp_power') | round }} W\nEnds {{ states('sensor.tp_washer_end') }}";

/**
 * #356, the issue's own colour: `cool` under the low threshold, `heat` over the high one, nothing between (the round's
 * own then); its icon by the same thresholds.
 */
const BY_THRESHOLDS = `{% set state = states(entity) | float(0) %} {% set min =
  states('input_number.tp_temp_low') | float(0) %} {%
  set max = states('input_number.tp_temp_high') | float(0) %} {% if state < min %}
    cool
  {% elif state > max %}
    heat
  {% endif %}`;
const ICON_BY_THRESHOLDS =
  "{% set t = states(entity) | float(0) %}{% if t < states('input_number.tp_temp_low') | float(0) %}fluvy:snow{% elif t > states('input_number.tp_temp_high') | float(0) %}fluvy:flame{% else %}fluvy:thermo{% endif %}";

/**
 * A room's template card, as the issue's: its temperature's round by the thresholds and its humidity's; where it is
 * wide, its humidity said too and its smoke alarm beside them.
 */
const room = (id: string, name: string, icon: string, wide = false) => ({
  type: TEMPLATE,
  name,
  icon,
  quick_actions: [
    {
      entity: `sensor.tp_${id}_temperature`,
      show_state: true,
      gauge: 'arc',
      min: 'input_number.tp_temp_low',
      max: 'input_number.tp_temp_high',
      icon: ICON_BY_THRESHOLDS,
      color: BY_THRESHOLDS,
    },
    { entity: `sensor.tp_${id}_humidity`, show_state: wide, gauge: 'arc' },
    ...(wide ? [{ entity: `binary_sensor.tp_${id}_smoke`, icon: 'fluvy:smoke' }] : []),
  ],
});

/**
 * The template card (#59): a tile whose name, line, icon, colour and fill are templates, rendered by the playground's
 * corner of Jinja as Home Assistant renders them. `?template_delay=3000` holds every answer for three seconds: the
 * tiles show their entity's own glyph, palette and state, and a blank line where the words will land.
 */
export const sheet: SheetSpec = {
  states: [
    // what the templates read (`tp_`: other sheets own the plain names)
    [
      'light.tp_desk',
      'on',
      { friendly_name: 'Desk lamp', brightness: 179, supported_color_modes: ['brightness'] },
    ],
    ['light.tp_hall', 'off', { friendly_name: 'Hall light', supported_color_modes: ['onoff'] }],
    ['switch.tp_washer', 'on', { friendly_name: 'Washing machine' }],
    [
      'sensor.tp_power',
      '1240',
      { friendly_name: 'Washer power', unit_of_measurement: 'W', device_class: 'power' },
    ],
    [
      'sensor.tp_energy',
      '0.8',
      { friendly_name: 'Washer energy', unit_of_measurement: 'kWh', device_class: 'energy' },
    ],
    [
      'sensor.tp_dryer_power',
      '0',
      { friendly_name: 'Dryer power', unit_of_measurement: 'W', device_class: 'power' },
    ],
    [
      'sensor.tp_temperature',
      '21.4',
      { friendly_name: 'Study', unit_of_measurement: '°C', device_class: 'temperature' },
    ],
    ['binary_sensor.tp_door', 'on', { friendly_name: 'Front door', device_class: 'door' }],
    ['switch.tp_pump', 'unavailable', { friendly_name: 'Garden pump' }],
    ['button.tp_dishwasher_start', 'unknown', { friendly_name: 'Dishwasher start' }],
    // #352: what lines under a name read — a car's state and place, where Amelia is, when the wash ends
    ['sensor.tp_car_state', 'Parked', { friendly_name: 'Car' }],
    ['sensor.tp_car_place', 'Marylebone Road, London', { friendly_name: 'Car location' }],
    [
      'sensor.tp_car_range',
      '212',
      { friendly_name: 'Car range', unit_of_measurement: 'km', device_class: 'distance' },
    ],
    [
      'sensor.tp_car_battery',
      '68',
      { friendly_name: 'Car battery', unit_of_measurement: '%', device_class: 'battery' },
    ],
    ['person.tp_amelia', 'Office', { friendly_name: 'Amelia' }],
    ['sensor.tp_washer_end', '21:40', { friendly_name: 'Washer finishes' }],
    // #356: the issue's thresholds, and a floor under them, one between them and one over them
    [
      'input_number.tp_temp_low',
      '19',
      { friendly_name: 'Cold below', unit_of_measurement: '°C', min: 10, max: 30, step: 0.5 },
    ],
    [
      'input_number.tp_temp_high',
      '23',
      { friendly_name: 'Warm above', unit_of_measurement: '°C', min: 10, max: 30, step: 0.5 },
    ],
    ...(
      [
        ['living', 'Living room', '21.2', '48'],
        ['office', 'Office', '24.6', '41'],
        ['bedroom', 'Bedroom', '17.8', '55'],
      ] as const
    ).flatMap(([id, name, temperature, humidity]): StateSeed[] => [
      [
        `sensor.tp_${id}_temperature`,
        temperature,
        {
          friendly_name: `${name} temperature`,
          unit_of_measurement: '°C',
          device_class: 'temperature',
        },
      ],
      [
        `sensor.tp_${id}_humidity`,
        humidity,
        { friendly_name: `${name} humidity`, unit_of_measurement: '%', device_class: 'humidity' },
      ],
      [
        `binary_sensor.tp_${id}_smoke`,
        'off',
        { friendly_name: `${name} smoke`, device_class: 'smoke' },
      ],
    ]),
  ],
  frames: [
    // its icon by the lamp's state, its line a reading; the washer's colour the warning's while it draws a lot
    {
      title: 'Compact',
      cards: [
        {
          type: TEMPLATE,
          entity: 'light.tp_desk',
          icon: "{{ 'mdi:lamp' if is_state(entity, 'on') else 'mdi:lamp-outline' }}",
          secondary: "{{ states('sensor.tp_temperature') }} °C here",
          cols: 6,
        },
        {
          type: TEMPLATE,
          entity: 'switch.tp_washer',
          secondary: "{{ states('sensor.tp_power') | round }} W",
          color: "{{ 'warning' if states('sensor.tp_power') | float > 1000 else 'accent' }}",
          cols: 6,
        },
      ],
    },
    // Mushroom's template cards as they are pasted: `primary`, `icon_color`, `layout: vertical` and its later
    // `vertical: true`, `fill_container`, and its common brightness in per cent
    {
      title: 'Mini · Mushroom’s',
      cards: [
        {
          type: TEMPLATE,
          entity: 'light.tp_desk',
          primary: 'Desk',
          secondary: "{{ (state_attr(entity, 'brightness') / 2.55) | round(0) }} %",
          icon: 'mdi:desk-lamp',
          icon_color: "{{ 'amber' if is_state(entity, 'on') else 'grey' }}",
          vertical: true,
          fill_container: true,
          cols: 4,
        },
        {
          type: TEMPLATE,
          entity: 'binary_sensor.tp_door',
          primary: "{{ 'Open' if is_state(entity, 'on') else 'Shut' }}",
          secondary: 'Front door',
          layout: 'vertical',
          cols: 4,
        },
        {
          type: TEMPLATE,
          primary: 'Hi {{ user }}',
          icon: 'mdi:human-greeting',
          layout: 'vertical',
          tap_action: { action: 'navigate', navigation_path: '#template' },
          cols: 4,
        },
      ],
    },
    // the card look (#220): the compact tile at a card's 20 and corners, 84 tall, its circle where a head card's
    // stands — over a compact tile (16, 76) and an Entities card's head, at a phone's column
    {
      title: 'Card look',
      cards: [
        {
          type: TEMPLATE,
          entity: 'light.tp_desk',
          variant: 'card',
          secondary: "{{ states('sensor.tp_temperature') }} °C here",
        },
        {
          type: TEMPLATE,
          entity: 'binary_sensor.tp_door',
          variant: 'card',
          secondary: "{{ 'Open' if is_state(entity, 'on') else 'Shut' }} · the porch",
        },
        { type: TEMPLATE, entity: 'light.tp_hall', variant: 'card', name_lines: 2 },
        { type: TEMPLATE, entity: 'switch.tp_pump', variant: 'card' },
        { type: TEMPLATE, entity: 'light.tp_desk' },
        {
          type: 'custom:fluvy-entities-card',
          title: 'Study',
          icon: 'mdi:desk',
          entities: ['light.tp_desk', 'light.tp_hall'],
        },
      ],
    },
    // across a desktop: each in its column, a head card's padding beside a head card's
    {
      title: 'Card look · 1400',
      width: 1400,
      cards: [
        { type: TEMPLATE, entity: 'light.tp_desk', variant: 'card', cols: 3 },
        { type: TEMPLATE, entity: 'switch.tp_washer', variant: 'card', cols: 3 },
        {
          type: TEMPLATE,
          entity: 'sensor.tp_power',
          name: 'Washer',
          icon: 'mdi:washing-machine',
          variant: 'card',
          active: '{{ states(entity) | float }}',
          cols: 3,
        },
        { type: TEMPLATE, entity: 'light.tp_hall', cols: 3 },
        {
          type: 'custom:fluvy-entities-card',
          title: 'Study',
          icon: 'mdi:desk',
          entities: ['light.tp_desk', 'light.tp_hall'],
          cols: 6,
        },
        { type: TEMPLATE, entity: 'binary_sensor.tp_door', variant: 'card', cols: 6 },
      ],
    },
    // a large tile keeps its switch and its readouts; a sensor's reading stays in the head, the line its own words
    {
      title: 'Large',
      cards: [
        {
          type: TEMPLATE,
          entity: 'switch.tp_washer',
          variant: 'large',
          name: "{{ 'Washing' if states('sensor.tp_power') | float > 10 else 'Washer' }}",
          readouts: ['sensor.tp_power', 'sensor.tp_energy'],
          cols: 6,
        },
        {
          type: TEMPLATE,
          entity: 'sensor.tp_temperature',
          variant: 'large',
          secondary: "{{ 'Warm' if states(entity) | float > 21 else 'Cool' }}",
          cols: 6,
        },
      ],
    },
    // no template at all: words of its own, a keyword; each tile a row of its own (what the card widths of 211 and up
    // draw)
    {
      title: 'Words',
      cards: [
        {
          type: TEMPLATE,
          entity: 'switch.tp_washer',
          name: 'Laundry',
          secondary: 'By the back door, beside the dryer · 1240 W',
        },
        { type: TEMPLATE, entity: 'light.tp_hall', secondary: 'last-changed' },
        {
          type: TEMPLATE,
          entity: 'switch.tp_washer',
          variant: 'large',
          name: "{{ 'Washing' if states('sensor.tp_power') | float > 10 else 'Washer' }}",
          secondary: "{{ states('sensor.tp_energy') }} kWh so far",
          readouts: ['sensor.tp_power', 'sensor.tp_energy', 'sensor.tp_temperature'],
        },
      ],
    },
    {
      title: 'If · elif · else',
      cards: [
        {
          type: TEMPLATE,
          entity: 'sensor.tp_power',
          name: 'Washer',
          secondary:
            '{% if states(entity) | float > 2000 %}Heavy load{% elif states(entity) | float > 500 %}Washing{% else %}Resting{% endif %}',
          icon: '{% if states(entity) | float > 500 %}mdi:flash{% else %}mdi:flash-outline{% endif %}',
          cols: 6,
        },
        {
          type: TEMPLATE,
          entity: 'binary_sensor.tp_door',
          name: "Door {{ 'open' if is_state(entity, 'on') else 'shut' }}",
          secondary: 'none',
          color: "{% if is_state(entity, 'on') %}warning{% endif %}",
          cols: 6,
        },
      ],
    },
    // on while the number is not 0: the washer draws, the dryer rests
    {
      title: 'Active by a number',
      cards: [
        {
          type: TEMPLATE,
          entity: 'sensor.tp_power',
          name: 'Washer',
          icon: 'mdi:washing-machine',
          active: '{{ states(entity) | float }}',
          cols: 6,
        },
        {
          type: TEMPLATE,
          entity: 'sensor.tp_dryer_power',
          name: 'Dryer',
          icon: 'mdi:tumble-dryer',
          active: '{{ states(entity) | float }}',
          cols: 6,
        },
      ],
    },
    // a tile of nothing: the live skin, a button only for what runs without an entity, on only when asked; with no
    // icon, the template's code braces
    {
      title: 'No entity',
      cards: [
        {
          type: TEMPLATE,
          name: 'Hello, {{ user }}',
          secondary: 'Three lights on',
          icon: 'mdi:home',
          tap_action: { action: 'navigate', navigation_path: '#template' },
          cols: 6,
        },
        {
          type: TEMPLATE,
          name: 'Night mode',
          icon: 'mdi:weather-night',
          active: 'always',
          color: 'indigo',
          cols: 6,
        },
        { type: TEMPLATE, name: 'Away until Sunday', secondary: 'Heating at {{ 20 - 3 }} °C' },
      ],
    },
    // a template Home Assistant refuses shows nothing of itself (a name keeps its blank line: a large tile's anatomy
    // holds); an icon or a colour it does not know is the entity's
    {
      title: 'A template that fails',
      cards: [
        {
          type: TEMPLATE,
          entity: 'light.tp_desk',
          variant: 'large',
          name: '{{ states(entity) | nonsense }}',
          secondary: '{{ is_state( }}',
          cols: 6,
        },
        {
          type: TEMPLATE,
          entity: 'switch.tp_washer',
          icon: "{{ 'not an icon' }}",
          color: "{{ 'banana' }}",
          cols: 6,
        },
      ],
    },
    // an entity out of reach, or gone: the off skin on the same tile, its state said whatever the line asked
    {
      title: 'Out of reach',
      cards: [
        {
          type: TEMPLATE,
          entity: 'switch.tp_pump',
          name: "{{ 'Pump' }}",
          secondary: 'Garden',
          cols: 6,
        },
        { type: TEMPLATE, entity: 'switch.tp_gone', name: 'Pond pump', cols: 6 },
      ],
    },
    // a button never pressed is `unknown`, its normal state: the line is the person's (#92), the state where it is asked
    {
      title: 'A button never pressed',
      cards: [
        {
          type: TEMPLATE,
          entity: 'button.tp_dishwasher_start',
          name: 'Start',
          secondary:
            "{{ 'Unavailable' if is_state(entity, 'unavailable') else 'Starts the selected cycle' }}",
          cols: 6,
        },
        { type: TEMPLATE, entity: 'button.tp_dishwasher_start', name: 'Start', cols: 6 },
      ],
    },
    // a colour at rest (`tint: always`): written, or a template's
    {
      title: 'Tint',
      cards: [
        { type: TEMPLATE, entity: 'light.tp_hall', color: 'teal', tint: 'always', cols: 6 },
        {
          type: TEMPLATE,
          entity: 'light.tp_hall',
          name: 'Hall',
          color: "{{ 'deep-orange' }}",
          tint: 'always',
          cols: 6,
        },
      ],
    },
    // two halves of a phone's 320 (152 each): words of the person's own end in an ellipsis, a state line loses parts
    {
      title: 'Narrow pairs',
      width: 320,
      cards: [
        {
          type: TEMPLATE,
          entity: 'switch.tp_washer',
          name: "{{ 'Washing machine in the utility room' }}",
          secondary:
            "{{ states('sensor.tp_power') | round }} W · {{ states('sensor.tp_energy') }} kWh today",
          cols: 6,
        },
        { type: TEMPLATE, entity: 'light.tp_desk', cols: 6 },
      ],
    },
    // #100: a template's name in two lines where one would cut it, compact and mini, each a line taller
    {
      title: 'Names in two lines (#100)',
      cards: [
        {
          type: TEMPLATE,
          entity: 'switch.tp_washer',
          name: "{{ 'Washing machine in the utility room' }}",
          secondary: "{{ states('sensor.tp_power') | round }} W",
          name_lines: 2,
          cols: 6,
        },
        { type: TEMPLATE, entity: 'light.tp_desk', name_lines: 2, cols: 6 },
      ],
    },
    {
      title: 'Mini · names in two lines (#100)',
      cards: [
        {
          type: TEMPLATE,
          entity: 'light.tp_hall',
          name: 'Hall light by the stairs',
          variant: 'mini',
          name_lines: 2,
          cols: 4,
        },
        {
          type: TEMPLATE,
          entity: 'binary_sensor.tp_door',
          name: "{{ 'Front door open' if is_state(entity, 'on') else 'Front door shut' }}",
          variant: 'mini',
          name_lines: 2,
          cols: 4,
        },
        {
          type: TEMPLATE,
          entity: 'switch.tp_pump',
          variant: 'mini',
          name_lines: 2,
          cols: 4,
        },
      ],
    },
    // #352: the line under the name in two or three lines — a line of its own where the words break, wrapping where one
    // is long, the last allowed ending in an ellipsis; each tile a line taller for each past the first, whatever it says
    {
      title: 'Lines under the name (#352)',
      heights: [152, 172, 211, 266],
      cards: [
        {
          type: TEMPLATE,
          entity: 'sensor.tp_car_range',
          name: 'Car',
          icon: 'fluvy:car',
          secondary: CAR,
          secondary_lines: 2,
        },
        {
          type: TEMPLATE,
          entity: 'person.tp_amelia',
          icon: 'fluvy:person',
          secondary: AMELIA,
          secondary_lines: 3,
        },
        {
          type: TEMPLATE,
          entity: 'switch.tp_washer',
          name: 'Washer',
          icon: 'mdi:washing-machine',
          secondary: WASHER,
          secondary_lines: 2,
          cols: 6,
        },
        {
          type: TEMPLATE,
          name: 'Post',
          icon: 'fluvy:parcel',
          secondary: 'A parcel\nsince 14:05',
          secondary_lines: 2,
          cols: 6,
        },
      ],
    },
    // the card look, a mini and a large tile, each a line taller for each line it asks
    {
      title: 'Lines under the name · every tile (#352)',
      heights: [152, 172, 211, 266],
      cards: [
        {
          type: TEMPLATE,
          entity: 'sensor.tp_car_range',
          name: 'Car',
          icon: 'fluvy:car',
          variant: 'card',
          secondary: CAR,
          secondary_lines: 2,
        },
        {
          type: TEMPLATE,
          entity: 'switch.tp_washer',
          name: 'Washer',
          icon: 'mdi:washing-machine',
          variant: 'mini',
          secondary: WASHER,
          secondary_lines: 2,
          cols: 4,
        },
        {
          type: TEMPLATE,
          name: 'Bins',
          icon: 'fluvy:recycle',
          variant: 'mini',
          secondary: 'Recycling\ntomorrow',
          secondary_lines: 2,
          cols: 4,
        },
        {
          type: TEMPLATE,
          entity: 'light.tp_desk',
          variant: 'mini',
          secondary: 'Warm white\nOff at 23:00',
          secondary_lines: 2,
          cols: 4,
        },
        {
          type: TEMPLATE,
          entity: 'sensor.tp_car_range',
          name: 'Car',
          icon: 'fluvy:car',
          variant: 'large',
          secondary: CAR,
          secondary_lines: 3,
          readouts: ['sensor.tp_car_range', 'sensor.tp_car_battery'],
          cols: 6,
        },
        {
          type: TEMPLATE,
          entity: 'light.tp_desk',
          variant: 'large',
          secondary:
            "Reading · {{ (state_attr(entity, 'brightness') / 2.55) | round(0) }} %\nWarm white\nOff at 23:00",
          secondary_lines: 3,
          cols: 6,
        },
      ],
    },
    {
      title: 'Readings and notes',
      cards: [
        {
          type: 'custom:fluvy-entities-card',
          title: 'Upstairs',
          icon: 'fluvy:home',
          tap_action: { action: 'toggle' },
          rows: [
            {
              entity: 'light.tp_desk',
              name: 'Study',
              secondary: "{{ states('sensor.tp_temperature') }} °C · 72 %",
              secondary_colors: ['none', 'warning'],
              secondary_2: "{{ '1 140 ppm' }}",
              secondary_2_colors: "{{ 'danger' }}",
            },
            {
              entity: 'light.tp_hall',
              name: 'Landing',
              secondary: "{{ '20.5 °C · 49 %' }}",
              secondary_2: "{{ '620 ppm' }}",
            },
          ],
        },
        {
          type: TEMPLATE,
          variant: 'card',
          icon: 'fluvy:radiator',
          name: 'Heating service',
          secondary:
            'Next visit\nThursday, 24 September\n09:00 to 11:00\n\nCheck the radiator valves\nReplace the filter',
          secondary_lines: 'auto',
        },
      ],
    },
    // Mushroom's template card as the issue pastes it (`multiline_secondary: true`): its three lines whole
    {
      title: 'Mushroom’s multiline_secondary (#352)',
      cards: [
        {
          type: TEMPLATE,
          primary: 'Mushroom',
          secondary: 'String 1\nString 2\nString 3',
          icon: 'mdi:mushroom',
          features_position: 'bottom',
          multiline_secondary: true,
        },
        {
          type: TEMPLATE,
          entity: 'person.tp_amelia',
          primary: 'Amelia',
          secondary: AMELIA,
          icon: 'fluvy:person',
          multiline_secondary: true,
          fill_container: true,
        },
      ],
    },
    // at a narrow column's card widths: the words wrap in less room, the tile keeps its height
    ...([211, 266] as const).map((width) => ({
      title: `Lines under the name · ${width} (#352)`,
      width,
      cards: [
        {
          type: TEMPLATE,
          entity: 'sensor.tp_car_range',
          name: 'Car',
          icon: 'fluvy:car',
          secondary: CAR,
          secondary_lines: 2,
        },
        {
          type: TEMPLATE,
          entity: 'person.tp_amelia',
          icon: 'fluvy:person',
          variant: 'card',
          secondary: AMELIA,
          secondary_lines: 3,
        },
      ],
    })),
    // #356: a quick action's colour and icon by template, live — the issue's thresholds on each room's temperature: the
    // bedroom under them (cool), the living room between them (its own), the office over them (heat)
    {
      title: 'Quick actions by template (#356)',
      cards: [
        room('bedroom', 'Bedroom', 'fluvy:bedroom'),
        room('living', 'Living room', 'fluvy:living-room'),
        room('office', 'Office', 'fluvy:office'),
      ],
    },
    {
      title: 'Quick actions by template · 1400 (#356)',
      width: 1400,
      cards: [
        { ...room('bedroom', 'Bedroom', 'fluvy:bedroom', true), cols: 4 },
        { ...room('living', 'Living room', 'fluvy:living-room', true), cols: 4 },
        { ...room('office', 'Office', 'fluvy:office', true), cols: 4 },
      ],
    },
  ],
};
