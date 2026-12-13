import { describe, expect, it } from 'vitest';
import { filledOf } from './content.js';

/*
 * The part of a map's picture its map fills (#355): what stands out from a clear ground or from the one colour its
 * corners share, to the pixel; a speck left out; nothing where the corners say no ground.
 */

type Rgba = readonly [number, number, number, number];
const CLEAR: Rgba = [0, 0, 0, 0];
const BLUE: Rgba = [32, 115, 185, 255];
const FLOOR: Rgba = [240, 178, 122, 255];
const WALL: Rgba = [93, 109, 126, 255];

/** A picture `width` × `height` of `ground`, with rectangles painted over it: `[x, y, w, h, colour]`. */
function picture(
  width: number,
  height: number,
  ground: Rgba,
  ...painted: ReadonlyArray<readonly [number, number, number, number, Rgba]>
): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < width * height; index += 1) pixels.set(ground, index * 4);
  for (const [x, y, w, h, colour] of painted)
    for (let row = y; row < y + h; row += 1)
      for (let column = x; column < x + w; column += 1)
        pixels.set(colour, (row * width + column) * 4);
  return pixels;
}

describe('the part a map fills', () => {
  it('is what stands on a clear ground, to the pixel', () => {
    // a small Roborock map lost in its picture: a floor walled round, 12 × 20 at (30, 18) of 64 × 96
    const pixels = picture(64, 96, CLEAR, [30, 18, 12, 20, WALL], [31, 19, 10, 18, FLOOR]);
    expect(filledOf(pixels, 64, 96)).toEqual({ x: 30, y: 18, w: 12, h: 20 });
  });

  it('is what stands on the one colour the corners share', () => {
    // Xiaomi Cloud Map Extractor's blue ground, one corner of it under the map
    const pixels = picture(40, 30, BLUE, [0, 0, 6, 6, FLOOR], [10, 8, 20, 14, FLOOR]);
    expect(filledOf(pixels, 40, 30)).toEqual({ x: 0, y: 0, w: 30, h: 22 });
  });

  it('takes a colour a little off the ground for the ground: a compressed picture moves it', () => {
    const pixels = picture(
      40,
      30,
      BLUE,
      [0, 0, 40, 3, [44, 104, 196, 255]],
      [10, 8, 20, 14, FLOOR],
    );
    expect(filledOf(pixels, 40, 30)).toEqual({ x: 10, y: 8, w: 20, h: 14 });
  });

  it('leaves out a speck far from the map', () => {
    const pixels = picture(64, 64, CLEAR, [20, 20, 10, 10, FLOOR], [60, 2, 1, 1, WALL]);
    expect(filledOf(pixels, 64, 64)).toEqual({ x: 20, y: 20, w: 10, h: 10 });
  });

  it('keeps a lone pixel of a small picture, a block of its map', () => {
    const pixels = picture(8, 6, CLEAR, [2, 2, 4, 3, FLOOR], [3, 1, 1, 1, WALL]);
    expect(filledOf(pixels, 8, 6)).toEqual({ x: 2, y: 1, w: 4, h: 4 });
  });

  it('keeps an edge it reaches', () => {
    const pixels = picture(32, 32, CLEAR, [0, 4, 32, 10, FLOOR]);
    expect(filledOf(pixels, 32, 32)).toEqual({ x: 0, y: 4, w: 32, h: 10 });
  });

  it('is none where nothing stands out, or the corners agree on no ground', () => {
    expect(filledOf(picture(16, 16, CLEAR), 16, 16)).toBeUndefined();
    expect(filledOf(picture(16, 16, BLUE), 16, 16)).toBeUndefined();
    // a photograph: every corner its own colour
    const photo = picture(
      16,
      16,
      FLOOR,
      [0, 0, 8, 8, BLUE],
      [8, 0, 8, 8, WALL],
      [0, 8, 8, 8, [10, 200, 40, 255]],
    );
    expect(filledOf(photo, 16, 16)).toBeUndefined();
  });
});
