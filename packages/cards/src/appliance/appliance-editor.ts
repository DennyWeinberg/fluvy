import {
  strings,
  type HaFormSchemaItem,
  type HomeAssistant,
  type KeyOf,
  type LovelaceConfigForm,
  type MessageKey,
} from '@fluvy/core';
import {
  applianceVariant as variantOf,
  APPLIANCE_VARIANTS,
  type ApplianceVariant,
} from '../appliances-family.js';
import { BADGE_BASE } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  accentField,
  actionField,
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  editorLabels,
  editorLanguage,
  editorWord,
  entityField,
  fieldRow,
  iconField,
  listed,
  nameField,
  nameIconFields,
  numberField,
  onlyWhen,
  orderedField,
  selectField,
  headFields,
  headSection,
  showsSection,
  TEMPERATURE_BASE,
  textField,
} from '../shared/form.js';
import type {
  EditorChoices,
  EditorDefaults,
  OwnEntities,
  SelectOption,
  RowsListSpec,
} from '../shared/rows-editor.js';
import {
  canAtAll,
  COMMAND_NAMES,
  CONFIRM_ACTION,
  confirmDefault,
  CONFIRM_NAMES,
  mealAmount,
  targetSetter,
  type Action,
  type CommandName,
  type ConfirmName,
} from './commands.js';
import {
  choiceField,
  confirmChoices,
  confirmField,
  confirmHelper,
  deviceField,
  kindField,
  option,
  pictureMinField,
  roleEntityField,
  sectionField,
} from './form.js';
import {
  KIND_TILES,
  KIND_VALUES,
  ROW_KEYS,
  rowEntry,
  type ClimateRow,
  type RowEntry,
  type RowKey,
} from './full.js';
import {
  APPLIANCE_READOUTS,
  KIND_DEFAULTS,
  unloads,
  type ApplianceKind,
  type ApplianceReadout,
  type Hero,
} from './kinds.js';
import { LOW_DAYS, MAINTENANCE_KEYS, type MaintenanceKey } from './maintenance.js';
import { isPet } from './pets.js';
import { stateOf } from './refs.js';
import { FINISHED_AFTER, RUNNING_POWER } from './plug.js';
import { findAppliance, isPlug, type ApplianceFound } from './reading.js';
import { applianceDevice, entriesOf, NO_DEVICE, type ApplianceRole } from './roles.js';
import { BOOST_KEYS, zoneOf } from './zones.js';
import {
  CLIMATE_WORD,
  CONTROL_ACTIONS,
  optionWord,
  optionsOf,
  type ApplianceCardConfig,
} from './appliance-card.js';

/** The Appliance card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('appliance');

/** A role the editor names by its word, `appliance.role_<role>`. */
type NamedRole = Extract<ApplianceRole, RoleWord<KeyOf<'appliance'>>>;

type RoleWord<K> = K extends `role_${infer Role}` ? Role : never;

/**
 * The parts a person names by hand in the editor, each by its word, in the order they think of them — what it is doing,
 * its power, its programme and its times, its temperatures, its door, its buttons, what it reads, a pet device's own —
 * and where each is offered: on every kind, or on the heroes and kinds it names (a coffee machine is never offered a
 * litter box's clean). YAML names any role on any kind.
 */
const NAMED_ROLES: ReadonlyArray<readonly [NamedRole, ...Array<Hero | ApplianceKind>]> = [
  ['state'],
  ['power'],
  ['program', 'cycle', 'heat', 'coffee'],
  ['phase', 'cycle'],
  ['remaining', 'cycle', 'heat'],
  ['finish', 'cycle', 'heat'],
  ['elapsed', 'cycle', 'heat'],
  ['total', 'cycle', 'heat'],
  ['progress', 'cycle', 'heat'],
  ['start_at', 'cycle', 'heat'],
  ['temperature', 'cycle', 'heat', 'cold', 'coffee', 'climate'],
  ['target', 'heat', 'air_fryer'],
  ['probe', 'oven'],
  ['door', 'cycle', 'oven', 'cold'],
  ['remote', 'cycle', 'heat'],
  ['start', 'cycle', 'heat', 'coffee'],
  ['pause', 'cycle', 'oven', 'litter_box'],
  ['resume', 'cycle', 'oven', 'litter_box'],
  ['stop', 'cycle', 'heat', 'coffee', 'litter_box'],
  ['light', 'oven', 'microwave', 'hood', 'litter_box'],
  ['error'],
  ['energy'],
  ['water', 'washer', 'washer_dryer', 'dishwasher'],
  ['watts'],
  ['running'],
  ['online'],
  ['feed', 'feeder'],
  ['schedule', 'feeder'],
  ['next_feed', 'feeder'],
  ['last_feed', 'feeder'],
  ['fed_today', 'feeder'],
  ['clean', 'litter_box'],
  ['last_pet', 'fountain', 'litter_box'],
];

