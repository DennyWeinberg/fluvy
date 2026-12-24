import { strings, type LovelaceConfigForm } from '@fluvy/core';
import { APPLIANCES_MAX_ROWS } from '../appliances-family.js';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  accentField,
  actionFields,
  appearanceSection,
  boolField,
  cardSurfaceFields,
  degreesField,
  TEMPERATURE_BASE,
  unavailableField,
  editorLabels,
  editorWord,
  emptyFields,
  entityField,
  fieldRow,
  iconField,
  nameIconFields,
  numberField,
  onlyWhen,
  headFields,
  headSection,
  headShown,
  showsSection,
  textField,
  toneField,
  ownTextField,
} from '../shared/form.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import {
  choiceField,
  confirmField,
  listConfirmHelper,
  deviceField,
  kindField,
  option,
  pictureMinField,
} from './form.js';
import type { AppliancesCardConfig } from './appliances-card.js';

/** The Appliances card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('appliance');

type Form = Readonly<Record<string, unknown>>;

/**
 * Whether the list draws a head and a surface of its own, as its editor's form says: always but as whole cards, which
 * stand alone and draw the list's head only while there is nothing to show (never, where an empty list hides).
 */
const headed = ({ variant, hide_empty }: Form): boolean =>
  variant !== 'cards' || hide_empty !== true;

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
  ...TEMPERATURE_BASE,
  ...ACTIONS_BASE,
  'show_icon',
  'name_lines',
  ...ICON_ACTIONS_BASE,
];
export const keys = configKeys<AppliancesCardConfig>()([
  'title',
  'subtitle',
  'variant',
  'picture',
  'picture_min',
  'confirm',
  'appliances',
  'max_rows',
  'show',
  'sort',
  'show_count',
  'show_head',
  'empty_text',
  'hide_empty',
]);
export const lists: readonly RowsListSpec[] = [
  {
    key: 'appliances',
    idKey: 'device',
    also: ['entity'],
    title: 'appliance.editor_appliances',
    keys: [
      'device',
      'entity',
      'name',
      'icon',
      'color',
      'kind',
      'tap_action',
      'hold_action',
      'double_tap_action',
    ],
    computeLabel: (schema) =>
      schema.name === 'device'
        ? editorWord('appliance.editor_device')
        : schema.name === 'kind'
          ? editorWord('appliance.editor_kind')
          : undefined,
    picker: deviceField(),
    schema: [
      deviceField(),
      entityField(undefined, 'entity', false),
      nameIconFields(),
      fieldRow(accentField('color', { item: 'own' }), kindField()),
      actionFields(),
    ],
  },
];
export const defaults: EditorDefaults = (config) => ({
  show_head: true,
  variant: 'rows',
  picture: 'art',
  picture_min: 'auto',
  // no `confirm`: its appliances ask as each kind does (`listConfirmHelper` says so), which one list cannot show
  max_rows: APPLIANCES_MAX_ROWS,
  show: 'all',
  sort: config['variant'] === 'cards' ? 'none' : 'state',
  show_count: true,
  hide_empty: false,
});
export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      onlyWhen(headed, fieldRow(textField('title'), iconField())),
      choiceField('variant', [
        option('rows'),
        option('compact'),
        option('tiles'),
        ['cards', 'appliance.o_cards'],
      ]),
      // the head's line counts what runs, what is done, what rests
      headSection(
        onlyWhen(headed, headFields({ head: true })),
        onlyWhen(headed, fieldRow(ownTextField('subtitle'), boolField('show_count'))),
      ),
      showsSection(
        fieldRow(
          choiceField('show', [option('all'), ['active', 'appliance.o_busy']]),
          choiceField('sort', [
            ['state', 'appliance.o_status'],
            option('name'),
            ['none', 'appliance.o_listed'],
          ]),
        ),
        // whole cards are every one there is: no fold
        onlyWhen(({ variant }) => variant !== 'cards', numberField('max_rows', 1, 30)),
        // a picture is a tile's and a whole card's: a row has its circle
        onlyWhen(
          ({ variant }) => variant === 'tiles' || variant === 'cards',
          choiceField('picture', [
            ['art', 'appliance.o_picture'],
            ['icon', 'appliance.o_icon'],
            option('none'),
          ]),
        ),
        onlyWhen(
          ({ variant, picture }) =>
            (variant === 'tiles' || variant === 'cards') && picture !== 'none',
          pictureMinField(),
        ),
        // a whole card's buttons are the list's only commands: what they ask before
        onlyWhen(({ variant }) => variant === 'cards', confirmField()),
        emptyFields(),
      ),
      appearanceSection(
        onlyWhen(headed, fieldRow(toneField(), accentField())),
        onlyWhen(headed, accentField('card_color', { none: true })),
        ...cardSurfaceFields(),
        fieldRow(unavailableField(), degreesField('named')),
      ),
      // the head's taps, where it shows one: each appliance opens its own
      onlyWhen((form) => headed(form) && headShown(form), actionFields({ icon: true, many: true })),
    ],
    ...editorLabels(s, {
      show: 'editor_show',
      sort: 'editor_sort',
      empty_text: 'editor_empty_text',
      hide_empty: 'editor_hide_empty',
      picture: 'editor_picture',
      picture_min: 'editor_picture_min',
      confirm: 'editor_confirm',
    }),
    // what its appliances ask before where it names nothing, and a command it does not know
    computeHelper: listConfirmHelper,
  };
}
