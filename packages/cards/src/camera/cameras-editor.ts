import { strings, type HaFormSchemaItem, type LovelaceConfigForm } from '@fluvy/core';
import { CAMERA_RATIOS } from '../devices-family.js';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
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
  holdsDevice,
  iconField,
  itemToggleField,
  listed,
  nameIconFields,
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
import { EMPTY_KEYS } from '../shared/lists.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import type { CameraItem, CamerasCardConfig } from './cameras-card.js';

/** The Cameras card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('cameras');

/**
 * A camera's fields in the rows editor; with its speaker round's (#348) where its tile can stream, its own say over the
 * card's.
 */
const cameraFields = (sound: boolean): HaFormSchemaItem[] => [
  entityField(['camera']),
  nameIconFields(),
  fieldRow(
    entityField(['binary_sensor'], 'motion', false),
    selectField('status', ['auto', 'motion', 'state', 'none']),
  ),
  fieldRow(selectField('camera_view', ['auto', 'live']), numberField('refresh', 0.5, 300, 0.5)),
  sound
    ? fieldRow(selectField('fit_mode', ['cover', 'contain']), itemToggleField('audio'))
    : selectField('fit_mode', ['cover', 'contain']),
  fieldRow(toneField(), accentField('color', { item: 'own' })),
  // its hold the card's where it names none
  actionFields({ hold: null }),
];
const CAMERA_ITEM = cameraFields(false);
const CAMERA_SOUND = cameraFields(true);

/** The cameras have no entity of their own: the head's icon, the card's colours and actions are its base. */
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
export const keys = configKeys<CamerasCardConfig>()([
  'title',
  'subtitle',
  'cameras',
  'area',
  'variant',
  'columns',
  'camera_view',
  'max_live',
  'refresh',
  'aspect_ratio',
  'fit_mode',
  'status',
  'show_status',
  'show_live',
  'show_fullscreen',
  'show_audio',
  ...EMPTY_KEYS,
]);
export const lists: readonly RowsListSpec[] = [
  {
    key: 'cameras',
    alias: 'entities',
    title: 'cameras.title',
    domains: ['camera'],
    // how the cameras that say no name are named stands over them
    fields: ['names'],
    keys: [
      'entity',
      'name',
      'icon',
      'motion',
      'status',
      'camera_view',
      'refresh',
      'fit_mode',
      'audio',
      'tone',
      'color',
      'tap_action',
      'hold_action',
      'double_tap_action',
    ],
    schema: CAMERA_SOUND,
    // its speaker round where its tile can stream (a grid's, the card's or its own live view)
    schemaOf: (item, card = {}) =>
      (card['variant'] ?? 'grid') === 'grid' &&
      (item['camera_view'] ?? card['camera_view']) === 'live'
        ? CAMERA_SOUND
        : CAMERA_ITEM,
  },
];

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({
  variant: 'grid',
  columns: 'auto',
  camera_view: 'auto',
  max_live: 4,
  refresh: 10,
  aspect_ratio: '16:9',
  fit_mode: 'cover',
  status: 'auto',
  show_status: true,
  show_live: true,
  show_fullscreen: true,
  show_audio: false,
});
export function getConfigForm(): LovelaceConfigForm {
  const variant = (data: Readonly<Record<string, unknown>>): unknown => data['variant'];
  // some picture streams: the card's, or a camera's
  const live = (data: Readonly<Record<string, unknown>>): boolean =>
    data['camera_view'] === 'live' ||
    listed(data, 'cameras', 'entities').some(
      (entry) => (entry as CameraItem | null)?.camera_view === 'live',
    );
  return {
    schema: [
      // the cameras it lists, else its area's
      { name: 'area', selector: { area: {} } },
      fieldRow(textField('title'), iconField()),
      fieldRow(
        selectField('variant', ['grid', 'list', 'compact']),
        onlyWhen(
          (data) => variant(data) !== 'list',
          selectField('columns', ['auto', '1', '2', '3', '4']),
        ),
      ),
      entitiesField('entities', ['camera']),
      headSection(headFields(), ownTextField('subtitle')),
      showsSection(
        // the cameras' names, the list's or the area's
        onlyWhen(holdsDevice('cameras', 'entities', 'camera'), namesField()),
        // their pictures, still or live, and their shape
        fieldRow(
          selectField('camera_view', ['auto', 'live']),
          numberField('refresh', 0.5, 300, 0.5),
        ),
        // how many stream at once, only where some do, and their tiles' sound
        onlyWhen(
          live,
          fieldRow(
            numberField('max_live', 0, 12),
            onlyWhen((data) => (variant(data) ?? 'grid') === 'grid', boolField('show_audio')),
          ),
        ),
        onlyWhen(
          (data) => variant(data) !== 'list',
          fieldRow(
            selectField('aspect_ratio', CAMERA_RATIOS, { custom: true }),
            selectField('fit_mode', ['cover', 'contain']),
          ),
        ),
        // what each picture says over it
        onlyWhen(
          (data) => variant(data) !== 'compact',
          fieldRow(
            boolField('show_status'),
            onlyWhen(
              (data) => data['show_status'] !== false,
              selectField('status', ['auto', 'motion', 'state', 'none']),
            ),
          ),
        ),
        fieldRow(
          boolField('show_live'),
          onlyWhen(
            (data) => variant(data) !== 'list' && variant(data) !== 'compact',
            boolField('show_fullscreen'),
          ),
        ),
        emptyFields(),
      ),
      appearanceSection(...colourFields()),
      // a card of many: its head goes only where its tap says; its hold is its round's
      actionFields({ icon: true, many: true }),
    ],
    ...editorLabels(
      s,
      {
        motion: 'editor_motion',
        status: 'editor_status',
        show_status: 'editor_show_status',
        max_live: 'editor_max_live',
        show_live: 'editor_show_live',
        show_fullscreen: 'editor_show_fullscreen',
        show_audio: 'editor_show_audio',
        audio: 'editor_show_audio',
      },
      { refresh: 'camera.refresh' },
    ),
  };
}