/** The roles the editor offers an appliance of a kind, and those its config names already, each by its word. */
function rolesOffered(kind: ApplianceKind, named: ApplianceCardConfig['roles']): SelectOption[] {
  const hero = KIND_DEFAULTS[kind].hero;
  return NAMED_ROLES.filter(
    ([role, ...where]) =>
      !where.length ||
      where.includes(kind) ||
      where.includes(hero) ||
      named?.some((entry) => entry.role === role),
  ).map(([role]) => ({ value: role, label: editorWord(`appliance.role_${role}`) }));
}

/** A role named by hand: which, and its entity or None, in the editor's language (one form a language). */
const roleForms = new Map<string, readonly HaFormSchemaItem[]>();

function roleFields(): readonly HaFormSchemaItem[] {
  const { language } = editorLanguage();
  const form = roleForms.get(language) ?? [rolePicker(), roleEntityField()];
  roleForms.set(language, form);
  return form;
}

/** What the editor's lists offer while the card names its appliance's device: the device's own entities (#115). */
const OWN: OwnEntities = {
  entities: (config, hass) => {
    const c = config as ApplianceCardConfig;
    return entriesOf(hass, applianceDevice(hass, c.device, c.entity)).map(
      (entry) => entry.entity_id,
    );
  },
  label: 'appliance.editor_own_entities',
};

/**
 * Those of `names` an appliance can do at all (each by its `actions`), as its integration and its roles let a card,
 * whatever its entities say now (`canAtAll`: a select that lists nothing while the appliance sleeps); every one where
 * nothing of an appliance is found (none picked yet, or one the house no longer has).
 */
function doable<Name extends string>(
  found: ApplianceFound | undefined,
  hass: HomeAssistant | undefined,
  names: readonly Name[],
  actions: (name: Name) => readonly Action[],
): readonly Name[] {
  if (!found || (!found.candidates.length && !Object.keys(found.entities.roles).length))
    return names;
  const { platform, entities } = found;
  return names.filter((name) =>
    actions(name).some((action) => canAtAll(hass, platform, entities.roles, action)),
  );
}

/** What a card may ask before (#120): the commands its appliance can send at all (`doable`). */
const confirmable = (
  found: ApplianceFound | undefined,
  hass: HomeAssistant | undefined,
): readonly ConfirmName[] => doable(found, hass, CONFIRM_NAMES, (name) => [CONFIRM_ACTION[name]]);

/** The buttons a card may draw (`controls`, #269): those its appliance can do at all (`doable`). */
const controllable = (
  found: ApplianceFound | undefined,
  hass: HomeAssistant | undefined,
): readonly CommandName[] => doable(found, hass, COMMAND_NAMES, (name) => CONTROL_ACTIONS[name]);

/** The reminder picker: what the card may remind of, by its word. */
function reminderPicker() {
  return choiceField(
    'key',
    MAINTENANCE_KEYS.map((key) => [key, `appliance.m_${key}`] as const),
  );
}

/** The row picker: what a row may say, each by its word (a reminder by its noun). */
function rowPicker() {
  return choiceField(
    'key',
    ROW_KEYS.map(
      (key) =>
        [
          key,
          (MAINTENANCE_KEYS as readonly string[]).includes(key)
            ? `appliance.n_${key as MaintenanceKey}`
            : key in CLIMATE_WORD
              ? CLIMATE_WORD[key as ClimateRow]
              : `appliance.row_${key as Exclude<RowKey, MaintenanceKey | ClimateRow>}`,
        ] as const,
    ),
  );
}

/** The role picker: the parts a person names by hand, each by its word (the editor offers the kind's, `choices`). */
function rolePicker() {
  return choiceField(
    'role',
    NAMED_ROLES.map(([role]) => [role, `appliance.role_${role}`] as const),
  );
}

/** What the appliance a config names is, for the editor's defaults: the card's word, else the house's. */
function kindFor(config: ApplianceCardConfig, hass: HomeAssistant | undefined): ApplianceKind {
  if (config.kind && config.kind !== 'auto') return config.kind;
  if (!hass) return 'washer';
  const found = findAppliance(hass, {
    device: config.device,
    entity: config.entity,
    roles: config.roles,
  });
  return found.verdict && 'kind' in found.verdict ? found.verdict.kind : 'appliance';
}

