import {
  FIELD_FACES,
  FIELD_INVALID,
  RADIUS,
  RING,
  TOP_LABEL,
  fieldFocus,
  fieldHover,
  fieldRest,
  mask,
  type FieldFace,
} from './shared.js';

/*
 * Home Assistant's fields in the face the house chose (`fields`: soft, outline, filled): one box, no Material underline,
 * no square bottom corners, no box inside the box, the 2 px accent ring on focus. A face is five values (`FIELD_FACES`);
 * the sheets below are written once over it and filled for the face `<html>` says, as the theme fills the others.
 * `ha` leaves the fields to Home Assistant: their face sheets stay empty. What is not the face (where a hint sits, the
 * label over a box, the search boxes, the code editor's gutter and type) holds whatever the face.
 */

/** The face `<html>` says (`fluvy-fields`); none for `ha` or a value no face has. */
export const faceOf = (value: string): FieldFace | undefined =>
  Object.hasOwn(FIELD_FACES, value) ? FIELD_FACES[value as keyof typeof FIELD_FACES] : undefined;

/** A face sheet as the shell fills it: drawn from the face `<html>` says, empty for `ha`. */
export const drawnFace =
  (sheet: (face: FieldFace) => string) =>
  (value: string): string => {
    const face = faceOf(value);
    return face ? sheet(face) : '';
  };

/**
 * The older composite fields (a chip row or a picker drawn in a Material box with an `::after` underline): the box, 56
 * at the least, a row of chips growing it.
 */
const boxed =
  (selector: string) =>
  (f: FieldFace): string =>
    `${selector} { ${fieldRest(f)} border-bottom: 0; border-end-end-radius: ${RADIUS}; border-end-start-radius: ${RADIUS}; min-height: 56px; box-sizing: border-box; }
${selector}::after { display: none; }
@media (hover: hover) { ${selector}:hover { ${fieldHover(f)} } }
${selector}:focus-within { ${fieldFocus(f)} }`;

/** Our `down` glyph, 20 px in the middle of the arrow's box. */
const CHEVRON = `${mask('down')} center / 20px 20px no-repeat`;

/**
 * `ha-picker-field`, the face of every picker and of `ha-select`: the box is `.field`, which holds the item, the clear
 * button and the arrow; the item inside is bare. Its label is 11/500 on 16 from 10 down and the value on 20 under it,
 * the inputs' two lines, the label in the accent while the field is focused or open. The pointer's state only where
 * there is a pointer: a finger never leaves a field hovered. The arrow is our chevron, 20 px in the arrow's own ink and
 * place, whatever icons the house keeps: `ha-svg-icon` fills its path with `--icon-primary-color`, made clear, and the
 * chevron is the arrow's own fill seen through the glyph.
 */
const pickerField = (
  f: FieldFace,
): string => `.field { ${fieldRest(f)} border-end-end-radius: ${RADIUS}; border-end-start-radius: ${RADIUS}; padding-inline-end: 7px; }
.field::after { display: none; }
@media (hover: hover) { .field:not(.disabled):hover { ${fieldHover(f)} } }
.field:focus-within, :host(.opened) .field, :host([opened]) .field { ${fieldFocus(f)} }
:host([invalid]) .field { ${FIELD_INVALID} }
ha-ripple { display: none; }
[slot="overline"] { font: 500 11px/16px var(--ha-font-family-body); letter-spacing: 0; color: var(--secondary-text-color); }
.field:focus-within [slot="overline"], :host(.opened) [slot="overline"] { color: var(--fluvy-accent); }
[slot="headline"] { line-height: 20px; }
[slot="supporting-text"] { line-height: 16px; }
.clear { --mdc-icon-size: 20px; }
.arrow { --icon-primary-color: transparent; background-color: currentColor; -webkit-mask: ${CHEVRON}; mask: ${CHEVRON}; }`;

/**
 * `ha-input` (Web Awesome's input in Home Assistant's "material" appearance): the box, and a raised label 11/500 on 16
 * from 10 down with the value 16 under it, as the pickers draw theirs, so a stack of fields and selects keeps one label
 * line and one value line; a fixed prefix (an entity ID's "light.", drawn by the input itself from Home Assistant
 * 2026.12) on the value's line.
 */
