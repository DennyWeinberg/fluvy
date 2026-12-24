import { lightDefaults, type HaFormSchemaItem, type LovelaceConfigForm } from '@fluvy/core';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  choiceField,
  colourFields,
  emptyFields,
  editorWord,
  entitiesField,
  entityPictureField,
  fieldRow,
  formLabels,
  holdsDevice,
  holdsDomain,
  holdsLight,
  iconField,
  itemToggleField,
  lightColourFields,
  namesField,
  numberField,
  onlyWhen,
  pictures,
  readingItemFields,
  readingsField,
  rowItems,
  selectField,
  sectionField,
  headFields,
  headSection,
  showsSection,
  TEMPERATURE_BASE,
  textField,
  whenField,
  listed,
  ownTextField,
} from '../shared/form.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { configKeys } from '../shared/config.js';
import { SELECTS } from '../shared/dropdown.js';
import { EMPTY_KEYS } from '../shared/lists.js';
import { READ_OUT, type EntitiesCardConfig } from './entities-card.js';

/** The entities card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

/** A card of rows has no entity of its own: its icon, tone and colour are the head's and the rows' default. */
export const base: readonly BaseKey[] = [
  'entities',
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
  'show_entity_picture',
  ...ACTIONS_BASE,
  ...ICON_ACTIONS_BASE,
];

export const keys = configKeys<EntitiesCardConfig>()([
  'title',
  'subtitle',
  'rows',
  'show_count',
  'variant',
  'light_colors',
  'light_whites',
  'more',
  'more_path',
  'max_rows',
  'show_head',
  'show_rows_when',
  'number_control',
  'state_display',
  'state_icons',
  'state_colors',
  'show_names',
  ...EMPTY_KEYS,
]);

/** The domains of a number a row may set (#218). */
const NUMBER_DOMAINS = ['input_number', 'number', 'counter'] as const;

/** How a number's row ends (#218): its value, the value between − and +, or a value typed. */
const numberControlField = (): HaFormSchemaItem =>
  choiceField('number_control', [
    ['value', 'editor.number_value'],
    ['stepper', 'editor.number_stepper'],
    ['entry', 'editor.number_typed'],
  ]);

/** The domains whose rows end in their state's words (a select's opens its dropdown), which an icon may say (#234). */
const STATE_DOMAINS = ['sensor', ...READ_OUT].filter((domain) => !SELECTS.has(domain));

/** How the rows say their state (#234): in words, as the icon their state names, or not at all (#302). */
const stateDisplayField = (): HaFormSchemaItem =>
  selectField('state_display', ['text', 'icon', 'none']);

/** A row's values (#302, #340), and whether their names show over them: the row's own say, else the card's. */
const VALUES: readonly HaFormSchemaItem[] = [
  readingsField('values', readingItemFields(), 'editor.values_helper'),
  itemToggleField('show_names'),
];

/** Whether a row (or a card's rows) lists values: what their names act on. */
const holdsValues = (item: Readonly<Record<string, unknown>>): boolean =>
  Array.isArray(item['values']) && item['values'].length > 0;

/** The states' icons and their icons' colours, by the state as Home Assistant writes it (#234). */
const STATE_ICON_FIELDS: readonly HaFormSchemaItem[] = [
  { name: 'state_icons', selector: { object: {} }, helper: 'editor.state_icons_helper' },
  { name: 'state_colors', selector: { object: {} }, helper: 'editor.state_icon_colors_helper' },
];

/** What a row's own say is shown with: empty until chosen, the card's then. */
const ROW_OWN = { helper: 'editor.item_show_switch_helper' } as const;

const SECONDARY = [
  selectField('secondary_2', ['none', 'area', 'last-changed', 'state'], { custom: true }),
  { name: 'secondary_colors', selector: { object: {} } },
  { name: 'secondary_2_colors', selector: { object: {} } },
];
const ROWS = rowItems(true, true);
/** A row's form, its values last: the names over them while it lists some. */
const withValues = (
  schema: readonly HaFormSchemaItem[],
  item: Readonly<Record<string, unknown>>,
): HaFormSchemaItem[] => [...schema, ...VALUES.slice(0, holdsValues(item) ? 2 : 1)];
/** A row's fields with `fields` after where its time is read from. */
const afterSince = (
  schema: readonly HaFormSchemaItem[],
  fields: readonly HaFormSchemaItem[],
): HaFormSchemaItem[] => {
  const at = schema.findIndex((item) => item.name === 'since') + 1;
  return [...schema.slice(0, at), ...fields, ...schema.slice(at)];
};
const PLAIN = ROWS.schemaOf?.({}) ?? ROWS.schema;
/** A number's row: what every row shows, and how it ends. */
const NUMBER_ROW = afterSince(PLAIN, [{ ...numberControlField(), ...ROW_OWN }]);
/** A row that ends in its state: what every row shows, and how its state is said, with its icons where they are. */
const STATE_ROW = afterSince(PLAIN, [{ ...stateDisplayField(), ...ROW_OWN }]);
const STATE_ICON_ROW = afterSince(PLAIN, [
  { ...stateDisplayField(), ...ROW_OWN },
  ...STATE_ICON_FIELDS,
]);
const domainIn =
  (domains: readonly string[]) =>
  (item: Readonly<Record<string, unknown>>): boolean =>
    domains.includes(String(item['entity']).split('.')[0] ?? '');
