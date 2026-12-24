import {
  actionRuns,
  failedToLoad,
  FluvyCard,
  isEntityId,
  pagesWords,
  shownIn,
  wornFrom,
  type ActionConfig,
  type EntityName,
  type EntityView,
  type FluvyCardConfig,
  type HomeAssistant,
  type LovelaceCardConfig,
  type LovelaceConfigForm,
} from '@fluvy/core';
import { baseStyles, fitPillsSoon, pressCover } from '@fluvy/ui';
import { css, nothing, type CSSResultGroup, type PropertyValues, type TemplateResult } from 'lit';
import type { HeadFit, ShowIcon } from '../energy/head.js';
import { loadChartEngine } from './chart-load.js';
import { COMMON_ALIASES, normaliseConfig, type AliasSpec, type KnownKeys } from './config.js';
import { putRulersAway } from './fit.js';
import { FontsSettled } from './fonts.js';
import { headless, headLines, hidesName, plainHead } from './head-lines.js';
import { listedRows, type HeadNameLines } from './heights.js';
import type { DevicePart } from './buttons.js';
import { ordersParts, takesParts } from './parts.js';
import type { EditorChoices, EditorDefaults, RowsListSpec } from './rows-editor.js';
import { readFigure, type Own, type OwnHost } from './own-values.js';
import { ownLine, type OwnLine } from './secondary.js';
import { isTemplate, TemplateTexts } from './templates.js';
import type { Band, Thresholds } from './thresholds.js';

/**
 * What a card with a head honours of its circle: whether it shows (`HeadFit` reads it through `Card.showIcon`), and
 * what it answers (#179) — none of it until one is set, the circle then a button of its own; its name in two lines
 * where one would cut it (`name_lines: 2`, #191; `Card.nameLines`), the head a line taller; and, on a card whose head
 * carries a badge of its own (a state, a count), whether it shows (`show_badge`, #203; `Card.showBadge`).
 */
export interface HeadConfig {
  show_icon?: ShowIcon;
  name_lines?: HeadNameLines;
  show_badge?: boolean;
  icon_tap_action?: ActionConfig;
  icon_hold_action?: ActionConfig;
  icon_double_tap_action?: ActionConfig;
}

/** The base card's fields every editor may show; a card names the ones it honours. */
export type BaseKey = KnownKeys<FluvyCardConfig & HeadConfig>;

/**
 * What a card that draws no surface wears (a greeting, a heading): its words stand on the page, so they take the ink
 * the page's background asks for (1.19, #155: the light ink on a deep colour, `--fluvy-page-ink`), else the look's.
 */
export const onPageStyles = css`
  :host {
    --fv-page-text: var(--fluvy-text);
    --fv-page-text-secondary: var(--fluvy-text-secondary);
  }
  :host > * {
    --fluvy-text: var(--fluvy-page-ink, var(--fv-page-text));
    --fluvy-text-secondary: var(--fluvy-page-ink-2, var(--fv-page-text-secondary));
    color: var(--fluvy-text);
  }
`;

/** What a card answers (#179): a tap, a still press, two taps. */
export const ACTIONS_BASE: readonly BaseKey[] = ['tap_action', 'hold_action', 'double_tap_action'];

/** What a card's circle answers besides, where it has one (#179). */
export const ICON_ACTIONS_BASE: readonly BaseKey[] = [
  'icon_tap_action',
  'icon_hold_action',
  'icon_double_tap_action',
];

/** What a card of one entity honours of the base: the entity, its name and icon, its actions, its tone and colour. */
export const ENTITY_BASE: readonly BaseKey[] = [
  'entity',
  'name',
  'icon',
  ...ACTIONS_BASE,
  'tone',
  'color',
  'card_color',
  'card_opacity',
  'card_border',
  'card_blur',
  'stretch',
  'exact_colors',
  'unavailable',
];

/** The same for a card of one entity with a head: whether its circle shows too, and what it answers. */
export const HEAD_BASE: readonly BaseKey[] = [
  ...ENTITY_BASE,
  'show_icon',
  'name_lines',
  ...ICON_ACTIONS_BASE,
];

