// @vitest-environment happy-dom
import type { HassEntity, HomeAssistant } from '@fluvy/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HeadFit } from '../energy/head.js';
import { FluvyPeopleCard, type PeopleCardConfig } from './people-card.js';
import { defaults, getConfigForm } from './people-editor.js';
import { shownFields } from '../shared/fixtures/editor.js';

if (!customElements.get('fluvy-people-card'))
  customElements.define('fluvy-people-card', FluvyPeopleCard);

/*
 * #351: the People card's compact row, a phone's: everyone in one short row of faces across the card, as many to a
 * row as hold a face (48), the people shared evenly among the rows they take; each face its presence dot, its phone's
 * battery as a badge where it is shown, its name and its state (its line in the state's place, #303) — and the head
 * taken away where asked (`show_head: false`), in every layout. Its height is its config's alone.
 */

const NOW = '2026-09-17T19:47:00Z';

const entity = (
  id: string,
  state: string,
  attributes: Record<string, unknown> = {},
  since = '2026-09-17T17:40:00Z',
): Record<string, HassEntity> => ({
  [id]: {
    entity_id: id,
    state,
    attributes: {
      friendly_name: id.split('.')[1]!.replace(/^./, (c) => c.toUpperCase()),
      ...attributes,
    },
    last_changed: since,
    last_updated: since,
  } as unknown as HassEntity,
});

const house = (): HomeAssistant =>
  ({
    states: {
      ...entity('person.marta', 'home'),
      ...entity('person.pau', 'home'),
      ...entity('person.ona', 'School'),
      ...entity('person.leo', 'not_home'),
      ...entity('person.noa', 'unknown'),
      ...entity('person.guest', 'unavailable'),
      ...entity('person.jan', 'not_home', { friendly_name: 'Jan Oliver' }),
      ...entity('sensor.marta_phone', '82', { unit_of_measurement: '%' }),
      ...entity('sensor.pau_phone', '18', { unit_of_measurement: '%' }),
      ...entity('sensor.ona_phone', 'unavailable', { unit_of_measurement: '%' }),
      ...entity('sensor.leo_activity', 'Driving'),
    },
    entities: {},
    devices: {},
    areas: {},
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24' },
    config: { unit_system: { temperature: '°C' }, time_zone: 'UTC' },
    localize: (key: string) => key,
    formatEntityState: (state: { state: string }) => state.state,
    hassUrl: (path: string) => path,
  }) as unknown as HomeAssistant;

afterEach(() => document.body.replaceChildren());

/** The card `width` wide, on a ruler of 6 a letter (8 for what `wide` names). */
async function draw(
  config: Omit<PeopleCardConfig, 'type'>,
  width = 360,
  wide?: RegExp,
): Promise<ShadowRoot> {
  const card = document.createElement('fluvy-people-card') as FluvyPeopleCard;
  vi.spyOn((card as unknown as { headFit: HeadFit }).headFit.ruler, 'width').mockImplementation(
    (_cls, text) => text.length * (wide?.test(text) ? 8 : 6),
  );
  card.width = width;
  card.setConfig({ type: 'custom:fluvy-people-card', _now: NOW, variant: 'compact', ...config });
  card.hass = house();
  document.body.append(card);
  await card.updateComplete;
  await card.updateComplete;
  return card.shadowRoot as ShadowRoot;
}

const SEVEN = [
  'person.marta',
  'person.pau',
  'person.ona',
  'person.leo',
  'person.jan',
  'person.noa',
  'person.guest',
];

