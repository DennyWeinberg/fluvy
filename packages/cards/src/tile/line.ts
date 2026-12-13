import {
  isUsable,
  localize,
  playerOff,
  TOGGLE_DOMAINS,
  toggledState,
  type EntityView,
  type HomeAssistant,
  type MessageKey,
} from '@fluvy/core';
import { sheetStyles, type GlyphName, type RulerChangeDetail, type Tone } from '@fluvy/ui';
import { css, html, nothing, type LitElement, type TemplateResult } from 'lit';
import { motionOf } from '../cover/reads.js';
import { HeadFit } from '../energy/head.js';
import '../media/english.js';
import type { RowsHost } from '../shared/base.js';
import { NAME_LINE, twoLines } from '../shared/heights.js';
import {
  answered,
  flipOf,
  roundEntry,
  roundOf,
  roundsBlock,
  roundsHeld,
  type GaugeCard,
  type Round,
  type RoundsBlock,
  type RoundsHost,
  type RoundSpec,
} from '../shared/rounds.js';
import { scaleText } from '../shared/scale.js';
import { settingOf } from '../shared/tile-level.js';
import { MOWER_BITS, VACUUM_BITS } from '../vacuum-family.js';
import type { TileCardConfig, TileItem, TileLevel } from './tile-card.js';

/*
 * A compact tile's line of its own (1.27, Discussion #262, asked by @frankchief123 for a dashboard that lives on a
 * phone): the tile as its own slider (`slider`: the house's fill at a row's height, its level under the finger on its
 * line) and rounds at its end (`quick_actions`: entities' rounds, and its own entity's usual controls by one word). A
 * chunk of its own (`tile-line`), fetched by the first tile asked for either; a house of plain tiles never pays for
 * it, and the tile card, which every page carries, only asks it what to draw.
 */

/**
 * The line's sheet, on the card's root after its own. The band is the tile's ruler in the fill's look, laid under its
 * parts by the tiles' sheet (tiles.css) as a large tile's is; this says the rest of a row that is one.
 */
const SHEET = css`
  /* the tile its own slider: its circle, its words and its readouts stand over the band and take no press — the
     band's is the tile's tap, its hold and its drag — but a circle that answers of its own, which keeps its press */
  .fv-tile--fill > :is(.fv-ico, .fv-tile__text, .fv-tile__end) {
    position: relative;
    z-index: 1;
    pointer-events: none;
  }
  .fv-tile--fill > .fv-ico--tap {
    pointer-events: auto;
  }
  /* inside a card (a room's tiles) the wash is over the page's fill, as an inner tile's ground at rest: never the
     card's own, which would leave the tile no edge */
  .fv-tile--inner.fv-tile--fill.is-on {
    background: color-mix(
      in srgb,
      var(--tone-fill) calc(40% + 0.4 * var(--fluvy-solid, 0%)),
      var(--fluvy-page)
    );
  }
  /* its rounds are quiet until a finger needs them: at rest a disc of an ink at 10 % on whatever passes under it — the
     level, the tile's wash, its ground, the page's fill out of reach — so it is one step off any ground, light or
     dark, never a hole in it nor a slab on it, and no hairline; on a lit tile the tone's ink (the fill's on a solid
     palette), so the disc is a deeper step of the tile's own colour, its glyph in the lit words' ink; else the words'
     ink, both. Under the finger 20 %. A round that is on is lit in its own tone, closed by its tone's hairline, which
     reads on a fill of the same tone */
  .fv-tile {
    --fv-round-ink: var(--fluvy-text);
    --fv-round-disc: var(--fluvy-text);
  }
  .fv-tile.is-on {
    --fv-round-ink: var(--tone-on);
    --fv-round-disc: var(--tone-fill-ink);
  }
  .fv-tile > .lt-bulbs .lt-bulb:not(.fv-ico--off, .is-on) {
    background: color-mix(in srgb, var(--fv-round-disc) 10%, transparent);
    box-shadow: none;
    color: var(--fv-round-ink);
  }
  .fv-tile > .lt-bulbs .lt-bulb:not(.fv-ico--off, .is-on, [aria-disabled='true']):active {
    background: color-mix(in srgb, var(--fv-round-disc) 20%, transparent);
  }
  .fv-tile > .lt-bulbs .lt-bulb.is-on {
    box-shadow: inset 0 0 0 1px var(--fluvy-edge, var(--tone-border, var(--fluvy-border)));
  }
  /* a round with nothing to do now (a blind all the way up cannot open) keeps its place and its disc, its glyph at two
     fifths of the ink; a press on a round is the round's, and the tile under it does not give */
  .fv-tile > .lt-bulbs .lt-bulb[aria-disabled='true']:not(.fv-ico--off, .is-on) {
    color: color-mix(in srgb, var(--fv-round-ink) 40%, transparent);
  }
  .fv-tile--tap:has(> .lt-bulbs .lt-bulb:active) {
    scale: none;
  }
`;

