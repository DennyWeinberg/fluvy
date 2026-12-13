import { PARTS, type Outline } from './generated-on-demand.js';

export { keywordsOf } from './keywords.js';

/*
 * The set's glyph sets beyond its own table, which no page needs until Home Assistant asks for one: this chunk holds
 * the index of the set's other parts (the appliances, the levels, energy, devices, climate, safety, outdoors, home,
 * rooms), each fetched the first time one of its glyphs is asked for, and the words the icon picker finds each glyph by.
 */

/** The part that holds a name, by the names each holds. */
const partOf = (name: string): (typeof PARTS)[string] | undefined =>
  Object.values(PARTS).find(([held]) => held.split(' ').includes(name));

/** Every name the parts hold. */
export const names = (): string[] => Object.values(PARTS).flatMap(([held]) => held.split(' '));

/** A glyph by its name, its part fetched the first time; undefined for a name no part holds. */
export async function outlineOf(name: string): Promise<Outline | undefined> {
  const part = partOf(name);
  return part ? (await part[1]()).PATHS[name] : undefined;
}
