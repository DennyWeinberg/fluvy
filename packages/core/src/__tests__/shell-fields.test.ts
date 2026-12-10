import { describe, expect, it } from 'vitest';
import { FIELDS_ATTRIBUTE } from '../look/attributes.js';
import { FIELD_STYLES } from '../settings/schema.js';
import { FACE_SHEETS, drawnFace, faceOf, outlinedFieldCss } from '../shell/css/fields.js';
import { comboItemCss } from '../shell/css/lists.js';
import { entitySettingsEditorCss } from '../shell/css/more-info.js';
import { FIELD_FACES, mask, type FieldFace } from '../shell/css/shared.js';
import { SHEETS } from '../shell/registry.js';

const FACES = Object.entries(FIELD_FACES) as [keyof typeof FIELD_FACES, FieldFace][];
const RING = 'box-shadow: inset 0 0 0 2px var(--fluvy-accent);';

/** The declarations of the first rule whose selector list is exactly `selector`. */
const rule = (css: string, selector: string): string => {
  const at = css.indexOf(`${selector} {`);
  expect(at, `${selector} in\n${css}`).toBeGreaterThanOrEqual(0);
  const start = css.indexOf('{', at) + 1;
  return css.slice(start, css.indexOf('}', start)).trim();
};

/** The registry's sheets drawn from the fields' face. */
const faced = SHEETS.filter((sheet) => sheet.when === FIELDS_ATTRIBUTE);

