import type { LovelaceCardConfig } from '@fluvy/core';
import type { FamilyEntry } from './energy-family.js';
import { muted } from './shared/head-lines.js';
import {
  CHIP_GLYPH,
  chipBlock,
  chipRows,
  COLUMN,
  columnOf,
  entryCount,
  HALF_COLUMN,
  iconBlock,
  iconColumns,
  optionBlock,
  optionRows,
  rowsOf,
} from './shared/heights.js';
import { pretty } from './shared/mode-words.js';
import {
  deviceHeights,
  deviceParts,
  deviceSections,
  partsHeight,
  partsOf,
} from './shared/parts.js';

/**
 * The Thermostat card, announced at start and defined when its chunk lands (`climate-cards.ts`), as the Vacuum card
 * is: what the card picker lists and how tall the card is at a 360 column, without the card itself; and the way to
 * what says what a thermostat is doing, for the cards every page carries. Every page carries this file: it stays
 * tiny.
 */

/**
 * What says what a thermostat is doing (`thermostat/doing.ts`, 1.21, #185), once it has landed: a chunk of its own
 * (`doing`, 1.29), fetched as the bundle starts without the card's; `null` where it cannot be fetched.
 */
type Reading = typeof import('./thermostat/doing.js');
let reading: Reading | null | undefined;
let fetching: Promise<unknown> | undefined;

/** Fetches the reading, once: as the bundle starts, so a tile asked to say it does from its first render. */
export const loadDoing = (): Promise<unknown> =>
  (fetching ??= import('./thermostat/doing.js').then(
    (module) => (reading = module),
    () => (reading = null),
  ));

/**
 * The reading for a card every page carries that is asked to say what a thermostat is doing (a climate's tile, a
 * room's climate row): none until it has landed — the card says the state, as before, and draws again as it lands.
 */
export function doingReading(host: { requestUpdate(): void }): Reading | undefined {
  if (reading === undefined) void loadDoing().then(() => host.requestUpdate());
  return reading ?? undefined;
}

/** Unless the config lists its own, a water heater shows its first six operations, a humidifier Off and five modes. */
export const SHOWN = 6;
/** The modes a thermostat is counted with where the house is not there to say (a missing one draws these). */
export const DEFAULT_MODES: readonly string[] = ['off', 'heat', 'cool'];

/** What a thermostat offers as the house describes it: its modes, presets and fan speeds, a range (a low, a high). */
export interface ThermostatOffers {
  readonly modes: readonly string[];
  readonly presets: readonly string[];
  readonly fans: readonly string[];
  readonly range: boolean;
}
/** Where the house is not there to say, or has not described the entity: Off · Heat · Cool, nothing more. */
const UNDESCRIBED: ThermostatOffers = { modes: DEFAULT_MODES, presets: [], fans: [], range: false };

/**
 * What leaves the thermostat's head with nothing in it besides its circle and its name (#259): its line and its badge
 * asked away, and no battery asked for, whose low charge leads the line.
 */
export const thermostatQuiet = (config: LovelaceCardConfig | undefined): boolean =>
  muted(config) && !config?.['battery_entity'] && !config?.['show_battery'];

/**
 * The Thermostat card's parts (#284), as `sections` names them, in the order it draws them where a config names none:
 * its head, its target (the dial, or the value row and its ruler), its readings, its modes, its presets, its fan
 * speeds, the person's own keys, its extra rows, the quick actions.
 */
export const THERMOSTAT_SECTIONS = deviceSections('target', 'readouts', 'modes', 'presets', 'fan');
export type ThermostatSection = (typeof THERMOSTAT_SECTIONS)[number];

/**
 * The parts a thermostat's config draws, in its order (#284): the ones `sections` names, each once, else its head, its
 * target, its readings where it lists any, its modes, its presets and its fan speeds unless hidden, the keys under
 * them, its rows and the quick actions.
 */
