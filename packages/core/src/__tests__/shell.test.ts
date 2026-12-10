import { afterEach, describe, expect, it } from 'vitest';
import { startShell, type ShellEnv, type ShellHandle } from '../shell/index.js';
import { SHEETS } from '../shell/registry.js';
import { FACE_SHEETS } from '../shell/css/fields.js';
import { FIELD_FACES, mask } from '../shell/css/shared.js';
import {
  CONFIG_GLYPHS,
  configListCss,
  energyConfigCss,
  energySettingsCss,
  logCardCss,
} from '../shell/css/settings.js';
import { automationRowCss } from '../shell/css/automation.js';
import { editBarCss } from '../shell/css/dashboard.js';
import { rowSupportingCss } from '../shell/css/lists.js';
import { todoListCardCss } from '../shell/css/panels.js';
import { setSeeThrough } from '../shell/css/dialogs.js';
import { seeThroughSurface } from '../look/glass.js';
import { WALL_BACK_ATTRIBUTE, WALL_HEADER_ATTRIBUTE } from '../look/attributes.js';

/* A page in miniature: roots with light children, elements with open shadow roots, Lit-like classes. */

class FakeSheet {
  css = '';
  replaceSync(text: string): void {
    this.css = text;
  }
}

class FakeRoot {
  adoptedStyleSheets: unknown[] = [];
  readonly children: FakeElement[] = [];
  constructor(private readonly marks: string[] = []) {}
  querySelectorAll(): FakeElement[] {
    const out: FakeElement[] = [];
    const walk = (list: FakeElement[]): void => {
      for (const el of list) {
        out.push(el);
        walk(el.children);
      }
    };
    walk(this.children);
    return out;
  }
  querySelector(selector: string): object | null {
    return this.marks.includes(selector) ? {} : null;
  }
  add(...elements: FakeElement[]): this {
    this.children.push(...elements);
    return this;
  }
}

class FakeElement {
  readonly children: FakeElement[] = [];
  constructor(
    readonly localName: string,
    readonly shadowRoot: FakeRoot | null = null,
  ) {}
}

