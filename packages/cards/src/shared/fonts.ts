import { FACES_ADDED } from '@fluvy/core';
import type { ReactiveController, ReactiveControllerHost } from 'lit';

/**
 * `document.fonts.ready`, read once until faces start loading again: the browser lays the page out to answer it (13 ms
 * a read in a dashboard's editor), so cards attached one by one would each lay the page out before they are drawn —
 * Home Assistant's card picker attaches its previews each in a microtask of its own, which a cache of one microtask
 * did not cover. The promise is the same one until faces start loading (`loading`), when it is read again.
 */
let ready: Promise<FontFaceSet> | undefined;
function fontsReady(): Promise<FontFaceSet> {
  return (ready ??= document.fonts.ready);
}

/**
 * What tells a card the faces it measured on changed: faces finished loading (`loadingdone`), or one of ours, loaded
 * first, was added (`FACES_ADDED`: that fires no `loadingdone`). Told by events, not read off `document.fonts` as a
 * card attaches: its `size`, like its `ready`, recomputes the page's styles (42 ms for the card picker's previews).
 */
const CHANGED = ['loadingdone', FACES_ADDED] as const;

/** How many times the faces changed (`CHANGED`) since the first card listened: what a card that settled measured on. */
let changes = 0;
/** The cards in the page, each told at once when the faces change: one listener for the page, never one a card. */
const listening = new Set<FontsSettled>();
let watching = false;
function watchFaces(): void {
  if (watching) return;
  watching = true;
  document.fonts.addEventListener('loading', () => (ready = undefined));
  for (const type of CHANGED)
    document.fonts.addEventListener(type, () => {
      changes++;
      for (const settled of listening) settled.settle(false);
    });
}

/**
 * The cards that measure again at the next frame, each with whether its safety net asked: the page's one frame, so
 * every card measures in the same pass (their pills fitted together, a width one measured read back by the next) and
 * the page is laid out once for them, never once a card (#338).
 */
const due = new Map<FontsSettled, boolean>();
/** The cards whose safety net waits, all of it run at once 1.2 s after the first of them connected. */
const netted = new Set<FontsSettled>();

/**
 * How many cards are still to measure again on the faces: their safety net waiting, or the frame a face's landing
 * asked for. None once every card in the page has measured on the faces it draws with. The playground's word to its
 * tools that a page is at rest (`fluvyResting`) reads it; no card does.
 */
export const refitsPending = (): number => netted.size + due.size;

/**
 * Re-runs a card's text fitting when a web font may have changed its layout. A card measures laid-out
 * text (a greeting's size tier, a readout's label, a head's pills), so it measures again when a font
 * finishes loading — one frame later, because a face becomes usable for layout a frame after the event
 * says so — at `document.fonts.ready`, and once more as a safety net for a face that loaded before the card listened
 * (or one of ours added, `FACES_ADDED`): 1.2 s after the first of the cards attached with it, which measure again
 * together. Every card of the page measures in the same frame. Create it once, in the card's constructor: it registers
 * itself with the card and lives as long as the card.
 *
 * A card that settled (its safety net ran) and is only put back in the page, with no face loaded since, measures
 * nothing again: Home Assistant's card picker moves every preview it lists at each keystroke of its search, and two
 * draws of each preview at every move made the search crawl.
 */
export class FontsSettled implements ReactiveController {
  /** The faces' changes (`changes`) the card last settled at with its safety net; -1 until it has. */
  private settledAt = -1;

  /** `onSettle` measures afresh; by default the card simply draws again (its fitting runs in its render). */
  constructor(
    host: ReactiveControllerHost,
    private readonly onSettle: () => void = () => host.requestUpdate(),
  ) {
    host.addController(this);
  }

  /** Measures again at the page's next frame (`due`), with every card asked to. */
  settle(asNet: boolean): void {
    if (!due.size) requestAnimationFrame(FontsSettled.settleDue);
    due.set(this, asNet || (due.get(this) ?? false));
  }

  private static readonly settleDue = (): void => {
    const settling = [...due];
    due.clear();
    for (const [settled, asNet] of settling) {
      if (asNet) settled.settledAt = changes;
      settled.onSettle();
    }
  };

  /** The faces are ready: measures again, where the card is still in the page. */
  private readonly run = (): void => {
    if (listening.has(this)) this.settle(false);
  };

  hostConnected(): void {
    if (typeof document === 'undefined' || !document.fonts) return;
    watchFaces();
    listening.add(this);
    // only moved: the faces are the ones it settled on, its text measures the same (a face still loading says so when
    // it is done, `listening`)
    if (this.settledAt === changes) return;
    void fontsReady().then(this.run);
    if (!netted.size)
      setTimeout(() => {
        for (const settled of netted) settled.settle(true);
        netted.clear();
      }, 1200);
    netted.add(this);
  }

  hostDisconnected(): void {
    listening.delete(this);
    netted.delete(this);
    due.delete(this);
  }
}