/** A compact tile's line, in the class the tile measures it in. */
const STATE = 'fv-tile fv-tile--compact > fv-tile__state';

/** The rounds' sheet (the rooms') and the line's on a tile's root, after its own, once. */
function wear(root: ShadowRoot): void {
  const sheets = [sheetStyles.rooms.styleSheet, SHEET.styleSheet].filter(
    (sheet): sheet is CSSStyleSheet => Boolean(sheet) && !root.adoptedStyleSheets.includes(sheet!),
  );
  if (sheets.length) root.adoptedStyleSheets = [...root.adoptedStyleSheets, ...sheets];
}

/** The card a tile's line is drawn on: its house and its root, another draw, and what a round's gauge reads through it. */
type LineCard = LitElement &
  GaugeCard & { hass?: HomeAssistant | undefined; config?: TileCardConfig | undefined };

/**
 * What the line reaches of its card (`controlHost`): its states as drawn and its calls, its colours, its actions and
 * its taps, the names it gives, and the entities it reads beside those it watches (a round's, followed).
 */
type LineReach = Pick<
  RowsHost,
  'state' | 'expect' | 'call' | 'accents' | 'run' | 'tapper' | 'name' | 'follow'
>;

/**
 * What the tile says of itself to its line: its width, its words' room and what its name keeps of it, its skin, what a
 * reader hears for it, and its own tap and hold.
 */
export interface LineLook {
  /** Its words' width (`tileWidth`): the card look's tile is its card's, 8 wider (its 20 sides, the words' 16). */
  readonly width: number;
  /** Its words' room beside its circle and its rocker (`wordsRoom`). */
  readonly words: number;
  /** What its name keeps of them beside its rounds: all of a short one, 96 of a long one (a row's rule). */
  readonly name: number;
  /** It sits inside a card (a room's controls): 84 tall. */
  readonly inside: boolean;
  /** It shows as on: the band's ink is the fill's. */
  readonly on: boolean;
  readonly tone: Tone;
  readonly usable: boolean;
  readonly label: string;
  readonly tap: (() => void) | undefined;
  readonly hold: (() => void) | undefined;
}

/** What a tile draws of a line of its own (`lineOf`). */
export interface Line {
  /** Its level as its line says it: under the finger, then as chosen until its entity reports it; none, no slider. */
  readonly level: TileLevel | null;
  /** Its line says its level whatever its entity's state: the level is awake, or a finger moves it. */
  readonly says: boolean;
  /**
   * The band: the tile's ruler in the fill's look, as large as the tile; and the class the tile wears with it, its
   * fill's.
   */
  readonly band: TemplateResult | typeof nothing;
  readonly worn: string;
  /** Its rounds in what its words leave them: the room they take of its row, and their drawing. */
  readonly taken: number;
  readonly rounds: RoundsBlock['template'];
}

/** What a card's line keeps from one draw to the next: its ruler (measured again when a font lands). */
interface Kept {
  readonly ruler: HeadFit['ruler'];
}
const kept = new WeakMap<LitElement, Kept>();

