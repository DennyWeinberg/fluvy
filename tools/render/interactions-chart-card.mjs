#!/usr/bin/env node
/**
 * The Chart card (#68) on the playground's `chart` sheet, in a real Chromium. Exit code 1 on any failure.
 *   PLAYGROUND=http://127.0.0.1:5207/ node interactions-chart-card.mjs
 * What it proves:
 * - nothing leaves the plot, in both modes: every line, area, run and bar inside its chart's clip box, the dot, the
 *   knob and the bubble whole inside the chart's room and the card; every word placed by rule — the scale's ticks on
 *   one column, a style's bubble inside the plot, the axis starting where the plot does, its ends flush (a day's
 *   name centred under its column is no end) and none of its words past them;
 * - Nordpool's prices today and tomorrow: now's hairline with one knob on it, the future dashed from it, the line
 *   drawn again in the warning's and the danger's ink where it crosses their thresholds, the cheapest and the dearest
 *   two hours marked behind it in the ok and the danger tones and named in their pills; before tomorrow is published,
 *   today alone;
 * - reading: a pointer moves the cursor and its dot, the value row says the price and when, and no bubble rides over it
 *   — the marked windows' pills stay where they were, seen; the keys move it (Home, →), Escape lets it go; without the
 *   head the bubble says it in its 44 above the plot; two series read in the row's lines, the time a pill on the axis;
 * - a weather's forecast is subscribed by the hour, and two series share the value row as the legend's lines;
 * - what has happened is whole (#158): three rooms' lines of today at noon end on noon, none dashed; a room beside the
 *   price of both days, and the measured beside the weather's forecast, end on now's hairline, nothing dashed before
 *   it; a line over columns marks now once, on the line's end, the columns to come hollow; the keys read a window past
 *   now from where it rests, ← a step back from now;
 * - two units on one chart, full, compact and as tiles: each unit's series take the plot's height on a scale of their
 *   own (a price's columns under a temperature, a power beside a humidity), the ticks the columns' alone, every value
 *   in the row in its own unit;
 * - four rooms: their legend under the axis in two columns at 360, the value row's lines at 266 and 211 (where the
 *   columns would cut the names), every name legible, the card at the height it declares;
 * - a series that names a colour of the palette's (`graph-4`) wears each palette's own (`?palette=`), its line and its
 *   legend's swatch;
 * - a statistic by the day as columns and as a line (#273): each point of the line on its column's top, the pointer
 *   past the scale's column read where it is — that day's column lit, its middle under the pointer, no cursor line over
 *   the columns, both readouts that day's, its left quarter, its middle and its right quarter alike, today's so far, the
 *   axis saying its date — at a phone's column and across a desktop's.
 */
import { frame, settle, startSuite } from './lib/suite.mjs';

const suite = await startSuite();
const { check } = suite;

/**
 * Every Chart card of the page, read where it is drawn: what leaves its clip box, a mark outside its room, the ticks'
 * column, the bubble and the axis — one line per chart that breaks a rule.
 */
