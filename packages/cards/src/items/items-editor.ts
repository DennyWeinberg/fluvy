import {
  strings,
  resolveEntity,
  type EntityView,
  type HomeAssistant,
  type LovelaceConfigForm,
} from '@fluvy/core';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  accentField,
  actionFields,
  appearanceSection,
  boolField,
  choiceField,
  colourFields,
  editorLabels,
  editorLanguage,
  editorWord,
  emptyFields,
  entityField,
  fieldRow,
  iconField,
  listed,
  numberField,
  onlyWhen,
  sectionField,
  selectField,
  headFields,
  headSection,
  headShown,
  showsSection,
  textField,
  ownTextField,
} from '../shared/form.js';
import { EMPTY_KEYS } from '../shared/lists.js';
import type {
  EditorChoices,
  EditorDefaults,
  FormHelper,
  RowsListSpec,
} from '../shared/rows-editor.js';
import { listAttribute, listAttributes } from './fields.js';
import { presetOf, type Preset } from './presets.js';
import type { ItemsCardConfig } from './items-card.js';

/** The Items card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('items');

/** The fields a config maps an item by, hidden under a preset. */
const FIELD_KEYS = [
  'item_name',
  'item_secondary',
  'item_value',
  'item_unit',
  'item_icon',
  'item_image',
  'item_url',
] as const;

/** The mapped fields act only where no preset draws the items. */
const mapped = (data: Readonly<Record<string, unknown>>, hass?: HomeAssistant): boolean =>
  found(data, hass) === undefined;

/**
 * A row's values (#272), each a column at its end: a pattern of the item's fields, its heading (and its label in the
 * sheet), its unit and decimals, its colour — Home Assistant's picker, a tone, a field or a template in YAML.
 */
const VALUES: RowsListSpec = {
  key: 'item_values',
  idKey: 'value',
  title: 'items.editor.item_values',
  keys: ['value', 'name', 'unit', 'decimals', 'color'],
  schema: [
    textField('value'),
    fieldRow(textField('name'), textField('unit')),
    fieldRow(numberField('decimals', 0, 3), accentField('color', { item: 'own' })),
  ],
  fields: ['show_columns'],
  when: mapped,
  computeLabel: (schema) =>
    schema.name === 'value' ? s(editorLanguage(), 'editor.item_value') : undefined,
  computeHelper: (schema) => {
    const lang = editorLanguage();
    if (schema.name === 'value') return s(lang, 'editor.field_helper');
    if (schema.name === 'name') return s(lang, 'editor.value_name_helper');
    return schema.name === 'color' ? s(lang, 'editor.value_color_helper') : undefined;
  },
};

/** The sensor the editor's form reads, from what it holds. */
const viewOf = (
  config: Readonly<Record<string, unknown>>,
  hass: HomeAssistant | undefined,
): EntityView =>
  resolveEntity(hass, typeof config['entity'] === 'string' ? config['entity'] : undefined);

/** The preset the editor's form would draw by: what `auto` finds on the sensor picked. */
function found(data: Readonly<Record<string, unknown>>, hass?: HomeAssistant): Preset | undefined {
  const attribute = typeof data['attribute'] === 'string' ? data['attribute'] : undefined;
  const { name, items } = listAttribute(viewOf(data, hass), attribute);
  return presetOf(data, name, items);
}

