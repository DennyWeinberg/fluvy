import { isUsable, localize, type EntityView } from '@fluvy/core';
import { glyph, label } from '@fluvy/ui';
import { css, html, nothing, type TemplateResult } from 'lit';
import { Hold } from '../cover/common.js';
import { chipRow, inForce, type Choice } from '../shared/chips.js';
import { menuOf, openMenu } from '../shared/dropdown.js';
import type { TextRuler } from '../shared/fit.js';
import { modeWord } from '../shared/mode-words.js';
import { rowEndStyles } from '../shared/row-end.js';
import {
  effectsListed,
  effectsStyle,
  type EffectNamed,
  type FluvyLightCard,
} from './light-card.js';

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
    margin-top: 8px;
  }

  .lt-effect:disabled {
    outline: 1px dashed var(--fluvy-unavailable-border);
    outline-offset: -1px;
    background: transparent;
    color: var(--fluvy-text-secondary);
    opacity: 1;
  }
`;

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
function offered(view: EntityView, own: readonly EffectNamed[]): readonly EffectNamed[] {
  const listed = view.supports(EFFECT)
    ? (view.attr<unknown[]>('effect_list') ?? []).filter(
        (effect): effect is string => typeof effect === 'string',
      )
    : [];
  if (!own.length) return listed.map((effect) => ({ effect }));
  return isUsable(view) ? own.filter((entry) => listed.includes(entry.effect)) : own;
}

/**
 * The card's effects under their label (`light.effect`), as its config draws them (`effectsStyle`): chips, the one
 * running marked (one the list leaves out among them, marked and still, #202), or the one running in the link-button
 * shape across its column (`width`, laid out on its `ruler`), which opens the list; a choice is the card's to send
 * (`send`). A light out of reach keeps them, still (its value "—"); one that lists none draws nothing.
 */
export function effectsPart(
  card: FluvyLightCard,
  view: EntityView,
  width: number,
  ruler: TextRuler,
  send: (effect: string) => void,
): TemplateResult | typeof nothing {
  const config = card.config;
  const usable = isUsable(view);
  const entries = config ? offered(view, effectsListed(config)) : [];
  if (!config || (usable && !entries.length)) return nothing;
  let hold = holds.get(card);
  if (!hold) holds.set(card, (hold = new Hold<string | null>(card)));
  const running = hold.read(view.attr<string | null>('effect') ?? null);
  const current = usable && running && !RESTING.test(running) ? running : null;
  // an effect by its own name, else Home Assistant's word for it (its formatters are the page's, as it handed them)
  const word = (effect: string): string =>
    entries.find((entry) => entry.effect === effect)?.name ||
    modeWord(card.rawHass, view, 'effect', effect);
  const choose = (effect: string): void => {
    if (!usable || effect === running) return;
    hold.set(effect);
    send(effect);
  };
  const title = localize(card.hass, 'light.effect');
  const style = effectsStyle(config);
  wear(card.renderRoot);
  if (style !== 'dropdown') {
    const chip = (effect: string): Choice => ({
      key: effect,
      label: word(effect),
      active: effect === current,
      unavailable: !usable,
    });
    return html`${label(title)}${chipRow(
      inForce(
        entries.map((entry) => chip(entry.effect)),
        current,
        chip,
      ),
      choose,
      style,
      { ruler, width },
    )}`;
  }
  const value = usable && running ? word(running) : '—';
  return html`${label(title)}<button
      class="fv-btn fv-btn--link in-value lt-effect"
      data-control
      data-target
      aria-label=${`${title} · ${value}`}
      aria-haspopup="listbox"
      aria-expanded="false"
      ?disabled=${!usable}
      @click=${openMenu}
    >
      <span class="in-value__text" data-name>${value}</span>${glyph('down')}</button
    >${menuOf({
      name: title,
      chosen: running ?? '',
      options: entries.map((entry) => ({ value: entry.effect, label: word(entry.effect) })),
      disabled: !usable,
      choose,
    })}`;
}
