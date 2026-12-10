import { localize } from '@fluvy/core';
import { batteryLevel, clickPress, holdKey, preventMenu, startPress } from '@fluvy/ui';
import { css, html, nothing, type TemplateResult } from 'lit';
import { durationShort } from '../helpers/datetime.js';
import type { PartsHost } from '../shared/base.js';
import { changedAt } from '../shared/since.js';
import { Ticker } from '../shared/ticker.js';
import { FACE, type FluvyPeopleCard, type Person } from './people-card.js';

/*
 * The People card's compact row (1.29, #351), in a chunk of its own, fetched by the first card asked for it: everyone
 * in a short row of faces across the card, so a phone shows who is where without a scroll. A card in its grid or its
 * rows never pays for it, and draws as it always did.
 */

const DASH = '—';
/** What a face's words keep clear of the next face's: 2 a side. */
const SIDES = 4;

/**
 * The row's sheet. Its faces stand in equal columns across the card, a face's 44 over its name and its state in the
 * mini tile's words (13/600 and 12/500, 16 lines); its battery a badge on the face's top right corner as its presence
 * dot is on its bottom right. A person's own colour is the ring of the grid's faces, drawn inside the face's edge (2
 * of it, 2 clear of the picture): faces 4 apart keep it clear of each other.
 */
const SHEET = css`
  .pc-faces {
    display: grid;
    grid-template-columns: repeat(var(--pc-columns), minmax(0, 1fr));
    row-gap: 16px;
    margin-top: 16px;
  }
  .pc-faces > .am-person {
    padding: 0 2px;
  }
  .pc-face {
    position: relative;
    width: 44px;
    height: 44px;
  }
  .pc-faces .am-person__name {
    font-size: 13px;
    line-height: 16px;
  }
  .pc-faces .am-person__state,
  .pc-time {
    font-size: 12px;
    font-weight: 500;
    line-height: 16px;
  }
  .pc-time {
    max-width: 100%;
    white-space: nowrap;
    color: var(--fluvy-text-secondary);
    font-variant-numeric: tabular-nums;
  }
  /* the phone's battery: the battery part's glyph alone, its level drawn in it, low in the warning ink, on its charger
     a bolt across it; its edge on the presence dot's ring, over the initials' capitals, inside the face's column */
  .pc-badge {
    position: absolute;
    top: -4px;
    right: -2px;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 20px;
    border-radius: var(--fluvy-radius-pill, 9999px);
    background: var(--fluvy-card);
    box-shadow: inset 0 0 0 1px var(--fluvy-border);
  }
  .pc-badge > .fv-battery {
    gap: 0;
    margin-top: 0;
  }
  .pc-badge > .fv-battery > span {
    display: none;
  }
  /* a phone that says nothing: its glyph empty in the disabled ink, never read as a flat battery */
  .pc-badge.is-unread > .fv-battery {
    color: var(--fluvy-text-disabled);
  }
  /* a line in a state's place says it in the state's ink, unless it is given a colour of its own */
  .pc-faces .am-line:not([data-ink]) {
    color: inherit;
  }
  .pc-faces [data-accent] .am-avatar::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    box-shadow:
      inset 0 0 0 2px var(--fluvy-accent),
      inset 0 0 0 4px var(--fluvy-card);
  }
  .pc-faces .am-avatar__dot {
    z-index: 1;
  }
`;

/** The row's sheet on the card's root, after its own, once. */
function wear(root: Node): void {
  const sheet = SHEET.styleSheet;
  if (!(root instanceof ShadowRoot) || !sheet || root.adoptedStyleSheets.includes(sheet)) return;
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
}

/** The cards whose faces say how long, kept on the minute by a ticker of their own. */
const ticking = new WeakSet<FluvyPeopleCard>();

/** Where a person is: their zone, unless the card hides zones (`show_zone: false`), else their word. */
const whereOf = (card: FluvyPeopleCard, person: Person): string =>
  (card.config?.show_zone === false ? '' : person.zone) || person.word;

/**
 * A person's state in a face's `room`, whole: where they are, else their word ("Away" where a zone's name does not
 * hold); out of reach "Unavailable" where Home Assistant's own word does not; a dash where nothing does, read with
 * their name. Never cut, and never what makes the card taller: the presence dot says home or away.
 */
function stateIn(card: FluvyPeopleCard, person: Person, room: number): string {
  const words = [
    whereOf(card, person),
    person.word,
    person.presence === 'off' ? localize(card.hass, 'state.unavailable') : '',
  ];
  return (
    words.find(
      (word) => word && card.headFit.ruler.width('pc-faces > am-person__state', word) <= room,
    ) ?? DASH
  );
}

/** How long a person has been as they are ("2 h"), where the card asks (`show_time: true`); '' out of reach. */
function timeOf(card: FluvyPeopleCard, person: Person): string {
  if (card.config?.show_time !== true || person.view.status !== 'ok') return '';
  const changed = changedAt(card.hass, person.view, person.item.since);
  return changed && !Number.isNaN(changed.getTime())
    ? durationShort(card.hass, changed, card.now())
    : '';
}

/**
 * The compact row: everyone across the card in equal columns, as many to a row as hold a face (`FACE`), the people
 * shared evenly among the rows they take, each row in the same columns, a short last row from the first. A face is
 * the card's button for its person, as the grid's is: their face with their presence dot and, where it is shown, their
 * phone's battery as a badge; their name (their own words, which may end in an ellipsis); their state, or their line
 * in its place where they have one (#303); and how long they have been as they are, where the card asks.
 */
export function faces(
  card: FluvyPeopleCard,
  host: PartsHost,
  people: readonly Person[],
): TemplateResult {
  wear(card.renderRoot);
  const width = host.width();
  const most = Math.max(1, Math.floor(width / FACE));
  const columns = Math.ceil(people.length / Math.ceil(people.length / most));
  const room = width / columns - SIDES;
  const ruler = card.headFit.ruler;
  if (card.config?.show_time === true && !ticking.has(card)) {
    ticking.add(card);
    new Ticker(card, () => true);
  }
  return html`<div class="pc-faces" data-align="center" style="--pc-columns:${columns}">
    ${people.map((person) => {
      const { onTap, onHold } = host.press(person.item, person.view.id);
      // their line takes their state's place where it says something (#303), the state read with it
      const own = card.line(person, room, true);
      const state = stateIn(card, person, room);
      const time = timeOf(card, person);
      const shown = time && ruler.width('pc-time', time) <= room ? time : '';
      const battery =
        person.battery === undefined
          ? ''
          : localize(card.hass, 'climate.battery', { value: card.batteryFigure(person) });
      return html`<button
        class="am-person"
        data-target
        data-accent=${host.accents.item(person.item.color) ?? nothing}
        aria-label=${[person.name, whereOf(card, person), own?.said, battery, time]
          .filter(Boolean)
          .join(' · ')}
        .fvTap=${onTap}
        .fvHold=${onHold}
        @pointerdown=${startPress}
        @click=${clickPress}
        @contextmenu=${preventMenu}
        @keydown=${holdKey(onHold)}
      >
        <span class="pc-face"
          >${card.renderAvatar(person)}${
            person.battery === undefined
              ? nothing
              : html`<span class="pc-badge ${person.battery === null ? 'is-unread' : ''}"
                  >${batteryLevel(person.battery, '', person.charging)}</span
                >`
          }</span
        >
        <span class="am-person__name">${person.name}</span>
        <span class="am-person__state">${own?.drawn ?? state}</span>
        ${card.config?.show_time === true ? html`<span class="pc-time">${shown}</span>` : nothing}
      </button>`;
    })}
  </div>`;
}