const audit = (page) =>
  page.evaluate(() => {
    const cards = [];
    const walk = (root) => {
      for (const el of root.querySelectorAll('*')) {
        if (el.localName === 'fluvy-chart-card') cards.push(el);
        if (el.shadowRoot) walk(el.shadowRoot);
      }
    };
    walk(document);
    const wrong = [];
    let charts = 0;
    for (const card of cards) {
      const name = card.closest('[data-frame]')?.getAttribute('data-frame') ?? '?';
      const shell = card.shadowRoot.querySelector('[data-card]')?.getBoundingClientRect();
      for (const svg of card.shadowRoot.querySelectorAll('svg.fc-chart')) {
        charts++;
        const box = svg.getBoundingClientRect();
        const clip = svg.querySelector('clipPath rect');
        const cx = box.left + Number(clip.getAttribute('x'));
        const cw = Number(clip.getAttribute('width'));
        const cy = box.top + Number(clip.getAttribute('y'));
        const ch = Number(clip.getAttribute('height'));
        for (const path of svg.querySelectorAll('path, rect.fc-stretch')) {
          if (!path.closest('g[clip-path]'))
            wrong.push(`${name}: a ${path.getAttribute('class')} outside the clipped layers`);
          const r = path.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) continue;
          if (
            r.left < cx - 0.5 ||
            r.right > cx + cw + 0.5 ||
            r.top < cy - 0.5 ||
            r.bottom > cy + ch + 0.5
          )
            wrong.push(`${name}: ${path.getAttribute('class')} leaves its plot`);
        }
        const wrapper = svg.parentElement;
        const marks = [
          ...svg.querySelectorAll('.curve-dot'),
          ...wrapper.querySelectorAll(':scope > .fv-knob'),
          ...wrapper.querySelectorAll(':scope > .fv-bubble'),
        ];
        for (const mark of marks) {
          const r = mark.getBoundingClientRect();
          if (r.top < box.top - 0.5 || r.bottom > box.bottom + 8.5)
            wrong.push(`${name}: ${mark.getAttribute('class')} leaves the chart's room`);
          if (shell && (r.left < shell.left - 0.5 || r.right > shell.right + 0.5))
            wrong.push(`${name}: ${mark.getAttribute('class')} leaves the card`);
        }
        const ticks = [...svg.querySelectorAll('.fc-tick')].map(
          (t) => t.getBoundingClientRect().right,
        );
        if (ticks.length && Math.max(...ticks) - Math.min(...ticks) > 0.75)
          wrong.push(`${name}: the ticks are not on one column`);
        const left = ticks.length ? Number(svg.querySelector('.fc-tick').getAttribute('x')) + 8 : 0;
        const classic = ![...svg.classList].some((c) => c.startsWith('fc-chart--'));
        for (const bubble of wrapper.querySelectorAll(':scope > .fv-bubble')) {
          const r = bubble.getBoundingClientRect();
          const from = classic ? (shell?.left ?? box.left) : box.left + left;
          const to = classic ? (shell?.right ?? box.right) : box.right;
          if (r.left < from - 0.5 || r.right > to + 0.5)
            wrong.push(`${name}: the bubble leaves ${classic ? 'the card' : 'its plot'}`);
        }
      }
      // the axis under the chart: it starts where the plot does, its ends flush with it — where they are its ends
      // (`is-first`, `is-last`); a day's name centred under its column is no end (the days ahead), as the chart
      // engine's suite reads it
      const chart = card.shadowRoot.querySelector('.ch-chart');
      const axis = card.shadowRoot.querySelector('.ch-axis .fv-axis');
      const svg = chart?.querySelector('svg.fc-chart');
      if (svg && axis?.children.length) {
        const tick = svg.querySelector('.fc-tick');
        const plot =
          svg.getBoundingClientRect().left + (tick ? Number(tick.getAttribute('x')) + 8 : 0);
        const a = axis.getBoundingClientRect();
        const first = axis.firstElementChild;
        const last = axis.lastElementChild;
        if (Math.abs(a.left - plot) > 0.75) wrong.push(`${name}: the axis starts off the plot`);
        if (
          (first.classList.contains('is-first') &&
            Math.abs(first.getBoundingClientRect().left - a.left) > 0.75) ||
          (last.classList.contains('is-last') &&
            Math.abs(last.getBoundingClientRect().right - a.right) > 0.75)
        )
          wrong.push(`${name}: the axis's ends are not flush`);
        // and no word of it past the plot's ends
        for (const label of axis.children) {
          const r = label.getBoundingClientRect();
          const words = label.textContent.trim();
          if (r.left < a.left - 0.75 || r.right > a.right + 0.75)
            wrong.push(`${name}: the axis's "${words}" leaves the plot`);
        }
      }
    }
    return { charts, wrong };
  });

/* ---------- both modes: nothing leaves the plot, every word placed by rule ---------- */
for (const mode of ['light', 'dark']) {
  const page = await suite.sheet('chart', { extra: mode === 'dark' ? '&mode=dark' : '' });
  const { charts, wrong } = await audit(page);
  check(
    `${mode}: ${charts} charts — nothing leaves its plot, every mark whole, every word placed by rule`,
    charts >= 12 && wrong.length === 0,
    wrong.slice(0, 6).join(' | '),
  );
  await page.close();
}

