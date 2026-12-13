import {
  resolveEntity,
  type HaFormSchemaItem,
  type LovelaceConfigForm,
  type MessageKey,
} from '@fluvy/core';
import { BADGE_BASE } from '../shared/base.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  currentEntityFields,
  editorWord,
  entitiesField,
  entityField,
  fieldRow,
  formLabels,
  headFields,
  headSection,
  nameIconFields,
  numberFields,
  onlyWhen,
  orderedField,
  ownTextField,
  rowsFields,
  rowsList,
  sectionField,
  selectField,
  sheetDialDefault,
  showsSection,
  stateLabels,
  stateTintFields,
  TEMPERATURE_BASE,
  textField,
  toneField,
  unitChoicesOf,
  whenOffField,
} from '../shared/form.js';
import type { EditorChoices, EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { configKeys } from '../shared/config.js';
import {
  PART_WORDS,
  PARTS_LABELS,
  buttonsList,
  partsEditor,
  quickFields,
  quickList,
} from '../shared/parts-editor.js';
import { STATE_TINT_KEYS } from '../shared/state-tint.js';
import { THERMOSTAT_SECTIONS, thermostatSections } from '../climate-family.js';
import { batteryLevel, valveOf, windowBy } from './readings.js';
import {
  defaultModes,
  MODE_ORDER,
  modeLabel,
  modeOrder,
  type ThermostatCardConfig,
} from './thermostat-card.js';

/** The thermostat card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

export const base = [...BADGE_BASE, ...TEMPERATURE_BASE];

/**
 * What a thermostat says it is doing, as Home Assistant writes a climate's and a humidifier's actions: what the editor
 * offers a colour for (a mode's, by its state, is the YAML's to say).
 */
const STATES = ['heating', 'cooling', 'drying', 'fan', 'humidifying', 'idle', 'off'];

/** A sensor a picker may show: what was found, where it is an entity of its own and no climate's attribute. */
const picked = (entity: string | undefined): string | undefined =>
  entity && !entity.startsWith('climate.') ? entity : undefined;

/** The card's parts in an order of its own (#284), each by its word. */
const parts = partsEditor(THERMOSTAT_SECTIONS, thermostatSections, {
  head: PART_WORDS.head,
  target: 'climate.target',
  readouts: 'editor.readouts',
  modes: 'climate.mode',
  presets: 'editor.device_presets',
  fan: 'climate.fan',
  rows: PART_WORDS.rows,
  buttons: PART_WORDS.buttons,
  quick_actions: PART_WORDS.quick_actions,
});

/**
 * What the editor shows where the config says nothing; the modes as the card draws them, in its order, and in the
 * pickers of what it is asked to read (the valve, the window, the battery) the sensor it found for each.
 */
export const defaults: EditorDefaults = (config, hass) => {
  const entity = config['entity'];
  const view = resolveEntity(hass, typeof entity === 'string' ? entity : undefined);
  const modes = defaultModes(view.domain === 'climate', modeOrder(view));
  const ask: ThermostatCardConfig = config;
  const found = {
    valve_entity: picked(valveOf(hass, view, ask)?.entity),
    // the window's, where the config lists none of its own (#354)
    window_entity: ask.window_entities?.length
      ? undefined
      : picked(windowBy(hass, view, ask)?.entity),
    battery_entity: picked(batteryLevel(hass, view, ask)?.entity),
  };
  return {
    variant: 'dial',
    focus: 'target',
    show_stepper: true,
    show_current: true,
    show_modes: true,
    modes_style: 'tiles',
    preset_style: 'full',
    fan_style: 'full',
    show_presets: true,
    show_fan: true,
    when_off: 'all',
    show_valve: false,
    show_window: false,
    show_battery: false,
    show_rows: true,
    sheet_dial: sheetDialDefault('climate'),
    sections: parts.standing(config),
    show_quick_states: false,
    quick_state_position: 'under',
    ...(modes.length ? { modes } : {}),
    ...Object.fromEntries(Object.entries(found).filter(([, id]) => id)),
  };
};

/**
 * The modes the editor offers are the entity's own, worded as the card words them; the list of parts holds the ones
 * the card can draw for its config.
 */
export const choices: EditorChoices = (config, hass) => {
  const entity = config['entity'];
  const view = resolveEntity(hass, typeof entity === 'string' ? entity : undefined);
  const modes = modeOrder(view);
  return {
    sections: parts.choices(config),
    ...(modes.length
      ? { modes: modes.map((value) => ({ value, label: modeLabel(hass, view, value) })) }
      : {}),
  };
};

export const keys = configKeys<ThermostatCardConfig>()([
  'subtitle',
  'image',
  'show_presets',
  'show_fan',
  'variant',
  'show_stepper',
  'show_current',
  'show_modes',
  'modes',
  'modes_style',
  'preset_style',
  'fan_style',
  'when_off',
  'focus',
  'readouts',
  'state_entity',
  'show_valve',
  'valve_entity',
  'valve_attribute',
  'show_window',
  'window_entity',
  'window_entities',
  'show_battery',
  'battery_entity',
  'humidity_entity',
  'current_entity',
  'sheet_dial',
  ...STATE_TINT_KEYS,
  'rows',
  'show_rows',
  'max_rows',
  'sections',
  'buttons',
  'quick_actions',
  'show_quick_states',
  'quick_state_position',
]);

type Data = Readonly<Record<string, unknown>>;

/** The layout has a value row, which may make the room its large figure (`focus`): the dial draws both already. */
const valueRow = (data: Data): boolean =>
  data['variant'] === 'compact' || data['variant'] === 'ruler';
/** The room's reading is said beside the target: in the dial, and in a row whose figure is the target. */
const saysNow = (data: Data): boolean => !valueRow(data) || data['focus'] !== 'current';

/** What a reading under the value may be (#215): a sensor's figure, or a binary sensor's word. */
const READING_DOMAINS = ['sensor', 'binary_sensor'];

/**
 * The readings under the value, item by item (#215): each a sensor, with a name and an icon of its own, the tone its
 * figure is said in, the unit and the decimals it reads in (the units its own class converts to), and what it answers.
 */
export const lists: readonly RowsListSpec[] = [
  {
    key: 'readouts',
    title: 'editor.readouts',
    domains: READING_DOMAINS,
    keys: [
      'entity',
      'name',
      'icon',
      'tone',
      'unit',
      'decimals',
      'tap_action',
      'hold_action',
      'double_tap_action',
    ],
    schema: [
      entityField(READING_DOMAINS),
      nameIconFields(),
      toneField(),
      numberFields(),
      actionFields(),
    ],
    choices: unitChoicesOf,
  },
  // the rows it lists under its own (#262), the keys and the quick actions (#284)
  rowsList(),
  buttonsList(),
  quickList(),
];

/** The card says what the thermostat is doing (its badge, `show_badge`): what the word's own options act on. */
const said = (data: Data): boolean => data['show_badge'] !== false;
/** …and it is a climate: a valve and a window are a radiator's, the room's humidity a room's. */
const climate = (data: Data): boolean => String(data['entity']).startsWith('climate.');

/** A sensor's picker that shows what was found where none is named, the word under it saying so. */
const foundField = (name: string, ...domains: string[]): HaFormSchemaItem => ({
  ...entityField(domains, name, false),
  helper: 'editor.found_helper',
});

/**
 * What the thermostat is doing (#185), folded: what may be said with the word (its badge's switch is the head's,
 * `show_badge`), each off until asked — the action from another entity, the valve's opening and an open window (a
 * climate's), a low battery and the room's humidity from another sensor. A sensor left empty is found, and its picker
 * shows which.
 */
const doingFields = (): HaFormSchemaItem =>
  sectionField('editor.doing', [
    onlyWhen(said, {
      ...entityField(['sensor', 'binary_sensor', 'switch', 'input_boolean'], 'state_entity', false),
      helper: 'editor.state_entity_helper',
    }),
    onlyWhen(
      (data) => said(data) && climate(data),
      fieldRow(boolField('show_valve'), foundField('valve_entity', 'sensor', 'number')),
    ),
    // an attribute of the climate's own, where no sensor is named
    onlyWhen(
      (data) => said(data) && climate(data) && !data['valve_entity'],
      textField('valve_attribute'),
    ),
    onlyWhen(
      (data) => said(data) && climate(data),
      fieldRow(boolField('show_window'), foundField('window_entity', 'binary_sensor')),
    ),
    // more windows and doors by it, open while any is (#354)
    onlyWhen(
      (data) => said(data) && climate(data),
      entitiesField('window_entities', ['binary_sensor']),
    ),
    fieldRow(boolField('show_battery'), foundField('battery_entity', 'sensor')),
    onlyWhen(climate, {
      name: 'humidity_entity',
      selector: { entity: { filter: [{ domain: 'sensor', device_class: 'humidity' }] } },
    }),
  ]);

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entityField(['climate', 'water_heater', 'humidifier']),
      nameIconFields(),
      // its layout, and the figure its value row makes large (the dial draws both)
      fieldRow(
        selectField('variant', ['dial', 'compact', 'ruler']),
        onlyWhen(
          valueRow,
          selectField('focus', ['target', 'current'], { words: { current: 'room' } }),
        ),
      ),
      headSection(
        headFields({ badge: true }),
        ownTextField('subtitle'),
        // the person's own picture in the circle's place: an address, or an entity whose picture it is
        textField('image'),
      ),
      showsSection(
        // the card's parts in an order of its own (#284): the ones it can draw, dragged into order, the rest left out
        parts.field,
        // the room's reading beside the target, and the sensor it is read from where the thermostat's own is wrong
        // or missing (#306)
        fieldRow(boolField('show_stepper'), onlyWhen(saysNow, boolField('show_current'))),
        ...currentEntityFields(),
        // the readings under the value, edited item by item (the rows editor takes the list out of the form)
        entitiesField('readouts', READING_DOMAINS),
        fieldRow(
          parts.partSwitch('show_modes'),
          selectField('modes_style', ['tiles', 'chips', 'full', 'icons']),
        ),
        // a climate's seven until the entity is known: then its own (`choices`), dragged into the order they show in
        orderedField(
          'modes',
          MODE_ORDER.map((value) => ({
            value,
            label: editorWord(`climate.mode.${value}` as MessageKey),
          })),
        ),
        fieldRow(parts.partSwitch('show_presets'), selectField('preset_style', ['full', 'chips'])),
        fieldRow(parts.partSwitch('show_fan'), selectField('fan_style', ['full', 'chips'])),
        whenOffField(),
        ...rowsFields(undefined, parts.partSwitch('show_rows')),
        // what the quick actions say of their state, and where (#284, as a room's)
        ...quickFields(),
      ),
      doingFields(),
      appearanceSection(...colourFields({ degrees: 'named' }), ...stateTintFields(STATES)),
      actionFields({ icon: true, dial: () => true }),
    ],
    ...stateLabels(
      formLabels({
        ...PARTS_LABELS,
        modes: 'editor.modes',
        modes_style: 'editor.modes_style',
        preset_style: 'editor.preset_style',
        show_fan: 'climate.fan',
        fan_style: 'editor.fan_style',
        show_battery: 'editor.show_low_battery',
        battery_entity: 'vacuum.battery',
        window_entities: 'openings.title_short',
      }),
      STATES,
      'climate.hvac_action',
      'humidifier.action',
    ),
  };
}
