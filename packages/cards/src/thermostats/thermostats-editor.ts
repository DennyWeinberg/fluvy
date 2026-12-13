import type { HaFormSchemaItem, LovelaceConfigForm } from '@fluvy/core';
import { roundsField } from '../room/room-editor.js';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  accentField,
  actionFields,
  appearanceSection,
  areaField,
  boolField,
  choiceField,
  colourFields,
  currentEntityField,
  humidifies,
  editorWord,
  entitiesField,
  entityField,
  fieldRow,
  formLabels,
  headFields,
  headSection,
  iconField,
  itemToggleField,
  listed,
  nameIconFields,
  numberField,
  onlyWhen,
  orderedField,
  showsSection,
  TEMPERATURE_BASE,
  textField,
  toneField,
} from '../shared/form.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { hasHead } from '../thermostats-family.js';
import {
  HOUSE_ACTIONS,
  THERMOSTATS_CONTROLS,
  THERMOSTATS_VARIANTS,
  type ThermostatsCardConfig,
} from './thermostats-card.js';

/** The Thermostats card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

type Data = Readonly<Record<string, unknown>>;

/** The card draws a head: a title, the count or the average. */
const headed = (data: Data): boolean => hasHead({ type: '', ...data });
/** …its thermostats as rows, where a row's control and its round act (a tile has neither). */
const inRows = (data: Data): boolean => data['variant'] !== 'tiles';
/** …its own list of none: the area's or the house's, where its area acts. */
const unlisted = (data: Data): boolean => !listed(data, 'thermostats', 'entities').length;

/**
 * A card of thermostats has no entity of its own: its icon, tone and colour are the head's, and a row's where it says
 * none.
 */
export const base: readonly BaseKey[] = [
  'names',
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

export const keys = configKeys<ThermostatsCardConfig>()([
  'title',
  'show_count',
  'show_average',
  'thermostats',
  'area',
  'variant',
  'control',
  'show_round',
  'house_actions',
  'max_rows',
  'show_head',
  'show_window',
]);

/**
 * The thermostats, each a climate, a water heater or a humidifier with its own name, icon, colour, rounds and
 * actions.
 */
/** What a thermostat is, as its fields differ: a water heater, a humidifier, a climate. */
type Kind = 0 | 1 | 2;
const kindOf = (entity: unknown): Kind =>
  humidifies(entity) ? 1 : String(entity).startsWith('climate.') ? 2 : 0;

/**
 * A thermostat's own fields: the sensor its room is read from (#306) of its kind — a humidifier's a humidity's, any
 * other's a temperature's — its window a climate's alone (#354: the card's switch, its sensor and more, as a
 * Thermostat card's), and its rounds only where it is a row (tiles draw none); one array per answer.
 */
const thermostatFields = (kind: Kind, tiles: boolean): readonly HaFormSchemaItem[] =>
  [
    entityField(['climate', 'water_heater', 'humidifier']),
    nameIconFields(),
    currentEntityField(kind === 1),
    ...(kind === 2
      ? [
          fieldRow(
            itemToggleField('show_window'),
            entityField(['binary_sensor'], 'window_entity', false),
          ),
          entitiesField('window_entities', ['binary_sensor']),
        ]
      : []),
    fieldRow(toneField(), accentField('color', { item: 'card' })),
    roundsField(),
    actionFields(),
  ].filter((field) => !tiles || field.name !== 'rounds');
const THERMOSTAT_FIELDS = ([0, 1, 2] as const).map((kind) =>
  [false, true].map((tiles) => thermostatFields(kind, tiles)),
);

export const lists: readonly RowsListSpec[] = [
  {
    key: 'thermostats',
    title: 'thermostats.title',
    domains: ['climate', 'water_heater', 'humidifier'],
    // how the thermostats that say no name are named stands over them
    fields: ['names'],
    keys: [
      'entity',
      'name',
      'icon',
      'current_entity',
      'show_window',
      'window_entity',
      'window_entities',
      'tone',
      'color',
      'rounds',
      'tap_action',
      'hold_action',
      'double_tap_action',
    ],
    schema: thermostatFields(2, false),
    schemaOf: (item, card) =>
      THERMOSTAT_FIELDS[kindOf(item['entity'])]![Number(card?.['variant'] === 'tiles')]!,
    computeLabel: (schema) =>
      schema.name === 'rounds'
        ? editorWord('thermostats.rounds')
        : schema.name === 'window_entities'
          ? editorWord('openings.title_short')
          : undefined,
  },
];

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({
  show_head: true,
  names: 'area',
  variant: 'rows',
  control: 'none',
  show_round: true,
  show_count: false,
  show_average: false,
  show_window: true,
});

export function getConfigForm(): LovelaceConfigForm {
  const area: HaFormSchemaItem = { ...areaField(), required: false };
  return {
    schema: [
      // where its thermostats are found while it lists none: an area, else the house
      onlyWhen(unlisted, area),
      fieldRow(textField('title'), iconField()),
      fieldRow(
        choiceField(
          'variant',
          THERMOSTATS_VARIANTS.map((variant) => [variant, `option.${variant}`] as const),
        ),
        // what a row ends in: the room's temperature, or the target between − and +
        onlyWhen(
          inRows,
          choiceField(
            'control',
            THERMOSTATS_CONTROLS.map(
              (control) =>
                [control, control === 'none' ? 'thermostats.room' : 'thermostats.stepper'] as const,
            ),
          ),
        ),
      ),
      // the count and the average, which draw a head as a title does
      headSection(
        fieldRow(boolField('show_count'), boolField('show_average')),
        onlyWhen(headed, headFields({ head: true })),
      ),
      showsSection(
        // the round to each one's details, and the thermostats before the rest folds away (#290)
        fieldRow(onlyWhen(inRows, boolField('show_round')), numberField('max_rows', 1)),
        // each one's window, where it says nothing of its own (#354)
        boolField('show_window'),
        // All off and the presets for every thermostat, in the order chosen
        orderedField(
          'house_actions',
          HOUSE_ACTIONS.map((action) => ({
            value: action,
            label: editorWord(action === 'all_off' ? 'thermostats.all_off' : 'thermostats.presets'),
          })),
        ),
        // the list is edited row by row (the rows editor takes the field out of the form)
        { name: 'thermostats', selector: { object: {} } },
        // by its room first: a list of thermostats is a list of rooms
        {
          ...choiceField('names', [
            ['area', 'thermostats.names_area'],
            ['full', 'editor.names_full'],
            ['entity', 'editor.names_entity'],
            ['device', 'editor.names_device'],
          ]),
          helper: 'editor.names_helper',
        },
      ),
      appearanceSection(...colourFields({ degrees: 'always' })),
      // the head's taps, where there is one: each row answers its own
      onlyWhen(headed, actionFields({ icon: true, many: true })),
    ],
    ...formLabels({
      show_count: 'thermostats.show_count',
      show_average: 'thermostats.show_average',
      control: 'thermostats.control',
      show_round: 'thermostats.show_round',
      house_actions: 'thermostats.house_actions',
      thermostats: 'thermostats.title',
    }),
  };
}