/** The same for a card whose head carries a badge of its own (a state, a count): whether it shows (#203). */
export const BADGE_BASE: readonly BaseKey[] = [...HEAD_BASE, 'show_badge'];

/** What a card with a slider honours of the base besides (1.18, #144): the style its sliders are drawn in, and the words under a bar or a liquid. */
export const SLIDER_BASE: readonly BaseKey[] = ['slider_style', 'slider_words'];

/** What a surface answers: its tap (waiting for a second where a double tap is set) and its hold, each where it runs. */
export interface Press {
  readonly onTap?: (() => void) | undefined;
  readonly onHold?: (() => void) | undefined;
}

/** What a head's circle answers of its own (#179), each where it can run, and what a reader hears for it. */
export interface IconActions {
  readonly onIconTap?: (() => void) | undefined;
  readonly onIconHold?: (() => void) | undefined;
  readonly iconLabel: (name: string) => string;
}

/**
 * A head's actions (`head()`'s): the card's tap and hold, its circle's, each where it can run, and `label`; and whether
 * the head is left with nothing in it (`hidden`, #259: `Card.headless`), none drawn.
 */
export interface HeadActions extends Press, Partial<IconActions> {
  readonly label?: string | undefined;
  readonly hidden?: boolean;
}

/** What a tap and a hold run where nothing else is said: the details. */
export const MORE_INFO: ActionConfig = { action: 'more-info' };

/**
 * What reads a card's thresholds (`thresholds.ts`, 1.22, #204), once the first card that names one has fetched it; one
 * that cannot be fetched leaves every reading in its card's own colours.
 */
let reader: typeof import('./thresholds.js') | undefined;
const readerChunk = wornFrom(
  () => import('./thresholds.js'),
  (module) => {
    reader = module;
  },
);

/**
 * What draws a round's gauge (1.26, #257: `round-gauge.ts`), fetched through the rounds' own module by the first card
 * whose config names one; over once it has landed or failed, as the reader's is.
 */
const gaugesChunk = wornFrom(
  () => import('./rounds.js').then((rounds) => rounds.gaugesLanding()),
  () => undefined,
);

/** A round's gauges (#257, `round-gauge.ts`): what a round names for the gauges' chunk to draw. */
const GAUGES: ReadonlySet<unknown> = new Set(['arc', 'zero', 'sector', 'fill']);

/**
 * Whether a config names a round's gauge: an item of one of its lists (a Rounds card's, a room's quick actions, a
 * thermostat's rounds), or of a list of one of those (a room of the Rooms card's); never a key of the config itself
 * (the Gauge card's own `gauge`).
 */
export const namesGauge = (config: object | undefined, depth = 2): boolean =>
  Object.values(config ?? {}).some(
    (list) =>
      Array.isArray(list) &&
      list.some(
        (item: unknown) =>
          typeof item === 'object' &&
          item !== null &&
          (GAUGES.has((item as { readonly gauge?: unknown }).gauge) ||
            (depth > 1 && namesGauge(item as object, depth - 1))),
      ),
  );

/** Whether a config or an item names thresholds. */
const namesThresholds = (own: unknown): own is { readonly thresholds: readonly unknown[] } => {
  const list = (own as { readonly thresholds?: unknown } | null | undefined)?.thresholds;
  return Array.isArray(list) && list.length > 0;
};

/**
 * What a control drawn by a module of its own needs from the card that draws it: the state to draw (the expected one
 * while a change is in flight), and the card's optimistic state and calls, protected on the card itself.
 */
export interface ControlHost {
  state(view: EntityView): string;
  expect(entityId: string, state: string): void;
  call(domain: string, service: string, data: Record<string, unknown>, entityId: string): void;
}

/**
 * What the rows under a card need of it besides (`RowList`, `lock/rows.ts`: a lock's, and a light's or a fan's, #262):
 * its colours, its content column, an entity as the card reads it and the name it shows it by, what a surface of its
 * answers (`pressOf`), and an entity it reads beside those it watches, followed (`follows`); and what rounds drawn by
 * a chunk of their own ask of a card every page carries (the greeting's quick actions, a tile's): an action run for
 * an entity, and a tap that waits for a second where a double tap is set (`tapper`).
 */
