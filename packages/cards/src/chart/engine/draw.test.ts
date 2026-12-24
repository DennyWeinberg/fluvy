// @vitest-environment happy-dom
import { CHART_DEFAULTS, setSliderDefaults, SLIDER_DEFAULTS } from '@fluvy/core';
import type { FluvyDial, FluvyRuler } from '@fluvy/ui';
import { render, type TemplateResult } from 'lit';
import { describe, expect, it } from 'vitest';

import { drawChart, extremesOf, plotOf, readAt, type ChartSpec } from './draw.js';
import { drawGauge } from './gauge.js';
import { resolveGauge, resolveStyle } from './presets.js';

const DAY = [18, 18.5, 19.4, 21, 23.2, 24.6, 24, 22.4, 20.8, 19.6, 19];
const frame = { width: 320, height: 120, headroom: 44 };
const caps = { now: true, bars: true, band: true, axis: true } as const;

const host = (template: TemplateResult): HTMLElement => {
  const element = document.createElement('div');
  render(template, element);
  return element;
};
const spec = (
  preset: Parameters<typeof resolveStyle>[0],
  more: Partial<ChartSpec> = {},
): ChartSpec => ({
  frame,
  series: [{ values: DAY }],
  style: resolveStyle(preset, {}, caps),
  id: 'c',
  ...more,
});

describe('every style', () => {
  it.each(['classic', 'soft', 'glow', 'minimal', 'step', 'bars', 'columns', 'band'] as const)(
    '%s: is a drawing for the measurer, every layer clipped to the plot',
    (preset) => {
      const drawing = host(
        drawChart(spec(preset, { now: 0.6, tick: String, measure: (t) => t.length * 7 })),
      );
      const svg = drawing.querySelector('svg') as SVGSVGElement;
      expect(svg.getAttribute('data-measure')).toBe('drawn');
      const clip = drawing.querySelector('clipPath rect') as Element;
      for (const layer of drawing.querySelectorAll('g[clip-path]'))
        expect(layer.getAttribute('clip-path')).toBe('url(#c-clip)');
      // the plot: after the scale's column, the line's half width either side for its round caps
      const left = plotOf(spec(preset, { tick: String, measure: (t) => t.length * 7 })).left;
      const line = resolveStyle(preset, {}, caps).line;
      expect(Number(clip.getAttribute('x'))).toBeCloseTo(left - line / 2, 2);
      expect(Number(clip.getAttribute('width'))).toBeCloseTo(320 - left + line, 2);
      // nothing that is a line, an area, a copy or a bar is drawn outside a clipped group
      for (const path of drawing.querySelectorAll('path'))
        expect(path.closest('g[clip-path]'), path.getAttribute('class') ?? '').not.toBeNull();
    },
  );
});

describe('the gridlines', () => {
  it.each(['classic', 'soft', 'glow', 'minimal'] as const)(
    '%s: draws the vertical ones, the horizontal ones at the ticks, or both, as the card asks',
    (preset) => {
      const lines = (show_grid: 'x' | 'y' | 'both'): { across: number; down: number } => {
        const drawing = host(
          drawChart({ ...spec(preset), style: resolveStyle(preset, { show_grid }, caps) }),
        );
        const grid = [...drawing.querySelectorAll('.fc-grid')];
        return {
          down: grid.filter((l) => l.getAttribute('x1') === l.getAttribute('x2')).length,
          across: grid.filter((l) => l.getAttribute('y1') === l.getAttribute('y2')).length,
        };
      };
      const ticks = plotOf(spec(preset, { style: resolveStyle(preset, { show_grid: 'y' }, caps) }))
        .ticks?.ticks.length;
      expect(ticks).toBeGreaterThan(1);
      expect(lines('x')).toEqual({ down: 5, across: 0 });
      expect(lines('y')).toEqual({ down: 0, across: ticks });
      expect(lines('both')).toEqual({ down: 5, across: ticks });
    },
  );
});

describe('the end of a line and now', () => {
  it('is Fluvy’s knob on the line’s end in the soft style, the classic dot in classic and minimal', () => {
    const soft = host(drawChart(spec('soft')));
    const knob = soft.querySelector('.fv-knob.fc-knob') as HTMLElement;
    expect(knob).not.toBeNull();
    // 16 across, centred on the end of the line (320, the last reading's y)
    expect(knob.style.width).toBe('16px');
    expect(parseFloat(knob.style.left) + 8).toBeCloseTo(320, 2);
    expect(soft.querySelector('circle')).toBeNull();
    for (const preset of ['classic', 'minimal'] as const) {
      const drawing = host(drawChart(spec(preset)));
      expect(drawing.querySelectorAll('.curve-dot').length).toBe(1);
      expect(drawing.querySelector('.fv-knob')).toBeNull();
    }
  });

  it('is the dot in the soft style where the house says so', () => {
    const style = resolveStyle('soft', {}, caps, { ...CHART_DEFAULTS, endpoint: 'dot' });
    const drawing = host(drawChart({ ...spec('soft'), style }));
    expect(drawing.querySelector('.fv-knob')).toBeNull();
    expect(drawing.querySelectorAll('.curve-dot').length).toBe(1);
  });

  it('marks now with a hairline and one knob where the past ends, the forecast dashed beyond it', () => {
    const drawing = host(drawChart(spec('soft', { now: 0.6 })));
    const knobs = drawing.querySelectorAll('.fv-knob');
    expect(knobs.length).toBe(1);
    const now = drawing.querySelector('.fc-now') as Element;
    const x = Number(now.getAttribute('x1'));
    expect(x).toBeCloseTo(192, 2); // the sixth of ten intervals
    expect(parseFloat((knobs[0] as HTMLElement).style.left) + 8).toBeCloseTo(x, 2);
    const future = drawing.querySelector('.fc-future') as Element;
    expect(future.getAttribute('d')?.startsWith('M192.00,')).toBe(true);
  });

  it('ends what has happened of a line at its own times on its last reading at or before now, not half way (#158)', () => {
    // a line through time over a day to 12:29: its round times, then now, off them; its length says nothing of now
    const at = [0, 0.125, 0.25, 0.375, 0.5, 0.52];
    const values = [18, 18.5, 19.4, 21, 23.2, 24.6];
    const line = (more: Partial<ChartSpec> = {}): ChartSpec =>
      spec('soft', { series: [{ values, at }], now: 0.52, ...more });
    const end = 0.52 * 320;
    const soft = host(drawChart(line()));
    expect(soft.querySelector('.fc-future')).toBeNull();
    expect(Number(soft.querySelector('.fc-now')?.getAttribute('x1'))).toBeCloseTo(end, 2);
    const knobs = soft.querySelectorAll('.fv-knob');
    expect(knobs.length).toBe(1);
    expect(parseFloat((knobs[0] as HTMLElement).style.left) + 8).toBeCloseTo(end, 2);
    expect(readAt(line(), null).x).toBeCloseTo(end, 2);
    // classic marks no now: its curve whole, its dot on the line's end
    const classic = host(drawChart(line({ style: resolveStyle('classic', {}, caps) })));
    expect(classic.querySelector('.fc-future')).toBeNull();
    expect(Number(classic.querySelector('.curve-dot')?.getAttribute('cx'))).toBeCloseTo(end, 2);
    // a reading past now is to come: dashed from the last one before it, where now's knob stands
    const ahead = host(drawChart(line({ series: [{ values, at: [...at.slice(0, -1), 0.75] }] })));
    expect(ahead.querySelector('.fc-future')?.getAttribute('d')?.startsWith('M160.00,')).toBe(true);
    expect(Number(ahead.querySelector('.fc-now')?.getAttribute('x1'))).toBeCloseTo(160, 2);
  });

  it('reads where the cursor is: the knob there, the hairline across, the bubble’s x', () => {
    const read = spec('soft', { cursor: 0.25 });
    const drawing = host(drawChart(read));
    expect(drawing.querySelector('.fc-cursor')?.getAttribute('x1')).toBe('80.00');
    expect(readAt(read, 0.25).x).toBe(80);
    expect(readAt(read, null).x).toBe(320);
  });
});

