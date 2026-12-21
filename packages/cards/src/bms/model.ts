import type { EntityName, EntityView, FluvyCardConfig } from '@fluvy/core';

/** A pack reading or a binary indicator, optionally named and coloured. */
export interface Reading {
  entity: string;
  name?: EntityName;
  color?: string;
}

/** Resistance stays with its voltage even when cells are reordered or a sensor goes missing. */
export interface Cell {
  entity: string;
  name?: EntityName;
  resistance?: string;
}

export interface BmsCardConfig extends FluvyCardConfig {
  subtitle?: string;
  statuses?: readonly (string | Reading)[];
  readouts?: readonly (string | Reading)[];
  cells?: readonly (string | Cell)[];
  low_color?: string;
  high_color?: string;
  show_delta?: boolean;
  columns?: number;
}

/** No unit means V. Never compare a voltage with an unrelated reading. */
export function volts({ number, unit }: EntityView): number | null {
  if (number === null) return null;
  if (unit === 'mV') return number / 1000;
  return !unit || unit === 'V' ? number : null;
}

/** A spread is for the whole pack. A gap must not masquerade as a balanced pack. */
export function extremes(values: readonly (number | null)[]): { low: number; high: number } | null {
  if (values.length < 2) return null;
  let low = Infinity;
  let high = -Infinity;
  for (const value of values) {
    if (value === null) return null;
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  return { low, high };
}

/** JK-style sensors are a convenient starting point in the picker. Save ordinary, editable IDs,
 * so a second pack or later additions never change an existing dashboard. */
export function packConfig(ids: readonly string[]): BmsCardConfig {
  const type = 'custom:fluvy-bms-card';
  const all = new Set(ids);
  const suffix = '_state_of_charge';
  const packs = ids.filter((id) => id.startsWith('sensor.') && id.endsWith(suffix));
  const entity =
    packs.find((id) => all.has(id.slice(0, -suffix.length) + '_cell_voltage_1')) ??
    packs.find((id) => id.includes('bms'));
  if (!entity) return { type, entity: '' };
  const prefix = entity.slice(0, -suffix.length);
  const binary = prefix.replace(/^sensor\./, 'binary_sensor.');
  const runtime = prefix + '_total_runtime_formatted';
  const statuses = ['charging', 'discharging', 'balancing']
    .map((key) => binary + '_' + key)
    .filter((id) => all.has(id));
  const readouts = [
    'total_voltage',
    'current',
    'power',
    'charging_cycles',
    'capacity_remaining',
    'total_battery_capacity_setting',
    'total_charging_cycle_capacity',
    'average_cell_voltage',
    'balancing_current',
    'temperature_sensor_1',
    'temperature_sensor_2',
    'mosfet_temperature',
  ]
    .map((key) => prefix + '_' + key)
    .filter((id) => all.has(id));
  const base = prefix + '_cell_voltage_';
  const cells = ids
    .filter((id) => id.startsWith(base) && /^\d+$/.test(id.slice(base.length)))
    .sort((a, b) => Number(a.slice(base.length)) - Number(b.slice(base.length)))
    .map((id) => {
      const n = id.slice(base.length);
      const resistance = prefix + '_cell_resistance_' + n;
      return {
        entity: id,
        name: n.padStart(2, '0'),
        ...(all.has(resistance) ? { resistance } : {}),
      };
    });
  return {
    type,
    entity,
    ...(all.has(runtime) ? { subtitle: runtime } : {}),
    statuses,
    readouts,
    cells,
  };
}
