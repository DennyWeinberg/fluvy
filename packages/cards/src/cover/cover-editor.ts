import { strings, type HomeAssistant, type LovelaceConfigForm } from '@fluvy/core';
import { BADGE_BASE, SLIDER_BASE } from '../shared/base.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  choiceField,
  colourFields,
  editorLabels,
  entityField,
  fieldRow,
  headFields,
  headSection,
  nameIconFields,
  numberField,
  onlyWhen,
  orderedField,
  ownTextField,
  rowsFields,
  rowsList,
  sectionField,
  selectField,
  sheetDialDefault,
  showsSection,
  sliderFields,
  stateLabels,
  stateTintFields,
  textField,
} from '../shared/form.js';
import { configKeys } from '../shared/config.js';
import {
  PART_WORDS,
  PARTS_LABELS,
  buttonsList,
  partsEditor,
  quickFields,
  quickList,
} from '../shared/parts-editor.js';
import { STATE_TINT_KEYS } from '../shared/state-tint.js';
import type { EditorChoices, EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import {
  COVER_SECTIONS,
  coverSections,
  type CoverSection,
  OPEN_TILT,
  CLOSE_TILT,
  SET_POSITION,
  SET_TILT_POSITION,
  USUAL,
} from '../cover-family.js';
import type { CoverCardConfig } from './cover-card.js';

/** The cover card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const coverStrings = strings('cover');

export const base = [...BADGE_BASE, ...SLIDER_BASE];

/** A cover's states, as Home Assistant writes them (a valve's are the same): what the editor offers a colour for. */
const STATES = ['open', 'closed', 'opening', 'closing'];

/** The card's parts in an order of its own (#284), each by its word. */
const parts = partsEditor(COVER_SECTIONS, (config) => coverSections(config), {
  head: PART_WORDS.head,
  position: 'editor.position',
  controls: 'editor.controls',
  position_presets: 'editor.position_presets',
  tilt: 'editor.tilt',
  tilt_presets: 'editor.tilt_presets',
  favorites: 'editor.favorites',
  rows: PART_WORDS.rows,
  buttons: PART_WORDS.buttons,
  quick_actions: PART_WORDS.quick_actions,
});

export const keys = configKeys<CoverCardConfig>()([
  'subtitle',
  'variant',
  'favorites',
  'favorites_style',
  'show_tilt',
  'show_favorites',
  'tilt_angle',
  ...STATE_TINT_KEYS,
  'tilt_style',
  'tilt_presets',
  'position_presets',
  'invert_position',
  'invert_tilt',
  'direction',
  'open_label',
  'closed_label',
  'rows',
  'show_rows',
  'max_rows',
  'sheet_dial',
  'confirm',
  'sections',
  'buttons',
  'quick_actions',
  'show_quick_states',
  'quick_state_position',
]);

export const lists: readonly RowsListSpec[] = [
  {
    key: 'favorites',
    idKey: 'name',
    title: 'editor.favorites',
    keys: ['name', 'position', 'tilt'],
    schema: [
      textField('name'),
      fieldRow(numberField('position', 0, 100), numberField('tilt', 0, 100)),
    ],
  },
  // the rows it lists under its favourites (#262), on the full and the horizontal card (`full`, read as it is asked)
  rowsList((data) => full(data)),
  // the keys and the quick actions (#284), on every card
  buttonsList(),
  quickList(),
];

/**
 * What the editor shows where the config says nothing: what the card does then — its parts in its order, the tilt over
 * the commands of a cover that takes no position.
 */
export const defaults: EditorDefaults = (config, hass) => ({
  variant: 'full',
  favorites_style: 'full',
  show_tilt: true,
  show_favorites: true,
  tilt_style: 'steps',
  direction: 'up',
  invert_position: false,
  invert_tilt: false,
  confirm: false,
  show_rows: true,
  sheet_dial: sheetDialDefault('cover'),
  sections: coverSections({ ...config, type: '', sections: undefined }, sets(config, hass)).filter(
    (part) => coverDraws(part, config, hass),
  ),
  show_quick_states: false,
  quick_state_position: 'under',
});

/** The list of parts holds the ones the card can draw for its config and what the cover does. */
export const choices: EditorChoices = (config, hass) => ({
  sections: parts.choices(config).filter(({ value }) => coverDraws(value, config, hass)),
});

type Data = Readonly<Record<string, unknown>>;

/** What the cover does, as Home Assistant describes it; its usual parts where it is not there to say. */
const features = (data: Data, hass?: HomeAssistant): number => {
  const state = hass?.states[String(data['entity'])];
  const said = Number(state?.attributes['supported_features']);
  return state && Number.isFinite(said) ? said : USUAL | SET_TILT_POSITION;
};

/**
 * The full card draws the position and the tilt, as the horizontal one does (#244); the compact one, the head and the
 * commands.
 */
const full = (data: Data): boolean =>
  data['variant'] === undefined || data['variant'] === 'full' || data['variant'] === 'horizontal';
/** A cover that takes a position: what its details sheet sets on its dial. */
const sets = (data: Data, hass?: HomeAssistant): boolean =>
  (features(data, hass) & SET_POSITION) !== 0;
/** The full card of one. */
const positioned = (data: Data, hass?: HomeAssistant): boolean => full(data) && sets(data, hass);
/** …that tilts its slats, and shows it. */
const tilted = (data: Data, hass?: HomeAssistant): boolean =>
  full(data) &&
  data['show_tilt'] !== false &&
  !String(data['entity']).startsWith('valve.') &&
  (features(data, hass) & (SET_TILT_POSITION | OPEN_TILT | CLOSE_TILT)) !== 0;
/**
 * A cover that sets its slats to an angle, whatever its card draws (its details sheet's ruler does): what the tilt's
 * degrees say.
 */
const turnsSlats = (data: Data, hass?: HomeAssistant): boolean =>
  !String(data['entity']).startsWith('valve.') && (features(data, hass) & SET_TILT_POSITION) !== 0;
/** The full card's tilt, to an angle: its slats and its presets need one. */
const angled = (data: Data, hass?: HomeAssistant): boolean =>
  tilted(data, hass) && turnsSlats(data, hass);

/**
 * Whether the cover has something to draw in a part of the card (#284): its position and its presets where it takes
 * one, its tilt where it tilts its slats, the tilt's presets where it sets them to an angle; the rest are the card's
 * own.
 */
const coverDraws = (part: CoverSection, data: Data, hass?: HomeAssistant): boolean =>
  part === 'position' || part === 'position_presets'
    ? sets(data, hass)
    : part === 'tilt'
      ? tilted(data, hass)
      : part !== 'tilt_presets' || angled(data, hass);

/** A preset's choices: the quarters, each as the card says it; any other percent typed. */
const PRESETS = [0, 25, 50, 75, 100].map((value) => ({
  value: String(value),
  label: `${value} %`,
}));

/**
 * The position and the tilt (#203), folded: what the position counts and whether the cover reports it turned round,
 * the ruler's ends in words of the person's own, its presets; then the tilt as steps or its slats, turned round, in
 * degrees, its presets. Each only where the cover can act on it.
 */
const positionTiltFields = () =>
  onlyWhen(
    (data, hass) => positioned(data, hass) || tilted(data, hass) || turnsSlats(data, hass),
    sectionField('editor.position_tilt', [
      onlyWhen(
        positioned,
        fieldRow(
          choiceField('direction', [
            ['up', 'editor.direction_up'],
            ['down', 'editor.direction_down'],
          ]),
          { ...boolField('invert_position'), helper: 'editor.invert_helper' },
        ),
      ),
      onlyWhen(positioned, orderedField('position_presets', PRESETS, { custom: true })),
      onlyWhen(positioned, fieldRow(textField('open_label'), textField('closed_label'))),
      onlyWhen(
        angled,
        fieldRow(
          choiceField('tilt_style', [
            ['steps', 'editor.tilt_steps'],
            ['slats', 'editor.tilt_slats'],
          ]),
          boolField('invert_tilt'),
        ),
      ),
      onlyWhen(turnsSlats, numberField('tilt_angle', 0, 360)),
      onlyWhen(angled, orderedField('tilt_presets', PRESETS, { custom: true })),
    ]),
  );

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entityField(['cover', 'valve']),
      nameIconFields(),
      choiceField('variant', [
        ['full', 'option.full'],
        ['compact', 'option.compact'],
        ['horizontal', 'editor.horizontal'],
      ]),
      headSection(headFields({ badge: true }), ownTextField('subtitle')),
      showsSection(
        // the card's parts in an order of its own (#284): the ones it can draw, dragged into order, the rest left out
        parts.field,
        parts.partSwitch('show_tilt'),
        fieldRow(
          parts.partSwitch('show_favorites'),
          selectField('favorites_style', ['full', 'chips']),
        ),
        // the list is edited item by item (the rows editor takes the field out of the form)
        { name: 'favorites', selector: { object: {} } },
        ...rowsFields(full, parts.partSwitch('show_rows')),
        // what the quick actions say of their state, and where (#284, as a room's)
        ...quickFields(),
      ),
      positionTiltFields(),
      appearanceSection(
        ...colourFields(),
        ...stateTintFields(STATES),
        // its position ruler's style, where the full card draws one
        ...sliderFields().map((row) => onlyWhen(full, row)),
      ),
      // what sends it somewhere asks first where asked (#384), as a tile's switch
      actionFields({ icon: true, dial: sets, asks: () => true }),
    ],
    ...stateLabels(
      editorLabels(coverStrings, { tilt_angle: 'tilt_angle' }, PARTS_LABELS),
      STATES,
      'cover',
    ),
  };
}
