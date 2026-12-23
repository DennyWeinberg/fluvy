import {
  addEnglish,
  areaEntities,
  areaOf,
  cardOpacity,
  domainOf,
  idsOf,
  isEntityId,
  localize,
  lookHandle,
  resolveEntity,
  type ActionConfig,
  type FluvyCardConfig,
  type HaFormSchemaItem,
  type HomeAssistant,
  type KeyOf,
  LIGHT_TINTS,
  type LovelaceCardConfig,
  type LovelaceConfigForm,
  type MessageKey,
  READING_STYLES,
  type SheetKind,
  SLIDER_STYLES,
  SLIDER_WORDS,
  sliderDefaults,
  type SliderStyle,
  TINT_STYLES,
  TOGGLE_DOMAINS,
  UNAVAILABLE_LOOKS,
} from '@fluvy/core';
import { TONES } from '@fluvy/ui';
import type { BaseKey } from './base.js';
import { listed } from './config.js';
import { namesHead } from './head-lines.js';
import type { EditorChoices, RowsListSpec, SelectOption } from './rows-editor.js';
import { asksGroups, statesOf } from './lists.js';
import { pretty } from './mode-words.js';
import { LADDERS, ladderOf, unitClass } from './units.js';
import words from '@fluvy/core/locales/en/editor.json';

// the editors' English, in this chunk: every editor is built of these fields, so its words are here before it speaks
addEnglish(words);

/** The words every card's editor shares, by field name: a card maps only its own fields (or another word). */
export const SHARED_LABELS: Readonly<Record<string, MessageKey>> = {
  title: 'editor.title',
  subtitle: 'editor.subtitle',
  icon: 'editor.icon',
  tone: 'editor.tone',
  color: 'editor.color',
  card_color: 'editor.card_color',
  entity: 'editor.entity',
  entities: 'editor.entities',
  name: 'editor.name',
  tap_action: 'editor.tap_action',
  hold_action: 'editor.hold_action',
  hours: 'editor.hours',
  variant: 'editor.variant',
  size: 'editor.size',
  columns: 'editor.columns',
  secondary: 'editor.secondary',
  min: 'editor.min',
  max: 'editor.max',
  show_action: 'editor.show_state',
  reading_scale: 'editor.show_axis',
  stretch: 'editor.height',
};

/** The language an editor speaks: `getConfigForm()` is static, so it comes from the document. */
export const editorLanguage = (): Pick<HomeAssistant, 'language'> => ({
  language: document.documentElement.lang || 'en',
});

/** A value a select may hold: one the catalogue has a word for (`option.<value>`), in every language. */
export type OptionWord = KeyOf<'option'>;

/** A word of the catalogue in the editor's language (a select built by hand names its choices with it). */
export const editorWord = (key: MessageKey): string => localize(editorLanguage(), key);

/** What names an editor's field (`computeLabel` of a config form): a word, or HA's own when undefined. */
export type FormLabeler = (
  schema: HaFormSchemaItem,
  localize: (key: string) => string,
) => string | undefined;

/** Editor labels in the dashboard's language. `getConfigForm()` is static, so the language comes from the document. */
/** A field's own editor word, when the catalogue has one (`show_rows` → `editor.show_rows`). */
const editorKey = (name: string): MessageKey | undefined =>
  Object.hasOwn(words.editor, name) ? (`editor.${name}` as MessageKey) : undefined;

export function formLabels(map: Readonly<Record<string, MessageKey>> = {}): {
  readonly computeLabel: FormLabeler;
} {
  return {
    computeLabel: (schema: HaFormSchemaItem) => {
      const key = map[schema.name] ?? SHARED_LABELS[schema.name] ?? editorKey(schema.name);
      if (!key) return undefined;
      return localize(editorLanguage(), key);
    },
  };
}

/**
 * Editor labels for a card with words of its own: a field it owns is named from its own namespace (`own`, the
 * card's `strings('<name>')`), the rest from the shared editor words (the defaults, and `shared` for another word).
 */
export function editorLabels<K extends string>(
  strings: (hass: Pick<HomeAssistant, 'language'> | undefined, key: K) => string,
  own: Readonly<Record<string, K>>,
  shared: Readonly<Record<string, MessageKey>> = {},
): { readonly computeLabel: FormLabeler } {
  const fallback = formLabels(shared);
  return {
    computeLabel: (schema, localize) => {
      const key = own[schema.name];
      return key ? strings(editorLanguage(), key) : fallback.computeLabel(schema, localize);
    },
  };
}

/**
 * The visual editor shows a list as an entity picker, which can only hold ids. A list with
 * `{ entity, name, … }` rows makes Home Assistant fall back to its YAML editor instead of mangling them.
 */
export function idsOnly(...keys: readonly string[]): Pick<LovelaceConfigForm, 'assertConfig'> {
  return {
    assertConfig: (config: LovelaceCardConfig) => {
      for (const key of keys) {
        const list = config[key];
        if (Array.isArray(list) && list.some((row) => typeof row !== 'string'))
          throw new Error(`"${key}" has rows with options: edit them as YAML`);
      }
    },
  };
}

export const entityField = (
  domains?: readonly string[],
  name = 'entity',
  required = true,
): HaFormSchemaItem => ({
  name,
  required,
  selector: { entity: domains ? { domain: [...domains] } : {} },
});

export const textField = (name: string): HaFormSchemaItem => ({ name, selector: { text: {} } });
/**
 * A text of the card's own that may be live (`Card.ownText`, Discussion #156): words, an entity's id or a template,
 * typed, as its helper says (a template is no entity, so Home Assistant's entity picker cannot take one).
 */
export const ownTextField = (name: string): HaFormSchemaItem => ({
  ...textField(name),
  helper: 'editor.own_text_helper',
});
/**
 * A figure of the card's own (`Card.ownFigure`, #253): a number, an entity's id or a template, typed, as its helper
 * says (Home Assistant's number box takes neither of the others).
 */
export const figureField = (name: string): HaFormSchemaItem => ({
  ...textField(name),
  helper: 'editor.threshold_helper',
});
export const iconField = (name = 'icon'): HaFormSchemaItem => ({ name, selector: { icon: {} } });
/** An area of the house, from Home Assistant's own picker. */
export const areaField = (name = 'area'): HaFormSchemaItem => ({
  name,
  required: true,
  selector: { area: {} },
});
export const boolField = (name: string): HaFormSchemaItem => ({ name, selector: { boolean: {} } });
/** A number typed in a box, from `min` to `max`; without a `max` where the card takes any (a list's rows). */
export const numberField = (
  name: string,
  min: number,
  max?: number,
  step = 1,
): HaFormSchemaItem => ({
  name,
  selector: { number: { min, ...(max === undefined ? {} : { max }), step, mode: 'box' } },
});
/** A number of any size and sign typed in a box (a condition's bound). */
export const anyNumberField = (name: string): HaFormSchemaItem => ({
  name,
  selector: { number: { mode: 'box', step: 'any' } },
});
/**
 * A choice among values the catalogue names (a value without a word does not compile), in the editor's language;
 * `custom` lets a value of the person's own be typed as well (an attribute's name, a template); `words` names a value
 * by another word where its own would say something else here (`full` strength is not the full layout).
 */
export const selectField = (
  name: string,
  options: readonly OptionWord[],
  {
    custom = false,
    words = {},
  }: { custom?: boolean; words?: Partial<Record<OptionWord, OptionWord>> } = {},
): HaFormSchemaItem => ({
  name,
  selector: {
    select: {
      mode: 'dropdown',
      ...(custom ? { custom_value: true } : {}),
      options: optionChoices(options, words),
    },
  },
});

/** A select's choices: each value with its words (`option.*`, or another value's where `words` says so). */
export const optionChoices = (
  options: readonly OptionWord[],
  words: Partial<Record<OptionWord, OptionWord>> = {},
): SelectOption[] =>
  options.map((value) => ({
    value,
    label: localize(editorLanguage(), `option.${words[value] ?? value}`),
  }));
/**
 * Where a row's last change is read from (`since`, #67): one of the house's timestamp sensors (`sinceChoices`), or
 * `attribute:<name>` of the row's own entity, typed.
 */
export const sinceField = (): HaFormSchemaItem => ({
  ...selectField('since', [], { custom: true }),
  helper: 'editor.since_help',
});

/** The house's timestamp sensors, by name, as a `since` select's choices: what a real last change is read from. */
export const sinceChoices: EditorChoices = (_config, hass) => ({
  since: Object.values(hass?.states ?? {})
    .filter(
      (state) =>
        state.entity_id.startsWith('sensor.') && state.attributes.device_class === 'timestamp',
    )
    .map((state) => ({
      value: state.entity_id,
      label: state.attributes.friendly_name ?? state.entity_id,
    })),
});

/**
 * A select's row (#96): the options its list offers, in their order (of those the select lists, `selectRowChoices`),
 * and its own words for them.
 */
export const selectRowFields = (): [options: HaFormSchemaItem, labels: HaFormSchemaItem] => [
  { name: 'options', selector: { select: { multiple: true, reorder: true, options: [] } } },
  { name: 'labels', selector: { object: {} } },
];

/** Whether a row's entity is a select: its form offers its options and their words. */
export const isSelectRow = (item: Readonly<Record<string, unknown>>): boolean =>
  /^(input_)?select\./.test(String(item['entity']));

/** A row's `since` offers the house's timestamp sensors, a select's `options` what it lists, in its words. */
export const selectRowChoices: EditorChoices = (item, hass) => {
  const state = hass?.states[String(item['entity'])];
  const listed: unknown = state?.attributes['options'];
  return {
    ...sinceChoices(item, hass),
    options: (Array.isArray(listed) ? listed : []).map((option) => {
      const value = String(option);
      return { value, label: (state && hass?.formatEntityState?.(state, value)) || value };
    }),
  };
};

/**
 * A choice among values, each named by a word of the catalogue — a family's own words among them, where `selectField`
 * takes the core's option words alone.
 */
