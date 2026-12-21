import {
  declarationsCss,
  statusesKey,
  THEME_SENTINEL,
  type CssDeclaration,
  type PaletteMode,
  type StatusColours,
} from '@fluvy/tokens/runtime';
import { setFallbackTokens } from '@fluvy/ui';
import type { CardSurface, EffectiveSettings } from '../settings/schema.js';
import { ORIGINAL_ICONS } from '../shell/css/chrome.js';
import { setSeeThrough } from '../shell/css/dialogs.js';
import { inUse } from '../shell/patches.js';
import { declarationsOf, lookKey, type Look } from './css.js';
import {
  DIALOG_BASE_ATTRIBUTE,
  FIELDS_ATTRIBUTE,
  PAGE_ATTRIBUTE,
  PANEL_ATTRIBUTE,
} from './attributes.js';
import { themedRule } from './themed.js';

/** The last page rule, for the loader to apply before the app renders (the websocket answers later). */
export const EARLY_KEY = 'fluvy:look';

/**
 * The least opacity of a see-through dialog or sheet (#289): from 75 % up, its quiet words taken towards its main ink
 * as a see-through card's are, every palette's main ink keeps 7:1 and its secondary 4.5:1 in both modes, over the
 * brightest and the darkest of a photograph under the dialog's scrim, blurred or not (`design/language.md`).
 */
export const DIALOG_FLOOR = 75;
/** What shows through a see-through dialog is blurred as it is behind a see-through card (`ui/styles/glass.css`). */
const DIALOG_BLUR = 16;

/**
 * How see-through Home Assistant's dialogs and Fluvy's sheets are where the house makes them so (1.27, #289), the look
 * covering the app and its cards see-through: the cards' opacity, never under the floor, and the blur behind them in
 * pixels, none on a device that draws Lite (#165): `75 16`, `75 0`; '' where they are solid.
 */
export function dialogGlass(
  settings: Pick<EffectiveSettings, 'scope' | 'seeThroughDialogs'> & {
    readonly cards: Pick<CardSurface, 'opacity'>;
  },
  lite: boolean,
): string {
  const { opacity } = settings.cards;
  return settings.seeThroughDialogs && settings.scope === 'everywhere' && opacity < 100
    ? `${Math.max(opacity, DIALOG_FLOOR)} ${lite ? 0 : DIALOG_BLUR}`
    : '';
}

/** What Fluvy's own sheets read of it on the page's root (`cards/src/shared/sheet-insets.ts`): its opacity, its blur. */
export function sheetGlass(glass: string): string {
  const [opacity, blur] = glass.split(' ');
  return `--fv-dialog-glass:${opacity}%;${blur === '0' ? '' : `--fv-dialog-blur:blur(${blur}px);`}`;
}

/**
 * A look as the cards' own tokens, used where no look reaches them (`:host([no-theme])`): both of its modes, in the
 * house's status colours, and never the sentinel, so a card can still tell that no look is on.
 */
export function fallbackCss(look: Look, statuses?: StatusColours): string {
  const ours = (mode: PaletteMode): readonly CssDeclaration[] =>
    declarationsOf(look, mode, statuses).filter(
      ([name]) => name.startsWith('--fluvy-') && name !== THEME_SENTINEL,
    );
  return `:host([no-theme]){${declarationsCss(ours('light'))}}:host([no-theme][dark]){${declarationsCss(ours('dark'))}}`;
}

export interface EarlyLook {
  readonly mode: PaletteMode;
  readonly css: string;
}

interface Target {
  readonly document: Document;
  readonly sheet: CSSStyleSheet;
}

/** Home Assistant's app, where it keeps its connection to the companion apps. */
interface HassElement extends Element {
  hass?: { auth?: { external?: { fireMessage(message: { type: string }): void } } };
}