export interface RowsHost extends ControlHost {
  readonly accents: {
    item(choice: unknown): string | undefined;
    pick(choice: unknown): string | undefined;
    ink(source: string): string;
  };
  width(): number;
  entity(id: string): EntityView;
  name(view: EntityView, name: EntityName | undefined): string;
  press(own: object, entityId: string): Press;
  follow(entityId: string): void;
  run(action: ActionConfig, entityId: string | undefined): void;
  tapper(
    of: unknown,
    at: string,
    tap: (() => void) | undefined,
    double: (() => void) | undefined,
  ): (() => void) | undefined;
}

/**
 * What the keys and the rounds a card draws from a chunk of their own reach of it besides (#284, `buttons.ts`): an
 * action run for an entity, and a tap that waits for a second where a double tap is set (`tapper`).
 */
export interface PartsHost extends RowsHost {
  run(action: ActionConfig, entityId: string | undefined): void;
  tapper(
    of: unknown,
    at: string,
    tap: (() => void) | undefined,
    double: (() => void) | undefined,
  ): (() => void) | undefined;
}

/**
 * What draws the rows a card of one device lists under its body (`lock/rows.ts`, #262), once the first card that lists
 * one has fetched it: it travels with the devices' chunk, fetched as the bundle starts. One that cannot be fetched
 * leaves the card without them.
 */
let rowsEngine: typeof import('../lock/rows.js') | undefined;
const rowsChunk = wornFrom(
  () => import('../lock/rows.js'),
  (module) => {
    rowsEngine = module;
  },
);

/**
 * What folds a card's list behind its "N more" row (`fold.ts`, #290), once the first card that folds and whose config
 * asks for it (`max_rows`) has fetched it. One that cannot be fetched leaves the lists whole.
 */
let folding: typeof import('./fold.js') | undefined;
const foldChunk = wornFrom(
  () => import('./fold.js'),
  (module) => {
    folding = module;
  },
);

/**
 * What draws what a card of one device takes besides its own parts (#284, `buttons.ts`: the person's keys, the quick
 * actions, the sheet of parts in an order of the person's own), once the first card that names any has fetched it: it
 * travels with the rounds, fetched as the bundle starts. One that cannot be fetched leaves the card without them.
 */
let partsEngine: typeof import('./buttons.js') | undefined;
const partsChunk = wornFrom(
  () => import('./buttons.js'),
  (module) => {
    partsEngine = module;
  },
);

/**
 * What draws the readings beside what a card already says (`readings.ts`, 1.28), once the first card whose config asks
 * for one has fetched it (`Card.readingsEngine`).
 */
let readingsModule: typeof import('./readings.js') | undefined;
const readingsChunk = wornFrom(
  () => import('./readings.js'),
  (module) => {
    readingsModule = module;
  },
);

/** What a card's editor shows: the contract's parts (see `Card`), all but the older names, which the card reads itself. */
export interface CardEditor {
  readonly base: readonly BaseKey[];
  readonly keys: readonly string[];
  readonly lists?: readonly RowsListSpec[];
  readonly defaults?: EditorDefaults | undefined;
  readonly choices?: EditorChoices | undefined;
  /** The fields of the card's visual editor; every card has one. */
  getConfigForm(): LovelaceConfigForm;
}

/**
 * What every card in this package shares on top of the core base class: the fluvy stylesheets, the pill-fitting pass
 * (badges and chips sized from their laid-out text, on the 4 px grid), and the editors' contract.
 *
 * The contract: a card declares what its editor shows — `base` (the base fields it honours), `keys` (its own, checked
 * against its config's interface by `configKeys`), `lists` (the lists edited item by item), `defaults` (what it does
 * for a key left out), `choices` (a select's options as its entity has them) and `aliases` (the older names it still
 * reads) — and the base builds the editor from its `getConfigForm()`. `editors.test.ts` holds every card to it: what
 * the form and the lists show is exactly `base ∪ keys`, and no older name is ever shown. A card's aliases are read on
 * `setConfig` — its own first, then the names every card shares (`COMMON_ALIASES`) — so the card itself only ever
 * sees the newer names. A card every page carries keeps the rest in a module of its own (`<name>-editor.ts`, which
 * its `editor()` fetches with the visual editor), so a dashboard never loads its editor; a card of a family fetched
 * on demand declares it on its class.
 */
