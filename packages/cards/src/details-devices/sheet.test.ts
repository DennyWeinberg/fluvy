// @vitest-environment happy-dom
import {
  runAction,
  setDetailsSheets,
  type HassEntity,
  type HomeAssistant,
  type LovelaceCardConfig,
} from '@fluvy/core';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { detailsSheets } from '../details-family.js';
import { cardsDefined } from '../index.js';
import { PRINTER_HOUSE } from '../printer/fixtures.js';
import { carHouse, TESLA } from '../vehicle/fixtures.js';
import { cardFor, deviceSheet, type FluvyDetailsDevice } from './sheet.js';

/*
 * A device's details sheet (1.27, #289): which card it holds for an entity (a robot's, a lock's, an alarm's and a
 * camera's by their entity, a printer's, a car's and an appliance's by its device), what it keeps of the card that
 * asked, who opens it (the house's kinds, an action's own say), the card drawn under the sheet's head with its day, and
 * what the card asks of Home Assistant handed on through the sheet; and the buttons of one's own under its card (#299).
 */

// every card defined and what the index fetched as it started landed before this file's page goes
afterAll(() => cardsDefined());
afterEach(() => {
  document.body.replaceChildren();
  setDetailsSheets(undefined);
});

const STAMP = '2026-11-28T19:00:00+00:00';
const state = (entity_id: string, value: string, attributes: Record<string, unknown> = {}) =>
  ({
    entity_id,
    state: value,
    attributes,
    last_changed: STAMP,
    last_updated: STAMP,
  }) as HassEntity;

type House = HomeAssistant & { callWS: ReturnType<typeof vi.fn> };

/** A house with a car, the printers' registry, a robot, a lock, an alarm and a camera. */
function house(...states: HassEntity[]): House {
  const cars = carHouse([TESLA]);
  return {
    ...cars,
    states: {
      ...cars.states,
      ...Object.fromEntries(
        [
          state('vacuum.robot', 'docked', { friendly_name: 'Robot vacuum', battery_level: 86 }),
          state('lock.front', 'locked', { friendly_name: 'Front door' }),
          state('alarm_control_panel.house', 'armed_home', { friendly_name: 'Alarm' }),
          state('camera.driveway', 'streaming', { friendly_name: 'Driveway' }),
          ...states,
        ].map((s) => [s.entity_id, s]),
      ),
    },
    entities: { ...cars.entities, ...PRINTER_HOUSE.entities },
    callWS: vi.fn(async () => ({})),
    callService: vi.fn(async () => undefined),
  } as unknown as House;
}

/** What a found card is about, without what every held card carries. */
const about = (found: ReturnType<typeof cardFor>) => {
  if (!found) return found;
  const { type, card_opacity, unavailable, _held, ...rest } = found.card;
  expect([card_opacity, unavailable, _held]).toEqual([100, 'quiet', true]);
  return { kind: found.kind, type, ...rest };
};