/**
 * Puts a look where the settings say, in the mode Home Assistant is in:
 * - `everywhere`: one sheet adopted by the document (and by every same-origin panel frame, HACS),
 *   `:root { … !important }` — it wins over whatever theme the profile applies inline, without touching
 *   the profile; `<html fluvy-look>` tells the shell to style Home Assistant's pages;
 * - `dashboards`: the same declarations on `ha-panel-lovelace` hosts that wear the look (`panels.ts`);
 * - in either scope, on the elements Home Assistant themed with a theme of fluvy's (a view, a section, a card's
 *   `theme:`), over the theme file's colours it wrote on them, in the mode Fluvy Light or Fluvy Dark holds to
 *   (`themed.ts`);
 * - always: the cards' token fallback becomes this look, so a fluvy card anywhere else follows it; and `<html>` says
 *   the plain colour of Home Assistant's dialogs in it (`DIALOG_BASE_ATTRIBUTE`), which the shell paints under their
 *   surface (#242) — followed, where the house makes them see-through (#289), by their opacity and their blur once the
 *   glass chunk that draws them has landed; Fluvy's own sheets read both on the page's root (`sheetGlass`).
 * Then, as Home Assistant does after it applies a theme, the page background, the browser's theme colour
 * and the companion app (status bar) are brought up to date — while Fluvy is in use on the page, and once more
 * when Fluvy leaves it.
 */
export class LookEngine {
  private readonly targets: Target[] = [];
  /** Pushed into `ha-panel-lovelace`'s styles by the starter. */
  readonly panelSheet: CSSStyleSheet;
  /** The look on the elements Home Assistant themed with a theme of fluvy's: made when the first is marked. */
  private themed: CSSStyleSheet | undefined;
  /** Its rules for the look applied last, written when it is made. */
  private themedCss = (): string => '';
  private applied = '';
  private fallback = '';
  private pageCss = '';
  /** Whether the last apply left Fluvy in use on the page, its chrome then synced. */
  private chromed = false;
  /** The places where the house keeps Home Assistant's own icons, as every document is told them ('' none). */
  private kept = '';
  /** The face Home Assistant's fields wear, as every document is told it ('' before the settings say one). */
  private fields = '';
  /** The dialogs' plain colour in the look and mode applied last, as every document is told it ('' none yet). */
  private base = '';
  /**
   * Where the house makes the dialogs see-through, their opacity and their blur (`dialogGlass`), told after that colour
   * once the glass chunk that draws them has landed (`landed`).
   */
  private glass = '';
  private landed = false;

  /** `early`: the sheet the loader applied from this browser's cache before the build arrived, taken over as is. */
  constructor(
    private readonly doc: Document,
    private readonly createSheet: () => CSSStyleSheet,
    private readonly storage: Storage | undefined,
    early?: CSSStyleSheet,
  ) {
    this.panelSheet = createSheet();
    if (early) this.targets.push({ document: doc, sheet: early });
    else this.addDocument(doc, createSheet());
  }

  /** A document the look must reach (the page, a panel frame); its sheet is made by its own window. */
  addDocument(document: Document, sheet: CSSStyleSheet): void {
    this.targets.push({ document, sheet });
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    sheet.replaceSync(this.pageCss);
    document.documentElement.toggleAttribute(PAGE_ATTRIBUTE, this.pageCss !== '');
    this.say(document);
  }

  /**
   * The places where the house keeps Home Assistant's own icons (`sidebar`, `settings`, '' none), said on every
   * document the look reaches: a panel frame's shell reads its own, and a frame's icons are its page's (Settings').
   */
  keepIcons(places: string): void {
    this.kept = places;
    for (const { document } of this.targets) this.say(document);
  }

  /** The face of Home Assistant's fields the house chose, told every document the look reaches (its shell draws it). */
  wearFields(face: string): void {
    this.fields = face;
    for (const { document } of this.targets) this.say(document);
  }

  /**
   * What every document the look reaches is told on its `<html>`: the icons the house keeps, the fields' face, the
   * dialogs' colour.
   */
  private say(document: Document): void {
    const root = document.documentElement;
    if (this.kept) root.setAttribute(ORIGINAL_ICONS, this.kept);
    else root.removeAttribute(ORIGINAL_ICONS);
    if (this.fields) root.setAttribute(FIELDS_ATTRIBUTE, this.fields);
    if (this.base)
      root.setAttribute(
        DIALOG_BASE_ATTRIBUTE,
        this.landed && this.glass ? `${this.base} ${this.glass}` : this.base,
      );
    else root.removeAttribute(DIALOG_BASE_ATTRIBUTE);
  }

