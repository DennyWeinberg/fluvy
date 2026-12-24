import { strings, type LovelaceConfigForm } from '@fluvy/core';
import { HEAD_BASE } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  accentField,
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  editorLabels,
  entitiesField,
  entityField,
  fieldRow,
  formLabels,
  numberField,
  headFields,
  headSection,
  iconField,
  nameField,
  showsSection,
  ownTextField,
} from '../shared/form.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import type { BmsCardConfig } from './model.js';

export const base = HEAD_BASE;
export const keys = configKeys<BmsCardConfig>()([
  'subtitle',
  'statuses',
  'readouts',
  'cells',
  'show_delta',
  'columns',
  'low_color',
  'high_color',
]);
export const defaults: EditorDefaults = () => ({ show_delta: true });

export const lists: readonly RowsListSpec[] = [
  {
    key: 'statuses',
    title: 'bms.statuses',
    domains: ['binary_sensor'],
    ...formLabels(),
    keys: ['entity', 'name', 'color'],
    schema: [entityField(['binary_sensor']), nameField(), accentField('color', { item: 'card' })],
  },
  {
    key: 'readouts',
    title: 'cards.readouts',
    domains: ['sensor'],
    ...formLabels(),
    keys: ['entity', 'name', 'color'],
    schema: [entityField(['sensor']), nameField(), accentField('color', { item: 'own' })],
  },
  {
    key: 'cells',
    title: 'bms.cells',
    domains: ['sensor'],
    keys: ['entity', 'name', 'resistance'],
    schema: [entityField(['sensor']), nameField(), entityField(['sensor'], 'resistance', false)],
    ...editorLabels(strings('bms'), { entity: 'voltage', resistance: 'resistance' }),
  },
];
export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entityField(['sensor']),
      fieldRow(nameField(), iconField()),
      headSection(headFields(), ownTextField('subtitle')),
      showsSection(
        entitiesField('statuses', ['binary_sensor']),
        entitiesField('readouts', ['sensor']),
        entitiesField('cells', ['sensor']),
        fieldRow(numberField('columns', 1, 12), boolField('show_delta')),
      ),
      appearanceSection(
        ...colourFields(),
        fieldRow(accentField('low_color'), accentField('high_color')),
      ),
      actionFields({ icon: true }),
    ],
    ...editorLabels(
      strings('bms'),
      {
        statuses: 'statuses',
        cells: 'cells',
        low_color: 'low_color',
        high_color: 'high_color',
        show_delta: 'show_delta',
        resistance: 'resistance',
      },
      { entity: 'batteries.state_of_charge', readouts: 'cards.readouts' },
    ),
  };
}
