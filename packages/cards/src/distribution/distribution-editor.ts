import { strings as words, type LovelaceConfigForm } from '@fluvy/core';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import {
  accentField,
  actionFields,
  appearanceSection,
  colourFields,
  editorLabels,
  emptyFields,
  entitiesField,
  entityField,
  fieldRow,
  holdsDevice,
  iconField,
  idsOnly,
  nameField,
  namesField,
  numberField,
  onlyWhen,
  selectField,
  headFields,
  headSection,
  showsSection,
  textField,
  toneField,
  ownTextField,
} from '../shared/form.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { softIn } from '../shared/chart-config.js';
import { configKeys } from '../shared/config.js';
import { EMPTY_KEYS } from '../shared/lists.js';
import type { DistributionCardConfig } from './distribution-card.js';

/** The distribution card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const strings = words('distribution');

/** A share of many sensors has no entity of its own: its head's icon, tone and colour, and its actions on the head. */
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
  ...ACTIONS_BASE,
  'show_icon',
  'name_lines',
  'show_badge',
  ...ICON_ACTIONS_BASE,
];

export const keys = configKeys<DistributionCardConfig>()([
  'title',
  'subtitle',
  'max_rows',
  'variant',
  'total',
  'chart',
  ...EMPTY_KEYS,
]);

export const lists: readonly RowsListSpec[] = [
  {
    key: 'entities',
    title: 'editor.entities',
    domains: ['sensor'],
    // how the sensors that say no name are named stands over them
    fields: ['names'],
    keys: ['entity', 'name', 'tone', 'color'],
    schema: [
      entityField(['sensor']),
      nameField(),
      fieldRow(toneField(), accentField('color', { item: 'own' })),
    ],
  },
];

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = (config) => ({
  variant: 'stack',
  chart: softIn(config) ? 'soft' : 'classic',
});

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entitiesField('entities', ['sensor'], true),
      fieldRow(textField('title'), iconField()),
      selectField('variant', ['stack', 'rows']),
      headSection(headFields({ badge: true }), ownTextField('subtitle')),
      showsSection(
        onlyWhen(holdsDevice('entities'), namesField()),
        numberField('max_rows', 2, 10),
        entityField(['sensor'], 'total', false),
        emptyFields(),
      ),
      appearanceSection(
        ...colourFields(),
        // the stack's style: the rows draw no bar
        onlyWhen((data) => data['variant'] !== 'rows', selectField('chart', ['classic', 'soft'])),
      ),
      actionFields({ icon: true, many: true }),
    ],
    ...idsOnly('entities'),
    ...editorLabels(strings, { max_rows: 'max_rows', total: 'editor_total' }, {}),
  };
}
