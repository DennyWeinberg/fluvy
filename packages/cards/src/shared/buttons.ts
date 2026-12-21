import {
  actionRuns,
  isEntityId,
  resolveEntity,
  stateText,
  textName,
  TOGGLE_DOMAINS,
  type ActionConfig,
  type EntityName,
  type HomeAssistant,
  type LovelaceCardConfig,
} from '@fluvy/core';
import {
  clickPress,
  holdKey,
  icon,
  preventMenu,
  sheetStyles,
  startPress,
  type GlyphName,
  type PressTarget,
  type Tone,
} from '@fluvy/ui';
import { css, html, nothing, type TemplateResult } from 'lit';
import type { QuickStatePosition } from '../room/room-card.js';
import type { PartsHost } from './base.js';
import type { TextRuler } from './fit.js';
import { holds, type RowWhen } from './lists.js';
import { buttonsListed, statesUnder } from './parts.js';
import {
  roundEntry,
  roundOf,
  roundsAcross,
  roundsOf,
  roundTap,
  type GaugeCard,
  type RoundSpec,
  type RoundsHost,
} from './rounds.js';

/*
 * A card's keys and its line of rounds (#248, #251 on the Vehicle card; #284 on every card of one device): the keys
 * across its column, each a round and its word under it — the Vehicle card's controls, and the keys of the person's own
 * any card lists under its commands (`buttons`) — and the quick actions across its foot (`quick_actions`). With the
 * rounds, in their chunk (`quick-actions`): a card that names none of them never pays for them.
 */

/** A key of the person's own (`buttons`, a car's control of theirs): an entity's, or an action's. */
export interface ButtonEntry {
  /** Match the device's state, or another entity named in the condition. */
  readonly show_when?: RowWhen;
  /** Its entity: its round lit while it is on, a tap that presses, switches or runs it by what it is. */
  readonly entity?: string;
  readonly name?: EntityName;
  readonly icon?: string;
  readonly color?: string;
  /** Whether its tap asks first; an action's own `confirmation` says how. */
  readonly confirm?: boolean;
  readonly tap_action?: ActionConfig;
  readonly hold_action?: ActionConfig;
  readonly double_tap_action?: ActionConfig;
}

/** What the quick actions and the keys read of a config: the lists and how the rounds say their states. */
export interface PartsConfig extends LovelaceCardConfig {
  sections?: readonly string[];
  entity?: string;
  buttons?: ReadonlyArray<string | ButtonEntry>;
  quick_actions?: ReadonlyArray<string | RoundSpec>;
  show_quick_states?: boolean;
  quick_state_position?: QuickStatePosition;
}

/** A key as drawn: its round, its word under it, what a reader hears, what a tap and a still press run. */
export interface Key {
  readonly glyph: string;
  readonly word: string;
  /**
   * Every word it can say in any state, whether it reads or not: its widest decides the row, which never moves. None
   * where its word is a name of the person's own (`named`), which never widens a cell: it ends in an ellipsis.
   */
  readonly words: readonly string[];
  readonly named?: boolean;
  readonly tone: Tone;
  /** The word in a tone's ink: an open boot's warning, a cold cabin's cool. */
  readonly ink?: '' | 'warning' | 'cool' | 'heat';
  readonly accent: string | undefined;
  /** Its colour on its glyph at rest: an action's key, which is never lit. */
  readonly tinted?: boolean;
  /** It cannot act now: drawn so, its tap taken by nothing. Out of reach (tone `off`) it takes no press at all. */
  readonly disabled: boolean;
  readonly label: string;
  readonly onTap: (() => void) | undefined;
  readonly onHold: (() => void) | undefined;
}

/** What the keys are laid out by: the card's ruler (their words, in the card's classes) and its column. */
export interface KeysHost {
  readonly ruler: Pick<TextRuler, 'width'>;
  readonly width: number;
}

/**
 * The least a key's cell is: its 44 round and 6 a side. The cells touch (four of 80 at a 360 column, five of 70 on a
 * 392 card, where their words hold); a word keeps 2 of its cell clear, so two words side by side never touch.
 */