export abstract class Card<C extends FluvyCardConfig = FluvyCardConfig> extends FluvyCard<C> {
  static override styles: CSSResultGroup = [...baseStyles];

  static base: readonly BaseKey[] = ENTITY_BASE;
  static keys: readonly string[] = [];
  static lists: readonly RowsListSpec[] = [];
  static defaults: EditorDefaults | undefined = undefined;
  static choices: EditorChoices | undefined = undefined;
  static aliases: AliasSpec | undefined = undefined;
  /**
   * Whether the card draws the rows its config lists under its body (#262: `rows`, `show_rows`, as a lock's): a card
   * of one device (`extraRows`), whose first frame waits for their engine where it lists any; and its parts in an order
   * of the person's own, keys of theirs and quick actions (#284: `sections`, `buttons`, `quick_actions`;
   * `orderedClass`, `sharedParts`), its first frame waiting for what draws them where it names any.
   */
  declare static takesRows?: boolean;
  /** Whether the card's list folds behind its "N more" row where its config asks (`max_rows`, #290: `folded`). */
  declare static folds?: boolean;

  /** The fields of the card's visual editor; every card has one. */
  static getConfigForm(): LovelaceConfigForm {
    return { schema: [] };
  }

  /** The card's editor: a module of its own, fetched the first time the card is edited (else the class itself). */
  static editor(): Promise<CardEditor> {
    return Promise.resolve(this);
  }

  /**
   * The visual editor: the card's form, its lists item by item, its defaults shown, its older names read. The
   * editor is fetched the first time a card is edited (Home Assistant awaits this, and says what failed in the
   * editor's place), with the words only the editors draw: a dashboard never loads either. A page left open through
   * an update cannot fetch it any more, and asks the server which build it serves.
   */
  static async getConfigElement(): Promise<HTMLElement> {
    // what a chart card's editor reads of the chart engine lands with the bundle, so this waits on nothing in practice
    const [{ listsEditor }, editor] = await Promise.all([
      import('./rows-editor.js'),
      this.editor(),
      loadChartEngine(),
      pagesWords(),
    ]).catch((error: unknown) => {
      failedToLoad(error);
      throw error;
    });
    return listsEditor(
      editor.getConfigForm(),
      editor.lists ?? [],
      editor.defaults,
      [...(this.aliases ? [this.aliases] : []), COMMON_ALIASES],
      editor.choices,
    );
  }

  override setConfig(config: LovelaceCardConfig): void {
    const { aliases } = this.constructor as typeof Card;
    super.setConfig(
      aliases
        ? normaliseConfig(config, aliases, COMMON_ALIASES)
        : normaliseConfig(config, COMMON_ALIASES),
    );
  }

  /** The card as a control of a module of its own sees it (a select's dropdown, a helper's control, its rows). */
  protected readonly controlHost: PartsHost = {
    state: (view) => this.stateOf(view),
    expect: (id, state) => this.expect(id, state),
    call: (domain, service, data, id) => this.call(domain, service, data, id),
    accents: this.accents,
    width: () => this.contentWidth,
    entity: (id) => this.entity(id),
    name: (view, name) => this.nameFor(view, name),
    press: (own, id) => this.pressOf(own, id),
    follow: (id) => this.follows(id),
    run: (action, id) => this.tap(id, action),
    tapper: (of, at, tap, double) => this.tapper(of, at, tap, double),
  };

  constructor() {
    super();
    // A pill fitted before the web font lands is fitted again once it has: a frame after the font set says so
    // (the face is usable for layout only then), and once more at 1.2 s as a safety net. Fitting in the
    // `loadingdone` handler itself measured the fallback face still, which left a tab row 8 px too wide
    // until the safety net ran.
    new FontsSettled(this, () => {
      if (this.isConnected) fitPillsSoon(this.renderRoot, true);
    });
  }

