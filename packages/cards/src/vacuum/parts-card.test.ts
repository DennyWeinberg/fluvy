// @vitest-environment happy-dom
import type { HomeAssistant } from '@fluvy/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cardsDefined } from '../index.js';
import { visibleFields } from '../shared/form.js';
import { vacuumHeight, vacuumSections } from '../vacuum-family.js';
import { getConfigForm, choices, defaults } from './vacuum-editor.js';

// the Vacuum card's family lands with the index: its tag is defined before a card is made
await cardsDefined();

/*
 * The Vacuum card's parts in an order of the person's own, its own keys and its small icons (#284): left out, the card
 * of 1.26; named, its parts in their order, each 16 under the one before and the declared height their sum; the drive
 * pad as a part of its own, at rest until its first press; the Drive command's pad over the battery and the suction of
 * the body its commands stand in; and what the editor offers.
 */

const STAMP = '2026-11-28T08:00:00Z';
/* PAUSE 4 · STOP 8 · RETURN_HOME 16 · FAN_SPEED 32 · BATTERY 64 · SEND_COMMAND 256 · LOCATE 512 · START 8192 */
const FEATURES = 4 + 8 + 16 + 32 + 64 + 256 + 512 + 8192;
const ID = 'vacuum.robot';

/** A house with the robot on Xiaomi Miio (it can be driven), its keys' entities, and the calls made. */
function house(state = 'docked') {
  const calls: string[] = [];
  const entity = (id: string, value: string, attributes: Record<string, unknown> = {}) => ({
    entity_id: id,
    state: value,
    attributes,
    last_changed: STAMP,
    last_updated: STAMP,
  });
  const hass = {
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24' },
    config: { unit_system: { temperature: '°C', length: 'km' } },
    states: Object.fromEntries(
      [
        entity(ID, state, {
          friendly_name: 'Robot',
          supported_features: FEATURES,
          battery_level: 80,
          fan_speed: 'quiet',
          fan_speed_list: ['quiet', 'max'],
        }),
        entity('sensor.area', '42', { unit_of_measurement: 'm²' }),
        entity('button.empty_bin', 'unknown', { friendly_name: 'Empty bin' }),
        entity('sensor.filter', '64', { friendly_name: 'Filter', unit_of_measurement: '%' }),
      ].map((one) => [one.entity_id, one]),
    ),
    entities: { [ID]: { entity_id: ID, platform: 'xiaomi_miio' } },
    devices: {},
    areas: {},
    services: {
      xiaomi_miio: {
        vacuum_remote_control_start: {},
        vacuum_remote_control_move: {},
        vacuum_remote_control_stop: {},
      },
    },
    localize: (key: string) => key,
    formatEntityState: (s: { state: string }) => s.state,
    callService: (domain: string, service: string) => {
      calls.push(`${domain}.${service}`);
      return Promise.resolve();
    },
  } as unknown as HomeAssistant;
  return { hass, calls };
}

type CardElement = HTMLElement & {
  setConfig(config: Record<string, unknown>): void;
  hass: HomeAssistant;
  width: number;
  updateComplete: Promise<boolean>;
};

async function draw(config: Record<string, unknown>, width = 360, hass = house().hass) {
  const card = document.createElement('fluvy-vacuum-card') as CardElement;
  card.setConfig({ type: 'custom:fluvy-vacuum-card', entity: ID, ...config });
  card.hass = hass;
  card.width = width;
  document.body.append(card);
  await card.updateComplete;
  return card;
}

const article = (card: CardElement): HTMLElement => card.shadowRoot!.querySelector('article')!;
/** The card's parts, in order, as its article holds them (the body's own parts inside it). */
const anatomy = (card: CardElement): string[] =>
  [...article(card).children].map((el) =>
    el.classList.contains('vc-body')
      ? `body(${[...el.children].map((part) => part.className.split(' ')[0]).join(' ')})`
      : (el.className.split(' ')[0] ?? el.tagName.toLowerCase()) || el.tagName.toLowerCase(),
  );
const labels = (card: CardElement): Array<string | null> =>
  [...card.shadowRoot!.querySelectorAll('.fv-action')].map((cell) =>
    cell.getAttribute('aria-label'),
  );
const pad = (card: CardElement) =>
  card.shadowRoot!.querySelector<HTMLElement & { resting: boolean; still: boolean }>(
    'fluvy-drive-pad',
  );