/* ---------- Nordpool: now, the future, the thresholds, the marked windows ---------- */
const page = await suite.sheet('chart');
const nordpool = frame(page, 'Chart · Nordpool').locator('fluvy-chart-card').first();
{
  const drawn = await nordpool.evaluate((card) => {
    const root = card.shadowRoot;
    const svg = root.querySelector('svg.fc-chart');
    const box = svg.getBoundingClientRect();
    const now = box.left + Number(svg.querySelector('.fc-now').getAttribute('x1'));
    const knobs = [...root.querySelectorAll('.ch-chart > .fv-knob')];
    const knob = knobs[0]?.getBoundingClientRect();
    const future = svg.querySelector('.fc-future:not(.fc-run)');
    const line = svg.querySelector('.fc-line:not(.fc-run)');
    // the steps of the past: each H the start of the next slot (every one as wide as its slot)
    const steps = (line.getAttribute('d').match(/H[\d.]+/g) ?? []).map((h) => Number(h.slice(1)));
    const widths = steps.slice(1).map((x, i) => x - steps[i]);
    // a stepped price holds its slot: now stands in its slot's middle, what is to come starts with the next slot
    const slot = Math.min(...widths);
    const runs = [...svg.querySelectorAll('.fc-run')].map(
      (run) => run.parentElement.className.baseVal,
    );
    const band = (cls) =>
      [...svg.querySelectorAll(`g.fv-tone--${cls} > .fc-run`)].map((run) => ({
        line: run.classList.contains('fc-line'),
        moves: (run.getAttribute('d').match(/M/g) ?? []).length,
        same: run.getAttribute('d') === line.getAttribute('d'),
      }));
    const stretches = [...svg.querySelectorAll('.fc-stretch')].map(
      (s) => s.parentElement.className.baseVal,
    );
    const pills = [...root.querySelectorAll('.ch-side .fc-pill')].map((pill) => ({
      tone: [...pill.classList].find((c) => c.startsWith('fv-tone--')),
      text: pill.textContent.trim(),
      label: pill.getAttribute('aria-label'),
    }));
    // the plot under the row that says the reading: its top gridline 12 under the chart's room
    const top = Math.min(
      ...[...svg.querySelectorAll('.fc-grid')].map((g) => g.getBoundingClientRect().top),
    );
    const row = root.querySelector('.ch-top').getBoundingClientRect();
    const axis = [...root.querySelectorAll('.ch-axis .fv-axis > *')].map((l) =>
      l.textContent.trim(),
    );
    return {
      now,
      knobs: knobs.length,
      knob: knob ? knob.left + knob.width / 2 : null,
      slot,
      widths: [Math.min(...widths), Math.max(...widths)],
      moves: (line.getAttribute('d').match(/M/g) ?? []).length,
      futureMoves: (future.getAttribute('d').match(/M/g) ?? []).length,
      bands: { warning: band('warning'), danger: band('danger') },
      starts: box.left + Number(/^M([\d.]+)/.exec(future.getAttribute('d'))?.[1]),
      dashes: getComputedStyle(future).strokeDasharray,
      runs: [...new Set(runs)].sort(),
      stretches,
      pills,
      gap: top - row.bottom,
      axis,
    };
  });
  check(
    'Nordpool: the past is one continuous stepped path, each step at least 6 wide (no beads), the future one dashed path',
    drawn.moves === 1 &&
      drawn.futureMoves === 1 &&
      drawn.widths[0] >= 5.9 &&
      Math.abs(drawn.widths[1] - drawn.widths[0]) < 0.05,
    JSON.stringify({ moves: drawn.moves, future: drawn.futureMoves, widths: drawn.widths }),
  );
  check(
    'Nordpool: each threshold’s band is that one path again, clipped — the past’s and the future’s, never pieces',
    ['warning', 'danger'].every((tone) => {
      const runs = drawn.bands[tone];
      return (
        runs.length === 2 &&
        runs.filter((run) => run.line).length === 1 &&
        runs.every((run) => run.moves === 1) &&
        runs.find((run) => run.line)?.same === true
      );
    }),
    JSON.stringify(drawn.bands),
  );
  check(
    'Nordpool: the plot rises under the value row (its top 12 under the chart’s room), no band of nothing',
    drawn.gap >= 12 && drawn.gap <= 25,
    String(drawn.gap),
  );
  check(
    'Nordpool: the axis’s midnight between the ends says its day',
    JSON.stringify(drawn.axis) === JSON.stringify(['Thu 00:00', 'Fri 00:00', 'Sat 00:00']),
    JSON.stringify(drawn.axis),
  );
  check(
    'Nordpool: one knob, Fluvy’s, centred on now’s hairline',
    drawn.knobs === 1 && Math.abs(drawn.knob - drawn.now) < 0.6,
    JSON.stringify(drawn),
  );
  check(
    'Nordpool: what is to come dashed from the end of now’s quarter',
    drawn.starts > drawn.now &&
      drawn.starts - drawn.now <= drawn.slot / 2 + 0.25 &&
      /^4(px)?,?\s*5(px)?$/.test(drawn.dashes),
    JSON.stringify(drawn),
  );
  check(
    'Nordpool: the line drawn again in the warning’s and the danger’s ink where it crosses them',
    JSON.stringify(drawn.runs) === JSON.stringify(['fv-tone--danger', 'fv-tone--warning']),
    JSON.stringify(drawn.runs),
  );
  check(
    'Nordpool: the cheapest and dearest two hours marked behind it, in the ok and the danger tones',
    JSON.stringify(drawn.stretches) === JSON.stringify(['fv-tone--ok', 'fv-tone--danger']),
    JSON.stringify(drawn.stretches),
  );
  check(
    'Nordpool: their pills say which, when and how much — in one form, as long as the row holds',
    drawn.pills.length === 2 &&
      drawn.pills[0].tone === 'fv-tone--ok' &&
      drawn.pills[1].tone === 'fv-tone--danger' &&
      /^Cheapest Fri \d\d:\d\d–\d\d:\d\d · −?0\.\d{3} EUR\/kWh$/.test(drawn.pills[0].label) &&
      /^Priciest Fri \d\d:\d\d–\d\d:\d\d · 0\.\d{3} EUR\/kWh$/.test(drawn.pills[1].label) &&
      drawn.pills.every((pill) =>
        pill.label.includes(pill.text.replace(/^(Cheapest|Priciest) /, '')),
      ),
    JSON.stringify(drawn.pills),
  );
  const morning = await frame(page, 'Chart · Nordpool before tomorrow')
    .locator('fluvy-chart-card')
    .first()
    .evaluate((card) => ({
      sub: card.shadowRoot.querySelector('.fv-card__sub')?.textContent.trim(),
      last: card.shadowRoot
        .querySelector('.ch-axis .fv-axis')
        ?.lastElementChild?.textContent.trim(),
    }));
  check(
    'before tomorrow is published: today alone, to its midnight',
    morning.sub === 'Today' && /^Fri 00:00$/.test(morning.last ?? ''),
    JSON.stringify(morning),
  );
}

/* ---------- reading by pointer and keys ---------- */
/** The value row's pills: each one's box, and whether it is what the page shows at its middle (nothing over it). */
const pillsOf = (card) =>
  [...card.shadowRoot.querySelectorAll('.ch-side .fc-pill')].map((pill) => {
    const r = pill.getBoundingClientRect();
    const hit = card.shadowRoot.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { box: [r.left, r.top, r.width, r.height].map(Math.round), seen: pill.contains(hit) };
  });