describe('the card a device’s sheet holds', () => {
  const hass = house();

  it('is a robot’s, a lock’s, an alarm’s or a camera’s by its entity, and a printer’s, a car’s or an appliance’s by the device of the entity asked for', () => {
    expect(about(cardFor(hass, 'vacuum.robot', true))).toEqual({
      kind: 'vacuum',
      type: 'custom:fluvy-vacuum-card',
      entity: 'vacuum.robot',
    });
    // a mower is a robot of the garden's
    expect(cardFor(hass, 'lawn_mower.garden', true)?.kind).toBe('vacuum');
    expect(cardFor(hass, 'lock.front', true)?.card['type']).toBe('custom:fluvy-lock-card');
    expect(cardFor(hass, 'alarm_control_panel.house', true)?.kind).toBe('alarm');
    expect(cardFor(hass, 'camera.driveway', true)?.kind).toBe('camera');
    // any entity of the car's opens the car's card, of the printer's the printer's
    expect(about(cardFor(hass, 'sensor.model_y_battery_range', true))).toEqual({
      kind: 'vehicle',
      type: 'custom:fluvy-vehicle-card',
      device: 'd-tesla',
    });
    expect(about(cardFor(hass, 'sensor.p1s_print_status', true))).toEqual({
      kind: 'printer',
      type: 'custom:fluvy-printer-card',
      device: 'd-bambu',
    });
    // a printer's camera is a camera's where cameras have a sheet, else its printer's
    expect(cardFor(hass, 'camera.p1s_camera', true)?.kind).toBe('camera');
    expect(cardFor(hass, 'camera.p1s_camera', ['printer'])?.kind).toBe('printer');
    // none of another kind, nor where nothing is a device's
    expect(cardFor(hass, 'vacuum.robot', ['lock', 'printer'])).toBeUndefined();
    expect(cardFor(hass, 'sensor.p1s_print_status', ['vehicle'])).toBeUndefined();
    expect(cardFor(hass, 'sensor.outside', true)).toBeUndefined();
    expect(cardFor(hass, 'light.desk', true)).toBeUndefined();
  });

  it('keeps what the kind’s own card of the same device says, all but how it is laid out and where it stands', () => {
    const car: LovelaceCardConfig = {
      type: 'custom:fluvy-vehicle-card',
      device: 'd-tesla',
      name: 'Family car',
      sections: ['map', 'rows'],
      grid_options: { columns: 6 },
      visibility: [{ condition: 'screen' }],
      card_opacity: 60,
      stretch: true,
    };
    const found = cardFor(hass, 'sensor.model_y_battery_level', true, car)?.card;
    expect(found).toEqual({
      type: 'custom:fluvy-vehicle-card',
      device: 'd-tesla',
      name: 'Family car',
      sections: ['map', 'rows'],
      card_opacity: 100,
      unavailable: 'quiet',
      _held: true,
    });
    // a card of its entity is the same device's
    expect(
      cardFor(hass, 'sensor.model_y_battery_level', true, {
        type: 'custom:fluvy-vehicle-card',
        entity: 'sensor.model_y_battery_level',
        name: 'Family car',
      })?.card['name'],
    ).toBe('Family car');
    // a compact card's parts are its compact layout's: the whole card takes its own
    const robot = cardFor(hass, 'vacuum.robot', true, {
      type: 'custom:fluvy-vacuum-card',
      entity: 'vacuum.robot',
      variant: 'compact',
      sections: ['controls', 'head'],
      map: { image: 'camera.robot_map' },
    })?.card;
    expect([robot?.['variant'], robot?.['sections'], robot?.['map']]).toEqual([
      undefined,
      undefined,
      { image: 'camera.robot_map' },
    ]);
    // another lock's card, or another kind's, says nothing of this one
    for (const carried of [
      { type: 'custom:fluvy-lock-card', entity: 'lock.back', name: 'Back door' },
      { type: 'custom:fluvy-tile-card', entity: 'lock.front', name: 'Door' },
    ])
      expect(cardFor(hass, 'lock.front', true, carried)?.card['name']).toBeUndefined();
  });

  it('is no sheet for a card in a sheet of its own device, and leaves the day out where it is not shown for its kind', async () => {
    const outside = document.createElement('div');
    document.body.append(outside);
    expect(await deviceSheet(outside, hass, 'lock.front', true, true)).toEqual({
      type: 'custom:fluvy-details-device',
      entity: 'lock.front',
      card: cardFor(hass, 'lock.front', true)?.card,
    });
    expect(
      (await deviceSheet(outside, hass, 'lock.front', true, ['light', 'vacuum']))?.show_history,
    ).toBe(false);
    expect(await deviceSheet(outside, hass, 'lock.front', ['vacuum'], true)).toBeUndefined();
    // the lock's own card in the lock's sheet asks for the lock's details: Home Assistant's dialog
    const sheet = document.createElement('fluvy-details-device');
    sheet.setConfig({
      type: 'custom:fluvy-details-device',
      entity: 'lock.front',
      card: cardFor(hass, 'lock.front', true)?.card,
      _docked: true,
    });
    const inside = document.createElement('div');
    sheet.append(inside);
    document.body.append(sheet);
    expect(await deviceSheet(inside, hass, 'lock.front', true, true)).toBeUndefined();
    // another device's from it is a sheet of its own
    expect((await deviceSheet(inside, hass, 'vacuum.robot', true, true))?.entity).toBe(
      'vacuum.robot',
    );
  });
});

