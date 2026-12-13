import type { Point } from './calibration.js';

/*
 * Where the map's picture stands on its plate, and back (#355): the part of it shown (the whole picture, or the box
 * its map fills where the config crops it), turned clockwise a quarter at a time, laid whole in the plate (a margin
 * round it where it is cropped), then enlarged and carried by a hand (`PanZoom`'s zoom and corner). One affine map of
 * the plane and its inverse: every place on the map — a room, a saved zone, a name, the pin, a finger — goes through
 * it, so what is drawn over the picture follows it whatever it is turned or cropped to.
 */

/** A quarter turn clockwise, in degrees: what `map.rotate` takes. */
export type Turn = 0 | 90 | 180 | 270;
export const TURNS: readonly Turn[] = [0, 90, 180, 270];

/** A part of the picture: its top left corner and its size, in its own pixels. */
export interface Part {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** How the picture is laid: the part of it shown where it is cropped (else all of it, edge to edge), and its turn. */
export interface Lay {
  readonly part?: Part | undefined;
  readonly turn: Turn;
}

/** A hand's zoom and where the enlarged picture's corner stands, in the plate's pixels (`PanZoom`). */
export interface View {
  readonly zoom: number;
  readonly x: number;
  readonly y: number;
}

/** A cropped map keeps this far from its plate's edges. */
export const MARGIN = 12;

/** A quarter turn's own entries, as CSS's `matrix(a, b, c, d)` writes them: x' = a x + c y, y' = b x + d y. */
type Quarter = readonly [a: number, b: number, c: number, d: number];

/**
 * Each turn: its entries, and where the part's corner lands once the part (`w` × `h`, its corner at the origin) is
 * turned about it, measured from the turned part's own corner.
 */
const TURNED: Readonly<Record<Turn, (w: number, h: number) => readonly [Quarter, Point]>> = {
  0: () => [
    [1, 0, 0, 1],
    [0, 0],
  ],
  90: (_w, h) => [
    [0, 1, -1, 0],
    [h, 0],
  ],
  180: (w, h) => [
    [-1, 0, 0, -1],
    [w, h],
  ],
  270: (w) => [
    [0, -1, 1, 0],
    [0, w],
  ],
};

/** The picture laid on its plate, a hand's zoom and carry over it. */
export interface Frame {
  /** How many of the plate's pixels one of the picture's takes, before a hand enlarges it. */
  readonly scale: number;
  /** The part shown as it lies on the plate, turned, before a hand enlarges it. */
  readonly box: Part;
  /**
   * The picture's own box on the plate where it is cropped or turned: its size there and the CSS that turns and
   * places it (its corner as its origin). None where it is whole and upright, which `object-fit: contain` lays alone.
   */
  readonly css?: { readonly width: number; readonly height: number; readonly transform: string };
  /** A pixel of the picture as a spot of the plate, as a hand left it. */
  readonly toPlate: (point: Point) => Point;
  /** A spot of the plate as a pixel of the picture. */
  readonly toPicture: (point: Point) => Point;
}

/**
 * The picture (`natural`: its own size) laid on a plate of `plate`: its part turned, as large as the plate holds it
 * (less the margin where it is cropped) and in its middle, then under a hand's `view`. A pixel lands at the picture's
 * corner on the plate and its turned place from there, scaled, then is enlarged and carried: in that order both ways,
 * so an upright whole picture lands where `object-fit: contain` lays it, to the last bit.
 */
export function frameOf(
  natural: readonly [width: number, height: number],
  plate: readonly [width: number, height: number],
  { part: cropped, turn }: Lay,
  { zoom, x, y }: View = { zoom: 1, x: 0, y: 0 },
): Frame {
  const part = cropped ?? { x: 0, y: 0, w: natural[0], h: natural[1] };
  const margin = cropped ? MARGIN : 0;
  const across = turn === 90 || turn === 270;
  const [w, h] = across ? [part.h, part.w] : [part.w, part.h];
  const scale = Math.min(
    Math.max(1, plate[0] - 2 * margin) / w,
    Math.max(1, plate[1] - 2 * margin) / h,
  );
  const box = {
    x: (plate[0] - w * scale) / 2,
    y: (plate[1] - h * scale) / 2,
    w: w * scale,
    h: h * scale,
  };
  const [[a, b, c, d], [shiftX, shiftY]] = TURNED[turn](part.w, part.h);
  // where the picture's own corner (0, 0) lands on the plate: the turned part's corner, less the part's corner turned
  const left = box.x + (shiftX - a * part.x - c * part.y) * scale;
  const top = box.y + (shiftY - b * part.x - d * part.y) * scale;
  return {
    scale,
    box,
    ...(cropped || turn
      ? {
          css: {
            width: natural[0] * scale,
            height: natural[1] * scale,
            transform: `matrix(${[a, b, c, d, left, top].map((n) => +n.toFixed(3)).join(', ')})`,
          },
        }
      : {}),
    toPlate: ([px, py]) => [
      x + (left + (a * px + c * py) * scale) * zoom,
      y + (top + (b * px + d * py) * scale) * zoom,
    ],
    // a quarter turn is undone by its entries mirrored across the diagonal
    toPicture: ([sx, sy]) => {
      const [u, v] = [((sx - x) / zoom - left) / scale, ((sy - y) / zoom - top) / scale];
      return [a * u + b * v, c * u + d * v];
    },
  };
}
