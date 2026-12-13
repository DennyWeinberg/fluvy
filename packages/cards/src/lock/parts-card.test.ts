// @vitest-environment happy-dom
import type { HomeAssistant } from '@fluvy/core';
import { afterEach, describe, expect, it } from 'vitest';
import { alarmHeight, alarmSections, lockHeight, lockSections } from '../devices-family.js';
import { cardsDefined } from '../index.js';
import { cardForm, drawEditor, shownNames } from '../shared/fixtures/editor.js';
import { FluvyAlarmCard } from '../alarm/alarm-card.js';
import { FluvyLockCard } from './lock-card.js';

// the devices' family lands with the index: its tags are defined before a card is made
await cardsDefined();

/*
 * The Lock and Alarm cards' parts in an order of the person's own, their own keys and their small icons (#284): left
 * out, the cards of 1.26; named, their parts in their order and the height their sum, from the config alone; the
 * compact card's parts its own.
 */

const STAMP = '2026-11-28T08:00:00Z';
const entity = (id: string, state: string, attributes: Record<string, unknown> = {}) => ({
  entity_id: id,
  state,
  attributes,
  last_changed: STAMP,
  last_updated: STAMP,
});
const hass = {
  language: 'en',
  locale: { language: 'en', number_format: 'language', time_format: '24' },
  states: Object.fromEntries(
    [
      entity('lock.front', 'locked', { friendly_name: 'Front door', supported_features: 1 }),
      entity('alarm_control_panel.house', 'disarmed', {
        friendly_name: 'House',
        supported_features: 3,
      }),
      entity('light.porch', 'on', { friendly_name: 'Porch' }),
      entity('binary_sensor.door', 'off', { friendly_name: 'Door', device_class: 'door' }),
    ].map((one) => [one.entity_id, one]),
  ),
  entities: {},
  devices: {},
  areas: {},
  localize: (key: string) => key,
  formatEntityState: (s: { state: string }) => s.state,
  callService: () => Promise.resolve(),
  callWS: () => Promise.resolve(null),
} as unknown as HomeAssistant;

type CardElement = HTMLElement & {
  setConfig(config: Record<string, unknown>): void;
  hass: HomeAssistant;
  width: number;
  updateComplete: Promise<boolean>;
};

async function draw(tag: string, config: Record<string, unknown>) {
  const card = document.createElement(tag) as CardElement;
  card.setConfig({ type: `custom:${tag}`, ...config });
  card.hass = hass;
  card.width = 360;
  document.body.append(card);
  await card.updateComplete;
  return card;
}
/** The card's parts, in order: its article's children by their first class. */
const anatomy = (card: CardElement): string[] =>
  [...card.shadowRoot!.querySelector('article')!.children].map(
    (el) => el.className.split(' ')[0] ?? '',
  );

afterEach(() => document.body.replaceChildren());

describe('the Lock card’s parts', () => {
  const LOCK = { entity: 'lock.front' };

  it('draws as it always did where its config names none, the keys under its latch and the rounds at its foot', async () => {
    expect(anatomy(await draw('fluvy-lock-card', LOCK))).toEqual([
      'fv-card__head',
      'dv-slide',
      'fv-sr',
      'dv-open',
    ]);
    expect(
      anatomy(
        await draw('fluvy-lock-card', {
          ...LOCK,
          rows: ['binary_sensor.door'],
          buttons: ['light.porch'],
          quick_actions: ['binary_sensor.door'],
        }),
      ),
    ).toEqual([
      'fv-card__head',
      'dv-slide',
      'fv-sr',
      'dv-open',
      'vh-controls',
      'dv-rows',
      'vh-quick',
    ]);
  });

  it('draws the parts named in their order, and declares their height whatever it is', async () => {
    const config = {
      ...LOCK,
      quick_actions: ['binary_sensor.door'],
      sections: ['quick_actions', 'controls', 'head'],
    };
    const card = await draw('fluvy-lock-card', config);
    expect(anatomy(card)).toEqual(['vh-quick', 'dv-slide', 'fv-sr', 'fv-card__head']);
    expect(card.shadowRoot!.querySelector('article')!.classList.contains('is-ordered')).toBe(true);
    const own = { type: 'custom:fluvy-lock-card', ...LOCK };
    expect(lockHeight({ ...own, sections: ['open', 'controls', 'head'] }, true)).toBe(
      lockHeight(own, true),
    );
    expect(lockHeight({ ...own, sections: ['controls'] })).toBe(20 + 44 + 20);
    expect(lockHeight({ ...own, buttons: ['light.porch'] })).toBe(144 + 16 + 64);
    // the compact card has no latch and no rows
    expect(
      lockSections({
        ...own,
        variant: 'compact',
        sections: ['open', 'rows', 'controls'],
        rows: ['a.b'],
      }),
    ).toEqual(['controls']);
  });

  it('offers its parts in its editor, its rows’ switch stepping aside once they are ordered', async () => {
    const editor = async (config: Record<string, unknown>) =>
      drawEditor(await FluvyLockCard.getConfigElement(), {
        type: 'custom:fluvy-lock-card',
        ...LOCK,
        rows: ['binary_sensor.door'],
        ...config,
      });
    expect(shownNames(cardForm(await editor({})).schema)).toEqual(
      expect.arrayContaining(['sections', 'show_rows']),
    );
    expect(shownNames(cardForm(await editor({ sections: ['rows', 'head'] })).schema)).not.toContain(
      'show_rows',
    );
  });
});

describe('the Alarm card’s parts', () => {
  const ALARM = { entity: 'alarm_control_panel.house' };

  it('draws as it always did where its config names none, its modes under their label', async () => {
    expect(anatomy(await draw('fluvy-alarm-card', ALARM))).toEqual([
      'fv-card__head',
      'fv-label',
      'fv-options',
    ]);
    expect(anatomy(await draw('fluvy-alarm-card', { ...ALARM, variant: 'compact' }))).toEqual([
      'fv-card__head',
      'dv-alarm__row',
    ]);
  });

  it('draws the parts named in their order, and declares their height whatever it is', async () => {
    const card = await draw('fluvy-alarm-card', {
      ...ALARM,
      buttons: ['light.porch'],
      sections: ['modes', 'buttons', 'head'],
    });
    expect(anatomy(card)).toEqual(['fv-label', 'fv-options', 'vh-controls', 'fv-card__head']);
    const own = { type: 'custom:fluvy-alarm-card', ...ALARM };
    expect(alarmHeight({ ...own, sections: ['modes', 'head'] }, 3)).toBe(alarmHeight(own, 3));
    expect(alarmHeight({ ...own, variant: 'compact', quick_actions: ['a.b'] })).toBe(144 + 16 + 44);
    expect(alarmSections({ ...own, variant: 'compact', rows: ['a.b'] })).toEqual(['head', 'modes']);
  });

  it('offers its parts and the panel’s modes in its editor', async () => {
    const element = await drawEditor(await FluvyAlarmCard.getConfigElement(), {
      type: 'custom:fluvy-alarm-card',
      ...ALARM,
    });
    expect(shownNames(cardForm(element).schema)).toEqual(
      expect.arrayContaining(['sections', 'modes', 'show_rows']),
    );
  });
});