/** A card's own, made with its first line: from then on it hears Home Assistant's yes for a round that asks first. */
function keptOf(card: LitElement): Kept {
  let own = kept.get(card);
  if (!own) {
    own = { ruler: new HeadFit(card).ruler };
    kept.set(card, own);
    card.addEventListener('ll-custom', answered);
  }
  return own;
}

/* the `supported_features` of a blind or a valve, and of a player, that say which control each takes */
const OPEN = 1;
const CLOSE = 2;
const STOP = 8;
const NEXT_TRACK = 32;

/**
 * A kind's own controls (`quick_actions: controls`), as many as `places` hold, each a plain round — its glyph, what a
 * reader hears it named, and one call of its entity's, drawn as it will be until Home Assistant answers; one with
 * nothing to do now keeps its place and takes no tap, and all of them wear the dashed ring out of reach. The sets
 * are small, and each gives way in its own order:
 * - a blind or a valve: open, stop and close, as it takes them; where they do not all hold, open and close (stop
 *   steps aside, as on the Cover card), and where those do not, none — the tile's own tap opens and closes it;
 * - a player: play or pause, then the next track;
 * - a vacuum or a mower: start or pause, then back to its dock.
 * Any other kind has none: a light's tile is its switch and its slider.
 */
function controlsOf(
  hass: HomeAssistant | undefined,
  reach: LineReach,
  view: EntityView,
  places: number,
): Round[] {
  const usable = isUsable(view);
  const state = reach.state(view);
  const { domain } = view;
  /** A control: `service` false where it has nothing to do now; `expects`, the state drawn until the answer. */
  const control = (
    name: MessageKey,
    glyph: GlyphName,
    service: string | false | undefined,
    expects?: string,
  ): Round => ({
    name: localize(hass, name),
    glyph,
    usable,
    on: false,
    level: 0,
    tone: 'neutral',
    accent: undefined,
    switches: false,
    onTap: service
      ? () => {
          if (expects) reach.expect(view.id, expects);
          reach.call(domain, service, {}, view.id);
        }
      : undefined,
    onHold: undefined,
  });
  const supported = (controls: readonly (Round | false)[]): Round[] =>
    controls.filter((round): round is Round => round !== false);
  switch (domain) {
    case 'cover':
    case 'valve': {
      const { fullyOpen, fullyClosed, shown } = motionOf(view, state);
      // one whose state is only assumed (a one-way radio) keeps both directions live, as Home Assistant does
      const live = view.attr<boolean>('assumed_state') === true;
      const ends = supported([
        view.supports(OPEN) &&
          control(
            'cover.open',
            'up',
            (live || !(fullyOpen || shown === 'opening')) && `open_${domain}`,
            'opening',
          ),
        view.supports(CLOSE) &&
          control(
            'cover.close',
            'down',
            (live || !(fullyClosed || shown === 'closing')) && `close_${domain}`,
            'closing',
          ),
      ]);
      // a stop drops an "Opening" still expected of the round beside it
      const all = view.supports(STOP)
        ? [
            ...ends.slice(0, 1),
            control('cover.stop', 'stop', `stop_${domain}`, view.state),
            ...ends.slice(1),
          ]
        : ends;
      return all.length <= places ? all : ends.length <= places ? ends : [];
    }
    case 'media_player': {
      const playing = view.state === 'playing';
      // what a round's tap sends a player: pause, else stop, else off; play; or on, where it sleeps (`flipOf`)
      const flip = flipOf(domain, [view], playing);
      return supported([
        control(
          playing ? 'media.pause' : 'media.play',
          playing ? 'pause' : 'play',
          flip.calls[0]?.service,
          flip.expect,
        ),
        view.supports(NEXT_TRACK) &&
          control('common.next', 'next', !playerOff(state) && 'media_next_track'),
      ]).slice(0, places);
    }
    case 'vacuum':
    case 'lawn_mower': {
      const mower = domain === 'lawn_mower';
      const bits = mower ? MOWER_BITS : VACUUM_BITS;
      const running = mower ? 'mowing' : 'cleaning';
      return supported([
        state === running
          ? view.supports(bits.pause) && control('vacuum.pause', 'pause', 'pause', 'paused')
          : view.supports(bits.start) &&
            control('vacuum.start', 'play', mower ? 'start_mowing' : 'start', running),
        view.supports(bits.dock) &&
          control(
            'vacuum.dock',
            'dock',
            state !== 'docked' && state !== 'returning' && (mower ? 'dock' : 'return_to_base'),
            'returning',
          ),
      ]).slice(0, places);
    }
    default:
      return [];
  }
}

