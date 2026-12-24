/**
 * Bars and columns, pure: a bar in its slot (40 % of it, 2 to 40 wide, corners of 4 at most), a bar as a path
 * rounded at one end or both, the columns of one or several series stacked on a zero line or side by side, and how
 * many of a row's date labels hold.
 */

export interface BarGeometry {
  /** A bar's slot: the plot's width over the count. */
  readonly slot: number;
  /** The bar in its slot: its share of it (40 %), never under 2 nor over 40, on whole pixels. */
  readonly bar: number;
  /** The rounded end's corners: 4, or half the bar when it is thinner. */
  readonly radius: number;
}

export function barGeometry(count: number, width: number, share = 0.4): BarGeometry {
  const slot = count > 0 ? width / count : width;
  const bar = Math.max(2, Math.min(40, Math.round(slot * share)));
  return { slot, bar, radius: Math.min(4, bar / 2) };
}

/** Where a bar is rounded: the top of one that rises from the zero line, the foot of one that hangs, or both ends. */
export type Rounded = 'top' | 'bottom' | 'both';

/**
 * A bar as a path: rounded at the top of a bar that rises from the zero line, at the foot of one that hangs from it
 * (so its other end sits flat on the line), or at both ends (a bar that floats clear of its axis). `y` is the bar's
 * top, `height` its whole height; the radius never exceeds half the bar either way.
 */
export function barPath(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  rounded: Rounded,
): string {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  const f = (n: number): string => String(Math.round(n * 10) / 10);
  const straight = f(width - 2 * r);
  if (rounded === 'top')
    return `M${f(x)},${f(y + r)}a${f(r)},${f(r)} 0 0 1 ${f(r)},-${f(r)}h${straight}a${f(r)},${f(r)} 0 0 1 ${f(r)},${f(r)}v${f(height - r)}h-${f(width)}z`;
  if (rounded === 'bottom')
    return `M${f(x)},${f(y)}h${f(width)}v${f(height - r)}a${f(r)},${f(r)} 0 0 1 -${f(r)},${f(r)}h-${straight}a${f(r)},${f(r)} 0 0 1 -${f(r)},-${f(r)}z`;
  return `M${f(x)},${f(y + r)}a${f(r)},${f(r)} 0 0 1 ${f(r)},-${f(r)}h${straight}a${f(r)},${f(r)} 0 0 1 ${f(r)},${f(r)}v${f(height - 2 * r)}a${f(r)},${f(r)} 0 0 1 -${f(r)},${f(r)}h-${straight}a${f(r)},${f(r)} 0 0 1 -${f(r)},-${f(r)}z`;
}

/** One drawn segment of a column: its path, which series and slot it is, and what it holds. */
export interface Column {
  readonly d: string;
  readonly series: number;
  readonly slot: number;
  readonly value: number;
  /** Its top edge and height, for a value written over it. */
  readonly y: number;
  readonly height: number;
  readonly x: number;
  readonly width: number;
  /** Above the zero line or hanging from it. */
  readonly sign: 1 | -1;
  /** The outermost segment of its sign in the slot: the one with the rounded end. */
  readonly outer: boolean;
  /** Where its path is rounded, and by how much (0: a flush part of a stack). */
  readonly rounded: Rounded;
  readonly radius: number;
}

export interface ColumnsOptions {
  /** The series, each a value (or nothing) per slot; negatives hang from the zero line. */
  readonly series: ReadonlyArray<ReadonlyArray<number | null>>;
  readonly count: number;
  /** The plot's left edge and width. */
  readonly left: number;
  readonly width: number;
  /** Where a value of a series sits, in px from the drawing's top (its scale's `yOf`). */
  readonly y: (value: number, series: number) => number;
  /** Several series on one another (the default), or each from the zero line on its own. */
  readonly stacked?: boolean;
  /** Which stack a series joins: those of one unit stack, another unit's stand on the zero line of their own scale. */
  readonly stack?: (series: number) => string | undefined;
  /** Rounded at the end away from the axis, or at both ends. */
  readonly caps?: 'top' | 'both';
  /** A bar's least height when its value is not zero: a trickle still reads as a bar. */
  readonly least?: number;
  /** The share of its slot a lone column takes (`barGeometry`'s 40 % where none is given). */
  readonly share?: number;
}

/** The gap between two columns side by side in a slot. */
const BESIDE = 2;

/**
 * The columns of a chart: one bar per slot for one series; for several, their segments stacked by sign on the zero
 * line (every rise on the rises, every fall on the falls), only the outermost segment of each sign rounded, so the
 * column reads as one bar of parts. A stack of each unit (`stack`), or each series where they are not stacked, stands
 * in a lane of its own beside the others, the slot's columns side by side across 70 % of it, 2 apart, in the series'
 * order. A slot with nothing in it draws nothing.
 */
