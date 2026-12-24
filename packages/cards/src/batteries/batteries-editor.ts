import { strings, type LovelaceConfigForm } from '@fluvy/core';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  accentField,
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  editorLabels,
  entityField,
  fieldRow,
  headSection,
  iconField,
  NUMBER_DEFAULTS,
  numberField,
  numberFields,
  headFields,
  READING_BASE,
  readingFields,
  showsSection,
  textField,
  ownTextField,
} from '../shared/form.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { LADDERS } from '../shared/units.js';
import { BATTERY_KEYS } from './pack.js';
import type { BatteriesCardConfig } from './batteries-card.js';

/** The Batteries card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('batteries', 'energy-flow');

/** A group of batteries has no entity of its own: its head's icon, tone and colour, and its actions on the head. */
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
  ...ACTIONS_BASE,
  'show_icon',
  'name_lines',
  'show_badge',
  ...ICON_ACTIONS_BASE,
  ...READING_BASE,
];
export const keys = configKeys<BatteriesCardConfig>()([
  'title',
  'subtitle',
  'batteries',
  'reserve',
  'mode',
  'unit',
  'decimals',
]);
export const lists: readonly RowsListSpec[] = [
  {
    key: 'batteries',
    title: 'batteries.editor_batteries',
    idKey: 'power',
    also: ['phases', 'import', 'export', 'level'],
    picker: entityField(['sensor'], 'power', false),
    keys: BATTERY_KEYS,
    schema: [
      entityField(['sensor'], 'power', false),
      { name: 'phases', selector: { entity: { domain: ['sensor'], multiple: true } } },
      fieldRow(entityField(['sensor'], 'import', false), entityField(['sensor'], 'export', false)),
      boolField('invert'),
      fieldRow(entityField(['sensor'], 'level', false), numberField('capacity', 0, 1000, 0.1)),
      fieldRow(textField('name'), iconField()),
      accentField('color', { item: 'own' }),
    ],
    computeLabel: editorLabels(s, {
      power: 'editor_power',
      phases: 'editor_phases',
      import: 'editor_import',
      export: 'editor_export',
      invert: 'editor_invert',
      level: 'editor_level',
      capacity: 'editor_capacity',
    }).computeLabel,
  },
];
/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => NUMBER_DEFAULTS;
export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      fieldRow(textField('title'), iconField()),
      headSection(headFields({ badge: true }), ownTextField('subtitle')),
      showsSection(
        numberField('reserve', 0, 100, 1),
        entityField(['select', 'input_select'], 'mode', false),
        numberFields({ units: LADDERS.power }),
      ),
      appearanceSection(...colourFields(), readingFields()),
      actionFields({ icon: true }),
    ],
    ...editorLabels(s, { reserve: 'editor_reserve', mode: 'editor_mode' }),
  };
}