/** The chart's marks (the cursor, the line's dot, now's knob): each as it is seen and how it came, its fade's wait and length. */
const marksOf = (card) =>
  Object.fromEntries(
    Object.entries({
      cursor: '.fc-cursor',
      dot: 'svg.fc-chart .curve-dot',
      knob: '.fc-knob',
    }).map(([name, selector]) => {
      const mark = card.shadowRoot.querySelector(selector);
      const look = mark && getComputedStyle(mark);
      return [name, look && `${look.opacity} ${look.animationDelay} ${look.animationDuration}`];
    }),
  );
{
  const chart = nordpool.locator('.ch-chart');
  const box = await chart.boundingBox();
  const still = await nordpool.evaluate(pillsOf);
  const first = await nordpool.evaluate(marksOf);
  check(
    'before it is read, now’s knob came as the first paint draws it: after the line, over 500 ms',
    / 0\.62s 0\.5s$/.test(first.knob ?? ''),
    JSON.stringify(first),
  );
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2);
  await settle(page, 200);
  const read = await nordpool.evaluate((card) => ({
    bubbles: card.shadowRoot.querySelectorAll('.fv-bubble').length,
    label: card.shadowRoot.querySelector('.ch-now .fv-readout__label')?.textContent.trim(),
    value: card.shadowRoot
      .querySelector('.ch-now .fv-readout__value')
      ?.textContent.replace(/\s+/g, ' ')
      .trim(),
  }));
  const marks = await nordpool.evaluate(marksOf);
  const pills = await nordpool.evaluate(pillsOf);
  check(
    'a pointer reads the chart: the cursor and its dot at once (the short fade), the value row says the price and when — no bubble over it',
    marks.cursor === '1 0s 0.12s' &&
      marks.dot === '1 0s 0.12s' &&
      read.bubbles === 0 &&
      /^\d\d:\d\d$/.test(read.label ?? '') &&
      /^0\.\d{3}\s*EUR\/kWh$/.test(read.value ?? ''),
    JSON.stringify({ ...read, marks }),
  );
  check(
    'while it is read the marked windows’ pills stay where they were, nothing over them',
    pills.length === 2 &&
      JSON.stringify(pills.map((p) => p.box)) === JSON.stringify(still.map((p) => p.box)) &&
      pills.every((p) => p.seen),
    JSON.stringify({ still, pills }),
  );
  await page.mouse.move(0, 0);
  await settle(page, 200);
  const back = await nordpool.evaluate(marksOf);
  check(
    'let go, now’s knob is back at once, in the short fade (not the first paint’s wait)',
    back.knob === '1 0s 0.12s' && back.cursor === null,
    JSON.stringify(back),
  );
  // reduced motion: the marks with the read, no fade at all
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height / 2);
  await settle(page, 50);
  const calm = await nordpool.evaluate(marksOf);
  check(
    'under reduced motion the cursor and its dot come with the read, unfaded',
    calm.cursor === '1 0s 0.001s' && calm.dot === '1 0s 0.001s',
    JSON.stringify(calm),
  );
  await page.mouse.move(0, 0);
  await page.emulateMedia({ reducedMotion: null });
  await settle(page, 150);
  await chart.focus();
  await page.keyboard.press('Home');
  await settle(page, 100);
  const home = await nordpool.evaluate((card) =>
    card.shadowRoot.querySelector('.ch-now .fv-readout__label')?.textContent.trim(),
  );
  await page.keyboard.press('ArrowRight');
  await settle(page, 100);
  const next = await nordpool.evaluate((card) =>
    card.shadowRoot.querySelector('.ch-now .fv-readout__label')?.textContent.trim(),
  );
  await page.keyboard.press('Escape');
  await settle(page, 100);
  const after = await nordpool.evaluate((card) => ({
    label: card.shadowRoot.querySelector('.ch-now .fv-readout__label')?.textContent.trim(),
    bubble: card.shadowRoot.querySelector('.ch-chart > .fv-bubble') !== null,
  }));
  check(
    'the keys read it too: Home its start, → the next slot (an hour at 360), Escape lets it go',
    home === '00:00' && next === '01:00' && after.label === 'Now' && !after.bubble,
    JSON.stringify({ home, next, after }),
  );
}

