import {
  idsOf,
  listOf,
  type ActionConfig,
  type EntityEntry,
  type HomeAssistant,
  type LovelaceCardConfig,
  type MessageKey,
  type ServiceTarget,
} from '@fluvy/core';
import type { VisibilityCondition } from './conditions.js';
import {
  PRESET_NAMES,
  PRESETS,
  isPreset,
  type PresetDefaults,
  type PresetName,
} from './presets.js';
import { isAlertTone, isSeverity, type AlertTone, type Severity } from './severity.js';
import { durationMs, type DurationConfig } from './time.js';
import { attributeOf, fromEntity, type EntityWords } from './words.js';

/*
 * One definition per alert drives everything the card shows of it: what it matches (the count, the list) and what
 * can be done about it (its row button, its actions, its snooze). A definition is read once per config: a preset is
 * resolved into its clauses and defaults, the alert's own keys narrow them, every value is checked (a mistake is one
 * readable error naming the alert), and the alert gets the key its snoozes are remembered by.
 *
 * The grammar. A clause is the AND of its keys; `match` takes one clause or a list of them (any matching). An alert
 * without a preset or `match` is one clause, its own keys. With either, the alert's own matcher keys narrow every
 * clause (the AND of both) — but those a preset reads as its parameters (`below` for low batteries) — and its
 * modifiers (`for`, `unchanged_for`, `include_unavailable`, `hidden`, `diagnostic`) are the default of every clause
 * that names none, before the preset's own. A key no alert or clause takes is left out, and said once in the console.
 */

type OneOrMany<T> = T | readonly T[];

/** What a clause matches by: the AND of these keys. */
export interface MatchConfig {
  /** Exact ids. */
  readonly entity?: OneOrMany<string>;
  /** Exact ids, or objects naming one (as a filter hands them over). */
  readonly entities?: readonly EntityEntry[];
  /** Ids by pattern: `*` and `?` (`sensor.*_battery`), or a regular expression between slashes (`/^light\./i`). */
  readonly entity_id?: OneOrMany<string>;
  readonly domain?: OneOrMany<string>;
  readonly device_class?: OneOrMany<string>;
  /** The integration that provides the entity (the registry's platform: `zha`, `mobile_app`). */
  readonly integration?: OneOrMany<string>;
  /** An area or a floor, by id or name: the entity's own area, else its device's. */
  readonly area?: OneOrMany<string>;
  readonly floor?: OneOrMany<string>;
  /** A label id, on the entity, its device or its area (as Home Assistant's targets read a label). */
  readonly label?: OneOrMany<string>;
  /** A device, by id or by name (with `*` and `?`). */
  readonly device?: OneOrMany<string>;
  /** Never these: ids, patterns, or clauses. */
  readonly exclude?: OneOrMany<string | MatchConfig>;
  /** Never the entities of these devices, by id or by name (with `*` and `?`): every one, those added later too. */
  readonly exclude_device?: OneOrMany<string>;
  /**
   * Hidden entities too (skipped otherwise). A config entity is always skipped; one named by its id never is. An
   * update, which Home Assistant files as config or diagnostic, is kept by a clause that asks for the update domain.
   */
  readonly hidden?: boolean;
  /** Diagnostic entities too (kept unless false: a battery is often one). */
  readonly diagnostic?: boolean;
  /** The state is one of these (exact, as Home Assistant's state condition compares). */
  readonly state?: OneOrMany<string>;
  readonly not_state?: OneOrMany<string>;
  /** Strictly above / below (Home Assistant's numeric state): the state's number, or the attribute's. */
  readonly above?: number | string;
  readonly below?: number | string;
  /** An attribute: with `state`, `above` or `below` they compare it; alone, it must be there and truthy. */
  readonly attribute?: string;
  /**
   * Attributes by name, each one of these values (`severity: [error, warning]`), compared as `state` is, a number as a
   * number (#184): every one of them must hold, beside the clause's other keys.
   */
  readonly attributes?: Readonly<Record<string, OneOrMany<string | number | boolean>>>;
  /** Matching for this long before it counts. */
  readonly for?: DurationConfig;
  /**
   * Neither its state nor its attributes changed for this long. Home Assistant's frontend never sees when an entity
   * last *reported* (`last_reported` is not in the states a browser receives): a sensor that keeps sending the same
   * value looks unchanged too. So this finds a value stuck for hours, not a sensor that went silent.
   */
  readonly unchanged_for?: DurationConfig;
  /** Unavailable and unknown states match too (they never do unless `state` names them or this is true). */
  readonly include_unavailable?: boolean;
}