const CELL_MIN = 56;
const WORD_CLEAR = 2;

/**
 * The keys' sheet: equal cells across the column, touching, each a round and its word under it — one button; a
 * shorter last row centred under the others. And the quick actions' line under them.
 */
export const keyStyles = css`
  .vh-controls {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    row-gap: 12px;
    margin-top: 16px;
  }
  .vh-control {
    all: unset;
    position: relative;
    display: flex;
    flex: 0 0 calc(100% / var(--vh-cols, 5));
    flex-direction: column;
    align-items: center;
    gap: 4px;
    min-width: 0;
    box-sizing: border-box;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    user-select: none;
    -webkit-user-select: none;
  }
  .vh-control .fv-ico {
    transition:
      scale var(--fv-fast) var(--fv-ease),
      background-color var(--fv-slow) var(--fv-ease),
      color var(--fv-slow) var(--fv-ease);
  }
  .vh-control:active .fv-ico {
    scale: 0.94;
  }
  .vh-control:focus-visible {
    outline: none;
  }
  .vh-control:focus-visible .fv-ico {
    outline: 2px solid var(--fluvy-accent);
    outline-offset: 2px;
  }
  .vh-control[disabled] {
    cursor: default;
    pointer-events: none;
  }
  .vh-control[aria-disabled='true'] .fv-ico {
    opacity: 0.4;
  }
  .vh-control__word {
    max-width: 100%;
    font-size: 12px;
    font-weight: 500;
    line-height: 16px;
    color: var(--fluvy-text-secondary);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .vh-control__word.is-warning {
    color: var(--fluvy-warning);
  }
  /* a name of the person's own, cut to an ellipsis where the cell is narrower */
  .vh-control__word.is-name {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .vh-control__word.is-cool {
    color: var(--fluvy-state-climate-cool);
  }
  .vh-control__word.is-heat {
    color: var(--fluvy-state-climate-heat);
  }
  /* an action's key, never lit, wears its own colour on its glyph */
  .vh-control.is-tinted .fv-ico--neutral {
    color: var(--fluvy-accent);
  }
  @media (hover: hover) {
    .vh-control:hover .fv-ico--neutral {
      background: var(--fluvy-page-alt);
      color: var(--fluvy-text);
    }
  }
  /* the compact Vehicle card's rounds: the words are their titles */
  .vh-controls--bare .vh-control {
    gap: 0;
  }
  /* the quick actions: one line of rounds across the column; 64 tall where their states stand under them */
  .vh-quick {
    display: flex;
    height: 44px;
    margin-top: 16px;
  }
  .vh-quick.is-under {
    height: 64px;
  }
`;

/**
 * A card's parts in an order of the person's own (#284: `sections`; the card marks its own `is-ordered`): the first part
 * at the card's 20, whatever it is, and the head 16 under what it follows, as every part is. A part that holds its gap
 * over its top inside it (a label, a row of chips) is the card's own to say.
 */
export const orderedStyles = css`
  .is-ordered > :is(:first-child, .fv-sr:first-child + *) {
    margin-top: 0;
  }
  .is-ordered > .fv-card__head:not(:first-child) {
    margin-top: 16px;
  }
  /* a light's brightness folded while it is off (#124, \`when_on\`) where the person's order puts it first: its first
     part at the card's 20 once open, and the part under it there while it is closed, easing down as it opens */
  .is-ordered > .sl-fold:first-child > .sl-fold__body > :first-child {
    margin-top: 0;
  }
  .is-ordered > .sl-fold:first-child + * {
    transition: margin-top var(--fv-slow) var(--fv-ease);
  }
  .is-ordered > .sl-fold:first-child:not(.is-open) + * {
    margin-top: 0;
    transition-delay: var(--fv-fast);
  }
  @media (prefers-reduced-motion: reduce) {
    .is-ordered > .sl-fold + * {
      transition: none !important;
    }
  }
  :host([reduced-motion]) .is-ordered > .sl-fold + * {
    transition: none !important;
  }
`;

