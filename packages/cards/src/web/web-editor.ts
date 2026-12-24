import { strings, type HaFormSchemaItem, type LovelaceConfigForm } from '@fluvy/core';
import { PLATE_FLOOR } from '../devices-family.js';
import { ACTIONS_BASE, ICON_ACTIONS_BASE, type BaseKey } from '../shared/base.js';
import { configKeys } from '../shared/config.js';
import {
  actionFields,
  appearanceSection,
  boolField,
  colourFields,
  editorLabels,
  editorLanguage,
  fieldRow,
  iconField,
  numberField,
  onlyWhen,
  type OptionWord,
  sectionField,
  selectField,
  headFields,
  headSection,
  showsSection,
  textField,
  ownTextField,
} from '../shared/form.js';
import type { EditorDefaults } from '../shared/rows-editor.js';
import { ALLOW, LEVELS, VARIANTS, type WebCardConfig, type WebLook } from './web-card.js';

/** The Web page card's editor: fetched by its `editor()` the first time the card is edited, never by a dashboard. */

const s = strings('web');

const LOOKS: readonly WebLook[] = ['page', 'dark', 'auto'];

/** The shapes the editor offers: the camera's, and the view's height in a panel or grid view. */
const RATIOS = [
  '16:9',
  '4:3',
  '3:2',
  '1:1',
  '2:1',
  '21:9',
  'fill',
] as const satisfies readonly OptionWord[];

type Data = Readonly<Record<string, unknown>>;
const isPlate = (data: Data): boolean => (data['variant'] ?? 'plate') === 'plate';
const notBare = (data: Data): boolean => data['variant'] !== 'bare';
const byShape = (data: Data): boolean => !(Number(data['height']) > 0);
const sandboxed = (data: Data): boolean => data['sandbox'] !== 'off';

export const base: readonly BaseKey[] = [
  'icon',
  'show_icon',
  'name_lines',
  ...ICON_ACTIONS_BASE,
  'tone',
  'color',
  'card_color',
  'card_opacity',
  'card_border',
  'card_blur',
  'stretch',
  'exact_colors',
  ...ACTIONS_BASE,
];
export const keys = configKeys<WebCardConfig>()([
  'url',
  'variant',
  'title',
  'subtitle',
  'aspect_ratio',
  'height',
  'scale',
  'refresh',
  'look',
  'sandbox',
  'allow_open_top_navigation',
  'allow',
  'show_open',
  'show_fullscreen',
  'show_reload',
]);

/** What the editor shows where the config says nothing: what the card does then. */
export const defaults: EditorDefaults = () => ({
  variant: 'plate',
  aspect_ratio: '16:9',
  scale: 1,
  refresh: 0,
  look: 'page',
  sandbox: 'standard',
  allow_open_top_navigation: false,
  allow: ALLOW,
  show_open: true,
  show_fullscreen: true,
  show_reload: false,
});
export function getConfigForm(): LovelaceConfigForm {
  const url: HaFormSchemaItem = {
    name: 'url',
    required: true,
    selector: { text: { type: 'url' } },
  };
  return {
    schema: [
      url,
      selectField('variant', VARIANTS),
      // the head is the plate variant's alone
      onlyWhen(isPlate, fieldRow(textField('title'), iconField())),
      onlyWhen(isPlate, headSection(headFields(), ownTextField('subtitle'))),
      showsSection(
        // a height written decides the plate: the shape has no say then
        fieldRow(
          onlyWhen(byShape, selectField('aspect_ratio', RATIOS, { custom: true })),
          numberField('height', PLATE_FLOOR, 2000, 4),
        ),
        fieldRow(numberField('scale', 0.5, 1, 0.05), numberField('refresh', 0, 1440)),
        // the rounds at the plate's foot
        fieldRow(boolField('show_open'), boolField('show_fullscreen')),
        boolField('show_reload'),
      ),
      // what the page may do
      sectionField('web.editor.sandbox', [
        selectField('sandbox', LEVELS),
        onlyWhen(sandboxed, boolField('allow_open_top_navigation')),
        textField('allow'),
      ]),
      // the page's look, then the card's: no card, no colours to wear
      appearanceSection(
        selectField('look', LOOKS),
        ...colourFields({ unavailable: false }).map((field) => onlyWhen(notBare, field)),
      ),
      // no head, no button for the actions
      onlyWhen(isPlate, actionFields({ icon: true, many: true })),
    ],
    ...editorLabels(
      s,
      {
        url: 'editor.url',
        height: 'editor.height',
        scale: 'editor.scale',
        refresh: 'editor.refresh',
        look: 'editor.look',
        sandbox: 'editor.sandbox',
        allow_open_top_navigation: 'editor.allow_open_top_navigation',
        allow: 'editor.allow',
        show_open: 'editor.show_open',
        show_fullscreen: 'editor.show_fullscreen',
        show_reload: 'editor.show_reload',
      },
      {},
    ),
    computeHelper: (schema) =>
      schema.name === 'look'
        ? s(editorLanguage(), 'editor.look_helper')
        : schema.name === 'sandbox'
          ? s(editorLanguage(), 'editor.sandbox_helper')
          : undefined,
  };
}
