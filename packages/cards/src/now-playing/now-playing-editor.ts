import { resolveEntity, type LovelaceConfigForm } from '@fluvy/core';
import {
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  entityField,
  fieldRow,
  formLabels,
  nameIconFields,
  showsSection,
} from '../shared/form.js';
import { ENTITY_BASE } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import { hasPower } from '../shared/media.js';
import type { EditorDefaults } from '../shared/rows-editor.js';
import { controlsField } from '../shared/media-fields.js';
import { DEFAULT_CONTROLS, type NowPlayingCardConfig } from './now-playing-card.js';

/** The Now playing card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

/** Every entity card's base, as the card had it of `Card`. */
export const base = ENTITY_BASE;
export const keys = configKeys<NowPlayingCardConfig>()(['show_volume', 'show_power', 'controls']);
export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entityField(['media_player']),
      nameIconFields(),
      showsSection(fieldRow(boolField('show_volume'), boolField('show_power')), controlsField()),
      appearanceSection(...colourFields()),
      actionFields(),
    ],
    ...formLabels({}),
  };
}
/** What the card does for a key left out, shown in the editor: the power round is offered where the player has one. */
export const defaults: EditorDefaults = (config, hass) => {
  const view = resolveEntity(hass, typeof config['entity'] === 'string' ? config['entity'] : '');
  return {
    show_volume: true,
    show_power: view.stateObj ? hasPower(view) : true,
    controls: [...DEFAULT_CONTROLS],
  };
};
