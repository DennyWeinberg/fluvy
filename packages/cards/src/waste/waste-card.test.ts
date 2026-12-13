// @vitest-environment happy-dom
import type { HomeAssistant, LovelaceCardConfig } from '@fluvy/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cardsDefined } from '../index.js';
import { shownFields } from '../shared/fixtures/editor.js';
import { stylesOf } from '../shared/fixtures/styles.js';
import { editorWord, visibleFields } from '../shared/form.js';
import { wasteHeaded, wasteHeight } from '../waste-family.js';
import { FluvyWasteCard } from './waste-card.js';
import { getConfigForm, lists as typeLists } from './waste-editor.js';

// every family is fetched before the tests run, the waste card among them: its tag is defined before a page needs it
beforeAll(() => cardsDefined());
afterEach(() => document.body.replaceChildren());

/*
 * The Waste collection card (#282, @Gnomi2), on his picture's evening: Thursday 26 November 2026 at 22:43 in the
 * Netherlands, his Afvalwijzer sensors saying residual on Monday 30 November, organic on Monday 7 December and paper
 * on Wednesday 23 December, each its collection's midnight written in UTC as a timestamp sensor's state is.
 */

const STAMP = '2026-11-26T06:00:00+00:00';
const AT = '2026-11-26T22:43:00+01:00';
const state = (id: string, value: string, attributes: Record<string, unknown> = {}) => ({
  entity_id: id,
  state: value,
  attributes,
  last_changed: STAMP,
  last_updated: STAMP,
});
const afvalwijzer = (type: string, at: string, days: number) =>
  state(`sensor.afvalwijzer_${type}`, at, {
    friendly_name: `Afvalwijzer ${type}`,
    device_class: 'timestamp',
    days_until_collection_date: days,
  });

const STATES = {
  'sensor.afvalwijzer_restafval': afvalwijzer('restafval', '2026-11-29T23:00:00+00:00', 4),
  'sensor.afvalwijzer_gft': afvalwijzer('gft', '2026-12-06T23:00:00+00:00', 11),
  'sensor.afvalwijzer_papier': afvalwijzer('papier', '2026-12-22T23:00:00+00:00', 27),
  'sensor.afvalwijzer_pmd': afvalwijzer('pmd', '2026-11-29T23:00:00+00:00', 4),
  'sensor.afvalwijzer_textiel': state('sensor.afvalwijzer_textiel', 'unavailable', {
    friendly_name: 'Afvalwijzer textiel',
  }),
  'sensor.bulky': state('sensor.bulky', 'On request', { friendly_name: 'Bulky waste' }),
  'calendar.afval': state('calendar.afval', 'off', { friendly_name: 'Afval' }),
};

const RESIDUAL = { entity: 'sensor.afvalwijzer_restafval', name: 'Residual' };
const ORGANIC = { entity: 'sensor.afvalwijzer_gft', name: 'Organic' };
const PAPER = { entity: 'sensor.afvalwijzer_papier', name: 'Paper' };
const HIS = { subtitle: 'Home', _now: AT, types: [PAPER, RESIDUAL, ORGANIC] };

/** The calendar's events, as Home Assistant serves them. */
const EVENTS = [
  { summary: 'Restafval', start: { date: '2026-11-30' }, end: { date: '2026-12-01' } },
  { summary: 'GFT-afval', start: { date: '2026-12-07' }, end: { date: '2026-12-08' } },
  { summary: 'Restafval', start: { date: '2026-12-14' }, end: { date: '2026-12-15' } },
];

const house = (states: Record<string, unknown> = STATES) =>
  ({
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24', date_format: 'DMY' },
    config: { unit_system: { temperature: '°C' }, time_zone: 'Europe/Amsterdam' },
    states,
    entities: {},
    devices: {},
    areas: {},
    user: { id: 'u', is_admin: true },
    localize: (key: string) => key,
    formatEntityState: (s: { state: string }) => s.state,
    hassUrl: (path: string) => path,
    callService: () => Promise.resolve(),
    callApi: (_method: string, path: string) =>
      Promise.resolve(path.startsWith('calendars/calendar.afval?') ? EVENTS : []),
  }) as unknown as HomeAssistant;

type CardElement = HTMLElement & {
  setConfig(config: LovelaceCardConfig): void;
  hass: HomeAssistant;
  updateComplete: Promise<boolean>;
};
type Pressed = HTMLElement & { fvTap?: () => void; fvHold?: () => void };