const isNumberRow = domainIn(NUMBER_DOMAINS);
const isStateRow = domainIn(STATE_DOMAINS);
/** Whether a row says its state as an icon: its own say, else the card's. */
const iconic = (
  item: Readonly<Record<string, unknown>>,
  card: Readonly<Record<string, unknown>> | undefined,
): boolean => (item['state_display'] ?? card?.['state_display']) === 'icon';
/** Whether the card's rows hold one that ends in its state. */
const holdsState = holdsDomain(STATE_DOMAINS, 'rows', 'entities');

/** A row's own say on its entity's picture in its circle (#341), after its name and icon: one form a form. */
const PICTURE_ROWS = new Map<readonly HaFormSchemaItem[], readonly HaFormSchemaItem[]>();
const withPicture = (form: readonly HaFormSchemaItem[]): readonly HaFormSchemaItem[] => {
  let pictured = PICTURE_ROWS.get(form);
  if (!pictured)
    PICTURE_ROWS.set(
      form,
      (pictured = [...form.slice(0, 2), itemToggleField('show_entity_picture'), ...form.slice(2)]),
    );
  return pictured;
};

/** The rows, with a section's label or a divider between them, each shown always or on a condition of its own. */
export const lists: readonly RowsListSpec[] = [
  {
    key: 'rows',
    alias: 'entities',
    title: 'editor.rows',
    sections: true,
    // the condition every row keeps to stands over the rows, and how those that say no name are named
    fields: ['show_rows_when', 'names'],
    ...ROWS,
    keys: [
      ...ROWS.keys!,
      'secondary_2',
      'secondary_colors',
      'secondary_2_colors',
      'number_control',
      'state_display',
      'state_icons',
      'state_colors',
      'values',
      'show_names',
      'show_entity_picture',
    ],
    schema: [
      ...withPicture(
        afterSince(ROWS.schema, [
          { ...numberControlField(), ...ROW_OWN },
          { ...stateDisplayField(), ...ROW_OWN },
          ...STATE_ICON_FIELDS,
        ]),
      ),
      sectionField('editor.secondary', SECONDARY),
      ...VALUES,
    ],
    // a number's row says how it ends (#218), a row that ends in its state how it says it (#234); a row whose entity
    // has a picture whether its circle is it (#341); every row its values (#302)
    computeLabel: (field) => {
      if (field.name === 'secondary_2') return `${editorWord('editor.secondary')} 2`;
      if (field.name === 'secondary_colors' || field.name === 'secondary_2_colors')
        return `${editorWord('editor.secondary')} ${field.name === 'secondary_colors' ? 1 : 2} · ${editorWord('editor.color')}`;
      return undefined;
    },
    schemaOf: (item, card, hass) => {
      const form = isNumberRow(item)
        ? NUMBER_ROW
        : isStateRow(item)
          ? iconic(item, card)
            ? STATE_ICON_ROW
            : STATE_ROW
          : (ROWS.schemaOf?.(item) ?? ROWS.schema);
      const chosen =
        item['show_entity_picture'] !== undefined || pictures(item['entity'], hass)
          ? withPicture(form)
          : form;
      const extra =
        card?.['variant'] === 'compact'
          ? []
          : SECONDARY.slice(0, item['secondary_2'] && item['secondary_2'] !== 'none' ? 3 : 2);
      return withValues(
        extra.length ? [...chosen, sectionField('editor.secondary', extra)] : chosen,
        item,
      );
    },
  },
];

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({
  show_head: true,
  variant: 'rows',
  show_count: false,
  light_colors: lightDefaults().colors,
  light_whites: 'temperature',
  number_control: 'value',
  state_display: 'text',
  show_names: false,
  show_entity_picture: false,
});

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entitiesField('entities', undefined, true),
      fieldRow(textField('title'), iconField()),
      selectField('variant', ['rows', 'compact']),
      // the head's count of what is on is its badge
      headSection(
        headFields({ head: true }),
        fieldRow(ownTextField('subtitle'), boolField('show_count')),
      ),
      showsSection(
        whenField('show_rows_when'),
        onlyWhen(holdsDevice('rows', 'entities'), namesField()),
        // how the numbers' rows end (#218), while the rows hold a number, and how the rows say their state (#234),
        // while they hold one that ends in it; its icons once they say it so
        fieldRow(
          onlyWhen(holdsDomain(NUMBER_DOMAINS, 'rows', 'entities'), {
            ...numberControlField(),
            helper: 'editor.number_control_helper',
          }),
          onlyWhen(holdsState, stateDisplayField()),
        ),
        ...STATE_ICON_FIELDS.map((field) =>
          onlyWhen((data) => holdsState(data) && iconic(data, undefined), field),
        ),
        // the values' names over them (#340), while a row lists values
        onlyWhen(
          (data) =>
            [...listed(data, 'rows', 'entities')].some(
              (row) =>
                typeof row === 'object' &&
                row !== null &&
                holdsValues(row as Readonly<Record<string, unknown>>),
            ),
          boolField('show_names'),
        ),
        // the rows before the rest folds away (#290): never on a list cut already, which ends in the row to the rest
        onlyWhen((data) => !data['more_path'], numberField('max_rows', 1)),
        // a last row to where the rest of the list is
        fieldRow(numberField('more', 1, 999), textField('more_path')),
        emptyFields(),
      ),
      // the rows' entities' pictures in their circles, where one has one (#341); a light's colours where the rows hold
      // a light
      appearanceSection(
        entityPictureField('rows', 'entities'),
        ...colourFields({ degrees: 'named' }),
        onlyWhen(holdsLight('rows', 'entities'), lightColourFields()),
      ),
      actionFields({ icon: true, many: true }),
    ],
    ...formLabels({}),
  };
}
