// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { baseStyles } from '@fluvy/ui';
import { LookEngine } from '../look/engine.js';
import {
  HOUSE_DEFAULTS,
  PERSONAL_DEFAULTS,
  resolveSettings,
  type EffectiveSettings,
} from '../settings/index.js';

/** Whether the looks say no dialogs' colour: a look that stops saying it takes its mark off <html>. */
let unsaid = false;
vi.mock('../look/css.js', async (actual) => {
  const css = await actual<typeof import('../look/css.js')>();
  return {
    ...css,
    declarationsOf: (...args: Parameters<typeof css.declarationsOf>) =>
      css
        .declarationsOf(...args)
        .filter(([name]) => !unsaid || name !== '--ha-dialog-surface-background'),
  };
});

const settings = (patch: Partial<EffectiveSettings>): EffectiveSettings => ({
  ...resolveSettings(HOUSE_DEFAULTS, PERSONAL_DEFAULTS),
  ...patch,
});

function engine() {
  const stored = new Map<string, string>();
  const storage = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
  } as Storage;
  document.adoptedStyleSheets = [];
  document.documentElement.removeAttribute('fluvy-look');
  const look = new LookEngine(document, () => new CSSStyleSheet(), storage);
  const page = () => document.adoptedStyleSheets.at(-1) as CSSStyleSheet;
  const text = (sheet: CSSStyleSheet) => [...sheet.cssRules].map((rule) => rule.cssText).join('');
  return { look, page, text, stored };
}