  /** Drawn: the probes its words were measured in go before anything reads what it drew (#338). */
  protected override update(changed: PropertyValues): void {
    super.update(changed);
    putRulersAway();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    fitPillsSoon(this.renderRoot);
  }

  /** The templates among the card's own texts and figures, rendered by Home Assistant: made by the first one asked. */
  private ownTexts: TemplateTexts | undefined;
  /**
   * The entities the card's own texts named in its last render, and those it read beside the ones it watches (`follows`):
   * a change of one draws it again, as a watched one's.
   */
  private readonly ownNamed = new Set<string>();

  /**
   * A card whose config names thresholds, or an item of a list it holds, draws its first frame once their reader is
   * here (`thresholds`), never in its own colours a moment before; a card that takes rows and lists some, once their
   * engine is (`extraRows`), never without them a moment before; one whose list folds, once its fold is (#290), never
   * whole first; one a round of which names a gauge (`namesGauge`), once what draws it is (#257), never as a plain
   * round first.
   */
  protected override wearing(): Promise<void> | undefined {
    const config = this.config as Readonly<Record<string, unknown>> | undefined;
    const asks =
      namesThresholds(config) ||
      Object.values(config ?? {}).some((list) => Array.isArray(list) && list.some(namesThresholds));
    const { takesRows, folds } = this.constructor as typeof Card;
    return (
      super.wearing() ??
      (asks && !readerChunk.settled ? readerChunk.fetch() : undefined) ??
      (takesRows && listedRows(this.config) && !rowsChunk.settled
        ? rowsChunk.fetch()
        : undefined) ??
      (takesRows && this.config && takesParts(this.config) && !partsChunk.settled
        ? partsChunk.fetch()
        : undefined) ??
      (folds && config?.['max_rows'] !== undefined && !foldChunk.settled
        ? foldChunk.fetch()
        : undefined) ??
      (!gaugesChunk.settled && namesGauge(config) ? gaugesChunk.fetch() : undefined) ??
      (this.readsMore && !readingsChunk.settled ? readingsChunk.fetch() : undefined)
    );
  }

  /**
   * Whether the card's config asks for a reading `readings.ts` draws (1.28): its first frame waits for it. None on a
   * card that draws none.
   */
  protected get readsMore(): boolean {
    return false;
  }

  /**
   * What draws them, where the config asks for them (`readsMore`): none until it has landed (the card draws again as
   * it does), nor where it cannot be fetched (the card then draws as it did before them).
   */
  protected get readingsEngine(): typeof import('./readings.js') | undefined {
    if (!this.readsMore) return undefined;
    if (!readingsChunk.settled) void readingsChunk.fetch().then(() => this.requestUpdate());
    return readingsModule;
  }

  /**
   * The rows a card of one device lists under its body (#262: `rows`, a lock's, `takesRows`), fitted on its head's
   * ruler: none where it lists none or hides them (`show_rows: false`), nor until their engine has landed (the card
   * draws again as it does).
   */
  protected extraRows(fit: HeadFit): TemplateResult | typeof nothing {
    if (!listedRows(this.config)) return nothing;
    if (rowsEngine) return rowsEngine.extraRows(this, this.controlHost, fit, this.templates);
    if (!rowsChunk.settled) void rowsChunk.fetch().then(() => this.requestUpdate());
    return nothing;
  }

  /**
   * What the card draws of its list under its fold (`max_rows`, #290, a card that `folds`): its first rows where the
   * rest folds away (`row` tells a row from a section among them), else every entry.
   */
  protected folded<T>(entries: readonly T[], row?: (entry: T) => boolean): readonly T[] {
    return folding?.cut(this, entries, row) ?? entries;
  }