/** The keys a clause matches by (the rest of an alert's keys say how it shows and what it does). */
export const MATCH_KEYS = [
  'entity',
  'entities',
  'entity_id',
  'domain',
  'device_class',
  'integration',
  'area',
  'floor',
  'label',
  'device',
  'state',
  'not_state',
  'above',
  'below',
  'attribute',
  'attributes',
] as const satisfies readonly (keyof MatchConfig)[];

/** What a clause says about how it counts rather than what it matches: an alert's own are every clause's defaults. */
export const MODIFIER_KEYS = [
  'for',
  'unchanged_for',
  'include_unavailable',
  'hidden',
  'diagnostic',
] as const satisfies readonly (keyof MatchConfig)[];

export type CountBy = 'entity' | 'device';
export type NameBy = 'entity' | 'device' | 'area';
export type SortRows = 'duration' | 'value' | 'name' | 'area';

/**
 * A tap as an alert's buttons write it: Home Assistant's action, whose target (or `entity`) may say `matched` — every
 * entity the alert matches now — or `row` — the row's own.
 */
export interface AlertAction {
  readonly action: ActionConfig['action'];
  readonly target?: ServiceTarget | 'matched' | 'row';
  readonly entity?: string;
  /** The rest of Home Assistant's action, as it writes it (`perform_action`, `data`, `confirmation` …). */
  readonly [key: string]: unknown;
}

/** A button an alert offers: on each of its rows (`row_button`), or for the whole alert (`actions`). */
export interface AlertButton {
  /** Its words: the person's own, else a word of the catalogue (a preset's). */
  readonly name?: string;
  readonly words?: MessageKey;
  readonly icon?: string;
  readonly tap_action: AlertAction;
  /** Only for an administrator. */
  readonly admin_only?: boolean;
  /** On rows of these domains only (a cover's Close among doors and windows). */
  readonly domains?: readonly string[];
  /** Only while the row's update can be installed from here (it supports Install and is not running already). */
  readonly when?: 'installable';
}

/** Raises an alert once it has lasted, or once it counts this many: a door open 5 min is a warning, at 30 critical. */
export interface EscalateConfig {
  readonly for?: DurationConfig;
  readonly count?: number;
  /** To this severity (critical unless said). */
  readonly severity?: Severity;
}

/** An alert as a config writes it. */
export interface AlertConfig extends MatchConfig {
  /** A ready-made alert; `custom`, the editor's word, or none: one of the person's own (#327). */
  readonly preset?: PresetName | 'custom';
  /** The key its snoozes are remembered by (else one made of what it matches). */
  readonly id?: string;
  /**
   * Its name: the person's words; or each entity's (#184), `attribute:<name>` or a template rendered for it
   * (`{{ state_attr(entity, 'title') }}`), which names a split alert's tile and every alert's rows.
   */
  readonly name?: string;
  /** Its glyph: the person's; or each entity's, as `name` reads it (`attribute:icon`). */
  readonly icon?: string;
  /** Each entity's message (#184): words, `attribute:<name>` or a template; a split alert's line, a row's in its sheet. */
  readonly secondary?: string;
  /**
   * How much it matters: the order and the tone (warning unless said); or each entity's (#184), `attribute:<name>`
   * read in its words (`error` is critical, `success` information in the ok tone, `severity.ts`).
   */
  readonly severity?: Severity | `attribute:${string}`;
  /** A tone by name: outranks the severity's. */
  readonly tone?: AlertTone;
  /** The alert's own colour: its identity (circle, rest wash), never the severity's fill. */
  readonly color?: string;
  readonly match?: OneOrMany<MatchConfig>;
  /** What the count counts: entities, or the devices they belong to (a dead node is one device). */
  readonly count_by?: CountBy;
  /** It shows from this count up (1). */
  readonly min_count?: number;
  /** One alert per matched entity (each firing Home Assistant alert its own tile). */
  readonly split?: boolean;
  readonly escalate?: EscalateConfig;
  /** When it applies at all: Home Assistant's visibility conditions (state, numeric state, user, screen, time, location, and, or, not). */
  readonly conditions?: readonly VisibilityCondition[];
  readonly admin_only?: boolean;
  readonly tap_action?: AlertAction;
  readonly hold_action?: AlertAction;
  /** Two taps on the alert, and on a row of its sheet: nothing until set (#179). */
  readonly double_tap_action?: AlertAction;
  readonly row_action?: AlertAction;
  readonly row_hold_action?: AlertAction;
  readonly row_double_tap_action?: AlertAction;
  /** A button on each row; `false` takes a preset's away. */
  readonly row_button?: AlertButton | false;
  readonly actions?: readonly AlertButton[];
  /** A row's name: the entity's, its device's, its area's, or an attribute of the entity (`attribute:title`, #184). */
  readonly name_by?: NameBy | `attribute:${string}`;
  readonly sort_rows?: SortRows;
  /** Where each row's time is read from (#184): `attribute:<name>`, ISO or an epoch; else when its state last changed. */
  readonly since?: string;
  /** Whether it may be snoozed (true). */
  readonly snooze?: boolean;
  /** Low batteries: phones too (they cross 20 % every day; left out unless asked). */
  readonly phones?: boolean;
  /** Home Assistant's alerts: the acknowledged ones too. */
  readonly acknowledged?: boolean;
  /**
   * Home Assistant's notifications (#344): only those of these ids, or of these patterns (`*` and `?`, or a regular
   * expression between slashes); a number is its digits, as Home Assistant reads it.
   */
  readonly notification_id?: OneOrMany<string | number>;
}

