import { strings, type LovelaceConfigForm } from '@fluvy/core';
import { HEAD_BASE } from '../shared/base.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  editorLabels,
  entityField,
  fieldRow,
  nameIconFields,
  numberField,
  onlyWhen,
  ownTextField,
  rowsFields,
  rowsList,
  selectField,
  headFields,
  headSection,
  showsSection,
} from '../shared/form.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { configKeys } from '../shared/config.js';
import { CAMERA_RATIOS } from '../devices-family.js';
import type { CameraCardConfig } from './camera-card.js';

/** The Camera card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('camera');

export const base = HEAD_BASE;
export const keys = configKeys<CameraCardConfig>()([
  'rows',
  'show_rows',
  'max_rows',
  'refresh',
  'subtitle',
  'camera_view',
  'aspect_ratio',
  'fit_mode',
  'show_audio',
]);
export const lists: readonly RowsListSpec[] = [rowsList()];

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({
  camera_view: 'auto',
  aspect_ratio: '16:9',
  fit_mode: 'cover',
  show_audio: false,
  show_rows: true,
});
export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entityField(['camera']),
      nameIconFields(),
      headSection(headFields(), ownTextField('subtitle')),
      // its picture, still or live, its shape, and the rows under it
      showsSection(
        fieldRow(
          selectField('camera_view', ['auto', 'live']),
          numberField('refresh', 0.5, 300, 0.5),
        ),
        // its sound, where its stream plays
        onlyWhen((data) => data['camera_view'] === 'live', boolField('show_audio')),
        fieldRow(
          selectField('aspect_ratio', CAMERA_RATIOS, { custom: true }),
          selectField('fit_mode', ['cover', 'contain']),
        ),
        ...rowsFields(),
      ),
      appearanceSection(...colourFields()),
      actionFields({ icon: true }),
    ],
    ...editorLabels(s, { refresh: 'refresh' }, { show_audio: 'cameras.editor_show_audio' }),
  };
}