function page() {
  const style = new Map<string, string>();
  const attributes = new Map<string, string>();
  const input = new FakeElement('ha-input', new FakeRoot(['wa-input']));
  const app = new FakeElement('home-assistant', new FakeRoot().add(input));
  const document = Object.assign(new FakeRoot().add(app), {
    documentElement: {
      style: { getPropertyValue: (name: string) => style.get(name) ?? '' },
      hasAttribute: (name: string) => attributes.has(name),
      getAttribute: (name: string) => attributes.get(name) ?? null,
    },
  });
  const classes = new Map<string, { elementStyles: unknown[] }>([
    ['ha-input', { elementStyles: ['theirs'] }],
    ['home-assistant', { elementStyles: [] }],
  ]);
  let observed: (() => void) | undefined;
  let disconnected = false;
  const env = {
    document,
    customElements: {
      get: (tag: string) => classes.get(tag),
      whenDefined: (tag: string) => (classes.has(tag) ? Promise.resolve() : new Promise(() => {})),
    },
    createSheet: () => new FakeSheet(),
    MutationObserver: class {
      constructor(callback: () => void) {
        observed = callback;
      }
      observe(): void {}
      disconnect(): void {
        disconnected = true;
      }
    },
  } as unknown as ShellEnv;
  const theme = (on: boolean): void => {
    if (on) style.set('--fluvy-theme', '1');
    else style.delete('--fluvy-theme');
    observed?.();
  };
  /** The look engine covering the whole app (`<html fluvy-look>`) instead of the theme's inline sentinel. */
  const look = (on: boolean): void => {
    if (on) attributes.set('fluvy-look', '');
    else attributes.delete('fluvy-look');
    observed?.();
  };
  /** This device is a wall panel on a wall dashboard (`<html fluvy-wall>`). */
  const wall = (on: boolean): void => {
    if (on) attributes.set('fluvy-wall', '');
    else attributes.delete('fluvy-wall');
    observed?.();
  };
  /** A house's choice on `<html>` (the corner: `fluvy-sidebar-logo`, `fluvy-flat`; a list: `fluvy-sidebar-separators`). */
  const mark = (name: string, on: boolean, value = ''): void => {
    if (on) attributes.set(name, value);
    else attributes.delete(name);
    observed?.();
  };
  return {
    env,
    document,
    input,
    classes,
    theme,
    look,
    wall,
    mark,
    isDisconnected: () => disconnected,
  };
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
/** The document's sheet of the registry's `id`, among the sheets on the document in the registry's order. */
const documentSheet = (document: { adoptedStyleSheets: unknown[] }, id: string): FakeSheet =>
  document.adoptedStyleSheets[
    SHEETS.filter((s) => s.target === 'document').findIndex((s) => s.id === id)
  ] as FakeSheet;
const sheetOf = (handle: ShellHandle, id: string) =>
  handle.report().sheets.find((s) => s.id === id)!;

let running: ShellHandle | undefined;
afterEach(() => {
  running?.stop();
  running = undefined;
});

describe('shell registry', () => {
  it('names every sheet once, targets the document or an element tag, and carries css', () => {
    expect(new Set(SHEETS.map((s) => s.id)).size).toBe(SHEETS.length);
    for (const sheet of SHEETS) {
      expect(
        sheet.target === 'document' || /^[a-z][a-z0-9._]*-[a-z0-9._-]*$/.test(sheet.target),
        sheet.target,
      ).toBe(true);
      expect(sheet.css.trim().length).toBeGreaterThan(0);
      expect(sheet.css).not.toMatch(/undefined|\[object/);
    }
  });

  it('draws Settings’ icon circles in the accent on its wash, the circle a wrapper (to 2026.11) or the icon itself (2026.12)', () => {
    /** The declarations of the rule whose selector list is exactly `selector`. */
    const rule = (selector: string): string => {
      const line = configListCss.split('\n').find((text) => text.startsWith(`${selector} {`));
      expect(line, selector).toBeDefined();
      return line!.slice(selector.length);
    };
    expect(rule('.icon-background')).toContain(
      'background-color: var(--fluvy-accent-wash) !important;',
    );
    // the ink: Home Assistant's is white, on the wrapped icon before and on the circle itself now
    expect(rule('.icon-background ha-svg-icon, ha-svg-icon.icon-background')).toContain(
      'color: var(--fluvy-accent);',
    );
    expect(configListCss).not.toContain('on-fill');
    // our glyph: the wrapped icon is masked; an icon that is the circle keeps its fill and is drawn over
    expect(rule('ha-svg-icon.icon-background[data-fluvy-glyph]')).toContain('color: transparent;');
    const over = rule('ha-svg-icon.icon-background[data-fluvy-glyph]::after');
    expect(over).toContain("content: '';");
    expect(over).toContain('background-color: var(--fluvy-accent);');
    for (const glyph of new Set(Object.values(CONFIG_GLYPHS))) {
      const wrapped = rule(`.icon-background[data-fluvy-glyph="${glyph}"] > ha-svg-icon`);
      const bare = rule(`ha-svg-icon.icon-background[data-fluvy-glyph="${glyph}"]::after`);
      for (const drawn of [wrapped, bare])
        expect(drawn, glyph).toContain(` mask: ${mask(glyph)} center / 20px 20px no-repeat;`);
      // the circle itself is never masked: its wash would go with it
      expect(configListCss).not.toContain(
        `ha-svg-icon.icon-background[data-fluvy-glyph="${glyph}"] {`,
      );
    }
  });

  it('draws a switch row (Home Assistant 2026.12) as every other row: its sentence wraps on our two lines (#349)', () => {
    const rows = SHEETS.filter((sheet) => sheet.id.startsWith('row:'));
    expect(rows.map((sheet) => sheet.target)).toContain('ha-list-item-switch');
    for (const row of rows) expect(row.css, row.id).toBe(rowSupportingCss);
  });

  it('keeps the energy settings as they were in the cards Home Assistant 2026.12 redrew, the rules before it unchanged (#349)', () => {
    const heading = (tag: string): string | undefined =>
      SHEETS.find((sheet) => sheet.id === `heading:${tag}`)?.css;
    // water's and gas's devices, one card from 2026.12, drawn as water's card was
    expect(heading('ha-energy-device-settings-water-gas')).toBe(
      heading('ha-energy-device-settings-water'),
    );
    expect(heading('ha-energy-device-settings-water-gas')).toContain(energySettingsCss);
    // the add button 8 under the sources: in a row of its own (to 2026.11) or bare under their list (2026.12)
    expect(energySettingsCss).toContain('.items-container + .row { margin-top: 8px; }');
    expect(energySettingsCss).toContain('.items { margin-bottom: 8px; }');
    // a list that ends its card keeps no space of its own over the card's foot, as the box before it kept none
    expect(energySettingsCss).toContain('.card-content > .items:last-child { margin-bottom: 0; }');
    // a source that opens a page holds its glyph and title in a link, centred as the row is
    expect(automationRowCss).toContain('.row, .link { align-items: center; }');
    // the notice on the cards' column at every width: 2026.12's content width, its own 600 before it
    expect(energyConfigCss).toContain(
      'ha-alert { width: calc(100% - 32px); max-width: var(--ha-content-width-narrow, 600px); }',
    );
    expect(energyConfigCss).not.toContain('@media');
  });

  it('holds the open view’s drag grip (Home Assistant 2026.12) in the 36 its arrows and pencil take (#349)', () => {
    expect(editBarCss).toContain(
      '.edit-mode ha-tab-group-tab[aria-selected="true"] .edit-icon { --ha-icon-button-size: 36px; padding: 0;',
    );
    // a 24 icon, not a button: its padding makes its box
    expect(editBarCss).toContain(
      '.edit-mode ha-tab-group-tab[aria-selected="true"] .edit-icon.handle { padding: 6px; }',
    );
  });

  it('keeps the to-do card’s empty state 8 under the add field, where Home Assistant 2026.12’s list pads nothing (#349)', () => {
    expect(todoListCardCss).toContain(':host { --fluvy-empty-margin: 0 16px 16px; }');
    expect(todoListCardCss).toContain(
      'ha-list-selectable { --fluvy-empty-margin: 8px 16px 16px; }',
    );
  });

  it('keeps a log row’s sub-line on one line where Home Assistant 2026.12 draws the log in our rows (#349)', () => {
    expect(logCardCss).toContain('ha-list-item-button .secondary { white-space: nowrap; }');
    // our rows let a sub-line wrap: the log is the list that keeps one
    expect(rowSupportingCss).toContain('.supporting { white-space: normal;');
  });

  it('never sets a dialog’s or a sheet’s height to zero: Home Assistant takes a dialog’s maximum from its minimum (#73)', () => {
    const zero = /--[\w-]*(?:dialog|sheet)[\w-]*height\s*:\s*0(?![.\d])/;
    // what 1.10.0 shipped for the Create automation chooser, which opened 0 px tall
    expect('ha-adaptive-dialog { --ha-dialog-min-height: 0px; }').toMatch(zero);
    for (const sheet of SHEETS) expect(sheet.css, sheet.id).not.toMatch(zero);
  });

  it('steps a dashboard’s view in by the floating frame’s left inset while the sidebar is hidden, and only then', () => {
    const css = (id: string): string => SHEETS.find((sheet) => sheet.id === id)?.css ?? '';
    // Home Assistant's drawer hides the sidebar: the frame hands its left inset on, inside the frame's media only
    expect(css('frame')).toMatch(
      /@media \(min-width: 1024px\)[\s\S]*home-assistant-main\[modal\] \{[^}]*--fluvy-view-start: var\(--safe-area-inset-left\);/,
    );
    // the view takes it, nothing where the frame says none (a phone, a docked sidebar, the frame off)
    expect(css('dashboard-root')).toContain('#view { margin-left: var(--fluvy-view-start, 0px); }');
  });

  it('ends every keyframes it redefines opaque, so a dialog that has shown is never left see-through', () => {
    const redefined = SHEETS.flatMap((sheet) =>
      [...sheet.css.matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?\})\s*\}/g)].map(
        ([, name, frames]) => ({ name: `${sheet.id} ${name}`, frames: frames as string }),
      ),
    );
    expect(redefined.length).toBeGreaterThan(0);
    for (const { name, frames } of redefined.filter((k) => k.frames.includes('opacity')))
      expect(/(?:\bto|100%)\s*\{([^}]*)\}/.exec(frames)?.[1], name).toMatch(/opacity:\s*1\s*;/);
  });
});