/**
 * Where an alert's rows come from: the house's states, or a source the card reads for it (Home Assistant's repairs,
 * its notifications).
 */
export type AlertSource = 'states' | 'repairs' | 'notifications';

/** One clause, resolved: all of its parts must hold (the alert's own keys narrowing a preset's or a `match`'s). */
export interface ClauseSpec {
  readonly parts: readonly MatchConfig[];
  readonly forMs: number;
  readonly unchangedMs: number | undefined;
  readonly includeUnavailable: boolean;
  readonly hidden: boolean;
  readonly diagnostic: boolean;
}

export interface Escalation {
  readonly forMs: number | undefined;
  readonly count: number | undefined;
  readonly severity: Severity;
}

/** A check a preset makes that reads other entities (a battery's charger), and which ones, so a change of them tests again. */
export interface PresetCheck {
  test(hass: HomeAssistant, id: string): boolean;
  reads(hass: HomeAssistant, id: string): readonly string[];
}

/** An alert, read: what drives its count, its list and its actions. */
export interface AlertDefinition {
  /** What its snoozes and acknowledgements are remembered by: `id`, else the preset and a hash of what it matches. */
  readonly key: string;
  /** Its place in the config. */
  readonly index: number;
  readonly config: AlertConfig;
  readonly preset: PresetName | undefined;
  readonly source: AlertSource;
  /** The items of its source it lists, by their ids or patterns (`notification_id`); none: every one. */
  readonly itemIds: readonly string[];
  /** The person's name for it; without one, `title` is said. */
  readonly name: string | undefined;
  readonly title: MessageKey | undefined;
  readonly icon: string;
  /** Its own severity: a row's where the row's attribute says none (`severityFrom`). */
  readonly severity: Severity;
  /** The attribute each row's severity is read from (#184). */
  readonly severityFrom: string | undefined;
  /**
   * What it says of each entity (#184): `name` (its own, else an attribute `name_by` names), `secondary` and `icon`;
   * undefined where it says nothing of them.
   */
  readonly words: EntityWords | undefined;
  /** Where each row's time is read from (`attribute:<name>`, #184). */
  readonly since: string | undefined;
  /**
   * What "until it changes" compares: when the state last changed, or where its words come from its entities when
   * they last updated (a new message is news).
   */
  readonly stamp: 'last_changed' | 'last_updated';
  readonly tone: AlertTone | undefined;
  readonly color: string | undefined;
  /** Any of these matching: the entity matches. */
  readonly clauses: readonly ClauseSpec[];
  /** Never these. */
  readonly exclude: readonly (string | MatchConfig)[];
  readonly check: PresetCheck | undefined;
  readonly countBy: CountBy;
  readonly minCount: number;
  readonly split: boolean;
  readonly escalate: Escalation | undefined;
  readonly conditions: readonly VisibilityCondition[];
  readonly adminOnly: boolean;
  readonly nameBy: NameBy;
  readonly sortRows: SortRows;
  readonly snooze: boolean;
  readonly rowButton: AlertButton | undefined;
  readonly actions: readonly AlertButton[];
  readonly tapAction: AlertAction | undefined;
  readonly holdAction: AlertAction | undefined;
  readonly doubleTapAction: AlertAction | undefined;
  readonly rowAction: AlertAction | undefined;
  readonly rowHoldAction: AlertAction | undefined;
  readonly rowDoubleTapAction: AlertAction | undefined;
  /**
   * Why it could not be read (#327): it stands in its place saying so, shown to whoever sees it, while the card's
   * other alerts work on, until its config is mended.
   */
  readonly problem: string | undefined;
}