/* ---------- without the head the bubble reads it; the legend's lines read it, the time on the axis ---------- */
{
  /** A frame's chart read by the pointer at a fraction of its width: what `look` finds there, then let go. */
  const readFrame = async (title, at, look) => {
    const card = frame(page, title).locator('fluvy-chart-card').first();
    const chart = card.locator('.ch-chart');
    await chart.scrollIntoViewIfNeeded();
    const box = await chart.boundingBox();
    await page.mouse.move(box.x + box.width * at, box.y + box.height / 2);
    await settle(page, 200);
    const got = await card.evaluate(look);
    await page.mouse.move(0, 0);
    await settle(page, 150);
    return got;
  };
  const bare = await readFrame('Chart · forecast band', 0.5, (card) => {
    const chart = card.shadowRoot.querySelector('.ch-chart').getBoundingClientRect();
    const bubble = card.shadowRoot.querySelector('.ch-chart > .fv-bubble');
    const grid = [...card.shadowRoot.querySelectorAll('svg.fc-chart .fc-grid')].map(
      (g) => g.getBoundingClientRect().top,
    );
    return {
      row: card.shadowRoot.querySelector('.ch-top') !== null,
      bubble: bubble?.textContent.replace(/\s+/g, ' ').trim(),
      // the plot keeps the bubble's 44 above it, and the bubble stands in it
      room: Math.min(...grid) - chart.top,
      top: bubble ? bubble.getBoundingClientRect().top - chart.top : null,
    };
  });
  check(
    'without the head (show_head: false) the bubble says the reading and when, in its 44 above the plot',
    !bare.row &&
      /^\d+(\.\d+)? kW\s*\d\d:\d\d$/.test(bare.bubble ?? '') &&
      bare.room >= 44 &&
      bare.top >= 0,
    JSON.stringify(bare),
  );
  const two = await readFrame('Chart · measured and forecast', 0.3, (card) => {
    const root = card.shadowRoot;
    const axis = root.querySelector('.ch-axis');
    const a = axis.getBoundingClientRect();
    const when = root.querySelector('.ch-axis > .ch-when')?.getBoundingClientRect();
    const svg = root.querySelector('svg.fc-chart');
    const cursor = svg.querySelector('.fc-cursor');
    const x = cursor
      ? svg.getBoundingClientRect().left + Number(cursor.getAttribute('x1'))
      : Number.NaN;
    return {
      bubbles: root.querySelectorAll('.fv-bubble').length,
      when: root.querySelector('.ch-axis > .ch-when')?.textContent.trim(),
      hours: getComputedStyle(axis.querySelector('.fv-axis')).opacity,
      inside: when ? when.left >= a.left - 0.5 && when.right <= a.right + 0.5 : false,
      off: when ? Math.abs(when.left + when.width / 2 - x) : null,
      values: [...root.querySelectorAll('.ch-lines .fc-legend__value')].map((v) =>
        v.textContent.trim(),
      ),
    };
  });
  check(
    'two series read in the row’s lines: no bubble, when a pill on the axis under the cursor, the hours giving way',
    two.bubbles === 0 &&
      /^\d\d:\d\d$/.test(two.when ?? '') &&
      two.hours === '0' &&
      two.inside &&
      two.off !== null &&
      two.off < 1 &&
      two.values.length === 2,
    JSON.stringify(two),
  );
}

/* ---------- a forecast after the measured, the legend in the value row ---------- */
{
  const subscribed = await page.evaluate(() =>
    window.fluvyMock.wsCalls.some(
      (c) =>
        c.type === 'weather/subscribe_forecast' &&
        c.message.entity_id === 'weather.ch_home' &&
        c.message.forecast_type === 'hourly',
    ),
  );
  const both = await frame(page, 'Chart · measured and forecast')
    .locator('fluvy-chart-card')
    .first()
    .evaluate((card) => ({
      names: [...card.shadowRoot.querySelectorAll('.ch-lines .fc-legend__name')].map((n) =>
        n.textContent.trim(),
      ),
      lines: card.shadowRoot.querySelectorAll('svg.fc-chart .fc-line').length,
      future: card.shadowRoot.querySelectorAll('svg.fc-chart .fc-future').length,
    }));
  check(
    'a weather’s forecast is subscribed by the hour and drawn after the measured, the legend in the row',
    subscribed &&
      JSON.stringify(both.names) === JSON.stringify(['Living room', 'Outside']) &&
      both.future >= 1,
    JSON.stringify({ subscribed, ...both }),
  );
}