const input = (
  f: FieldFace,
): string => `:host([appearance="material"]) wa-input.label-raised::part(label), :host([appearance="material"]:focus-within) wa-input::part(label) { padding-top: 10px; line-height: 16px; font-weight: 500; }
:host([appearance="material"]) wa-input:not(.no-label)::part(input) { padding-top: 16px; }
:host([appearance="material"]) .prefix.inset { margin-top: 16px; }
:host([appearance="material"]) wa-input::part(base) { ${fieldRest(f)} }
@media (hover: hover) { :host([appearance="material"]) wa-input:not(:disabled)::part(base):hover { ${fieldHover(f)} } }
:host([appearance="material"]:focus-within) wa-input::part(base) { ${fieldFocus(f)} }
:host([appearance="material"]) wa-input.invalid:not([disabled])::part(base) { ${FIELD_INVALID} }
:host([appearance="material"]) ::part(base)::after { display: none; }
:host([appearance="material"]:focus-within) wa-input::part(label) { color: var(--fluvy-accent); }`;

/** `ha-textarea`: its label is a strip over the words (they scroll under it), so the strip wears the box's fill in every state. */
const textarea = (
  f: FieldFace,
): string => `:host wa-textarea::part(base), :host ::part(base) { ${fieldRest(f)} }
:host wa-textarea::part(base) { padding-top: 26px; }
:host wa-textarea.no-label::part(base) { padding-top: 12px; }
:host wa-textarea::part(label) { background-color: ${f.fill}; }
:host wa-textarea.label-raised::part(label), :host(:focus-within) wa-textarea::part(label), :host([focused]) wa-textarea::part(label) { padding-top: 6px; font-size: 11px; line-height: 16px; font-weight: 500; }
@media (hover: hover) { :host wa-textarea:not([disabled]):hover::part(base) { ${fieldHover(f)} } :host wa-textarea:not([disabled]):hover::part(label) { background-color: ${f.fillHover}; } }
:host(:focus-within) wa-textarea::part(base) { ${fieldFocus(f)} }
:host(:focus-within) wa-textarea::part(label) { background-color: ${f.fillFocus}; color: var(--fluvy-accent); }
:host ::part(base)::after { display: none; }`;

/**
 * The code editor (YAML, templates): a real border, since its gutter and its lines would cover an inset one; focus is
 * the accent ring, not a line.
 */
const codeEditor = (
  f: FieldFace,
): string => `:host { --code-editor-background-color: ${f.fill}; --code-editor-gutter-color: ${f.fill}; }
:host(:focus-within) { --code-editor-background-color: ${f.fillFocus}; --code-editor-gutter-color: ${f.fillFocus}; }
.cm-editor { border-radius: ${RADIUS}; border: 1px solid ${f.edge}; overflow: hidden; transition: border-color 180ms ease-in-out, box-shadow 180ms ease-in-out; }
@media (hover: hover) { .cm-editor:not(.cm-focused):hover { border-color: ${f.edgeHover}; } }
.cm-editor.cm-focused { border-color: var(--fluvy-accent); box-shadow: 0 0 0 1px var(--fluvy-accent); }
.code-editor-toolbar { border-top-left-radius: ${RADIUS}; border-top-right-radius: ${RADIUS}; }`;

/** The face's sheets, by the tag whose shadow root adopts them (`ha-input-search` takes the input's). */
export const FACE_SHEETS = {
  'ha-picker-field': pickerField,
  'ha-input': input,
  'ha-textarea': textarea,
  'ha-entity-name-picker': boxed('.field'),
  // a select's chip list (several values, in an order) is a Material box of its own, with a bottom border
  'ha-selector-select': boxed('ha-sortable ha-chip-set'),
  'ha-labels-picker': boxed('ha-chip-set'),
  'ha-entity-state-content-picker': boxed('.container'),
  'ha-clock-date-format-picker': boxed('.container'),
  'ha-code-editor': codeEditor,
} as const satisfies Readonly<Record<string, (face: FieldFace) => string>>;

/*
 * Whatever the face.
 */

/**
 * `ha-input`'s hint: a required field without one kept an empty 20 px row under its box for a validation message, so
 * a form stepped 8 / 28 between boxes; the row now takes the height of what it shows, 4 under the box, on the field
 * text's 16 column (Home Assistant starts it at 12, right under the box).
 */
