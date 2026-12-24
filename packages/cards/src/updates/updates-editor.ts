import { strings, type LovelaceConfigForm } from '@fluvy/core';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  editorLabels,
  emptyFields,
  entitiesField,
  entityField,
  fieldRow,
  holdsDevice,
  iconField,
  headFields,
  headSection,
  headShown,
  namesField,
  numberField,
  onlyWhen,
  showsSection,
  textField,
  ownTextField,
} from '../shared/form.js';
import { configKeys } from '../shared/config.js';
import { EMPTY_KEYS } from '../shared/lists.js';
import type { EditorDefaults } from '../shared/rows-editor.js';
import type { UpdatesCardConfig } from './updates-card.js';

/** The updates card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('updates');

/** A card of many updates has no entity of its own: its head's icon, tone and colour, and what its head answers. */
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

export const keys = configKeys<UpdatesCardConfig>()([
  'title',
  'subtitle',
  'show_up_to_date',
  'max_rows',
  'show_head',
  'toggle',
  'toggle_secondary',
  ...EMPTY_KEYS,
]);

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({ show_head: true, show_up_to_date: false });

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entitiesField('entities', ['update'], true),
      fieldRow(textField('title'), iconField()),
      headSection(headFields({ badge: true, head: true }), ownTextField('subtitle')),
      showsSection(
        // how the updates are named: an update's own name says little beside its device's
        onlyWhen(holdsDevice('entities'), namesField()),
        // the updates that are current too, and the rows before the rest folds away (#290)
        fieldRow(boolField('show_up_to_date'), numberField('max_rows', 1)),
        // a switch under the list, and its words
        fieldRow(
          entityField(['input_boolean', 'switch', 'automation'], 'toggle', false),
          textField('toggle_secondary'),
        ),
        emptyFields(),
      ),
      appearanceSection(...colourFields()),
      // the head's taps, where it shows one: each update answers its own
      onlyWhen(headShown, actionFields({ icon: true, many: true })),
    ],
    // this card's own options are worded by its own strings
    ...editorLabels(
      s,
      {
        show_up_to_date: 'show_up_to_date',
        toggle: 'toggle',
        toggle_secondary: 'toggle_secondary',
      },
      {},
    ),
  };
}