/* ---------- what has happened is whole: only what runs past now is dashed (#158) ---------- */
{
  // each chart's width, now's hairline, where each line ends and where each dashed path starts
  const read = (title) =>
    frame(page, title)
      .locator('fluvy-chart-card')
      .first()
      .evaluate((card) => {
        const svg = card.shadowRoot.querySelector('svg.fc-chart');
        const end = (d) => Number([...(d ?? '').matchAll(/(-?[\d.]+),-?[\d.]+$/g)].at(-1)?.[1]);
        const start = (d) => Number(/^M(-?[\d.]+),/.exec(d ?? '')?.[1]);
        return {
          width: Number(svg.getAttribute('width')),
          now: Number(svg.querySelector('.fc-now')?.getAttribute('x1')),
          lines: [...svg.querySelectorAll('.curve-line, .fc-line:not(.fc-run)')].map((line) =>
            end(line.getAttribute('d')),
          ),
          dashed: [...svg.querySelectorAll('.fc-future:not(.fc-run)')].map((future) =>
            start(future.getAttribute('d')),
          ),
        };
      });
  const near = (a, b) => Math.abs(a - b) <= 0.5;
  // classic marks no now: noon is the plot's middle
  const noon = await read('Chart · today at noon');
  check(
    'today at noon: three rooms’ lines whole to noon, none of them dashed as to come',
    noon.lines.length === 3 &&
      noon.lines.every((x) => near(x, noon.width / 2)) &&
      noon.dashed.length === 0,
    JSON.stringify(noon),
  );
  // the history first: its line ends on now, every dash (the price's tomorrow, the weather's hours) from now on; noon
  // is a quarter of the two days
  for (const [title, at] of [
    ['today and tomorrow at noon', 1 / 4],
    ['measured and forecast', null],
  ]) {
    const drawn = await read(`Chart · ${title}`);
    check(
      `${title}: the room’s line whole to now’s hairline, nothing dashed before it`,
      (at === null || near(drawn.now, drawn.width * at)) &&
        near(drawn.lines[0], drawn.now) &&
        drawn.dashed.length >= 1 &&
        drawn.dashed.every((x) => x >= drawn.now - 0.5),
      JSON.stringify(drawn),
    );
  }
  // a line over columns: one now, on the line's end (the columns draw none of their own), the hours to come hollow
  const over = await frame(page, 'Chart · a line over columns at noon')
    .locator('fluvy-chart-card')
    .first()
    .evaluate((card) => {
      const root = card.shadowRoot;
      const line = root.querySelector('svg.fc-chart .fc-line:not(.fc-run)')?.getAttribute('d');
      return {
        charts: root.querySelectorAll('svg.fc-chart').length,
        now: [...root.querySelectorAll('.fc-now')].map((n) => Number(n.getAttribute('x1'))),
        end: Number([...(line ?? '').matchAll(/(-?[\d.]+),-?[\d.]+$/g)].at(-1)?.[1]),
        knobs: root.querySelectorAll('.ch-chart > .fv-knob').length,
        // each column's middle, and whether it is to come
        columns: [...root.querySelectorAll('.fc-bar')].map((bar) => {
          const box = bar.getBBox();
          return [box.x + box.width / 2, bar.classList.contains('fc-bar--hollow')];
        }),
      };
    });
  check(
    'a line over columns at noon: one now hairline, on the line’s end, its knob there, the hours to come hollow',
    over.charts === 2 &&
      over.now.length === 1 &&
      near(over.now[0], over.end) &&
      over.knobs === 1 &&
      over.columns.some(([, hollow]) => hollow) &&
      over.columns.every(([x, hollow]) => (hollow ? x > over.now[0] : x < over.now[0])),
    JSON.stringify(over),
  );
  // the keys read a window past now from where it rests: ← a step back from now, not from the window's end
  const keyed = frame(page, 'Chart · today and tomorrow at noon')
    .locator('fluvy-chart-card')
    .first();
  await keyed.locator('.ch-chart').focus();
  await page.keyboard.press('ArrowLeft');
  await settle(page, 100);
  const stepped = await keyed.evaluate((card) => {
    const svg = card.shadowRoot.querySelector('svg.fc-chart');
    return {
      when: card.shadowRoot.querySelector('.ch-axis > .ch-when')?.textContent.trim(),
      cursor: Number(svg.querySelector('.fc-cursor')?.getAttribute('x1')),
      now: Number(svg.querySelector('.fc-now')?.getAttribute('x1')),
    };
  });
  await page.keyboard.press('Escape');
  await settle(page, 100);
  check(
    'the keys read a window past now from where it rests: ← a step back from noon, not from its end',
    /^11:\d\d$/.test(stepped.when ?? '') &&
      stepped.cursor < stepped.now &&
      stepped.now - stepped.cursor <= 12,
    JSON.stringify(stepped),
  );
}
await page.close();

/* ---------- two units: each on a scale of its own, the ticks the columns' ---------- */
{
  const page = await suite.sheet('chart');
  // every card of a frame: its ticks, how far up its plot each line (what has happened and what is to come) and the
  // tallest columns reach, and the values its row says
  const read = (title) =>
    frame(page, title)
      .locator('fluvy-chart-card')
      .evaluateAll((cards) =>
        cards.map((card) => {
          const root = card.shadowRoot;
          const svgs = [...root.querySelectorAll('svg.fc-chart')];
          // the plot: a vertical gridline's ends, else a spark's frame (4 above it and under it)
          const down = [...svgs[0].querySelectorAll('.fc-grid')].find(
            (line) => line.getAttribute('x1') === line.getAttribute('x2'),
          );
          const [top, bottom] = down
            ? [Number(down.getAttribute('y1')), Number(down.getAttribute('y2'))]
            : [4, Number(svgs[0].getAttribute('height')) - 4];
          const share = (ys) => (Math.max(...ys) - Math.min(...ys)) / (bottom - top);
          const ysOf = (path) =>
            [...(path.getAttribute('d') ?? '').matchAll(/-?[\d.]+,(-?[\d.]+)/g)].map((m) => +m[1]);
          const tops = svgs.flatMap((svg) =>
            [...svg.querySelectorAll('.fc-bar')].map((bar) => ysOf(bar)[0]),
          );
          return {
            ticks: [...svgs[0].querySelectorAll('.fc-tick')].map((t) => Number(t.textContent)),
            lines: svgs.flatMap((svg) =>
              [...svg.querySelectorAll('.fc-line:not(.fc-run), .curve-line')].map((line) =>
                share(
                  [
                    ...line.parentElement.querySelectorAll(
                      '.fc-line:not(.fc-run), .curve-line, .fc-future:not(.fc-run)',
                    ),
                  ].flatMap(ysOf),
                ),
              ),
            ),
            columns: tops.length ? (bottom - Math.min(...tops)) / (bottom - top) : null,
            values: [...root.querySelectorAll('.ch-lines .fc-legend__value')].map((v) =>
              v.textContent.replace(/\s+/g, ' ').trim(),
            ),
          };
        }),
      );
  const tall = (x) => x > 0.7;
  const [price, power] = await read('Chart · two units');
  check(
    'two units: a price’s columns under a temperature, each its height, the ticks the price’s, each value in its unit',
    price.ticks.length > 1 &&
      Math.max(...price.ticks) < 1 &&
      tall(price.columns) &&
      price.lines.length === 1 &&
      price.lines.every(tall) &&
      /€\/kWh$/.test(price.values[0] ?? '') &&
      /°C$/.test(price.values[1] ?? ''),
    JSON.stringify(price),
  );
  check(
    'two units: a power beside a humidity, each its height, each value in its unit',
    power.lines.length === 2 &&
      power.lines.every(tall) &&
      / W$/.test(power.values[0] ?? '') &&
      / %$/.test(power.values[1] ?? ''),
    JSON.stringify(power),
  );
  const [compact, ...tiles] = await read('Chart · two units, compact and tiles');
  check(
    'two units, compact and as tiles: the price’s ticks and columns, and every spark’s line, each its height',
    Math.max(...compact.ticks) < 1 &&
      tall(compact.columns) &&
      compact.lines.every(tall) &&
      tiles.length === 2 &&
      tiles.every((tile) => tile.lines.length === 2 && tile.lines.every(tall)),
    JSON.stringify({ compact, tiles }),
  );
  await page.close();
}