export const choiceField = (
  name: string,
  options: ReadonlyArray<readonly [value: string, word: MessageKey]>,
): HaFormSchemaItem => ({
  name,
  selector: {
    select: {
      mode: 'dropdown',
      options: options.map(([value, word]) => ({ value, label: editorWord(word) })),
    },
  },
});

/**
 * An ordered subset of named choices (a compact row's `controls`): Home Assistant's select as chips that are
 * dragged into order, with a box to add the rest. The dropdown mode is asked for: with fewer than six choices the
 * selector would draw check boxes, which keep no order. `custom` lets a value of the person's own be typed as well
 * (a light's quick colour as `#rrggbb`).
 */
export const orderedField = (
  name: string,
  options: ReadonlyArray<{ readonly value: string; readonly label: string }>,
  { custom = false }: { custom?: boolean } = {},
): HaFormSchemaItem => ({
  name,
  selector: {
    select: {
      multiple: true,
      reorder: true,
      mode: 'dropdown',
      ...(custom ? { custom_value: true } : {}),
      options: [...options],
    },
  },
});

/** An action, in Home Assistant's own picker, saying what the card does while none is chosen where it is said (`fallback`). */
export const actionField = (
  name = 'tap_action',
  fallback?: ActionConfig['action'],
): HaFormSchemaItem => ({
  name,
  selector: { ui_action: fallback ? { default_action: fallback } : {} },
});

/** A double tap (`double_tap_action`, a circle's): nothing until one is set, the word under it saying what it costs a tap. */
export const doubleTapField = (name = 'double_tap_action'): HaFormSchemaItem => ({
  ...actionField(name, 'none'),
  helper: 'editor.double_tap_helper',
});

/**
 * Actions not shown until one is added, as Home Assistant's own editors add them ("Add interaction"): a double tap,
 * a circle's. Each stands as a field of its own once it holds one.
 */
export const optionalActions = (...schema: HaFormSchemaItem[]): HaFormSchemaItem => ({
  type: 'optional_actions',
  name: '',
  flatten: true,
  schema,
});

/** What an action does where none is chosen, as its picker says it; `null`: what the card does of its own, unsaid. */
type Fallback = ActionConfig['action'] | null;

/** What a card of one entity answers: its tap and its hold, the details where none is chosen, then the rest, nothing. */
const OWN_ACTIONS = [
  'tap_action',
  'hold_action',
  'double_tap_action',
  'icon_tap_action',
  'icon_hold_action',
  'icon_double_tap_action',
] as const;

/**
 * Whether a card opens Fluvy's details sheet of its own entity and leaves the sheet's dial to itself: one of its taps
 * or holds is the details, of the card's entity, Fluvy's by the action's own say or the house's, and says nothing of
 * the dial (an action's `dial` is said before the card's).
 */
const opensSheet = (data: Readonly<Record<string, unknown>>): boolean =>
  OWN_ACTIONS.some((key, at) => {
    const action = (data[key] ?? (at < 2 ? { action: 'more-info' } : undefined)) as
      ActionConfig | undefined;
    return (
      action?.action === 'more-info' &&
      (action.entity ?? data['entity']) === data['entity'] &&
      (action.details ?? lookHandle()?.settings().sheets ?? 'fluvy') === 'fluvy' &&
      typeof action.dial !== 'boolean'
    );
  });

/**
 * Whether the house keeps the dial of a kind's details sheets (fluvy's settings › Appearance › Cards, `sheetsDial`):
 * what a card of that kind does while its `sheet_dial` says nothing, and so what its editor shows. Every kind's
 * where no look says.
 */
export const sheetDialDefault = (kind: SheetKind): boolean =>
  lookHandle()?.settings().sheetsDial.includes(kind) ?? true;

/**
 * Whether the details sheet of the card's own entity keeps its dial (`sheet_dial`, 1.26, #258): a switch, the house's
 * for its kind until chosen (`sheetDialDefault`), as the words under it say. Shown where it can act: while the card
 * opens that sheet (`opensSheet`) and `sets` says the sheet has a dial to keep (a cover that takes a position, a
 * lamp that dims).
 */
export const sheetDialField = (
  sets: NonNullable<HaFormSchemaItem['when']> = () => true,
): HaFormSchemaItem => ({
  ...boolField('sheet_dial'),
  helper: 'editor.sheet_dial_helper',
  when: (data, hass) => opensSheet(data) && sets(data, hass),
});

/**
 * What a card, or an item, answers, in its Interactions section (#179): a tap and a still press — the details where
 * none is chosen, nothing on a card of many (`many`: no entity of its own to open), each its own where the card says
 * (`tap`, `hold`) — then, added as Home Assistant's own editors add them, a double tap and, where it has a circle that
 * may answer on its own (`icon`), the circle's tap, hold and double tap: nothing until set (a tile's circle that is its
 * switch flips it: `iconTap`); then what other parts of the card answer of their own (`parts`: the greeting's weather
 * and date, #260). Under them, on a card built round one control (`dial`: whether its entity has one to set), whether
 * the details sheet those open keeps its dial (`sheetDialField`). On a card that switches its entity (`asks`: whether
 * it does), whether whatever switches it asks first (`confirm`, D#342), under its tap and its hold.
 */
export const actionFields = ({
  icon = false,
  many = false,
  tap,
  hold,
  iconTap = 'none',
  dial,
  asks,
  parts = [],
}: {
  icon?: boolean;
  many?: boolean;
  tap?: Fallback;
  hold?: Fallback;
  iconTap?: Fallback;
  dial?: NonNullable<HaFormSchemaItem['when']>;
  asks?: NonNullable<HaFormSchemaItem['when']>;
  parts?: readonly HaFormSchemaItem[];
} = {}): HaFormSchemaItem => {
  const fallback = many ? 'none' : 'more-info';
  const said = (own: Fallback | undefined): ActionConfig['action'] | undefined =>
    own === null ? undefined : (own ?? fallback);
  return sectionField('editor.interactions', [
    actionField('tap_action', said(tap)),
    actionField('hold_action', said(hold)),
    ...(asks ? [onlyWhen(asks, boolField('confirm'))] : []),
    optionalActions(
      doubleTapField(),
      ...(icon
        ? [
            actionField('icon_tap_action', iconTap ?? undefined),
            actionField('icon_hold_action', 'none'),
            doubleTapField('icon_double_tap_action'),
          ]
        : []),
      ...parts,
    ),
    ...(dial ? [sheetDialField(dial)] : []),
  ]);
};

/** The palette's tones as a dropdown, each by its word. */
export const toneSelector = (language: Pick<HomeAssistant, 'language'> = editorLanguage()) => ({
  select: {
    mode: 'dropdown',
    options: TONES.map((value) => ({ value, label: localize(language, `tone.${value}`) })),
  },
});

/** Whether a field's label stands above its box (an entity's or a statistic's picker); every other field's is inside it. */
const labelAbove = (item: HaFormSchemaItem): boolean =>
  Boolean(item.selector && ('entity' in item.selector || 'statistic' in item.selector));

/** Whether a field is a switch: Home Assistant's form draws its label at the row's start and the switch at its end. */
const isSwitch = (item: HaFormSchemaItem): boolean =>
  Boolean(item.selector && 'boolean' in item.selector);

/**
 * Fields side by side: one row of the editor (Home Assistant's form grid), on their boxes' tops whatever hint is under
 * each. A label above its box beside one inside its own would leave the boxes 24 apart: such a row stacks. So does a
 * row that holds a switch (#313): beside another field, a switch at its cell's end stood against the next one's label,
 * and read as that one's; one a line, each stands at the end of its own label's row, as in Fluvy's settings.
 */
export const fieldRow = (...schema: HaFormSchemaItem[]): HaFormSchemaItem => {
  const above = schema.filter(labelAbove).length;
  return {
    type: 'grid',
    name: '',
    flatten: true,
    ...((above && above < schema.length) || schema.some(isSwitch)
      ? { column_min_width: '100%' }
      : {}),
    schema,
  };
};

/**
 * Whether a group holds its fields under a key of its own (a card's colours by state, `state_colors`), as Home
 * Assistant's form does with a named group it does not flatten: its fields are that key's, never the card's.
 */
export const holdsOwn = (item: HaFormSchemaItem): boolean =>
  Boolean(item.schema && item.name && !item.flatten);

/** A group of fields under a title of its own, folded until opened (Home Assistant's expandable section). */
export const sectionField = (
  title: MessageKey,
  schema: readonly HaFormSchemaItem[],
): HaFormSchemaItem => ({
  type: 'expandable',
  name: '',
  title: editorWord(title),
  flatten: true,
  schema,
});

/*
 * The sections every card's editor stands in, in this order (1.27, the Appliance's made every card's): its identity
 * unfolded (the subject, its name and icon, its layout's row: about four rows at most), its head (`headSection`), what
 * it shows (`showsSection`), its own sections under the names they have (Chart, Buttons, Reminders…), its look
 * (`appearanceSection`) and what it answers (`actionFields`), nothing after them but the cards it holds; its lists
 * under the form. A section that holds nothing for the card and its layout is not drawn (`pickFields`).
 */

/** Its head's section: what the head shows (`headFields`), then its subtitle, a badge, the head's own control, a picture. */
export const headSection = (...schema: readonly HaFormSchemaItem[]): HaFormSchemaItem =>
  sectionField('editor.section_head', schema);

/**
 * What it shows: its `show_*` switches in pairs and its parts in their order, its readouts and rows, their unit and
 * decimals, what it says while empty, how it names and groups its items.
 */
export const showsSection = (...schema: readonly HaFormSchemaItem[]): HaFormSchemaItem =>
  sectionField('editor.section_show', schema);

/**
 * Its look: its colours and its surface (`colourFields`), then what else colours it (a tint, its lights' colours, its
 * sliders' and its readings' styles).
 */