/**
 * The rows editor's list of a whole card's rows (or a pet device's tiles): what each says, its name, icon, colour and
 * actions.
 */
function rowsList(key: 'rows' | 'tiles', title: MessageKey): RowsListSpec {
  return {
    key,
    idKey: 'key',
    also: ['entity'],
    title,
    keys: [
      'key',
      'entity',
      'name',
      'icon',
      'color',
      'tap_action',
      'hold_action',
      'double_tap_action',
    ],
    computeLabel: (schema) =>
      schema.name === 'key' ? editorWord('appliance.editor_row') : undefined,
    picker: rowPicker(),
    own: OWN,
    read: (raw) =>
      typeof raw === 'string' || (typeof raw === 'object' && raw !== null)
        ? { ...rowEntry(raw as string | RowEntry) }
        : null,
    schema: [
      rowPicker(),
      entityField(undefined, 'entity', false),
      nameIconFields(),
      accentField('color', { item: 'own' }),
      // a reminder's hold resets it, after asking, where its integration lets a card
      actionFields({ hold: null }),
    ],
  };
}

/** Whether the editor's card is a pet device's (its tiles and its days are offered then). */
const petCard = (data: Readonly<Record<string, unknown>>, hass?: HomeAssistant): boolean =>
  isPet(kindFor(data as ApplianceCardConfig, hass));

/* ---------- which settings act on the editor's appliance (#269) ---------- */

type Asked = Readonly<Record<string, unknown>>;

/** The heroes whose whole card draws what `show_hero` hides: a cycle's, a heat's or a plug's figures, a pet's tiles. */
const FIGURES: readonly Hero[] = ['cycle', 'heat', 'plug', 'pet', 'climate'];

/** The heroes that finish (a cycle, a heat, a plug's cycle): how long "Done" stays. */
const FINISHES: readonly Hero[] = ['cycle', 'heat', 'plug'];

/** The kinds with a door to stand open, where nothing of the appliance is found to say whether it has one. */
const DOORS: readonly ApplianceKind[] = [
  'washer',
  'dryer',
  'washer_dryer',
  'dishwasher',
  'oven',
  'microwave',
  'fridge',
  'freezer',
  'wine',
];

/** A `when` of the layout alone: the card's own, else its kind's. */
function laidOut(...layouts: readonly ApplianceVariant[]): (data: Asked) => boolean {
  return (data) => layouts.includes(variantOf(data as ApplianceCardConfig));
}

/** The appliance the editor is about, as its settings read it. */
interface Edited {
  readonly kind: ApplianceKind;
  /** The hero it draws: its kind's, or a plug's where a switch and its power say what it does. */
  readonly hero: Hero;
  /** What its device has; none where nothing of it is found (no house to ask, or one that no longer has it). */
  readonly found: ApplianceFound | undefined;
}

/** The appliance as an editor's form asks it: once for every field of the form as it stands (one config, one house). */
const editedOnce = new WeakMap<
  object,
  { readonly hass: HomeAssistant | undefined; readonly edited: Edited | undefined }
>();

/**
 * What the editor's appliance is: the kind the card reads (the config's, else its device's, an appliance on a plug
 * where nothing says), its hero, what its device has. None where the editor cannot tell — no kind named and nothing of
 * an appliance found, or what is never one: every setting is offered then, as before.
 */
function edited(data: Asked, hass: HomeAssistant | undefined): Edited | undefined {
  const kept = editedOnce.get(data);
  if (kept && kept.hass === hass) return kept.edited;
  const config = data as ApplianceCardConfig;
  const all = hass ? findAppliance(hass, config) : undefined;
  const found =
    all && (all.candidates.length || Object.keys(all.entities.roles).length) ? all : undefined;
  const verdict = found?.verdict;
  // what is never an appliance tells nothing; a device nothing names is an appliance on a plug, as the card reads it
  const kind: ApplianceKind | undefined =
    config.kind && config.kind !== 'auto'
      ? config.kind
      : verdict
        ? 'kind' in verdict
          ? verdict.kind
          : undefined
        : found
          ? 'appliance'
          : undefined;
  const appliance: Edited | undefined = kind
    ? {
        kind,
        hero: found && isPlug(found.entities.roles) ? 'plug' : KIND_DEFAULTS[kind].hero,
        found,
      }
    : undefined;
  editedOnce.set(data, { hass, edited: appliance });
  return appliance;
}