/** Sheets on a card's root, after its own, once: one it wears already (the Vehicle card's own sheets) is left as it is. */
function wear(root: Node | undefined, sheets: readonly (CSSStyleSheet | undefined)[]): void {
  if (!(root instanceof ShadowRoot)) return;
  const worn = sheets.filter(
    (sheet): sheet is CSSStyleSheet =>
      sheet !== undefined && !root.adoptedStyleSheets.includes(sheet),
  );
  if (worn.length) root.adoptedStyleSheets = [...root.adoptedStyleSheets, ...worn];
}

/**
 * The keys' sheet on a card's root, and the rounds' (the rooms'), where its quick actions are drawn: a card wears them
 * as it draws its first key or round, never before.
 */
const wearKeys = (root: Node | undefined, rounds: boolean): void =>
  wear(root, [keyStyles.styleSheet, rounds ? sheetStyles.rooms.styleSheet : undefined]);

/**
 * The sheet of parts in an order of the person's own (`orderedStyles`) on the root of a card every page carries, which
 * cannot list it among its own (`Card.orders`): worn as the card first draws its parts so.
 */
export const wearOrdered = (root: Node): void => wear(root, [orderedStyles.styleSheet]);

/**
 * How many keys a row holds: as many cells of 56 at least as the column takes, fewer while a word (each at its widest,
 * so a state that changes never moves the row) would not keep 2 of its cell clear — never a word cut: the words of all
 * of them where they wrap into rows (`wrap`), of the first `n` where the rest give way. The rounds alone (`bare`) need
 * their 44 and 8 between.
 */
function keyColumns(host: KeysHost, keys: readonly Key[], words: boolean, wrap: boolean): number {
  const fit = (n: number): boolean => {
    if (!words) return host.width / n >= 44 + 8;
    const cell = host.width / n;
    return (
      cell >= CELL_MIN &&
      (wrap ? keys : keys.slice(0, n)).every((key) =>
        key.words.every((word) => host.ruler.width('vh-control__word', word) <= cell - WORD_CLEAR),
      )
    );
  };
  for (let n = keys.length; n > 1; n--) if (fit(n)) return n;
  return 1;
}

/**
 * A key's cell: its round in its tone, its word under it (none where `bare`: its title says it), a tap and a still
 * press of its own; one that cannot act is drawn so and takes no tap, one out of reach no press at all.
 */
export function keyCell(key: Key, bare = false, fallback: GlyphName = 'dots'): TemplateResult {
  const { onHold } = key;
  return html`<button
    class="vh-control ${key.tinted ? 'is-tinted' : ''}"
    data-target
    data-accent=${key.accent ?? nothing}
    aria-label=${key.label}
    title=${key.label}
    aria-disabled=${key.disabled ? 'true' : nothing}
    ?disabled=${key.tone === 'off'}
    .fvTap=${key.onTap}
    .fvHold=${onHold as PressTarget['fvHold']}
    @pointerdown=${startPress}
    @contextmenu=${preventMenu}
    @click=${key.disabled ? (event: Event) => event.preventDefault() : clickPress}
    @keydown=${onHold ? holdKey(onHold) : nothing}
  >
    <span class="fv-ico fv-ico--${key.tone}">${icon(key.glyph, fallback)}</span>
    ${
      bare
        ? nothing
        : key.named
          ? html`<span class="vh-control__word is-name" data-name>${key.word}</span>`
          : html`<span class="vh-control__word ${key.ink ? `is-${key.ink}` : ''}"
              >${key.word}</span
            >`
    }
  </button>`;
}

/**
 * Keys across the column (`keyColumns`): all of them in rows as even as they come, a shorter last row centred under
 * the others (`wrap`: nine are five and four); else one row, those it does not hold giving way in their order.
 */