async function drawn(config: Partial<LovelaceCardConfig>, hass = house()): Promise<CardElement> {
  const card = document.createElement('fluvy-waste-card') as CardElement;
  card.setConfig({ type: 'custom:fluvy-waste-card', ...config });
  card.hass = hass;
  (card as unknown as { width: number }).width = 360;
  document.body.append(card);
  await card.updateComplete;
  return card;
}
const root = (card: CardElement): ShadowRoot => card.shadowRoot!;
const text = (card: CardElement, selector: string): string[] =>
  [...root(card).querySelectorAll(selector)].map((one) => one.textContent?.trim() ?? '');
const rows = (card: CardElement): HTMLElement[] => [
  ...root(card).querySelectorAll<HTMLElement>('.ws-row'),
];

describe('the Waste collection card (#282)', () => {
  it('draws his picture: the head and its place, the next collection, the two weeks, a row a type soonest first', async () => {
    const card = await drawn(HIS);
    expect(text(card, '.fv-card__title')).toEqual(['Collection days']);
    expect(text(card, '.fv-card__sub')).toEqual(['Home']);
    // at 22:43 the collection at midnight four days on is "in 4 days", never the 3 its hours round to
    expect(text(card, '.ws-next > *')).toEqual([
      'Next collection',
      'Residual',
      'Monday 30 November · in 4 days',
    ]);
    expect(text(card, '.ws-ahead')).toEqual(['Next two weeks']);
    // a marker on the 4th and the 11th day; paper's 27th is past the line
    const marks = [...root(card).querySelectorAll<HTMLElement>('.ws-mark')];
    expect(marks.map((mark) => mark.style.left)).toEqual(['87px', '239px']);
    expect(text(card, '.ws-scale > span')).toEqual(['today', '+7', '+14']);
    expect(text(card, '.ws-row .fv-row__title')).toEqual(['Residual', 'Organic', 'Paper']);
    expect(text(card, '.ws-row .fv-row__sub')).toEqual([
      'Monday 30 November',
      'Monday 7 December',
      'Wednesday 23 December',
    ]);
    expect(text(card, '.ws-row > .fv-row__value')).toEqual([
      'In 4 days',
      'In 11 days',
      'In 27 days',
    ]);
    // the residual bin in no colour on the well, organic and paper washed in their kinds' colours
    expect(rows(card).map((row) => row.classList.contains('is-tinted'))).toEqual([
      false,
      true,
      true,
    ]);
    expect(text(card, '.ws-line')).toEqual(['']);
    expect(root(card).querySelector('.ws-line')!.getAttribute('aria-label')).toBe(
      'Residual · in 4 days, Organic · in 11 days',
    );
  });

  it('says today and tomorrow in words, both types of one day, the rows as written and the date at their ends', async () => {
    const card = await drawn({
      ...HIS,
      _now: '2026-11-29T09:00:00+01:00',
      types: [PAPER, RESIDUAL, ORGANIC, 'sensor.afvalwijzer_pmd'],
      sort: 'none',
      label: 'date',
    });
    expect(text(card, '.ws-big')).toEqual(['Residual and Afvalwijzer pmd']);
    expect(text(card, '.ws-when')).toEqual(['Monday 30 November · tomorrow']);
    expect(text(card, '.ws-row .fv-row__title')).toEqual([
      'Paper',
      'Residual',
      'Organic',
      'Afvalwijzer pmd',
    ]);
    expect(text(card, '.ws-row .fv-row__sub')).toEqual([
      'In 24 days',
      'Tomorrow',
      'In 8 days',
      'Tomorrow',
    ]);
    expect(text(card, '.ws-row > .fv-row__value')).toEqual([
      'Wed 23 Dec',
      'Mon 30 Nov',
      'Mon 7 Dec',
      'Mon 30 Nov',
    ]);
    // the two of Monday on one marker, side by side; packaging told by its words, in its colour
    const monday = root(card).querySelector('.ws-mark')!;
    expect(monday.children).toHaveLength(2);
    expect(rows(card)[3]!.classList.contains('is-tinted')).toBe(true);
    const today = await drawn({ ...HIS, _now: '2026-11-30T07:00:00+01:00' });
    expect(text(today, '.ws-when')).toEqual(['Monday 30 November · today']);
    expect(text(today, '.ws-row > .fv-row__value')[0]).toBe('Today');
  });

  it('says to put it out from the evening before, on the day until its time, and at no other time', async () => {
    const evening = await drawn({ ...HIS, reminder: true, _now: '2026-11-29T18:00:00+01:00' });
    const panel = root(evening).querySelector('.ws-next')!;
    expect(panel.classList.contains('is-tinted')).toBe(true);
    expect(text(evening, '.ws-next > .fv-label')).toEqual(['Put out tonight']);
    expect(text(evening, '.ws-big')).toEqual(['Residual']);
    const before = await drawn({ ...HIS, reminder: true, _now: '2026-11-29T17:59:00+01:00' });
    expect(text(before, '.ws-next > .fv-label')).toEqual(['Next collection']);
    // its own evening
    const early = await drawn({
      ...HIS,
      reminder: true,
      reminder_from: '16:30:00',
      _now: '2026-11-29T17:00:00+01:00',
    });
    expect(text(early, '.ws-next > .fv-label')).toEqual(['Put out tonight']);
    // on the day: only where a time is set, and until it
    const morning = { ...HIS, reminder: true, _now: '2026-11-30T07:10:00+01:00' };
    expect(text(await drawn(morning), '.ws-next > .fv-label')).toEqual(['Next collection']);
    const until = await drawn({ ...morning, reminder_until: '07:30' });
    expect(text(until, '.ws-next > .fv-label')).toEqual(['Put out now']);
    const after = await drawn({ ...morning, reminder_until: '07:00' });
    expect(text(after, '.ws-next > .fv-label')).toEqual(['Next collection']);
    // the next collection hidden, the head says it in its place, its words in the type's colour
    const head = await drawn({
      ...HIS,
      reminder: true,
      show_next: false,
      _now: '2026-11-29T20:15:00+01:00',
    });
    expect(text(head, '.fv-card__sub')).toEqual(['Put out tonight · Residual']);
    expect(text(head, '.ws-said')).toEqual(['Put out tonight']);
    // off unless asked
    const asked = await drawn({ ...HIS, _now: '2026-11-29T20:15:00+01:00' });
    expect(text(asked, '.ws-next > .fv-label')).toEqual(['Next collection']);
  });

  it('says what it cannot read: words with no date, a sensor out of reach, one gone, keeping its rows', async () => {
    const card = await drawn({
      ...HIS,
      types: [RESIDUAL, 'sensor.bulky', 'sensor.afvalwijzer_textiel', 'sensor.gone'],
    });
    expect(text(card, '.ws-row .fv-row__sub')).toEqual([
      'Monday 30 November',
      'No date',
      'Unavailable',
      'Not found',
    ]);
    expect(text(card, '.ws-row > .fv-row__value')).toEqual(['In 4 days', '—', '—', '—']);
    expect(rows(card).map((row) => row.classList.contains('is-unavailable'))).toEqual([
      false,
      false,
      true,
      true,
    ]);
    // nothing to read at all: the head's circle in the off skin, the panel's dashes, the rows kept
    const none = await drawn({ ...HIS, types: ['sensor.afvalwijzer_textiel', 'sensor.gone'] });
    expect(root(none).querySelector('.fv-card__head .fv-ico--off')).not.toBeNull();
    expect(text(none, '.ws-big')).toEqual(['—']);
    expect(rows(none)).toHaveLength(2);
    // quiet out of reach: the row at rest, its words still saying so
    const quiet = await drawn({
      ...HIS,
      unavailable: 'quiet',
      types: ['sensor.afvalwijzer_textiel'],
    });
    expect(rows(quiet)[0]!.classList.contains('is-unavailable')).toBe(false);
    expect(text(quiet, '.ws-row .fv-row__sub')).toEqual(['Unavailable']);
  });

  it('reads a calendar: each type by its events’ words, named by them, every one of them on the line', async () => {
    const card = await drawn({
      ...HIS,
      types: [
        { entity: 'calendar.afval', match: 'gft' },
        { entity: 'calendar.afval', match: 'Restafval' },
      ],
    });
    // its events are on their way at first: the rows at rest
    await new Promise((resolve) => setTimeout(resolve));
    await card.updateComplete;
    expect(text(card, '.ws-row .fv-row__title')).toEqual(['Restafval', 'GFT-afval']);
    expect(text(card, '.ws-row > .fv-row__value')).toEqual(['In 4 days', 'In 11 days']);
    // residual twice in the two weeks: on the 4th and the 18th is past them, organic on the 11th
    expect(root(card).querySelectorAll('.ws-mark')).toHaveLength(2);
    expect(rows(card)[1]!.classList.contains('is-tinted')).toBe(true);
  });

  it('opens a type’s details at a tap and a hold, or runs its own; the head answers only what the card says', async () => {
    const opened: string[] = [];
    const open = (event: Event): void =>
      void opened.push((event as CustomEvent<{ entityId: string }>).detail.entityId);
    document.addEventListener('hass-more-info', open);
    try {
      const card = await drawn(HIS);
      const covers = [...root(card).querySelectorAll<Pressed>('.ws-row > .fv-tile__tap')];
      expect(covers.map((cover) => cover.getAttribute('aria-label'))).toEqual([
        'Residual · In 4 days · Monday 30 November',
        'Organic · In 11 days · Monday 7 December',
        'Paper · In 27 days · Wednesday 23 December',
      ]);
      covers[0]!.fvTap?.();
      covers[2]!.fvHold?.();
      expect(opened).toEqual(['sensor.afvalwijzer_restafval', 'sensor.afvalwijzer_papier']);
      expect(root(card).querySelector('.fv-card__tap')).toBeNull();
    } finally {
      document.removeEventListener('hass-more-info', open);
    }
  });

  it('draws the compact card and the tile: the next collection, the days to go, the reminder', async () => {
    const compact = await drawn({ ...HIS, variant: 'compact' });
    expect(root(compact).querySelector('.ws-next')).not.toBeNull();
    expect(root(compact).querySelector('.ws-line')).toBeNull();
    expect(rows(compact)).toHaveLength(0);
    const tile = await drawn({ ...HIS, variant: 'tile' });
    expect(text(tile, '.fv-tile__name')).toEqual(['Residual']);
    expect(text(tile, '.fv-tile__state')).toEqual(['In 4 days · Mon 30 Nov']);
    const tonight = await drawn({
      ...HIS,
      variant: 'tile',
      reminder: true,
      _now: '2026-11-29T21:00:00+01:00',
    });
    expect(text(tonight, '.fv-tile__state')).toEqual(['Put out tonight']);
    expect(root(tonight).querySelector('.ws-tile')!.classList.contains('is-tinted')).toBe(true);
  });

  it('spans the days asked (7 to 31) and says them; none listed, the panel and its hint', async () => {
    const three = await drawn({ ...HIS, days: 21 });
    expect(text(three, '.ws-ahead')).toEqual(['Next 21 days']);
    expect(text(three, '.ws-scale > span')).toEqual(['today', '+10', '+21']);
    expect(text(await drawn({ ...HIS, days: 90 }), '.ws-ahead')).toEqual(['Next 31 days']);
    const empty = await drawn({ types: [] });
    expect(text(empty, '.fv-empty-state__text')).toEqual(['No collections']);
  });

  it('wears a hex or rgb typed for a type as typed, a name or a tone in the palette’s tone of it', async () => {
    const config = {
      ...HIS,
      days: 28,
      types: [
        { ...RESIDUAL, color: '#f2c200' },
        { ...ORGANIC, color: 'purple' },
        { ...PAPER, color: 'heat' },
      ],
    };
    /** What a card wears of its own (its colours' sheets), as one line without spaces. */
    const sheets = (card: CardElement): string =>
      card
        .shadowRoot!.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules])
        .map((rule) => rule.cssText)
        .join('')
        .replace(/\s+/g, '');
    for (const darkMode of [false, true]) {
      const card = await drawn(config, { ...house(), themes: { darkMode } } as HomeAssistant);
      expect(card.hasAttribute('dark')).toBe(darkMode);
      const accents = rows(card).map((row) => row.dataset['accent']);
      // the hex its own, marked as typed, on its row and its marker; the name and the tone each a hex of the palette's
      expect(accents[0]).toBe('typed #f2c200');
      expect(accents.slice(1).every((accent) => /^#[0-9a-f]{6}$/.test(accent ?? ''))).toBe(true);
      const { accents: palette } = card as unknown as {
        accents: { inkOf(source: string): string | undefined };
      };
      expect(accents[2]).toBe(palette.inkOf('heat'));
      expect(rows(card).every((row) => row.classList.contains('is-tinted'))).toBe(true);
      const marks = [...root(card).querySelectorAll<HTMLElement>('.ws-mark > span')];
      expect(marks.map((mark) => mark.dataset['accent'])).toEqual(accents);
      // drawn #f2c200 itself on the default palette, light and dark; its washes at a see-through card's opacity
      const typed = /\[data-accent="typed#f2c200"\]\{([^}]*)\}/.exec(sheets(card))?.[1] ?? '';
      expect(typed).toContain('--fluvy-accent:#f2c200;');
      expect(typed).toMatch(
        /--fluvy-accent-rest-inner:color-mix\(insrgb,#[0-9a-f]{6}var\(--fv-glass,100%\),transparent\)/,
      );
    }
    // the same yellow by its name is the palette's tone of it
    const named = await drawn({ ...HIS, types: [{ ...RESIDUAL, color: 'yellow' }] });
    expect(rows(named)[0]!.dataset['accent']).toMatch(/^#[0-9a-f]{6}$/);
    // the neutral is no colour: the well, its marker grey
    const plain = await drawn({ ...HIS, types: [{ ...RESIDUAL, color: 'neutral' }] });
    expect(rows(plain)[0]!.classList.contains('is-tinted')).toBe(false);
    expect(root(plain).querySelector('.ws-mark > span')!.classList.contains('is-neutral')).toBe(
      true,
    );
    // as typed or as named, a type's glyph reads as its words do, and a marker is edged halfway to them
    const styles = stylesOf('fluvy-waste-card');
    expect(styles).toContain(
      ":host([exact-colors]) :is(.ws-row, .ws-tile) > .fv-ico--accent, :is(.ws-row, .ws-tile)[data-accent^='typed '] > .fv-ico--accent { --tone-ink: var(--fluvy-accent-text); }",
    );
    expect(styles).toContain(
      'box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--fluvy-accent-text) 50%, var(--fluvy-accent));',
    );
    // the editor says what an empty colour is, and that a hex typed is worn as typed
    const [list] = typeLists;
    expect(list!.computeHelper!({ name: 'color' }, (key: string) => key, {})).toBe(
      'Empty: from its name (paper is blue). Type a #hex for any colour, worn as typed',
    );
  });

  it('declares its height from its config alone, as its parts and its types say', () => {
    const three = { type: 'custom:fluvy-waste-card', types: [RESIDUAL, ORGANIC, PAPER] };
    // 20, the head's 44, the panel's 120, the two weeks' 64, three rows of 60 8 apart, 16 between, 20
    expect(wasteHeight(three)).toBe(512);
    expect(wasteHeight({ ...three, variant: 'compact' })).toBe(220);
    expect(wasteHeight({ ...three, variant: 'tile' })).toBe(76);
    expect(wasteHeight({ ...three, show_timeline: false, show_next: false })).toBe(
      40 + 44 + 16 + 196,
    );
    expect(wasteHeight({ type: 'custom:fluvy-waste-card', types: [] })).toBe(232);
    // a head left with nothing in it is none, unless the reminder says itself there
    const bare = { ...three, show_icon: 'never', name_lines: 0, subtitle: '' };
    expect(wasteHeaded(bare)).toBe(false);
    expect(wasteHeight(bare)).toBe(512 - 60);
    expect(wasteHeaded({ ...bare, reminder: true, show_next: false })).toBe(true);
    expect(FluvyWasteCard.layoutHeight(three as never)).toBe(512);
  });

  it('finds the house’s collection sensors for a new card, and offers a type’s words only where they act', () => {
    const stub = FluvyWasteCard.getStubConfig({
      states: {
        ...STATES,
        'sensor.glass': state('sensor.glass', '2', { next_date: '2026-11-30', days: 4 }),
      },
    });
    expect(stub.types).toEqual([
      'sensor.afvalwijzer_restafval',
      'sensor.afvalwijzer_gft',
      'sensor.afvalwijzer_papier',
      'sensor.afvalwijzer_pmd',
    ]);
    const [list] = typeLists;
    const names = (entity: string): string[] =>
      list!.schemaOf!({ entity }, {}, house()).map((field) => field.name);
    expect(names('calendar.afval')).toContain('match');
    expect(names('sensor.afvalwijzer_gft')).not.toContain('match');
  });
});

describe('its editor (1.27)', () => {
  it('says what the card answers in one section: its head’s taps, nothing until set, or the tile’s, its next type’s details', () => {
    const { schema } = getConfigForm();
    expect(schema.filter((item) => item.title === editorWord('editor.interactions'))).toHaveLength(
      1,
    );
    /** Each action the form shows for `data`, with what it does where none is chosen. */
    const answers = (data: Record<string, unknown>): [string, unknown][] =>
      shownFields(visibleFields(schema, data))
        .filter((field) => field.name.endsWith('_action'))
        .map((field) => [
          field.name,
          (field.selector as { ui_action: { default_action?: string } }).ui_action.default_action,
        ]);
    expect(answers({})).toEqual([
      ['tap_action', 'none'],
      ['hold_action', 'none'],
      ['double_tap_action', 'none'],
      ['icon_tap_action', 'none'],
      ['icon_hold_action', 'none'],
      ['icon_double_tap_action', 'none'],
    ]);
    expect(answers({ variant: 'tile' })).toEqual([
      ['tap_action', 'more-info'],
      ['hold_action', 'more-info'],
      ['double_tap_action', 'none'],
    ]);
  });
});