/** Whether the editor's appliance draws one of `heroes`: so wherever the editor cannot tell what it is. */
function draws(data: Asked, hass: HomeAssistant | undefined, ...heroes: readonly Hero[]): boolean {
  const appliance = edited(data, hass);
  return !appliance || heroes.includes(appliance.hero);
}

/** Whether an oven's target is one its integration lets a card set (its stepper can act). */
function setsTarget(data: Asked, hass: HomeAssistant | undefined): boolean {
  const found = edited(data, hass)?.found;
  return !found || targetSetter(hass, found.platform, found.entities.roles) !== undefined;
}

/** Whether the whole card draws an oven's target with its stepper, in the place of its figures. */
const targetStepped = (data: Asked, hass: HomeAssistant | undefined): boolean =>
  data['setpoint_style'] === 'stepper' && setsTarget(data, hass);

/** Whether the whole card draws the hero's figures: a cycle's, a plug's, an oven's without its target's stepper. */
const figured = (data: Asked, hass: HomeAssistant | undefined): boolean =>
  data['show_hero'] !== false &&
  (draws(data, hass, 'cycle', 'plug') || (draws(data, hass, 'heat') && !targetStepped(data, hass)));

/** Whether the appliance runs a cycle in steps to draw (a washer's, a dryer's, a dishwasher's). */
function hasSteps(data: Asked, hass: HomeAssistant | undefined): boolean {
  const appliance = edited(data, hass);
  return (
    !appliance || (appliance.hero === 'cycle' && KIND_DEFAULTS[appliance.kind].steps.length > 0)
  );
}

/** Whether a head's circle is drawn: the compact and ring heads', a fridge's compartments' in their rows. */
const circled = (data: Asked, hass: HomeAssistant | undefined): boolean =>
  laidOut('compact', 'ring')(data) ||
  (laidOut('full')(data) &&
    draws(data, hass, 'cold') &&
    data['show_zones'] !== false &&
    data['setpoint_style'] === 'stepper');

/** Whether the whole card draws a fridge's quick modes: one that has some. */
function quickModes(data: Asked, hass: HomeAssistant | undefined): boolean {
  const found = edited(data, hass)?.found;
  return (
    laidOut('full')(data) &&
    draws(data, hass, 'cold') &&
    (!found || found.entities.boosts.length > 0)
  );
}

/** Whether the whole card draws a coffee machine's drinks. */
function brews(data: Asked, hass: HomeAssistant | undefined): boolean {
  const appliance = edited(data, hass);
  return (
    laidOut('full')(data) &&
    (!appliance || (appliance.kind === 'coffee' && appliance.hero === 'state'))
  );
}

/** Whether the whole card draws its rows. */
function drawsRows(data: Asked): boolean {
  return laidOut('full')(data) && data['show_rows'] !== false;
}

/** Whether the appliance has buttons to draw: something it can do at all. */
const commanded = (data: Asked, hass: HomeAssistant | undefined): boolean =>
  controllable(edited(data, hass)?.found, hass).length > 0;

/** Whether the appliance has reminders to say: any its device has, any the card names. */
function reminds(data: Asked, hass: HomeAssistant | undefined): boolean {
  const found = edited(data, hass)?.found;
  return !found || found.entities.maintenance.length > 0 || listed(data, 'maintenance').length > 0;
}

/** Whether a finished cycle may wait to be unloaded: a washer's, a dryer's, a dishwasher's, or any whose card asks. */
function unloading(data: Asked, hass: HomeAssistant | undefined): boolean {
  const appliance = edited(data, hass);
  return !appliance || unloads(appliance.kind) || data['unload_reminder'] === true;
}

/** Whether the appliance has a door the card watches: its own, a compartment's. */
function opens(data: Asked, hass: HomeAssistant | undefined): boolean {
  const appliance = edited(data, hass);
  if (!appliance) return true;
  const { kind, found } = appliance;
  if (!found) return DOORS.includes(kind);
  const { roles, zones } = found.entities;
  return (
    roles.door !== undefined ||
    found.candidates.some(
      (candidate) => zones.includes(candidate.id) && zoneOf(candidate)?.part === 'door',
    )
  );
}