describe('the look engine', () => {
  it('updates both grid gaps in both modes and restores the theme default', () => {
    const { look, text, page } = engine();
    for (const gap of [8, 12, 20, 16] as const) {
      look.apply(
        settings({ scope: 'everywhere', cards: { ...HOUSE_DEFAULTS.cards, gridGap: gap } }),
        false,
      );
      for (const sheet of [page(), look.themedSheet()]) {
        for (const axis of ['row', 'column'])
          expect(text(sheet)).toContain(`--ha-section-grid-${axis}-gap: ${gap}px`);
      }
    }
  });

  it('covers the whole app in the everywhere scope, winning over an inline theme', () => {
    const { look, page, text, stored } = engine();
    look.apply(
      settings({ look: { palette: 'volt', shape: 'round', pills: 'round' }, scope: 'everywhere' }),
      false,
    );
    const css = text(page());
    expect(css).toContain(':root');
    expect(css).toMatch(/--primary-color: ?#5a6ff0 ?!important/);
    expect(css).toMatch(/--fluvy-radius-card: ?28px ?!important/);
    expect(document.documentElement.hasAttribute('fluvy-look')).toBe(true);
    expect(text(look.panelSheet)).toBe('');
    // the loader's cache for the next page load
    expect(JSON.parse(stored.get('fluvy:look') ?? '{}').css).toContain(
      '--primary-color:#5a6ff0 !important',
    );
  });

  it('dresses only the marked dashboards in the dashboards scope', () => {
    const { look, page, text } = engine();
    look.apply(
      settings({ look: { palette: 'blaze', shape: 'soft', pills: 'round' }, scope: 'dashboards' }),
      false,
    );
    expect(text(page())).toBe('');
    expect(document.documentElement.hasAttribute('fluvy-look')).toBe(false);
    expect(text(look.panelSheet)).toContain(':host([fluvy-look])');
    expect(text(look.panelSheet)).not.toContain('!important');
  });

  it('dresses the elements Home Assistant themed with Fluvy in the look, in either scope, and follows it', () => {
    const { look, text } = engine();
    const volt = { palette: 'volt', shape: 'soft', pills: 'round' } as const;
    look.apply(settings({ look: volt, scope: 'dashboards' }), false);
    const sheet = look.themedSheet();
    expect(look.themedSheet()).toBe(sheet);
    const light = text(sheet);
    expect(light).toContain('[fluvy-themed]');
    expect(light).toMatch(/--primary-color: ?#5a6ff0 ?!important/);
    expect(light).toMatch(/--fluvy-palette: ?volt ?!important/);
    look.apply(settings({ look: volt, scope: 'everywhere' }), false);
    expect(text(sheet)).toBe(light);
    // the mode and the palette, as the page around them
    look.apply(settings({ look: volt, scope: 'everywhere' }), true);
    expect(text(sheet)).not.toBe(light);
    look.apply(settings({ look: { ...volt, palette: 'mint' }, scope: 'everywhere' }), true);
    expect(text(sheet)).toMatch(/--fluvy-palette: ?mint ?!important/);
  });

  it('dresses an element in Fluvy Light or Fluvy Dark in the mode it holds to, but where a wall holds the page’s (#174)', () => {
    const { look } = engine();
    const volt = settings({ look: { palette: 'volt', shape: 'soft', pills: 'round' } });
    const sheet = look.themedSheet();
    /** Each rule of the sheet by what it selects (the marked elements' tree's half), its declarations. */
    const rules = (): Record<string, string> =>
      Object.fromEntries(
        [...sheet.cssRules].map((rule) => [
          (rule as CSSStyleRule).selectorText.split(',').at(-1)?.trim(),
          (rule as CSSStyleRule).style.cssText,
        ]),
      );
    look.apply(volt, true);
    const dark = rules()['[fluvy-themed]'];
    look.apply(volt, false);
    const light = rules();
    expect(Object.keys(light)).toEqual(['[fluvy-themed]', '[fluvy-themed="dark"]']);
    expect(light['[fluvy-themed="dark"]']).toBe(dark);
    look.apply(volt, true);
    expect(rules()['[fluvy-themed="light"]']).toBe(light['[fluvy-themed]']);
    // a wall's mode holds every element: Fluvy Light at night is dark there
    look.apply(volt, true, true);
    expect(Object.keys(rules())).toEqual(['[fluvy-themed]']);
  });

  it('says the dialogs’ plain colour on <html> in the look and the mode, in either scope (#242)', () => {
    const { look } = engine();
    const linen = { palette: 'linen', shape: 'soft', pills: 'round' } as const;
    const base = (): string | null => document.documentElement.getAttribute('fluvy-dialog-base');
    look.apply(settings({ look: linen, scope: 'dashboards' }), false);
    // the theme file's own surface for Linen, light then dark (the lifted card)
    expect(base()).toBe('#ffffff');
    look.apply(settings({ look: linen, scope: 'everywhere' }), true);
    expect(base()).toBe('#28241d');
    // another palette, its own
    look.apply(settings({ look: { ...linen, palette: 'volt' }, scope: 'dashboards' }), true);
    expect(base()).toMatch(/^#[0-9a-f]{6}$/);
    expect(base()).not.toBe('#28241d');
    // a panel frame the look reaches is told it too
    const frame = document.implementation.createHTMLDocument('frame');
    look.addDocument(frame, new CSSStyleSheet());
    expect(frame.documentElement.getAttribute('fluvy-dialog-base')).toBe(base());
    // a look that says none takes the mark off, the shell then painting nothing under the dialogs
    unsaid = true;
    look.apply(settings({ look: linen, scope: 'dashboards' }), true);
    unsaid = false;
    expect(base()).toBeNull();
  });

  it('makes the dialogs and the sheets see-through where the house asks it, the look covers the app and its cards are (#289)', async () => {
    const { look, page, text, stored } = engine();
    const linen = { palette: 'linen', shape: 'soft', pills: 'round' } as const;
    const base = (): string | null => document.documentElement.getAttribute('fluvy-dialog-base');
    const glassy = (patch: Partial<EffectiveSettings> = {}): EffectiveSettings =>
      settings({
        look: linen,
        scope: 'everywhere',
        seeThroughDialogs: true,
        cards: { ...HOUSE_DEFAULTS.cards, opacity: 60 },
        ...patch,
      });
    // cards at 60 %: the dialogs at the floor, 75 %, blurred as the cards are, said once what draws them has landed
    // (solid until then); the sheets read both on the root at once
    look.apply(glassy(), true);
    expect(base()).toBe('#28241d');
    await vi.waitFor(() => expect(base()).toBe('#28241d 75 16'));
    expect(text(page())).toMatch(/--fv-dialog-glass: ?75%;/);
    expect(text(page())).toMatch(/--fv-dialog-blur: ?blur\(16px\);/);
    expect(JSON.parse(stored.get('fluvy:look') ?? '{}').css).toContain('--fv-dialog-glass:75%');
    // over the floor, the cards' own opacity; in light, the light surface
    look.apply(glassy({ cards: { ...HOUSE_DEFAULTS.cards, opacity: 90 } }), false);
    expect(base()).toBe('#ffffff 90 16');
    // a device that draws Lite blurs nothing behind them
    look.apply(glassy(), false, false, true);
    expect(base()).toBe('#ffffff 75 0');
    expect(text(page())).toMatch(/--fv-dialog-glass: ?75%/);
    expect(text(page())).not.toContain('--fv-dialog-blur');
    // solid as before: the house's switch off, solid cards, or a look on the dashboards alone
    for (const patch of [
      { seeThroughDialogs: false },
      { cards: HOUSE_DEFAULTS.cards },
      { scope: 'dashboards' as const },
    ]) {
      look.apply(glassy(patch), true);
      expect(base()).toBe('#28241d');
      expect(text(page())).not.toContain('--fv-dialog');
    }
  });

  it('follows the mode, and does nothing again for the same look', () => {
    const { look, page, text } = engine();
    const volt = settings({
      look: { palette: 'volt', shape: 'soft', pills: 'round' },
      scope: 'everywhere',
    });
    look.apply(volt, false);
    const light = text(page());
    look.apply(volt, true);
    const dark = text(page());
    expect(dark).not.toBe(light);
    const sheet = page();
    look.apply(volt, true);
    expect(page()).toBe(sheet);
    expect(text(page())).toBe(dark);
  });

  it("turns the cards' own tokens into the look, both modes, never with the sentinel", () => {
    const { look } = engine();
    look.apply(
      settings({ look: { palette: 'noir', shape: 'crisp', pills: 'round' }, scope: 'dashboards' }),
      false,
    );
    const fallback = [...(baseStyles[0]?.styleSheet?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('');
    expect(fallback).toContain(':host([no-theme])');
    expect(fallback).toContain(':host([no-theme][dark])');
    expect(fallback).toMatch(/--fluvy-radius-card: ?14px/);
    expect(fallback).not.toContain('--fluvy-theme');
    expect(fallback).not.toContain('--primary-color');
  });

  it('brings Home Assistant’s chrome up to date only on a page that wears Fluvy', () => {
    const { look } = engine();
    const meta = Object.assign(document.createElement('meta'), {
      name: 'theme-color',
      content: '#03a9f4',
    });
    document.head.append(meta);
    const fireMessage = vi.fn();
    document.body.append(
      Object.assign(document.createElement('home-assistant'), {
        hass: { auth: { external: { fireMessage } } },
      }),
    );
    document.documentElement.removeAttribute('style');
    document.documentElement.style.setProperty('--app-theme-color', '#101010');
    document.documentElement.style.setProperty('--primary-background-color', '#fafafa');
    // another theme, a dashboard that does not wear the look: Home Assistant's chrome, as its theme left it
    look.apply(settings({ scope: 'dashboards' }), false);
    expect(meta.content).toBe('#03a9f4');
    expect(document.documentElement.style.backgroundColor).toBe('');
    expect(fireMessage).not.toHaveBeenCalled();
    // the look covers the whole app
    look.apply(settings({ scope: 'everywhere' }), false);
    expect(meta.content).not.toBe('#03a9f4');
    expect(document.documentElement.style.backgroundColor).not.toBe('');
    expect(fireMessage).toHaveBeenCalledWith({ type: 'theme-update' });
    meta.remove();
    document.body.replaceChildren();
    document.documentElement.removeAttribute('style');
  });

  it('gives Home Assistant’s chrome back on the apply that takes Fluvy off the page, then leaves it', () => {
    const { look } = engine();
    const meta = Object.assign(document.createElement('meta'), {
      name: 'theme-color',
      content: '#03a9f4',
    });
    document.head.append(meta);
    const fireMessage = vi.fn();
    document.body.append(
      Object.assign(document.createElement('home-assistant'), {
        hass: { auth: { external: { fireMessage } } },
      }),
    );
    const style = document.documentElement.style;
    document.documentElement.removeAttribute('style');
    look.apply(settings({ scope: 'everywhere' }), false);
    const ours = { background: style.backgroundColor, color: meta.content };
    // Home Assistant applies another theme and writes the chrome while the look's sheet is still on: ours
    style.setProperty('--app-theme-color', '#ff9800');
    style.setProperty('--primary-background-color', '#fafafa');
    style.backgroundColor = ours.background;
    look.apply(settings({ scope: 'dashboards' }), false);
    expect(meta.content).toBe('#ff9800');
    expect(style.backgroundColor).not.toBe(ours.background);
    expect(style.backgroundColor).not.toBe('');
    expect(fireMessage).toHaveBeenCalledTimes(2);
    // Home Assistant's own theme names no colour for the bar: its first one, as Home Assistant falls back to
    look.apply(settings({ scope: 'everywhere' }), false);
    meta.setAttribute('default-content', '#03a9f4');
    document.documentElement.removeAttribute('style');
    look.apply(settings({ scope: 'dashboards' }), false);
    expect(meta.content).toBe('#03a9f4');
    expect(style.backgroundColor).toBe('');
    // off the page, the chrome stays Home Assistant's
    const calls = fireMessage.mock.calls.length;
    meta.content = '#123456';
    look.apply(settings({ scope: 'dashboards' }), true);
    expect(meta.content).toBe('#123456');
    expect(fireMessage).toHaveBeenCalledTimes(calls);
    meta.remove();
    document.body.replaceChildren();
    document.documentElement.removeAttribute('style');
  });
});
