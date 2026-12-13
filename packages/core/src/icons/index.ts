import { CARD_ICONS, glyphNames, glyphOf } from '@fluvy/ui';
import type { Outline } from './generated-on-demand.js';
import { ICON_PATHS } from './generated.js';

/** The prefix Home Assistant sees: `fluvy:sun`, `fluvy:blinds` … in every icon picker and every `<ha-icon>`. */
export const ICON_SET = 'fluvy';

interface CustomIconHelpers {
  path: string;
  /** What the glyph draws faint (a signal's bars it does not reach): Home Assistant draws it at half its colour. */
  secondaryPath?: string;
  viewBox?: string;
}
interface CustomIconSet {
  getIcon: (name: string) => Promise<CustomIconHelpers>;
  getIconList?: () => Promise<{ name: string; keywords?: string[] }[]>;
}

/**
 * The rest of the set's own glyphs (a fan, the blinds, a garage …), which no page draws at once: fetched the first
 * time Home Assistant asks for one of them.
 */
const rest = (): Promise<typeof import('./generated-rest.js')> => import('./generated-rest.js');

/**
 * The set's other parts (the appliances and the glyph sets of 1.23), which no page needs until Home Assistant asks for
 * one of their icons: their index fetched then, and the part.
 */
const onDemand = (): Promise<typeof import('./on-demand.js')> => import('./on-demand.js');

/** Core's part by any name Home Assistant asks for: one it does not hold (an object's own, `constructor`) has no path. */
const corePath = (name: string): string | undefined =>
  Object.hasOwn(ICON_PATHS, name) ? ICON_PATHS[name as keyof typeof ICON_PATHS] : undefined;

/** A name of the set's own table (`cloud-sun`): core's part holds it, or the rest; any other name is a part's. */
const ownGlyph = (name: string): boolean =>
  (glyphNames as readonly string[]).includes(glyphOf(name));

/**
 * A glyph beyond core's part, from the chunk that holds it; undefined for a name none holds. A fetch that fails draws
 * nothing, as an unknown name does.
 */
const fetched = (name: string): Promise<Outline | undefined> =>
  (ownGlyph(name)
    ? rest().then(({ REST_PATHS }) =>
        Object.hasOwn(REST_PATHS, name) ? REST_PATHS[name as keyof typeof REST_PATHS] : undefined,
      )
    : onDemand().then((part) => part.outlineOf(name))
  ).catch(() => undefined);

/** The loader's stand-in for the set (`loader.js`): it hands the real set over, and notes the names asked of it. */
interface StandIn extends CustomIconSet {
  handOver?: (set: CustomIconSet) => void;
  asked?: ReadonlySet<string>;
}

// The icons asked of the loader's stand-in before the build arrived that core's part does not hold: fetched as core is
// read, ahead of the chunks the page fetches as it starts (the families'), so they draw with those core holds.
const asked = (globalThis as { customIcons?: Record<string, StandIn> }).customIcons?.[ICON_SET]
  ?.asked;
for (const name of asked ?? []) if (!corePath(name)) void fetched(name);

/** The names Home Assistant lists for the set (every part). */
export const iconNames = async (): Promise<readonly string[]> => {
  const [more, parts] = await Promise.all([
    rest().then(
      ({ REST_PATHS }) => Object.keys(REST_PATHS),
      () => [],
    ),
    onDemand().then(
      (part) => part.names(),
      () => [],
    ),
  ]);
  return [...Object.keys(ICON_PATHS), ...more, ...parts];
};

/**
 * The outlines' grid with the set's scale undone (10/9 about the centre, Material's ink): the glyph's own ink, 3..21,
 * as a card draws it beside its strokes (`fluvy-card:`).
 */
const GLYPH_INK = '-1.33 -1.33 26.67 26.67';

/**
 * A glyph of the set as Home Assistant draws it (`fluvy:<name>`; `ink`: as a card draws it, `fluvy-card:<name>`): its
 * outline, and what it draws faint; '' for none.
 */
export async function iconOutline(name: string, ink = false): Promise<CustomIconHelpers> {
  const outline = corePath(name) ?? (await fetched(name)) ?? '';
  const [path, secondaryPath] = typeof outline === 'string' ? [outline] : outline;
  return {
    path,
    ...(secondaryPath ? { secondaryPath } : {}),
    viewBox: ink ? GLYPH_INK : '0 0 24 24',
  };
}

/**
 * Registers the fluvy glyphs as a Home Assistant icon set through the frontend's public
 * `window.customIcons` API (the one HACS icon packs use). The paths are the stroke glyphs of the
 * cards outlined to fills at build time, on the same 24 grid, so `fluvy:sun` in the sidebar is the
 * sun of the tile. Unknown names draw nothing rather than throwing inside `<ha-icon>`. Beside it, unlisted, the same
 * set on the glyphs' own ink (`fluvy-card:`), which a card draws a glyph no chunk has added through.
 */
export function registerIcons(): void {
  const host = window as unknown as { customIcons?: Record<string, StandIn> };
  host.customIcons ??= {};
  const waiting = host.customIcons[ICON_SET];
  if (waiting && !waiting.handOver) return; // the real set is already there
  // the set as Fluvy's cards draw it, unlisted
  host.customIcons[CARD_ICONS] ??= { getIcon: (name) => iconOutline(name, true) };
  const set: CustomIconSet = {
    getIcon: (name) => iconOutline(name),
    // the picker reads a name's own words itself (`battery-low` by "battery"); the part adds what else finds it
    getIconList: async () => {
      const words = await onDemand().then(
        (part) => part.keywordsOf,
        () => () => [],
      );
      return (await iconNames()).map((name) => ({ name, keywords: words(name) }));
    },
  };
  host.customIcons[ICON_SET] = set;
  // the loader's stand-in (registered before the app rendered) answers the icons asked of it meanwhile
  waiting?.handOver?.(set);
}
