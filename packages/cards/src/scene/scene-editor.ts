import type { LovelaceConfigForm } from '@fluvy/core';
import { ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  entityField,
  fieldRow,
  formLabels,
  headSection,
  nameIconFields,
  ownTextField,
} from '../shared/form.js';
import { configKeys } from '../shared/config.js';
import type { EditorDefaults } from '../shared/rows-editor.js';
import { DOMAINS, type SceneCardConfig } from './scene-card.js';

/** The scene card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

/**
 * A tap on the tile runs the scene, where it names no tap of its own: of the base it honours the entity, its name and
 * icon, its colours and what it answers.
 */
export const base: readonly BaseKey[] = [
  'entity',
  'name',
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
];

export const keys = configKeys<SceneCardConfig>()(['subtitle', 'show_subtitle']);

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({ show_subtitle: true });

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entityField(DOMAINS),
      nameIconFields(),
      headSection(fieldRow(ownTextField('subtitle'), boolField('show_subtitle'))),
      appearanceSection(...colourFields()),
      // a tap runs the scene where none is chosen
      actionFields({ tap: null }),
    ],
    ...formLabels({}),
  };
}