/** The sensor and the head's icon, colours and actions are the base fields it honours. */
export const base: readonly BaseKey[] = [
  'entity',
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
  ...ACTIONS_BASE,
  'show_icon',
  'name_lines',
  ...ICON_ACTIONS_BASE,
];
export const keys = configKeys<ItemsCardConfig>()([
  'title',
  'subtitle',
  'attribute',
  'preset',
  ...FIELD_KEYS,
  'item_values',
  'show_columns',
  'items_template',
  'sort',
  'sort_order',
  'max_rows',
  'variant',
  'show_count',
  'show_image',
  'show_item_icon',
  'item_tap',
  'show_head',
  ...EMPTY_KEYS,
]);
/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({
  show_head: true,
  attribute: 'auto',
  preset: 'auto',
  sort_order: 'ascending',
  variant: 'rows',
  max_rows: 5,
  show_count: true,
  show_image: true,
  show_item_icon: true,
  show_columns: false,
  item_tap: 'sheet',
});
/** The attribute's choices: the sensor's lists, after `auto`. */
export const choices: EditorChoices = (config, hass) => {
  const lists = listAttributes(viewOf(config, hass));
  return lists.length
    ? {
        attribute: [
          { value: 'auto', label: editorWord('option.auto') },
          ...lists.map((value) => ({ value, label: value })),
        ],
      }
    : {};
};
/** The values a row ends in (#272), value by value, where no preset draws the items. */
export const lists: readonly RowsListSpec[] = [VALUES];
export function getConfigForm(): LovelaceConfigForm {
  const notCompact = (data: Readonly<Record<string, unknown>>): boolean =>
    data['variant'] !== 'compact';
  // one value of the mapping's own, where the config lists none (`item_values` wins); the columns' headings over
  // rows that end in the values it lists
  const single = (data: Readonly<Record<string, unknown>>, hass?: HomeAssistant): boolean =>
    mapped(data, hass) && !listed(data, 'item_values').length;
  const columns = (data: Readonly<Record<string, unknown>>): boolean =>
    data['variant'] === 'rows' && listed(data, 'item_values').length > 0;
  const helper: FormHelper = (schema, _localize, data, hass) => {
    const lang = editorLanguage();
    if (schema.name === 'attribute') return s(lang, 'editor.attribute_helper');
    if (schema.name === 'items_template') return s(lang, 'editor.items_template_helper');
    if (schema.name === 'sort') return s(lang, 'editor.sort_helper');
    if (schema.name === 'preset')
      return (data?.['preset'] ?? 'auto') === 'auto'
        ? s(
            lang,
            found(data ?? {}, hass) ? 'editor.preset_helper_flights' : 'editor.preset_helper_none',
          )
        : undefined;
    return (FIELD_KEYS as readonly string[]).includes(schema.name)
      ? s(lang, 'editor.field_helper')
      : undefined;
  };
  return {
    schema: [
      entityField(['sensor']),
      fieldRow(textField('title'), iconField()),
      selectField('variant', ['rows', 'compact', 'tiles']),
      // the head's line counts the items
      headSection(
        headFields({ head: true }),
        fieldRow(ownTextField('subtitle'), boolField('show_count')),
      ),
      // the items' circles, and their pictures in them where they show (#311)
      showsSection(
        fieldRow(numberField('max_rows', 1, 20), boolField('show_item_icon')),
        onlyWhen(
          (data) => notCompact(data) && data['show_item_icon'] !== false,
          boolField('show_image'),
        ),
        // drawn over the values' list, at the head of its section
        onlyWhen(columns, boolField('show_columns')),
        choiceField('item_tap', [
          ['sheet', 'items.editor.sheet'],
          ['none', 'option.none'],
        ]),
        emptyFields(),
      ),
      // where the items are read from, what each says and in what order
      sectionField('items.title', [
        fieldRow(
          selectField('attribute', ['auto'], { custom: true }),
          choiceField('preset', [
            ['auto', 'option.auto'],
            ['none', 'option.none'],
            ['flights', 'items.editor.preset_flights'],
          ]),
        ),
        textField('items_template'),
        onlyWhen(mapped, fieldRow(textField('item_name'), textField('item_secondary'))),
        onlyWhen(single, fieldRow(textField('item_value'), textField('item_unit'))),
        onlyWhen(mapped, fieldRow(textField('item_icon'), textField('item_image'))),
        onlyWhen(mapped, textField('item_url')),
        fieldRow(
          textField('sort'),
          choiceField('sort_order', [
            ['ascending', 'items.editor.ascending'],
            ['descending', 'items.editor.descending'],
          ]),
        ),
      ]),
      appearanceSection(...colourFields()),
      // the head's taps, where it shows one: each item opens its own
      onlyWhen(headShown, actionFields({ icon: true })),
    ],
    ...editorLabels(s, {
      attribute: 'editor.attribute',
      preset: 'editor.preset',
      item_name: 'editor.item_name',
      item_secondary: 'editor.item_secondary',
      item_value: 'editor.item_value',
      item_unit: 'editor.item_unit',
      item_icon: 'editor.item_icon',
      item_image: 'editor.item_image',
      item_url: 'editor.item_url',
      item_values: 'editor.item_values',
      show_columns: 'editor.show_columns',
      items_template: 'editor.items_template',
      sort: 'editor.sort',
      sort_order: 'editor.sort_order',
      show_image: 'editor.show_image',
      show_item_icon: 'editor.show_item_icon',
      item_tap: 'editor.item_tap',
    }),
    computeHelper: helper,
  };
}