/** A feeder's meal amount for the editor, where it takes one from the card: the card's, else its smallest. */
function feedAmountOf(
  config: ApplianceCardConfig,
  hass: HomeAssistant | undefined,
  kind: ApplianceKind,
  found: ApplianceFound | undefined,
): { feed_amount?: number } {
  if (kind !== 'feeder' || !hass) return {};
  const feed = found?.entities.roles.feed;
  const amount =
    feed && !feed.startsWith('button.')
      ? mealAmount(stateOf(hass, feed), config.feed_amount)
      : undefined;
  return amount === undefined ? {} : { feed_amount: amount };
}

export const base = [...BADGE_BASE, ...TEMPERATURE_BASE];
export const keys = configKeys<ApplianceCardConfig>()([
  'device',
  'kind',
  'variant',
  'unit',
  'picture',
  'picture_min',
  'image',
  'show_power',
  'power_action',
  'show_notify',
  'show_hero',
  'show_stepper',
  'show_zones',
  'show_drinks',
  'drinks',
  'show_rows',
  'rows',
  'tiles',
  'feed_amount',
  'row_values',
  'show_modes',
  'readouts',
  'sensors',
  'show_progress',
  'progress_style',
  'time',
  'show_maintenance',
  'maintenance',
  'low_level',
  'low_days',
  'zones',
  'setpoint_style',
  'modes',
  'modes_style',
  'door_alert',
  'show_controls',
  'controls',
  'confirm',
  'show_programs',
  'unload_reminder',
  'unload_after',
  'done_for',
  'running_power',
  'finished_after',
  'roles',
  'scan',
]);
export const lists: readonly RowsListSpec[] = [
  // the whole card's rows
  { ...rowsList('rows', 'appliance.editor_rows'), when: drawsRows },
  // a pet device's tiles, said as its rows are: the whole card's hero and the compact card's (where it shows), the
  // dial's first that says what is left
  {
    ...rowsList('tiles', 'option.tiles'),
    when: (data, hass) =>
      petCard(data, hass) &&
      (laidOut('ring')(data) || (laidOut('full', 'compact')(data) && data['show_hero'] !== false)),
  },
  {
    key: 'sensors',
    title: 'appliance.editor_sensors',
    domains: ['sensor', 'binary_sensor', 'number', 'select'],
    keys: ['entity', 'name'],
    schema: [entityField(undefined, 'entity'), nameField()],
    own: OWN,
    // the compact card's readouts, after its own
    when: laidOut('compact'),
  },
  {
    key: 'maintenance',
    idKey: 'key',
    title: 'appliance.editor_maintenance',
    keys: ['key', 'name', 'icon', 'color', 'tap_action', 'hold_action', 'double_tap_action'],
    computeLabel: (schema) =>
      schema.name === 'key' ? editorWord('appliance.editor_key') : undefined,
    picker: reminderPicker(),
    when: reminds,
    schema: [
      reminderPicker(),
      fieldRow(textField('name'), iconField()),
      accentField('color', { item: 'own' }),
      // a reminder's hold resets it, after asking, where its integration lets a card
      actionFields({ hold: null }),
    ],
  },
  {
    key: 'zones',
    title: 'appliance.editor_zones',
    // a fridge's compartments, a hob's plates
    when: (data, hass) => draws(data, hass, 'cold', 'hob'),
    domains: ['number', 'climate', 'select', 'sensor'],
    keys: ['entity', 'name', 'icon', 'color', 'tap_action', 'hold_action', 'double_tap_action'],
    schema: [
      entityField(undefined, 'entity'),
      nameIconFields(),
      accentField('color', { item: 'own' }),
      actionFields(),
    ],
    own: OWN,
  },
  {
    key: 'roles',
    idKey: 'role',
    title: 'appliance.editor_roles',
    keys: ['role', 'entity'],
    computeLabel: (schema) =>
      schema.name === 'role' ? editorWord('appliance.editor_role') : undefined,
    picker: rolePicker(),
    schema: roleFields(),
    // its words in the editor's language: None's too
    schemaOf: roleFields,
    // whether the card searches its device for the rest, over the roles named by hand
    fields: ['scan'],
    helper: 'appliance.editor_roles_helper',
    own: OWN,
  },
];

