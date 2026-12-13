// the card's words first: they are here before it speaks
import './web/english.js';
import { registerCard } from '@fluvy/core';
import { WEB_FAMILY } from './web-family.js';
import { FluvyWebCard } from './web/web-card.js';

/**
 * The web page card's element: this module is its own chunk, fetched on demand (`index.ts`) and defined as it lands.
 * Its height lives in `web-family.ts`, which every page carries.
 */
export const CARDS = WEB_FAMILY.map(
  ([tag]) => [tag, FluvyWebCard as CustomElementConstructor] as const,
);

for (const [tag, element] of CARDS) registerCard(tag, element);