describe('a scale', () => {
  it('draws its nice ticks right-aligned on one column 8 before the plot, the zero line strong', () => {
    const measure = (text: string): number => text.length * 7;
    const drawing = host(drawChart(spec('step', { tick: String, measure })));
    const ticks = [...drawing.querySelectorAll('.fc-tick')];
    // a measurement keeps to its own range (18 … 24.6): zero is no tick of it
    expect(ticks.map((t) => t.textContent)).toEqual(['18', '20', '22', '24', '26']);
    const left = plotOf(spec('step', { tick: String, measure })).left;
    // its widest label (14) and the gap of 8, on the 4 grid
    expect(left).toBe(24);
    for (const tick of ticks) {
      expect(tick.getAttribute('x')).toBe(String(left - 8));
      expect(tick.getAttribute('text-anchor')).toBe('end');
    }
    expect(drawing.querySelectorAll('.fc-grid--zero').length).toBe(0);
    // a quantity that starts at zero holds it, its zero line strong
    const power = host(drawChart(spec('step', { tick: String, measure, zero: true })));
    expect([...power.querySelectorAll('.fc-tick')].map((t) => t.textContent)).toEqual([
      '0',
      '10',
      '20',
      '30',
    ]);
    expect(power.querySelectorAll('.fc-grid--zero').length).toBe(1);
  });

  it('draws no column without words to write in it', () => {
    expect(plotOf(spec('step')).left).toBe(0);
  });
});

describe('what the scale and the marks read', () => {
  const band = { low: DAY.map((v) => v - 6), high: DAY.map((v) => v + 6) };

  it('holds a band only where the style draws it', () => {
    const ticks = (preset: 'step' | 'band') =>
      [
        ...host(
          drawChart(
            spec(preset, {
              series: [{ values: DAY, band }],
              tick: String,
              measure: (t) => t.length * 7,
            }),
          ),
        ).querySelectorAll('.fc-tick'),
      ].map((t) => t.textContent);
    expect(ticks('step')).toEqual(['18', '20', '22', '24', '26']);
    expect(ticks('band')).toEqual(['10', '20', '30', '40']);
  });

  it('marks the lowest and the highest of what has happened, never a forecast’s', () => {
    // the lowest reading is the last one, in the forecast: no mark there
    const values = [20, 22, 25, 23, 21, 19, 17];
    const drawing = host(drawChart(spec('step', { series: [{ values }], now: 0.5 })));
    const marks = [...drawing.querySelectorAll('.curve-dot')];
    const nowX = Number(drawing.querySelector('.fc-now')?.getAttribute('x1'));
    expect(marks.length).toBe(2);
    for (const mark of marks) expect(Number(mark.getAttribute('cx'))).toBeLessThanOrEqual(nowX);
  });
});

describe('bars', () => {
  it('hold a slot each, the forecast hollow, read at their slot’s middle', () => {
    const bars = spec('bars', { now: 0.5 });
    const drawing = host(drawChart(bars));
    expect(drawing.querySelectorAll('.fc-bar').length).toBe(DAY.length);
    // now in the sixth slot: the five after it are forecast
    expect(drawing.querySelectorAll('.fc-bar--hollow').length).toBe(5);
    const slot = 320 / DAY.length;
    expect(readAt(bars, 0.01).x).toBeCloseTo(slot / 2, 9);
    expect(readAt(bars, 0.01).index).toBe(0);
  });

  it('keep now without its hairline where a card marks it on lines over them: those to come hollow, now’s lit', () => {
    const style = { ...resolveStyle('soft', { highlight: 'current' }, caps), now: 'none' as const };
    const drawing = host(drawChart({ ...spec('soft'), style, kind: 'bars', now: 0.5 }));
    expect(drawing.querySelector('.fc-now')).toBeNull();
    const bars = [...drawing.querySelectorAll('.fc-bar')].map((bar) =>
      bar.classList.contains('fc-bar--hollow')
        ? 'hollow'
        : bar.classList.contains('fc-bar--quiet')
          ? 'quiet'
          : 'lit',
    );
    // now in the sixth slot: lit, the five before it quiet, the five after it to come
    expect(bars).toEqual([...Array(5).fill('quiet'), 'lit', ...Array(5).fill('hollow')]);
  });

  it('are all to come where now stands before them (a day still ahead): every one hollow, no now marked', () => {
    for (const preset of ['bars', 'soft'] as const) {
      const drawing = host(drawChart({ ...spec(preset), kind: 'bars', now: -1 }));
      expect(drawing.querySelectorAll('.fc-bar--hollow').length).toBe(DAY.length);
      expect(drawing.querySelector('.fc-now')).toBeNull();
    }
    // at the series' very start the first slot is the one running, as it was
    const started = host(drawChart(spec('bars', { now: 0 })));
    expect(started.querySelectorAll('.fc-bar--hollow').length).toBe(DAY.length - 1);
  });

  it('light the highest in the soft style and quiet the rest, its value over it', () => {
    const style = resolveStyle('soft', {}, caps);
    const drawing = host(
      drawChart({ ...spec('soft'), style, kind: 'bars', value: String, maxWord: 'MAX' }),
    );
    expect(drawing.querySelectorAll('.fc-bar--quiet').length).toBe(DAY.length - 1);
    expect([...drawing.querySelectorAll('.fc-value')].map((t) => t.textContent)).toEqual(['24.6']);
    expect(drawing.querySelector('.fc-max__word')?.textContent).toBe('MAX');
  });

  it('stack by sign in columns, a hanging part saying so, on a scale that reaches what the card draws beside them', () => {
    const columns = spec('columns', {
      series: [{ values: [2, 3] }, { values: [1, 0] }, { values: [-1.5, -0.5] }],
      kind: 'bars',
    });
    const drawing = host(drawChart(columns));
    expect(drawing.querySelectorAll('.fc-bar').length).toBe(5);
    expect(drawing.querySelectorAll('.fc-bar--hanging').length).toBe(2);
    // the stacks reach 3 and −1.5: −2 … 4 by 2; the period before beside them reaches 7 and −3: −5 … 10 by 5
    expect(plotOf(columns).ticks?.ticks).toEqual([-2, 0, 2, 4]);
    expect(plotOf({ ...columns, reach: [7, -3] }).ticks?.ticks).toEqual([-5, 0, 5, 10]);
    // a scale the card lays itself is drawn as given
    const given = { min: -2, max: 4, step: 2, ticks: [-2, 0, 2, 4], decimals: 0 };
    expect(plotOf({ ...columns, ticks: given }).ticks).toBe(given);
  });

  it('stand side by side where they are not stacked, a lane a series in the order of the series', () => {
    const drawing = host(
      drawChart(
        spec('classic', { series: [{ values: [4, 2] }, { values: [3, 5] }], kind: 'bars' }),
      ),
    );
    const xs = [...drawing.querySelectorAll('.fc-bar')].map((bar) =>
      Number(bar.getAttribute('d')?.match(/^M([\d.]+)/)?.[1]),
    );
    // two slots of 160: two columns across 70 % of each (40 at the most), 2 apart, centred in it
    expect(xs).toEqual([breadth(0, 0), breadth(0, 1), breadth(1, 0), breadth(1, 1)]);
  });
});