export const appearanceSection = (...schema: readonly HaFormSchemaItem[]): HaFormSchemaItem =>
  sectionField('editor.section_look', schema);

/**
 * A form with only the items `keep` takes, asked of every row and every field: a row it refuses goes whole, and a row
 * that loses one of its fields keeps the other on its own line; a group that holds its fields under a key of its own
 * (`holdsOwn`) keeps those it has left under it; any other group (a section, the optional actions) keeps its title
 * over those it has left, and goes where it has none. A row or a group is itself, untouched, only where every item in
 * it is: one of its rows down to a single field leaves it as many items, and is no longer the row it was.
 */
export function pickFields(
  schema: readonly HaFormSchemaItem[],
  keep: (item: HaFormSchemaItem) => boolean,
): HaFormSchemaItem[] {
  return schema.flatMap((item): HaFormSchemaItem[] => {
    if (!keep(item)) return [];
    if (!item.schema) return [item];
    const { schema } = item;
    const inner = pickFields(schema, keep);
    if (inner.length === schema.length && inner.every((picked, at) => picked === schema[at]))
      return [item];
    if (holdsOwn(item)) return [{ ...item, schema: inner }];
    if (item.type === 'grid') return inner;
    return inner.length ? [{ ...item, schema: inner }] : [];
  });
}

/** A `pickFields` test of the fields' names alone: every row is opened, for its fields to be asked. */
export const byName =
  (keep: (name: string) => boolean) =>
  (item: HaFormSchemaItem): boolean =>
    item.schema !== undefined || keep(item.name);

/** A field as `ha-form` takes it, through its rows: without its `when` (a form is never handed a function). */
function bare(item: HaFormSchemaItem): HaFormSchemaItem {
  const { when, schema, ...field } = item;
  return when || schema ? { ...field, ...(schema ? { schema: schema.map(bare) } : {}) } : item;
}

/**
 * The form as it stands: the fields and rows that can act on what it holds (`when`, asked with the config over the
 * card's defaults, and the house), the rest left out — their values stay in the config.
 */
export const visibleFields = (
  schema: readonly HaFormSchemaItem[],
  data: Readonly<Record<string, unknown>>,
  hass?: HomeAssistant,
): HaFormSchemaItem[] => pickFields(schema, (item) => item.when?.(data, hass) ?? true).map(bare);

/** A card's list as its editor's `when` reads it (the card's own rule, `shared/config.ts`). */
export { listed };

/** Whether a card's list names a light: what the lights' colours act on (`lightColourFields`). */
export const holdsLight =
  (key: string, alias?: string) =>
  (data: Readonly<Record<string, unknown>>): boolean =>
    idsOf(listed(data, key, alias)).some((id) => id.startsWith('light.'));

/** Whether a card's list names an entity of one of these domains (a number a row steps or types, #218). */
export const holdsDomain =
  (domains: readonly string[], key: string, alias?: string) =>
  (data: Readonly<Record<string, unknown>>): boolean =>
    idsOf(listed(data, key, alias)).some((id) => domains.includes(domainOf(id)));

/** Whether an entity is one a tile switches: what a large tile's switch acts on (`showSwitchField`). */
export const switches = (entity: unknown): boolean =>
  typeof entity === 'string' && TOGGLE_DOMAINS.has(domainOf(entity));

/**
 * Whether a tile is offered "Ask first" (`confirm`, D#342): it switches its entity, a lock's excepted — a lock asks
 * before it unlocks by itself, which a switch shown off could only misstate.
 */
export const asksFirst = (entity: unknown): boolean =>
  switches(entity) && domainOf(String(entity)) !== 'lock';

/** Whether a card's list names an entity a tile is offered "Ask first" for. */
export const holdsAsking =
  (key: string, alias?: string) =>
  (data: Readonly<Record<string, unknown>>): boolean =>
    idsOf(listed(data, key, alias)).some(asksFirst);

/** Whether a card's list names an entity a tile switches. */
export const holdsSwitch =
  (key: string, alias?: string) =>
  (data: Readonly<Record<string, unknown>>): boolean =>
    idsOf(listed(data, key, alias)).some(switches);

/** Whether an entity is one whose tile may say what it is doing (`showActionField`): a climate or a humidifier. */
export const acts = (entity: unknown): boolean =>
  typeof entity === 'string' && /^(climate|humidifier)\./.test(entity);

/** Whether a card's list names one. */
export const holdsActing =
  (key: string, alias?: string) =>
  (data: Readonly<Record<string, unknown>>): boolean =>
    idsOf(listed(data, key, alias)).some(acts);

/** Whether an entity is one a tile steps with − and + (`show_stepper`, #297): a number or a helper. */
export const steps = (entity: unknown): boolean =>
  typeof entity === 'string' && /^(input_)?number\./.test(entity);

/**
 * The sensor a thermostat reads its room by (`current_entity`, #306), in its own place, the words under it saying what
 * it does: the temperatures, or a humidifier's the humidities (`humidity`) — never one of the other kind, whose figure
 * the card would draw as its own (a humidity's "55" as degrees).
 */
export const currentEntityField = (humidity = false): HaFormSchemaItem => ({
  name: 'current_entity',
  selector: { entity: { domain: ['sensor'], device_class: humidity ? 'humidity' : 'temperature' } },
  helper: 'editor.current_entity_helper',
});

/** Whether a thermostat's entity is a humidifier: its room is read by humidity, any other's by temperature. */
export const humidifies = (entity: unknown): boolean =>
  typeof entity === 'string' && entity.startsWith('humidifier.');

/** The room's sensor for the thermostat a card's `entity` names (`currentEntityField`), as its kind asks. */
export const currentEntityFields = (): HaFormSchemaItem[] =>
  [false, true].map((humidity) =>
    onlyWhen((data) => humidifies(data['entity']) === humidity, currentEntityField(humidity)),
  );

/** The sensor a card reads the temperature outside from (`temperature_entity`, #325), in its weather's place. */
export const outsideField = (): HaFormSchemaItem => ({
  name: 'temperature_entity',
  selector: { entity: { domain: ['sensor'], device_class: 'temperature' } },
});

/** Whether an entity has a picture of its own (#341: a person's face, a player's artwork). */
export const pictures = (entity: unknown, hass: HomeAssistant | undefined): boolean =>
  typeof entity === 'string' && Boolean(hass?.states[entity]?.attributes['entity_picture']);

/**
 * Whether a card's circle is its entity's own picture (`show_entity_picture`, #341, Home Assistant's Tile key): shown
 * while its entity has one (a card of a list: one of its list, `key`), or the card asks already.
 */
export const entityPictureField = (key?: string, alias?: string): HaFormSchemaItem =>
  onlyWhen(
    (data, hass) =>
      data['show_entity_picture'] === true ||
      (key ? idsOf(listed(data, key, alias)) : [data['entity']]).some((id) => pictures(id, hass)),
    boolField('show_entity_picture'),
  );

/**
 * A field (or a row) shown only while `when` says it can act, and its own `when` with it where it has one: one that
 * acts only in a style is shown in that style.
 */
export const onlyWhen = (
  when: NonNullable<HaFormSchemaItem['when']>,
  item: HaFormSchemaItem,
): HaFormSchemaItem => {
  const own = item.when;
  return { ...item, when: own ? (data, hass) => when(data, hass) && own(data, hass) : when };
};

/** A card's tone, from the palette's tones. */
export const toneField = (): HaFormSchemaItem => ({ name: 'tone', selector: toneSelector() });

/**
 * What an item's colour (or a part's) is while none is chosen: its bulb's where the card shows bulbs' colours, else
 * the card's (`bulb`: an item of a card of lights, tiles or rows); the card's alone (`card`: a scene, a chip, a person,
 * a row of a lock, a camera or an alarm, the history bars' bar below zero or in progress); or the one the card gives it
 * (`own`: an appliance's kind's, a source's, an alert's severity's, a figure's or a reading's neutral).
 */
export type ItemColour = 'bulb' | 'card' | 'own';

const ITEM_HELPER: Record<ItemColour, MessageKey> = {
  bulb: 'editor.item_color_helper',
  card: 'editor.item_color_card_helper',
  own: 'editor.item_color_own_helper',
};

/**
 * A card's or an item's own colour: Home Assistant's colour picker — its named swatches, shown in the palette's
 * colours where the look reaches the editor, or any colour typed — with the palette's accent as its default. A colour
 * that may be none (`card_color`) is none until one is chosen: the picker then says what the card draws, and offers
 * to clear it. One that follows its entity (`state`: a light card's, its bulb's) says so as Home Assistant's own
 * tile does, State by default. An item's (`item`) has no default of its own — the picker would call it "Primary",
 * whatever it wears — and shows none chosen, its helper saying what it wears then (`ItemColour`).
 */
export const accentField = (
  name = 'color',
  {
    none = false,
    state = false,
    item,
  }: { none?: boolean; state?: boolean; item?: ItemColour } = {},
): HaFormSchemaItem => {
  const helper = item && ITEM_HELPER[item];
  return {
    name,
    selector: {
      ui_color: {
        ...(helper ? {} : { default_color: none ? 'none' : state ? 'state' : 'primary' }),
        include_none: none,
        include_state: state,
      },
    },
    ...(helper ? { helper } : {}),
  };
};

/** Whether a card's surface is see-through, by its own opacity or the house's: what a blur acts on. */
const seeThrough = (data: Readonly<Record<string, unknown>>): boolean =>
  cardOpacity(data as FluvyCardConfig) < 100;

/**
 * Whether the colours a card names are worn as they are named (`exact_colors`, 1.25, #250: Home Assistant's own value
 * for a name, a hex as typed), offered by every editor that offers a colour: the house's, shown and never written, until
 * one is chosen (`editorDefaults`), the word under it saying so.
 */
export const exactField = (): HaFormSchemaItem => ({
  ...boolField('exact_colors'),
  helper: 'editor.exact_colors_helper',
});