export const inputCss =
  '.input::part(hint) { min-height: 0; margin-inline-start: 16px; margin-block-start: 4px; }';

/**
 * Search boxes (`ha-input` in its outlined appearance and its subclass `ha-input-search`: tables, pickers,
 * the quick bar): a card-white field closed by the hairline, 12 radius, the 2 px accent ring on focus, in every face.
 * White, not the page fill, because they sit on the page and on toolbars as often as on cards.
 */
export const outlinedFieldCss = `:host([appearance="outlined"]) wa-input::part(base) { border: 0; border-radius: ${RADIUS}; background-color: var(--card-background-color); box-shadow: inset 0 0 0 1px var(--fluvy-border); transition: box-shadow 180ms ease-in-out; }
:host([appearance="outlined"]) wa-input::part(base):hover { box-shadow: inset 0 0 0 1px var(--fluvy-border-strong); }
:host([appearance="outlined"]:focus-within) wa-input::part(base) { border: 0; ${RING} }`;

export const textareaCss =
  '.input::part(hint) { margin-inline-start: 16px; } a { color: var(--fluvy-accent); }';

/** A hint under a select or a picker: 4 under its box (Home Assistant's 8). */
export const helperCss = 'ha-input-helper-text { margin: 4px 0 0; }';

/** The label over the name's box. */
export const entityNameCss = `label { ${TOP_LABEL} }`;

/** A select's chip list: its label over the box, its hint 4 under it on the box's 16 text column (Home Assistant's at its edge). */
export const selectorSelectCss = `.label, .chips-label { ${TOP_LABEL} }
ha-generic-picker + ha-input-helper-text { margin-top: 4px; padding-inline: 16px; }`;

/** The label over a YAML field, 8 over its box. */
export const yamlEditorCss = `p { margin: 0 0 8px; ${TOP_LABEL} }`;

/** The time input is a row of small fields (hours, minutes, seconds): each is a box; the separators and the clear button sit on the card between them, none overlapping (HA's negative margins joined one Material strip). */
export const timeInputCss = `.time-separator, ha-icon-button { background-color: transparent; border-bottom: 0; }
.time-separator, ha-icon-button { margin-inline: 0; }
.time-separator { width: 12px; }
ha-icon-button { margin-inline-start: 4px; }
ha-select { margin-inline-start: 12px; }
ha-input:first-child::part(wa-base) { padding-inline-start: 4px; }
label { display: block; padding-inline-start: 0; font-size: 13px; line-height: 16px; font-weight: 500; letter-spacing: 0; color: var(--secondary-text-color); margin-bottom: 4px; }`;

/** The code editor's gutter, toolbar line and type, whatever the face: a hairline gutter, the code font on a 20 line. */
export const codeEditorCss = `.cm-editor .cm-gutters, .cm-editor.cm-focused .cm-gutters { border-right: 1px solid var(--fluvy-border); padding-right: 1px; }
:host(.hasToolbar) .cm-editor .cm-content, :host(.hasToolbar) .cm-editor.cm-focused .cm-content { border-top: 1px solid var(--fluvy-border); padding-top: 16px; }
.cm-scroller { font-family: var(--ha-font-family-code); line-height: 20px; }
.cm-textfield, .cm-completionDetail, .cm-button { font-family: var(--ha-font-family-body); letter-spacing: 0; text-transform: none; }
.cm-tooltip { border-radius: ${RADIUS}; box-shadow: var(--fluvy-shadow-lift); }
.cm-button { border-radius: ${RADIUS}; }`;

/**
 * A creation form (a helper's, a label's, an area's…): one 16 rhythm between its fields. HA spaced only the
 * optional ones (a required field leaned on a hint row we give no height), so Name touched the field under it.
 */
export const formStack = (
  form: string,
): string => `${form} { display: flex; flex-direction: column; gap: 16px; }
${form} > :is(ha-input, ha-textarea, ha-icon-picker, ha-color-picker, ha-picture-upload, ha-expansion-panel, ha-radio-group, ha-duration-input, ha-formfield, ha-checkbox, ha-selector, ha-labels-picker, ha-floor-picker, ha-entities-picker, .row, .mode) { margin-block: 0; --ha-input-padding-bottom: 0px; }`;
