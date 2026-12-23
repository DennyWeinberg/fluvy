import {
  addEnglish,
  areaContents,
  areaEntities,
  deviceNameOf,
  domainOf,
  idsOf,
  lightDefaults,
  resolveEntity,
  type ClimateKind,
  type HaFormSchemaItem,
  type HomeAssistant,
  type LovelaceConfigForm,
  type MessageKey,
} from '@fluvy/core';
import { configKeys } from '../shared/config.js';
import {
  accentField,
  actionField,
  actionFields,
  acts,
  appearanceSection,
  areaField,
  boolField,
  choiceField,
  colourFields,
  editorWord,
  endsReadouts,
  entitiesField,
  entityField,
  fieldRow,
  figureField,
  formLabels,
  headSection,
  holdsDevice,
  iconField,
  joinsReadouts,
  itemToggleField,
  lightColourFields,
  lineReadoutsField,
  listed,
  mostReadouts,
  nameIconFields,
  nameLinesField,
  namesField,
  numberField,
  numberFields,
  onlyWhen,
  pictures,
  readoutsLayoutField,
  sectionField,
  selectField,
  showActionField,
  showIconField,
  showsSection,
  sinceChoices,
  switches,
  asksFirst,
  switchStyleField,
  TEMPERATURE_BASE,
  textField,
  thresholdsField,
  tintField,
  toneField,
  unitChoicesOf,
} from '../shared/form.js';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import type { EditorChoices, EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { lists as tilesLists } from '../tiles/tiles-editor.js';
import { ruled } from '../tile/tile-card.js';
import { roomLights, type RoomCardConfig } from './room-card.js';
import { DEFAULT_ROWS, heldRows, ROOM_ROWS } from './rows.js';
import { READINGS } from './strip.js';
import { robotOf, ROUND_GROUPS, roundEntry, SETS } from '../shared/rounds.js';
import { defaultGroups } from './quick-actions.js';
import words from '@fluvy/core/locales/en/room-editor.json';

// the editor's own English, in its chunk: its words are said once it is drawn, never by a dashboard
addEnglish(words);

/** The room card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

/**
 * Whether the room draws what its editor offers under its head or hero (its form's data): a row, the readouts alone
 * and the square draw none of it.
 */
const drawsControls = ({ variant }: Readonly<Record<string, unknown>>): boolean =>
  variant !== 'row' && variant !== 'readouts' && variant !== 'square';

/** …its tiles (`controls: tiles`), and their colour at rest with them. */
const drawsTiles = (form: Readonly<Record<string, unknown>>): boolean =>
  drawsControls(form) && form['controls'] === 'tiles';

/** …its lights, in a row of their own or among its tiles. */
const drawsLights = (form: Readonly<Record<string, unknown>>): boolean =>
  drawsControls(form) && form['controls'] !== 'none';

/** …its category rows. */
const drawsRows = (form: Readonly<Record<string, unknown>>): boolean =>
  drawsControls(form) && (form['controls'] ?? 'rows') === 'rows';

/**
 * …a thermostat that may say what it is doing: its climate row's, or a tile's of its own (a climate or a humidifier).
 */
const holdsThermostat = (form: Readonly<Record<string, unknown>>, hass?: HomeAssistant): boolean =>
  drawsRows(form)
    ? Boolean(hass?.states) &&
      areaEntities(hass as HomeAssistant, String(form['area'] ?? ''), { domains: ['climate'] })
        .length > 0
    : drawsTiles(form) && idsOf(listed(form, 'tiles')).some(acts);

/** …its quick actions: every variant but the readouts alone. */
const drawsQuick = ({
  variant,
  show_quick_actions: shown,
}: Readonly<Record<string, unknown>>): boolean => variant !== 'readouts' && shown !== false;

/** A robot that cleans the house's areas (#322): Home Assistant's own picker, those that say they do. */
export const robotField = (): HaFormSchemaItem => ({
  name: 'vacuum',
  selector: { entity: { filter: [{ domain: 'vacuum', supported_features: 16384 }] } },
});

/** …its robot's among them (#322), which cleans the room at a tap. */
const drawsRobot = (form: Readonly<Record<string, unknown>>): boolean =>
  drawsQuick(form) &&
  listed(form, 'quick_actions').some((item) => roundEntry(item)?.group === 'vacuum');

/**
 * What a card's quick actions say of their state, and where (#205), on every card that draws them: every one's
 * (`show_quick_states`) while the card draws them (`draws`), and where the states stand (`quick_state_position`) once
 * one of them says its own — every one's, or one's of its own (`show_state`).
 */
export const quickStateFields = (
  draws: (form: Readonly<Record<string, unknown>>) => boolean,
): HaFormSchemaItem[] => [
  onlyWhen(draws, {
    ...boolField('show_quick_states'),
    helper: 'room-editor.quick_states_help',
  }),
  onlyWhen(
    (form) =>
      draws(form) &&
      (form['show_quick_states'] === true ||
        listed(form, 'quick_actions').some(
          (item) => (item as { show_state?: unknown } | null)?.show_state === true,
        )),
    choiceField('quick_state_position', [
      ['under', 'room-editor.under'],
      ['beside', 'room-editor.beside'],
    ]),
  ),
];

/** The arrows stand on a tile's head and on the category rows: a card of neither has none to hide. */
const drawsArrows = (form: Readonly<Record<string, unknown>>): boolean =>
  form['variant'] === 'tile' || drawsRows(form);

/** The photo alone carries the name's pill and a picture. */
const isPhoto = ({ variant }: Readonly<Record<string, unknown>>): boolean => variant === 'photo';

/** The readouts alone (#292), which may carry the room's name. */
const isStrip = ({ variant }: Readonly<Record<string, unknown>>): boolean => variant === 'readouts';

/** The square (#343): its picture or its icon, its first readout, its quick actions under a hairline. */
const isSquare = ({ variant }: Readonly<Record<string, unknown>>): boolean => variant === 'square';

/** Whether the room has a picture: its own, else its area's. */
const hasPicture = (form: Readonly<Record<string, unknown>>, hass?: HomeAssistant): boolean =>
  Boolean(form['picture'] || hass?.areas?.[String(form['area'] ?? '')]?.picture);

/** …in its picture's look (`square_style`: the default where the room has a picture), which draws one. */
const squarePicture = (form: Readonly<Record<string, unknown>>, hass?: HomeAssistant): boolean =>
  isSquare(form) &&
  (form['square_style'] ?? (hasPicture(form, hass) ? 'picture' : 'icon')) === 'picture';

/** …a picture in its corner, where its corner shows one. */
const pictured = (form: Readonly<Record<string, unknown>>, hass?: HomeAssistant): boolean =>
  squarePicture(form, hass) && form['show_icon'] !== 'never' && hasPicture(form, hass);

/** …its quick actions on their line: how they are laid out, and the hairline over them. */
const squaresQuick = (form: Readonly<Record<string, unknown>>): boolean =>
  isSquare(form) && drawsQuick(form);

/** …a row of readouts: the photo's, and the readouts alone; and the square's, which says its first (and second). */
const drawsStrip = (form: Readonly<Record<string, unknown>>): boolean =>
  isPhoto(form) || isStrip(form) || isSquare(form);

/** …which says what its list says (#292), where it lists any: the climate and the count are then the list's to say. */
const listsReadouts = (form: Readonly<Record<string, unknown>>): boolean =>
  drawsStrip(form) && listed(form, 'readouts').length > 0;

/**
 * …its readouts, while it lists some or shows the climate or the count: how they are laid out and labelled (the
 * square's are its reading, unlabelled).
 */
const drawsReadouts = (form: Readonly<Record<string, unknown>>): boolean =>
  drawsStrip(form) &&
  !isSquare(form) &&
  (listsReadouts(form) || form['show_climate'] !== false || form['show_count'] !== false);

/** …its lights: in its rows, its quick actions, or a readout of how many are on (#292). */
const countsLights = (form: Readonly<Record<string, unknown>>): boolean =>
  drawsRows(form) ||
  drawsQuick(form) ||
  (drawsStrip(form) &&
    listed(form, 'readouts').some(
      (entry) =>
        entry === 'lights' || (entry as { readout?: unknown } | null)?.readout === 'lights',
    ));

/** …with words over their figures, which a wrapped row keeps (icons or none keep to one row). */
const keepsWords = ({ readout_labels: labels }: Readonly<Record<string, unknown>>): boolean =>
  labels !== 'icons' && labels !== 'none';

/** A reading's field: a sensor of its class, or the thermostat (the humidifier) that carries it (`climateAttribute`). */
export const readingField = (kind: ClimateKind, ...domain: string[]): HaFormSchemaItem => ({
  name: `${kind}_entity`,
  selector: { entity: { filter: [{ domain: 'sensor', device_class: kind }, { domain }] } },
});

export const base: readonly BaseKey[] = [
  'name',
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
  ...ACTIONS_BASE,
  'show_icon',
  // its controls' names, not its head's (#100)
  'name_lines',
  // its readouts' sensors' names, where they say none of their own
  'names',
  ...ICON_ACTIONS_BASE,
];

export const keys = configKeys<RoomCardConfig>()([
  'area',
  'variant',
  'show_name',
  'picture',
  'picture_fit',
  'square_style',
  'name_position',
  'show_climate',
  'show_count',
  'readouts',
  'show_second_readout',
  'readout_style',
  'readout_labels',
  'show_quick_actions',
  'show_quick_states',
  'quick_state_position',
  'quick_align',
  'show_divider',
  'show_arrow',
  'show_action',
  'controls',
  'rows',
  'tiles',
  'quick_actions',
  'vacuum',
  'lights',
  'lamp_switches',
  'path',
  'temperature_entity',
  'humidity_entity',
  'include',
  'exclude',
  'tint',
  'switch_style',
  'slider',
  'line_readouts',
  'readouts_layout',
  'light_colors',
  'light_whites',
]);

/** What a readout says (#292): one of the room's own, by its word, or a sensor's. */
const readoutField = choiceField('readout', [
  ...READINGS.map((word) => [word, `room.${word}` as MessageKey] as const),
  ['entity', 'editor.entity'],
]);
/** A sensor's readout: the sensor, its own name and icon, the unit and the decimals its figure reads in. */
const SENSOR_DOMAINS = ['sensor', 'binary_sensor'];
const SENSOR_READOUT: readonly HaFormSchemaItem[] = [
  readoutField,
  entityField(SENSOR_DOMAINS, 'entity', false),
  nameIconFields(),
  numberFields(),
];
/** One of the room's own: its word alone. */
const ROOM_READOUT: readonly HaFormSchemaItem[] = [readoutField];

/**
 * The readouts its row says, in order (#292): each one of the room's own by its word, or a sensor with its own name,
 * icon, unit and decimals — written back as the card reads them, a word or a sensor alone as itself.
 */
const readoutsList: RowsListSpec = {
  key: 'readouts',
  idKey: 'readout',
  also: ['entity'],
  title: 'editor.readouts',
  // how the sensors that say no name are named stands over them
  fields: ['names'],
  keys: ['readout', 'entity', 'name', 'icon', 'unit', 'decimals'],
  picker: readoutField,
  computeLabel: (schema) =>
    schema.name === 'readout' ? editorWord('editor.show_when') : undefined,
  read: (raw) =>
    typeof raw === 'string'
      ? READINGS.includes(raw)
        ? { readout: raw }
        : { readout: 'entity', entity: raw }
      : typeof raw === 'object' && raw !== null
        ? { readout: 'entity', ...raw }
        : null,
  write: ({ readout, entity, ...own }) => {
    if (readout !== 'entity') return String(readout);
    const kept = Object.fromEntries(
      Object.entries(own).filter(([, value]) => value !== undefined && value !== ''),
    );
    if (typeof entity !== 'string' || !entity) return { readout };
    return Object.keys(kept).length ? { entity, ...kept } : entity;
  },
  schema: SENSOR_READOUT,
  schemaOf: (item) => (item['readout'] === 'entity' ? SENSOR_READOUT : ROOM_READOUT),
  choices: unitChoicesOf,
  when: drawsStrip,
};

/**
 * What a row stands for (#319): one of the room's sets, by its word, every device, the devices no other row counts or
 * a row of the person's own (#353).
 */
const rowField = choiceField(
  'row',
  ROOM_ROWS.map(
    (row) =>
      [
        row,
        row === 'all'
          ? 'room.all_devices'
          : row === 'other'
            ? 'room-rows.other'
            : row === 'custom'
              ? 'room-editor.custom_row'
              : SETS[row][0],
      ] as const,
  ),
);

/** A row's name and icon, and what its tap, hold and double tap do (the room's opening where it says none). */
const ROW_OWN = [
  fieldRow(textField('name'), iconField()),
  actionFields({ tap: null, hold: 'none' }),
];
const rowColour = fieldRow(toneField(), accentField('color', { item: 'own' }));
/**
 * A row of the person's own (#353): what it counts — the entities it names, the room's devices of its domains (those
 * the room has offered, `choices`) and with its labels — and its tone and colour while one is on.
 */
const CUSTOM_ROW = [
  rowField,
  ROW_OWN[0]!,
  entitiesField('entities'),
  fieldRow(
    {
      name: 'domain',
      selector: { select: { multiple: true, custom_value: true, mode: 'dropdown', options: [] } },
    },
    { name: 'label', selector: { label: { multiple: true } } },
  ),
  rowColour,
  ROW_OWN[1]!,
];
const OTHER_ROW = [rowField, ROW_OWN[0]!, rowColour, ROW_OWN[1]!];
const SET_ROW = [rowField, ...ROW_OWN];

/**
 * The rows it draws, in order (#319): each one of the room's sets, every device, the devices no other row counts or a
 * row of the person's own (#353), with its own name and icon and what its tap, hold and double tap do — written back
 * as the card reads them, a row that says no more of itself as its word.
 */
const rowsList: RowsListSpec = {
  key: 'rows',
  idKey: 'row',
  title: 'editor.rows',
  keys: [
    'row',
    'name',
    'icon',
    'entities',
    'domain',
    'label',
    'tone',
    'color',
    'tap_action',
    'hold_action',
    'double_tap_action',
  ],
  picker: rowField,
  read: (raw) =>
    typeof raw === 'string'
      ? { row: raw }
      : typeof raw === 'object' && raw !== null
        ? { ...raw }
        : null,
  write: ({ row, ...own }) => {
    const kept = Object.fromEntries(
      Object.entries(own).filter(
        ([, value]) =>
          value !== undefined && value !== '' && !(Array.isArray(value) && !value.length),
      ),
    );
    return Object.keys(kept).length ? { row, ...kept } : String(row);
  },
  schema: CUSTOM_ROW,
  schemaOf: (item) =>
    item['row'] === 'custom' ? CUSTOM_ROW : item['row'] === 'other' ? OTHER_ROW : SET_ROW,
  computeLabel: (schema) =>
    schema.name === 'domain'
      ? editorWord('room-editor.domains')
      : schema.name === 'label'
        ? editorWord('room-editor.labels')
        : undefined,
  when: drawsRows,
};

/** What a quick action stands for: one of the room's sets, by its word, or an entity. */
const groupField = choiceField('group', [
  ...ROUND_GROUPS.map((group) => [group, SETS[group][0]] as const),
  ['entity', 'editor.entity'],
]);
/**
 * A gauge's style as its tile draws it (1.26, #257): the round and the style's marks on it, in a mid grey and its
 * tints — a picture reads no token, and this one reads on a light ground and on a dark one.
 */
const drawing = (marks: string): string =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" fill="none" stroke="#888" stroke-width="3"><circle cx="22" cy="22" r="22" fill="#888" fill-opacity=".16" stroke="none"/>${marks}</svg>`,
  )}`;
const WASH = 'fill="#888" fill-opacity=".3" stroke="none"';
/** A gauge's styles: each its word and what its tile draws on the round. */
const GAUGE_STYLES = [
  [
    'arc',
    'room-editor.gauge_arc',
    '<circle cx="22" cy="22" r="20.5" stroke-opacity=".3"/><path d="M22 1.5A20.5 20.5 0 1 1 2.5 28.3"/>',
  ],
  [
    'zero',
    'room-editor.gauge_zero_arc',
    '<path d="M7.5 36.5A20.5 20.5 0 1 1 36.5 36.5" stroke-opacity=".3"/><path d="M22 1.5A20.5 20.5 0 0 1 36.5 7.5M22 0v7"/>',
  ],
  [
    'sector',
    'room-editor.gauge_sector',
    `<path d="M22 22V0A22 22 0 0 1 42.9 28.8z" ${WASH}/><path d="M22 1.5A20.5 20.5 0 0 1 41.5 28.3"/>`,
  ],
  [
    'fill',
    'room-editor.gauge_fill',
    `<path d="M.4 26.4h43.2A22 22 0 0 1 .4 26.4z" ${WASH}/><path d="M42 26.4A20.5 20.5 0 0 1 2 26.4"/>`,
  ],
] as const;
/** A round's gauge: none, or one of its styles, each a tile with its drawing (Home Assistant's boxes, Fluvy's tiles). */
const gaugeField: HaFormSchemaItem = {
  name: 'gauge',
  selector: {
    select: {
      mode: 'box',
      options: ([['', 'option.none', ''], ...GAUGE_STYLES] as const).map(
        ([value, word, marks]) => ({
          value,
          label: editorWord(word),
          image: drawing(marks),
        }),
      ),
    },
  },
};
/** Whether a round names a gauge: what its range, its attribute, its decimals and its thresholds act on. */
const gauged = ({ gauge }: Readonly<Record<string, unknown>>): boolean =>
  typeof gauge === 'string' && gauge !== '';
/**
 * A gauge's own: its range (each end a figure, an entity or a template), an attribute read in its state's place and
 * its reading's decimals, and its thresholds.
 */
const GAUGE_OWN: readonly HaFormSchemaItem[] = [
  fieldRow(figureField('min'), figureField('max')),
  fieldRow(textField('attribute'), numberField('decimals', 0, 3)),
  thresholdsField(),
];
/** The words of a gauge's fields that are the rounds' own. */
export const GAUGE_LABELS = { attribute: 'room-editor.attribute' } as const;
/**
 * A gauge's fields where a round is edited in a list inside its item's form (a room's rounds, a thermostat's): its
 * style from a dropdown, its range, its attribute and its decimals; its thresholds are YAML's there.
 */
export const gaugeFlatFields = (): HaFormSchemaItem[] => [
  choiceField(
    'gauge',
    GAUGE_STYLES.map(([value, word]) => [value, word] as const),
  ),
  figureField('min'),
  figureField('max'),
  textField('attribute'),
  numberField('decimals', 0, 3),
];
/** A round's own colour, its state (empty: its card's say) and whether its tap asks first (#322). */
const ROUND_LOOK: readonly HaFormSchemaItem[] = [
  fieldRow(toneField(), accentField('color', { item: 'bulb' })),
  itemToggleField('show_state'),
  boolField('confirm'),
];
/** Its actions: a round turns on and off what switches, else opens. */
const ROUND_ACTIONS = actionFields({ tap: null });
/** An entity's round: the entity first, then its own name and icon, its look, its gauge and its actions. */
const ROUND_HEAD: readonly HaFormSchemaItem[] = [
  entityField(undefined, 'entity', false),
  nameIconFields(),
  ...ROUND_LOOK,
  boolField('show_action'),
  gaugeField,
];
/** …with what a gauge takes once one is chosen, and without. */
const ROUND_ITEM: readonly HaFormSchemaItem[] = [...ROUND_HEAD, ...GAUGE_OWN, ROUND_ACTIONS];
const ROUND_PLAIN: readonly HaFormSchemaItem[] = [...ROUND_HEAD, ROUND_ACTIONS];
/**
 * What a list's rounds may stand for besides an entity, each by its word (`group`): its picker, which names it, and the
 * form of a round of one.
 */
export interface RoundSets {
  readonly picker: HaFormSchemaItem;
  readonly form: readonly HaFormSchemaItem[];
}
/** A room's sets: a round of one has its own name and icon, its look and its actions; a set has no gauge. */
const ROOM_SETS: RoundSets = {
  picker: groupField,
  form: [groupField, fieldRow(textField('name'), iconField()), ...ROUND_LOOK, ROUND_ACTIONS],
};
/** What a round may carry, as `RoundSpec` declares it (a set's word beside them where it stands for a room's). */
const ROUND_KEYS: readonly string[] = [
  'entity',
  'name',
  'icon',
  'tone',
  'color',
  'show_state',
  'show_action',
  'confirm',
  'gauge',
  'min',
  'max',
  'attribute',
  'decimals',
  'thresholds',
  'tap_action',
  'hold_action',
  'double_tap_action',
];
const roundLabel = (schema: HaFormSchemaItem): string | undefined =>
  schema.name === 'group'
    ? editorWord('room-editor.group')
    : schema.name === 'show_action'
      ? editorWord('editor.show_state')
      : schema.name === 'show_state'
        ? editorWord('room-editor.show_state')
        : schema.name === 'confirm'
          ? editorWord('editor.confirm')
          : schema.name === 'attribute'
            ? editorWord(GAUGE_LABELS.attribute)
            : undefined;
/** Under a gauge once one is chosen: the range it needs. */
const roundHelper: NonNullable<RowsListSpec['computeHelper']> = (schema, _localize, item) =>
  schema.name === 'gauge' && item && gauged(item)
    ? editorWord('room-editor.gauge_help')
    : undefined;

/**
 * A list of rounds, one item form on every card that draws them (#224): an entity's round, its id and its own name,
 * icon, colour, state and actions; or, where the rounds stand for more than entities (`sets`: a room's sets, `true`;
 * a tile's own controls, 1.27), one of those by its word as well — one alone written as its word, an entity alone as
 * its id, an entity's kind never beside it.
 */
const fieldsFor = (item: Readonly<Record<string, unknown>>, fields: readonly HaFormSchemaItem[]) =>
  String(item['entity']).startsWith('climate.')
    ? fields
    : fields.filter((f) => f.name !== 'show_action');

export const roundsList = (
  key: string,
  title: MessageKey,
  when: RowsListSpec['when'],
  sets: RoundSets | boolean = false,
): RowsListSpec => {
  if (!sets)
    return {
      key,
      title,
      keys: ROUND_KEYS,
      schema: ROUND_ITEM,
      schemaOf: (item) => fieldsFor(item, gauged(item) ? ROUND_ITEM : ROUND_PLAIN),
      computeLabel: roundLabel,
      computeHelper: roundHelper,
      when,
    };
  const { picker, form } = sets === true ? ROOM_SETS : sets;
  const entityItem = [picker, ...ROUND_ITEM];
  const entityPlain = [picker, ...ROUND_PLAIN];
  return {
    key,
    idKey: 'group',
    also: ['entity'],
    title,
    keys: ['group', ...ROUND_KEYS],
    picker,
    computeLabel: roundLabel,
    computeHelper: roundHelper,
    read: (raw) => roundEntry(raw) as Record<string, unknown> | null,
    write: ({ group, entity, ...own }) => {
      const kept = Object.fromEntries(
        Object.entries(own).filter(([, value]) => value !== undefined && value !== ''),
      );
      const bare = !Object.keys(kept).length;
      if (group !== 'entity') return bare ? String(group) : { group, ...kept };
      if (typeof entity !== 'string' || !entity) return { group };
      return bare ? entity : { entity, ...kept };
    },
    schema: entityItem,
    schemaOf: (item) =>
      item['group'] !== 'entity' ? form : fieldsFor(item, gauged(item) ? entityItem : entityPlain),
    when,
  };
};

/**
 * A list of rounds inside an item's form (1.23, #230: a thermostat's own, after the one that opens it): Home
 * Assistant's list of objects, each an entity's round with its own name, icon, colour and actions, added and edited in
 * its dialog and dragged into order. The rows editor hands it items and writes them back as the card reads them, an
 * entity alone as its id.
 */
export const roundsField = (name = 'rounds'): HaFormSchemaItem => {
  const { computeLabel } = formLabels(GAUGE_LABELS);
  const fields = [
    entityField(undefined, 'entity'),
    textField('name'),
    iconField(),
    toneField(),
    accentField('color'),
    ...gaugeFlatFields(),
    actionField('tap_action'),
    actionField('hold_action'),
  ];
  return {
    name,
    selector: {
      object: {
        multiple: true,
        label_field: 'entity',
        description_field: 'name',
        fields: Object.fromEntries(
          fields.map((field) => [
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

/**
 * A room's tiles are a group's but for their look out of reach, which is the room's (they sit inside it), a large
 * tile's switch, and rounds or a number's − and + at their ends, which a tile two a row inside a card never holds
 * beside its name: they are compact, the tile itself the button — or, asked for a wall rocker, its switch at its end —
 * and may be its slider.
 */
const ownField = (key: string): boolean =>
  key !== 'unavailable' &&
  key !== 'show_switch' &&
  key !== 'quick_actions' &&
  key !== 'show_stepper';
const TILE_FIELDS = (tilesLists[0]?.schema ?? []).filter((field) => ownField(field.name));
/**
 * A tile's fields by what its entity is: one that switches has its switch's style and may ask first (D#342), a
 * thermostat what it is doing, one set to a level without a rocker its slider (1.27), one with a picture whether its
 * circle is it (#341) — one form an answer.
 */
const TILE_FORMS = new Map<string, readonly HaFormSchemaItem[]>();
const tileForm = (
  styled: boolean,
  asking: boolean,
  acting: boolean,
  sliding: boolean,
  pictured: boolean,
): readonly HaFormSchemaItem[] => {
  const key = `${styled}${asking}${acting}${sliding}${pictured}`;
  let form = TILE_FORMS.get(key);
  if (!form)
    TILE_FORMS.set(
      key,
      (form = TILE_FIELDS.filter(
        (field) =>
          (styled || field.name !== 'switch_style') &&
          (asking || field.name !== 'confirm') &&
          (acting || field.name !== 'show_action') &&
          (sliding || field.name !== 'slider') &&
          (pictured || field.name !== 'show_entity_picture'),
      )),
    );
  return form;
};

export const lists: readonly RowsListSpec[] = [
  {
    key: 'tiles',
    title: 'editor.tiles',
    keys: (tilesLists[0]?.keys ?? []).filter(ownField),
    schema: TILE_FIELDS,
    // a tile's own switch style, of an entity that switches; what it is doing, of a climate or a humidifier; its
    // slider, of an entity set to a level, where it has no rocker; its picture as its circle, of one that has one
    schemaOf: (item, card, hass) => {
      const entity = item['entity'];
      const styled = switches(entity);
      const rocker = styled && (item['switch_style'] ?? card?.['switch_style']) === 'rocker';
      return tileForm(
        styled,
        asksFirst(entity),
        acts(entity),
        !rocker && ruled(resolveEntity(hass, String(entity ?? ''))),
        item['show_entity_picture'] !== undefined || pictures(entity, hass),
      );
    },
    when: drawsTiles,
  },
  roundsList('quick_actions', 'room-editor.quick_actions', drawsQuick, true),
  readoutsList,
  rowsList,
];

/**
 * What a room's `include` and `exclude` offer (#95), each with its words: its entities, its devices and its domains,
 * any other entry typed (an entity elsewhere, a pattern of ids).
 */
function roomEntries(config: Readonly<Record<string, unknown>>, hass?: HomeAssistant) {
  const area = String(config['area'] ?? '');
  if (!hass?.states || !area) return [];
  const ids = areaEntities(hass, area);
  const devices = [...new Set(ids.map((id) => hass.entities?.[id]?.device_id ?? ''))].filter(
    (device) => hass.devices?.[device],
  );
  return [
    ...ids.map((id) => ({ value: id, label: `${resolveEntity(hass, id).name} (${id})` })),
    ...devices.map((device) => ({
      value: device,
      label: deviceNameOf(hass.devices?.[device]) ?? device,
    })),
    ...[...new Set(ids.map((id) => id.slice(0, id.indexOf('.'))))].map((domain) => ({
      value: domain,
      label: domain,
    })),
  ];
}

/**
 * A tile's `since` offers the house's timestamp sensors, as the tiles card's do; `include`, `exclude` the room's own;
 * a row of the person's own (#353) the domains of its devices.
 */
export const choices: EditorChoices = (config, hass) => {
  const entries = roomEntries(config, hass);
  const area = String(config['area'] ?? '');
  const devices =
    hass?.states && area ? areaContents(hass, area, config as RoomCardConfig).devices : [];
  return {
    ...sinceChoices(config, hass),
    include: entries,
    exclude: entries,
    domain: [...new Set(devices.map(domainOf))].sort().map((value) => ({ value, label: value })),
  };
};

/** A room's `include` or `exclude`: its entities, devices and domains to choose, or a pattern typed (#95). */
const entriesField = (name: 'include' | 'exclude'): HaFormSchemaItem => ({
  name,
  selector: { select: { multiple: true, custom_value: true, mode: 'dropdown', options: [] } },
  helper: 'room-editor.entries_help',
});

/**
 * What the editor shows where the config says nothing: what the card does then — its variant, the readings it found
 * and its quick actions (its lights, then its blinds, where it has them), in the room as its `include` and `exclude`
 * say.
 */
export const defaults: EditorDefaults = (config, hass) => {
  const area = hass?.areas?.[String(config['area'] ?? '')];
  const found =
    hass && area ? areaContents(hass, area.area_id, config as RoomCardConfig) : undefined;
  const devices = found?.devices ?? [];
  const lights = roomLights(config as RoomCardConfig, devices);
  return {
    variant: config['picture'] || area?.picture ? 'photo' : 'tile',
    show_name: false,
    controls: 'rows',
    // its four, those it holds
    rows: heldRows(hass, config as RoomCardConfig, devices, DEFAULT_ROWS),
    name_position: 'bottom',
    name_lines: '1',
    switch_style: 'toggle',
    slider: false,
    line_readouts: 'first',
    readouts_layout: 'line',
    show_count: true,
    show_climate: true,
    readout_style: 'row',
    readout_labels: 'auto',
    show_quick_actions: true,
    show_quick_states: false,
    quick_state_position: 'under',
    picture_fit: 'contain',
    square_style: hasPicture(config, hass) ? 'picture' : 'icon',
    show_second_readout: false,
    quick_align: 'columns',
    show_divider: true,
    show_arrow: true,
    show_action: false,
    quick_actions: defaultGroups({ hass, devices, lights }),
    vacuum: robotOf(hass),
    lights,
    lamp_switches: false,
    tint: 'on',
    light_colors: lightDefaults().colors,
    light_whites: 'temperature',
    temperature_entity: found?.climate.temperature,
    humidity_entity: found?.climate.humidity,
  };
};

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      areaField(),
      fieldRow(textField('name'), iconField()),
      fieldRow(
        choiceField('variant', [
          ['photo', 'option.photo'],
          ['tile', 'option.tile'],
          ['row', 'option.row'],
          ['readouts', 'editor.readouts'],
          ['square', 'option.square'],
        ]),
        onlyWhen(drawsControls, selectField('controls', ['rows', 'tiles', 'none'])),
      ),
      headSection(
        // the readouts alone: the room's name over them (#292), and its icon beside it where they show it
        onlyWhen(
          isStrip,
          fieldRow(
            boolField('show_name'),
            onlyWhen((form) => form['show_name'] === true, showIconField()),
          ),
        ),
        // the room's icon; where the photo carries the name (#159): at its foot beside the quick actions, or at its top
        onlyWhen(
          (form) => !isStrip(form) && !isSquare(form),
          fieldRow(
            showIconField(),
            onlyWhen(
              isPhoto,
              choiceField('name_position', [
                ['bottom', 'room-editor.bottom'],
                ['top', 'room-editor.top'],
              ]),
            ),
          ),
        ),
        // the square's look (#343): its picture's or its icon's; its icon, or nothing; its picture shown whole or
        // filling its corner, where it has one
        onlyWhen(
          isSquare,
          fieldRow(
            choiceField('square_style', [
              ['picture', 'editor.picture'],
              ['icon', 'option.icon'],
            ]),
            showIconField(),
          ),
        ),
        onlyWhen(pictured, selectField('picture_fit', ['contain', 'cover'])),
        // a picture is the photo's and the square's picture look's alone (the default where the room has one)
        fieldRow(
          onlyWhen(
            (form, hass) => isPhoto(form) || squarePicture(form, hass),
            textField('picture'),
          ),
          textField('path'),
        ),
      ),
      showsSection(
        // the readouts the room shows where it lists none, and its line's
        onlyWhen(
          (form) => !listsReadouts(form),
          fieldRow(boolField('show_climate'), boolField('show_count')),
        ),
        // the readouts its row says, edited item by item (the rows editor takes the list out of the form), and how a
        // sensor of a device among them that says no name is named, drawn over them; the rows it draws, and in what
        // order (#319)
        { name: 'readouts', selector: { object: {} } },
        { name: 'rows', selector: { object: {} } },
        onlyWhen(holdsDevice('readouts'), namesField()),
        // the square's second readout, small after its first (#343)
        onlyWhen(isSquare, boolField('show_second_readout')),
        // the photo's readouts: on one row or wrapped (words alone wrap; the readouts alone keep one row), and what
        // stands over their figures
        fieldRow(
          onlyWhen(
            (form) => isPhoto(form) && drawsReadouts(form) && keepsWords(form),
            choiceField('readout_style', [
              ['row', 'room-editor.one_row'],
              ['wrap', 'room-editor.several_rows'],
            ]),
          ),
          onlyWhen(
            drawsReadouts,
            choiceField('readout_labels', [
              ['auto', 'option.auto'],
              ['words', 'room-editor.words'],
              ['icons', 'room-editor.icons'],
              ['none', 'option.none'],
            ]),
          ),
        ),
        fieldRow(
          onlyWhen((form) => !isStrip(form), boolField('show_quick_actions')),
          onlyWhen(drawsArrows, boolField('show_arrow')),
        ),
        // the square's quick actions in their line's columns or across it, and the hairline over them (#343)
        fieldRow(
          onlyWhen(
            squaresQuick,
            choiceField('quick_align', [
              ['columns', 'room-editor.in_columns'],
              ['across', 'room-editor.across'],
            ]),
          ),
          onlyWhen(squaresQuick, boolField('show_divider')),
        ),
        // what the quick actions say of their state, and where (#205)
        ...quickStateFields(drawsQuick),
        // the list is edited item by item (the rows editor takes the field out of the form); the robot its robot's
        // round sends to clean the room (#322), those that say they clean by area
        { name: 'quick_actions', selector: { object: {} } },
        onlyWhen(drawsRobot, robotField()),
        // its tiles' names' lines, and the row's (a compact tile); its tiles' switches as wall rockers, each at its
        // tile's end
        fieldRow(
          onlyWhen((form) => drawsTiles(form) || form['variant'] === 'row', nameLinesField()),
          onlyWhen(drawsTiles, switchStyleField()),
        ),
        // its climate row and its thermostats' tiles say what they are doing, where they said their mode; its tiles
        // are their own sliders (1.27, Discussion #262)
        fieldRow(
          onlyWhen(holdsThermostat, showActionField()),
          onlyWhen(drawsTiles, boolField('slider')),
        ),
        // its tiles' readouts: at a tile's end, and on its line the first, or every one, where a tile has two or more
        fieldRow(
          onlyWhen(
            (form) => drawsTiles(form) && endsReadouts('compact', mostReadouts(form, 'tiles')),
            readoutsLayoutField(),
          ),
          onlyWhen(
            (form) =>
              drawsTiles(form) &&
              joinsReadouts('compact', mostReadouts(form, 'tiles'), form['readouts_layout']),
            lineReadoutsField(),
          ),
        ),
      ),
      // what the room counts and reads its climate from: its lights (the lights its row, its lights' round and its
      // lights' readout count and switch), with a lamp on a plug among them, or, where it lists none, the room's lamps
      // on plugs among them by their names (#219); its readings' sensors; what else it counts, and what it leaves out
      sectionField('editor.entities', [
        onlyWhen(countsLights, {
          ...entitiesField('lights', ['light', 'switch']),
          helper: 'room-editor.lights_help',
        }),
        onlyWhen((form) => countsLights(form) && !listed(form, 'lights').length, {
          ...boolField('lamp_switches'),
          helper: 'editor.lamp_switches_help',
        }),
        fieldRow(
          readingField('temperature', 'climate'),
          readingField('humidity', 'climate', 'humidifier'),
        ),
        entriesField('include'),
        entriesField('exclude'),
      ]),
      // its colours, its tiles' colour at rest and its lights' own
      appearanceSection(
        ...colourFields({ degrees: 'named' }),
        onlyWhen(drawsTiles, tintField()),
        onlyWhen(drawsLights, lightColourFields()),
      ),
      // where the room opens, where none is chosen
      actionFields({ icon: true, tap: null }),
    ],
    ...formLabels({
      temperature_entity: 'editor.temperature_entity',
      humidity_entity: 'editor.humidity_entity',
      show_quick_actions: 'room-editor.show_quick_actions',
      show_quick_states: 'room-editor.show_quick_states',
      quick_state_position: 'room-editor.quick_state_position',
      quick_align: 'room-editor.quick_align',
      show_divider: 'editor.divider',
      show_second_readout: 'room-editor.second_readout',
      picture_fit: 'editor.fit_mode',
      square_style: 'room-editor.square_style',
      show_arrow: 'room-editor.show_arrow',
      name_position: 'room-editor.name_position',
      readout_style: 'room-editor.readout_style',
      readout_labels: 'room-editor.readout_labels',
      quick_actions: 'room-editor.quick_actions',
      vacuum: 'cards.vacuum',
      slider: 'cards.slider',
      lights: 'room.lights',
      lamp_switches: 'editor.lamp_switches',
      include: 'room-editor.include',
      exclude: 'room-editor.exclude',
    }),
  };
}
