import { strings as words, type LovelaceConfigForm } from '@fluvy/core';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import {
  accentField,
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  editorLabels,
  emptyFields,
  entitiesField,
  entityField,
  fieldRow,
  figureField,
  formLabels,
  holdsDevice,
  iconField,
  idsOnly,
  nameIconFields,
  namesField,
  numberField,
  onlyWhen,
  ownTextField,
  rowWhenField,
  selectField,
  headFields,
  headSection,
  showsSection,
  TEMPERATURE_BASE,
  textField,
  toneField,
  whenField,
} from '../shared/form.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { softIn } from '../shared/chart-config.js';
import { configKeys } from '../shared/config.js';
import { EMPTY_KEYS } from '../shared/lists.js';
import type { BarsCardConfig, BarsVariant } from './bars-card.js';

/** The bars card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const strings = words('bars');

const VARIANTS: readonly BarsVariant[] = ['full', 'compact'];

/** Whether the head's badge shows (`show_badge`): what its words act on. */
const badgeShown = (data: Readonly<Record<string, unknown>>): boolean =>
  data['show_badge'] !== false;

/** A list of many sensors has no entity of its own: its head's icon, tone and colour, and its actions on the head. */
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
  ...TEMPERATURE_BASE,
  ...ACTIONS_BASE,
  'show_icon',
  'name_lines',
  'show_badge',
  ...ICON_ACTIONS_BASE,
];

export const keys = configKeys<BarsCardConfig>()([
  'title',
  'subtitle',
  'rows',
  'variant',
  'badge',
  'badge_ok',
  'badge_warn',
  'chart',
  'show_rows_when',
  'max_rows',
  'show_head',
  ...EMPTY_KEYS,
]);

/** The rows, with a section's label or a divider between them, each shown always or on a condition of its own. */
export const lists: readonly RowsListSpec[] = [
  {
    key: 'rows',
    title: 'editor.rows',
    sections: true,
    // the condition every row keeps to stands over the rows, and how those that say no name are named
    fields: ['show_rows_when', 'names'],
    keys: [
      'entity',
      'name',
      'icon',
      'secondary',
      'sub_entity',
      'min',
      'max',
      'low',
      'high',
      'tone',
      'color',
      'plain',
      'tap_action',
      'hold_action',
      'double_tap_action',
      'show_when',
    ],
    schema: [
      entityField(),
      nameIconFields(),
      textField('secondary'),
      entitiesField('sub_entity'),
      fieldRow(toneField(), accentField('color', { item: 'own' })),
      fieldRow(figureField('min'), figureField('max')),
      fieldRow(figureField('low'), figureField('high')),
      boolField('plain'),
      actionFields(),
      rowWhenField(),
    ],
    computeLabel: formLabels({ sub_entity: 'editor.sub_entity' }).computeLabel,
  },
];

export const defaults: EditorDefaults = (config) => ({
  show_head: true,
  variant: 'full',
  chart: softIn(config) ? 'soft' : 'classic',
});

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entitiesField('rows', undefined, true),
      fieldRow(textField('title'), iconField()),
      selectField('variant', VARIANTS),
      headSection(
        headFields({ badge: true, head: true }),
        ownTextField('subtitle'),
        // the head's badge in the person's own words while it shows: one whatever the rows say, else one for each case
        onlyWhen(badgeShown, ownTextField('badge')),
        onlyWhen(badgeShown, fieldRow(ownTextField('badge_ok'), ownTextField('badge_warn'))),
      ),
      showsSection(
        whenField('show_rows_when'),
        onlyWhen(holdsDevice('rows'), namesField()),
        // the rows before the rest folds away (#290)
        numberField('max_rows', 1),
        emptyFields(),
      ),
      // the bars' style
      appearanceSection(
        ...colourFields({ degrees: 'named' }),
        selectField('chart', ['classic', 'soft']),
      ),
      actionFields({ icon: true, many: true }),
    ],
    ...idsOnly('rows'),
    ...editorLabels(
      strings,
      { rows: 'rows', badge_ok: 'badge_ok', badge_warn: 'badge_warn' },
      { badge: 'gauge.badge' },
    ),
  };
}