/** What the editor shows where the config says nothing: what the card does then, for the appliance it is about. */
export const defaults: EditorDefaults = (config, hass) => {
  const c = config as ApplianceCardConfig;
  const kind = kindFor(c, hass);
  const defaults = KIND_DEFAULTS[kind];
  const variant = variantOf(c);
  const found = hass ? findAppliance(hass, c) : undefined;
  return {
    kind: 'auto',
    variant,
    unit: 'both',
    picture: 'art',
    picture_min: 'auto',
    show_power: true,
    show_notify: true,
    show_hero: true,
    show_stepper: true,
    show_zones: true,
    show_drinks: true,
    show_rows: true,
    ...(isPet(kind) ? { tiles: [...(KIND_TILES[kind] ?? [])], low_days: LOW_DAYS } : {}),
    ...feedAmountOf(c, hass, kind, found),
    row_values: KIND_VALUES[kind],
    show_modes: false,
    readouts: defaults.readouts.filter((key) => key !== 'program'),
    show_progress: true,
    progress_style: 'auto',
    time: 'both',
    show_maintenance: true,
    setpoint_style: 'readout',
    modes_style: 'chips',
    show_controls: variant === 'ring',
    // the kind's buttons the appliance can do: those the card draws
    controls: defaults.controls.filter((name) => controllable(found, hass).includes(name)),
    confirm: confirmDefault(kind).filter((name) => confirmable(found, hass).includes(name)),
    show_programs: false,
    unload_reminder: defaults.unload,
    unload_after: 30,
    done_for: 120,
    door_alert: defaults.doorAlert,
    low_level: 20,
    running_power: RUNNING_POWER,
    finished_after: FINISHED_AFTER,
    scan: true,
  };
};

/**
 * The drinks a coffee machine offers, as its programme select lists them, in its words; the buttons it can do at all
 * and any its config names already (#269); the commands it may ask before, those it can send; the roles a person may
 * name for what the appliance is (`rolesOffered`).
 */
export const choices: EditorChoices = (config, hass) => {
  const c = config as ApplianceCardConfig;
  const found = hass ? findAppliance(hass, c) : undefined;
  const program = found?.entities.roles.program;
  const state = program ? hass?.states[program] : undefined;
  const can = controllable(found, hass);
  const named: readonly unknown[] = Array.isArray(c.controls) ? c.controls : [];
  return {
    drinks: optionsOf(state).map((value) => ({ value, label: optionWord(hass, state, value) })),
    controls: COMMAND_NAMES.filter((name) => can.includes(name) || named.includes(name)).map(
      (name) => ({ value: name, label: editorWord(`appliance.${name}`) }),
    ),
    confirm: confirmChoices(confirmable(found, hass)),
    role: rolesOffered(
      found?.verdict && 'kind' in found.verdict ? found.verdict.kind : 'appliance',
      c.roles,
    ),
  };
};

