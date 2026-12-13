import type { LovelaceConfigForm } from '@fluvy/core';
import { HEAD_BASE } from '../shared/base.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  choiceField,
  colourFields,
  entityField,
  fieldRow,
  formLabels,
  nameIconFields,
  onlyWhen,
  ownTextField,
  headFields,
  headSection,
  showsSection,
} from '../shared/form.js';
import { configKeys } from '../shared/config.js';
import type { EditorDefaults } from '../shared/rows-editor.js';
import type { TodoCardConfig } from './todo-card.js';

/** The todo card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

export const base = HEAD_BASE;

export const keys = configKeys<TodoCardConfig>()([
  'subtitle',
  'show_completed',
  'show_add',
  'show_due',
  'due_date_period',
  'show_undated',
  'display_order',
]);

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({
  show_add: true,
  show_due: true,
  show_completed: true,
  show_undated: false,
  display_order: 'none',
});

/**
 * The period the list is filtered to (#357): Home Assistant's own control, as its to-do list card offers it — its
 * periods in its words, and a period of the person's own (`day` and 6) as the YAML it is.
 */
const periodField = {
  name: 'due_date_period',
  selector: {
    period: {
      options: [
        'today',
        'tomorrow',
        'this_week',
        'next_week',
        'this_month',
        'next_month',
        'next_7d',
        'next_30d',
        'none',
      ],
    },
  },
};

/** The order the items stand in, Home Assistant's values in Fluvy's words. */
const orderField = choiceField('display_order', [
  ['none', 'editor.order_none'],
  ['alpha_asc', 'editor.order_alpha_asc'],
  ['alpha_desc', 'editor.order_alpha_desc'],
  ['duedate_asc', 'editor.order_due_asc'],
  ['duedate_desc', 'editor.order_due_desc'],
]);

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entityField(['todo']),
      nameIconFields(),
      // the head's line and its "+"
      headSection(headFields(), fieldRow(ownTextField('subtitle'), boolField('show_add'))),
      showsSection(
        fieldRow(boolField('show_completed'), boolField('show_due')),
        // the items due within a period, in an order of their own (#357); the undated kept only while a period filters
        fieldRow(periodField, orderField),
        onlyWhen(({ due_date_period }) => due_date_period != null, boolField('show_undated')),
      ),
      appearanceSection(...colourFields()),
      actionFields({ icon: true }),
    ],
    ...formLabels({}),
  };
}