describe('the fields’ faces', () => {
  it('offers a face for every choice of the house but Home Assistant’s own', () => {
    expect(Object.keys(FIELD_FACES)).toEqual(FIELD_STYLES.filter((style) => style !== 'ha'));
    for (const [name, face] of FACES) expect(faceOf(name)).toBe(face);
    // Home Assistant's own, or anything the attribute should never say, is no face
    for (const value of ['ha', '', 'Soft', 'constructor', 'toString', '__proto__'])
      expect(faceOf(value), value).toBeUndefined();
  });

  it('draws a picker as one box on its `.field`, the item inside bare and no underline', () => {
    for (const [name, face] of FACES) {
      const css = FACE_SHEETS['ha-picker-field'](face);
      const box = rule(css, '.field');
      expect(box, name).toContain('border-radius: var(--fluvy-radius-control);');
      expect(box, name).toContain(`background-color: ${face.fill};`);
      expect(box, name).toContain(`box-shadow: inset 0 0 0 1px ${face.edge};`);
      // the bottom corners round too, where Home Assistant squares them for its underline
      expect(box, name).toContain('border-end-end-radius: var(--fluvy-radius-control);');
      expect(rule(css, '.field::after'), name).toBe('display: none;');
      // the item, its clear button and the arrow are inside that one box: nothing draws a second
      expect(css, name).not.toContain('ha-combo-box-item');
      expect(rule(css, 'ha-ripple'), name).toBe('display: none;');
    }
  });

  it('draws a picker’s arrow as our chevron in every face, whatever icons the house keeps', () => {
    for (const [name, face] of FACES) {
      const arrow = rule(FACE_SHEETS['ha-picker-field'](face), '.arrow');
      // Home Assistant's triangle is filled with nothing, and the arrow's own ink shows through our glyph
      expect(arrow, name).toContain('--icon-primary-color: transparent;');
      expect(arrow, name).toContain('background-color: currentColor;');
      expect(arrow, name).toContain(`mask: ${mask('down')} center / 20px 20px no-repeat;`);
      expect(arrow, name).toContain(`-webkit-mask: ${mask('down')} center / 20px 20px no-repeat;`);
    }
    // Home Assistant's own fields keep their own arrow
    const picker = faced.find((sheet) => sheet.target === 'ha-picker-field')!;
    expect(picker.drawn?.('ha')).toBe('');
  });

  it('rings a focused or open field in the accent, 2 px inside its box, and an invalid one in the error colour', () => {
    for (const [name, face] of FACES) {
      const css = FACE_SHEETS['ha-picker-field'](face);
      const focus = rule(css, '.field:focus-within, :host(.opened) .field, :host([opened]) .field');
      expect(focus, name).toBe(
        `background-color: ${face.fillFocus}; box-shadow: inset 0 0 0 2px var(--fluvy-accent);`,
      );
      expect(rule(css, ':host([invalid]) .field'), name).toBe(
        'box-shadow: inset 0 0 0 2px var(--error-color);',
      );
    }
  });

  it('draws every box of every face with no line under it, its focus the same ring', () => {
    for (const [name, face] of FACES)
      for (const [tag, sheet] of Object.entries(FACE_SHEETS)) {
        const css = sheet(face);
        const ring = tag === 'ha-code-editor' ? '0 0 0 1px var(--fluvy-accent)' : RING;
        expect(css, `${name} ${tag}`).toContain(ring);
        // the code editor's box is a real border (its gutter would cover an inset line): it has no underline to take off
        if (tag !== 'ha-code-editor')
          expect(css, `${name} ${tag}`).toMatch(/::after \{ display: none; \}/);
        // never a value the face does not have
        expect(css, `${name} ${tag}`).not.toMatch(/undefined|\[object/);
      }
  });

  it('keeps every state’s edge a shadow inside the box, so no state moves a pixel', () => {
    for (const [name, face] of FACES) {
      const css = FACE_SHEETS['ha-input'](face);
      expect(rule(css, ':host([appearance="material"]) wa-input::part(base)'), name).toContain(
        `box-shadow: inset 0 0 0 1px ${face.edge};`,
      );
      // soft draws its edge too, in no colour: the box is the same size in every face and state
      if (name === 'soft') expect(face.edge).toBe('transparent');
      for (const sheet of Object.values(FACE_SHEETS))
        expect(sheet(face), name).not.toMatch(/border-(width|style)|outline:/);
    }
  });

  it('puts a fixed prefix on the value’s line, in the entity settings’ field (to 2026.11) or the input’s own (2026.12)', () => {
    const line = 'padding-top: 16px;';
    for (const [name, face] of FACES) {
      const css = FACE_SHEETS['ha-input'](face);
      expect(
        rule(css, ':host([appearance="material"]) wa-input:not(.no-label)::part(input)'),
        name,
      ).toBe(line);
      // Home Assistant sets the input's own prefix on its 12 px value line
      expect(rule(css, ':host([appearance="material"]) .prefix.inset'), name).toBe(
        line.replace('padding', 'margin'),
      );
    }
    expect(rule(entitySettingsEditorCss, '.input-prefix')).toBe(line.replace('padding', 'margin'));
  });

  it('draws the pointer’s state only where there is a pointer: a finger never leaves a field hovered', () => {
    for (const [name, face] of FACES)
      for (const [tag, sheet] of Object.entries(FACE_SHEETS)) {
        const css = sheet(face);
        const hovers = css.split('\n').filter((line) => line.includes(':hover'));
        expect(hovers.length, `${name} ${tag}`).toBeGreaterThan(0);
        for (const line of hovers)
          expect(line, `${name} ${tag}`).toMatch(/^@media \(hover: hover\)/);
      }
  });

  it('tells the three faces apart by their fill and their edge alone', () => {
    const soft = FACE_SHEETS['ha-picker-field'](FIELD_FACES.soft);
    // soft: the page's fill and no line, the card's fill and the ring on focus
    expect(rule(soft, '.field')).toContain(
      'background-color: var(--fluvy-inset, var(--fluvy-page));',
    );
    expect(rule(soft, '.field')).toContain('box-shadow: inset 0 0 0 1px transparent;');
    // outline: no fill, the strong hairline round it
    const outline = FACE_SHEETS['ha-picker-field'](FIELD_FACES.outline);
    expect(rule(outline, '.field')).toContain('background-color: transparent;');
    expect(rule(outline, '.field')).toContain(
      'box-shadow: inset 0 0 0 1px var(--fluvy-border-strong);',
    );
    // filled: the page's fill closed by the strong hairline, the fill kept on focus
    const filled = FACE_SHEETS['ha-picker-field'](FIELD_FACES.filled);
    expect(rule(filled, '.field')).toContain(
      'background-color: var(--fluvy-inset, var(--fluvy-page)); box-shadow: inset 0 0 0 1px var(--fluvy-border-strong);',
    );
    // the fill stays an expression in the sheet, so it follows a washed surface wherever the field sits
    expect(new Set([soft, outline, filled]).size).toBe(3);
  });
});

describe('the fields in the shell', () => {
  it('draws every face sheet from the house’s choice, the factory’s soft, and leaves them all empty for Home Assistant’s own', () => {
    expect(faced.map((sheet) => sheet.target).sort()).toEqual(
      [...Object.keys(FACE_SHEETS), 'ha-input-search'].sort(),
    );
    for (const sheet of faced) {
      expect(sheet.drawn?.('soft'), sheet.id).toBe(sheet.css);
      expect(sheet.drawn?.('outline'), sheet.id).not.toBe(sheet.css);
      expect(sheet.drawn?.('filled'), sheet.id).not.toBe(sheet.drawn?.('outline'));
      expect(sheet.drawn?.('ha'), sheet.id).toBe('');
      expect(sheet.drawn?.('constructor'), sheet.id).toBe('');
    }
    expect(drawnFace(FACE_SHEETS['ha-input'])('outline')).toBe(
      FACE_SHEETS['ha-input'](FIELD_FACES.outline),
    );
  });

  it('keeps what is not the face whatever the face: hints, labels over a box, the search boxes', () => {
    const always = (id: string): string => SHEETS.find((sheet) => sheet.id === id)!.css;
    // a search box keeps the card-white box with the hairline in every face, Home Assistant's included
    expect(always('input')).toContain(outlinedFieldCss);
    expect(always('input')).toContain(
      '.input::part(hint) { min-height: 0; margin-inline-start: 16px; margin-block-start: 4px; }',
    );
    // one face for the label over a box: 13/500 on 16 in the secondary ink
    for (const id of ['entity-name-label', 'selector-select-label', 'yaml-editor'])
      expect(always(id), id).toContain(
        'font: 500 13px/16px var(--ha-font-family-body); letter-spacing: 0; color: var(--secondary-text-color);',
      );
    expect(always('selector-select-label')).toContain(
      'ha-generic-picker + ha-input-helper-text { margin-top: 4px; padding-inline: 16px; }',
    );
    expect(always('select')).toBe('ha-input-helper-text { margin: 4px 0 0; }');
    // nothing in a picker field draws a box of its own on the item inside it
    for (const sheet of SHEETS.filter((s) => s.target === 'ha-picker-field'))
      expect(sheet.css, sheet.id).not.toContain('ha-combo-box-item');
  });

  it('lets a picker’s label live in the picker field alone: the row’s sheet no longer reaches for it', () => {
    expect(comboItemCss).not.toContain('overline');
    expect(FACE_SHEETS['ha-picker-field'](FIELD_FACES.soft)).toContain(
      '[slot="overline"] { font: 500 11px/16px var(--ha-font-family-body);',
    );
  });

  it('centres a form’s switch in its row, lays a phone editor’s footer on two lines and wraps any footer that does not fit', () => {
    const css = (id: string): string => SHEETS.find((sheet) => sheet.id === id)!.css;
    expect(css('boolean-selector')).toContain('ha-switch { justify-content: center; }');
    expect(css('dialog-footer')).toContain('footer { gap: 8px; flex-wrap: wrap; }');
    const phone =
      /@media \(max-width: 450px\) \{([\s\S]*)\}$/.exec(css('edit-card-dialog'))?.[1] ?? '';
    expect(phone).toContain(
      '.gui-mode-button { flex: 1 0 100%; margin: 0; --ha-button-height: 36px; }',
    );
    expect(phone).toContain('ha-button:not(.gui-mode-button) { flex: 1 1 0; }');
    // the desktop's footer is left as it was
    expect(css('edit-card-dialog').split('@media (max-width: 450px)')[0]).not.toContain(
      'ha-dialog-footer',
    );
  });
});