type Sheet = FluvyDetailsDevice & { updateComplete: Promise<boolean> };

/** A device's sheet docked for `entity`, its card found as `details/open.ts` finds it. */
async function docked(entity: string, hass: House = house()): Promise<Sheet> {
  await cardsDefined();
  const sheet = document.createElement('fluvy-details-device') as Sheet;
  sheet.setConfig({
    type: 'custom:fluvy-details-device',
    entity,
    card: cardFor(hass, entity, true)?.card,
    _docked: true,
  });
  sheet.hass = hass;
  document.body.append(sheet);
  await sheet.updateComplete;
  await sheet.updateComplete;
  return sheet;
}

const text = (sheet: Sheet, selector: string): string =>
  sheet.shadowRoot?.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

describe('a device’s details sheet (#289)', () => {
  it('holds the device’s own card under its head, the card’s head its own, and its day at the foot', async () => {
    const hass = house();
    const sheet = await docked('lock.front', hass);
    expect(text(sheet, '.fv-sheet__title')).toBe('Front door');
    expect(text(sheet, '.fv-sheet__head .fv-card__sub')).toBe('Locked');
    const card = sheet.querySelector('fluvy-lock-card') as HTMLElement & {
      hass?: HomeAssistant;
      updateComplete: Promise<boolean>;
    };
    await card.updateComplete;
    // the card is the sheet's body, slotted in its place: no head of its own, the house handed on
    expect(card.parentElement).toBe(sheet);
    expect(sheet.shadowRoot?.querySelector('.dt-held slot')).not.toBeNull();
    expect(card.hasAttribute('headless')).toBe(true);
    expect(card.hass).toBe(hass);
    // its day: how long the door stood unlocked, asked of the recorder for the lock
    expect(text(sheet, '.dt-day')).toContain('Last 24 hours');
    expect(hass.callWS).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'history/history_during_period',
        entity_ids: ['lock.front'],
      }),
    );
    // a house that changes reaches the card at once
    const next = house(state('lock.front', 'unlocked', { friendly_name: 'Front door' }));
    sheet.hass = next;
    expect(card.hass).toBe(next);
    await sheet.updateComplete;
    expect(text(sheet, '.fv-sheet__head .fv-card__sub')).toBe('Unlocked');
  });

  it('says a car by its card’s words, read by its battery, and a camera with no day', async () => {
    const hass = house();
    const car = await docked('sensor.model_y_battery_range', hass);
    expect(text(car, '.fv-sheet__title')).toBe('Model Y');
    expect(car.querySelector('fluvy-vehicle-card')).not.toBeNull();
    // its day the battery's charge, its states alone: a number of its own, no attribute's
    expect(text(car, '.dt-day')).toContain('Last 24 hours');
    expect(hass.callWS).toHaveBeenCalledWith(
      expect.objectContaining({
        entity_ids: ['sensor.model_y_battery_level'],
        no_attributes: true,
      }),
    );
    const camera = await docked('camera.driveway');
    expect(text(camera, '.fv-sheet__title')).toBe('Driveway');
    expect(camera.shadowRoot?.querySelector('.dt-day')).toBeNull();
  });

  it('stands the buttons of one’s own under its card, over its day, each running its action (#299)', async () => {
    await cardsDefined();
    const hass = house();
    const sheet = document.createElement('fluvy-details-device') as Sheet;
    sheet.setConfig({
      type: 'custom:fluvy-details-device',
      entity: 'lock.front',
      card: cardFor(hass, 'lock.front', true)?.card,
      _docked: true,
      buttons: [
        {
          name: 'Porch light',
          icon: 'mdi:outdoor-lamp',
          tap_action: {
            action: 'perform-action',
            perform_action: 'light.toggle',
            target: { entity_id: 'light.porch' },
          },
        },
      ],
    });
    sheet.hass = hass;
    document.body.append(sheet);
    await sheet.updateComplete;
    const row = sheet.shadowRoot!.querySelector('.dt-buttons')!;
    expect([
      row.previousElementSibling?.classList.contains('dt-body'),
      text(sheet, '.dt-buttons'),
    ]).toEqual([true, 'Porch light']);
    expect(row.nextElementSibling?.classList.contains('dt-day')).toBe(true);
    row.querySelector<HTMLButtonElement>('.dt-button')!.click();
    expect((hass.callService as ReturnType<typeof vi.fn>).mock.calls).toEqual([
      ['light', 'toggle', {}, { entity_id: 'light.porch' }],
    ]);
  });

  it('hands what its card asks of Home Assistant on: an entity’s details as the sheet steps aside, a question before an action to its root', async () => {
    const app = document.createElement('home-assistant');
    document.body.append(app);
    const heard: Array<[string, unknown]> = [];
    for (const type of ['hass-more-info', 'hass-action'])
      app.addEventListener(type, (event) => heard.push([type, (event as CustomEvent).detail]));
    const sheet = await docked('lock.front');
    app.append(sheet);
    await sheet.updateComplete;
    const card = sheet.querySelector('fluvy-lock-card')!;
    const fire = (type: string, detail: unknown): void =>
      void card.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
    heard.length = 0;
    fire('hass-more-info', { entityId: 'sensor.door_battery' });
    const asked = { config: { entity: 'lock.front' }, action: 'tap' };
    fire('hass-action', asked);
    // each once, from Home Assistant's root: the card's own never reaches it past the sheet
    expect(heard).toEqual([
      ['hass-more-info', { entityId: 'sensor.door_battery' }],
      ['hass-action', asked],
    ]);
    // the sheet's own round asks for the lock's
    sheet.shadowRoot?.querySelector<HTMLButtonElement>('.dt-more')?.click();
    expect(heard.at(-1)).toEqual(['hass-more-info', { entityId: 'lock.front' }]);
  });
});