/*
 * A card's height in a section of Home Assistant's grid (1.27, #276, the owner's): one choice under `stretch`, worded
 * `false` (its own), `true` (as tall as its row) or a number of the grid's rows ("4"), which is Home Assistant's own
 * `grid_options.rows` (what its Layout tab writes) with `stretch: true`, so the card fills them as it fills a row. The
 * editor reads and writes it (`heightOf`, `foldHeight` and the rows it offers, `heightChoices`, in rows-editor.ts).
 */

/**
 * The card's height (`stretch`, with Home Assistant's `grid_options.rows`): its own, as tall as its row, or a number of
 * rows, offered by the editor for the card it edits (`heightChoices`) — the house's, shown and never written, until one
 * is chosen (`editorDefaults`), the word under it saying where it acts.
 */
export const heightField = (): HaFormSchemaItem => ({
  ...choiceField('stretch', [
    ['false', 'editor.height_own'],
    ['true', 'editor.stretch'],
  ]),
  helper: 'editor.height_helper',
});

/** Whether a form offers a card's height (`heightField`): its `stretch` a choice, through its rows and sections. */
export const offersHeight = (schema: readonly HaFormSchemaItem[]): boolean =>
  schema.some((item) =>
    item.schema
      ? offersHeight(item.schema)
      : item.name === 'stretch' && 'select' in (item.selector ?? {}),
  );

/**
 * The card's surface beside its colour: how opaque it is (`card_opacity`, 1.15), a percentage on Home Assistant's
 * slider in 5 % steps, its figure in the box beside it, and under it whether it draws its border (`card_border`, 1.19,
 * #171), while it is see-through whether what shows through is blurred (`card_blur`, 1.23, #213), its height in a
 * section of Home Assistant's grid (`heightField`: its own, as tall as its row, or a number of rows) and whether the
 * colours it names are worn as named (`exactField`) — each the house's, shown and never written, until one is chosen
 * (`editorDefaults`), the word under it saying so. They stand in pairs: the border beside the blur (alone while the
 * card is opaque), the height beside the colours as named.
 */
export const cardSurfaceFields = (): HaFormSchemaItem[] => [
  {
    name: 'card_opacity',
    selector: { number: { min: 0, max: 100, step: 5, mode: 'slider', unit_of_measurement: '%' } },
    helper: 'editor.card_opacity_helper',
  },
  fieldRow(
    { ...boolField('card_border'), helper: 'editor.card_border_helper' },
    onlyWhen(seeThrough, { ...boolField('card_blur'), helper: 'editor.card_blur_helper' }),
  ),
  fieldRow(heightField(), exactField()),
];

/**
 * How the card looks out of reach (`unavailable`, 1.16, #126): dashed, or as when off, its words saying so — the
 * house's, shown and never written, until one is chosen (`editorDefaults`), the word under it saying so. An item's
 * (`item`: a tile of a group) is empty until chosen, its group's then.
 */
export const unavailableField = ({ item = false } = {}): HaFormSchemaItem => ({
  ...selectField('unavailable', UNAVAILABLE_LOOKS),
  helper: item ? 'editor.item_unavailable_helper' : 'editor.unavailable_helper',
});

/** A style's word among the options: the fill's is a tile's ("Fill"), where `fill` alone is a view's. */
const STYLE_WORDS: Readonly<Record<SliderStyle, OptionWord>> = {
  ruler: 'ruler',
  bar: 'bar',
  liquid: 'liquid',
  fill: 'tile_fill',
};

/** The style a card's config asks of its sliders: its own, else the house's it keeps to (`house`, or nothing). */
export const askedSliderStyle = (data: Readonly<Record<string, unknown>>): unknown => {
  const own = data['slider_style'];
  return own === undefined || own === 'house' ? sliderDefaults().style : own;
};

/** Whether the style asked says words under it: a bar's or a liquid's. */
const saysWords = (data: Readonly<Record<string, unknown>>): boolean => {
  const style = askedSliderStyle(data);
  return style === 'bar' || style === 'liquid';
};

/**
 * The style a card's sliders are drawn in (`slider_style`, 1.18, #144) and the words under them (`slider_words`),
 * on one row: the house's, named with the style it draws ("House (Ruler)"), the ruler, a bar, a liquid and, where the
 * card draws a tile (`tile`: always, or asked of the config), the tile's fill — the whole tile being the slider;
 * elsewhere a card asked for the fill draws the ruler, so the editor never offers it; the words — the ends and the
 * middle, or none — while the style asked is a bar or a liquid. The house's, shown and never written, until one is
 * chosen (`editorDefaults`), the word under the style saying so.
 */
export const sliderFields = (
  tile: boolean | NonNullable<HaFormSchemaItem['when']> = false,
): HaFormSchemaItem[] => {
  const row = (fill: boolean): HaFormSchemaItem =>
    fieldRow(
      {
        name: 'slider_style',
        selector: {
          select: {
            mode: 'dropdown',
            options: [
              {
                value: 'house',
                label: localize(editorLanguage(), 'option.house_style', {
                  style: editorWord(`option.${STYLE_WORDS[sliderDefaults().style]}`),
                }),
              },
              ...optionChoices(
                SLIDER_STYLES.filter((style) => fill || style !== 'fill'),
                STYLE_WORDS,
              ),
            ],
          },
        },
        helper: 'editor.slider_style_helper',
      },
      onlyWhen(saysWords, selectField('slider_words', SLIDER_WORDS)),
    );
  return typeof tile === 'function'
    ? [onlyWhen(tile, row(true)), onlyWhen((data, hass) => !tile(data, hass), row(false))]
    : [row(tile)];
};

/**
 * What a card with a reading nobody can move honours of the base besides (1.27, #271): how it is drawn, and whether
 * its scale is said under it. Here, with the editors, where `SLIDER_BASE` is every page's: no dashboard reads it.
 */
export const READING_BASE: readonly BaseKey[] = ['reading_style', 'reading_scale'];

/**
 * How a card's readings are drawn (`reading_style`, 1.27, #271): the house's, named with what it draws ("House
 * (Needle)"), the needle or a bar, and the looks of its own a card offers besides (`more`: the Vehicle card's liquid
 * and ring), each in the ruler's room. The house's, shown and never written, until one is chosen (`editorDefaults`).
 */
export const readingStyleField = (more: readonly OptionWord[] = []): HaFormSchemaItem => ({
  name: 'reading_style',
  selector: {
    select: {
      mode: 'dropdown',
      options: [
        {
          value: 'house',
          label: localize(editorLanguage(), 'option.house_style', {
            style: editorWord(`option.${sliderDefaults().reading}`),
          }),
        },
        ...optionChoices([...READING_STYLES, ...more]),
      ],
    },
  },
  helper: 'editor.reading_style_helper',
});

/**
 * How a card's readings are drawn (`readingStyleField`) and whether the scale's figures stand under them
 * (`reading_scale`, said until asked otherwise), on one row. `scale: false` where the reading has no scale to say (a
 * timer's).
 */
export const readingFields = ({ scale = true } = {}): HaFormSchemaItem =>
  fieldRow(readingStyleField(), ...(scale ? [boolField('reading_scale')] : []));

/** The person's unit of temperatures, the choice a card's `temperature_unit` stands at where it says none. */
export const TEMPERATURE_DEFAULTS = { temperature_unit: 'person' } as const;

/**
 * The unit a card shows its temperatures in (`temperature_unit`, 1.28, #316): the person's (each person's own choice,
 * else the house's), Celsius or Fahrenheit. The person's is shown and never written (`TEMPERATURE_DEFAULTS`); chosen
 * again after a unit, it takes the key out (`automatic`).
 */
export const temperatureField = (): HaFormSchemaItem => ({
  name: 'temperature_unit',
  selector: {
    select: {
      mode: 'dropdown',
      options: [
        { value: 'person', label: editorWord('editor.temperature_person') },
        { value: 'c', label: '°C' },
        { value: 'f', label: '°F' },
      ],
    },
  },
});

/** Whether an entity is read or set in degrees: a thermostat, a water heater, a weather, a temperature's reading. */
const inDegrees = (hass: HomeAssistant | undefined, id: string): boolean => {
  if (/^(climate|water_heater|weather)\./.test(id)) return true;
  const attributes = hass?.states[id]?.attributes;
  return (
    attributes?.device_class === 'temperature' ||
    attributes?.unit_of_measurement === '°C' ||
    attributes?.unit_of_measurement === '°F'
  );
};

/**
 * Whether a card can draw a temperature (what its unit, `temperatureField`, acts on): an entity its config names, its
 * own or an item's, is read or set in degrees, or one of the device's or the room's it names is.
 */
export const drawsTemperature = (
  data: Readonly<Record<string, unknown>>,
  hass?: HomeAssistant,
): boolean => {
  const names = (value: unknown, depth: number): boolean => {
    if (typeof value === 'string') {
      if (isEntityId(value)) return inDegrees(hass, value);
      const holds = hass?.devices?.[value]
        ? (id: string): boolean => hass.entities[id]?.device_id === value
        : hass?.areas?.[value]
          ? (id: string): boolean => areaOf(hass, id) === value
          : undefined;
      return Boolean(
        holds && Object.keys(hass?.entities ?? {}).some((id) => holds(id) && inDegrees(hass, id)),
      );
    }
    return (
      depth > 0 &&
      typeof value === 'object' &&
      value !== null &&
      Object.values(value).some((inner) => names(inner, depth - 1))
    );
  };
  return names(data, 4);
};

/**
 * Where a card offers the unit of its temperatures (`temperatureField`): where its config names an entity in degrees
 * (`named`: `drawsTemperature`), or always (a card that draws the house's own thermostats or rooms).
 */
export type Degrees = 'named' | 'always';

/** The unit of a card's temperatures, offered as `degrees` says. */
export const degreesField = (degrees: Degrees): HaFormSchemaItem =>
  degrees === 'always' ? temperatureField() : onlyWhen(drawsTemperature, temperatureField());

