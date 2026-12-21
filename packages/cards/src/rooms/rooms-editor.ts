import { lightDefaults, type HaFormSchemaItem, type LovelaceConfigForm } from '@fluvy/core';
import { GAUGE_LABELS, gaugeFlatFields, readingField, robotField } from '../room/room-editor.js';
import { houseRooms } from '../rooms-family.js';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  accentField,
  actionField,
  actionFields,
  appearanceSection,
  areaField,
  boolField,
  choiceField,
  colourFields,
  editorWord,
  entityField,
  fieldRow,
  formLabels,
  headFields,
  headSection,
  iconField,
  lightColourFields,
  listed,
  numberField,
  onlyWhen,
  orderedField,
  sectionField,
  selectField,
  showsSection,
  TEMPERATURE_BASE,
  textField,
  toneField,
} from '../shared/form.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { robotOf, ROUND_GROUPS, SETS } from '../shared/rounds.js';
import { ROOMS_VARIANTS, type RoomsCardConfig } from './rooms-card.js';

/** The Rooms card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

type Data = Readonly<Record<string, unknown>>;
type Item = Record<string, unknown>;

/** The card draws its head. */
const headed = (data: Data): boolean => data['show_head'] !== false;
/** …its rooms as rows with their lines (a compact row says its temperature alone). */
const lined = (data: Data): boolean => data['variant'] !== 'compact';

/** A round that stands for a room's lights: their set, by its word, or a light of its own. */
const lightRound = (entry: unknown): boolean =>
  entry === 'lights' ||
  (typeof entry === 'string' && entry.startsWith('light.')) ||
  (typeof entry === 'object' &&
    entry !== null &&
    ((entry as { group?: unknown }).group === 'lights' ||
      String((entry as { entity?: unknown }).entity).startsWith('light.')));

/** Whether a room's rounds may hold a light, the card's own or a room's: what the lights' colours act on. */
const holdsLights = (data: Data): boolean =>
  listed(data, 'default_actions').includes('lights') ||
  listed(data, 'rooms').some(
    (room) =>
      typeof room === 'object' &&
      room !== null &&
      listed(room as Data, 'quick_actions').some(lightRound),
  );

/** The word a room's round of the card's own stands for (#322): the card's quick actions, in its place. */
const DEFAULTS = 'defaults';

/** Whether an entry of a room's rounds is its robot's (#322), by its word or as its set. */
const cleaning = (entry: unknown): boolean =>
  entry === 'vacuum' || (entry as { group?: unknown } | null)?.group === 'vacuum';
/** …or stands for the card's (`defaults`). */
const theCards = (entry: unknown): boolean =>
  entry === DEFAULTS || (entry as { group?: unknown } | null)?.group === DEFAULTS;

/** Whether a room's rounds hold its robot's: its own, the card's among them, or the card's where it names none. */
const roomCleans = (room: Data, card: Data): boolean => {
  const cards = listed(card, 'default_actions').some(cleaning);
  return room['quick_actions'] === undefined
    ? cards
    : listed(room, 'quick_actions').some((entry) => cleaning(entry) || (cards && theCards(entry)));
};

/** Whether any room's rounds may hold its robot's: what the card's robot acts on. */
const cleans = (data: Data): boolean =>
  listed(data, 'default_actions').some(cleaning) ||
  listed(data, 'rooms').some(
    (room) =>
      typeof room === 'object' &&
      room !== null &&
      listed(room as Data, 'quick_actions').some(cleaning),
  );

/**
 * A room's rounds inside its form (#225): Home Assistant's list of objects, each a round of an entity, or of one of
 * the room's sets — its thermostat and its robot among them — where it names none (`group`), or the card's own in
 * their place (`defaults`, #322), with its own name, icon, tone and colour, whether it says its state and asks first,
 * and its own tap, hold and double tap (#239), as the Room card's quick actions have them; each left empty is what the
 * round does by itself. A set alone goes back as its word, an entity alone as its id (the list's `write`).
 */