/** The parts as tall as the design draws them, in a browser that lays out. */
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains('vc-part') ? 100 : 0;
  });
});
afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('the Vacuum card’s parts', () => {
  it('draws as it always did where its config names none: the body of its battery, commands and suction', async () => {
    expect(vacuumSections({ type: '' })).toEqual(['head', 'battery', 'controls', 'suction']);
    const card = await draw({ area_entity: 'sensor.area' });
    expect(anatomy(card)).toEqual(['fv-card__head', 'dv-cols', 'body(vc-part fv-actions vc-part)']);
    expect(article(card).classList.contains('is-ordered')).toBe(false);
    // its rows under its map where there is one, else at its foot
    expect(
      vacuumSections({ type: '', map: { image: 'camera.map' }, rows: ['sensor.area'] }),
    ).toEqual(['head', 'map', 'rows', 'battery', 'controls', 'suction']);
    expect(vacuumSections({ type: '', rows: ['sensor.area'] })).toEqual([
      'head',
      'battery',
      'controls',
      'suction',
      'rows',
    ]);
  });

  it('draws the parts named in their order, the body split where they part, the first at the card’s 20', async () => {
    const card = await draw({
      area_entity: 'sensor.area',
      sections: ['battery', 'readouts', 'head', 'suction', 'controls'],
    });
    expect(anatomy(card)).toEqual([
      'body(vc-part)',
      'dv-cols',
      'fv-card__head',
      'body(vc-part fv-actions)',
    ]);
    expect(article(card).classList.contains('is-ordered')).toBe(true);
    // a part the robot has nothing for is not drawn, and adds nothing to the height
    expect(vacuumSections({ type: '', sections: ['head', 'readouts', 'presets', 'rows'] })).toEqual(
      ['head'],
    );
  });

  it('declares the height of its parts whatever their order, a part asked away gone with its gap', () => {
    const own = { type: '', area_entity: 'sensor.area' };
    const standing = vacuumHeight(own);
    expect(
      vacuumHeight({ ...own, sections: ['suction', 'controls', 'readouts', 'battery', 'head'] }),
    ).toBe(standing);
    expect(vacuumHeight({ ...own, sections: ['head', 'controls'] })).toBe(20 + 44 + 16 + 44 + 20);
    // the keys (five a row) and the quick actions' line, each 16 under what it follows
    const keyed = { ...own, buttons: ['button.empty_bin'], quick_actions: ['sensor.filter'] };
    expect(vacuumHeight(keyed)).toBe(standing + 16 + 64 + 16 + 44);
    expect(vacuumHeight({ ...keyed, variant: 'compact' })).toBe(144 + 16 + 64 + 16 + 44);
    // the drive pad as a part: its ring and the 16 over it
    expect(vacuumHeight({ ...own, sections: ['head', 'drive'] })).toBe(20 + 44 + 16 + 176 + 20);
    expect(vacuumSections({ type: '', variant: 'compact', sections: ['drive', 'head'] })).toEqual([
      'head',
    ]);
  });

  it('draws the keys under the commands and the rounds at the foot where it lists them, out of reach at its size', async () => {
    const config = { buttons: ['button.empty_bin'], quick_actions: ['sensor.filter'] };
    const card = await draw(config);
    expect(anatomy(card)).toEqual([
      'fv-card__head',
      'body(vc-part fv-actions vh-controls vc-part)',
      'vh-quick',
    ]);
    const gone = await draw(config, 360, house('unavailable').hass);
    expect(anatomy(gone)).toEqual(anatomy(card));
  });
});

