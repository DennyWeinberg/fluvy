import type { HaFormSchemaItem, LovelaceConfigForm } from '@fluvy/core';
import type { BaseKey } from '../shared/base.js';
import {
  accentField,
  actionField,
  actionFields,
  appearanceSection,
  choiceField,
  editorWord,
  sectionField,
  entitiesField,
  entityField,
  exactField,
  fieldRow,
  formLabels,
  iconField,
  listed,
  nameField,
  onlyWhen,
  optionChoices,
  rowWhenField,
  selectField,
  textField,
  ownTextField,
} from '../shared/form.js';
import { configKeys } from '../shared/config.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import type { HeadingCardConfig } from './heading-card.js';

/** The heading card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

/**
 * A heading has no entity: its icon, the entities it counts (or draws as badges, whose colours are worn as named) and
 * the tap its meta answers are the base fields it honours.
 */
export const base: readonly BaseKey[] = ['icon', 'entities', 'tap_action', 'exact_colors'];

export const keys = configKeys<HeadingCardConfig>()([
  'title',
  'subtitle',
  'path',
  'variant',
  'heading_style',
]);

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({ variant: 'bar', heading_style: 'subtitle' });

/** A label is its words alone: its glyph, its meta and its tap are a title's and a subtitle's. */
const headed = ({ heading_style }: Readonly<Record<string, unknown>>): boolean =>
  heading_style !== 'label';

/** A heading of badges (#314): its entities are each a badge of their own, edited one by one. */
const badged = (data: Readonly<Record<string, unknown>>): boolean =>
  headed(data) && data['variant'] === 'badges';

/**
 * Whether its entities are edited one by one: as badges, or where a badge's keys stay on them (a heading back from
 * badges to its count), which Home Assistant's entity picker cannot hold — each then its entity alone.
 */
const oneByOne = (data: Readonly<Record<string, unknown>>): boolean =>
  badged(data) ||
  (headed(data) && listed(data, 'entities').some((entry) => typeof entry === 'object'));

/** An entity the heading counts: its id alone. */
const COUNTED: readonly HaFormSchemaItem[] = [entityField()];

/**
 * A badge's fields (#314): its entity, name and icon; how it is said — its icon and its words (the default), its icon
 * alone, its words alone — and what its words say (its state, when it changed, an attribute typed); its colour while
 * active (its state's by default, as Home Assistant's heading draws it); when it shows; what it answers.
 */
const BADGE: readonly HaFormSchemaItem[] = [
  entityField(),
  fieldRow(nameField(), iconField()),
  {
    name: 'state_display',
    selector: {
      select: {
        mode: 'dropdown',
        options: [
          { value: 'both', label: editorWord('editor.icon_and_words') },
          ...optionChoices(['icon', 'text']),
        ],
      },
    },
  },
  {
    name: 'state_content',
    selector: {
      select: {
        mode: 'dropdown',
        custom_value: true,
        options: [
          ...optionChoices(['state']),
          { value: 'last_changed', label: editorWord('option.last-changed') },
        ],
      },
    },
  },
  accentField('color', { item: 'own', state: true, none: true }),
  rowWhenField(),
  actionFields(),
];

/** The entities one by one: each a badge's fields while the heading draws them as badges, else its entity alone. */
export const lists: readonly RowsListSpec[] = [
  {
    key: 'entities',
    title: 'editor.entities',
    when: oneByOne,
    keys: [
      'entity',
      'name',
      'icon',
      'state_display',
      'state_content',
      'color',
      'show_when',
      'tap_action',
      'hold_action',
      'double_tap_action',
    ],
    schema: BADGE,
    schemaOf: (_item, card) => (card && badged(card) ? BADGE : COUNTED),
    computeLabel: formLabels({ state_content: 'editor.state_content' }).computeLabel,
  },
];

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      fieldRow(textField('title'), onlyWhen(headed, iconField())),
      fieldRow(
        selectField('heading_style', ['title', 'subtitle', 'label']),
        onlyWhen(
          headed,
          choiceField('variant', [
            ['bar', 'option.bar'],
            ['plain', 'option.plain'],
            ['badges', 'editor.badges'],
          ]),
        ),
      ),
      // the meta's words stand where badges would: a heading of badges has its chevron alone
      onlyWhen(
        headed,
        fieldRow(
          onlyWhen((data) => !badged(data), ownTextField('subtitle')),
          textField('path'),
        ),
      ),
      onlyWhen((data) => headed(data) && !oneByOne(data), entitiesField('entities')),
      // the badges' colours as named (#250)
      onlyWhen(badged, appearanceSection(exactField())),
      // a tap alone, as Home Assistant's own heading: its path's where none is chosen
      onlyWhen(headed, sectionField('editor.interactions', [actionField()])),
    ],
    ...formLabels({}),
  };
}
