import { describe, expect, it } from 'vitest';
import type { Point } from './calibration.js';
import { frameOf, MARGIN, TURNS } from './frame.js';

/*
 * Where the map's picture stands on its plate, and back (#355): whole and upright where `object-fit: contain` lays it,
 * cropped to a part with a margin round it, turned a quarter at a time, under a hand's zoom; and every place there
 * and back again to where it was.
 */

/** Two places within a thousandth of a pixel. */
const near = (got: Point, want: Point): void => {
  expect(got[0]).toBeCloseTo(want[0], 3);
  expect(got[1]).toBeCloseTo(want[1], 3);
};

describe('a whole picture, upright', () => {
  // 300 × 100 in a 320 × 240 plate: 16 of the plate's pixels to 15 of its own, 66.67 from the top
  const frame = frameOf([300, 100], [320, 240], { turn: 0 });

  it('is laid as contain lays it, with no box of its own', () => {
    expect(frame.scale).toBeCloseTo(16 / 15);
    near([frame.box.x, frame.box.y], [0, 240 / 2 - (100 * 16) / 15 / 2]);
    expect(frame.css).toBeUndefined();
    near(frame.toPlate([150, 50]), [160, 120]);
    near(frame.toPlate([0, 0]), [0, 66.667]);
  });

  it('lands where the map always laid it, to the last bit', () => {
    // the 1.26 map's own sum, in its order
    const scale = Math.min(320 / 300, 240 / 100);
    const [left, top] = [(320 - 300 * scale) / 2, (240 - 100 * scale) / 2];
    const view = { zoom: 2.5, x: -213.7, y: -97.3 };
    const seen = frameOf([300, 100], [320, 240], { turn: 0 }, view);
    for (const [x, y] of [
      [17.3, 41.9],
      [299, 0.5],
      [-12, 140],
    ] as const) {
      expect(seen.toPlate([x, y])).toEqual([
        view.x + (left + x * scale) * view.zoom,
        view.y + (top + y * scale) * view.zoom,
      ]);
      expect(seen.toPicture([x, y])).toEqual([
        ((x - view.x) / view.zoom - left) / scale,
        ((y - view.y) / view.zoom - top) / scale,
      ]);
    }
  });
});

describe('a picture cropped to its map', () => {
  // a 400 × 400 picture whose map fills 100 × 200 in its middle, in a 320 × 240 plate
  const part = { x: 150, y: 100, w: 100, h: 200 };
  const frame = frameOf([400, 400], [320, 240], { part, turn: 0 });

  it('fills the plate with the part, the margin round it', () => {
    expect(frame.scale).toBeCloseTo((240 - 2 * MARGIN) / 200);
    near([frame.box.y, frame.box.h], [MARGIN, 240 - 2 * MARGIN]);
    near([frame.box.x + frame.box.w / 2, frame.box.y + frame.box.h / 2], [160, 120]);
    near(frame.toPlate([150, 100]), [frame.box.x, MARGIN]);
    near(frame.toPlate([250, 300]), [frame.box.x + frame.box.w, 240 - MARGIN]);
  });

  it('draws the whole picture in a box of its own, its corner placed so the part lands there', () => {
    const scale = frame.scale;
    expect(frame.css?.width).toBeCloseTo(400 * scale);
    expect(frame.css?.height).toBeCloseTo(400 * scale);
    const left = frame.box.x - 150 * scale;
    const top = MARGIN - 100 * scale;
    expect(frame.css?.transform).toBe(
      `matrix(1, 0, 0, 1, ${+left.toFixed(3)}, ${+top.toFixed(3)})`,
    );
  });
});

describe('a picture turned', () => {
  // a tall picture, 100 × 200, in a 320 × 240 plate: a quarter turn lays it 200 across
  it('lays a quarter turn across: its top edge down its right side', () => {
    const frame = frameOf([100, 200], [320, 240], { turn: 90 });
    expect(frame.scale).toBeCloseTo(1.6);
    const { x, y, w, h } = frame.box;
    expect([x, y, w, h].map((n) => +n.toFixed(6))).toEqual([0, 40, 320, 160]);
    // its corner at the box's top right, its foot's corner at the top left
    near(frame.toPlate([0, 0]), [frame.box.x + frame.box.w, frame.box.y]);
    near(frame.toPlate([0, 200]), [frame.box.x, frame.box.y]);
    near(frame.toPlate([100, 200]), [frame.box.x, frame.box.y + frame.box.h]);
    expect(frame.css?.transform).toBe('matrix(0, 1, -1, 0, 320, 40)');
  });

  it('lays a half turn upside down, and three quarters the other way round', () => {
    const half = frameOf([100, 200], [320, 240], { turn: 180 });
    near(half.toPlate([0, 0]), [half.box.x + half.box.w, half.box.y + half.box.h]);
    const three = frameOf([100, 200], [320, 240], { turn: 270 });
    near(three.toPlate([0, 0]), [three.box.x, three.box.y + three.box.h]);
    near(three.toPlate([100, 0]), [three.box.x, three.box.y]);
  });

  it('turns the part it is cropped to, about the part', () => {
    const part = { x: 40, y: 10, w: 60, h: 20 };
    const frame = frameOf([200, 100], [320, 240], { part, turn: 90 });
    // the part, 20 across and 60 down once turned, fills the plate's height less the margin
    expect(frame.scale).toBeCloseTo((240 - 2 * MARGIN) / 60);
    near(frame.toPlate([40, 10]), [frame.box.x + frame.box.w, MARGIN]);
    near(frame.toPlate([100, 30]), [frame.box.x, 240 - MARGIN]);
  });
});

describe('every place', () => {
  const lays = TURNS.flatMap((turn) => [
    { turn },
    { turn, part: { x: 37, y: 12.5, w: 80, h: 140 } },
  ]);
  const views = [
    { zoom: 1, x: 0, y: 0 },
    { zoom: 3.2, x: -411, y: -95.5 },
  ];

  it('comes back to where it was, from the picture to the plate and from the plate to the picture', () => {
    for (const lay of lays)
      for (const view of views) {
        const frame = frameOf([160, 220], [320, 240], lay, view);
        for (const point of [
          [0, 0],
          [37, 12.5],
          [159.5, 219.25],
          [-20, 300],
        ] as const) {
          near(frame.toPicture(frame.toPlate(point)), point);
          near(frame.toPlate(frame.toPicture(point)), point);
        }
      }
  });

  it('is where its box drawn by CSS puts it, before a hand enlarges it', () => {
    for (const lay of lays) {
      const frame = frameOf([160, 220], [320, 240], lay);
      const [a, b, c, d, e, f] = (frame.css?.transform.match(/-?[\d.]+/g) ?? []).map(Number) as [
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      if (!frame.css) continue;
      const [x, y] = [60 * frame.scale, 90 * frame.scale];
      near(frame.toPlate([60, 90]), [a * x + c * y + e, b * x + d * y + f]);
    }
  });
});
