import type { LovelaceCardConfig } from '@fluvy/core';
import { FluvyPeopleCard } from '../../../../packages/cards/src/people/people-card.js';
import { NOW } from '../now.js';
import type { StateSeed } from '../hass.js';
import type { SheetSpec } from '../scenes.js';

if (!customElements.get('fluvy-people-card'))
  customElements.define('fluvy-people-card', FluvyPeopleCard);

/*
 * The People card's compact row (#351, @meauxt's sketch, drawn in Fluvy's look with its demo family): everyone in one
 * short row of faces, so a phone shows who is where without a scroll. The sketch's seven as it draws them (Marta and
 * Pau home with their pictures, Ona at school, Inés and Leo on the move as their phones say, Jan Oliver away, Noa
 * nobody can place), each phone's battery a badge on its face: one row at a 412 phone's column, two at a 360's, with
 * the head and without it. A narrow card's faces in two rows, ten people at 412 in two even rows, someone out of reach,
 * each their own (a colour, a name, how long), half a section, and the grid and the rows without their head too.
 * Light and dark.
 */

const PEOPLE = 'custom:fluvy-people-card';
const _now = NOW.toISOString();

/** A face with no network behind it, as the demo family's (a data URI: nothing fetched). */
const FACE =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='88' height='88'>" +
  "<rect width='88' height='88' fill='%23a8875a'/><circle cx='44' cy='33' r='15' fill='%23f4ead6'/>" +
  "<path d='M13 88a31 31 0 0 1 62 0z' fill='%23f4ead6'/></svg>";

const MINUTE = 60;
const HOUR = 3600;

/** Who has a phone the house knows, and its charge ('unavailable': it says none). */
const PHONES: Readonly<Record<string, string>> = {
  marta: '82',
  pau: '18',
  ines: '64',
  leo: 'unavailable',
  clara: '47',
  marti: '91',
};

/** A person seen by their phone's tracker, where they have one. */
const person = (
  who: string,
  name: string,
  state: string,
  ago: number,
  picture = false,
): StateSeed => [
  `person.pc_${who}`,
  state,
  {
    friendly_name: name,
    ...(picture ? { entity_picture: FACE } : {}),
    ...(who in PHONES ? { source: `device_tracker.pc_${who}_phone` } : {}),
  },
  ago,
];

const STATES: readonly StateSeed[] = [
  person('marta', 'Marta', 'home', 2 * HOUR + 14 * MINUTE, true),
  person('pau', 'Pau', 'home', 47 * MINUTE, true),
  person('ona', 'Ona', 'School', 6 * HOUR + 5 * MINUTE),
  person('ines', 'Inés', 'not_home', 18 * MINUTE),
  person('leo', 'Leo', 'not_home', 32 * MINUTE),
  person('jan', 'Jan Oliver', 'not_home', 3 * HOUR + 40 * MINUTE),
  ['person.pc_noa', 'unknown', { friendly_name: 'Noa' }],
  person('clara', 'Clara', 'Work', 5 * HOUR),
  person('marti', 'Martí', 'home', 26 * HOUR),
  person('abril', 'Abril', 'home', 9 * HOUR),
  ['person.pc_guest', 'unavailable', { friendly_name: 'Guest' }],
  ['zone.pc_school', '1', { friendly_name: 'School', icon: 'mdi:school' }],
  ['zone.pc_work', '1', { friendly_name: 'Work', icon: 'mdi:briefcase' }],
  // each phone: its tracker and its battery on one device (the registry below ties them)
  ...Object.entries(PHONES).flatMap(([who, charge]): StateSeed[] => [
    [
      `device_tracker.pc_${who}_phone`,
      'home',
      { friendly_name: `${who} phone`, source_type: 'gps' },
    ],
    [
      `sensor.pc_${who}_phone_battery`,
      charge,
      { friendly_name: `${who} phone battery`, unit_of_measurement: '%', device_class: 'battery' },
    ],
  ]),
  // what Inés's and Leo's phones say they are doing (a template sensor over the Companion app's activity)
  ['sensor.pc_ines_activity', 'Moving', { friendly_name: 'Inés activity' }],
  ['sensor.pc_leo_activity', 'Driving', { friendly_name: 'Leo activity' }],
];