export function getConfigForm(): LovelaceConfigForm {
  const word = (key: ApplianceReadout): string =>
    editorWord(key === 'elapsed' ? 'job.elapsed' : `appliance.r_${key}`);
  return {
    schema: [
      deviceField(),
      entityField(undefined, 'entity', false),
      fieldRow(kindField(), selectField('variant', APPLIANCE_VARIANTS)),
      nameIconFields(),
      // under the appliance, each setting in its section, offered where it acts on the appliance and its layout (#269)
      headSection(
        // the compact and ring heads' circle and badge (a state's hero says its state in its line), a fridge's
        // compartments' circles in their rows
        headFields({
          icon: circled,
          badge: (data, hass) =>
            laidOut('compact', 'ring')(data) && edited(data, hass)?.hero !== 'state',
        }),
        // the whole card's and the row's picture: the kind's drawing, a photo of one's own, or its circle
        onlyWhen(
          laidOut('full', 'row'),
          fieldRow(
            choiceField('picture', [
              ['art', 'appliance.o_picture'],
              ['icon', 'appliance.o_icon'],
              option('none'),
            ]),
            onlyWhen(({ picture }) => picture === 'art', textField('image')),
          ),
        ),
        onlyWhen(
          (data) => laidOut('full', 'row')(data) && data['picture'] !== 'none',
          pictureMinField(),
        ),
        onlyWhen(
          laidOut('full', 'row'),
          fieldRow(
            boolField('show_power'),
            onlyWhen(({ show_power }) => show_power !== false, actionField('power_action')),
          ),
        ),
        // the bell beside the whole card's figures
        onlyWhen(
          (data, hass) => laidOut('full')(data) && figured(data, hass),
          boolField('show_notify'),
        ),
      ),
      // the kind's hero, then its rows or its readouts
      showsSection(
        fieldRow(
          onlyWhen(
            (data, hass) =>
              (laidOut('full')(data) && draws(data, hass, ...FIGURES)) ||
              (laidOut('compact')(data) && draws(data, hass, 'pet')),
            boolField('show_hero'),
          ),
          onlyWhen(
            (data, hass) =>
              (laidOut('full')(data) &&
                (draws(data, hass, 'cycle') ||
                  (draws(data, hass, 'heat') && !targetStepped(data, hass)))) ||
              (laidOut('compact')(data) && draws(data, hass, 'cycle')),
            boolField('show_progress'),
          ),
        ),
        // an air conditioner's or a heater's target with its − and +, on the whole card (#278)
        onlyWhen(
          (data, hass) =>
            laidOut('full')(data) && draws(data, hass, 'climate') && data['show_hero'] !== false,
          boolField('show_stepper'),
        ),
        fieldRow(
          // a cycle's steps: a washer's, a dryer's, a dishwasher's
          onlyWhen(
            (data, hass) =>
              laidOut('full', 'compact')(data) &&
              hasSteps(data, hass) &&
              data['show_progress'] !== false,
            choiceField('progress_style', [
              option('auto'),
              option('bar'),
              ['steps', 'appliance.o_steps'],
            ]),
          ),
          // the times said: by the whole card's figures, in the line under a compact card's or a dial's hero
          onlyWhen(
            (data, hass) =>
              (laidOut('full')(data) &&
                draws(data, hass, 'cycle') &&
                data['show_hero'] !== false) ||
              (laidOut('compact', 'ring')(data) && draws(data, hass, 'cycle', 'heat')),
            choiceField('time', [
              ['both', 'appliance.o_both'],
              ['left', 'appliance.o_left'],
              ['end', 'appliance.o_end'],
            ]),
          ),
        ),
        // a fridge's compartments, a hob's plates; an oven's target with its stepper, where a card can set it
        fieldRow(
          onlyWhen(
            (data, hass) => laidOut('full')(data) && draws(data, hass, 'cold', 'hob'),
            boolField('show_zones'),
          ),
          onlyWhen(
            (data, hass) =>
              laidOut('full')(data) &&
              ((draws(data, hass, 'cold') && data['show_zones'] !== false) ||
                (draws(data, hass, 'heat') && setsTarget(data, hass))),
            choiceField('setpoint_style', [
              ['readout', 'appliance.o_readout'],
              ['stepper', 'appliance.o_stepper'],
            ]),
          ),
        ),
        // a fridge's quick modes, where it has some
        fieldRow(
          onlyWhen(quickModes, boolField('show_modes')),
          onlyWhen(
            (data, hass) => quickModes(data, hass) && data['show_modes'] === true,
            choiceField('modes_style', [option('chips'), option('tiles')]),
          ),
        ),
        onlyWhen(
          (data, hass) => quickModes(data, hass) && data['show_modes'] === true,
          orderedField(
            'modes',
            BOOST_KEYS.map((key) => ({ value: key, label: editorWord(`appliance.mode_${key}`) })),
          ),
        ),
        // a coffee machine's drinks
        onlyWhen(brews, boolField('show_drinks')),
        onlyWhen(
          (data, hass) => brews(data, hass) && data['show_drinks'] !== false,
          orderedField('drinks', [], { custom: true }),
        ),
        // a second drum or cavity: its line, its row, or it alone
        onlyWhen(
          (data, hass) => {
            const found = edited(data, hass)?.found;
            return found ? found.entities.twin !== undefined : draws(data, hass, 'cycle', 'heat');
          },
          choiceField('unit', [
            ['both', 'appliance.o_both_units'],
            ['main', 'appliance.o_main_unit'],
            ['sub', 'appliance.o_sub_unit'],
          ]),
        ),
        // the whole card's rows, the compact card's readouts (a pet device's are its tiles)
        onlyWhen(
          laidOut('full'),
          fieldRow(
            boolField('show_rows'),
            onlyWhen(
              drawsRows,
              choiceField('row_values', [
                ['inline', 'appliance.o_inline'],
                ['end', 'appliance.o_at_end'],
                option('plain'),
              ]),
            ),
          ),
        ),
        onlyWhen(
          (data, hass) => laidOut('compact')(data) && edited(data, hass)?.hero !== 'pet',
          orderedField(
            'readouts',
            APPLIANCE_READOUTS.map((key) => ({ value: key, label: word(key) })),
          ),
        ),
      ),
      // its buttons, of what the appliance can do at all (`choices`), what asks first, a meal's amount
      sectionField('appliance.editor_controls', [
        fieldRow(
          onlyWhen(
            (data, hass) => !laidOut('row')(data) && commanded(data, hass),
            boolField('show_controls'),
          ),
          onlyWhen((data, hass) => {
            const found = edited(data, hass)?.found;
            return (
              laidOut('full')(data) &&
              (!found || Boolean(found.entities.roles.program?.startsWith('select.')))
            );
          }, boolField('show_programs')),
        ),
        // the buttons in their order, where they show; the row's round, and a pet device's on its whole card, is the
        // first of them that can act
        onlyWhen(
          (data, hass) =>
            commanded(data, hass) &&
            (laidOut('row')(data) ||
              data['show_controls'] === true ||
              (laidOut('full')(data) && data['show_power'] !== false && draws(data, hass, 'pet'))),
          orderedField(
            'controls',
            COMMAND_NAMES.map((key) => ({ value: key, label: editorWord(`appliance.${key}`) })),
          ),
        ),
        // what asks first (#120), of what the appliance can send, where the card draws something that sends it
        onlyWhen(
          (data, hass) =>
            confirmable(edited(data, hass)?.found, hass).length > 0 &&
            (laidOut('row')(data) ||
              data['show_controls'] === true ||
              (laidOut('full')(data) && data['show_power'] !== false)),
          confirmField(),
        ),
        // a meal's amount, where the feeder takes one from the card
        onlyWhen((data) => data['feed_amount'] !== undefined, numberField('feed_amount', 1, 400)),
      ]),
      // what it says needs a hand, and when
      sectionField('appliance.section_reminders', [
        onlyWhen(
          (data, hass) => laidOut('compact', 'ring')(data) && reminds(data, hass),
          boolField('show_maintenance'),
        ),
        fieldRow(
          onlyWhen(reminds, numberField('low_level', 0, 100)),
          onlyWhen((data, hass) => petCard(data, hass), numberField('low_days', 0, 90)),
        ),
        // a load to take out: a washer's, a dryer's, a dishwasher's, or any whose card asks it
        fieldRow(
          onlyWhen(unloading, boolField('unload_reminder')),
          onlyWhen(
            (data, hass) => unloading(data, hass) && data['unload_reminder'] !== false,
            numberField('unload_after', 0, 720),
          ),
        ),
        fieldRow(
          onlyWhen(
            (data, hass) => draws(data, hass, ...FINISHES),
            numberField('done_for', 0, 1440),
          ),
          onlyWhen(opens, numberField('door_alert', 0, 3600)),
        ),
      ]),
      // a plug's cycle, read from what it draws
      onlyWhen(
        (data, hass) => draws(data, hass, 'plug'),
        sectionField('appliance.section_plug', [
          fieldRow(numberField('running_power', 1, 3000), numberField('finished_after', 1, 120)),
        ]),
      ),
      appearanceSection(...colourFields({ degrees: 'named' })),
      actionFields({ icon: true }),
      // drawn in the roles' section; `device: none` has no device to search
      onlyWhen(({ device }) => device !== NO_DEVICE, {
        ...boolField('scan'),
        helper: 'appliance.editor_scan_helper',
      }),
    ],
    ...editorLabels(s, {
      device: 'editor_device',
      kind: 'editor_kind',
      unit: 'editor_unit',
      readouts: 'editor_readouts',
      show_progress: 'editor_show_progress',
      progress_style: 'editor_progress_style',
      time: 'editor_time',
      picture: 'editor_picture',
      picture_min: 'editor_picture_min',
      power_action: 'editor_power_action',
      show_notify: 'editor_show_notify',
      show_hero: 'editor_show_hero',
      show_zones: 'editor_show_zones',
      show_drinks: 'editor_show_drinks',
      drinks: 'editor_drinks',
      show_rows: 'editor_show_rows',
      row_values: 'editor_row_values',
      show_modes: 'editor_show_modes',
      show_maintenance: 'editor_show_maintenance',
      low_level: 'editor_low_level',
      low_days: 'editor_low_days',
      feed_amount: 'editor_feed_amount',
      setpoint_style: 'editor_setpoint_style',
      modes: 'editor_modes',
      modes_style: 'editor_modes_style',
      door_alert: 'editor_door_alert',
      show_controls: 'editor_show_controls',
      controls: 'editor_controls',
      confirm: 'editor_confirm',
      show_programs: 'editor_show_programs',
      unload_reminder: 'editor_unload_reminder',
      unload_after: 'editor_unload_after',
      done_for: 'editor_done_for',
      running_power: 'editor_running_power',
      finished_after: 'editor_finished_after',
      scan: 'editor_scan',
    }),
    // a command it does not know, said under what it asks before
    computeHelper: confirmHelper,
  };
}