/** Where a column of two side by side starts: in slot `slot` of two across 320, in lane `lane`. */
const breadth = (slot: number, lane: number): number => {
  const bar = Math.min(40, Math.round((160 * 0.7 - 2) / 2));
  return Math.round((slot * 160 + (160 - (2 * bar + 2)) / 2 + lane * (bar + 2)) * 10) / 10;
};

describe('columns with lines over them (combined, #273)', () => {
  const USED = [9.8, 12.6, 7.1, 8.4, 13.3, 9.9];
  const OUTSIDE = [14.2, 9.1, 6.3, 11.8, 12.4, 8.2];
  const both = (preset: Parameters<typeof resolveStyle>[0], cursor?: number) => {
    const style = resolveStyle(preset, {}, caps);
    const lines: ChartSpec = {
      frame,
      series: [
        {
          values: OUTSIDE,
          fill: 'band',
          band: { low: OUTSIDE.map((v) => v - 3), high: OUTSIDE.map((v) => v + 3) },
        },
      ],
      style,
      kind: 'line',
      combined: true,
      scale: { min: 0, max: 15 },
      id: 'o',
      ...(cursor === undefined ? {} : { cursor }),
    };
    const columns: ChartSpec = {
      ...spec(preset, { series: [{ values: USED }], kind: 'bars', combined: true, lines }),
      ...(cursor === undefined ? {} : { cursor }),
    };
    return { columns, lines };
  };

  it.each(['classic', 'soft', 'glow', 'minimal'] as const)(
    '%s: the columns flat and wider, the lines bare and monotone, no cursor line, the read column lit',
    (preset) => {
      const { columns, lines } = both(preset, 0.42);
      const under = host(drawChart(columns));
      expect(under.querySelector('svg')?.classList.contains('fc-combined')).toBe(true);
      // flat (no gradient), 60 % of their slot, the one under the cursor lit
      expect(under.querySelector('linearGradient')).toBeNull();
      const read = [...under.querySelectorAll('.fc-bar')].map((bar) =>
        bar.classList.contains('is-read'),
      );
      expect(read).toEqual([false, false, true, false, false, false]);
      const x = Number(
        under
          .querySelector('.fc-bar')
          ?.getAttribute('d')
          ?.match(/^M([\d.]+)/)?.[1],
      );
      expect(x).toBeCloseTo((320 / 6 - Math.round((320 / 6) * 0.6)) / 2, 1);
      expect(under.querySelector('.fc-cursor, .curve-cursor')).toBeNull();
      // the lines: no fill of the style's, no soft copy, no cursor line, their band behind the columns instead
      const over = host(drawChart({ ...lines, style: { ...lines.style, fill: 'gradient' } }));
      expect(over.querySelector('.fc-area, .curve-area, .fc-glow, .fc-band')).toBeNull();
      expect(over.querySelector('.fc-cursor, .curve-cursor')).toBeNull();
      const band = under.querySelector('.fc-band');
      expect(band).not.toBeNull();
      expect(
        (band as Element).compareDocumentPosition(under.querySelector('.fc-bar') as Element) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    },
  );

  it('draws a smooth line monotone: through its points, never past them', () => {
    const { lines } = both('classic');
    const d = host(drawChart(lines)).querySelector('.fc-line')?.getAttribute('d') ?? '';
    // the start, then each segment's two control points and its end
    const ys = [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => Number(m[2]));
    expect(ys).toHaveLength(1 + 3 * (OUTSIDE.length - 1));
    // every control point between its segment's ends: the curve stays between the two readings it joins
    for (let i = 0; i < OUTSIDE.length - 1; i++) {
      const [a, b] = [ys[3 * i] as number, ys[3 * i + 3] as number];
      for (const c of ys.slice(1 + 3 * i, 3 + 3 * i)) {
        expect(c).toBeGreaterThanOrEqual(Math.min(a, b) - 0.01);
        expect(c).toBeLessThanOrEqual(Math.max(a, b) + 0.01);
      }
    }
  });

  it('marks no lone line’s lowest and highest on a line over columns: it is one of several', () => {
    const { lines } = both('step');
    expect(host(drawChart(lines)).querySelector('.curve-dot.fv-tone--ok')).toBeNull();
  });

  it('keeps the soft style’s highest whole and lights the read one in its ink whatever the style quiets', () => {
    const { columns } = both('soft', 0.1);
    const bars = [...host(drawChart(columns)).querySelectorAll('.fc-bar')];
    expect(bars.map((bar) => bar.classList.contains('is-lit'))).toEqual([
      false,
      false,
      false,
      false,
      true,
      false,
    ]);
    expect(bars[0]?.classList.contains('is-read')).toBe(true);
    expect(bars[0]?.classList.contains('fc-bar--quiet')).toBe(true);
  });
});

describe('a chart of its series’ own (the Chart card’s)', () => {
  const PRICES = [0.1, 0.12, 0.3, 0.32, 0.18, 0.08];
  const scaled = (preset: Parameters<typeof resolveStyle>[0], more: Partial<ChartSpec> = {}) =>
    spec(preset, { series: [{ values: PRICES }], scale: { min: 0, max: 0.4 }, ...more });

  it('draws a line again in each threshold’s ink, clipped from its value up to the next one’s', () => {
    const thresholds = [
      { from: 0.15, to: 0.25, colour: 'warning' as const },
      { from: 0.25, to: null, colour: 'danger' as const },
    ];
    const drawing = host(drawChart(scaled('soft', { thresholds })));
    const line = drawing.querySelector('.fc-line:not(.fc-run)')?.getAttribute('d');
    const runs = [...drawing.querySelectorAll('g[clip-path] > .fc-run')];
    expect(runs.map((run) => run.parentElement?.getAttribute('class'))).toEqual([
      'fv-tone--warning',
      'fv-tone--danger',
    ]);
    // the very line, split where it crosses: the warning's stretch from 0.25 down to 0.15, the danger's above
    for (const run of runs) expect(run.getAttribute('d')).toBe(line);
    const rect = (id: string) => drawing.querySelector(`clipPath#${id} rect`) as Element;
    const y = (v: number): number => 44 + (1 - v / 0.4) * (120 - 44 - 8);
    expect(Number(rect('c-run-0-0').getAttribute('y'))).toBeCloseTo(y(0.25), 2);
    expect(Number(rect('c-run-0-0').getAttribute('height'))).toBeCloseTo(y(0.15) - y(0.25), 2);
    expect(Number(rect('c-run-0-1').getAttribute('y'))).toBe(0);
    expect(Number(rect('c-run-0-1').getAttribute('height'))).toBeCloseTo(y(0.25), 2);
    // every run inside the plot's clip too
    for (const run of runs) expect(run.closest(`g[clip-path="url(#c-clip)"]`)).not.toBeNull();
  });

  it('colours a stretch under a value, and one in a colour of the person’s own on its data-accent (#204)', () => {
    const drawing = host(
      drawChart(
        scaled('soft', {
          thresholds: [
            { from: null, to: 0.15, colour: 'danger' },
            { from: 0.25, to: null, colour: 'accent', accent: '#ff8800' },
          ],
        }),
      ),
    );
    const runs = [...drawing.querySelectorAll('g[clip-path] > .fc-run')].map(
      (run) => run.parentElement,
    );
    expect(runs.map((run) => run?.getAttribute('class'))).toEqual([
      'fv-tone--danger',
      'fv-tone--accent',
    ]);
    expect(runs[1]?.getAttribute('data-accent')).toBe('#ff8800');
    const rect = drawing.querySelector('clipPath#c-run-0-0 rect') as Element;
    const y = 44 + (1 - 0.15 / 0.4) * (120 - 44 - 8);
    // under 0.15: from its line down to the foot of the frame
    expect(Number(rect.getAttribute('y'))).toBeCloseTo(y, 2);
    expect(Number(rect.getAttribute('height'))).toBeCloseTo(120 - y, 2);
    // a line's end in a stretch wears its ink as the line there does; outside every stretch, its own
    const end = (from: number) =>
      host(drawChart(scaled('classic', { thresholds: [{ from, to: null, colour: 'danger' }] })))
        .querySelector('.curve-dot')
        ?.parentElement?.getAttribute('class');
    expect(end(0.05)).toBe('fv-tone--danger');
    expect(end(0.2)).not.toBe('fv-tone--danger');
    // a bar under it wears its ink
    const bars = host(
      drawChart(scaled('bars', { thresholds: [{ from: null, to: 0.11, colour: 'danger' }] })),
    );
    expect(
      [...bars.querySelectorAll('.fc-bar')].filter(
        (bar) => bar.parentElement?.getAttribute('class') === 'fv-tone--danger',
      ).length,
    ).toBe(2);
  });

  it('keeps a bar over a threshold in its ink, the rest in the series’', () => {
    const drawing = host(
      drawChart(scaled('bars', { thresholds: [{ from: 0.25, to: null, colour: 'danger' }] })),
    );
    const tones = [...drawing.querySelectorAll('.fc-bar')].map(
      (bar) => bar.parentElement?.getAttribute('class') ?? '',
    );
    expect(tones.filter((tone) => tone === 'fv-tone--danger').length).toBe(2);
  });

  it('marks a stretch of the plot behind every layer, clipped to it, from its fractions', () => {
    const drawing = host(
      drawChart(scaled('classic', { stretches: [{ from: 0.5, to: 0.75, colour: 'ok' }] })),
    );
    const stretch = drawing.querySelector('.fc-stretch') as Element;
    expect(stretch.parentElement?.getAttribute('class')).toBe('fv-tone--ok');
    expect(stretch.closest('g[clip-path="url(#c-clip)"]')).not.toBeNull();
    expect(Number(stretch.getAttribute('x'))).toBe(160);
    expect(Number(stretch.getAttribute('width'))).toBe(80);
    // drawn first: everything else lies over it
    const svg = drawing.querySelector('svg') as SVGSVGElement;
    expect(svg.querySelector('g[clip-path]')?.contains(stretch)).toBe(true);
  });

  it('holds a stepped series across its own slots beside a smooth one', () => {
    const drawing = host(
      drawChart(
        spec('soft', {
          series: [
            { values: [1, 2, 3, 4], curve: 'step' },
            { values: [1, 2, 3, 4, 5], fill: 'none' },
          ],
        }),
      ),
    );
    const [stepped, smooth] = [...drawing.querySelectorAll('.fc-line')].map(
      (line) => line.getAttribute('d') ?? '',
    );
    // four slots of 80: held across each, to the plot's end
    expect(stepped).toMatch(
      /^M0\.00,[\d.]+ H80\.00 V[\d.]+ H160\.00 V[\d.]+ H240\.00 V[\d.]+ H320\.00 V[\d.]+$/,
    );
    expect(smooth).toMatch(/^M0\.00,[\d.]+ C/);
    // the smooth one draws no fill of its own
    expect(drawing.querySelectorAll('.fc-area').length).toBe(1);
  });

  it('draws a classic curve without its area where its series says none', () => {
    const drawing = host(drawChart(spec('classic', { series: [{ values: DAY, fill: 'none' }] })));
    expect(drawing.querySelector('.curve-line')).not.toBeNull();
    expect(drawing.querySelector('.curve-area')).toBeNull();
  });

  it('reaches the readings of lines drawn over its bars on the same nice scale', () => {
    const ticks = (reach?: number[]) =>
      plotOf(spec('bars', { series: [{ values: [1, 2, 3] }], ...(reach ? { reach } : {}) })).ticks
        ?.ticks;
    expect(ticks()).toEqual([0, 1, 2, 3]);
    expect(ticks([9])).toEqual([0, 2.5, 5, 7.5, 10]);
  });
});

describe('series in several units', () => {
  const PRICE = [0.05, 0.12, 0.3, 0.35, 0.18, 0.08];
  const ROOM = [18.2, 18.9, 20.4, 23.6, 22.1, 19.5];
  const extras = { tick: String, measure: (t: string) => t.length * 7, now: 0.6 };
  /** How much of the plot's height (44 … 112) a path's points take. */
  const height = (d: string | null | undefined): number => {
    const ys = [...(d ?? '').matchAll(/-?[\d.]+,(-?[\d.]+)/g)].map((m) => Number(m[1]));
    return (Math.max(...ys) - Math.min(...ys)) / (112 - 44);
  };

  it('one unit: the very drawing it was without one, in every style', () => {
    const thresholds = [{ from: 20, to: null, colour: 'danger' as const }];
    for (const preset of [
      'classic',
      'soft',
      'glow',
      'minimal',
      'step',
      'bars',
      'columns',
      'band',
    ] as const) {
      const series = [
        { values: ROOM, band: { low: ROOM.map((v) => v - 1), high: ROOM.map((v) => v + 1) } },
        { values: DAY },
      ];
      // the chart's zero and its thresholds as they were, against each series' unit and zero
      const bare = spec(preset, { ...extras, zero: true, thresholds, series });
      const named = spec(preset, {
        ...extras,
        thresholds: thresholds.map((t) => ({ ...t, unit: '°C' })),
        series: series.map((s) => ({ ...s, unit: '°C', zero: true })),
      });
      expect(host(drawChart(named)).innerHTML, preset).toBe(host(drawChart(bare)).innerHTML);
    }
  });

  it('two units: each takes the plot’s height on a scale of its own, the ticks the first one’s alone', () => {
    const style = resolveStyle('soft', { show_grid: 'y' }, caps);
    const lines = (series: ChartSpec['series']) => {
      const drawing = host(drawChart(spec('soft', { ...extras, style, series })));
      return {
        ticks: [...drawing.querySelectorAll('.fc-tick')].map((t) => Number(t.textContent)),
        heights: [...drawing.querySelectorAll('.fc-line:not(.fc-run)')].map((l) =>
          height(l.getAttribute('d')),
        ),
      };
    };
    // on one scale, the price is a flat line along the temperature's floor
    const one = lines([{ values: PRICE, zero: true }, { values: ROOM }]);
    expect(one.heights[0]).toBeLessThan(0.05);
    // in their units, each its height; the ticks the price's, from its zero (a temperature's would never start there)
    const two = lines([
      { values: PRICE, unit: '€/kWh', zero: true },
      { values: ROOM, unit: '°C' },
    ]);
    expect(two.ticks).toEqual([0, 0.1, 0.2, 0.3, 0.4]);
    for (const share of two.heights) expect(share).toBeGreaterThan(0.7);
  });

  it('colours the series of its thresholds’ unit alone, and stands each unit’s bars on its own scale', () => {
    const series = [
      { values: PRICE, unit: '€/kWh', zero: true },
      { values: ROOM, unit: '°C' },
    ];
    const lines = host(
      drawChart(
        spec('soft', {
          series,
          thresholds: [{ from: 0.25, to: null, colour: 'danger', unit: '€/kWh' }],
        }),
      ),
    );
    expect(lines.querySelector('#c-run-0-0')).not.toBeNull();
    expect(lines.querySelector('#c-run-1-0')).toBeNull();
    // stacked columns stack within a unit: each unit's from the zero line, its tallest reaching the plot's top
    const reached = (series: ChartSpec['series']): number[] => {
      const bars = [
        ...host(drawChart(spec('columns', { series, kind: 'bars' }))).querySelectorAll('.fc-bar'),
      ];
      // a bar's path starts at its top (and its corner's radius under it): how far up the plot the tallest reaches
      const tops = bars.map((bar) =>
        Number(/^M[\d.]+,([\d.]+)/.exec(bar.getAttribute('d') ?? '')?.[1]),
      );
      return [0, 1].map(
        (k) => (112 - Math.min(...tops.filter((_y, i) => i % 2 === k))) / (112 - 44),
      );
    };
    const [price, room] = reached(series);
    expect(price).toBeGreaterThan(0.7);
    expect(room).toBeGreaterThan(0.7);
    // on one scale, the price's columns are stubs on the floor under the temperature's
    expect(reached(series.map(({ values }) => ({ values })))[0]).toBeLessThan(0.1);
  });
});

describe('the ends a card gives its scale (#298)', () => {
  /** A bathroom's humidity through the day: about 56 %, a shower's 86. */
  const BATH = [56, 57, 58, 86, 74, 61, 57, 56];
  /** Another's: flat at 54 %. */
  const GUEST = [54, 54.5, 54, 55, 54.5, 54, 54, 54];
  const words = { tick: String, measure: (t: string) => t.length * 7 };
  /** The ys of a drawing's first line, from its path's points (the plot runs from 44 down to 112). */
  const ys = (more: Partial<ChartSpec>): number[] => {
    // straight: a path of the readings' own points, no curve's handles past them
    const series = (more.series ?? []).map((one) => ({ ...one, curve: 'straight' as const }));
    const d = host(drawChart(spec('soft', { ...more, series })))
      .querySelector('.fc-line')
      ?.getAttribute('d');
    return [...(d ?? '').matchAll(/-?[\d.]+,(-?[\d.]+)/g)].map((m) => Number(m[1]));
  };
  const ticks = (preset: 'step' | 'columns', more: Partial<ChartSpec>): number[] =>
    plotOf(spec(preset, { ...words, ...more })).ticks?.ticks.slice() ?? [];

  it('stand a reading at the same height on every chart that names them, whatever else each reads', () => {
    const bounds = { min: 30, max: 100 };
    const bath = ys({ series: [{ values: BATH }], bounds });
    const guest = ys({ series: [{ values: GUEST }], bounds });
    // 56 % on 30 … 100 is 26/70 up the plot: the same y on both
    const at56 = 44 + (1 - 26 / 70) * 68;
    expect(bath[0]).toBeCloseTo(at56, 1);
    expect(guest.at(-1)).toBeCloseTo(44 + (1 - 24 / 70) * 68, 1);
    // without them, each fills its plot: the guest bath's flat 54 % reaches the top
    expect(Math.min(...ys({ series: [{ values: GUEST }] }))).toBeCloseTo(44, 1);
    expect(Math.min(...guest)).toBeGreaterThan(80);
  });

  it('give way to a reading past one: the shower’s 86 over a top of 80 is the plot’s top, nothing cut', () => {
    const held = ys({ series: [{ values: BATH }], bounds: { min: 30, max: 80 } });
    expect(Math.min(...held)).toBeCloseTo(44, 1);
    // its floor stands: 56 % is 26/56 up
    expect(held[0]).toBeCloseTo(44 + (1 - 26 / 56) * 68, 1);
  });

  it('hold several series of the card’s unit, and the ticks on them under a grid', () => {
    const bounds = { min: 40, max: 100 };
    const two = [{ values: BATH }, { values: GUEST }];
    expect(ticks('step', { series: two, bounds })).toEqual([40, 60, 80, 100]);
    expect(ticks('step', { series: two, bounds: { min: 30, max: 100 } })).toEqual([
      20, 40, 60, 80, 100,
    ]);
    expect(ticks('step', { series: two })).toEqual([50, 60, 70, 80, 90]);
    // one alone: the other end the readings'
    expect(ticks('step', { series: two, bounds: { max: 100 } })).toEqual([40, 60, 80, 100]);
  });

  it('lift a quantity that starts at zero off it where a floor is given; bars stand on zero whatever it is', () => {
    const power = [{ values: [520, 480, 910, 640], zero: true }];
    expect(ticks('step', { series: power, bounds: { min: 400 } })).toEqual([400, 600, 800, 1000]);
    expect(ticks('step', { series: power, bounds: { max: 1000 } })).toEqual([
      0, 250, 500, 750, 1000,
    ]);
    expect(ticks('columns', { series: power, bounds: { min: 300, max: 1000 } })).toEqual([
      0, 250, 500, 750, 1000,
    ]);
  });

  it('hold the unit the ticks are written in alone: another unit keeps its own scale', () => {
    const series = [
      { values: BATH, unit: '%' },
      { values: [19.2, 19.8, 21.4, 22.6, 21.9, 20.4, 19.9, 19.5], unit: '°C' },
    ];
    const drawing = host(
      drawChart(spec('soft', { ...words, series, bounds: { min: 0, max: 100 } })),
    );
    const [humidity, temperature] = [...drawing.querySelectorAll('.fc-line:not(.fc-run)')].map(
      (line) =>
        [...(line.getAttribute('d') ?? '').matchAll(/-?[\d.]+,(-?[\d.]+)/g)].map((m) =>
          Number(m[1]),
        ),
    );
    // 56 … 86 % of 0 … 100: under half the plot; the temperature on its own takes its height
    const share = (points: number[] = []): number =>
      (Math.max(...points) - Math.min(...points)) / (112 - 44);
    expect(share(humidity)).toBeLessThan(0.5);
    expect(share(temperature)).toBeGreaterThan(0.7);
  });
});

describe('a series’ own thresholds and points (#264)', () => {
  const VOLTS_IN = [244, 246, 251, 255, 249, 243];
  const VOLTS_HOUSE = [220, 219, 214, 218, 221, 220];
  const POWER = [0.4, 3.1, 0.6, 0.3, 2.2, 0.5];

  it('colours a series by its own thresholds in the chart’s place, whatever its unit', () => {
    const drawing = host(
      drawChart(
        spec('soft', {
          series: [
            {
              values: VOLTS_IN,
              unit: 'V',
              thresholds: [{ from: 250, to: null, colour: 'danger', unit: 'V' }],
            },
            // the same unit, the chart's thresholds
            { values: VOLTS_HOUSE, unit: 'V' },
            // another unit: the chart's never reach it, its own do
            {
              values: POWER,
              unit: 'kW',
              thresholds: [{ from: 3, to: null, colour: 'warning', unit: 'kW' }],
            },
          ],
          thresholds: [{ from: null, to: 216, colour: 'notice', unit: 'V' }],
        }),
      ),
    );
    const runs = (index: number) =>
      [...drawing.querySelectorAll(`[id^="c-run-${index}-"]`)].map(
        (clip) =>
          drawing.querySelector(`[clip-path="url(#${clip.id})"]`)?.getAttribute('class') ?? '',
      );
    expect(runs(0)).toEqual(['fv-tone--danger']);
    expect(runs(1)).toEqual(['fv-tone--notice']);
    expect(runs(2)).toEqual(['fv-tone--warning']);
  });

  it('finds a series’ lowest and highest across all it draws, its band’s where the band is drawn', () => {
    const values = [20, 22, 25, 23, 21, 19, 17];
    const at = (more: Partial<ChartSpec>) => extremesOf(spec('soft', more), 0);
    expect(at({ series: [{ values }] })).toEqual({});
    // what is to come too: the last reading is the lowest
    expect(at({ series: [{ values, highlight: 'both' }], now: 0.5 })).toEqual({
      min: { index: 6, value: 17 },
      max: { index: 2, value: 25 },
    });
    expect(at({ series: [{ values, highlight: 'max' }] })).toEqual({
      max: { index: 2, value: 25 },
    });
    const band = {
      low: values.map((v, i) => v - (i === 4 ? 9 : 1)),
      high: values.map((v) => v + 1),
    };
    expect(at({ series: [{ values, band, fill: 'band', highlight: 'min' }] })).toEqual({
      min: { index: 4, value: 12 },
    });
    // a band not drawn (its fill another) is read by its readings
    expect(at({ series: [{ values, band, fill: 'gradient', highlight: 'min' }] })).toEqual({
      min: { index: 6, value: 17 },
    });
  });

  it('takes their figures from what its readings reached where it says, and dots them on its line there', () => {
    // a voltage's slot means, a peak of 254 inside the fourth and a dip of 236 inside the second
    const values = [244, 245, 246, 245.2, 244, 245];
    const extremes = {
      low: [243, 236, 244, 244.8, 243.5, 244],
      high: [245, 246, 247, 254, 245, 246],
    };
    const at = (more: Partial<ChartSpec>) => extremesOf(spec('soft', more), 0);
    expect(at({ series: [{ values, extremes, highlight: 'both' }] })).toEqual({
      min: { index: 1, value: 236 },
      max: { index: 3, value: 254 },
    });
    // a reading held across two slots: marked where it is drawn highest, its figure the same
    const held = { low: extremes.low, high: [245, 246, 254, 254, 245, 246] };
    expect(at({ series: [{ values, extremes: held, highlight: 'max' }] })).toEqual({
      max: { index: 2, value: 254 },
    });
    expect(
      at({
        series: [
          { values: [...values.slice(0, 3), 247, 244, 245], extremes: held, highlight: 'max' },
        ],
      }),
    ).toEqual({ max: { index: 3, value: 254 } });
    // a band drawn keeps its own
    const band = { low: values.map((v) => v - 1), high: values.map((v) => v + 1) };
    expect(at({ series: [{ values, extremes, band, fill: 'band', highlight: 'max' }] })).toEqual({
      max: { index: 2, value: 247 },
    });
    // the dots stand on the line where it is drawn, under the figures it never reaches
    const scale = { min: 230, max: 260 };
    const drawing = host(
      drawChart(spec('soft', { series: [{ values, extremes, highlight: 'both' }], scale })),
    );
    const y = (v: number): number => 44 + (1 - (v - 230) / 30) * (120 - 44 - 8);
    expect(
      [...drawing.querySelectorAll('.curve-dot')].map((dot) => [
        Number(dot.getAttribute('cx')),
        Number(dot.getAttribute('cy')),
      ]),
    ).toEqual([
      [64, expect.closeTo(y(245), 2)],
      [192, expect.closeTo(y(245.2), 2)],
    ]);
    // nothing else of the drawing changes: the scale its values'
    const plain = host(drawChart(spec('soft', { series: [{ values, highlight: 'both' }] })));
    const reached = host(
      drawChart(spec('soft', { series: [{ values, extremes, highlight: 'both' }] })),
    );
    expect(reached.querySelector('.fc-line')?.getAttribute('d')).toBe(
      plain.querySelector('.fc-line')?.getAttribute('d'),
    );
  });

  it('dots them on a lone line in the ok and the danger tones, on each of several in its own ink', () => {
    const dots = (series: ChartSpec['series']) =>
      [...host(drawChart(spec('soft', { series }))).querySelectorAll('.curve-dot')].map((dot) => ({
        cls: dot.getAttribute('class')?.trim(),
        group: dot.closest('g[class]')?.getAttribute('class') ?? '',
      }));
    expect(dots([{ values: POWER, highlight: 'both' }])).toEqual([
      { cls: 'curve-dot fv-tone--ok', group: '' },
      { cls: 'curve-dot fv-tone--danger', group: '' },
    ]);
    // several: each series' own, its ink its group's; a series that asks for none draws none
    const several = dots([
      { values: VOLTS_IN, highlight: 'both', colour: 'ok' },
      { values: VOLTS_HOUSE, colour: 'warning' },
      { values: POWER, highlight: 'max', colour: 'accent' },
    ]);
    expect(several).toEqual([
      { cls: 'curve-dot', group: 'fv-tone--ok' },
      { cls: 'curve-dot', group: 'fv-tone--ok' },
      { cls: 'curve-dot', group: 'fv-tone--accent' },
    ]);
    // on a band, at its lowest low
    const values = [20, 22, 25, 23, 21];
    const band = { low: [19, 21, 24, 12, 20], high: values.map((v) => v + 1) };
    const drawing = host(
      drawChart(
        spec('band', {
          series: [{ values, band, fill: 'band', highlight: 'min' }, { values }],
          scale: { min: 10, max: 30 },
        }),
      ),
    );
    const y = (v: number): number => 44 + (1 - (v - 10) / 20) * (120 - 44 - 8);
    expect(Number(drawing.querySelector('.curve-dot')?.getAttribute('cy'))).toBeCloseTo(y(12), 2);
  });

  it('lights a series’ lowest and highest columns with their figures over them, beside another’s', () => {
    const drawing = host(
      drawChart(
        spec('soft', {
          kind: 'bars',
          series: [
            { values: POWER, highlight: 'both', unit: 'kW' },
            { values: [1, 2, 3, 4, 5, 6], unit: 'kWh' },
          ],
          value: (value, series) => `${value}${series ? ' kWh' : ' kW'}`,
        }),
      ),
    );
    const bars = [...drawing.querySelectorAll('.fc-bar')];
    const quiet = (series: number) =>
      bars
        .filter((_bar, i) => i % 2 === series)
        .map((bar) => bar.classList.contains('fc-bar--quiet'));
    expect(quiet(0)).toEqual([true, false, true, false, true, true]);
    expect([...drawing.querySelectorAll('.fc-value')].map((v) => v.textContent)).toEqual([
      '3.1 kW',
      '0.3 kW',
    ]);
    // what its readings reached: the columns that hold them lit, each its figure over it
    const reached = host(
      drawChart(
        spec('soft', {
          kind: 'bars',
          series: [
            {
              values: POWER,
              extremes: {
                low: POWER.map((v, i) => (i === 2 ? 0.1 : v - 0.1)),
                high: POWER.map((v, i) => (i === 4 ? 4.6 : v + 0.1)),
              },
              highlight: 'both',
              unit: 'kW',
            },
          ],
          value: (value) => `${Math.round(value * 10) / 10} kW`,
        }),
      ),
    );
    expect(
      [...reached.querySelectorAll('.fc-bar')].map((bar) =>
        bar.classList.contains('fc-bar--quiet'),
      ),
    ).toEqual([true, true, false, true, false, true]);
    expect([...reached.querySelectorAll('.fc-value')].map((v) => v.textContent)).toEqual([
      '0.1 kW',
      '4.6 kW',
    ]);
  });
});

describe('every column’s value, where the card asks (showValues)', () => {
  const written = (drawing: HTMLElement): string[] =>
    [...drawing.querySelectorAll('.fc-value')].map((t) => t.textContent ?? '');
  // a week's rain and sunshine side by side, each on a scale of its own, under the lines the card draws over them
  const week = (more: Partial<ChartSpec> = {}): ChartSpec =>
    spec('soft', {
      kind: 'bars',
      combined: true,
      series: [
        { values: [2, 0.5, 4, 1], unit: 'mm' },
        { values: [3, 6, 1, 5], unit: 'h' },
      ],
      value: String,
      ...more,
    });

  it('writes none beside lines or of several series by default, as before', () => {
    expect(written(host(drawChart(week())))).toEqual([]);
    expect(written(host(drawChart(week({ showValues: 'auto' }))))).toEqual([]);
  });

  it('writes every column of every series beside lines where all have room, each centred over its own', () => {
    const drawing = host(drawChart(week({ showValues: 'all' })));
    expect(written(drawing)).toEqual(['2', '3', '0.5', '6', '4', '1', '1', '5']);
    const bars = [...drawing.querySelectorAll('.fc-bar')];
    [...drawing.querySelectorAll('.fc-value')].forEach((text, i) => {
      const d = bars[i]?.getAttribute('d') ?? '';
      // the path starts at the bar's left edge; its value stands over its middle
      const left = Number(/^M([\d.]+),/.exec(d)?.[1]);
      expect(Number(text.getAttribute('x'))).toBeGreaterThan(left);
    });
  });

  it('writes them all or none: where two would cross, the values are the style’s (the soft style’s highest)', () => {
    const many = Array.from({ length: 24 }, (_unused, i) => 10 + (i % 5));
    const lone = spec('soft', { kind: 'bars', series: [{ values: many }], value: String });
    expect(written(host(drawChart({ ...lone, showValues: 'all' })))).toEqual(
      written(host(drawChart(lone))),
    );
    expect(written(host(drawChart(lone)))).toEqual(['14']);
    // two lanes of the same heights, their values wider than a lane: they would cross
    const twins = spec('bars', {
      kind: 'bars',
      series: [
        { values: [12.5, 12.5, 12.5, 12.5, 12.5, 12.5, 12.5, 12.5, 12.5, 12.5] },
        { values: [12.5, 12.5, 12.5, 12.5, 12.5, 12.5, 12.5, 12.5, 12.5, 12.5] },
      ],
      value: String,
      showValues: 'all',
    });
    expect(written(host(drawChart(twins)))).toEqual([]);
  });

  it('holds them apart by the card’s measure of the value’s face, the lit ones in theirs', () => {
    const asked: Array<[string, boolean]> = [];
    const fits = host(
      drawChart(
        week({
          showValues: 'all',
          series: [
            { values: [2, 0.5, 4, 1], unit: 'mm', highlight: 'max' },
            { values: [3, 6, 1, 5], unit: 'h' },
          ],
          measureValue: (text, lit) => {
            asked.push([text, lit]);
            return 10;
          },
        }),
      ),
    );
    expect(written(fits)).toHaveLength(8);
    expect(asked).toContainEqual(['4', true]);
    expect(asked).toContainEqual(['2', false]);
    expect(fits.querySelector('.fc-value.is-lit')?.textContent).toBe('4');
    // a face too wide for the slots: only what the series asks for itself
    const wide = host(
      drawChart(
        week({
          showValues: 'all',
          series: [
            { values: [2, 0.5, 4, 1], unit: 'mm', highlight: 'max' },
            { values: [3, 6, 1, 5], unit: 'h' },
          ],
          measureValue: () => 90,
        }),
      ),
    );
    expect(written(wide)).toEqual(['4']);
  });

  it('never writes a stacked part’s value on the part over it, nor one the drawing would cut', () => {
    const stacked = spec('columns', {
      kind: 'bars',
      series: [{ values: [4, 5] }, { values: [4, 3] }],
      value: String,
      showValues: 'all',
    });
    expect(written(host(drawChart(stacked)))).toEqual([]);
    // a column to the plot's top under a headroom of 12: its value would stand over the drawing
    const tight = spec('bars', {
      kind: 'bars',
      frame: { ...frame, headroom: 12 },
      series: [{ values: [2, 4] }, { values: [1, 3] }],
      scale: { min: 0, max: 4 },
      value: String,
      showValues: 'all',
    });
    expect(written(host(drawChart(tight)))).toEqual([]);
    expect(written(host(drawChart({ ...tight, frame })))).toEqual(['2', '1', '4', '3']);
  });

  it('writes a hanging column’s value under it, where the drawing holds it', () => {
    const hanging = spec('bars', {
      kind: 'bars',
      series: [{ values: [2, -2] }, { values: [1, 1] }],
      bounds: { min: -4 },
      value: String,
      showValues: 'all',
    });
    const texts = [...host(drawChart(hanging)).querySelectorAll('.fc-value')];
    expect(texts.map((t) => t.textContent)).toEqual(['2', '1', '1', '-2']);
    // under the zero line: lower than every value over a rising column
    const y = texts.map((t) => Number(t.getAttribute('y')));
    expect(y[3]).toBeGreaterThan(Math.max(...(y.slice(0, 3) as number[])));
    // one hanging to the plot's floor would be written under the drawing: none are
    expect(written(host(drawChart({ ...hanging, bounds: {} })))).toEqual([]);
  });

  it('writes none but a series’ own lowest and highest with none', () => {
    const lone = spec('bars', { kind: 'bars', series: [{ values: [1, 2, 3] }], value: String });
    expect(written(host(drawChart(lone)))).toEqual(['1', '2', '3']);
    expect(written(host(drawChart({ ...lone, showValues: 'none' })))).toEqual([]);
    const marked = { ...lone, series: [{ values: [1, 2, 3], highlight: 'both' as const }] };
    expect(written(host(drawChart({ ...marked, showValues: 'none' })))).toEqual(['1', '3']);
  });
});

describe('the gauges, each one of Fluvy’s controls read-only', () => {
  const gauge = (preset: Parameters<typeof resolveGauge>[0], value: number | null = 62) =>
    host(
      drawGauge({
        style: resolveGauge(preset, {}),
        size: 176,
        min: 0,
        max: 100,
        value,
        format: String,
        unit: '%',
        tone: 'accent',
      }),
    );

  it('draws the dial’s ticks (the gauge card’s ring) and the thermostat’s dial read', () => {
    const ticks = gauge('ticks').querySelector('fluvy-dial') as FluvyDial;
    expect([ticks.gauge, ticks.readonly, ticks.fill]).toEqual([true, false, 0.62]);
    const dial = gauge('dial').querySelector('fluvy-dial') as FluvyDial;
    expect([dial.gauge, dial.readonly, dial.stepper, dial.value]).toEqual([false, true, false, 62]);
  });

  it('lights a ring to the value with Fluvy’s knob at its end, the reading in its middle', () => {
    const ring = gauge('ring');
    expect(ring.querySelector('.fc-ring__lit')?.getAttribute('stroke-dasharray')).toMatch(/^\d/);
    const knob = ring.querySelector('.fv-knob') as HTMLElement;
    expect(knob.style.width).toBe('24px');
    expect(ring.querySelector('.fc-gauge__value b')?.textContent).toBe('62');
    // nothing to read: nothing lit, no knob, a dash
    const none = gauge('ring', null);
    expect(none.querySelector('.fc-ring__lit')).toBeNull();
    expect(none.querySelector('.fv-knob')).toBeNull();
    expect(none.querySelector('.fc-gauge__value b')?.textContent).toBe('—');
  });

  it('draws the ruler read with the reading’s needle on the value, as a reading wears no knob (1.27)', () => {
    const ruler = gauge('ruler').querySelector('fluvy-ruler') as FluvyRuler;
    expect([ruler.readonly, ruler.marker, ruler.look, ruler.value, ruler.length]).toEqual([
      false,
      true,
      'ruler',
      62,
      176,
    ]);
  });

  it('draws the house’s bar on the ruler where the house draws its readings so (#271), in the ruler’s room', () => {
    setSliderDefaults({ ...SLIDER_DEFAULTS, reading: 'bar' });
    try {
      const ruler = gauge('ruler').querySelector('fluvy-ruler') as FluvyRuler;
      expect([ruler.marker, ruler.look, ruler.band]).toEqual([true, 'bar', 44]);
    } finally {
      setSliderDefaults(SLIDER_DEFAULTS);
    }
  });
});
