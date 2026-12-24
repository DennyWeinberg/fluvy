import {
  strings,
  type HaFormSchemaItem,
  type LovelaceConfigForm,
  type MessageKey,
} from '@fluvy/core';
import { AUTOMATIONS_MAX_ROWS } from '../automations-family.js';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  editorLabels,
  editorLanguage,
  editorWord,
  entitiesField,
  entityField,
  fieldRow,
  iconField,
  nameIconFields,
  numberField,
  orderedField,
  sectionField,
  selectField,
  headFields,
  headSection,
  showsSection,
  textField,
  ownTextField,
} from '../shared/form.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { VERB_ORDER, VERBS, verbsFor, type Verb } from './schedule.js';
import { workdaySensor } from './store.js';
import {
  AUTOMATIONS_SHOW,
  AUTOMATIONS_SORT,
  AUTOMATIONS_VARIANTS,
  DEFAULT_DOMAINS,
  DEFAULT_TIME_STEP,
  type AutomationsCardConfig,
} from './automations-card.js';

/** The Automations card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('automations');

/** The domains the editor offers, each with a word of its own. */
const DOMAIN_CHOICES = [...DEFAULT_DOMAINS, 'valve', 'media_player'] as const;

/** The domains a target may be of: those a schedule can drive. */
const TARGET_DOMAINS = Object.keys(VERBS);
const TARGET_KEYS = ['entity', 'name', 'icon', 'verb', 'level', 'temperature'];

/** A target's verb: the verbs its domain has, in the sheet's words. */
const verbField = (verbs: readonly Verb[]): HaFormSchemaItem => ({
  name: 'verb',
  selector: {
    select: {
      mode: 'dropdown',
      options: verbs.map((verb) => ({
        value: verb,
        label: editorWord(`automations.verb_${verb}` as MessageKey),
      })),
    },
  },
});

const targetForms = new Map<string, readonly HaFormSchemaItem[]>();

/**
 * The fields a target shows, by its domain, in the editor's language (the same array for the same answer): its entity,
 * name and icon; what a new schedule for it does — the verbs its domain has (none to choose for a scene, which only
 * runs), a light's level, a thermostat's temperature. Before an entity is picked, every field.
 */
function targetFields(item: Readonly<Record<string, unknown>>): readonly HaFormSchemaItem[] {
  const entity = typeof item['entity'] === 'string' ? item['entity'] : '';
  const domain = entity.slice(0, entity.indexOf('.'));
  const known = VERBS[domain] !== undefined;
  const verbs = known ? verbsFor([domain]) : VERB_ORDER;
  const level = !known || domain === 'light';
  const temperature = !known || domain === 'climate';
  const key = `${editorLanguage().language}|${verbs.join()}|${level}|${temperature}`;
  let form = targetForms.get(key);
  if (!form) {
    const doing = [
      ...(verbs.length > 1 ? [verbField(verbs)] : []),
      ...(level ? [numberField('level', 1, 100)] : []),
      ...(temperature ? [numberField('temperature', 5, 95, 0.5)] : []),
    ];
    form = [
      entityField(TARGET_DOMAINS),
      nameIconFields(),
      ...(doing.length ? [fieldRow(...doing)] : []),
    ];
    targetForms.set(key, form);
  }
  return form;
}

/** A card of many automations has no entity of its own: the head's icon, tone and colour, its tap ("…") and its hold. */
export const base: readonly BaseKey[] = [
  'entities',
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
  'show_icon',
  'name_lines',
  ...ICON_ACTIONS_BASE,
];
export const keys = configKeys<AutomationsCardConfig>()([
  'title',
  'subtitle',
  'area',
  'show',
  'variant',
  'show_add',
  'show_switch',
  'show_last',
  'show_next',
  'show_filters',
  'sort',
  'max_rows',
  'domains',
  'targets',
  'workday',
  'time_step',
]);
/** The targets, edited one by one in their order: each an entity, its name and icon, and what a new schedule does. */
export const lists: readonly RowsListSpec[] = [
  {
    key: 'targets',
    title: 'automations.editor.targets',
    domains: TARGET_DOMAINS,
    keys: TARGET_KEYS,
    get schema() {
      return targetFields({});
    },
    schemaOf: targetFields,
    computeLabel: editorLabels(
      s,
      { verb: 'editor.verb' },
      { level: 'light.brightness', temperature: 'climate.target' },
    ).computeLabel,
  },
];
/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = (_config, hass) => ({
  show: 'all',
  variant: 'rows',
  sort: 'name',
  show_add: true,
  show_switch: true,
  show_last: true,
  show_next: true,
  show_filters: false,
  max_rows: AUTOMATIONS_MAX_ROWS,
  domains: DEFAULT_DOMAINS,
  time_step: DEFAULT_TIME_STEP,
  ...(hass?.states ? { workday: workdaySensor(hass) } : {}),
});
export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      fieldRow(textField('title'), iconField()),
      selectField('variant', AUTOMATIONS_VARIANTS),
      headSection(headFields(), ownTextField('subtitle')),
      // the house's automations, or those it lists or its area's
      showsSection(
        entitiesField('entities', ['automation']),
        { name: 'area', selector: { area: {} } },
        fieldRow(selectField('show', AUTOMATIONS_SHOW), selectField('sort', AUTOMATIONS_SORT)),
        fieldRow(boolField('show_add'), boolField('show_switch')),
        fieldRow(boolField('show_last'), boolField('show_next')),
        // as many rows as asked for, past thirty too (an automatic dashboard in full asks for every one)
        fieldRow(boolField('show_filters'), numberField('max_rows', 1)),
      ),
      // what a new schedule offers and how it is set
      sectionField('automations.schedules', [
        fieldRow(entityField(['binary_sensor'], 'workday', false), numberField('time_step', 1, 60)),
        orderedField(
          'domains',
          DOMAIN_CHOICES.map((domain) => ({
            value: domain,
            label: editorWord(`automations.domain_${domain}` as MessageKey),
          })),
        ),
      ]),
      appearanceSection(...colourFields()),
      actionFields({ icon: true, many: true }),
    ],
    ...editorLabels(
      s,
      {
        show: 'editor.show',
        sort: 'editor.sort',
        show_last: 'editor.show_last',
        show_next: 'editor.show_next',
        show_filters: 'editor.show_filters',
        domains: 'editor.domains',
        workday: 'editor.workday',
        time_step: 'editor.time_step',
      },
      {},
    ),
    computeHelper: (schema) =>
      schema.name === 'workday'
        ? editorWord('automations.editor.workday_help' as MessageKey)
        : undefined,
  };
}
