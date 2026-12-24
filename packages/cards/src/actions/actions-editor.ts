import type { LovelaceConfigForm } from '@fluvy/core';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import {
  actionFields,
  appearanceSection,
  colourFields,
  emptyFields,
  entitiesField,
  entityField,
  fieldRow,
  formLabels,
  holdsDevice,
  iconField,
  nameIconFields,
  namesField,
  numberField,
  headFields,
  headSection,
  headShown,
  onlyWhen,
  showsSection,
  textField,
  ownTextField,
} from '../shared/form.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { configKeys } from '../shared/config.js';
import { EMPTY_KEYS } from '../shared/lists.js';
import { ACTION_DOMAINS, type ActionsCardConfig } from './actions-card.js';

/** The actions card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

/** A card of many actions has no entity of its own: its head's icon, tone and colour, its tap ("…") and its hold. */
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
  ...ICON_ACTIONS_BASE,
];

export const keys = configKeys<ActionsCardConfig>()([
  'title',
  'subtitle',
  'rows',
  'columns',
  'max_rows',
  'show_head',
  ...EMPTY_KEYS,
]);

export const lists: readonly RowsListSpec[] = [
  {
    key: 'rows',
    alias: 'entities',
    title: 'editor.rows',
    domains: ACTION_DOMAINS,
    // how the rows that say no name are named stands over them
    fields: ['names'],
    keys: ['entity', 'name', 'icon', 'secondary'],
    schema: [entityField(ACTION_DOMAINS), nameIconFields(), textField('secondary')],
  },
];

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({ show_head: true });

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entitiesField('entities', ACTION_DOMAINS, true),
      fieldRow(textField('title'), iconField()),
      // the actions a line, and the actions before the rest folds away (#290)
      fieldRow(numberField('columns', 1, 3), numberField('max_rows', 1)),
      headSection(headFields({ head: true }), ownTextField('subtitle')),
      showsSection(onlyWhen(holdsDevice('rows', 'entities'), namesField()), emptyFields()),
      appearanceSection(...colourFields()),
      // the head's taps, where it shows one: each action runs itself
      onlyWhen(headShown, actionFields({ icon: true, many: true })),
    ],
    ...formLabels({}),
  };
}