/** What a card that can draw a temperature honours of the base besides (1.28, #316): the unit it shows them in. */
export const TEMPERATURE_BASE: readonly BaseKey[] = ['temperature_unit'];

/**
 * A tone and a colour on one row, then the card's own surface: its colour (`card_color`, none by default), its opacity,
 * its border, and how it looks out of reach (`unavailable: false`: a card that shows no entity has nothing out of
 * reach) beside the unit of its temperatures on a card that can draw one (`degrees`, `degreesField`).
 */
export const colourFields = ({
  state = false,
  unavailable = true,
  degrees,
}: { state?: boolean; unavailable?: boolean; degrees?: Degrees } = {}): HaFormSchemaItem[] => {
  const away = unavailable ? [unavailableField()] : [];
  return [
    fieldRow(toneField(), accentField('color', { state })),
    accentField('card_color', { none: true }),
    ...cardSurfaceFields(),
    ...(degrees ? [fieldRow(...away, degreesField(degrees))] : away),
  ];
};

/**
 * When an item's colour shows on its surface: while it is on (the default), or always (a quiet wash at rest); a light
 * card's may be off as well — "Never" beside "Show its colour", not "Off" (a light's own off is another thing).
 */
export const tintField = (options: readonly OptionWord[] = ['on', 'always']): HaFormSchemaItem =>
  selectField('tint', options, { words: { off: 'never' } });

/** Whether a card's tint is asked to show (`tint`: its own, else the house's the editor shows): what a style acts on. */
const tints = ({ tint }: Readonly<Record<string, unknown>>): boolean =>
  tint === 'on' || tint === 'always';

/**
 * When a card shows a tone beyond its circle and as what (1.22, #196), on one row: `tint` (never, while what it says
 * is active — "When active", a lock that is unlocked is not on — or at rest too) and `tint_style` (a wash, the card's
 * edge, its control), a choice only while the tone shows. The house's, shown and never written, until one is chosen
 * (`editorDefaults`).
 */
export const tintFields = (): HaFormSchemaItem =>
  fieldRow(
    selectField('tint', LIGHT_TINTS, { words: { off: 'never', on: 'active' } }),
    onlyWhen(tints, selectField('tint_style', TINT_STYLES)),
  );

/**
 * States' colours, folded under a title of their own (`state_colors`, held under that key): for each of `states` a
 * tone, None, or a colour typed, empty while it keeps its own — a device card's (1.22, #196), a chart's series of
 * states' (#228).
 */
export const stateColoursField = (states: readonly string[]): HaFormSchemaItem => ({
  type: 'expandable',
  name: 'state_colors',
  helper: 'editor.item_color_own_helper',
  schema: states.map((name) => ({
    name,
    selector: {
      select: {
        mode: 'dropdown',
        custom_value: true,
        options: [...optionChoices(['none']), ...toneSelector().select.options],
      },
    },
  })),
});

/**
 * A device card's state in colour (1.22, #196): its tint (`tintFields`) and its states' colours (`stateColoursField`).
 * A state is named in Home Assistant's own words (`stateLabels`).
 */
export const stateTintFields = (states: readonly string[]): HaFormSchemaItem[] => [
  tintFields(),
  stateColoursField(states),
];

/**
 * A state's colour named by the state in Home Assistant's own words, where the editor is told them (`localize`): a
 * state of one of `domains` (a robot's, a mower's), or a value of an attribute of one (`climate.hvac_action`: a
 * thermostat's action), the first that has a word; else the state, tidied.
 */
export function stateLabel(
  state: string,
  localize: (key: string) => string,
  domains: readonly string[],
): string {
  for (const source of domains) {
    const [domain, attribute] = source.split('.');
    const key = `component.${domain}.entity_component._.${attribute ? `state_attributes.${attribute}.` : ''}state.${state}`;
    const word = localize(key);
    if (word && word !== key) return word;
  }
  return pretty(state);
}

/** A form's labels with its states' (`stateTintFields`) named as `stateLabel` names them. */
export const stateLabels = (
  labels: { readonly computeLabel: FormLabeler },
  states: readonly string[],
  ...domains: readonly string[]
): { readonly computeLabel: FormLabeler } => ({
  computeLabel: (schema, localize) =>
    states.includes(schema.name)
      ? stateLabel(schema.name, localize, domains)
      : labels.computeLabel(schema, localize),
});

/**
 * A lit light in its bulb's colour (`light_colors`), and beside it how a white shows then (`light_whites`: by its
 * temperature, or as the palette's light) — a choice only while the bulbs show their colours.
 */
export const lightColourFields = (): HaFormSchemaItem =>
  fieldRow(
    boolField('light_colors'),
    onlyWhen(
      ({ light_colors }) => light_colors === true,
      selectField('light_whites', ['palette', 'temperature']),
    ),
  );

/** What a device card shows while the device is off: everything (the default), or the essentials alone. */
export const whenOffField = (): HaFormSchemaItem => selectField('when_off', ['all', 'essentials']);

/**
 * A name, a small tile's (#100) or a head's (#191), in one line (the default) or two where one would cut it
 * (`name_lines`); a head's hidden too (`none`: 0, #237).
 */
export const nameLinesField = (none = false): HaFormSchemaItem =>
  selectField('name_lines', none ? ['0', '1', '2'] : ['1', '2']);

/**
 * What ends a large tile's head where its entity switches (`show_switch`, #160), as its config writes it: its switch
 * (the default), nothing, or its level's figure — its circle the switch then, as the word under it says. An item's
 * (`item`: a tile of a group) is empty until chosen, its group's then.
 */
export const showSwitchField = ({ item = false } = {}): HaFormSchemaItem => ({
  ...choiceField('show_switch', [
    ['true', 'editor.switch_shown'],
    ['false', 'editor.switch_hidden'],
    ['value', 'editor.switch_value'],
  ]),
  helper: item ? 'editor.item_show_switch_helper' : 'editor.show_switch_helper',
});

/**
 * What a tile's switch is drawn as (`switch_style`, 1.20, #177): the toggle (the default) or a wall rocker, which
 * switches and nothing more, as the word under it says. An item's (`item`: a tile of a group) is empty until chosen,
 * its group's then.
 */
export const switchStyleField = ({ item = false } = {}): HaFormSchemaItem => ({
  ...choiceField('switch_style', [
    ['toggle', 'editor.switch_toggle'],
    ['rocker', 'editor.switch_rocker'],
  ]),
  helper: item ? 'editor.item_switch_style_helper' : 'editor.switch_style_helper',
});

/** An item's own say on what its card switches for all of them: empty until chosen (the card's then), on or off. */
export const itemToggleField = (name: string): HaFormSchemaItem => ({
  ...choiceField(name, [
    ['true', 'common.on'],
    ['false', 'common.off'],
  ]),
  helper: 'editor.item_show_switch_helper',
});

/**
 * Whether a thermostat's tile says what it is doing and what it is set to (`show_action`, 1.21, #185), where it said
 * its mode: off until asked. An item's (`item`: a tile of a group) is empty until chosen, its group's then.
 */
export const showActionField = ({ item = false } = {}): HaFormSchemaItem =>
  item ? itemToggleField('show_action') : boolField('show_action');

/**
 * Which of a small tile's readouts its line says (`line_readouts`, 1.22, #197): the first (the default), or every
 * one, the last giving way first.
 */
export const lineReadoutsField = (): HaFormSchemaItem =>
  choiceField('line_readouts', [
    ['first', 'editor.readouts_first'],
    ['all', 'editor.readouts_all'],
  ]);

/**
 * Where a compact tile's readouts stand (`readouts_layout`, 1.22, #197): on its line (the default), or as columns at
 * its row's end, as the word under it says.
 */
export const readoutsLayoutField = (): HaFormSchemaItem => ({
  ...choiceField('readouts_layout', [
    ['line', 'editor.readouts_line'],
    ['end', 'editor.readouts_end'],
  ]),
  helper: 'editor.readouts_layout_helper',
});

/** Whether a tile may stand its readouts at its row's end (`readoutsLayoutField`): a compact one that has any. */
export const endsReadouts = (size: unknown, readouts: number): boolean =>
  size === 'compact' && readouts > 0;

/**
 * Whether a tile's line may say more than its first readout (`lineReadoutsField`): a small one with two or more,
 * unless it stands them at its end, where the line says what the end does not hold.
 */
export const joinsReadouts = (size: unknown, readouts: number, layout: unknown): boolean =>
  size !== 'large' && readouts > 1 && !(endsReadouts(size, readouts) && layout === 'end');

/** The most readouts a tile of a card's list names (`key`, `alias`: where the card keeps its tiles). */
export const mostReadouts = (
  data: Readonly<Record<string, unknown>>,
  key: string,
  alias?: string,
): number =>
  Math.max(
    0,
    ...listed(data, key, alias).map((tile) =>
      typeof tile === 'object' && tile !== null
        ? listed(tile as Readonly<Record<string, unknown>>, 'readouts').length
        : 0,
    ),
  );

/**
 * Whether a tile that switches draws a switch that has a style (`switchStyleField`), from its size and what it is
 * asked of its switch (`show_switch`): a large tile that shows it, or a compact one, whose rocker stands at its row's
 * end. A mini tile's circle stays its switch.
 */
export const drawsSwitch = (size: unknown, shown: unknown): boolean =>
  size !== 'mini' && shown !== false && shown !== 'value';

/** A card's head: its title and its subtitle, on one row. */
export const titleFields = (): HaFormSchemaItem =>
  fieldRow(textField('title'), textField('subtitle'));

/** A card's icon and its tone, on one row. */
export const iconToneFields = (): HaFormSchemaItem => fieldRow(iconField(), toneField());

/**
 * A name, a card's or an item's in a list, as Home Assistant's own editors write one (#125): words of the person's own,
 * or the parts read with the entity beside it (its own name, its device's, its area's, its floor's: `entityName`).
 */
export const nameField = (): HaFormSchemaItem => ({
  name: 'name',
  selector: { entity_name: {} },
  context: { entity: 'entity' },
});

