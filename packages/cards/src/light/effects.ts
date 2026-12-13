import { isUsable, type EntityView, type HomeAssistant } from '@fluvy/core';
import { glyph, label } from '@fluvy/ui';
import { css, html, nothing, type ReactiveControllerHost, type TemplateResult } from 'lit';
import { Hold } from '../cover/common.js';
import { chipRow, inForce, type Choice } from '../shared/chips.js';
import { menuOf, openMenu } from '../shared/dropdown.js';
import type { TextRuler } from '../shared/fit.js';
import { modeWord } from '../shared/mode-words.js';
import { rowEndStyles } from '../shared/row-end.js';
import { effectsListed, effectsStyle, type LightCardConfig } from './light-card.js';

/*
 * The Light card's effects (D#312): a Hue's candle, fireplace and sparkle, a strip's rainbow, under their label — chips
 * that fill their row, or the one running, whose list opens from it — the one running marked, a choice waking the lamp
 * in it. A chunk of its own, fetched by the first card that shows them; a dashboard whose lights show none never pays
 * for it.
 */

/** A light's `supported_features` bit for its effects. */
const EFFECT = 4;

/** What the light reports while no effect runs: Home Assistant's `off`, an older integration's `None`. */
const RESTING = /^(off|none)$/i;

/**
 * The effect's button across the card's column, as a whole row of chips stands, its list opening from it; out of reach,
 * the dashed ring the chips wear, its "—" in the secondary ink, not faded.
 */
const styles = css`
  .lt-effect {
    width: 100%;
    max-width: none;
  }

  .lt-effect:disabled {
    outline: 1px dashed var(--fluvy-unavailable-border);
    outline-offset: -1px;
    background: transparent;
    color: var(--fluvy-text-secondary);
    opacity: 1;
  }
`;

/** What a card hands its effects: itself, its light, its config and house, its column and ruler, its words, its answer. */
export interface EffectsPart {
  readonly host: ReactiveControllerHost & { readonly renderRoot: Node };
  readonly view: EntityView;
  readonly config: LightCardConfig;
  /** The page's house, as Home Assistant handed it (an effect's name in its words). */
  readonly hass: HomeAssistant | undefined;
  readonly width: number;
  readonly ruler: TextRuler;
  /** The part's label: "Effect". */
  readonly label: string;
  readonly choose: (effect: string) => void;
}

/** The effect each card chose, held until the light reports it (or a few seconds pass). */
const holds = new WeakMap<object, Hold<string | null>>();

/** The row's sheets into a card's shadow root, once, beside its own. */
function wear(root: Node): void {
  if (!(root instanceof ShadowRoot)) return;
  for (const { styleSheet } of [rowEndStyles, styles])
    if (styleSheet && !root.adoptedStyleSheets.includes(styleSheet))
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, styleSheet];
}

/**
 * The effects the card offers: those its config names that the light lists, in the config's order and names, else
 * every one the light lists; the config's own while the light cannot be read. None for a light without effects.
 */
function offered(o: EffectsPart): { readonly effect: string; readonly name?: string }[] {
  const listed = o.view.supports(EFFECT)
    ? (o.view.attr<unknown[]>('effect_list') ?? []).filter(
        (effect): effect is string => typeof effect === 'string',
      )
    : [];
  const own = effectsListed(o.config);
  if (!own.length) return listed.map((effect) => ({ effect }));
  return isUsable(o.view) ? own.filter((entry) => listed.includes(entry.effect)) : own;
}

/**
 * The effects under their label, as the config draws them (`effectsStyle`): chips, the one running marked (one the
 * list leaves out among them, marked and still, #202), or the one running in the link-button shape across the column,
 * which opens the list. A light out of reach keeps them, still (its value "—"); one that lists none draws nothing.
 */
export function effectsPart(o: EffectsPart): TemplateResult | typeof nothing {
  const { host, view } = o;
  const usable = isUsable(view);
  const entries = offered(o);
  if (usable && !entries.length) return nothing;
  let hold = holds.get(host);
  if (!hold) holds.set(host, (hold = new Hold<string | null>(host)));
  const reported = view.attr<string | null>('effect') ?? null;
  const running = hold.read(reported);
  const current = usable && running && !RESTING.test(running) ? running : null;
  const word = (effect: string): string =>
    entries.find((entry) => entry.effect === effect)?.name ??
    modeWord(o.hass, view, 'effect', effect);
  const choose = (effect: string): void => {
    if (!usable || effect === running) return;
    hold.set(effect);
    o.choose(effect);
  };
  const style = effectsStyle(o.config);
  wear(host.renderRoot);
  if (style !== 'dropdown') {
    const chip = (effect: string): Choice => ({
      key: effect,
      label: word(effect),
      active: effect === current,
      unavailable: !usable,
    });
    return html`${label(o.label)}${chipRow(
      inForce(
        entries.map((entry) => chip(entry.effect)),
        current,
        chip,
      ),
      choose,
      style,
      { ruler: o.ruler, width: o.width },
    )}`;
  }
  const value = usable && running ? word(running) : '—';
  return html`${label(o.label)}<button
      class="fv-btn fv-btn--link in-value lt-effect"
      data-control
      data-target
      aria-label=${`${o.label} · ${value}`}
      aria-haspopup="listbox"
      aria-expanded="false"
      ?disabled=${!usable}
      @click=${openMenu}
    >
      <span class="in-value__text" data-name>${value}</span>${glyph('down')}</button
    >${menuOf({
      name: o.label,
      chosen: running ?? '',
      options: entries.map((entry) => ({ value: entry.effect, label: word(entry.effect) })),
      disabled: !usable,
      choose,
    })}`;
}
