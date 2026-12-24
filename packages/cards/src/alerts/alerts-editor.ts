import type { LovelaceConfigForm } from '@fluvy/core';
import { ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  choiceField,
  colourFields,
  emptyFields,
  fieldRow,
  iconField,
  numberField,
  selectField,
  headFields,
  headSection,
  showsSection,
  textField,
  ownTextField,
} from '../shared/form.js';
import { EMPTY_KEYS } from '../shared/lists.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { ALERTS_LIST, cardLabels } from './form.js';
import type { AlertsCardConfig } from './alerts-card.js';

/** The Alerts card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

/** The alerts have no entity of their own: the head's (rows), each alert's default tap and hold, the look. */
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
];
export const keys = configKeys<AlertsCardConfig>()([
  'title',
  'subtitle',
  'alerts',
  'variant',
  'columns',
  'compact',
  'show_count',
  'show_culprit',
  'show_duration',
  'max_alerts',
  'order',
  'rotate',
  'snooze',
  'show_head',
  ...EMPTY_KEYS,
]);
export const lists: readonly RowsListSpec[] = [ALERTS_LIST];
/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = (config) => ({
  show_head: true,
  variant: 'tiles',
  columns: config['variant'] === 'mini' ? '3' : '2',
  compact: false,
  show_count: true,
  show_culprit: true,
  show_duration: true,
  order: 'severity',
  rotate: 6,
  snooze: 'user',
  hide_empty: true,
});
export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      fieldRow(textField('title'), iconField()),
      fieldRow(
        choiceField('variant', [
          ['tiles', 'option.tiles'],
          ['mini', 'option.mini'],
          ['chips', 'option.chips'],
          ['rows', 'option.rows'],
          ['banner', 'alerts.o_banner'],
        ]),
        selectField('columns', ['1', '2', '3', '4', 'auto']),
      ),
      // the rows' head
      headSection(
        headFields({ head: ({ variant }) => variant === 'rows' }),
        ownTextField('subtitle'),
      ),
      showsSection(
        fieldRow(boolField('show_count'), boolField('show_culprit')),
        fieldRow(boolField('show_duration'), boolField('compact')),
        // in what order, and how many before the rest folds into the overview
        fieldRow(
          choiceField('order', [
            ['severity', 'alerts.o_severity'],
            ['config', 'alerts.o_config'],
          ]),
          numberField('max_alerts', 1, 30),
        ),
        // how often the banner turns, and where a snooze is kept
        fieldRow(
          numberField('rotate', 0, 60),
          choiceField('snooze', [
            ['user', 'alerts.o_person'],
            ['device', 'alerts.o_this_device'],
            ['house', 'alerts.o_house'],
            ['off', 'option.off'],
          ]),
        ),
        emptyFields(),
      ),
      appearanceSection(...colourFields()),
      // the overview of every alert where none is chosen
      actionFields({ tap: null, hold: null }),
    ],
    ...cardLabels(),
  };
}