/** A name and an icon, on one row (a card's, or an item's in a list): the entity's parts where one is beside them. */
export const nameIconFields = (): HaFormSchemaItem => fieldRow(nameField(), iconField());

/**
 * How a card of a list names the items that say no name of their own (`names`, 1.22, #200): as Home Assistant says
 * them (the default), each by its entity's own name, or by its device's — Home Assistant's parts of a name, written
 * in YAML, are kept as they are.
 */
export const namesField = (): HaFormSchemaItem => ({
  ...choiceField('names', [
    ['full', 'editor.names_full'],
    ['entity', 'editor.names_entity'],
    ['device', 'editor.names_device'],
  ]),
  helper: 'editor.names_helper',
});

/**
 * Whether a card's list names an entity of a device — or, while it lists none, its area holds one of `domain` (a
 * room's lights, an area's cameras): what its `names` acts on, since an entity of no device has one name, its own. A
 * house that is not there to say shows the field.
 */
export const holdsDevice =
  (key: string, alias?: string, domain?: string) =>
  (data: Readonly<Record<string, unknown>>, hass?: HomeAssistant): boolean => {
    if (!hass?.entities) return true;
    const ids = idsOf(listed(data, key, alias));
    const area = data['area'];
    const shown =
      ids.length || !domain || typeof area !== 'string'
        ? ids
        : areaEntities(hass, area, { domains: [domain] });
    return shown.some((id) => Boolean(hass.entities[id]?.device_id));
  };

/** Whether a card's head shows its circle: automatic (it gives way to a long name), always or never. */
export const showIconField = (): HaFormSchemaItem =>
  selectField('show_icon', ['auto', 'always', 'never']);

/** Whether a config's layout draws a head that names the card (`namesHead`): where its name's lines are the head's. */
const namesCard = (data: Readonly<Record<string, unknown>>): boolean =>
  namesHead({ ...data, type: String(data['type']) });

/** Whether a card's head shows: unless it is taken away (`show_head: false`, #283). */
export const headShown = (data: Readonly<Record<string, unknown>>): boolean =>
  data['show_head'] !== false;

/**
 * A card's head: on a card that may take it away whole (`head`, #283: `plainHead`; a layout's alone where it says
 * which), whether it shows at all, and while it does, whether it shows its circle (`icon`: where it draws one, on a
 * card whose layouts do not all), whether it shows its own badge where it carries one (`badge`: `show_badge`, #203, or
 * where it does), and — where its layout draws a head that names it — its name in one line (the default), two where
 * one would cut it (`name_lines`, #191: the head a line taller) or none (#237), on one row.
 */
export const headFields = ({
  badge = false,
  head,
  icon,
}: {
  badge?: boolean | NonNullable<HaFormSchemaItem['when']>;
  head?: true | NonNullable<HaFormSchemaItem['when']>;
  icon?: NonNullable<HaFormSchemaItem['when']>;
} = {}): HaFormSchemaItem => {
  const shown = (field: HaFormSchemaItem): HaFormSchemaItem =>
    head ? onlyWhen(headShown, field) : field;
  const away = boolField('show_head');
  return fieldRow(
    ...(head ? [head === true ? away : onlyWhen(head, away)] : []),
    shown(icon ? onlyWhen(icon, showIconField()) : showIconField()),
    ...(badge === false
      ? []
      : [
          shown(
            badge === true ? boolField('show_badge') : onlyWhen(badge, boolField('show_badge')),
          ),
        ]),
    onlyWhen(namesCard, nameLinesField(true)),
  );
};

/** What a card of a list says while the list has nothing to show, and whether it hides then (`EmptyList`). */
export const emptyFields = (): HaFormSchemaItem =>
  fieldRow(textField('empty_text'), boolField('hide_empty'));

/**
 * What a card of tiles or of scenes lays its list out in groups by (`Grouped`, #189): the house's rooms or floors,
 * their order where the house makes the groups (the house's own, or A to Z), and — while the list is in groups, the
 * house's or its own sections' (`key`, `alias`: where the card keeps it) — whether the names read short inside them.
 */
export const groupFields = (key: string, alias?: string): HaFormSchemaItem[] => [
  selectField('group_by', ['none', 'area', 'floor']),
  onlyWhen(({ group_by }) => group_by === 'area' || group_by === 'floor', {
    ...selectField('group_order', ['auto', 'name']),
    helper: 'editor.group_order_helper',
  }),
  onlyWhen((data) => asksGroups(data, listed(data, key, alias)), boolField('short_names')),
];

/** A list of entities in one picker (the visual editor's form; `listsEditor` gives each its own). */
export const entitiesField = (
  name: string,
  domains?: readonly string[],
  required = false,
): HaFormSchemaItem => ({
  name,
  ...(required ? { required } : {}),
  selector: { entity: { multiple: true, ...(domains ? { domain: [...domains] } : {}) } },
});

/** The fields a row of any list may carry (`RowConfig`, `lock/rows.ts`), as its editor shows them. */
const ROW_KEYS = [
  'entity',
  'name',
  'icon',
  'secondary',
  'since',
  'options',
  'labels',
  'tap_action',
  'hold_action',
  'double_tap_action',
  'tone',
  'color',
] as const;

/**
 * A row's form: the entity, its name and icon, what it says, a select's (`select`: what its dropdown offers, its
 * words), its colours, what it answers, and when it shows on a card whose rows show on a condition (`shows`). Its colour has
 * none chosen by default: a light wears its bulb's on a card that shows them (`bulb`), the row the card's otherwise.
 */
const rowSchema = (
  bulb: boolean,
  shows: boolean,
  select: readonly HaFormSchemaItem[] = [],
): HaFormSchemaItem[] => [
  entityField(),
  nameIconFields(),
  selectField('secondary', ['area', 'last-changed', 'state', 'none'], { custom: true }),
  sinceField(),
  ...select,
  fieldRow(toneField(), accentField('color', { item: bulb ? 'bulb' : 'card' })),
  actionFields(),
  ...(shows ? [rowWhenField()] : []),
];

/**
 * A list of rows as its editor shows each: the keys a row may carry and its form, a select's with the options its
 * dropdown offers (of those it lists, in Home Assistant's words) and its words for them (#96) — its words alone where
 * the row names a tap of its own, which opens no dropdown.
 */
export function rowItems(
  bulb = false,
  shows = false,
): Pick<RowsListSpec, 'keys' | 'schema' | 'schemaOf' | 'choices'> {
  const [options, labels] = selectRowFields();
  const plain = rowSchema(bulb, shows);
  const select = rowSchema(bulb, shows, [options, labels]);
  const worded = rowSchema(bulb, shows, [labels]);
  return {
    keys: shows ? [...ROW_KEYS, 'show_when'] : ROW_KEYS,
    schema: select,
    schemaOf: (item) => (!isSelectRow(item) ? plain : item['tap_action'] ? worded : select),
    choices: selectRowChoices,
  };
}

/** Where a card draws the rows it lists, as a field's `when` (a compact lock draws none). */
type DrawsRows = NonNullable<HaFormSchemaItem['when']>;

/** Every card but a compact one: where a light or a fan draws its rows. */
export const notCompact: DrawsRows = ({ variant }) => variant !== 'compact';

/**
 * The rows a card lists under its own control (`rows`: a lock's, and a light's or a fan's, #262), as its form shows
 * them: whether they show (`shown`: a card that orders its parts gives its part's switch, #284) and how many before the
 * rest folds (`max_rows`, #290, while they show), and the list in one picker (`rowsList` gives each its own) — where the
 * card draws them.
 */
export const rowsFields = (
  draws: DrawsRows = () => true,
  shown: HaFormSchemaItem = boolField('show_rows'),
): HaFormSchemaItem[] => [
  onlyWhen(
    draws,
    fieldRow(
      shown,
      onlyWhen((data) => data['show_rows'] !== false, numberField('max_rows', 1)),
    ),
  ),
  entitiesField('rows'),
];

/** …and that list item by item, each a lock's row (`rowItems`), where the card draws them. */
export const rowsList = (draws?: DrawsRows): RowsListSpec => ({
  key: 'rows',
  title: 'editor.rows',
  ...rowItems(),
  ...(draws ? { when: draws } : {}),
});

/* ---------- a list in parts, and rows on a condition (#157) ---------- */

/**
 * A section among a list's rows as its editor shows it: its label, and whether a hairline stands over it, each in
 * the editor's own word for it (a row's `label` is another thing).
 */
export const SECTION_FORM: readonly HaFormSchemaItem[] = [
  fieldRow(textField('label'), boolField('line')),
];
/** A section that is its label alone: one among tiles or scenes, which stand on the page (no hairline there, #189). */
export const LABEL_FORM: readonly HaFormSchemaItem[] = [textField('label')];
/** An entity badge uses the same translated fields as a card. Load these labels with the editor only. */
export const badgeForm = (): LovelaceConfigForm => ({
  ...formLabels({ show_state: 'editor.when_state' }),
  schema: [
    entityField(undefined, 'entity', false),
    textField('name'),
    iconField(),
    accentField('color', { none: true }),
    boolField('show_name'),
    boolField('show_state'),
    boolField('show_icon'),
    actionField('tap_action', 'more-info'),
  ],
});

export const sectionLabels = formLabels({ label: 'editor.section', line: 'editor.line' });

/** How a condition is asked: not at all, a number above one, below one or between two, a state that is a word or is not. */
const WHEN_MODES = ['always', 'above', 'below', 'between', 'state', 'state_not'] as const;
type WhenMode = (typeof WHEN_MODES)[number];

const MODE_WORDS: Readonly<Record<WhenMode, MessageKey>> = {
  always: 'editor.when_always',
  above: 'editor.when_above',
  below: 'editor.when_below',
  between: 'editor.when_between',
  state: 'editor.when_state_is',
  state_not: 'editor.when_state_not',
};

