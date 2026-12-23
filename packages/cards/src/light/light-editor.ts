import {
  lightDefaults,
  type HaFormSchemaItem,
  type HomeAssistant,
  type LovelaceConfigForm,
  type MessageKey,
} from '@fluvy/core';
import { HEAD_BASE, SLIDER_BASE } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  choiceField,
  colourFields,
  editorLanguage,
  editorWord,
  entityField,
  fieldRow,
  formLabels,
  headFields,
  headSection,
  nameIconFields,
  notCompact,
  onlyWhen,
  rowsFields,
  rowsList,
  selectField,
  sheetDialDefault,
  showsSection,
  sliderFields,
  textField,
  tintField,
} from '../shared/form.js';
import { COLOURED, dims } from '../shared/light.js';
import { haWord, pretty } from '../shared/mode-words.js';
import {
  PART_WORDS,
  PARTS_LABELS,
  buttonsList,
  partsEditor,
  quickFields,
  quickList,
} from '../shared/parts-editor.js';
import type { EditorChoices, EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import {
  CUSTOM,
  defaultSwatches,
  SWATCH_WORDS,
  swatchEntry,
  swatchItem,
  TEMPERATURE,
} from './swatches.js';
import {
  LIGHT_SECTIONS,
  lightSections,
  type LightCardConfig,
  type LightSection,
  type TintStrength,
} from './light-card.js';

/** The light card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const STRENGTHS: readonly TintStrength[] = ['soft', 'brightness', 'full', 'full_brightness'];

/** The card's parts in an order of its own (#284), each by its word. */
const parts = partsEditor(LIGHT_SECTIONS, lightSections, {
  head: PART_WORDS.head,
  brightness: 'light.brightness',
  color: 'light.color',
  colors: 'editor.colors',
  effects: 'editor.effects',
  rows: PART_WORDS.rows,
  buttons: PART_WORDS.buttons,
  quick_actions: PART_WORDS.quick_actions,
});

/** A row's fields in one language: the select and the name on one line, the well under them while the row is Custom. */
interface SwatchFields {
  readonly color: HaFormSchemaItem;
  readonly word: readonly HaFormSchemaItem[];
  readonly custom: readonly HaFormSchemaItem[];
  readonly temperature: readonly HaFormSchemaItem[];
  /** Every field a row may show: the list's whole form. */
  readonly all: readonly HaFormSchemaItem[];
}
/**
 * The editor's `when`s, from what the bulb does as the house reports it (`modesOf`; an entity the house has not
 * described is a colour bulb, so every option shows): the dimmer's options while it dims, the temperature's with a
 * white, the colours' with a colour.
 */
type BulbWhen = NonNullable<HaFormSchemaItem['when']>;

/**
 * The quick colour a row of the editor is: the words, the picker, Colour temperature — a white of your own, set on the
 * ruler the row then shows (D#312) — or Custom colour — one of your own, picked in the well the row then shows (Home
 * Assistant's select with a typed value says the value, not the word, so none is typed here: a name or a hex still
 * reads from YAML). Worded when the editor first asks, in its language: a select worded as its module lands could say
 * its raw values ("warm", "custom") in a house whose catalogue had not yet.
 */
const swatchSelect = (): HaFormSchemaItem => ({
  name: 'color',
  selector: {
    select: {
      mode: 'dropdown',
      options: [
        ...SWATCH_WORDS.map((value) => ({
          value,
          label: editorWord(
            (value === 'warm' || value === 'cool'
              ? `light.${value}`
              : `option.${value}`) as MessageKey,
          ),
        })),
        { value: TEMPERATURE, label: editorWord('light.temperature') },
        { value: CUSTOM, label: editorWord('option.custom') },
      ],
    },
  },
});

/** A Custom row's well: Home Assistant's own colour selector, `[r, g, b]`. */
const RGB_FIELD: HaFormSchemaItem = { name: 'rgb', selector: { color_rgb: {} } };

/** A Colour temperature row's ruler: Home Assistant's own, in kelvin, over a bulb's usual range (each kept to its own). */
const KELVIN_FIELD: HaFormSchemaItem = {
  name: 'kelvin',
  selector: { color_temp: { unit: 'kelvin', min: 2000, max: 6500 } },
};

const fieldsByLanguage = new Map<string, SwatchFields>();

/** The row's fields for the editor's language, built once per language: the same arrays for the same answer. */
const swatchFieldsFor = (): SwatchFields => {
  const { language } = editorLanguage();
  let fields = fieldsByLanguage.get(language);
  if (!fields) {
    const color = swatchSelect();
    const word: readonly HaFormSchemaItem[] = [fieldRow(color, textField('name'))];
    fields = {
      color,
      word,
      custom: [...word, RGB_FIELD],
      temperature: [...word, KELVIN_FIELD],
      all: [...word, RGB_FIELD, KELVIN_FIELD],
    };
    fieldsByLanguage.set(language, fields);
  }
  return fields;
};

/**
 * The fields a row shows: the well only while the row is Custom, the temperature's ruler only while it is Colour
 * temperature; the same array for the same answer.
 */
const swatchFields = (item: Readonly<Record<string, unknown>>): readonly HaFormSchemaItem[] =>
  item['color'] === CUSTOM
    ? swatchFieldsFor().custom
    : item['color'] === TEMPERATURE
      ? swatchFieldsFor().temperature
      : swatchFieldsFor().word;

/** The colour modes a config's bulb supports, as the house reports them; none where the editor has no house yet. */
const modesOf = (
  config: Readonly<Record<string, unknown>>,
  hass: { states: Record<string, { attributes: Record<string, unknown> }> } | undefined,
): readonly string[] => {
  const entity = config['entity'];
  const modes =
    typeof entity === 'string'
      ? hass?.states[entity]?.attributes['supported_color_modes']
      : undefined;
  return Array.isArray(modes) ? modes.filter((m): m is string => typeof m === 'string') : [];
};

const bulbDims: BulbWhen = (config, hass) => dims(modesOf(config, hass));

const bulbWarms: BulbWhen = (config, hass) => {
  const modes = modesOf(config, hass);
  return !modes.length || modes.includes('color_temp');
};

const bulbColours: BulbWhen = (config, hass) => {
  const modes = modesOf(config, hass);
  return !modes.length || modes.some((mode) => COLOURED.has(mode));
};

/** The effects a config's light lists (D#312), as the house reports them; none for one without effects, or no house. */
const effectsOf = (
  config: Readonly<Record<string, unknown>>,
  hass: HomeAssistant | undefined,
): readonly string[] => {
  const state = hass?.states[String(config['entity'])];
  const listed: unknown = state?.attributes['effect_list'];
  return Number(state?.attributes['supported_features'] ?? 0) & 4 && Array.isArray(listed)
    ? listed.filter((effect): effect is string => typeof effect === 'string')
    : [];
};

/** Whether the light has effects to offer: some it lists, or a light the house has not described. */
const bulbEffects: BulbWhen = (config, hass) =>
  !hass?.states[String(config['entity'])] || effectsOf(config, hass).length > 0;

/** Whether the card shows its effects: asked for, or named among its parts (#284), and the light has some. */
const showsEffects: BulbWhen = (config, hass) =>
  bulbEffects(config, hass) && lightSections({ type: '', ...config }).includes('effects');

/**
 * Whether the bulb has something to draw in a part of the card (#284): its brightness a dimmer, its colour a white or a
 * colour bulb, its quick colours a colour bulb; the rest are the card's own.
 */
const bulbDraws = (
  part: LightSection,
  config: Readonly<Record<string, unknown>>,
  hass?: HomeAssistant,
): boolean =>
  part === 'brightness'
    ? bulbDims(config, hass)
    : part === 'color'
      ? bulbWarms(config, hass) || bulbColours(config, hass)
      : part === 'effects'
        ? bulbEffects(config, hass)
        : part !== 'colors' || bulbColours(config, hass);

/**
 * What the card shows of the bulb under its head, where it shows it at all (`show_brightness` other than never, #124):
 * the card that never shows the brightness is its head alone, as a bulb that only switches.
 */
const shown =
  (when: BulbWhen): BulbWhen =>
  (config, hass) =>
    config['show_brightness'] !== false && when(config, hass);

/** When the card shows the brightness (#124), as its config writes it: always, while the light is on, never. */
const brightnessField = (): HaFormSchemaItem =>
  choiceField('show_brightness', [
    ['true', 'option.always'],
    ['when_on', 'option.on'],
    ['false', 'option.never'],
  ]);

export const base = [...HEAD_BASE, ...SLIDER_BASE];

export const keys = configKeys<LightCardConfig>()([
  'show_brightness',
  'variant',
  'show_stepper',
  'live_update',
  'show_temperature',
  'temperature_tint',
  'show_color',
  'colors',
  'tint',
  'tint_strength',
  'light_whites',
  'rows',
  'show_rows',
  'max_rows',
  'sheet_dial',
  'confirm',
  'show_effects',
  'effects',
  'effects_style',
  'sections',
  'buttons',
  'quick_actions',
  'show_quick_states',
  'quick_state_position',
]);

/**
 * The quick colours, edited row by row in their order, any number of them: each a colour (a word, the picker, a
 * white on its temperature's ruler, or Custom with its well) and a name of its own. The bulb's default six show as rows until the list is touched;
 * `when` says while which cards the list is edited (the room lights card's sheet shares it, #137).
 */
export const swatchList = (when: BulbWhen): RowsListSpec => ({
  key: 'colors',
  title: 'editor.colors',
  idKey: 'color',
  when,
  get picker() {
    return swatchFieldsFor().color;
  },
  keys: ['color', 'rgb', 'kelvin', 'name'],
  get schema() {
    return swatchFieldsFor().all;
  },
  schemaOf: swatchFields,
  read: swatchItem,
  write: swatchEntry,
  // the well is Home Assistant's colour input, which paints its whole field: a floating label would sit on the
  // colour, so the well carries no label and its word goes under it as the helper
  computeLabel: (schema) =>
    schema.name === 'rgb'
      ? ''
      : schema.name === 'kelvin'
        ? editorWord('light.temperature_short')
        : undefined,
  computeHelper: (schema) =>
    schema.name === 'color'
      ? editorWord('editor.color_help')
      : schema.name === 'name'
        ? editorWord('editor.swatch_name_help')
        : schema.name === 'rgb'
          ? editorWord('editor.rgb')
          : undefined,
});

/** An effect's row (D#312): the light's own effect, picked from those it lists or typed, and a name of the person's own. */
const EFFECT_FIELD: HaFormSchemaItem = {
  name: 'effect',
  selector: { select: { mode: 'dropdown', custom_value: true, options: [] } },
};

/**
 * The effects the card offers (D#312), edited row by row in their order while it shows them: none listed, every one
 * the light has. A row of an effect alone goes back to its name, as the config writes it.
 */
const effectsList: RowsListSpec = {
  key: 'effects',
  title: 'editor.effects',
  idKey: 'effect',
  when: showsEffects,
  picker: EFFECT_FIELD,
  keys: ['effect', 'name'],
  schema: [fieldRow(EFFECT_FIELD, textField('name'))],
  write: (item) =>
    typeof item['effect'] === 'string' && item['effect']
      ? typeof item['name'] === 'string' && item['name']
        ? { effect: item['effect'], name: item['name'] }
        : item['effect']
      : null,
  computeLabel: (schema) => (schema.name === 'effect' ? editorWord('light.effect') : undefined),
};

/**
 * The quick colours are a colour bulb's: the list is edited while the bulb has a colour to take, on a card that shows
 * them; the effects while it shows them; the rows (#262) on every card but the compact one; the keys and the quick
 * actions (#284) on every card.
 */
export const lists: readonly RowsListSpec[] = [
  swatchList(shown(bulbColours)),
  effectsList,
  rowsList(notCompact),
  buttonsList(),
  quickList(),
];

/** What the editor shows where the config says nothing: what the card does then (the quick colours by the bulb). */
export const defaults: EditorDefaults = (config, hass) => ({
  show_brightness: true,
  live_update: false,
  confirm: false,
  variant: 'auto',
  show_stepper: true,
  show_temperature: true,
  show_color: true,
  temperature_tint: true,
  colors: defaultSwatches(modesOf(config, hass)),
  tint: lightDefaults().tint,
  tint_strength: 'full',
  light_whites: 'temperature',
  show_rows: true,
  sheet_dial: sheetDialDefault('light'),
  show_effects: false,
  effects_style: 'auto',
  sections: parts.standing(config).filter((part) => bulbDraws(part, config, hass)),
  show_quick_states: false,
  quick_state_position: 'under',
});

/**
 * The list of parts holds the ones the card can draw for its config and its bulb; an effect's row offers those the
 * light lists, in Home Assistant's words where it has them.
 */
export const choices: EditorChoices = (config, hass) => {
  const state = hass?.states[String(config['entity'])];
  return {
    sections: parts.choices(config).filter(({ value }) => bulbDraws(value, config, hass)),
    effect: effectsOf(config, hass).map((value) => ({
      value,
      label:
        (state &&
          haWord(hass, value, (h) => h.formatEntityAttributeValue?.(state, 'effect', value))) ||
        pretty(value),
    })),
  };
};

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entityField(['light']),
      nameIconFields(),
      // its layout, where it shows the dimmer
      onlyWhen(shown(bulbDims), selectField('variant', ['auto', 'full', 'compact'])),
      headSection(headFields()),
      // the editor offers what the bulb does (#65): when the card shows its brightness while it dims (#124); then,
      // where it shows it, the dimmer's stepper and live update, the temperature ruler with a white, the colours with
      // a colour
      showsSection(
        // the card's parts in an order of its own (#284): the ones it can draw, dragged into order, the rest left out
        parts.field,
        onlyWhen(bulbDims, brightnessField()),
        onlyWhen(shown(bulbDims), fieldRow(boolField('show_stepper'), boolField('live_update'))),
        fieldRow(
          onlyWhen(shown(bulbWarms), boolField('show_temperature')),
          onlyWhen(shown(bulbColours), boolField('show_color')),
        ),
        // the list is edited row by row (the rows editor takes the field out of the form)
        { name: 'colors', selector: { object: {} } },
        // the effects (D#312), where the light has some: shown, and how (by the list's length unless chosen); their list
        // is edited row by row
        onlyWhen(
          bulbEffects,
          fieldRow(
            parts.partSwitch('show_effects', true),
            onlyWhen(
              showsEffects,
              selectField('effects_style', ['auto', 'full', 'chips', 'dropdown']),
            ),
          ),
        ),
        { name: 'effects', selector: { object: {} } },
        ...rowsFields(notCompact, parts.partSwitch('show_rows')),
        // what the quick actions say of their state, and where (#284, as a room's)
        ...quickFields(),
      ),
      appearanceSection(
        // its colour follows the light's unless one is given (Home Assistant's State, as its own tile's)
        ...colourFields({ state: true }),
        fieldRow(
          tintField(['off', 'on', 'always']),
          // a strength is a lit surface's: none to choose while the light never shows its colour — by its own tint,
          // else by the house's
          onlyWhen(
            ({ tint }) => tint === 'on' || tint === 'always',
            selectField('tint_strength', STRENGTHS, { words: { full: 'full_colour' } }),
          ),
        ),
        fieldRow(
          // how a white shows is the bulb's: none to choose while the card wears a colour or a tone of its own, nor
          // for a bulb that is never white
          onlyWhen(
            (data, hass) =>
              (!data['color'] || data['color'] === 'state') &&
              !data['tone'] &&
              (bulbWarms(data, hass) || bulbColours(data, hass)),
            selectField('light_whites', ['palette', 'temperature']),
          ),
          onlyWhen(shown(bulbWarms), boolField('temperature_tint')),
        ),
        // its rulers' style, where it draws any: the brightness's, the temperature's, the hue's
        ...sliderFields().map((row) => onlyWhen(shown(bulbDims), row)),
      ),
      // its sheet's dial is its brightness: none to keep for a bulb that only switches
      // its switch asks first where asked (#384), as a tile's
      actionFields({ icon: true, dial: bulbDims, asks: () => true }),
    ],
    ...formLabels({
      ...PARTS_LABELS,
      show_temperature: 'light.temperature',
      show_color: 'editor.show_color',
      colors: 'editor.colors',
      temperature_tint: 'editor.temperature_tint',
      live_update: 'editor.live_update',
    }),
  };
}