/** The word for a tile's own entity's controls among its rounds: alone, or as a round's set (what an editor writes). */
const CONTROLS = 'controls';
const isControls = (raw: unknown): boolean =>
  raw === CONTROLS || (raw as { readonly group?: unknown } | null)?.group === CONTROLS;

/** A select steps to its next option where its round names no tap: Home Assistant's own `select_next`, which wraps. */
const stepped = (item: RoundSpec, entity: string): RoundSpec => {
  const [domain] = entity.split('.');
  return item.tap_action || (domain !== 'select' && domain !== 'input_select')
    ? item
    : {
        ...item,
        tap_action: {
          action: 'perform-action',
          perform_action: `${domain}.select_next`,
          target: { entity_id: entity },
        },
      };
};

/**
 * A tile's rounds in `places`, in their order, those that do not hold giving way from the end: an entity's round whole
 * (`roundOf`: lit in its tone with a ring of its level, its tap what it stands for — a scene runs, a script, a button,
 * a lock asking before it unlocks, a select stepping on — its hold its details), its own entity's controls as their
 * set gives way (`controlsOf`). A set of a room's (`lights`) is no round of a tile's: it stands for no room.
 */
function roundsFor(
  host: RoundsHost,
  reach: LineReach,
  entries: readonly unknown[],
  view: EntityView,
  places: number,
): Round[] {
  const rounds: Round[] = [];
  for (const raw of entries) {
    const left = places - rounds.length;
    const entry = isControls(raw) ? null : roundEntry(raw);
    if (!entry) rounds.push(...(isControls(raw) ? controlsOf(host.hass, reach, view, left) : []));
    else if (entry.group === 'entity' && entry.entity && left > 0) {
      // its entity is followed while it is drawn: a change of it draws the tile again
      reach.follow(entry.entity);
      rounds.push(roundOf(host, stepped(entry, entry.entity)));
    }
  }
  return rounds;
}

/**
 * What a compact tile draws of a line of its own, asked on every draw of it. `level`: what its slider sets (none: it
 * is no slider) — the band is then the tile's ruler in the fill's look, as large as the tile (76, 84 inside a card or
 * in the Template card's card look, 12 more with its name in two lines, 16 a line of a Template card's line under its
 * name past the first, #352), a still press on it the tile's tap and hold,
 * a drag its level: held on the tile's line while the finger moves and until its entity reports it (`Level`), a drag
 * that wakes its entity drawn awake at once. Its rounds (`quick_actions`) stand in what its words leave beside its
 * name and its figure, the last giving way first, counted by its width, its name and its scale alone, never by what
 * its line says now (a blind's stop never comes and goes as it travels); a state they say is beside its glyph, never
 * under it: the tile's height is its config's.
 */
