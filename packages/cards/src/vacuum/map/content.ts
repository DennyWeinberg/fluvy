import type { Part } from './frame.js';

/*
 * The part of a map's picture its map fills (#355, `map.crop`): what stands out from the picture's ground, read off a
 * canvas once a picture is shown. A robot's map is drawn on a clear ground (Roborock's, Dreame's) or on one colour
 * (Xiaomi Cloud Map Extractor's blue), so the ground is what the picture's corners agree on; where they do not, there
 * is no telling, and the picture is shown whole. A big picture is read at most `SAMPLE` pixels across, each read
 * pixel one of its own (no blending, which would make colours of none), and the part it finds grown by one read pixel
 * each way, so a thin wall between two read ones is never cut.
 */

/** The most pixels a picture is read across or down. */
const SAMPLE = 512;
/** Under this opacity (of 255) a pixel is the clear ground. */
const CLEAR = 16;
/** Two colours this near in each channel are one: a picture's own compression moves them a little. */
const NEAR = 24;
/** A line of the picture with fewer pixels than this standing out holds a speck, not the map. */
const LEAST = 2;
/** A picture under this many pixels across or down draws its map in blocks of a pixel each: no pixel is a speck. */
const SMALL = 64;

/** One canvas for every map on the page: its pixels are read, never shown. */
let canvas: HTMLCanvasElement | undefined;

/**
 * The part of `pixels` (`width` × `height`, four bytes a pixel as a canvas gives them) that stands out from its
 * ground, in its pixels, to the pixel; none where nothing does or the corners do not agree on a ground.
 */
export function filledOf(
  pixels: Readonly<Uint8ClampedArray>,
  width: number,
  height: number,
): Part | undefined {
  const alpha = (index: number): number => pixels[index * 4 + 3] ?? 0;
  const near = (a: number, b: number): boolean => {
    for (let channel = 0; channel < 4; channel += 1)
      if (Math.abs((pixels[a * 4 + channel] ?? 0) - (pixels[b * 4 + channel] ?? 0)) > NEAR)
        return false;
    return true;
  };
  const corners = [0, width - 1, (height - 1) * width, height * width - 1];
  // the ground: clear where three corners are (-1), else the corner whose colour three of them share
  const ground =
    corners.filter((corner) => alpha(corner) < CLEAR).length >= 3
      ? -1
      : corners.find((corner) => corners.filter((other) => near(corner, other)).length >= 3);
  if (ground === undefined) return undefined;
  const rows = new Uint32Array(height);
  const columns = new Uint32Array(width);
  for (let y = 0, index = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1, index += 1)
      if (alpha(index) >= CLEAR && !(ground >= 0 && near(index, ground))) {
        rows[y] = (rows[y] ?? 0) + 1;
        columns[x] = (columns[x] ?? 0) + 1;
      }
  // the first and the last line that hold more than a speck, each way
  const least = Math.min(width, height) < SMALL ? 1 : LEAST;
  const ends = (counts: Uint32Array): readonly [number, number] => {
    const held = [...counts.keys()].filter((line) => (counts[line] ?? 0) >= least);
    return [held[0] ?? -1, held[held.length - 1] ?? -1];
  };
  const [[top, bottom], [left, right]] = [ends(rows), ends(columns)];
  return top < 0 || left < 0
    ? undefined
    : { x: left, y: top, w: right + 1 - left, h: bottom + 1 - top };
}

/**
 * The part of a shown picture its map fills, in the picture's own pixels; none where it cannot be read (a picture
 * from another site keeps its pixels from the page's canvas) or nothing in it stands out.
 */
export function contentOf(image: HTMLImageElement): Part | undefined {
  const { naturalWidth: width, naturalHeight: height } = image;
  if (!width || !height) return undefined;
  const step = Math.max(1, Math.ceil(Math.max(width, height) / SAMPLE));
  const [across, down] = [Math.ceil(width / step), Math.ceil(height / step)];
  try {
    canvas ??= document.createElement('canvas');
    Object.assign(canvas, { width: across, height: down });
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return undefined;
    context.imageSmoothingEnabled = false;
    context.drawImage(image, 0, 0, across, down);
    const part = filledOf(context.getImageData(0, 0, across, down).data, across, down);
    if (!part) return undefined;
    // read pixel by pixel, the part is exact; read one in `step`, it takes one more each way
    const grow = step > 1 ? 1 : 0;
    const x = Math.max(0, part.x - grow) * step;
    const y = Math.max(0, part.y - grow) * step;
    return {
      x,
      y,
      w: Math.min(width, (part.x + part.w + grow) * step) - x,
      h: Math.min(height, (part.y + part.h + grow) * step) - y,
    };
  } catch {
    // a picture from another site: shown whole
    return undefined;
  }
}