export function columns(o: ColumnsOptions): Column[] {
  const geometry = barGeometry(o.count, o.width, o.share);
  const out: Column[] = [];
  const least = o.least ?? 0;
  const stackOf = (part: { readonly series: number }): string | undefined => o.stack?.(part.series);
  const laneOf = (series: number): string | number | undefined =>
    o.stacked === false ? series : o.stack?.(series);
  const lanes = [...new Set(o.series.map((_values, series) => laneOf(series)))];
  const many = lanes.length;
  const bar =
    many > 1
      ? Math.max(2, Math.min(40, Math.round((geometry.slot * 0.7 - BESIDE * (many - 1)) / many)))
      : geometry.bar;
  const radius = Math.min(4, bar / 2);
  const group = many * bar + BESIDE * (many - 1);
  for (let slot = 0; slot < o.count; slot++) {
    const start = o.left + slot * geometry.slot + (geometry.slot - group) / 2;
    const parts: Array<{ series: number; value: number }> = [];
    o.series.forEach((values, series) => {
      const value = values[slot];
      if (value !== null && value !== undefined && Number.isFinite(value) && value !== 0)
        parts.push({ series, value });
    });
    for (const sign of [1, -1] as const) {
      const own = parts.filter((part) => Math.sign(part.value) === sign);
      const acc = new Map<string | undefined, number>();
      own.forEach((part, index) => {
        const stack = stackOf(part);
        const from = o.stacked === false ? 0 : (acc.get(stack) ?? 0);
        const to = from + part.value;
        acc.set(stack, to);
        const top = Math.min(o.y(from, part.series), o.y(to, part.series));
        const bottom = Math.max(o.y(from, part.series), o.y(to, part.series));
        const height = Math.max(least, bottom - top);
        // a stacked segment keeps its foot on the one below it; a hanging one its head on the zero line
        const y = sign > 0 ? bottom - height : top;
        // the outermost of its stack: no segment of its stack above it
        const outer =
          o.stacked === false || own.slice(index + 1).every((next) => stackOf(next) !== stack);
        const rounded: Rounded = !outer
          ? 'both'
          : o.caps === 'both'
            ? 'both'
            : sign > 0
              ? 'top'
              : 'bottom';
        const x = start + lanes.indexOf(laneOf(part.series)) * (bar + BESIDE);
        const corner = outer || o.caps === 'both' ? radius : 0;
        const shape: Rounded = corner ? rounded : 'top';
        out.push({
          d: barPath(x, y, bar, height, corner, shape),
          series: part.series,
          slot,
          value: part.value,
          x,
          y,
          width: bar,
          height,
          sign,
          outer,
          rounded: shape,
          radius: corner,
        });
      });
    }
  }
  return out;
}

/**
 * A column's outline, drawn inside it: its path brought in by half the stroke on every side, so a hollow column (a
 * forecast) keeps the box and the corners of a filled one, as the production card's arrays draw theirs.
 */
export function outlinePath(c: Column, stroke: number): string {
  const inset = stroke / 2;
  return barPath(
    c.x + inset,
    c.y + inset,
    Math.max(0, c.width - stroke),
    Math.max(0, c.height - stroke),
    Math.max(0, c.radius - inset),
    c.rounded,
  );
}

/**
 * Every how many bars a date is written so that neighbours stay `gap` apart: the widest label and its gap over the
 * slot, rounded up (seven days at a 276 plot write every day; thirty write every sixth).
 */
export const thinStep = (widest: number, slot: number, gap = 12): number =>
  slot > 0 ? Math.max(1, Math.ceil((widest + gap) / slot)) : 1;

/**
 * Which bars carry a date at a thinning step: every `step`-th counted from the last, so the most recent day always
 * reads (the one people look for).
 */
export const labelled = (count: number, step: number): boolean[] =>
  Array.from({ length: count }, (_unused, i) => (count - 1 - i) % step === 0);

/** A label as placed: its centre and its width. */
export interface Placed {
  readonly x: number;
  readonly width: number;
}

/** Whether labels placed in order stand `gap` apart (a label kept inside the plot at an end may crowd its neighbour). */
export const labelsApart = (labels: readonly Placed[], gap = 12): boolean =>
  labels.every(
    (label, i) =>
      i === 0 ||
      label.x - label.width / 2 - gap >=
        (labels[i - 1] as Placed).x + (labels[i - 1] as Placed).width / 2,
  );