describe('who opens a device’s sheet', () => {
  const node = document.createElement('div');
  const hass = house();
  // a sheet taken is fetched and opened a moment later: it lands before the page is cleared for the next test
  afterEach(() => new Promise((resolve) => setTimeout(resolve, 30)));
  const takes = (
    id: string,
    kinds: readonly string[] | undefined,
    own: Record<string, unknown> = {},
  ): boolean =>
    detailsSheets(
      () => 'fluvy',
      () => undefined,
      () => undefined,
      () => kinds as never,
    )(node, hass, id, own);

  it('takes a device’s entity where the house opens a kind of device, or an action asks for Fluvy’s; never with neither', () => {
    // none chosen, as before: every device's details are Home Assistant's
    for (const id of ['lock.front', 'vacuum.robot', 'sensor.model_y_battery_range'])
      expect([id, takes(id, undefined), takes(id, [])]).toEqual([id, false, false]);
    expect(takes('lock.front', ['lock'])).toBe(true);
    expect(takes('sensor.model_y_battery_range', ['vehicle'])).toBe(true);
    expect(takes('lock.front', [], { details: 'fluvy' })).toBe(true);
    expect(takes('lock.front', ['lock'], { details: 'home-assistant' })).toBe(false);
    // nothing that is no device's, whoever asks
    expect(takes('sensor.outside', ['vehicle'], { details: 'fluvy' })).toBe(false);
  });

  it('opens the car’s sheet from any of its entities, and Home Assistant’s dialog where no device of the kinds chosen has it', async () => {
    await cardsDefined();
    setDetailsSheets(
      detailsSheets(
        () => 'fluvy',
        () => undefined,
        () => undefined,
        () => ['vehicle'],
      ),
    );
    const card = document.createElement('div');
    document.body.append(card);
    const asked: string[] = [];
    card.addEventListener('hass-more-info', (event) =>
      asked.push((event as CustomEvent<{ entityId: string }>).detail.entityId),
    );
    await runAction(card, hass, { action: 'more-info' }, 'sensor.model_y_battery_range');
    const sheet = await vi.waitFor(() => {
      const found = document.body.querySelector('fluvy-details-device');
      expect(found?.querySelector('fluvy-vehicle-card')).toBeTruthy();
      return found!;
    });
    expect(sheet.config?.entity).toBe('sensor.model_y_battery_range');
    expect(asked).toEqual([]);
    // a printer's, its kind not chosen: Home Assistant's, a moment later
    await runAction(card, hass, { action: 'more-info' }, 'sensor.p1s_print_status');
    await vi.waitFor(() => expect(asked).toEqual(['sensor.p1s_print_status']));
  });
});