export function keysRow(
  host: KeysHost,
  keys: readonly Key[],
  {
    bare = false,
    wrap = true,
    fallback,
  }: { bare?: boolean; wrap?: boolean; fallback?: GlyphName } = {},
): TemplateResult {
  const most = keyColumns(host, keys, !bare, wrap);
  const shown = wrap ? keys : keys.slice(0, most);
  const columns = Math.ceil(shown.length / Math.ceil(shown.length / most));
  return html`<div
    class="vh-controls ${bare ? 'vh-controls--bare' : ''}"
    style="--vh-cols:${columns}"
  >
    ${shown.map((key) => keyCell(key, bare, fallback))}
  </div>`;
}

/**
 * What the rounds and the keys reach of their card (`RoundsHost`): its house, its names, its states as drawn, its calls,
 * its colours, its ruler and its root, and the card itself, whose gauges it reads; `toggles`, what a tap turns on and
 * off where it names none (a round's default: what is safe to; the keys': what a person put there on purpose).
 */
export const roundsHost = (
  card: GaugeCard & { readonly hass?: HomeAssistant | undefined; readonly renderRoot: Node },
  control: PartsHost,
  ruler: RoundsHost['ruler'],
  toggles?: ReadonlySet<string>,
): RoundsHost => ({
  hass: card.hass,
  toggles,
  name: (view, own) => control.name(view, own),
  state: (view) => control.state(view),
  expect: (id, state) => control.expect(id, state),
  call: (domain, service, data) => control.call(domain, service, data, ''),
  run: (action, entity) => control.run(action, entity),
  tapper: (of, at, tap, double) => control.tapper(of, at, tap, double),
  accent: (colour) => control.accents.item(colour),
  ruler,
  root: card.renderRoot,
  card,
});

/** An entry of a list of keys as an object: an entity's id alone is its `entity`. */
export const buttonEntry = (raw: unknown): ButtonEntry =>
  typeof raw === 'string' ? { entity: raw } : (raw as ButtonEntry);

/**
 * A key of the person's own (#248, #284), drawn as every card draws a round (`roundOf`): its name, its glyph, lit in its
 * tone (its colour) while on, the dashed circle out of reach; its tap — its own, else what `host.toggles` presses,
 * switches or runs, else its details — asking first where `confirm` says so (never before its details open), its hold
 * its details. An action's key, with no entity: its name and icon, its colour on its glyph, its tap and hold its own.
 * Its name is its word (cut to an ellipsis, as a name may be), which never widens the row.
 */
export function ownKey(host: RoundsHost, entry: ButtonEntry, at = ''): Key {
  const { hass } = host;
  if (!isEntityId(entry.entity)) {
    const tap = entry.tap_action ?? { action: 'none' };
    const action =
      entry.confirm === undefined
        ? tap
        : { ...tap, confirmation: entry.confirm && (tap.confirmation ?? true) };
    const runs = (run: ActionConfig | undefined): (() => void) | undefined =>
      run && actionRuns(run, undefined, hass) ? () => host.run(run, undefined) : undefined;
    const name =
      textName(entry.name) ?? (tap.perform_action || tap.navigation_path || tap.url_path || '');
    return {
      glyph: entry.icon ?? 'dots',
      word: name,
      words: [],
      named: true,
      tone: 'neutral',
      accent: host.accent(entry.color),
      tinted: Boolean(entry.color),
      disabled: false,
      label: name,
      onTap: host.tapper(
        entry.double_tap_action,
        `button_${at}`,
        runs(action),
        runs(entry.double_tap_action),
      ),
      onHold: runs(entry.hold_action),
    };
  }
  const item: RoundSpec = {
    group: 'entity',
    entity: entry.entity,
    ...(entry.name ? { name: entry.name } : {}),
    ...(entry.icon ? { icon: entry.icon } : {}),
    ...(entry.color ? { color: entry.color } : {}),
    ...(entry.tap_action ? { tap_action: entry.tap_action } : {}),
    ...(entry.hold_action ? { hold_action: entry.hold_action } : {}),
    ...(entry.double_tap_action ? { double_tap_action: entry.double_tap_action } : {}),
  };
  const view = resolveEntity(hass, entry.entity);
  const tap = roundTap(host, item, view.domain);
  const acts = tap.action !== 'more-info' && tap.action !== 'none';
  const round = roundOf(
    host,
    acts && entry.confirm !== undefined
      ? {
          ...item,
          tap_action: { ...tap, confirmation: entry.confirm && (tap.confirmation ?? true) },
        }
      : item,
  );
  return {
    glyph: round.glyph,
    word: round.name,
    words: [],
    named: true,
    tone: !round.usable ? 'off' : round.on ? round.tone : 'neutral',
    accent: round.on ? round.accent : undefined,
    disabled: !round.usable,
    label: `${round.name} · ${stateText(hass, view)}`,
    onTap: round.onTap,
    onHold: round.onHold,
  };
}