  /** The fold's row under the list (`folded`), a row of its own (`compact`), its circle where the rows keep theirs. */
  protected foldRow(
    fit: HeadFit,
    compact?: boolean,
    keep?: boolean,
  ): TemplateResult | typeof nothing {
    return folding?.foldRow(this, fit, this.contentWidth, compact, keep) ?? nothing;
  }

  /**
   * The class of a card of one device whose parts stand in an order of the person's own (#284: `sections`), the sheet
   * of that order worn as it is first drawn so; none where its config names none.
   */
  protected orderedClass(): string {
    if (!this.config || !ordersParts(this.config)) return '';
    partsEngine?.wearOrdered(this.renderRoot);
    return 'is-ordered';
  }

  /**
   * What a card of one device draws of the parts every such card has (#284, as `sections` names them): the person's own
   * keys and the quick actions, fitted on its head's ruler (none where it lists none, nor until what draws them has
   * landed: its first frame waits for it), and its extra rows where its layout draws them (`rows`).
   */
  protected sharedParts(
    fit: HeadFit,
    rows = true,
  ): Readonly<Record<DevicePart | 'rows', () => TemplateResult | typeof nothing>> {
    const own = (part: DevicePart) => (): TemplateResult | typeof nothing =>
      this.config && partsEngine
        ? partsEngine.devicePart(this, this.controlHost, fit.ruler, this.contentWidth, part)
        : nothing;
    return {
      buttons: own('buttons'),
      rows: () => (rows ? this.extraRows(fit) : nothing),
      quick_actions: own('quick_actions'),
    };
  }

  /**
   * `own`'s thresholds (the card's config, an item's) as the card reads them now, for a reading in `unit` — a template
   * among their values asked with `entityId` as `entity`, an entity watched while it is read, a figure written in the
   * own unit of `reading`'s entity (`figureIn`, `entityId`'s unless said): none where it names none, or while their
   * reader is on its way (the card draws again as it lands).
   */
  protected thresholds(
    own: object | undefined,
    unit: string,
    entityId?: string,
    reading = entityId,
  ): Thresholds | undefined {
    if (!namesThresholds(own)) return undefined;
    if (!reader) {
      if (!readerChunk.settled) void readerChunk.fetch().then(() => this.requestUpdate());
      return undefined;
    }
    return reader.thresholdsOf(own.thresholds, unit, {
      accents: this.accents,
      ...this.ownHost(entityId, reading),
    });
  }

  /**
   * The band `view`'s reading is in by `own`'s thresholds (`thresholds`), its template asked with the view's entity.
   * A round's gauge asks it of its card too (`GaugeCard`).
   */
  band(own: object | undefined, view: EntityView, reading = view.number): Band | undefined {
    return this.thresholds(own, view.unit, view.id)?.band(reading);
  }

  protected override shouldUpdate(changed: PropertyValues): boolean {
    if (super.shouldUpdate(changed)) return true;
    const before = (changed.get('hass') as HomeAssistant | undefined)?.states;
    return [...this.ownNamed].some((id) => before?.[id] !== this.hass?.states[id]);
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.ownNamed.clear(); // the render names them again
    // a head's name in two lines, or none: the head's sheet takes it from the host (fluvy/surfaces.css)
    const lines = this.nameLines;
    if (lines === 1) this.removeAttribute('name-lines');
    else this.setAttribute('name-lines', String(lines));
    // a head left with nothing in it is not drawn: the first part's sheet takes it from the host
    this.toggleAttribute('headless', this.headless);
  }

  /**
   * A text of the card's own that may be live (Discussion #156): words, an entity's state or a template, as `ownLine`
   * reads them, a template with the card's entity as `entity` — held as a blank line until Home Assistant answers, or
   * nothing where `held` is false (a badge); an entity it names is watched while it does. Undefined where the config
   * says none.
   */
  protected ownText(own: unknown, held = true): OwnLine | undefined {
    if (isTemplate(own)) this.ownTexts ??= new TemplateTexts(this);
    if (isEntityId(own)) this.ownNamed.add(own);
    return ownLine(this.hass, own, this.ownTexts, this.config?.entity, held);
  }