const roundsField = (): HaFormSchemaItem => {
  const { computeLabel } = formLabels({
    group: 'room-editor.group',
    show_state: 'room-editor.show_state',
    confirm: 'editor.confirm',
    ...GAUGE_LABELS,
  });
  return {
    name: 'quick_actions',
    selector: {
      object: {
        multiple: true,
        fields: Object.fromEntries(
          [
            entityField(undefined, 'entity', false),
            choiceField('group', [
              ...ROUND_GROUPS.map((group) => [group, SETS[group][0]] as const),
              [DEFAULTS, 'rooms-card.default_actions'],
            ]),
            textField('name'),
            iconField(),
            toneField(),
            accentField('color', { item: 'bulb' }),
            // switches, not choices: Home Assistant's list writes a choice's words as they are ("false")
            boolField('show_state'),
            boolField('confirm'),
            ...gaugeFlatFields(),
            actionField('tap_action'),
            actionField('hold_action'),
            actionField('double_tap_action', 'none'),
          ].map((field) => [
            field.name,
            {
              selector: field.selector,
              required: field.required ?? false,
              label: computeLabel(field, (key) => key),
            },
          ]),
        ),
      },
    },
  };
};

const ACTIVE_LABELS = {
  active_states: 'rooms-card.active_states',
  active_template: 'rooms-card.active_template',
} as const;

/** Keep the optional rules folded and let Home Assistant edit the domain map and Jinja in their native fields. */
const activeIcon = (): HaFormSchemaItem =>
  sectionField('rooms-card.when_lit', [
    { name: 'active_states', selector: { object: {} }, helper: 'rooms-card.states_help' },
    // The card preview supplies `area`. The selector's own test has no area and would report a false error.
    {
      name: 'active_template',
      selector: { template: { preview: false } },
      helper: 'rooms-card.template_help',
    },
  ]);

/**
 * A room's form: its area, then its own name, icon and colour, its readings, its rounds — and the robot they send to
 * clean it, where one of them is its robot's (#322) — where it opens, its actions.
 */
const roomItem = (robot: boolean): readonly HaFormSchemaItem[] => [
  areaField(),
  fieldRow(textField('name'), iconField()),
  fieldRow(toneField(), accentField('color', { item: 'card' })),
  activeIcon(),
  fieldRow(
    readingField('temperature', 'climate'),
    readingField('humidity', 'climate', 'humidifier'),
  ),
  roundsField(),
  ...(robot ? [robotField()] : []),
  textField('path'),
  // where it opens, where it names no tap
  actionFields({ tap: null, hold: null }),
];
const ROOM_ITEM = roomItem(false);
const ROOM_ROBOT = roomItem(true);

/** A round of a room's as its form's entry: a set or its thermostat by its word, an entity by its id. */
const roundItem = (raw: unknown): unknown =>
  typeof raw === 'string' ? (raw.includes('.') ? { entity: raw } : { group: raw }) : raw;

/** …and back: a set alone as its word, an entity alone as its id, else its fields that say something. */
const roundEntry = (item: unknown): unknown => {
  if (typeof item !== 'object' || item === null) return item;
  const kept = Object.entries(item).filter(([, value]) => value !== undefined && value !== '');
  const [only] = kept;
  return kept.length === 1 && only && (only[0] === 'group' || only[0] === 'entity')
    ? only[1]
    : Object.fromEntries(kept);
};

/**
 * A room as its form's item, its rounds each as theirs: one that names none of its own the card's (`defaults`, #322),
 * so a round added to it comes after them and they stay.
 */
const readRoom = (raw: unknown): Item | null => {
  const room: Item | null =
    typeof raw === 'string'
      ? raw
        ? { area: raw }
        : null
      : typeof raw === 'object' && raw !== null && typeof (raw as Item)['area'] === 'string'
        ? (raw as Item)
        : null;
  if (!room) return null;
  const rounds = room['quick_actions'];
  return {
    ...room,
    quick_actions: rounds === undefined ? [{ group: DEFAULTS }] : [rounds].flat().map(roundItem),
  };
};

/**
 * A room back as its entry: its area alone as its id, else the fields that say something, its rounds as theirs — the
 * card's alone none of its own.
 */
const writeRoom = (item: Item): string | Item => {
  const rounds = item['quick_actions'];
  const own =
    Array.isArray(rounds) && rounds.length === 1 && theCards(rounds[0])
      ? { ...item, quick_actions: undefined }
      : item;
  const kept = Object.entries(own).filter(
    ([, value]) => value !== undefined && value !== '' && value !== null,
  );
  if (kept.length === 1 && kept[0]?.[0] === 'area') return String(kept[0][1]);
  return Object.fromEntries(
    kept.map(([key, value]) => [
      key,
      key === 'quick_actions' && Array.isArray(value) ? value.map(roundEntry) : value,
    ]),
  );
};