const text = (el: Element | null | undefined): string =>
  (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** Each face as it shows: its name, its state and what a reader hears of it. */
const faces = (root: ShadowRoot) =>
  [...root.querySelectorAll<HTMLElement>('.pc-faces > .am-person')].map((face) => ({
    name: text(face.querySelector('.am-person__name')),
    state: text(face.querySelector('.am-person__state')),
    label: face.getAttribute('aria-label'),
  }));

const columns = (root: ShadowRoot): string | undefined =>
  root.querySelector<HTMLElement>('.pc-faces')?.style.getPropertyValue('--pc-columns');

const height = (config: Omit<PeopleCardConfig, 'type'>): number =>
  FluvyPeopleCard.layoutHeight({ type: 'custom:fluvy-people-card', ...config });

describe('the People card’s compact row (#351)', () => {
  it('lays everyone across the card, as many to a row as hold a face, the rows even', async () => {
    // 320 holds six faces of 48: seven take two rows of four and three; 372 (a 412 phone's) holds all seven
    expect(columns(await draw({ people: SEVEN }))).toBe('4');
    expect(columns(await draw({ people: SEVEN }, 412))).toBe('7');
    // ten at 412 are two rows of five, three on a phone's 360 are three across its width
    expect(columns(await draw({ people: [...SEVEN, ...SEVEN.slice(0, 3)] }, 412))).toBe('5');
    expect(columns(await draw({ people: SEVEN.slice(0, 3) }))).toBe('3');
    // a narrow card holds fewer: 211's 171 three, half a section's 112 two
    expect(columns(await draw({ people: SEVEN.slice(0, 5) }, 211))).toBe('3');
    expect(columns(await draw({ people: SEVEN.slice(0, 3) }, 152))).toBe('2');
  });

  it('says where each person is, whole, in their face’s room, and reads every word with them', async () => {
    expect(faces(await draw({ people: SEVEN }))).toEqual([
      { name: 'Marta', state: 'Home', label: 'Marta · Home' },
      { name: 'Pau', state: 'Home', label: 'Pau · Home' },
      { name: 'Ona', state: 'School', label: 'Ona · School' },
      { name: 'Leo', state: 'Away', label: 'Leo · Away' },
      { name: 'Jan Oliver', state: 'Away', label: 'Jan Oliver · Away' },
      { name: 'Noa', state: 'Unknown', label: 'Noa · Unknown' },
      { name: 'Guest', state: 'Unavailable', label: 'Guest · Unavailable' },
    ]);
    // seven across 340: a zone's name gives way to the word for away where it does not hold, a word to a dash
    const narrow = faces(await draw({ people: SEVEN }, 380, /School|Unknown|Unavailable/));
    expect(narrow.map(({ state }) => state)).toEqual([
      'Home',
      'Home',
      'Away',
      'Away',
      'Away',
      '—',
      '—',
    ]);
    expect(narrow[2]?.label).toBe('Ona · School');
    // the card's zones hidden, someone in one is away
    expect(faces(await draw({ people: ['person.ona'], show_zone: false }))[0]?.state).toBe('Away');
  });

  it('puts a person’s line in their state’s place, the state read with it (#303)', async () => {
    const [leo] = faces(
      await draw({ people: [{ entity: 'person.leo', line: { entity: 'sensor.leo_activity' } }] }),
    );
    expect(leo).toEqual({ name: 'Leo', state: 'Driving', label: 'Leo · Away · Driving' });
  });

  it('draws a phone’s battery as a badge on the face, its charge read, low in the warning ink', async () => {
    const root = await draw({
      people: [
        { entity: 'person.marta', battery: 'sensor.marta_phone' },
        { entity: 'person.pau', battery: 'sensor.pau_phone' },
        'person.ona',
      ],
    });
    const badges = [...root.querySelectorAll('.am-person')].map((face) =>
      face.querySelector('.pc-badge > .fv-battery'),
    );
    expect(badges.map((badge) => badge !== null)).toEqual([true, true, false]);
    expect(badges[1]?.classList.contains('is-low')).toBe(true);
    // the glyph alone: its figure is read with the person, never drawn
    expect(text(badges[0])).toBe('');
    expect(faces(root)[0]?.label).toBe('Marta · Home · Battery 82 %');
    // a phone that says nothing keeps its badge, quiet, its dash read
    const quiet = await draw({ people: [{ entity: 'person.ona', battery: 'sensor.ona_phone' }] });
    expect(quiet.querySelector('.pc-badge')?.classList.contains('is-unread')).toBe(true);
    expect(faces(quiet)[0]?.label).toBe('Ona · School · Battery —');
  });

  it('says how long each has been as they are where the card asks, and nothing of it unless asked', async () => {
    const root = await draw({ people: ['person.marta', 'person.guest'], show_time: true });
    expect([...root.querySelectorAll('.pc-time')].map(text)).toEqual(['2 h', '']);
    expect(faces(root)[0]?.label).toBe('Marta · Home · 2 h');
    expect((await draw({ people: ['person.marta'] })).querySelector('.pc-time')).toBeNull();
  });

  it('is a face per person, each the card’s button for them', async () => {
    const root = await draw({ people: SEVEN });
    expect(root.querySelectorAll('.pc-faces > button.am-person[data-target]')).toHaveLength(7);
    expect(root.querySelectorAll('.pc-face > .am-avatar')).toHaveLength(7);
  });

  it('declares its height from its config: six faces a row at 360, a line taller where it says how long', () => {
    // 20 + 44 + 16 (the head) + rows of 84, 16 apart + 20
    expect(height({ variant: 'compact', people: SEVEN.slice(0, 6) })).toBe(184);
    expect(height({ variant: 'compact', people: SEVEN })).toBe(284);
    expect(height({ variant: 'compact', people: SEVEN, show_time: true })).toBe(316);
    // a battery is a badge on the face, a line takes the state's place: neither grows it
    expect(height({ variant: 'compact', people: SEVEN, show_battery: true, line: 'x' })).toBe(284);
  });
});

describe('the People card’s size in the masonry', () => {
  it('gives the masonry its declared size, the grid and the rows counted as always', () => {
    const size = (config: Omit<PeopleCardConfig, 'type'>): number => {
      const card = document.createElement('fluvy-people-card') as FluvyPeopleCard;
      card.setConfig({ type: 'custom:fluvy-people-card', ...config });
      return card.getCardSize();
    };
    expect(size({ variant: 'compact', people: SEVEN })).toBe(Math.round(284 / 50));
    expect(size({ people: SEVEN.slice(0, 3), show_head: false })).toBe(
      Math.round(height({ people: SEVEN.slice(0, 3), show_head: false }) / 50),
    );
    expect(size({ people: SEVEN.slice(0, 3) })).toBe(4);
    expect(size({ variant: 'rows', people: SEVEN.slice(0, 3) })).toBe(5);
  });
});

describe('the People card without its head (#351)', () => {
  it('takes the head away whole in every layout, its title read, its map round with it', async () => {
    for (const variant of ['compact', 'grid', 'rows'] as const) {
      const root = await draw({ variant, people: SEVEN.slice(0, 3), show_head: false }, 211);
      expect(root.querySelector('.fv-card__head')).toBeNull();
      expect(text(root.querySelector('h3.fv-sr'))).toBe('At home');
      expect(root.querySelector('[data-map], .fv-round')).toBeNull();
    }
    expect(
      (await draw({ people: SEVEN.slice(0, 3) })).querySelector('.fv-card__head'),
    ).not.toBeNull();
  });

  it('takes its 44 and the 16 under it off the card’s height', () => {
    const three = SEVEN.slice(0, 3);
    for (const variant of ['compact', 'grid', 'rows'] as const)
      expect(height({ variant, people: three, show_head: false })).toBe(
        height({ variant, people: three }) - 60,
      );
    expect(height({ variant: 'compact', people: three, show_head: false })).toBe(124);
    expect(height({ people: [], show_head: false })).toBe(160);
  });
});

describe('the People card’s editor (#351)', () => {
  it('offers the compact row, and says no time by default there', () => {
    const variant = shownFields(getConfigForm().schema).find((field) => field.name === 'variant');
    expect(
      (variant?.selector as { select: { options: { value: string }[] } }).select.options.map(
        (option) => option.value,
      ),
    ).toEqual(['grid', 'rows', 'compact']);
    expect(defaults({ type: 'custom:fluvy-people-card' }, undefined)['show_time']).toBe(true);
    expect(
      defaults({ type: 'custom:fluvy-people-card', variant: 'compact' }, undefined)['show_time'],
    ).toBe(false);
  });

  it('offers the head’s taking away, and where the map goes only while the head shows', () => {
    const fields = shownFields(getConfigForm().schema);
    expect(fields.map((field) => field.name)).toContain('show_head');
    const map = fields.find((field) => field.name === 'map_path');
    expect(map?.when?.({})).toBe(true);
    expect(map?.when?.({ show_head: false })).toBe(false);
  });
});
