import { strings, type HaFormSchemaItem, type LovelaceConfigForm } from '@fluvy/core';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import {
  accentField,
  actionFields,
  appearanceSection,
  boolField,
  cardSurfaceFields,
  unavailableField,
  editorLabels,
  emptyFields,
  entitiesField,
  entityField,
  fieldRow,
  iconField,
  nameField,
  readingItemFields,
  readingsField,
  selectField,
  headFields,
  headSection,
  headShown,
  onlyWhen,
  showsSection,
  sinceChoices,
  sinceField,
  textField,
} from '../shared/form.js';
import { configKeys } from '../shared/config.js';
import type { EditorChoices, EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { EMPTY_KEYS } from '../shared/lists.js';
import type { PeopleCardConfig } from './people-card.js';

/** The people card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('people');

/** The people have no entity of their own: the head's icon and the card's colour are the base fields it honours. */
export const base: readonly BaseKey[] = [
  'entities',
  'icon',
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

export const keys = configKeys<PeopleCardConfig>()([
  'title',
  'people',
  'variant',
  'show_head',
  'map_path',
  'show_zone',
  'show_time',
  'show_battery',
  'line',
  ...EMPTY_KEYS,
]);

/**
 * A person's line (#303), as everyone's on the card: its entries, the first whose condition holds shown — each its
 * value (`duration`, an entity, a template, words), its icon, its colour, when it shows.
 */
const lineField = (): HaFormSchemaItem =>
  readingsField(
    'line',
    readingItemFields().filter((field) =>
      ['value', 'icon', 'color', 'show_when'].includes(field.name),
    ),
    'editor.person_line_helper',
    'value',
  );

export const lists: readonly RowsListSpec[] = [
  {
    key: 'people',
    alias: 'entities',
    title: 'editor.people',
    domains: ['person', 'device_tracker'],
    keys: [
      'entity',
      'name',
      'battery',
      'color',
      'since',
      'tap_action',
      'hold_action',
      'double_tap_action',
      'line',
    ],
    schema: [
      entityField(['person', 'device_tracker']),
      fieldRow(nameField(), entityField(['sensor'], 'battery', false)),
      accentField('color', { item: 'card' }),
      sinceField(),
      lineField(),
      actionFields(),
    ],
  },
];

/** A person's `since` offers the house's timestamp sensors. */
export const choices: EditorChoices = sinceChoices;

/** What the editor shows where the config says nothing: what the card does then (the compact row says no time, #351). */
export const defaults: EditorDefaults = (config) => ({
  show_battery: false,
  variant: 'grid',
  show_head: true,
  show_zone: true,
  show_time: config['variant'] !== 'compact',
});

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entitiesField('entities', ['person', 'device_tracker'], true),
      fieldRow(textField('title'), iconField()),
      selectField('variant', ['grid', 'rows', 'compact']),
      // the head, taken away whole where asked (#351), and while it shows where its map round goes
      headSection(headFields({ head: true }), onlyWhen(headShown, textField('map_path'))),
      showsSection(
        fieldRow(boolField('show_zone'), boolField('show_time')),
        boolField('show_battery'),
        lineField(),
        emptyFields(),
      ),
      appearanceSection(
        fieldRow(accentField(), accentField('card_color', { none: true })),
        ...cardSurfaceFields(),
        unavailableField(),
      ),
      actionFields({ icon: true, many: true }),
    ],
    ...editorLabels(s, { map_path: 'editor.map_path' }, { line: 'editor.person_line' }),
  };
}