export const thermostatSections = (config: LovelaceCardConfig): ThermostatSection[] =>
  partsOf(config, THERMOSTAT_SECTIONS, {
    ...deviceParts(config, true),
    target: true,
    readouts: entryCount(config, ['readouts']) > 0,
    modes: config['show_modes'] !== false,
    presets: config['show_presets'] !== false,
    fan: config['show_fan'] !== false,
  });

/**
 * The card's height at a 360 column, or the part of one `grid_options.columns` asks, for the automatic dashboard's
 * columns: its parts (`thermostatSections`) in their order (#284) — the head; the dial (200, 256 with its stepper), or
 * the readout over its ruler (168; two rulers for a range, 96 more), the compact card's readout alone (64; its stepper
 * 12 under it, 120, in a column under `HALF_COLUMN`: half a section) — the same row whichever figure it makes large
 * (`focus`); the
 * readings (`readouts`: one row of up to four, 44); the modes under their label — tiles in rows of 84 (three a row,
 * two where a word is long: `optionRows`), icons in rows of 44 by their count alone (`iconColumns`), chips in rows of
 * 44 — and the presets and the fan speeds as rows of chips, each under its label; the keys, the rows it lists (#262),
 * the quick actions. The modes are the config's, else what the entity offers as the house describes it
 * (`house-heights.ts`); the presets and the fan speeds are the entity's. A card that keeps to the essentials while off
 * is reserved its height when on. A head left with nothing in it goes, with the 16 under it (#259).
 */
export function thermostatHeight(
  config: LovelaceCardConfig,
  offers: ThermostatOffers = UNDESCRIBED,
): number {
  const id = config['entity'];
  const domain = typeof id === 'string' ? id.slice(0, id.indexOf('.')) : 'climate';
  const variant = config['variant'];
  // a range (its low and its high) draws the ruler twice: 96 more (the bubble row goes, each ruler keeps its label)
  const target =
    variant === 'compact'
      ? 64 + (config['show_stepper'] !== false && columnOf(config) < HALF_COLUMN ? 12 + 44 : 0)
      : variant === 'ruler'
        ? 168 + (offers.range ? 96 : 0)
        : config['show_stepper'] === false
          ? 200
          : 256;
  const asked = config['modes'];
  const shown =
    Array.isArray(asked) && asked.length
      ? (asked as readonly string[]).filter((m) => offers.modes.includes(m === '__off' ? 'off' : m))
      : domain === 'climate'
        ? offers.modes
        : offers.modes.slice(0, SHOWN);
  const words = shown.map((m) => pretty(m.replace('_', '/')));
  // a mode's chip carries its glyph, which a row of content-sized chips wraps by (a preset's and a fan speed's carry
  // their words alone); a filled row's columns are its words', these English ones already wider than the card's own;
  // each block as a part, the 16 over its label the gap over the part (none where it draws nothing)
  const part = (block: number): number | null => (block ? block - 16 : null);
  const chips = (items: readonly string[], asked: unknown, glyph = 0): number | null => {
    const style = asked === 'chips' ? 'chips' : 'full';
    return part(
      chipBlock(chipRows(items, style, COLUMN, undefined, style === 'chips' ? glyph : 0), style),
    );
  };
  const style = config['modes_style'] ?? 'tiles';
  return partsHeight(thermostatSections(config), {
    ...deviceHeights(config, thermostatQuiet(config)),
    target,
    readouts: 44,
    modes: !shown.length
      ? null
      : style === 'tiles'
        ? part(optionBlock(optionRows(words)))
        : style === 'icons'
          ? part(iconBlock(rowsOf(shown.length, iconColumns(shown.length))))
          : chips(words, style, CHIP_GLYPH),
    presets: chips(offers.presets.map(pretty), config['preset_style']),
    fan: chips(offers.fans.map(pretty), config['fan_style']),
  });
}

export const CLIMATE_FAMILY: readonly FamilyEntry[] = [['fluvy-thermostat-card', thermostatHeight]];