  /**
   * A text of the card's own as `ownText` reads it, a template's answer awaited (`pending` until Home Assistant gives
   * one) and none where it says nothing (an empty answer, a template that failed), so the card's own words stand in.
   */
  protected ownWords(own: unknown): Own<string> {
    if (!isTemplate(own)) return { value: this.ownText(own)?.text, pending: false };
    const answer = this.templates.answer(own, this.config?.entity);
    return { value: answer || undefined, pending: answer === undefined };
  }

  /**
   * A figure of the card's own (1.25, #253): a number, an entity's reading in `unit` (watched while it is read) or a
   * template's answer, asked with `entityId` as its entity (`readFigure`). A card asks for each of its figures every
   * render, whether it shows or not: a template no render asks for is let go, and subscribed to again (its answer
   * pending) the next time it is. A round's gauge asks its range of its card too (`GaugeCard`).
   */
  ownFigure(raw: unknown, unit: string, entityId?: string): Own<number> {
    return readFigure(raw, unit, this.ownHost(entityId));
  }

  /**
   * A figure the config writes for `entityId`'s reading (a threshold, a range's end), in the reading's own unit as Home
   * Assistant reports it, in the unit the card shows it in (#316: converted where it is compared).
   */
  protected figureIn(value: number, entityId: string | undefined): number {
    return shownIn(this.hass)?.shown(entityId, value) ?? value;
  }

  /** The card's one `TemplateTexts`: its own texts', its figures' and its rows' templates. */
  protected get templates(): TemplateTexts {
    return (this.ownTexts ??= new TemplateTexts(this));
  }

  /**
   * What the card's own values are read with: an entity watched while it is read, a template asked with `entityId`, a
   * figure written for `reading`'s entity (`figureIn`).
   */
  private ownHost(entityId: string | undefined, reading = entityId): OwnHost {
    return {
      entity: (id) => {
        this.follows(id);
        return this.entity(id);
      },
      template: (text) => this.templates.answer(text, entityId),
      figure: (value) => this.figureIn(value, reading),
    };
  }

  /**
   * An entity the render reads beside those the card watches (one found on its entity's device, 1.21): watched while
   * it is read.
   */
  protected follows(entityId: string | undefined): void {
    if (entityId) this.ownNamed.add(entityId);
  }

  /**
   * The head's line as `HeadFit.fit` takes it: the card's own `subtitle` (`ownText`), else `line` and its `shorter`
   * forms. The person's words, and a template's answer, give way as the card has always let them (`words`: none, they
   * end in an ellipsis; `['']`, the line goes rather than be cut); an entity's state to its own shorter forms.
   */
  protected subtitle(
    line: string,
    shorter: readonly string[] = [],
    words: readonly string[] = [],
  ): { readonly sub: string; readonly shorter: readonly string[] } {
    const own = this.ownText((this.config as { subtitle?: unknown } | undefined)?.subtitle);
    if (!own) return { sub: line, shorter };
    return { sub: own.text, shorter: own.shorter.length ? own.shorter : words };
  }

  /** Whether the head's circle shows (`show_icon`); a value it does not know is `auto`, as none is. */
  get showIcon(): ShowIcon {
    return (this.config as HeadConfig | undefined)?.show_icon ?? 'auto';
  }

  /** Whether the head's own badge shows (`show_badge`, #203): unless its config says `false`. */
  get showBadge(): boolean {
    return (this.config as HeadConfig | undefined)?.show_badge !== false;
  }

  /**
   * The lines the head's name may take (`name_lines`, #191): two where its config asks and the card has a head whose
   * name they are (`headLines`: a room's and its lights' are their tiles'), none where it asks for none (#237:
   * `hidesName`), else one.
   */
  get nameLines(): 0 | 1 | 2 {
    return headLines(this.config) ? 2 : hidesName(this.config) ? 0 : 1;
  }

  /**
   * Whether the card's head is left with nothing in it (#259, `headless`): its circle and its name asked away, and the
   * card `quiet`. None is drawn (`headActions` tells `head()`); its title is read aloud alone.
   */
  get headless(): boolean {
    return headless(this.config, this.quiet);
  }