const COUNT_BY: readonly CountBy[] = ['entity', 'device'];
const NAME_BY: readonly NameBy[] = ['entity', 'device', 'area'];
const SORT_ROWS: readonly SortRows[] = ['duration', 'value', 'name', 'area'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A config's one-or-many as a list. */
export const many = <T>(value: OneOrMany<T> | undefined): readonly T[] =>
  value === undefined ? [] : Array.isArray(value) ? (value as readonly T[]) : [value as T];

/**
 * What a clause or an alert never counts (#359): its `exclude`, and every entity of the devices its `exclude_device`
 * names, by id or by name, those a device gains later too; it wins over whatever includes them.
 */
export const exclusionsOf = (part: MatchConfig): readonly (string | MatchConfig)[] => {
  const devices = many(part.exclude_device);
  return [...many(part.exclude), ...(devices.length ? [{ device: devices }] : [])];
};

/** JSON with every object's keys in order: two configs compare by what they say, not how they were typed. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, item: unknown) =>
    isRecord(item)
      ? Object.fromEntries(
          Object.keys(item)
            .sort()
            .map((key) => [key, item[key]]),
        )
      : item,
  );

/** FNV-1a, 32 bits, in base 36: a short, stable name for a text. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/**
 * The key an alert's snoozes and acknowledgements are remembered by: its `id`, else its preset (or `custom`) and a
 * hash of what it matches — its preset's parameters, its matcher keys, `match` and `exclude` — so renaming it,
 * recolouring it or giving it actions keeps its snoozes, and matching something else starts afresh.
 */
export function alertKey(config: AlertConfig): string {
  if (typeof config.id === 'string' && config.id.trim()) return config.id.trim();
  const preset = config.preset && isPreset(config.preset) ? config.preset : undefined;
  const keys = new Set<string>([
    ...MATCH_KEYS,
    ...MODIFIER_KEYS,
    'match',
    'exclude',
    'exclude_device',
    ...(preset ? (PRESETS[preset].params ?? []) : []),
  ]);
  const matcher = Object.fromEntries(
    Object.entries(config).filter(([key, value]) => keys.has(key) && value !== undefined),
  );
  return `${preset ?? 'custom'}:${hash(canonical(matcher))}`;
}

/** A mistake in one alert: the alert it is in and what is wrong (`reason`), said with the card. */
class AlertProblem extends Error {
  readonly reason: string;
  constructor(card: string, index: number, text: string) {
    const reason = `alerts[${index}]: ${text}`;
    super(`${card}: ${reason}`);
    this.reason = reason;
  }
}

/** A clause's modifiers: its own, else the alert's, else the preset's, else none. */
function modifiers(
  clause: MatchConfig,
  own: AlertConfig,
  fallback: MatchConfig,
  problem: (text: string) => AlertProblem,
): Omit<ClauseSpec, 'parts'> {
  const pick = <K extends (typeof MODIFIER_KEYS)[number]>(key: K): MatchConfig[K] =>
    clause[key] ?? own[key] ?? fallback[key];
  const span = (key: 'for' | 'unchanged_for'): number | undefined => {
    const value = pick(key);
    if (value === undefined) return undefined;
    const ms = durationMs(value);
    if (ms === undefined)
      throw problem(`"${key}" is not a duration (seconds, "HH:MM:SS" or {minutes: 5})`);
    return ms;
  };
  return {
    forMs: span('for') ?? 0,
    unchangedMs: span('unchanged_for'),
    includeUnavailable: pick('include_unavailable') === true,
    hidden: pick('hidden') === true,
    diagnostic: pick('diagnostic') !== false,
  };
}

/** The matcher keys of an alert's own config (its parameters and modifiers left out): what narrows every clause. */
function narrowing(config: AlertConfig, params: readonly string[]): MatchConfig | undefined {
  const own = Object.fromEntries(
    MATCH_KEYS.filter((key) => config[key] !== undefined && !params.includes(key)).map((key) => [
      key,
      config[key],
    ]),
  );
  return Object.keys(own).length ? (own as MatchConfig) : undefined;
}

/** A number a config wrote as a number or as its digits; undefined when absent, NaN when it is not one. */
const numeric = (value: unknown): number | undefined =>
  value === undefined
    ? undefined
    : typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : Number.NaN;

/** Ids or their patterns as written (`entity_id`, `notification_id`): each a text, a regular expression that compiles. */
function patternsOf(
  list: readonly unknown[],
  key: string,
  problem: (text: string) => AlertProblem,
): readonly string[] {
  for (const pattern of list)
    if (typeof pattern !== 'string') throw problem(`"${key}" takes ids or patterns`);
    else if (/^\/.*\/[a-z]*$/.test(pattern))
      try {
        const end = pattern.lastIndexOf('/');
        new RegExp(pattern.slice(1, end), pattern.slice(end + 1));
      } catch {
        throw problem(`"${pattern}" is not a regular expression`);
      }
  return list as readonly string[];
}

/** The checks every clause's own values pass: numbers that are numbers, patterns that compile. */
function checkClause(clause: MatchConfig, problem: (text: string) => AlertProblem): void {
  for (const key of ['above', 'below'] as const) {
    const value = numeric(clause[key]);
    if (value !== undefined && !Number.isFinite(value)) throw problem(`"${key}" must be a number`);
  }
  patternsOf(many(clause.entity_id), 'entity_id', problem);
  if (clause.entities !== undefined && !Array.isArray(clause.entities))
    throw problem('"entities" must be a list');
  if (clause.attributes !== undefined && !isRecord(clause.attributes))
    throw problem('"attributes" takes attributes by name, each a value or a list of them');
  for (const excluded of many(clause.exclude))
    if (isRecord(excluded)) checkClause(excluded as MatchConfig, problem);
    else if (typeof excluded !== 'string')
      throw problem('"exclude" takes ids, patterns or clauses');
  if (many(clause.exclude_device).some((device) => typeof device !== 'string'))
    throw problem('"exclude_device" takes devices by id or by name');
}

const oneOf = <T extends string>(
  value: unknown,
  choices: readonly T[],
  key: string,
  problem: (text: string) => AlertProblem,
): T | undefined => {
  if (value === undefined) return undefined;
  if ((choices as readonly unknown[]).includes(value)) return value as T;
  throw problem(`"${key}" must be ${choices.slice(0, -1).join(', ')} or ${choices.at(-1)}`);
};

/** An escalation as written, read. */
function escalationOf(
  raw: unknown,
  problem: (text: string) => AlertProblem,
): Escalation | undefined {
  if (raw === undefined) return undefined;
  if (!isRecord(raw)) throw problem('"escalate" takes for, count and severity');
  const forMs = raw['for'] === undefined ? undefined : durationMs(raw['for']);
  if (raw['for'] !== undefined && forMs === undefined)
    throw problem('"escalate.for" is not a duration');
  const count = raw['count'];
  if (count !== undefined && (typeof count !== 'number' || !Number.isInteger(count) || count < 1))
    throw problem('"escalate.count" must be a whole number, 1 or more');
  if (forMs === undefined && count === undefined)
    throw problem('"escalate" needs a "for", a "count" or both');
  const severity = raw['severity'] ?? 'critical';
  if (!isSeverity(severity)) throw problem('"escalate.severity" must be info, warning or critical');
  return { forMs, count, severity };
}

/** Every key an alert takes besides a clause's: the compiler holds the list to `AlertConfig`. */
const ALERT_KEYS: Readonly<Record<Exclude<keyof AlertConfig, keyof MatchConfig>, 1>> = {
  preset: 1,
  id: 1,
  name: 1,
  icon: 1,
  secondary: 1,
  severity: 1,
  tone: 1,
  color: 1,
  match: 1,
  count_by: 1,
  min_count: 1,
  split: 1,
  escalate: 1,
  conditions: 1,
  admin_only: 1,
  tap_action: 1,
  hold_action: 1,
  double_tap_action: 1,
  row_action: 1,
  row_hold_action: 1,
  row_double_tap_action: 1,
  row_button: 1,
  actions: 1,
  name_by: 1,
  sort_rows: 1,
  since: 1,
  snooze: 1,
  phones: 1,
  acknowledged: 1,
  notification_id: 1,
};
const CLAUSE_KEYS: ReadonlySet<string> = new Set([
  ...MATCH_KEYS,
  ...MODIFIER_KEYS,
  'exclude',
  'exclude_device',
]);

/** What the console was told already: each once, however often its config is read (an editor reads it at every keystroke). */
const told = new Set<string>();

const sayOnce = (text: string): void => {
  if (told.has(text)) return;
  told.add(text);
  console.warn(text);
};

/** The keys of an alert (`own`) or of a clause that none takes (`attribute_value`): left out, each said once. */
function slip(card: string, index: number, raw: object, own: boolean): void {
  for (const key of Object.keys(raw))
    if (!CLAUSE_KEYS.has(key) && !(own && Object.hasOwn(ALERT_KEYS, key)))
      sayOnce(
        `${card}: alerts[${index}]: "${key}" is no key of ${own ? 'an alert' : 'a clause'}: left out`,
      );
}

/** One alert, read. */
export function definitionOf(raw: unknown, index: number, card: string): AlertDefinition {
  const problem = (text: string): AlertProblem => new AlertProblem(card, index, text);
  if (!isRecord(raw)) throw problem('an alert is a set of keys (preset, entity, state …)');
  const config = raw as AlertConfig;
  // `custom`, as the editor and the docs say it, is no preset: the alert's own matcher (#327)
  const named = config.preset === 'custom' ? undefined : config.preset;
  if (named !== undefined && !isPreset(named))
    throw problem(`unknown preset "${String(named)}" (${[...PRESET_NAMES, 'custom'].join(', ')})`);
  const preset = named ? PRESETS[named] : undefined;
  const params = preset?.params ?? [];
  const defaults: PresetDefaults = preset?.defaults ?? {};

  const severityFrom = attributeOf(config.severity);
  if (config.severity !== undefined && !isSeverity(config.severity) && !severityFrom)
    throw problem('"severity" must be info, warning, critical or attribute:<name>');
  if (config.since !== undefined && !attributeOf(config.since))
    throw problem('"since" takes attribute:<name>');
  if (config.tone !== undefined && !isAlertTone(config.tone))
    throw problem(`unknown tone "${String(config.tone)}"`);
  const minCount = config.min_count ?? 1;
  if (!Number.isInteger(minCount) || minCount < 1)
    throw problem('"min_count" must be a whole number, 1 or more');
  if (config.conditions !== undefined && !Array.isArray(config.conditions))
    throw problem('"conditions" must be a list');
  if (config.actions !== undefined && !Array.isArray(config.actions))
    throw problem('"actions" must be a list');
  if (config.match !== undefined && !isRecord(config.match) && !Array.isArray(config.match))
    throw problem('"match" takes a clause or a list of clauses');

  // the clauses: the preset's, else `match`'s, else the alert's own matcher keys as the one clause
  const shorthand = !preset && config.match === undefined;
  const own = narrowing(config, shorthand ? [] : params);
  if (shorthand && !own)
    throw problem('give it a preset, or what it matches (entity, domain, device_class, state …)');
  const given: readonly MatchConfig[] = preset
    ? preset.clauses(config)
    : own && shorthand
      ? [own]
      : many(config.match);
  for (const clause of given)
    if (!isRecord(clause)) throw problem('a clause of "match" is a set of keys');
    else checkClause(clause, problem);
  checkClause(config, problem);
  slip(card, index, config, true);
  for (const clause of many(config.match)) if (isRecord(clause)) slip(card, index, clause, false);
  for (const button of [
    ...(config.row_button ? [config.row_button] : []),
    ...(config.actions ?? []),
  ])
    if (!isRecord(button) || !isRecord(button.tap_action))
      throw problem('a button (row_button, actions) needs a tap_action');
  const clauses = given.map((clause): ClauseSpec => ({
    parts: own && !shorthand ? [own, clause] : [clause],
    ...modifiers(shorthand ? {} : clause, config, defaults, problem),
  }));

  const rowButton =
    config.row_button === false ? undefined : (config.row_button ?? defaults.row_button);
  // the words read off each entity: its own name, else the attribute `name_by` names; its message; its glyph
  const nameWord = attributeOf(config.name_by) ? config.name_by : undefined;
  const said = (text: unknown): string | undefined =>
    typeof text === 'string' && text.trim() ? text : undefined;
  const entityWords = Object.entries({
    name: fromEntity(config.name) ? config.name : nameWord,
    secondary: said(config.secondary),
    icon: fromEntity(config.icon) ? config.icon : undefined,
  }).filter((entry): entry is [keyof EntityWords, string] => entry[1] !== undefined);
  const words = entityWords.length ? (Object.fromEntries(entityWords) as EntityWords) : undefined;
  return {
    key: alertKey(config),
    index,
    config,
    preset: named,
    source: preset?.source ?? 'states',
    itemIds: patternsOf(
      many(config.notification_id).map((id) => (typeof id === 'number' ? String(id) : id)),
      'notification_id',
      problem,
    ),
    name: said(config.name) && !fromEntity(config.name) ? config.name : undefined,
    title: preset?.title,
    icon: (fromEntity(config.icon) ? undefined : config.icon) ?? preset?.icon ?? 'warn',
    severity:
      (severityFrom ? undefined : (config.severity as Severity)) ?? preset?.severity ?? 'warning',
    severityFrom,
    words,
    since: config.since,
    stamp:
      severityFrom || (words && Object.values(words).some(fromEntity))
        ? 'last_updated'
        : 'last_changed',
    tone: config.tone,
    color: config.color,
    clauses: preset?.source ? [] : clauses,
    exclude: [...exclusionsOf(config), ...(preset?.exclude?.(config) ?? [])],
    check: preset?.check,
    countBy: oneOf(config.count_by, COUNT_BY, 'count_by', problem) ?? defaults.count_by ?? 'entity',
    minCount,
    split: config.split ?? defaults.split ?? false,
    escalate: escalationOf(config.escalate, problem),
    conditions: config.conditions ?? [],
    adminOnly: config.admin_only ?? defaults.admin_only ?? false,
    nameBy:
      oneOf(nameWord ? undefined : config.name_by, NAME_BY, 'name_by', problem) ??
      defaults.name_by ??
      'entity',
    sortRows:
      oneOf(config.sort_rows, SORT_ROWS, 'sort_rows', problem) ?? defaults.sort_rows ?? 'duration',
    snooze: config.snooze !== false,
    rowButton: rowButton || undefined,
    actions: config.actions ?? defaults.actions ?? [],
    tapAction: config.tap_action ?? defaults.tap_action,
    holdAction: config.hold_action ?? defaults.hold_action,
    doubleTapAction: config.double_tap_action,
    rowAction: config.row_action ?? defaults.row_action,
    rowHoldAction: config.row_hold_action ?? defaults.row_hold_action,
    rowDoubleTapAction: config.row_double_tap_action,
    problem: undefined,
  };
}

/**
 * An alert that cannot be read, in its place (#327): it matches nothing and says why (the console says it once), for
 * administrators only where it asks so; never snoozed, it stands until its config is mended.
 */
function unread(raw: unknown, index: number, card: string, error: AlertProblem): AlertDefinition {
  sayOnce(error.message);
  const config = isRecord(raw) ? (raw as AlertConfig) : {};
  return {
    ...definitionOf({ match: [] }, index, card),
    key: `unread:${index}`,
    config,
    title: 'alerts.problem',
    adminOnly: config.admin_only === true,
    snooze: false,
    problem: error.reason,
  };
}

/**
 * A card's alerts, read: [] when it has none (an empty list is a list), one readable error for a list that is not
 * one; an alert that cannot be read stands in its place saying why, the others working on (#327). Two alerts with the
 * same key would share their snoozes: the later one's key takes its place in the list after it (`#2`).
 */
export function definitionsOf(config: LovelaceCardConfig, key = 'alerts'): AlertDefinition[] {
  const card = config.type.replace(/^custom:/, '');
  const seen = new Map<string, number>();
  return listOf(config, key).map((raw, index) => {
    let definition: AlertDefinition;
    try {
      definition = definitionOf(raw, index, card);
    } catch (error) {
      if (!(error instanceof AlertProblem)) throw error;
      definition = unread(raw, index, card, error);
    }
    const twins = seen.get(definition.key) ?? 0;
    seen.set(definition.key, twins + 1);
    return twins ? { ...definition, key: `${definition.key}#${twins + 1}` } : definition;
  });
}

/**
 * The ids a clause names exactly (`entity`, `entities`): a config entity is matched only when named so, but an update
 * where the clause asks for the update domain.
 */
export const namedIds = (clause: MatchConfig): string[] => [
  ...many(clause.entity),
  ...idsOf(clause.entities),
];
