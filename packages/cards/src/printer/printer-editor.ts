import { strings, type LovelaceConfigForm } from '@fluvy/core';
import { CAMERA_RATIOS } from '../devices-family.js';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  editorLabels,
  editorWord,
  entityField,
  fieldRow,
  nameField,
  nameIconFields,
  orderedField,
  selectField,
  headFields,
  headSection,
  showsSection,
  TEMPERATURE_BASE,
} from '../shared/form.js';
import type { EditorDefaults, RowsListSpec } from '../shared/rows-editor.js';
import { PRINTER_PLATFORMS, PRINTER_ROLES } from './roles.js';
import {
  DEFAULT_READOUTS,
  PRINTER_IMAGES,
  PRINTER_READOUTS,
  PRINTER_VARIANTS,
  type PrinterCardConfig,
} from './printer-card.js';

/** The 3D printer card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('printer');

/** The editor's role choices, each by its word. */
const ROLE_SELECTOR = {
  select: {
    mode: 'dropdown' as const,
    options: PRINTER_ROLES.map((role) => ({
      value: role,
      label: editorWord(`printer.role_${role}`),
    })),
  },
};

/** A printer has no entity of its own to show: its device does; `entity` names one of its entities instead. */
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
  ...TEMPERATURE_BASE,
  ...ACTIONS_BASE,
  'show_icon',
  'name_lines',
  'show_badge',
  ...ICON_ACTIONS_BASE,
];
export const keys = configKeys<PrinterCardConfig>()([
  'device',
  'variant',
  'readouts',
  'sensors',
  'show_image',
  'image',
  'camera_view',
  'aspect_ratio',
  'fit_mode',
  'show_filament',
  'show_controls',
  'roles',
]);
export const lists: readonly RowsListSpec[] = [
  {
    key: 'sensors',
    title: 'printer.editor_sensors',
    domains: ['sensor', 'binary_sensor', 'number', 'select', 'fan'],
    keys: ['entity', 'name'],
    schema: [entityField(undefined, 'entity'), nameField()],
  },
  {
    key: 'roles',
    idKey: 'role',
    title: 'printer.editor_roles',
    keys: ['role', 'entity'],
    computeLabel: (schema) =>
      schema.name === 'role' ? editorWord('printer.editor_role') : undefined,
    picker: { name: 'role', selector: ROLE_SELECTOR },
    schema: [{ name: 'role', selector: ROLE_SELECTOR }, entityField(undefined, 'entity')],
  },
];
/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({
  variant: 'full',
  readouts: [...DEFAULT_READOUTS],
  show_image: true,
  image: 'auto',
  camera_view: 'auto',
  aspect_ratio: '16:9',
  fit_mode: 'cover',
  show_filament: true,
  show_controls: true,
});
export function getConfigForm(): LovelaceConfigForm {
  return {
    schema: [
      {
        name: 'device',
        selector: {
          device: { filter: PRINTER_PLATFORMS.map((integration) => ({ integration })) },
        },
      },
      entityField(undefined, 'entity', false),
      nameIconFields(),
      selectField('variant', PRINTER_VARIANTS),
      headSection(headFields({ badge: true })),
      // its trays and its buttons, its picture (the camera's, still or live, in its shape), its readouts
      showsSection(
        fieldRow(boolField('show_filament'), boolField('show_controls')),
        fieldRow(boolField('show_image'), selectField('image', PRINTER_IMAGES)),
        selectField('camera_view', ['auto', 'live']),
        fieldRow(
          selectField('aspect_ratio', CAMERA_RATIOS),
          selectField('fit_mode', ['cover', 'contain']),
        ),
        orderedField(
          'readouts',
          PRINTER_READOUTS.map((key) => ({ value: key, label: editorWord(`printer.${key}`) })),
        ),
      ),
      appearanceSection(...colourFields({ degrees: 'named' })),
      actionFields({ icon: true }),
    ],
    ...editorLabels(
      s,
      {
        device: 'editor_device',
        readouts: 'editor_readouts',
        show_image: 'editor_show_image',
        image: 'editor_image',
        show_filament: 'editor_show_filament',
        // the camera's picture, beside the card's own picture
        camera_view: 'role_camera',
      },
      { show_controls: 'editor.show_actions' },
    ),
  };
}
