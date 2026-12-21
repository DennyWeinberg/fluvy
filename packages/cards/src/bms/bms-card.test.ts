// @vitest-environment happy-dom
import type { HomeAssistant } from '@fluvy/core';
import { afterEach, describe, expect, it } from 'vitest';
import '../energy/english.js';
import { hass as house } from '../shared/fixtures/house.js';
import { FluvyBmsCard } from './bms-card.js';
import { extremes, packConfig } from './model.js';

if (!customElements.get('fluvy-bms-card')) customElements.define('fluvy-bms-card', FluvyBmsCard);
afterEach(() => document.body.replaceChildren());

const config = {
  type: 'custom:fluvy-bms-card',
  entity: 'sensor.pack',
  statuses: ['binary_sensor.charge'],
  readouts: ['sensor.current'],
  cells: [{ entity: 'sensor.one', resistance: 'sensor.r' }, 'sensor.two', 'sensor.three'],
};

function home(voltage = '3259', unit = 'mV', resistance = '0.050') {
  const values = [
    ['sensor.pack', '62', '%'],
    ['binary_sensor.charge', 'on', ''],
    ['sensor.current', '-4.04', 'A'],
    ['sensor.one', '3.262', 'V'],
    ['sensor.two', voltage, unit],
    ['sensor.three', '3.262', 'V'],
    ['sensor.r', resistance, 'Ω'],
  ];
  return {
    ...house,
    states: Object.fromEntries(
      values.map(([entity_id, state, unit_of_measurement]) => [
        entity_id,
        { entity_id, state, attributes: { unit_of_measurement } },
      ]),
    ),
  } as unknown as HomeAssistant;
}

async function mount(extra: Record<string, unknown> = {}) {
  const card = document.createElement('fluvy-bms-card') as FluvyBmsCard;
  card.setConfig({ ...config, ...extra });
  card.hass = home();
  document.body.append(card);
  await card.updateComplete;
  return card;
}

describe('a battery management system', () => {
  it('picks one pack in cell order and pairs resistance by number, even with gaps', () => {
    const listed = packConfig([
      'sensor.other_state_of_charge',
      'sensor.pack_state_of_charge',
      'sensor.pack_cell_voltage_10',
      'sensor.pack_cell_voltage_2',
      'sensor.other_cell_voltage_2',
      'sensor.pack_cell_voltage_1',
      'sensor.pack_cell_resistance_10',
      'binary_sensor.pack_charging',
    ]);
    expect(listed.entity).toBe('sensor.pack_state_of_charge');
    expect(listed.statuses).toEqual(['binary_sensor.pack_charging']);
    expect(listed.cells).toEqual([
      { entity: 'sensor.pack_cell_voltage_1', name: '01' },
      { entity: 'sensor.pack_cell_voltage_2', name: '02' },
      {
        entity: 'sensor.pack_cell_voltage_10',
        name: '10',
        resistance: 'sensor.pack_cell_resistance_10',
      },
    ]);
    expect(packConfig(['sensor.phone_battery']).entity).toBe('');
  });
  it('compares volts with millivolts, marks all ties and keeps the units and precision', async () => {
    const card = await mount();
    const root = card.shadowRoot!;
    expect(root.querySelector('.charge')?.textContent).toContain('62 %');
    expect(root.querySelector('.summary')?.textContent).toContain('3 mV');
    expect(root.querySelectorAll('[data-extreme=max]')).toHaveLength(2);
    expect(root.querySelector('[data-extreme=min]')?.textContent).toContain('3.259 V');
    expect(root.querySelector('.ohms')?.textContent).toContain('0.050 Ω');
    expect(root.querySelector('.readings')?.textContent).toContain('4.04 A');
    expect(root.querySelector('.statuses [data-active]')).not.toBeNull();
    card.hass = home('3259', 'mV', '0.048');
    await card.updateComplete;
    expect(root.querySelector('.ohms')?.textContent).toContain('0.048 Ω');
    card.hass = home('3259', 'mV', '5e-5');
    await card.updateComplete;
    expect(root.querySelector('.ohms')?.textContent).toContain('0.00005 Ω');
    card.hass = home('3259', 'mV', '1e-8');
    await card.updateComplete;
    expect(root.querySelector('.ohms')?.textContent).toContain('1e-8 Ω');
    card.hass = home('3262');
    await card.updateComplete;
    expect(root.querySelectorAll('[data-extreme]')).toHaveLength(0);
    expect(root.querySelector('.summary')?.textContent).toContain('0 mV');
  });
  it('leaves the cells in place and withholds the spread when a reading cannot be compared', async () => {
    const card = await mount();
    for (const next of [home('unknown'), home('123', 'A'), home('unavailable')]) {
      card.hass = next;
      await card.updateComplete;
      expect(card.shadowRoot?.querySelectorAll('.cell')).toHaveLength(3);
      expect(card.shadowRoot?.querySelector('.summary')?.textContent).toContain('Δ —');
      expect(card.shadowRoot?.querySelector('[data-extreme]')).toBeNull();
    }
    expect(extremes([3.2])).toBeNull();
  });
  it('keeps the cell readings when the spread is switched off and honours custom names', async () => {
    const card = await mount({
      show_delta: false,
      cells: [{ entity: 'sensor.one', name: 'A' }, 'sensor.two'],
    });
    expect(card.shadowRoot?.querySelector('.summary')?.textContent).not.toContain('Δ');
    expect(card.shadowRoot?.querySelector('.id')?.textContent).toContain('A');
    expect(card.shadowRoot?.querySelector('.ohms')).toBeNull();
  });
  it('declares its height from the configured lists and resistance line', () => {
    expect(FluvyBmsCard.layoutHeight({ ...config, columns: 2 })).toBe(124 + 72 + 72 + 36 + 84 * 2);
    expect(FluvyBmsCard.layoutHeight(config)).toBe(124 + 72 + 72 + 36 + 84);
    expect(FluvyBmsCard.layoutHeight({ ...config, cells: ['sensor.one', 'sensor.two'] })).toBe(
      124 + 72 + 72 + 36 + 64,
    );
  });
});