  /**
   * Applies the look; true when anything changed (the cards then look for the theme again). `held`: the page's mode is
   * held (a wall's), and an element in Fluvy Light or Fluvy Dark follows it too. `lite`: this device draws Lite, and
   * nothing is blurred behind a see-through dialog.
   */
  apply(settings: EffectiveSettings, dark: boolean, held = false, lite = false): boolean {
    const mode: PaletteMode = dark ? 'dark' : 'light';
    const { look, scope, statuses } = settings;
    const glass = dialogGlass(settings, lite);
    const gap = settings.cards.gridGap ?? 16;
    const key = `${gap}|${lookKey(look)}${statusesKey(statuses)}|${scope}|${mode}|${held}|${glass}`;
    if (key === this.applied) return false;
    this.applied = key;

    const forMode = (mode: PaletteMode): readonly CssDeclaration[] => {
      const base = declarationsOf(look, mode, statuses);
      return gap === 16
        ? base
        : base.map(([name, value]): CssDeclaration => [
            name,
            name === '--ha-section-grid-row-gap' || name === '--ha-section-grid-column-gap'
              ? `${gap}px`
              : value,
          ]);
    };
    const declarations = forMode(mode);
    this.base = declarations.find(([name]) => name === '--ha-dialog-surface-background')?.[1] ?? '';
    // see-through, the plain colour goes on with the opacity and the blur once what draws them has landed; a chunk
    // that cannot land leaves the dialogs solid
    this.glass = glass;
    if (glass && !this.landed)
      void import('./glass.js').then(
        ({ seeThroughSurface }) => {
          setSeeThrough(seeThroughSurface);
          this.landed = true;
          for (const { document } of this.targets) this.say(document);
        },
        () => undefined,
      );
    const everywhere = scope === 'everywhere';
    this.pageCss = everywhere
      ? `:root{${declarationsCss(declarations, true)}${glass && sheetGlass(glass)}}`
      : '';
    this.targets.splice(
      0,
      this.targets.length,
      ...this.targets.filter(({ document }) => document.defaultView !== null),
    );
    for (const { document, sheet } of this.targets) {
      sheet.replaceSync(this.pageCss);
      document.documentElement.toggleAttribute(PAGE_ATTRIBUTE, everywhere);
      this.say(document);
    }
    this.panelSheet.replaceSync(
      everywhere ? '' : `:host([${PANEL_ATTRIBUTE}]){${declarationsCss(declarations)}}`,
    );
    const other: PaletteMode = dark ? 'light' : 'dark';
    this.themedCss = () =>
      themedRule([mode, declarations], held ? undefined : [other, forMode(other)]);
    this.themed?.replaceSync(this.themedCss());
    this.applyFallback(look, statuses);
    // on a page that does not wear Fluvy, the chrome is Home Assistant's, as its theme left it; on the apply that takes
    // Fluvy off, once more: Home Assistant read it while our sheet was still on, and the page now computes its theme's
    const using = inUse(this.doc);
    if (using || this.chromed) this.syncChrome();
    this.chromed = using;
    this.remember(mode);
    return true;
  }

  /**
   * The look's sheet for the elements Home Assistant themed with a theme of fluvy's (`themed.ts`): in the page's mode,
   * or in the one Fluvy Light or Fluvy Dark holds to.
   */
  themedSheet(): CSSStyleSheet {
    if (!this.themed) {
      this.themed = this.createSheet();
      this.themed.replaceSync(this.themedCss());
    }
    return this.themed;
  }

  /** The cards' own tokens (used where no look reaches them) become this look's. */
  private applyFallback(look: Look, statuses: StatusColours): void {
    const key = lookKey(look) + statusesKey(statuses);
    if (key === this.fallback) return;
    this.fallback = key;
    setFallbackTokens(fallbackCss(look, statuses));
  }

  /**
   * What Home Assistant does once a theme is on (`_applyTheme`), as it does it: the page background, the browser's theme
   * colour (its own first one where the page names none), the companion app.
   */
  private syncChrome(): void {
    const root = this.doc.documentElement;
    const computed = getComputedStyle(root);
    root.style.backgroundColor = computed.getPropertyValue('--primary-background-color');
    const meta = this.doc.querySelector('meta[name=theme-color]');
    const color =
      computed.getPropertyValue('--app-theme-color').trim() ||
      meta?.getAttribute('default-content');
    if (meta && color) meta.setAttribute('content', color);
    (
      this.doc.querySelector('home-assistant') as HassElement | null
    )?.hass?.auth?.external?.fireMessage({
      type: 'theme-update',
    });
  }

  private remember(mode: PaletteMode): void {
    try {
      const early: EarlyLook = { mode, css: this.pageCss };
      this.storage?.setItem(EARLY_KEY, JSON.stringify(early));
    } catch {
      // no storage: the next load waits for the settings
    }
  }
}
