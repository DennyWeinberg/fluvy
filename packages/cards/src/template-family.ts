import type { LovelaceCardConfig } from '@fluvy/core';
import type { FamilyEntry } from './energy-family.js';
import { NAME_LINE, twoLines } from './shared/heights.js';

/**
 * The template card, announced at start and defined when its chunk lands (`template-cards.ts`), as the weather card
 * is: what the card picker lists and how tall the card is at a 360 column, without the card itself. Every page
 * carries this file: it stays tiny.
 */

/**
 * The lines its words under the name may take (#352): one (the default), two or three (`secondary_lines`; Mushroom's
 * `multiline_secondary: true`, the most).
 */
export const secondaryLines = (config: LovelaceCardConfig | undefined): number => {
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