describe('the Vacuum card’s drive pad', () => {
  it('is a part of its own where it is named: at rest, the Drive command gone from the row', async () => {
    const card = await draw({ show_drive: true, sections: ['head', 'controls', 'drive'] });
    expect(labels(card)).toEqual(['Start', 'Stop', 'Return to dock', 'Locate']);
    await vi.waitFor(() => expect(pad(card)?.resting).toBe(true));
    expect(pad(card)!.closest('.vc-drive')).toBeTruthy();
    expect(pad(card)!.still).toBe(false);
    // out of reach, it is still
    const gone = await draw({ sections: ['head', 'drive'] }, 360, house('unavailable').hass);
    await vi.waitFor(() => expect(pad(gone)?.still).toBe(true));
  });

  it('starts remote control at its first press, and is one step once the robot has answered', async () => {
    const { hass, calls } = house();
    const card = await draw({ sections: ['head', 'drive', 'controls'] }, 360, hass);
    await vi.waitFor(() =>
      expect(pad(card)?.shadowRoot?.querySelector('.fv-ring__arrow')).toBeTruthy(),
    );
    expect(calls).toEqual([]);
    pad(card)!.shadowRoot!.querySelector<HTMLButtonElement>('.fv-ring__arrow')!.click();
    await vi.waitFor(() =>
      expect(calls).toEqual([
        'xiaomi_miio.vacuum_remote_control_start',
        'xiaomi_miio.vacuum_remote_control_move',
      ]),
    );
    // a command that sends it to work ends remote control first
    card.shadowRoot!.querySelector<HTMLButtonElement>('.fv-action')!.click();
    expect(calls.slice(-2)).toEqual(['xiaomi_miio.vacuum_remote_control_stop', 'vacuum.start']);
  });

  it('in a column too narrow for its ring, is the Drive command that opens its sheet', async () => {
    const card = await draw({ sections: ['head', 'drive'] }, 172);
    const drive = card.shadowRoot!.querySelector<HTMLButtonElement>('.vc-drive .fv-action')!;
    expect(drive.getAttribute('aria-label')).toBe('Drive');
    drive.click();
    await vi.waitFor(() =>
      expect(card.shadowRoot!.querySelector('fluvy-drive-sheet')).toBeTruthy(),
    );
  });

  it('as the Drive command’s, takes the room of the battery and the suction of the body its commands stand in', async () => {
    const drive = async (sections: readonly string[]) => {
      const card = await draw({ show_drive: true, sections });
      card.shadowRoot!.querySelector<HTMLButtonElement>('.fv-action[aria-label="Drive"]')!.click();
      await vi.waitFor(() =>
        expect(pad(card) ?? card.shadowRoot!.querySelector('fluvy-drive-sheet')).toBeTruthy(),
      );
      await card.updateComplete;
      return card;
    };
    // the three together, in any order: the pad over the battery and the suction, the commands under it
    const together = await drive(['head', 'suction', 'controls', 'battery']);
    expect(pad(together)?.closest('.vc-body')?.querySelectorAll('.vc-part')).toHaveLength(2);
    // the battery apart: the suction alone leaves the ring no room, and the robot is driven from its sheet
    const apart = await drive(['battery', 'head', 'controls', 'suction']);
    expect(pad(apart)).toBeNull();
    expect(apart.shadowRoot!.querySelector('fluvy-drive-sheet')).toBeTruthy();
  });
});

describe('the Vacuum card’s editor', () => {
  const shown = (data: Record<string, unknown>): string[] =>
    visibleFields(getConfigForm().schema, data).flatMap(function names(item): string[] {
      return item.schema ? item.schema.flatMap(names) : item.name ? [item.name] : [];
    });

  it('offers its parts in today’s order, the ones it can draw, and steps their switches aside once they are ordered', () => {
    expect(defaults({ type: '', entity: ID }, undefined)['sections']).toEqual([
      'head',
      'battery',
      'controls',
      'suction',
    ]);
    expect(
      (choices({ type: '', entity: ID }, undefined)['sections'] ?? []).map(
        (choice) => choice.value,
      ),
    ).toEqual(['head', 'battery', 'controls', 'suction', 'drive']);
    expect(shown({ entity: ID })).toEqual(
      expect.arrayContaining(['sections', 'show_battery', 'show_suction']),
    );
    const ordered = shown({ entity: ID, sections: ['controls', 'head'] });
    expect(ordered).not.toContain('show_battery');
    expect(ordered).not.toContain('show_suction');
    // the pad among the parts takes the Drive command's place: its switch and where it opens go
    const { hass } = house();
    const switches = (data: Record<string, unknown>): string[] =>
      visibleFields(getConfigForm().schema, data, hass).flatMap(function names(item): string[] {
        return item.schema ? item.schema.flatMap(names) : item.name ? [item.name] : [];
      });
    expect(switches({ entity: ID, show_drive: true })).toEqual(
      expect.arrayContaining(['show_drive', 'drive_speed', 'drive_style']),
    );
    const padded = switches({ entity: ID, show_drive: true, sections: ['head', 'drive'] });
    expect(padded).toContain('drive_speed');
    expect(padded).not.toContain('show_drive');
    expect(padded).not.toContain('drive_style');
  });
});