/* ---------- a legend of four or more: names that read at every width, the card at its height ---------- */
{
  // under the axis in two columns at 360; at 266 and 211 the value row's lines, one a row, each reading at its end;
  // every name its first letters at the least, and the card the height it declares
  const wrong = [];
  for (const width of [360, 266, 211]) {
    const page = await suite.sheet('chart', { width });
    const laid = await frame(page, 'Chart · four rooms')
      .locator('fluvy-chart-card')
      .first()
      .evaluate((card) => {
        const root = card.shadowRoot;
        return {
          under: root.querySelectorAll('.ch-legend .fc-legend__item').length,
          inRow: root.querySelectorAll('.ch-lines .fc-legend__item').length,
          // a name's box: the room it has, against what it needs (three letters and the ellipsis at the least)
          names: [...root.querySelectorAll('.fc-legend__name')].map((name) => [
            Math.round(name.getBoundingClientRect().width),
            name.scrollWidth,
          ]),
          height: Math.round(root.querySelector('[data-card]').getBoundingClientRect().height),
          declared: card.constructor.layoutHeight(card.config),
        };
      });
    const legible = laid.names.every(([room, needs]) => room >= Math.min(needs, 32));
    const placed = width === 360 ? laid.under === 4 : laid.inRow === 4;
    if (!legible || !placed || laid.height !== laid.declared)
      wrong.push(`${width} ${JSON.stringify(laid)}`);
    await page.close();
  }
  check(
    'four rooms: the legend under the axis at 360, in the value row at 266 and 211, every name legible, the card at its height',
    wrong.length === 0,
    wrong.join(' | '),
  );
}

/* ---------- a series that names a colour of the palette's follows the palette ---------- */
{
  // the forecast after the measured names the palette's fourth series colour: Sage's on Sage, Volt's on Volt
  const worn = {};
  for (const palette of ['sage', 'volt']) {
    const sheet = await suite.sheet('chart', { extra: `&palette=${palette}` });
    worn[palette] = await frame(sheet, 'Chart · measured and forecast')
      .locator('fluvy-chart-card')
      .first()
      .evaluate((card) => {
        const hex = getComputedStyle(card).getPropertyValue('--fluvy-graph-4').trim();
        const root = card.shadowRoot;
        const outside = [...root.querySelectorAll('.fc-legend__item')].find((item) =>
          item.textContent.trim().startsWith('Outside'),
        );
        return {
          token: `rgb(${hex
            .slice(1)
            .match(/../g)
            .map((h) => parseInt(h, 16))
            .join(', ')})`,
          lines: [...root.querySelectorAll('svg.fc-chart .fc-line')].map(
            (line) => getComputedStyle(line).stroke,
          ),
          swatch: getComputedStyle(outside.querySelector('.fc-legend__swatch')).backgroundColor,
        };
      });
    await sheet.close();
  }
  check(
    'a series that names the palette’s fourth series colour wears Sage’s on Sage and Volt’s on Volt, its line and its swatch',
    ['sage', 'volt'].every(
      (palette) =>
        worn[palette].lines.includes(worn[palette].token) &&
        worn[palette].swatch === worn[palette].token,
    ) && worn.sage.token !== worn.volt.token,
    JSON.stringify(worn),
  );
}