/** The sketch's seven, in its order: Inés and Leo say what their phones say in their state's place (#303). */
const SEVEN = [
  'person.pc_marta',
  'person.pc_pau',
  'person.pc_ona',
  { entity: 'person.pc_ines', line: { entity: 'sensor.pc_ines_activity' } },
  { entity: 'person.pc_leo', line: { entity: 'sensor.pc_leo_activity' } },
  'person.pc_jan',
  'person.pc_noa',
];

/** The compact row of `people`, phones' batteries shown, the head taken away as the sketch has it. */
const compact = (
  people: readonly unknown[] = SEVEN,
  more: Record<string, unknown> = {},
): LovelaceCardConfig => ({
  type: PEOPLE,
  variant: 'compact',
  show_head: false,
  show_battery: true,
  people,
  _now,
  ...more,
});

export const sheet: SheetSpec = {
  states: STATES,
  frames: [
    {
      title: 'People · compact, the sketch’s seven at a 412 phone (#351)',
      width: 412,
      cards: [compact()],
    },
    { title: 'People · compact at a 360 phone', cards: [compact()] },
    {
      // a 360 phone's card as Home Assistant lays it out (328): six faces across, the least each holds
      title: 'People · compact, six across a 360 phone’s card',
      width: 328,
      cards: [
        compact([
          { entity: 'person.pc_marta', color: 'teal' },
          { entity: 'person.pc_pau', color: 'orange' },
          'person.pc_ona',
          'person.pc_ines',
          'person.pc_leo',
          'person.pc_jan',
        ]),
      ],
    },
    { title: 'People · compact with its head', cards: [compact(SEVEN, { show_head: true })] },
    {
      title: 'People · compact with its head at a 412 phone',
      width: 412,
      cards: [compact(SEVEN, { show_head: true })],
    },
    {
      title: 'People · compact in a narrow card · 211',
      width: 211,
      cards: [compact(SEVEN.slice(0, 5))],
    },
    {
      title: 'People · compact, ten at a 412 phone',
      width: 412,
      cards: [
        compact([...SEVEN, 'person.pc_clara', 'person.pc_marti', 'person.pc_abril'], {
          show_head: true,
        }),
      ],
    },
    {
      title: 'People · compact, someone out of reach',
      cards: [compact(['person.pc_marta', 'person.pc_ona', 'person.pc_guest', 'person.pc_noa'])],
    },
    {
      // each their own: a colour (its ring inside the face), a shorter name, how long they have been as they are
      title: 'People · compact, each their own',
      cards: [
        compact(
          [
            { entity: 'person.pc_marta', color: 'teal' },
            { entity: 'person.pc_pau', color: 'orange' },
            { entity: 'person.pc_jan', name: 'Jan' },
            'person.pc_clara',
            'person.pc_marti',
          ],
          { show_time: true },
        ),
      ],
    },
    {
      title: 'People · compact in half a section',
      cards: [
        { ...compact(['person.pc_marta', 'person.pc_pau', 'person.pc_ona']), cols: 6 },
        { ...compact(['person.pc_ines', 'person.pc_jan'], { show_head: true }), cols: 6 },
      ],
    },
    {
      // the head taken away from the grid and the rows too (#351): the faces and the rows alone, the map's round gone
      title: 'People · grid and rows without their head',
      cards: [
        compact(SEVEN.slice(0, 3), { variant: 'grid' }),
        compact(SEVEN.slice(3, 6), { variant: 'rows' }),
      ],
    },
  ],
  // each phone's tracker and battery on one device: a person's battery is found on the tracker they are seen by
  registry: {
    entities: Object.fromEntries(
      Object.keys(PHONES).flatMap((who) =>
        [`device_tracker.pc_${who}_phone`, `sensor.pc_${who}_phone_battery`].map((id) => [
          id,
          { entity_id: id, device_id: `d-pc-${who}-phone`, labels: [], platform: 'mobile_app' },
        ]),
      ),
    ),
    devices: Object.fromEntries(
      Object.keys(PHONES).map((who) => [
        `d-pc-${who}-phone`,
        {
          id: `d-pc-${who}-phone`,
          name: `${who} phone`,
          name_by_user: null,
          area_id: null,
          labels: [],
        },
      ]),
    ),
  },
};
