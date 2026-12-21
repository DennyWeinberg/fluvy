import { resolveEntity, restIcon, strings, type LovelaceConfigForm } from '@fluvy/core';
import { roundsList } from '../room/room-editor.js';
import { ruled, tintsAtRest } from '../tile/tile-card.js';
import { READOUTS, TILE_ROUNDS } from '../tile/tile-editor.js';
import { ENTITY_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  drawsSwitch,
  editorLabels,
  editorLanguage,
  editorWord,
  entitiesField,
  entityField,
  entityPictureField,
  fieldRow,
  headSection,
  iconField,
  onlyWhen,
  selectField,
  showsSection,
  sinceChoices,
  sinceField,
  switches,
  asksFirst,
  textField,
  tintField,
} from '../shared/form.js';
import type { EditorChoices, EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { restIconField, tileHeadFields } from '../tiles/tiles-editor.js';
import { KEYWORDS, VARIANTS, type TemplateCardConfig } from './template-card.js';

/** The template card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('template');

/** What the editor says under a field that takes a template. */
const HELPERS: Readonly<Record<string, () => string>> = {
  name: () => editorWord('editor.template_helper'),
  secondary: () => editorWord('editor.secondary_helper'),
  icon: () => s(editorLanguage(), 'editor.icon_helper'),
  picture: () => s(editorLanguage(), 'editor.picture_helper'),
  active: () => s(editorLanguage(), 'editor.active_helper'),
  color: () => s(editorLanguage(), 'editor.color_helper'),
};

export const base: readonly BaseKey[] = [
  ...ENTITY_BASE,
  'show_entity_picture',
  'name_lines',
  ...ICON_ACTIONS_BASE,
];

export const keys = configKeys<TemplateCardConfig>()([
  'secondary',
  'secondary_lines',
  'since',
  'active',
  'tint',
  'rest_icon',
  'variant',
  'show_switch',
  'switch_style',
  'readouts',
  'slider',
  'quick_actions',
  'picture',
  'confirm',
]);

export const defaults: EditorDefaults = (config) => ({
  variant: 'compact',
  show_entity_picture: false,
  name_lines: '1',
  show_switch: true,
  switch_style: 'toggle',
  slider: false,
  confirm: false,
  secondary: config['entity'] ? 'state' : 'none',
  secondary_lines: '1',
  since: '',
  active: 'auto',
  tint: 'on',
  rest_icon: restIcon(),
});

/** `since` offers the house's timestamp sensors, as the tile's does. */
export const choices: EditorChoices = sinceChoices;

/** Whether it has a line under its name: one asked for, else its entity's state (a tile of nothing has none). */
const saysLine = (data: Readonly<Record<string, unknown>>): boolean =>
  (data['secondary'] ?? (data['entity'] ? 'state' : 'none')) !== 'none';

/** Whether it draws the compact tile: its own variant, or the card look. */
const compact = (data: Readonly<Record<string, unknown>>): boolean =>
  data['variant'] === 'compact' || data['variant'] === 'card';

/**
 * Its readouts, item by item as the tile's are, where it draws them: a large tile's foot; and a compact tile's rounds
 * at its end, as the tile's (1.27, Discussion #262).
 */
export const lists: readonly RowsListSpec[] = [
  { ...READOUTS, when: (data) => data['variant'] === 'large' },
  roundsList('quick_actions', 'room-editor.quick_actions', compact, TILE_ROUNDS),
];

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      entityField(undefined, 'entity', false),
      fieldRow(textField('name'), iconField()),
      selectField('variant', VARIANTS),
      // its head, as a tile's: its switch where its entity is one that switches
      headSection(
        ...tileHeadFields(
          (data) => data['variant'] === 'large',
          (data) => switches(data['entity']),
          (data) => drawsSwitch(data['variant'], data['show_switch']) && switches(data['entity']),
        ),
      ),
      showsSection(
        // its line, and the lines it may take where it has one (#352)
        fieldRow(
          selectField('secondary', KEYWORDS, { custom: true }),
          onlyWhen(saysLine, selectField('secondary_lines', ['1', '2', '3', 'auto'])),
        ),
        // where the last change is read from: an entity's
        onlyWhen((data) => Boolean(data['entity']), sinceField()),
        // a compact tile its own slider where its entity is set to a level and it has no rocker, and rounds at its
        // end (1.27, Discussion #262); the readouts are edited item by item (the rows editor takes the lists out of
        // the form)
        onlyWhen(
          (data, hass) =>
            compact(data) &&
            !(switches(data['entity']) && data['switch_style'] === 'rocker') &&
            ruled(resolveEntity(hass, String(data['entity'] ?? ''))),
          boolField('slider'),
        ),
        { name: 'quick_actions', selector: { object: {} } },
        entitiesField('readouts', ['sensor']),
      ),
      // a picture in its circle's place (#341): its own, else its entity's where it has one; what lights it, and a
      // colour at rest, which needs a rest and something to show then (a colour, or a tone that washes); its icon at
      // rest (#321), where it rests
      appearanceSection(
        textField('picture'),
        onlyWhen((data) => !data['picture'], entityPictureField()),
        ...colourFields(),
        fieldRow(
          selectField('active', ['auto', 'always', 'never'], { custom: true }),
          onlyWhen(
            (data, hass) => data['active'] !== 'always' && tintsAtRest(data, hass),
            tintField(),
          ),
        ),
        onlyWhen((data) => data['active'] !== 'always', restIconField()),
      ),
      // a small tile's tap toggles what toggles, a large one's opens; its circle may be its switch; what switches it
      // may ask first (D#342)
      actionFields({
        icon: true,
        tap: null,
        iconTap: null,
        asks: (data) => asksFirst(data['entity']),
      }),
    ],
    ...editorLabels(
      s,
      { active: 'editor.active', secondary_lines: 'editor.secondary_lines' },
      {
        readouts: 'editor.readouts',
        slider: 'cards.slider',
        quick_actions: 'room-editor.quick_actions',
      },
    ),
    computeHelper: (schema) => HELPERS[schema.name]?.(),
  };
}