/** A card of rooms has no entity of its own: its icon, tone and colour are the head's, its rooms' circles' when lit. */
export const base: readonly BaseKey[] = [
  'icon',
  'tone',
  'color',
  'card_color',
  'card_opacity',
  'card_border',
  'card_blur',
  'stretch',
  'exact_colors',
  'unavailable',
  ...TEMPERATURE_BASE,
  'show_icon',
  'name_lines',
  ...ACTIONS_BASE,
  ...ICON_ACTIONS_BASE,
];

export const keys = configKeys<RoomsCardConfig>()([
  'variant',
  'show_head',
  'title',
  'show_average',
  'show_climate',
  'show_count',
  'show_arrow',
  'active_states',
  'active_template',
  'max_rooms',
  'max_rows',
  'default_actions',
  'vacuum',
  'rooms',
  'light_colors',
  'light_whites',
]);

/** The rooms, each an area with its own name, icon, colour, readings, rounds, page and actions. */
export const lists: readonly RowsListSpec[] = [
  {
    key: 'rooms',
    title: 'rooms-card.rooms',
    idKey: 'area',
    picker: areaField(),
    keys: [
      'area',
      'name',
      'icon',
      'tone',
      'color',
      'active_states',
      'active_template',
      'temperature_entity',
      'humidity_entity',
      'quick_actions',
      'vacuum',
      'path',
      'tap_action',
      'hold_action',
      'double_tap_action',
    ],
    schema: ROOM_ROBOT,
    // the robot its rounds send to clean it, where one of them is its robot's
    schemaOf: (item, card = {}) => (roomCleans(item, card) ? ROOM_ROBOT : ROOM_ITEM),
    read: readRoom,
    write: writeRoom,
    ...formLabels({
      ...ACTIVE_LABELS,
      temperature_entity: 'editor.temperature_entity',
      humidity_entity: 'editor.humidity_entity',
      quick_actions: 'room-editor.quick_actions',
      vacuum: 'cards.vacuum',
    }),
  },
];

/**
 * What the editor shows where the config says nothing: what the card does then — the house's rooms, in its order, as
 * rows until the list is touched.
 */
export const defaults: EditorDefaults = (_config, hass) => ({
  variant: 'rows',
  show_head: true,
  show_average: true,
  show_climate: true,
  show_count: false,
  show_arrow: true,
  light_colors: lightDefaults().colors,
  light_whites: 'temperature',
  default_actions: [],
  vacuum: robotOf(hass),
  rooms: hass?.areas ? houseRooms(hass).map((area) => area.area_id) : [],
});

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      onlyWhen(headed, fieldRow(textField('title'), iconField())),
      selectField('variant', ROOMS_VARIANTS),
      headSection(
        fieldRow(boolField('show_head'), onlyWhen(headed, boolField('show_average'))),
        onlyWhen(headed, headFields()),
      ),
      showsSection(
        fieldRow(boolField('show_climate'), onlyWhen(lined, boolField('show_count'))),
        boolField('show_arrow'),
        // the rooms drawn at most, and those shown before the rest folds behind "N more" (#323)
        fieldRow(numberField('max_rooms', 1, 99), numberField('max_rows', 1, 99)),
        {
          ...orderedField(
            'default_actions',
            ROUND_GROUPS.map((group) => ({ value: group, label: editorWord(SETS[group][0]) })),
          ),
          helper: 'rooms-card.default_actions_help',
        },
        // the robot the rooms' rounds send to clean them, where one of them is a robot's (#322)
        onlyWhen(cleans, robotField()),
        // the list is edited item by item (the rows editor takes the field out of the form)
        { name: 'rooms', selector: { object: {} } },
      ),
      activeIcon(),
      // a light's colours where a room's rounds may hold one
      appearanceSection(
        ...colourFields({ degrees: 'always' }),
        onlyWhen(holdsLights, lightColourFields()),
      ),
      // the head's taps, where there is one (it opens every room where the house's rooms open on a dashboard): each
      // room answers its own
      onlyWhen(headed, actionFields({ icon: true, many: true, tap: null })),
    ],
    ...formLabels({
      ...ACTIVE_LABELS,
      show_head: 'rooms-card.show_head',
      show_average: 'rooms-card.show_average',
      show_arrow: 'room-editor.show_arrow',
      max_rooms: 'rooms-card.max_rooms',
      max_rows: 'rooms-card.max_rows',
      default_actions: 'rooms-card.default_actions',
      vacuum: 'cards.vacuum',
      rooms: 'rooms-card.rooms',
    }),
  };
}
