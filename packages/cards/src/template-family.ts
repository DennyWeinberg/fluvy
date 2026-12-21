import type { LovelaceCardConfig } from '@fluvy/core';
import type { FamilyEntry } from './energy-family.js';
import { NAME_LINE, twoLines } from './shared/heights.js';

/**
 * The template card, announced at start and defined when its chunk lands (`template-cards.ts`), as the weather card
 * is: what the card picker lists and how tall the card is at a 360 column, without the card itself. Every page
 * carries this file: it stays tiny.
 */

/**
 * One line by default, two or three if capped (#352). An unrestricted note uses the same wrapping
 * as three lines and grows to fit its text, with a separate height calculation below (#363).
 */
export const secondaryLines = (config: LovelaceCardConfig | undefined): number => {
  if (config?.['secondary_lines'] === 'auto') return 3;
  const lines = Number(
    config?.['secondary_lines'] ?? (config?.['multiline_secondary'] === true ? 3 : 1),
  );
  return lines === 2 || lines === 3 ? lines : 1;
};

/**
 * A tile as the tile card draws it: compact (76, the default), mini (108; Mushroom's `layout: vertical` or
 * `vertical: true`) or large (168), or the compact tile in a card's look (84, #220); a small one a line taller with
 * its name in two lines (`name_lines: 2`), and any a line of its words taller for each its line under the name takes
 * past the first (#352: a large tile's 20, a small one's 16).
 */
export const templateHeight = (config: LovelaceCardConfig): number => {
  const variant =
    config['variant'] ?? config['layout'] ?? (config['vertical'] === true ? 'mini' : undefined);
  // The full-width note sits below the 44 px heading with 12 px on each side of its rule.
  // Reserve the written lines. Live answers and wrapped lines can grow beyond that estimate.
  if (
    (config['secondary_lines'] === 'auto' ||
      (config['secondary_lines'] == null && config['multiline_secondary'] === true)) &&
    (variant === undefined ||
      variant === 'compact' ||
      variant === 'card' ||
      variant === 'horizontal')
  ) {
    const text = config['secondary'] ?? (config['entity'] ? 'state' : 'none');
    const count = text && text !== 'none' ? String(text).split('\n').length : 0;
    return (variant === 'card' ? 84 : 76) + (count ? 24 + count * 20 : 0);
  }
  const lines = twoLines(config);
  const more = (secondaryLines(config) - 1) * (variant === 'large' ? 20 : 16);
  return (
    more +
    (variant === 'mini' || variant === 'vertical'
      ? 108 + (lines ? NAME_LINE.mini : 0)
      : variant === 'large'
        ? 168
        : (variant === 'card' ? 84 : 76) + (lines ? NAME_LINE.compact : 0))
  );
};

export const TEMPLATE_FAMILY: readonly FamilyEntry[] = [['fluvy-template-card', templateHeight]];
