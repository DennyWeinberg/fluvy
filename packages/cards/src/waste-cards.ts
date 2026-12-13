// the card's words first: they are here before it speaks
import './waste/english.js';
import { registerCard } from '@fluvy/core';
import { WASTE_FAMILY } from './waste-family.js';
import { FluvyWasteCard } from './waste/waste-card.js';

/**
 * The Waste collection card's element: this module is its own chunk, fetched on demand (`index.ts`) and defined as it
 * lands. Its height lives in `waste-family.ts`, which every page carries.
 */
export const CARDS = WASTE_FAMILY.map(
  ([tag]) => [tag, FluvyWasteCard as CustomElementConstructor] as const,
);

for (const [tag, element] of CARDS) registerCard(tag, element);
