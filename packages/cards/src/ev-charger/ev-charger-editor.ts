import { strings, type LovelaceConfigForm } from '@fluvy/core';
import { BADGE_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  editorLabels,
  entityField,
  fieldRow,
  hasLadder,
  headSection,
  iconField,
  nameField,
  NUMBER_DEFAULTS,
  numberFields,
  headFields,
  onlyWhen,
  READING_BASE,
  readingFields,
  showsSection,
  textField,
  unitChoicesOf,
  ownTextField,
} from '../shared/form.js';
import type { EditorDefaults } from '../shared/rows-editor.js';
import type { EvChargerCardConfig } from './ev-charger-card.js';

/** The Car charger card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('ev-charger', 'energy-flow');

export const base: readonly BaseKey[] = [...BADGE_BASE, ...READING_BASE];
export const keys = configKeys<EvChargerCardConfig>()([
  'invert',
  'level',
  'target',
  'ready_by',
  'session_energy',
  'status',
  'vehicle',
  'subtitle',
  'solar_share',
  'mode',
  'unit',
  'decimals',
]);
/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({ invert: false, ...NUMBER_DEFAULTS });
/** The units the editor offers are the charger's sensor's class's. */
export const choices = unitChoicesOf;
export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entityField(['sensor']),
      boolField('invert'),
      fieldRow(nameField(), iconField()),
      // the line under its name: its own words, or the car's name after its status
      headSection(
        headFields({ badge: true }),
        fieldRow(ownTextField('subtitle'), textField('vehicle')),
      ),
      showsSection(
        fieldRow(
          entityField(['sensor'], 'level', false),
          entityField(['sensor', 'binary_sensor'], 'status', false),
        ),
        fieldRow(textField('target'), textField('ready_by')),
        fieldRow(
          entityField(['sensor'], 'session_energy', false),
          entityField(['sensor'], 'solar_share', false),
        ),
        entityField(['select', 'input_select'], 'mode', false),
        numberFields({ when: hasLadder }),
      ),
      appearanceSection(
        ...colourFields(),
        // the car's charge is the card's one reading on a ruler: how it is drawn is a choice only where it is read
        onlyWhen(({ level }) => Boolean(level), readingFields()),
      ),
      actionFields({ icon: true }),
    ],
    ...editorLabels(s, {
      entity: 'editor_entity',
      invert: 'editor_invert',
      level: 'editor_level',
      target: 'editor_target',
      ready_by: 'editor_ready_by',
      session_energy: 'editor_session_energy',
      status: 'editor_status',
      vehicle: 'editor_vehicle',
      solar_share: 'editor_solar_share',
      mode: 'editor_mode',
    }),
  };
}