/**
 * The keys a card lists of the person's own (`buttons`, #284) under its commands, drawn as the Vehicle card's controls
 * (`keysRow`): every one, in rows as even as they come, an entity's pressed, switched or run by what it is where it
 * names no tap (a button pressed, a script run, a switch switched). None where it lists none.
 */
export function buttonsPart(
  host: RoundsHost & KeysHost,
  config: PartsConfig,
): TemplateResult | typeof nothing {
  const listed = buttonsListed(config).filter((raw) => {
    const button = buttonEntry(raw);
    return holds(host.hass, config.entity ?? button.entity ?? '', button.show_when);
  });
  const keys = { ...host, toggles: TOGGLE_DOMAINS };
  if (listed.length) wearKeys(host.root, false);
  return listed.length
    ? keysRow(
        keys,
        listed.map((raw, index) => ownKey(keys, buttonEntry(raw), String(index))),
      )
    : nothing;
}

/**
 * The quick actions across the card's foot (#251, #284): a room's rounds across the column (`roundsAcross`), as many as
 * it holds, those that do not giving way from the end, each lit in its tone while on, its tap and its hold; where one
 * says its state every cell is a key that fills its share, its words under its glyph (the line 64 tall) or beside it.
 * The line keeps its place while none of them can be drawn: the card's height is its config's.
 */
export function quickPart(
  host: RoundsHost & KeysHost,
  config: PartsConfig,
): TemplateResult | typeof nothing {
  const listed = config.quick_actions;
  if (!Array.isArray(listed) || !listed.length) return nothing;
  wearKeys(host.root, true);
  const look = {
    ...config,
    states: config.show_quick_states,
    beside: config.quick_state_position === 'beside',
  };
  return html`<div class="vh-quick ${statesUnder(config) ? 'is-under' : ''}">
    ${roundsAcross({ ...host, look }, roundsOf({ hass: host.hass }, listed), host.width)}
  </div>`;
}

/** The entities a config's keys and quick actions name: what the card follows besides its own. */
export const partsEntities = (config: PartsConfig): string[] =>
  [
    ...buttonsListed(config).flatMap((raw) => {
      const { entity, show_when } = buttonEntry(raw);
      return [entity, typeof show_when === 'object' ? show_when?.entity : undefined];
    }),
    ...(Array.isArray(config.quick_actions) ? config.quick_actions : []).map(
      (raw) => roundEntry(raw)?.entity,
    ),
  ].filter(isEntityId);

/** What a card of one device draws from this chunk among its parts (#284): its keys, its quick actions. */
export type DevicePart = 'buttons' | 'quick_actions';

/**
 * A card of one device's keys or quick actions (#284: `Card.sharedParts`), drawn for the card itself — its house, its
 * calls, its colours and its ruler — across its column (`buttonsPart`, `quickPart`); the entities they name followed
 * while they are drawn, as the card's own are watched.
 */
export function devicePart(
  card: Parameters<typeof roundsHost>[0] & { readonly config?: PartsConfig | undefined },
  control: PartsHost,
  ruler: RoundsHost['ruler'],
  width: number,
  part: DevicePart,
): TemplateResult | typeof nothing {
  const { config } = card;
  if (!config) return nothing;
  for (const id of partsEntities(config)) control.follow(id);
  const host = { ...roundsHost(card, control, ruler), width };
  return part === 'buttons' ? buttonsPart(host, config) : quickPart(host, config);
}
