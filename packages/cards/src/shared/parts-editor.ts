import type { HaFormSchemaItem, LovelaceCardConfig, MessageKey } from '@fluvy/core';
import { roundsList } from '../room/room-editor.js';
import {
  accentField,
  actionFields,
  boolField,
  choiceField,
  editorWord,
  entityField,
  fieldRow,
  listed,
  nameIconFields,
  onlyWhen,
  orderedField,
  whenField,
} from './form.js';
import type { RowsListSpec } from './rows-editor.js';

/*
 * A card's parts in an order of its own, its keys of the person's own and its quick actions in its editor (#266 on the
 * Vehicle card, #284 on every card of one device): the list of parts dragged into order and the switches that step
 * aside once the card orders them, the list of keys, the list of rounds and how they say their states. The forms'
 * (fetched with the visual editor), as every card's editor module is.
 */

type Data = Readonly<Record<string, unknown>>;
type When = NonNullable<HaFormSchemaItem['when']>;

/** Where every layout of a card draws its keys and its quick actions: the lists' and the fields' default. */
const always: When = () => true;

/** A card's parts in its editor, made of its parts (`all`), the ones a config draws (`partsOf`) and their words. */
export interface PartsEditor<P extends string> {
  /** The list of parts, dragged into order, the rest left out: the ones the card can draw for its config (`choices`). */
  readonly field: HaFormSchemaItem;
  /** Whether the form's card names its parts itself: its list is not empty, nor the one it draws where it names none. */
  readonly ordered: (data: Data) => boolean;
  /**
   * A part's switch (`show_rows` …): shown while the card names no parts of its own, where it is what shows the part —
   * and while it is off, so a part it hides can always be shown again; one a list of parts asks for by naming it
   * (`named`: the Vehicle card's tyres) goes with the list.
   */
  readonly partSwitch: (name: string, named?: boolean) => HaFormSchemaItem;
  /** What the list offers for a config (the editor's `choices`): the parts it can draw, each by its word. */
  readonly choices: (config: Data) => { readonly value: P; readonly label: string }[];
  /** The parts a config draws where it names none, in the card's order (the editor's `defaults`). */
  readonly standing: (config: Data) => P[];
}

export function partsEditor<P extends string>(
  all: readonly P[],
  partsOf: (config: LovelaceCardConfig) => P[],
  words: Readonly<Record<P, MessageKey>>,
): PartsEditor<P> {
  const standing = (config: Data): P[] => partsOf({ type: '', ...config, sections: undefined });
  const ordered = (data: Data): boolean => {
    const named = String(data['sections'] ?? '');
    return named !== '' && named !== String(standing(data));
  };
  const offered = (parts: readonly P[]) =>
    parts.map((value) => ({ value, label: editorWord(words[value]) }));
  return {
    field: orderedField('sections', offered(all)),
    ordered,
    partSwitch: (name, named = false) =>
      onlyWhen((data) => !ordered(data) || (!named && data[name] === false), boolField(name)),
    choices: (config) => offered(partsOf({ type: '', ...config, sections: all })),
    standing,
  };
}

/** The words of the parts every card of one device shares, and of the fields that follow them. */
export const PART_WORDS = {
  head: 'editor.section_head',
  rows: 'option.rows',
  buttons: 'editor.buttons',
  quick_actions: 'room-editor.quick_actions',
} as const satisfies Readonly<Record<string, MessageKey>>;

/** The labels of the parts' fields, for a card's `editorLabels`. */
export const PARTS_LABELS: Readonly<Record<string, MessageKey>> = {
  sections: 'editor.sections',
  show_quick_states: 'room-editor.show_quick_states',
  quick_state_position: 'room-editor.quick_state_position',
};

/**
 * A key of the person's own (#284): its entity (none, and it is an action's), its own name and icon, its colour,
 * whether its tap asks first, its actions — an entity's tap presses, switches or runs it where it names none.
 */
const BUTTON: readonly HaFormSchemaItem[] = [
  entityField(undefined, 'entity', false),
  nameIconFields(),
  fieldRow(accentField('color', { item: 'card' }), boolField('confirm')),
  whenField('show_when'),
  actionFields({ tap: null }),
];

/** The keys of the person's own under a card's commands (`buttons`), edited item by item. */
export const buttonsList = (when: When = always): RowsListSpec => ({
  key: 'buttons',
  title: PART_WORDS.buttons,
  also: ['tap_action'],
  keys: [
    'entity',
    'name',
    'icon',
    'color',
    'confirm',
    'show_when',
    'tap_action',
    'hold_action',
    'double_tap_action',
  ],
  schema: BUTTON,
  computeLabel: (schema) => (schema.name === 'confirm' ? editorWord('editor.confirm') : undefined),
  when,
});

/** The quick actions across a card's foot (`quick_actions`): a list of rounds, as a room's. */
export const quickList = (when: When = always): RowsListSpec =>
  roundsList('quick_actions', PART_WORDS.quick_actions, when);

/**
 * What the quick actions say of their state (#251, as a room's): every one's, where they are listed, and where it
 * stands, where one says it (its own `show_state`, or the card's).
 */
export function quickFields(when: When = always): HaFormSchemaItem[] {
  const quick = (data: Data): boolean => when(data) && listed(data, 'quick_actions').length > 0;
  return [
    onlyWhen(quick, { ...boolField('show_quick_states'), helper: 'room-editor.quick_states_help' }),
    onlyWhen(
      (data) =>
        quick(data) &&
        (data['show_quick_states'] === true ||
          listed(data, 'quick_actions').some(
            (item) => (item as { show_state?: unknown } | null)?.show_state === true,
          )),
      choiceField('quick_state_position', [
        ['under', 'room-editor.under'],
        ['beside', 'room-editor.beside'],
      ]),
    ),
  ];
}
