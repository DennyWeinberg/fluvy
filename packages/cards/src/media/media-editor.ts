import { resolveEntity, type LovelaceConfigForm } from '@fluvy/core';
import { ENTITY_BASE, SLIDER_BASE } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  choiceField,
  colourFields,
  entityField,
  fieldRow,
  formLabels,
  headSection,
  nameIconFields,
  onlyWhen,
  ownTextField,
  rowsFields,
  rowsList,
  selectField,
  sheetDialDefault,
  showsSection,
  sliderFields,
  textField,
} from '../shared/form.js';
import { hasPower, MEDIA } from '../shared/media.js';
import { controlsField } from '../shared/media-fields.js';
import {
  PART_WORDS,
  PARTS_LABELS,
  buttonsList,
  partsEditor,
  quickFields,
  quickList,
} from '../shared/parts-editor.js';
import type { EditorChoices, EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { MEDIA_SECTIONS, mediaSections } from '../media-family.js';
import { MINI_CONTROLS, VARIANTS, type MediaCardConfig } from './media-card.js';

/**
 * The Media card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard (its
 * lists of keys and of rounds are the forms', #284).
 */

/** The player and the hero, which draw the rows a card lists (#262) and their parts in an order of their own (#284): the mini row draws neither. */
const notMini = ({ variant }: Readonly<Record<string, unknown>>): boolean => variant !== 'mini';

/** The card's parts in an order of its own (#284), each by its word. */
const parts = partsEditor(MEDIA_SECTIONS, mediaSections, {
  head: PART_WORDS.head,
  seek: 'media.position',
  transport: 'editor.controls',
  volume: 'media.volume',
  sources: 'media.source',
  rows: PART_WORDS.rows,
  buttons: PART_WORDS.buttons,
  quick_actions: PART_WORDS.quick_actions,
});

export const base = [...ENTITY_BASE, ...SLIDER_BASE];

export const keys = configKeys<MediaCardConfig>()([
  'variant',
  'source_style',
  'show_source',
  'show_volume',
  'show_power',
  'controls',
  'image',
  'image_mode',
  'secondary',
  'rows',
  'show_rows',
  'max_rows',
  'sheet_dial',
  'sections',
  'buttons',
  'quick_actions',
  'show_quick_states',
  'quick_state_position',
]);

/** The rows it lists under the player and the hero (#262), its keys and its quick actions (#284): the mini row has none. */
export const lists: readonly RowsListSpec[] = [
  rowsList(notMini),
  buttonsList(notMini),
  quickList(notMini),
];

/** What the card does for a key left out, shown in the editor: the power round is offered where the player has one. */
export const defaults: EditorDefaults = (config, hass) => {
  const view = resolveEntity(hass, typeof config['entity'] === 'string' ? config['entity'] : '');
  return {
    variant: 'full',
    source_style: 'full',
    show_source: true,
    show_volume: true,
    show_power: view.stateObj ? hasPower(view) : true,
    controls: [...MINI_CONTROLS],
    image_mode: 'fallback',
    show_rows: true,
    sheet_dial: sheetDialDefault('media'),
    sections: parts.standing(config),
    show_quick_states: false,
    quick_state_position: 'under',
  };
};

/** The list of parts holds the ones the card can draw for its config. */
export const choices: EditorChoices = (config) => ({ sections: parts.choices(config) });

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entityField(['media_player']),
      nameIconFields(),
      selectField('variant', VARIANTS),
      headSection(
        ownTextField('secondary'),
        // the person's own picture, and when it shows: where the player has no artwork, or always
        fieldRow(
          textField('image'),
          onlyWhen(
            (data) => Boolean(data['image']),
            choiceField('image_mode', [
              ['fallback', 'media.o_fallback'],
              ['always', 'option.always'],
            ]),
          ),
        ),
      ),
      showsSection(
        // the card's parts in an order of its own (#284): the ones it can draw, dragged into order, the rest left out
        onlyWhen(notMini, parts.field),
        fieldRow(parts.partSwitch('show_source'), selectField('source_style', ['full', 'chips'])),
        fieldRow(parts.partSwitch('show_volume'), boolField('show_power')),
        controlsField(),
        ...rowsFields(notMini, parts.partSwitch('show_rows')),
        // what the quick actions say of their state, and where (#284, as a room's)
        ...quickFields(notMini),
      ),
      appearanceSection(
        ...colourFields(),
        // the volume's style, where the row shows (the mini has none)
        ...sliderFields().map((row) =>
          onlyWhen(({ show_volume, variant }) => show_volume !== false && variant !== 'mini', row),
        ),
      ),
      // its sheet's dial is its volume: none to keep for a player whose volume cannot be set
      actionFields({
        dial: (data, hass) => {
          const view = resolveEntity(hass, String(data['entity']));
          return !view.stateObj || view.supports(MEDIA.VOLUME_SET);
        },
      }),
    ],
    ...formLabels({ ...PARTS_LABELS, image_mode: 'media.editor_image_mode' }),
  };
}