describe('shell lifecycle', () => {
  it("attaches every sheet once, empty while the fluvy theme is not the page's theme", async () => {
    const { env, document, input, classes } = page();
    running = startShell(env)!;
    await settle();
    // the page's sheet, its text size and the wall's page sheet, all on the document
    expect(document.adoptedStyleSheets).toHaveLength(3);
    for (const sheet of document.adoptedStyleSheets) expect((sheet as FakeSheet).css).toBe('');
    const inputClass = classes.get('ha-input')!.elementStyles;
    // its hint and search box, then its face
    expect(inputClass).toHaveLength(3);
    expect(inputClass[0]).toBe('theirs'); // ours goes last: it wins at equal specificity
    expect(input.shadowRoot!.adoptedStyleSheets).toContain(inputClass[1]); // the live instance got it too
    expect(running.report().active).toBe(false);
  });

  it('fills the wall sheets on the wall attribute alone, whatever the theme, and empties them without it', async () => {
    const { env, document, wall, theme } = page();
    running = startShell(env)!;
    await settle();
    const pageSheet = documentSheet(document, 'page');
    const wallSheet = documentSheet(document, 'wall:page');
    wall(true);
    expect(wallSheet.css).toBe(SHEETS.find((s) => s.id === 'wall:page')!.css);
    expect(pageSheet.css).toBe(''); // the theme is not on: the rest stay empty
    theme(true);
    expect(pageSheet.css).toBe(SHEETS.find((s) => s.id === 'page')!.css);
    expect(wallSheet.css).not.toBe('');
    wall(false);
    expect(wallSheet.css).toBe('');
    expect(pageSheet.css).not.toBe('');
    expect(running.report().sheets.filter((s) => s.id.startsWith('wall:'))).toHaveLength(5);
  });

  it('keeps the text at its laid-out size while Fluvy is in use: under its theme or its look, and on a wall (#242)', async () => {
    const { env, document, theme, look, wall } = page();
    running = startShell(env)!;
    await settle();
    const sized = documentSheet(document, 'text-size');
    const css = SHEETS.find((s) => s.id === 'text-size')!.css;
    expect(css).toBe('html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }');
    expect(sized.css).toBe('');
    theme(true);
    expect(sized.css).toBe(css);
    theme(false);
    look(true);
    expect(sized.css).toBe(css);
    look(false);
    wall(true);
    expect(sized.css).toBe(css);
    wall(false);
    expect(sized.css).toBe('');
  });

  it('paints a dialog and a bottom sheet on the look’s plain colour, the theme’s surface over it, while Fluvy is in use (#242)', async () => {
    const { env, classes, theme, wall, mark } = page();
    classes.set('ha-dialog', { elementStyles: [] });
    classes.set('ha-bottom-sheet', { elementStyles: [] });
    running = startShell(env)!;
    await settle();
    const drawn = (tag: string): string =>
      (classes.get(tag)?.elementStyles ?? [])
        .map((sheet) => (sheet as FakeSheet).css)
        .find((css) => css.includes('background-image')) ?? '';
    // the colour said, Fluvy not in use: Home Assistant's own surfaces
    mark('fluvy-dialog-base', true, '#28241d');
    expect(drawn('ha-dialog')).toBe('');
    theme(true);
    expect(drawn('ha-dialog')).toBe(
      'wa-dialog::part(dialog) { background-color: #28241d; background-image: linear-gradient(var(--wa-color-surface-raised), var(--wa-color-surface-raised)); }',
    );
    // the drawer's own dialog stays see-through: its body is the sheet
    expect(drawn('ha-bottom-sheet')).toBe(
      'wa-drawer::part(body) { background-color: #28241d; background-image: linear-gradient(var(--ha-bottom-sheet-surface-background), var(--ha-bottom-sheet-surface-background)); }',
    );
    // the mode changes: the colour follows
    mark('fluvy-dialog-base', true, '#ffffff');
    expect(drawn('ha-dialog')).toContain('background-color: #ffffff;');
    // a wall under another theme
    theme(false);
    expect(drawn('ha-dialog')).toBe('');
    wall(true);
    expect(drawn('ha-dialog')).toContain('background-color: #ffffff;');
    // a value that is no colour is never put into the sheet, nor is a sheet without one
    mark('fluvy-dialog-base', true, 'red;}*{display:none');
    expect(drawn('ha-dialog')).toBe('');
    mark('fluvy-dialog-base', false);
    expect(drawn('ha-bottom-sheet')).toBe('');
  });

  it('makes a dialog and a bottom sheet see-through over that base where the house asks it, never under the floor (#289)', async () => {
    const { env, classes, theme, mark } = page();
    classes.set('ha-dialog', { elementStyles: [] });
    classes.set('ha-bottom-sheet', { elementStyles: [] });
    running = startShell(env)!;
    await settle();
    const drawn = (tag: string): string =>
      (classes.get(tag)?.elementStyles ?? [])
        .map((sheet) => (sheet as FakeSheet).css)
        .find((css) => css.includes('background-image')) ?? '';
    const solid =
      'wa-dialog::part(dialog) { background-color: #28241d; background-image: linear-gradient(var(--wa-color-surface-raised), var(--wa-color-surface-raised)); }';
    const gate =
      '@supports ((backdrop-filter: none) or (-webkit-backdrop-filter: none)) and (color: color-mix(in srgb, red, red)) {';
    theme(true);
    mark('fluvy-dialog-base', true, '#28241d 75 16');
    // until the glass chunk has landed, the solid base alone
    expect(drawn('ha-dialog')).toBe(solid);
    setSeeThrough(seeThroughSurface);
    mark('fluvy-dialog-base', true, '#28241d');
    mark('fluvy-dialog-base', true, '#28241d 75 16');
    // the solid base first, for a browser that blurs nothing; then the look's colour at 75 % in figures, blurred, the
    // hairline beside the dialog's own shadow, and the secondary words half way to the main ink
    expect(drawn('ha-dialog')).toBe(
      `${solid}\n${gate}\nwa-dialog::part(dialog) { background: rgb(40 36 29 / 75%); -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px); box-shadow: 0 0 0 1px var(--fluvy-edge, var(--fluvy-border)), var(--dialog-box-shadow, var(--wa-shadow-l)); --secondary-text-color: color-mix(in srgb, var(--fluvy-text-secondary) 50%, var(--fluvy-text)); --ha-dialog-header-subtitle-color: var(--secondary-text-color); }\n}`,
    );
    // the bottom sheet: its body, the hairline alone
    expect(drawn('ha-bottom-sheet')).toContain(
      'wa-drawer::part(body) { background: rgb(40 36 29 / 75%); -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px); box-shadow: 0 0 0 1px var(--fluvy-edge, var(--fluvy-border)); --secondary-text-color:',
    );
    // over the floor, its quiet words nearer their own ink; Lite, nothing blurred
    mark('fluvy-dialog-base', true, '#ffffff 90 0');
    expect(drawn('ha-dialog')).toContain(
      'background: rgb(255 255 255 / 90%); -webkit-backdrop-filter: none;',
    );
    expect(drawn('ha-dialog')).toContain('var(--fluvy-text-secondary) 80%');
    // under the floor, or anything that is not figures, stands on the solid base alone
    for (const value of [
      '#28241d 40 16',
      '#28241d 100 16',
      '#28241d 75 16px;}*{display:none',
      '#28241d x y',
    ]) {
      mark('fluvy-dialog-base', true, value);
      expect(drawn('ha-dialog')).toBe(solid);
    }
  });

  it('fills a wall’s way back from a subview on the house’s choice, and only on a wall', async () => {
    const { env, classes, wall, mark } = page();
    classes.set('hui-root', { elementStyles: [] });
    running = startShell(env)!;
    await settle();
    const root = classes.get('hui-root');
    const filled = (id: string): boolean => {
      const spec = SHEETS.find((s) => s.id === id)!;
      return (root?.elementStyles ?? []).some((sheet) => (sheet as FakeSheet).css === spec.css);
    };
    mark(WALL_BACK_ATTRIBUTE, true);
    await settle();
    expect(filled('wall:subview-back')).toBe(false); // not a wall yet
    wall(true);
    await settle();
    expect(filled('wall:subview-back')).toBe(true);
    expect(filled('wall:subview-header')).toBe(false);
    mark(WALL_BACK_ATTRIBUTE, false);
    mark(WALL_HEADER_ATTRIBUTE, true);
    await settle();
    expect(filled('wall:subview-back')).toBe(false);
    expect(filled('wall:subview-header')).toBe(true);
    // its rules hang on a subview alone: a wall's own views keep no header
    for (const id of ['wall:subview-back', 'wall:subview-header'])
      for (const rule of SHEETS.find((s) => s.id === id)!
        .css.split('\n')
        .filter((r) => r.endsWith('{')))
        expect(rule).toMatch(/^:host\(\[fluvy-subview\]\)/);
  });

  it('stands a wall’s view inside the screen’s insets as Home Assistant says them, never the browser’s alone', () => {
    for (const spec of SHEETS.filter((s) => s.id.startsWith('wall:') && s.css.includes('#view'))) {
      expect(spec.css, spec.id).toContain(
        'var(--safe-area-inset-top, env(safe-area-inset-top, 0px))',
      );
      expect(spec.css, spec.id).not.toMatch(/(?<!var\(--safe-area-inset-top, )env\(/);
    }
  });

  it('fills the view tabs’ sheet whatever the theme: its rules hang on our marks alone', async () => {
    const { env, classes, theme } = page();
    classes.set('hui-root', { elementStyles: [] });
    running = startShell(env)!;
    await settle();
    const spec = SHEETS.find((s) => s.id === 'view-tabs')!;
    expect(spec.choice).toBe('always');
    const root = classes.get('hui-root');
    const filled = (): boolean =>
      (root?.elementStyles ?? []).some((sheet) => (sheet as FakeSheet).css === spec.css);
    expect(filled()).toBe(true);
    theme(true);
    expect(filled()).toBe(true);
    theme(false);
    expect(filled()).toBe(true);
    // every rule is scoped to a mark (the tabs, the corner), each of those a browser takes only where it can
    // (`@supports`) or under a finger (`@media`, #170) too: a root without one is Home Assistant's
    for (const line of spec.css.split('\n'))
      for (const rule of line
        .replace(/^@(supports|media) [^{]+\{ (.*) \}$/, '$2')
        .split(/(?<=\}) /))
        expect(rule).toMatch(/^:host\(\[fluvy-(tab|flat|header-page|actions-menu)/);
  });

  it('fills the device size’s sheet whatever the theme: without our variable it zooms nothing', () => {
    const spec = SHEETS.find((s) => s.id === 'device-zoom')!;
    expect(spec.choice).toBe('always');
    // each rule is the variable (absent: 1, the view's own size) or the edit mode's 1, said to what opens from the
    // view as well (a sheet takes the screen's insets in its own pixels, #190)
    for (const rule of spec.css.split('\n'))
      expect(rule).toMatch(/\{ zoom: (var\(--fluvy-zoom, 1\)|1); --fv-zoom: \1; \}$/);
  });

  it('fills a choice’s sheets only while the house makes it, and only with the theme', async () => {
    const { env, classes, theme, mark } = page();
    classes.set('ha-sidebar', { elementStyles: [] });
    running = startShell(env)!;
    await settle();
    const css = (id: string): string => SHEETS.find((s) => s.id === id)!.css;
    const filled = (id: string): boolean =>
      (classes.get('ha-sidebar')?.elementStyles ?? []).some(
        (sheet) => (sheet as FakeSheet).css === css(id),
      );
    theme(true);
    expect(filled('sidebar-logo')).toBe(false);
    mark('fluvy-sidebar-logo', true);
    expect(filled('sidebar-logo')).toBe(true);
    expect(filled('sidebar-flat')).toBe(false);
    mark('fluvy-flat', true);
    expect(filled('sidebar-flat')).toBe(true);
    // another theme takes the sidebar back whatever the choices
    theme(false);
    expect(filled('sidebar-logo')).toBe(false);
    theme(true);
    mark('fluvy-sidebar-logo', false);
    expect(filled('sidebar-logo')).toBe(false);
    expect(filled('sidebar-flat')).toBe(true);
  });

  it('draws a line after each sidebar item the house chose, and again when the list changes', async () => {
    const { env, classes, theme, mark } = page();
    classes.set('ha-sidebar', { elementStyles: [] });
    running = startShell(env)!;
    await settle();
    /** The sidebar's separators as drawn now: the one sheet that grows an item's margin for its line. */
    const lines = (): string =>
      (classes.get('ha-sidebar')?.elementStyles ?? [])
        .map((sheet) => (sheet as FakeSheet).css)
        .find((css) => css.includes('margin-block-end: 21px')) ?? '';
    theme(true);
    expect(lines()).toBe('');
    mark('fluvy-sidebar-separators', true, 'fluvy-home');
    expect(lines()).toContain(':is(#sidebar-panel-fluvy-home)::after');
    // the line hangs below its item, which Home Assistant 2026.12 clips (`overflow: clip`): let out downward alone
    expect(lines()).toContain(
      ':is(#sidebar-panel-fluvy-home) { margin-block-end: 21px; overflow-y: visible; }',
    );
    expect(lines()).not.toContain('overflow-x');
    // the same attribute, another list: the sheet follows its value
    mark('fluvy-sidebar-separators', true, 'fluvy-home lovelace');
    expect(lines()).toContain(':is(#sidebar-panel-fluvy-home, #sidebar-panel-lovelace)::after');
    // another theme takes the sidebar back
    theme(false);
    expect(lines()).toBe('');
    theme(true);
    mark('fluvy-sidebar-separators', false);
    expect(lines()).toBe('');
    // a value that is no url path is never put into a selector: alone it draws nothing, beside one it is left out
    mark('fluvy-sidebar-separators', true, '}*{display:none} #x');
    expect(lines()).toBe('');
    mark('fluvy-sidebar-separators', true, 'history a,b:not(*)');
    expect(lines()).toContain(':is(#sidebar-panel-history)::after');
    expect(lines()).not.toContain('not(');
  });

  it('draws Home Assistant’s fields in the face the house chose, and leaves them to Home Assistant for its own', async () => {
    const { env, classes, theme, mark } = page();
    running = startShell(env)!;
    await settle();
    const sheets = (): string[] =>
      classes
        .get('ha-input')!
        .elementStyles.slice(1)
        .map((sheet) => (sheet as FakeSheet).css);
    theme(true);
    // its hint and search box, and no face before the look says one (it does before the shell starts)
    expect(sheets()).toEqual([SHEETS.find((s) => s.id === 'input')!.css, '']);
    mark('fluvy-fields', true, 'soft');
    expect(sheets()[1]).toBe(FACE_SHEETS['ha-input'](FIELD_FACES.soft));
    mark('fluvy-fields', true, 'outline');
    expect(sheets()[1]).toBe(FACE_SHEETS['ha-input'](FIELD_FACES.outline));
    // Home Assistant's own: the face sheet empty, the hint and the search box as they were
    mark('fluvy-fields', true, 'ha');
    expect(sheets()).toEqual([SHEETS.find((s) => s.id === 'input')!.css, '']);
    // another theme takes them all back, whatever the face
    mark('fluvy-fields', true, 'filled');
    expect(sheets()[1]).toBe(FACE_SHEETS['ha-input'](FIELD_FACES.filled));
    theme(false);
    expect(sheets()).toEqual(['', '']);
  });

  it('fills the sheets when the theme arrives and empties them when it leaves', async () => {
    const { env, document, classes, theme } = page();
    running = startShell(env)!;
    await settle();
    theme(true);
    const pageSheet = documentSheet(document, 'page');
    const inputSheet = classes.get('ha-input')!.elementStyles[1] as FakeSheet;
    expect(pageSheet.css).toBe(SHEETS.find((s) => s.id === 'page')!.css);
    expect(inputSheet.css).toBe(SHEETS.find((s) => s.id === 'input')!.css);
    theme(false);
    expect(pageSheet.css).toBe('');
    expect(inputSheet.css).toBe('');
  });

  it('also fills them while the look engine covers the whole app, without any theme', async () => {
    const { env, document, look } = page();
    running = startShell(env)!;
    await settle();
    look(true);
    const pageSheet = documentSheet(document, 'page');
    expect(pageSheet.css).toBe(SHEETS.find((s) => s.id === 'page')!.css);
    expect(running.report().active).toBe(true);
    look(false);
    expect(pageSheet.css).toBe('');
  });

  it('reports what it styles and whether Home Assistant still draws the probed parts', async () => {
    const { env, theme } = page();
    running = startShell(env)!;
    await settle();
    theme(true);
    expect(running.report().active).toBe(true);
    expect(sheetOf(running, 'input')).toMatchObject({ attached: true, instances: 1, probe: true });
    expect(sheetOf(running, 'frame')).toMatchObject({ attached: true, instances: 1, probe: false }); // no home-assistant-main in this page
    expect(sheetOf(running, 'sidebar')).toMatchObject({
      attached: false,
      instances: 0,
      probe: null,
    }); // not defined here
    // and, asked, the dialogs open on the page (#242): none here
    await expect(running.dialogs()).resolves.toMatchObject({ open: [], wall: false });
  });

  it('starts once, and stop() empties the sheets and lets go of the observer', async () => {
    const { env, document, theme, isDisconnected } = page();
    running = startShell(env)!;
    expect(startShell(env)).toBe(running);
    await settle();
    theme(true);
    running.stop();
    expect(documentSheet(document, 'page').css).toBe('');
    expect(isDisconnected()).toBe(true);
    running = startShell(env)!;
    expect(running).toBeDefined();
  });
});