export function lineOf(
  card: LineCard,
  reach: LineReach,
  item: TileItem,
  view: EntityView,
  level: TileLevel | null,
  look: LineLook,
): Line {
  const root = card.renderRoot as ShadowRoot;
  wear(root);
  const { hass, config } = card;
  let shown = level;
  let says = false;
  let band: Line['band'] = nothing;
  // what its words keep beside its rounds: its name's room and, on a slider, its figure at its widest (its scale's ends
  // as its line writes them), which its line gives way to and never cuts
  let figure = 0;
  if (level) {
    const setting = settingOf(card, view.id);
    const { scale, awake } = level;
    setting.commit = (value) => {
      if (!awake && level.wakes && value > scale.min)
        reach.expect(view.id, toggledState(view.domain, true));
      level.commit(value);
    };
    const { preview } = setting.level;
    // its level as chosen until its entity reports it: where the band stands too, so a step of its − and + moves it
    const held = setting.level.read(level.value);
    const value = preview ?? held;
    const written = (at: number): string =>
      [scaleText(hass, scale, at), scale.unit].filter(Boolean).join(' ');
    says = awake || preview !== null;
    shown = { ...level, value, text: written(value) };
    const { ruler } = keptOf(card);
    figure = Math.max(...[scale.min, scale.max].map((end) => ruler.width(STATE, written(end))));
    const carded = card.hasAttribute('card-look');
    // a Template card's line under the name in more lines than one (#352): a 16 line taller for each past the first
    const more = (Number(card.getAttribute('secondary-lines')) || 1) - 1;
    const tall =
      (look.inside || carded ? 84 : 76) + (twoLines(config) ? NAME_LINE.compact : 0) + more * 16;
    band = html`<fluvy-ruler
      class=${awake ? '' : 'fv-ruler--off'}
      look="fill"
      ?on-fill=${look.on}
      .value=${awake ? held : scale.min}
      .min=${scale.min}
      .max=${scale.max}
      .step=${scale.step}
      .origin=${scale.origin}
      .length=${look.width + (carded ? 8 : 0)}
      .band=${tall}
      .tone=${awake && !level.quiet ? look.tone : 'neutral'}
      ?inactive=${!awake}
      ?wake=${look.usable && level.wakes}
      ?disabled=${!look.usable}
      unit=${scale.unit}
      .label=${`${look.label} · ${level.label}`}
      .format=${(v: number) => scaleText(hass, scale, v)}
      @fluvy-input=${(e: CustomEvent<RulerChangeDetail>) =>
        setting.level.input(e.detail.value, false)}
      @fluvy-change=${(e: CustomEvent<RulerChangeDetail>) => setting.level.set(e.detail.value)}
      @fluvy-cancel=${() => setting.level.cancel()}
      @fluvy-tap=${look.tap}
      @fluvy-hold=${look.hold}
    ></fluvy-ruler>`;
  }
  const entries = [item.quick_actions ?? []].flat();
  const { taken, template }: RoundsBlock = entries.length
    ? roundsAt(card, reach, entries, view, look.words - Math.max(look.name, figure))
    : { taken: 0, template: nothing };
  return {
    level: shown,
    says,
    band,
    worn: level ? ' fv-tile--fill' : '',
    taken,
    rounds: template,
  };
}

/**
 * A tile's rounds in `room` (`roundsFor`), drawn as a room's quick actions are: their kinds' tones, their lights'
 * colours as the card shows a light's, a state beside their glyph.
 */
function roundsAt(
  card: LineCard,
  reach: LineReach,
  entries: readonly unknown[],
  view: EntityView,
  room: number,
): RoundsBlock {
  const root = card.renderRoot as ShadowRoot;
  const { hass, config } = card;
  const host: RoundsHost = {
    hass,
    state: reach.state,
    expect: reach.expect,
    run: reach.run,
    tapper: reach.tapper,
    name: reach.name,
    call: (domain, service, data) => reach.call(domain, service, data, ''),
    accent: (colour) => reach.accents.item(colour),
    look: {
      ...(config?.light_colors === undefined ? {} : { light_colors: config.light_colors }),
      ...(config?.light_whites === undefined ? {} : { light_whites: config.light_whites }),
      beside: true,
    },
    // a tap runs what a person lists at a tile's end on purpose, as a room's quick action does
    toggles: TOGGLE_DOMAINS,
    ruler: keptOf(card).ruler,
    root,
    card,
  };
  return roundsBlock(host, roundsFor(host, reach, entries, view, roundsHeld(room)), room, false);
}