/* ---------- a statistic by the day as columns and as a line (#273) ---------- */
{
  const wrong = [];
  for (const [width, title] of [
    [360, 'Chart · a day’s use as columns and as a line, a phone'],
    [900, 'Chart · a day’s use as columns and as a line'],
  ]) {
    const page = await suite.sheet('chart', { width });
    const card = frame(page, title).locator('fluvy-chart-card').first();
    const chart = card.locator('.ch-chart');
    await chart.scrollIntoViewIfNeeded();
    await settle(page, 1200);
    // where each column's middle and top are, and where the line's points stand
    const laid = await card.evaluate((card) => {
      const [columns, lines] = card.shadowRoot.querySelectorAll('svg.fc-chart');
      const box = columns.getBoundingClientRect();
      const bars = [...columns.querySelectorAll('.fc-bar')].map((bar) => {
        const r = bar.getBoundingClientRect();
        return { x: r.left + r.width / 2 - box.left, top: r.top - box.top };
      });
      const d = lines.querySelector('.curve-line, .fc-line:not(.fc-run)').getAttribute('d');
      const points = [...d.matchAll(/(?:^M| )(-?[\d.]+),(-?[\d.]+)(?= C|$)/g)].map((m) => [
        Number(m[1]),
        Number(m[2]),
      ]);
      return { left: box.left, top: box.top, bars, points: points.slice(1, -1) };
    });
    const off = laid.points.filter(
      ([x, y], i) => Math.abs(x - laid.bars[i].x) > 0.6 || Math.abs(y - laid.bars[i].top) > 1.6,
    );
    if (laid.points.length !== laid.bars.length || off.length)
      wrong.push(
        `${width}: the line's points off their columns' tops ${JSON.stringify(off.slice(0, 3))}`,
      );
    const read = () =>
      card.evaluate((card) => {
        const root = card.shadowRoot;
        // under a line the column read is lit, and is the chart's cursor: no line is drawn over the columns
        const lit = [...root.querySelectorAll('svg.fc-chart .fc-bar.is-read')];
        const box = lit[0]?.getBoundingClientRect();
        return {
          values: [...root.querySelectorAll('.ch-reads .fv-readout__value')].map((v) =>
            v.textContent.replace(/\s+/g, ''),
          ),
          when: root.querySelector('.ch-when')?.textContent.trim(),
          cursor: lit.length === 1 && box ? box.left + box.width / 2 : null,
          line: root.querySelector('svg.fc-chart :is(.fc-cursor, .curve-cursor)') !== null,
        };
      });
    // the second column, one a third of the way, the one before today's and today's: each at three places
    for (const k of [1, 10, laid.bars.length - 2, laid.bars.length - 1]) {
      const bar = laid.bars[k];
      const slot = laid.bars[1].x - laid.bars[0].x;
      const said = [];
      for (const quarter of [-0.25, 0, 0.25]) {
        await page.mouse.move(laid.left + bar.x + quarter * slot, laid.top + 60);
        await settle(page, 150);
        said.push(await read());
      }
      const [first] = said;
      const same = said.every((r) => JSON.stringify(r.values) === JSON.stringify(first.values));
      const under = said.every(
        (r) => r.cursor !== null && !r.line && Math.abs(r.cursor - (laid.left + bar.x)) < 1,
      );
      const today = k === laid.bars.length - 1;
      // the day still running is said by its word, as a week's and a month's are (#305)
      const dated = today
        ? first.when === 'Today'
        : /^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}$/.test(first.when ?? '');
      if (
        !same ||
        !under ||
        !dated ||
        first.values[0] !== first.values[1] ||
        first.values[0] === '—'
      )
        wrong.push(`${width} column ${k}: ${JSON.stringify(said)}`);
    }
    await page.mouse.move(0, 0);
    await page.close();
  }
  check(
    'a statistic by the day as columns and as a line (#273): its points on the columns’ tops, the pointer read where it is past the scale, the day under it lit with no cursor line, both readouts that day, today so far, the day said by its date',
    wrong.length === 0,
    wrong.slice(0, 4).join(' | '),
  );
}

/* ---------- columns and lines together: the styles, two kinds of columns, a band ---------- */
{
  const page = await suite.sheet('chart', { width: 360 });
  await settle(page, 1200);
  // a line over columns in each style: no fill nor soft copy over the columns, the columns solid in their soft tone
  const styles = await frame(page, 'Chart · a line over columns in each style')
    .locator('fluvy-chart-card')
    .evaluateAll((cards) =>
      cards.map((card) => {
        const [columns, lines] = card.shadowRoot.querySelectorAll('svg.fc-chart');
        const bar = columns.querySelector('.fc-bar:not(.fc-bar--quiet):not(.is-lit)');
        return {
          under: lines.querySelectorAll('.fc-area, .curve-area, .fc-glow').length,
          combined: columns.classList.contains('fc-combined'),
          opacity: bar ? getComputedStyle(bar).fillOpacity : '1',
        };
      }),
    );
  check(
    'a line over columns in each style: nothing of the line’s fills or copies over the columns, the columns solid',
    styles.length === 4 && styles.every((s) => s.under === 0 && s.combined && s.opacity === '1'),
    JSON.stringify(styles),
  );
  // two kinds of columns stand side by side, never one over another
  const boxes = await frame(page, 'Chart · two kinds of columns')
    .locator('fluvy-chart-card')
    .first()
    .evaluate((card) =>
      [...card.shadowRoot.querySelectorAll('svg.fc-chart .fc-bar')]
        .map((bar) => bar.getBBox())
        .map((box) => [box.x, box.width])
        .sort((a, b) => a[0] - b[0]),
    );
  check(
    'two kinds of columns: side by side, a day’s two apart, none over another',
    boxes.length > 2 &&
      boxes.length % 2 === 0 &&
      boxes.every(([x], i) => i === 0 || x >= boxes[i - 1][0] + boxes[i - 1][1] + 1),
    JSON.stringify(boxes.slice(0, 4)),
  );
  // a band of the line's stands behind the columns, in the columns' drawing; the line's own draws none
  const band = await frame(page, 'Chart · columns under a band')
    .locator('fluvy-chart-card')
    .first()
    .evaluate((card) => {
      const [columns, lines] = card.shadowRoot.querySelectorAll('svg.fc-chart');
      const drawn = columns.querySelector('.fc-band');
      const bar = columns.querySelector('.fc-bar');
      return {
        behind: Boolean(drawn && bar && drawn.compareDocumentPosition(bar) & 4),
        over: lines.querySelectorAll('.fc-band').length,
      };
    });
  check(
    'columns under a band: the band behind the columns, none over them',
    band.behind && band.over === 0,
    JSON.stringify(band),
  );
  await page.close();
}

await suite.finish();
