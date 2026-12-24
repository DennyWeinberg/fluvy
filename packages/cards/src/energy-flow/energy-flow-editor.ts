import {
  strings,
  type HaFormSchemaItem,
  type LovelaceConfigForm,
  type MessageKey,
} from '@fluvy/core';
import type { SourceKind } from '../energy-model/prefs.js';
import {
  ARROWS,
  SHOWS,
  SOURCE_KEYS,
  SOURCE_KINDS,
  WAYS,
  type Ways,
} from '../energy-model/sources.js';
import {
  COLLECTION_LABEL,
  collectionChoices,
  collectionField,
  collectionHelper,
  following,
  periodic,
} from '../energy/collection-field.js';
import { WATT_LADDERS } from '../energy/power.js';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  accentField,
  actionFields,
  appearanceSection,
  boolField,
  byName,
  choiceField,
  colourFields,
  editorLabels,
  editorWord,
  entitiesField,
  entityField,
  fieldRow,
  formLabels,
  headSection,
  iconField,
  nameField,
  nameIconFields,
  NUMBER_DEFAULTS,
  numberField,
  numberFields,
  onlyWhen,
  pickFields,
  sectionField,
  selectField,
  headFields,
  showsSection,
  textField,
  ownTextField,
} from '../shared/form.js';
import type { EditorChoices, EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import {
  FLOW_BADGES,
  FLOW_PERIODS,
  FLOW_STYLES,
  FLOW_VARIANTS,
  type EnergyFlowCardConfig,
} from './energy-flow-card.js';
import { MOTION_MODES } from './motion.js';

/** The flow card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('energy-flow');

const KIND_OPTIONS = {
  select: {
    mode: 'dropdown' as const,
    options: SOURCE_KINDS.map((value) => ({
      value,
      label: editorWord(`energy-flow.kind_${value}`),
    })),
  },
};

/** How a figure says its way: in words, by its lane's head (its icon), or not at all. */
const WAY_WORDS: Readonly<Record<Ways, MessageKey>> = {
  words: 'option.text',
  icon: 'option.icon',
  none: 'option.none',
};
const wayField = (name: string): HaFormSchemaItem =>
  choiceField(
    name,
    WAYS.map((way) => [way, WAY_WORDS[way]]),
  );

/** Every field a source may carry, in the order its form shows them. */
const SOURCE_FIELDS: HaFormSchemaItem[] = [
  { name: 'type', selector: KIND_OPTIONS },
  entityField(['sensor'], 'power', false),
  { name: 'phases', selector: { entity: { domain: ['sensor'], multiple: true } } },
  fieldRow(entityField(['sensor'], 'import', false), entityField(['sensor'], 'export', false)),
  boolField('invert'),
  fieldRow(entityField(['sensor'], 'level', false), numberField('capacity', 0, 1000, 0.1)),
  fieldRow(textField('name'), iconField()),
  fieldRow(accentField('color', { item: 'own' }), numberField('threshold', 0, 10000, 1)),
  fieldRow(selectField('arrows', ARROWS), selectField('show', SHOWS)),
  wayField('way'),
];

/**
 * What each kind is read by, beyond the fields every source has: two sensors for what can flow both ways, phases
 * for what a house meters per phase, a charge for what stores energy. A field the item already carries stays shown.
 */
const KIND_FIELDS: Readonly<Record<SourceKind, readonly string[]>> = {
  solar: ['phases'],
  grid: ['phases', 'import', 'export', 'way'],
  battery: ['import', 'export', 'level', 'capacity', 'way'],
  generator: ['phases'],
  vehicle: ['import', 'export', 'level', 'capacity', 'way'],
};
const EVERY_SOURCE = new Set([
  'type',
  'power',
  'invert',
  'name',
  'icon',
  'color',
  'threshold',
  'arrows',
  'show',
]);
const sourceForms = new Map<string, HaFormSchemaItem[]>();

function sourceSchema(item: Readonly<Record<string, unknown>>): readonly HaFormSchemaItem[] {
  const own = KIND_FIELDS[item.type as SourceKind] as readonly string[] | undefined;
  if (!own) return SOURCE_FIELDS;
  const shown = (name: string): boolean =>
    EVERY_SOURCE.has(name) ||
    own.includes(name) ||
    (item[name] !== undefined && item[name] !== '' && item[name] !== null);
  const key = SOURCE_KEYS.filter(shown).join(',');
  let form = sourceForms.get(key);
  if (!form) {
    form = pickFields(SOURCE_FIELDS, byName(shown));
    sourceForms.set(key, form);
  }
  return form;
}

/** A consumer's fields: its sensor, its meter over a period (#330), its name, icon and colour. */
const CONSUMER_FIELDS: HaFormSchemaItem[] = [
  entityField(['sensor']),
  entityField(['sensor'], 'energy', false),
  nameIconFields(),
  accentField('color', { item: 'own' }),
];
/** A live diagram's consumer: its meter reads nothing there. */
const LIVE_CONSUMER = pickFields(
  CONSUMER_FIELDS,
  byName((name) => name !== 'energy'),
);

/** A diagram of many sensors has no entity of its own: its head's icon, tone and colour, and its actions on the head. */
export const base: readonly BaseKey[] = [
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

export const keys = configKeys<EnergyFlowCardConfig>()([
  'title',
  'subtitle',
  'sources',
  'home',
  'home_name',
  'home_icon',
  'consumers',
  'variant',
  'flow_style',
  'motion',
  'max_power',
  'badge',
  'ways',
  'period',
  'show_period',
  'collection_key',
  'readouts',
  'unit',
  'decimals',
]);

export const lists: readonly RowsListSpec[] = [
  {
    key: 'sources',
    title: 'energy-flow.editor_sources',
    idKey: 'type',
    picker: { name: 'type', selector: KIND_OPTIONS },
    keys: SOURCE_KEYS,
    schema: SOURCE_FIELDS,
    schemaOf: sourceSchema,
    computeLabel: editorLabels(
      s,
      {
        type: 'editor_type',
        power: 'editor_power',
        phases: 'editor_phases',
        import: 'editor_import',
        export: 'editor_export',
        invert: 'editor_invert',
        level: 'editor_level',
        capacity: 'editor_capacity',
        threshold: 'editor_threshold',
        arrows: 'editor_arrows',
        show: 'editor_show',
      },
      { way: 'fan.direction' },
    ).computeLabel,
  },
  {
    key: 'consumers',
    title: 'energy-flow.editor_consumers',
    domains: ['sensor'],
    keys: ['entity', 'energy', 'name', 'icon', 'color'],
    schema: CONSUMER_FIELDS,
    // its own meter acts over a period (#330): shown there, or where the consumer already names one
    schemaOf: (item, card) =>
      (card && periodic(card)) || item['energy'] ? CONSUMER_FIELDS : LIVE_CONSUMER,
    computeLabel: formLabels({ energy: 'gauge.energy' }).computeLabel,
  },
  {
    key: 'readouts',
    title: 'editor.rows',
    domains: ['sensor'],
    keys: ['entity', 'name', 'unit', 'decimals'],
    schema: [entityField(['sensor']), nameField(), numberFields({ units: WATT_LADDERS })],
  },
];

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({
  flow_style: 'stream',
  motion: 'full',
  badge: 'solar',
  ways: 'words',
  period: 'live',
  variant: 'rows',
  show_period: true,
  collection_key: '',
  ...NUMBER_DEFAULTS,
});

/** The date pickers on the dashboard, for the key. */
export const choices: EditorChoices = (_config, hass) => ({
  collection_key: collectionChoices(hass),
});

export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      fieldRow(textField('title'), iconField()),
      // its layout and how its lanes are drawn (#277)
      fieldRow(selectField('variant', FLOW_VARIANTS), selectField('flow_style', FLOW_STYLES)),
      // what it shows, now or over a period; over a period, a date picker to follow
      fieldRow(selectField('period', FLOW_PERIODS), onlyWhen(periodic, collectionField())),
      headSection(
        headFields(),
        ownTextField('subtitle'),
        // its badge, and the chips under it while no date picker is followed
        fieldRow(
          {
            name: 'badge',
            selector: {
              select: {
                mode: 'dropdown',
                options: FLOW_BADGES.map((value) => ({
                  value,
                  label: editorWord(
                    value === 'none' ? 'option.none' : `energy-flow.badge_${value}`,
                  ),
                })),
              },
            },
          },
          onlyWhen((data) => !following(data), boolField('show_period')),
        ),
      ),
      // how a figure says which way it flows (#277), the lanes' motion and its pace, the totals under it
      showsSection(
        wayField('ways'),
        fieldRow(selectField('motion', MOTION_MODES), numberField('max_power', 100, 100000, 100)),
        entitiesField('readouts', ['sensor']),
        numberFields({ units: WATT_LADDERS }),
      ),
      // the node the flows end in: its own meter, and a name and an icon of its own (a heat pump, a garage: #277)
      sectionField('energy-flow.house', [
        entityField(['sensor'], 'home', false),
        fieldRow(textField('home_name'), iconField('home_icon')),
      ]),
      appearanceSection(...colourFields()),
      actionFields({ icon: true, many: true }),
    ],
    ...editorLabels(
      s,
      {
        home: 'editor_home',
        readouts: 'editor_readouts',
        max_power: 'editor_max_power',
        badge: 'editor_badge',
        motion: 'editor_motion',
        period: 'editor_period',
        show_period: 'editor_show_period',
      },
      {
        flow_style: 'editor.flow_style',
        ways: 'fan.direction',
        home_name: 'editor.name',
        home_icon: 'editor.icon',
        ...COLLECTION_LABEL,
      },
    ),
    computeHelper: collectionHelper,
  };
}
