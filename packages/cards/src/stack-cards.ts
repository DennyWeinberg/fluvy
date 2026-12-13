// the card's words first: they are here before it speaks
import './stack/english.js';
import { registerCard } from '@fluvy/core';
import { STACK_FAMILY } from './stack-family.js';
import { FluvyStackCard } from './stack/stack-card.js';

/**
 * The Stack card's element: this module is its own chunk, fetched on demand (`index.ts`) and defined as it lands. Its
 * height lives in `stack-family.ts`, which every page carries.
 */
export const CARDS = STACK_FAMILY.map(
  ([tag]) => [tag, FluvyStackCard as CustomElementConstructor] as const,
);

for (const [tag, element] of CARDS) registerCard(tag, element);