/** What a condition's choice asks for, each a field beside it: named so that one condition stands in a form. */
const WHEN_PARTS = ['when_above', 'when_below', 'when_state', 'when_entity'] as const;

/**
 * A condition among a form's fields, by its key (`show_when`: a `ShowWhen`). One field, which Fluvy's editor draws as
 * how it is asked and what that asks for (`withConditions`), writing the condition they say (`foldConditions`): the
 * fields that cannot act are never shown. A row's keeps to the card's while it names none (`follows`: the card's
 * key): on a card that has one, its first choice says so, and "Always" is the row's own (`show_when: always`), shown
 * whatever the card's says.
 */
export const whenField = (name: string, follows?: string): HaFormSchemaItem => ({
  name,
  selector: { object: {} },
  condition: follows ? { follows } : {},
});

/** When a row shows (`show_when`), on a card with a condition for every row (`show_rows_when`). */
export const rowWhenField = (): HaFormSchemaItem => whenField('show_when', 'show_rows_when');

/**
 * A condition of the card's own, with no row beside it (the Expander's `open_when`): it reads the entity it names,
 * and while it asks nothing, nothing happens — its first choice says "Never", where a row's says "Always".
 */
export const cardWhenField = (name: string): HaFormSchemaItem => ({
  name,
  selector: { object: {} },
  condition: { alone: true },
});

/** A schema's condition fields, through its rows. */
export const conditionsOf = (schema: readonly HaFormSchemaItem[]): HaFormSchemaItem[] =>
  schema.flatMap((item) =>
    item.schema ? conditionsOf(item.schema) : item.condition ? [item] : [],
  );

type Bag = Readonly<Record<string, unknown>>;

const bagOf = (value: unknown): Bag =>
  typeof value === 'object' && value !== null ? (value as Bag) : {};

/** How a condition is asked, by the parts it holds: one it holds without a value yet is asked all the same. */
const modeOf = (when: unknown): WhenMode => {
  const has = (key: string): boolean => key in bagOf(when);
  return has('above')
    ? has('below')
      ? 'between'
      : 'above'
    : has('below')
      ? 'below'
      : has('state')
        ? 'state'
        : has('state_not')
          ? 'state_not'
          : 'always';
};

/**
 * How a form's condition stands: how it is asked, the states its entity offers, whether the card has one too, and
 * whether it is a card's own with no row beside it.
 */
export interface ConditionStand {
  /** `follows`: a row's that names none, keeping to the card's. */
  readonly mode: WhenMode | 'follows';
  readonly states: readonly SelectOption[];
  readonly follows: boolean;
  readonly alone: boolean;
}

/** Whether a row's condition field stands on a card with a condition of its own, which a row naming none keeps to. */
const cardAsks = (field: HaFormSchemaItem, card: Bag | undefined): boolean =>
  field.condition?.follows !== undefined && modeOf(card?.[field.condition.follows]) !== 'always';

/** How a condition is asked as it stands: a row's that names none keeps to the card's where the card has one. */
const askedOf = (
  field: HaFormSchemaItem,
  data: Bag,
  card: Bag | undefined,
): WhenMode | 'follows' =>
  data[field.name] === undefined && cardAsks(field, card) ? 'follows' : modeOf(data[field.name]);

/**
 * How the conditions of a form stand in what it holds (`data`), by their names: a state's choices are what the entity
 * read lists and says now, and out of reach, in Home Assistant's words, with those already chosen; `card` is the
 * card's form, which a row's condition may follow.
 */
export function standsOf(
  schema: readonly HaFormSchemaItem[],
  data: Bag,
  hass: HomeAssistant | undefined,
  card?: Bag,
): Readonly<Record<string, ConditionStand>> {
  return Object.fromEntries(
    conditionsOf(schema).map((field) => {
      const when = bagOf(data[field.name]);
      const mode = askedOf(field, data, card);
      const state = hass?.states[String(when['entity'] ?? data['entity'])];
      const listed: unknown = state?.attributes['options'];
      const values =
        mode === 'state' || mode === 'state_not'
          ? [
              ...(Array.isArray(listed) ? listed.map(String) : []),
              ...(state ? [state.state, 'unavailable'] : []),
              ...statesOf(when[mode]),
            ]
          : [];
      const stand: ConditionStand = {
        mode,
        states: [...new Set(values)].map((value) => ({
          value,
          label: (state && hass?.formatEntityState?.(state, value)) || value,
        })),
        follows: cardAsks(field, card),
        alone: field.condition?.alone === true,
      };
      return [field.name, stand];
    }),
  );
}

/** A condition's fields as it stands: how it is asked, what that asks for beside it, and the entity it reads. */
function conditionFields(
  name: string,
  { mode, states, follows, alone }: ConditionStand,
): HaFormSchemaItem[] {
  const asked = choiceField(name, [
    ...(follows ? [['follows', 'editor.when_follows'] as const] : []),
    // a card's own condition that asks nothing does nothing: its first choice says so (`alone`)
    ...WHEN_MODES.map(
      (value) => [value, value === 'always' && alone ? 'option.never' : MODE_WORDS[value]] as const,
    ),
  ]);
  if (mode === 'always' || mode === 'follows') return [asked];
  const asks: HaFormSchemaItem[] =
    mode === 'state' || mode === 'state_not'
      ? [
          {
            name: 'when_state',
            selector: {
              select: {
                multiple: true,
                custom_value: true,
                mode: 'dropdown',
                options: [...states],
              },
            },
          },
        ]
      : [
          ...(mode === 'below' ? [] : [anyNumberField('when_above')]),
          ...(mode === 'above' ? [] : [anyNumberField('when_below')]),
        ];
  // a row's reads its own entity where it names none; a card's own has none to fall back on
  const entity = entityField(undefined, 'when_entity', false);
  return [
    fieldRow(asked, ...asks),
    alone ? entity : { ...entity, helper: 'editor.when_entity_helper' },
  ];
}

/** A schema with each condition field as it stands (`stands`, by its name), through its rows: itself where it has none. */
export const withConditions = (
  schema: readonly HaFormSchemaItem[],
  stands: Readonly<Record<string, ConditionStand>>,
): readonly HaFormSchemaItem[] =>
  Object.keys(stands).length
    ? schema.flatMap((item) => {
        const stand = item.condition && stands[item.name];
        return item.schema
          ? [{ ...item, schema: withConditions(item.schema, stands) }]
          : stand
            ? conditionFields(item.name, stand)
            : [item];
      })
    : schema;

/**
 * A form's data with its conditions (`fields`) as their fields hold them: how each is asked under its own name, its
 * parts beside it; a row's on the card's form (`card`) that it may keep to.
 */
export function unfoldConditions(data: Bag, fields: readonly HaFormSchemaItem[], card?: Bag): Bag {
  if (!fields.length) return data;
  const next: Record<string, unknown> = { ...data };
  for (const field of fields) {
    const { name } = field;
    const when = bagOf(data[name]);
    const mode = askedOf(field, data, card);
    next[name] = mode;
    next['when_above'] = when['above'] ?? undefined;
    next['when_below'] = when['below'] ?? undefined;
    next['when_state'] = statesOf(when[mode === 'state_not' ? mode : 'state']);
    next['when_entity'] = when['entity'];
  }
  return next;
}

/**
 * A form's value with its conditions (`fields`) back as the config holds them (`ShowWhen`): the parts the choice asks
 * for (a bound not typed yet keeps its place), none at all for "always" — save a row's on a card with a condition of
 * its own (`card`), which says `always` to show whatever the card's says, and says none to keep to it; one whose
 * fields stand as they were handed (`held`) stays as the config wrote it.
 */
export function foldConditions(
  value: Bag,
  held: Bag,
  fields: readonly HaFormSchemaItem[],
  card?: Bag,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...value };
  for (const field of fields) {
    const { name } = field;
    const before = unfoldConditions(held, [field], card);
    const touched = [name, ...WHEN_PARTS].some(
      (key) => JSON.stringify(next[key]) !== JSON.stringify(before[key]),
    );
    const mode = next[name];
    const [above, below, states, entity] = WHEN_PARTS.map((key) => next[key]);
    for (const key of WHEN_PARTS) delete next[key];
    if (!touched) {
      if (held[name] === undefined) delete next[name];
      else next[name] = held[name];
    } else if (mode === 'always' && cardAsks(field, card)) next[name] = 'always';
    else if (mode === 'always' || !WHEN_MODES.includes(mode as WhenMode)) delete next[name];
    else {
      const words = statesOf(states);
      next[name] = {
        ...(typeof entity === 'string' && entity ? { entity } : {}),
        // a bound follows its figure from above to below and back
        ...(mode === 'above' || mode === 'between'
          ? { above: above ?? (mode === 'above' ? below : undefined) ?? null }
          : {}),
        ...(mode === 'below' || mode === 'between'
          ? { below: below ?? (mode === 'below' ? above : undefined) ?? null }
          : {}),
        ...(mode === 'state' || mode === 'state_not'
          ? { [mode]: words.length === 1 ? words[0] : words }
          : {}),
      };
    }
  }
  return next;
}

/** The choices of a unit select: the automatic one, then each unit by its symbol. */
export const unitChoices = (units: readonly string[]): SelectOption[] => [
  { value: 'auto', label: editorWord('option.auto') },
  ...units.map((value) => ({ value, label: value })),
];

/** Every unit a card's figures may be asked in: the ladders of power, energy, volume and distance. */
const EVERY_LADDER: readonly string[] = Object.values(LADDERS).flat();
const DECIMALS: readonly OptionWord[] = ['auto', '0', '1', '2', '3'];

/**
 * The unit a card's figures read in and their decimals, on one row, in what the card shows. `unit` offers the
 * ladders given (every one by default, narrowed to the entity's class at render where the card says so, through
 * `unitChoicesOf`), or a unit typed; `decimals` is fixed, or automatic (the sensor's own precision, else the figure's
 * size). Neither default is written (`NUMBER_DEFAULTS`). `when` says while the unit can act: an entity whose unit
 * has no ladder gives it nothing to do (`hasLadder`).
 */
