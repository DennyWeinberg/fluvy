import type { HaFormSchemaItem, LovelaceConfigForm } from '@fluvy/core';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  accentField,
  actionFields,
  appearanceSection,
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
  nameIconFields,
  namesField,
  numberField,
  onlyWhen,
  showsSection,
  textField,
  ownTextField,
} from '../shared/form.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { wasteHeaded, wasteParts, WASTE_VARIANTS } from '../waste-family.js';
import { lists as listsCollections } from './sources.js';
import { WASTE_LABELS, WASTE_SORTS, type WasteCardConfig } from './waste-card.js';

/**
 * The Waste collection card's editor: fetched by its `editor()` the first time the card is edited, never by a
 * dashboard.
 */

type Data = Readonly<Record<string, unknown>>;

const partsOf = (data: Data): ReturnType<typeof wasteParts> => wasteParts({ type: '', ...data });
/** The card has a head to shape (every layout but the tile)… */
const notTile = (data: Data): boolean => data['variant'] !== 'tile';
/** …and draws it: unless it is left with nothing in it, where its taps go with it. */
const headed = (data: Data): boolean => notTile(data) && wasteHeaded({ type: '', ...data });
/** …the full card, whose parts may each be switched off. */
const full = (data: Data): boolean => data['variant'] === undefined || data['variant'] === 'full';
/** …the days ahead, where their span acts. */
const ahead = (data: Data): boolean => partsOf(data).timeline;
/** …the rows, where their ends and their order act. */
const inRows = (data: Data): boolean => partsOf(data).rows;
/** …a reminder, where its times act. */
const reminds = (data: Data): boolean => data['reminder'] === true;

/** A card of types has no entity of its own: its icon, tone and colour are the head's. */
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
  'show_icon',
  'name_lines',
  ...ACTIONS_BASE,
  ...ICON_ACTIONS_BASE,
];

export const keys = configKeys<WasteCardConfig>()([
  'title',
  'subtitle',
  'types',
  'variant',
  'show_next',
  'show_timeline',
  'show_rows',
  'days',
  'label',
  'sort',
  'reminder',
  'reminder_from',
  'reminder_until',
]);

/** The domains a type is read from: a sensor, a date helper, a calendar. */
const DOMAINS = ['sensor', 'input_datetime', 'calendar'];

/** A type's own fields: the words it is told by only where its entity says several types (a calendar, a list). */
const TYPE_FIELDS = [
  entityField(DOMAINS),
  textField('match'),
  nameIconFields(),
  accentField('color', { item: 'own' }),
  actionFields(),
];
const SINGLE_FIELDS = TYPE_FIELDS.filter((field) => field.name !== 'match');

export const lists: readonly RowsListSpec[] = [
  {
    key: 'types',
    title: 'waste.types',
    domains: DOMAINS,
    fields: ['names'],
    keys: [
      'entity',
      'match',
      'name',
      'icon',
      'color',
      'tap_action',
      'hold_action',
      'double_tap_action',
    ],
    schema: TYPE_FIELDS,
    schemaOf: (item, _card, hass) => {
      const id = typeof item['entity'] === 'string' ? item['entity'] : '';
      const state = hass?.states[id];
      return id.startsWith('calendar.') || (state && listsCollections(state.attributes))
        ? TYPE_FIELDS
        : SINGLE_FIELDS;
    },
    computeLabel: (schema) => (schema.name === 'match' ? editorWord('waste.match') : undefined),
    // a colour is Home Assistant's picker: its swatches, or any colour typed into it
    computeHelper: (schema) =>
      schema.name === 'color' ? editorWord('waste.color_helper') : undefined,
  },
];

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({
  variant: 'full',
  show_next: true,
  show_timeline: true,
  show_rows: true,
  days: 14,
  label: 'relative',
  sort: 'date',
  reminder: false,
  reminder_from: '18:00',
});

/** A time of day in Home Assistant's own picker. */
const timeField = (name: string): HaFormSchemaItem => ({ name, selector: { time: {} } });

/**
 * What the card answers, in one section: its head's taps where it draws one (each row answers its own), the tile's
 * its next type's details.
 */
const answers = (): HaFormSchemaItem => {
  const each = (when: (data: Data) => boolean, section: HaFormSchemaItem): HaFormSchemaItem[] =>
    (section.schema ?? []).map((field) => onlyWhen(when, field));
  const head = actionFields({ icon: true, many: true });
  return {
    ...head,
    schema: [...each(headed, head), ...each((data) => !notTile(data), actionFields())],
  };
};

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      fieldRow(textField('title'), iconField()),
      choiceField(
        'variant',
        WASTE_VARIANTS.map((variant) => [variant, `option.${variant}`] as const),
      ),
      onlyWhen(notTile, headSection(headFields(), ownTextField('subtitle'))),
      showsSection(
        // the full card's parts, each its own
        onlyWhen(
          full,
          fieldRow(boolField('show_next'), boolField('show_timeline'), boolField('show_rows')),
        ),
        onlyWhen(ahead, numberField('days', 7, 31)),
        onlyWhen(
          inRows,
          fieldRow(
            choiceField(
              'label',
              WASTE_LABELS.map(
                (one) => [one, one === 'date' ? 'option.date' : 'waste.relative'] as const,
              ),
            ),
            choiceField(
              'sort',
              WASTE_SORTS.map(
                (one) => [one, one === 'date' ? 'waste.soonest' : 'waste.as_written'] as const,
              ),
            ),
          ),
        ),
        // the evening before, and the day itself until a time
        boolField('reminder'),
        onlyWhen(reminds, fieldRow(timeField('reminder_from'), timeField('reminder_until'))),
        // the list is edited type by type (the rows editor takes the field out of the form)
        { name: 'types', selector: { object: {} } },
        namesField(),
      ),
      appearanceSection(...colourFields()),
      answers(),
    ],
    ...formLabels({
      types: 'waste.types',
      show_next: 'waste.next',
      show_timeline: 'option.timeline',
      sort: 'waste.sort',
      reminder: 'waste.reminder',
      reminder_from: 'waste.reminder_from',
      reminder_until: 'waste.reminder_until',
    }),
  };
}
