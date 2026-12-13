import { TONES, type Tone } from '@fluvy/ui';

/*
 * A colour said in words — a template card's answer (1.10), an Items card's value's (1.27, #272): a tone of the
 * palette by its name, or a colour as the card's palette draws it. The rounds' chunk's, fetched as the bundle starts,
 * as a round's colour by template reads it too (#356).
 */

/** A colour a word gives: a tone of the palette (`heat`, `warning`), or a colour as the card's palette draws it. */
export interface WordColour {
  readonly tone?: Tone;
  readonly color?: string;
}

/**
 * The colour a word gives: a tone by its name, else what `pick` (the card's `accents.pick`) makes of it on the
 * palette the card wears — a Home Assistant colour's name, `#rrggbb`, `rgb(…)`, `primary` — as the hex it draws, or
 * nothing for a word no colour answers to.
 */
export function colourOf(text: string, pick: (choice: string) => string | undefined): WordColour {
  const word = text.trim();
  if ((TONES as readonly string[]).includes(word)) return { tone: word as Tone };
  const color = word ? pick(word) : undefined;
  return color ? { color } : {};
}

/** What a card's palette is asked of a colour said in words: the hex it draws a colour in, the ink a figure is said in. */
interface Inks {
  pick(choice: string): string | undefined;
  ink(source: string): string;
}

/**
 * A colour said in words as a figure's ink (`data-ink`): a tone of the palette, or a colour as the card's palette draws
 * it (`colourOf`); none for the neutral, or a word no colour answers to. An Items card's value's (#272), and a reading's
 * (1.28, `readings.ts`).
 */
export function inkOf(accents: Inks, colour: string | undefined): string | undefined {
  const { tone, color } = colour ? colourOf(colour, (choice) => accents.pick(choice)) : {};
  const source = tone === 'neutral' ? undefined : (tone ?? color);
  return source ? accents.ink(source) : undefined;
}