  /**
   * The card's own answer to `headless`, read from its config alone: its line, its badge and whatever trails its head
   * all switched off. None on a card whose head always holds something.
   */
  protected get quiet(): boolean {
    return false;
  }

  /** An action as a surface runs it for `entityId`, where it can (`actionRuns`): none where it is unset. */
  protected runner(
    action: ActionConfig | null | undefined,
    entityId: string | undefined,
  ): (() => void) | undefined {
    return action && actionRuns(action, entityId, this.hass)
      ? () => this.tap(entityId, action)
      : undefined;
  }

  /**
   * What a surface answers from `own`'s actions (the card's config, an item's), run for `entityId`: its tap and its
   * hold — where it names none, `tap` and `hold`: its details by default, `null` nothing, a tap what the card does of
   * its own (a scene runs) — and its double tap (none), the tap waiting for a second where that is set (`tapper`, by
   * that double, the part, the entity it runs for and its `place`: where a list's copies of one entity take the card's
   * double, which of them it is); each where it can run, so a surface is never a button that does nothing. `part`
   * reads a part's own instead (`icon_`: its circle's). A card of many whose head is taken away (#283: `plainHead`,
   * `headless`) hands what its head answered to each of its rows that names none, as the Alerts card does: a tap of
   * the card's own that does something, run for the row's entity, in place of its details.
   */
  protected pressOf(
    own: object | undefined,
    entityId: string | undefined,
    tap: ActionConfig | (() => void) | null = MORE_INFO,
    hold: ActionConfig | null = MORE_INFO,
    part = '',
    place = '',
  ): Press {
    const said = (from: object | undefined, kind: string): ActionConfig | undefined =>
      (from as Readonly<Record<string, ActionConfig | undefined>> | undefined)?.[
        `${part}${kind}_action`
      ];
    const card =
      !part && own !== this.config && this.headless && plainHead(this.config)
        ? this.config
        : undefined;
    const action = (kind: string): ActionConfig | undefined => {
      const handed = said(card, kind);
      return said(own, kind) ?? (handed?.action === 'none' ? undefined : handed);
    };
    const double = action('double_tap');
    const first = action('tap') ?? tap;
    return {
      onTap: this.tapper(
        double,
        part + (entityId ?? '') + place,
        typeof first === 'function' ? first : this.runner(first, entityId),
        this.runner(double, entityId),
      ),
      onHold: this.runner(action('hold') ?? hold, entityId),
    };
  }

  /**
   * The head's tap, hold and double tap (the head is the card's button) from the card's actions, and its circle's
   * (`icon_*_action`, #179), run for `entityId` — the card's entity by default (`pressOf`). One that cannot run is left
   * out (`none`; more-info or a toggle with no entity to act on, as a card of many has none), so a head is never a
   * button that does nothing. `label`: what a reader hears for the head's button where its title says less. A head left
   * with nothing in it (`headless`) is drawn as none, its actions with it.
   */
  protected headActions(
    entityId: string | undefined = this.config?.entity,
    label?: string,
  ): HeadActions {
    return {
      ...this.pressOf(this.config, entityId),
      ...this.iconActions(entityId),
      label,
      hidden: this.headless,
    };
  }

  /** What the head's circle answers of its own (`icon_*_action`, #179), run for `entityId`: nothing until set. */
  protected iconActions(entityId: string | undefined): IconActions {
    const { onTap, onHold } = this.pressOf(this.config, entityId, null, null, 'icon_');
    return {
      onIconTap: onTap,
      onIconHold: onHold,
      iconLabel: (name) => this.t('common.icon_of', { name }),
    };
  }

  /**
   * A readout alone where its control would be (none asked for, or a column too narrow for even its halves) is the
   * card's tap and hold: a button laid over its row (`pressCover`), named by what it says. None where neither runs.
   */
  protected readoutTap(
    entityId: string | undefined,
    label: string,
  ): TemplateResult | typeof nothing {
    const { onTap, onHold } = this.headActions(entityId);
    return onTap || onHold ? pressCover(label.trim(), onTap, onHold) : nothing;
  }
}