export const numberFields = ({
  units = EVERY_LADDER,
  when,
  decimals = DECIMALS,
}: {
  units?: readonly string[];
  when?: HaFormSchemaItem['when'];
  decimals?: readonly OptionWord[];
} = {}): HaFormSchemaItem => {
  const unit: HaFormSchemaItem = {
    name: 'unit',
    selector: {
      select: { mode: 'dropdown', custom_value: true, options: unitChoices(units) },
    },
  };
  return fieldRow(when ? onlyWhen(when, unit) : unit, selectField('decimals', decimals));
};

/** What the row shows where the config says nothing: automatic, both. */
export const NUMBER_DEFAULTS = { unit: 'auto', decimals: 'auto' } as const;

/**
 * A tile's readouts inside its item's form (1.22, #197): Home Assistant's list of objects — each a sensor with a
 * name, a unit and decimals of its own, added and edited in its dialog and dragged into order. The rows editor hands
 * it items and writes them back as the card reads them, a sensor alone as its id (`innerLists`).
 */
export const readoutsField = (): HaFormSchemaItem => {
  const { computeLabel } = formLabels();
  return {
    name: 'readouts',
    selector: {
      object: {
        multiple: true,
        label_field: 'entity',
        description_field: 'name',
        fields: Object.fromEntries(
          [entityField(['sensor']), textField('name'), ...(numberFields().schema ?? [])].map(
            (field) => [
              field.name,
              {
                selector: field.selector,
                required: field.required ?? false,
                label: computeLabel(field, (key) => key),
              },
            ],
          ),
        ),
      },
    },
  };
};

/**
 * A reading's fields (1.28, `readings.ts`), in the editor's language: whose it is — an entity, one of its attributes,
 * or a value of its own (words, an entity, a template, `duration`) — what it is called, its icon, its figure's unit
 * and decimals, how it is said, its colours, its thresholds and when it shows, as YAML, and what it answers of its own.
 */
export const readingItemFields = (): HaFormSchemaItem[] => [
  entityField(undefined, 'entity', false),
  textField('attribute'),
  textField('value'),
  textField('name'),
  iconField(),
  numberFields(),
  {
    name: 'state_display',
    selector: {
      select: {
        mode: 'dropdown',
        options: [
          ...optionChoices(['auto', 'text', 'icon']),
          { value: 'both', label: editorWord('editor.icon_and_words') },
        ],
      },
    },
  },
  accentField('color', { item: 'own' }),
  { name: 'state_icons', selector: { object: {} } },
  { name: 'state_colors', selector: { object: {} } },
  { name: 'thresholds', selector: { object: {} } },
  { name: 'show_when', selector: { object: {} } },
  actionField(),
  actionField('hold_action'),
  actionField('double_tap_action', 'none'),
];

/**
 * Readings inside an item's form (1.28, `readings.ts`): Home Assistant's list of objects, each reading's `fields`,
 * added and edited in its dialog and dragged into order; named by its entity, else by its value (`label`). The rows
 * editor hands it items and writes them back as the card reads them (`innerLists`).
 */
export const readingsField = (
  name: string,
  fields: readonly HaFormSchemaItem[],
  helper: MessageKey,
  label = 'entity',
): HaFormSchemaItem => {
  const { computeLabel } = formLabels({
    attribute: 'editor.attribute',
    value: 'editor.threshold_value',
    state_display: 'editor.state_display',
    state_icons: 'editor.state_icons',
    state_colors: 'editor.state_colors',
    thresholds: 'editor.thresholds',
    show_when: 'editor.show_when',
    double_tap_action: 'editor.double_tap_action',
  });
  return {
    name,
    helper,
    selector: {
      object: {
        multiple: true,
        label_field: label,
        description_field: 'name',
        fields: Object.fromEntries(
          fields
            .flatMap((field) => field.schema ?? [field])
            .map((field) => [
              field.name,
              {
                selector: field.selector,
                required: false,
                label: computeLabel(field, (key) => key),
              },
            ]),
        ),
      },
    },
  };
};

/** A threshold's tone (1.22, #204): the palette's, or None — what it claims is then drawn as past none (a band ends). */
const thresholdTone = (): HaFormSchemaItem => ({
  name: 'tone',
  selector: {
    select: {
      mode: 'dropdown',
      options: [...optionChoices(['none']), ...toneSelector().select.options],
    },
  },
});

/**
 * A threshold's own fields beside its tone: its value — a figure, an entity or a template, typed, the words under it
 * saying so — and whether it colours under it rather than from it up; a colour of its own in its tone's place; what
 * its band is called beside its icon, which say it where colour alone would not.
 */
const THRESHOLD_FIELDS: readonly HaFormSchemaItem[] = [
  { name: 'value', required: true, selector: { text: {} } },
  boolField('below'),
  accentField('color', { item: 'own' }),
  fieldRow(textField('label'), iconField()),
];

const THRESHOLD_LABELS = formLabels({ value: 'editor.threshold_value' });

/**
 * A card's thresholds, item by item (1.22, #204: every numeric card's, the Chart card's since 1.11): a tone picked adds
 * one (a colour of its own keeps it too), its value and the rest in its row; over them, where the card wears its band's
 * colour (`tint`), its tint (`bandTintFields`). Built as an editor is, in its language.
 */
export const thresholdsList = ({ tint = false } = {}): RowsListSpec => ({
  key: 'thresholds',
  title: 'editor.thresholds',
  helper: 'editor.thresholds_helper',
  idKey: 'tone',
  also: ['color'],
  // its `label`, its `value` are a threshold's, whatever the card's fields of those names say
  ownHelpers: true,
  ...(tint ? { fields: ['tint', 'tint_style'] } : {}),
  picker: thresholdTone(),
  keys: ['tone', 'value', 'below', 'color', 'label', 'icon'],
  schema: [thresholdTone(), ...THRESHOLD_FIELDS],
  computeLabel: THRESHOLD_LABELS.computeLabel,
  computeHelper: (schema) =>
    schema.name === 'value'
      ? editorWord('editor.threshold_helper')
      : schema.name === 'below'
        ? editorWord('editor.below_helper')
        : undefined,
});

/**
 * A row's thresholds inside its item's form (1.22, #204: a readout's, a stat tile's, a tile's of a group): Home
 * Assistant's list of objects, each a threshold's fields, added and edited in its dialog and dragged into order.
 */
export const thresholdsField = (): HaFormSchemaItem => ({
  name: 'thresholds',
  selector: {
    object: {
      multiple: true,
      label_field: 'value',
      description_field: 'label',
      fields: Object.fromEntries(
        [thresholdTone(), ...THRESHOLD_FIELDS]
          .flatMap((field) => field.schema ?? [field])
          .map((field) => [
            field.name,
            {
              selector: field.selector,
              required: field.required ?? false,
              label: THRESHOLD_LABELS.computeLabel(field, (key) => key),
            },
          ]),
      ),
    },
  },
});

/** Whether a card or an item names thresholds: what its tint acts on. */
export const holdsThresholds = ({ thresholds }: Readonly<Record<string, unknown>>): boolean =>
  Array.isArray(thresholds) && thresholds.length > 0;

/** Whether an item of a card's lists (`keys`) names thresholds: what the card's tint acts on (a stat tile's fill). */
export const listsHoldThresholds =
  (...keys: readonly string[]) =>
  (data: Readonly<Record<string, unknown>>): boolean =>
    keys.some((key) =>
      listed(data, key).some(
        (item) =>
          typeof item === 'object' &&
          item !== null &&
          holdsThresholds(item as Readonly<Record<string, unknown>>),
      ),
    );

/**
 * When a reading's card wears its band's colour (`tint`, 1.22, #204): never (the default), or while its reading is past
 * a threshold — shown while the card names one (`when`).
 */
export const bandTintField = (when = holdsThresholds): HaFormSchemaItem =>
  onlyWhen(
    when,
    choiceField('tint', [
      ['off', 'option.never'],
      ['on', 'editor.past_threshold'],
    ]),
  );

/**
 * A reading's card in its band's colour beyond its marks (1.22, #204: `tint`, one design with the device cards'
 * `tintFields`): never (the default), or while its reading is past a threshold; and as what (`tint_style`: a wash of
 * it, or its edge) — shown while the card names a threshold, the style while the tint shows, over its thresholds
 * (`thresholdsList` draws them there).
 */
export const bandTintFields = (): HaFormSchemaItem =>
  fieldRow(
    bandTintField(),
    onlyWhen(
      (data) => holdsThresholds(data) && tints(data),
      choiceField('tint_style', [
        ['wash', 'option.wash'],
        ['edge', 'option.edge'],
      ]),
    ),
  );

/** What a reading's card does where it names no tint (`bandTintFields`): none, whatever the house's devices do. */
export const BAND_TINT = { tint: 'off', tint_style: 'wash' } as const;

/** The unit of the card's entity as the editor's `when` and `choices` read it: none where the house does not hold it. */
const unitOf = (
  data: Readonly<Record<string, unknown>>,
  hass?: HomeAssistant,
): string | undefined => {
  const id = data['entity'];
  return typeof id === 'string' && hass?.states[id] ? resolveEntity(hass, id).unit : undefined;
};

/** Whether the card's entity's figures can be asked in another unit: its unit converts (one not there: shown). */
export const hasLadder = (
  data: Readonly<Record<string, unknown>>,
  hass?: HomeAssistant,
): boolean => {
  const unit = unitOf(data, hass);
  return unit === undefined || unitClass(unit) !== undefined;
};

/** The units the editor offers a card's entity: its class's ladder (a class without one: typed), as its `choices`. */
export const unitChoicesOf: EditorChoices = (config, hass) => {
  const unit = unitOf(config, hass);
  return unit !== undefined && unitClass(unit) ? { unit: unitChoices(ladderOf(unit)) } : {};
};
