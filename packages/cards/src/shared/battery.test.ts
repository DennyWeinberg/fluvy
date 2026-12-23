import type { HomeAssistant } from '@fluvy/core';
import { describe, expect, it } from 'vitest';
import { windowSensor } from '../thermostat/doing.js';
import { batteryOf, chargerOf, charging } from './battery.js';
import { motionOf } from './motion.js';

/*
 * What an entity belongs to, read off its device (#354): a device of its own gives the first that matches, as ever; a
 * device things in several rooms share (generic thermostats on one relay board, its inputs each a room's window) gives
 * one only where it is clearly the entity's — by the area set on it, else by its id — and none rather than a guess.
 */

type Entry = readonly [id: string, device: string, area?: string];

/** A house of registry entries (an entity's own area where it has one), the devices' areas, and their states' classes. */
function house(
  entries: readonly Entry[],
  classes: Record<string, string>,
  devices: Record<string, string | null> = {},
): HomeAssistant {
  return {
    entities: Object.fromEntries(
      entries.map(([entity_id, device_id, area_id]) => [
        entity_id,
        { entity_id, device_id, ...(area_id ? { area_id } : {}) },
      ]),
    ),
    devices: Object.fromEntries(
      Object.entries(devices).map(([id, area_id]) => [id, { id, area_id }]),
    ),
    states: Object.fromEntries(
      entries.map(([id]) => [
        id,
        {
          entity_id: id,
          state: 'off',
          attributes: classes[id] ? { device_class: classes[id] } : {},
        },
      ]),
    ),
  } as unknown as HomeAssistant;
}

/** The reporter's board (#354): six generic thermostats on one IPX800, its inputs the house's windows and doors. */
const THERMOSTATS = ['datacenter', 'living_room', 'kitchen', 'hall', 'small_bath', 'game_room'];
const INPUTS = ['hall_door', 'kitchen_window', 'small_bath_window', 'living_room_window'];
const windows = Object.fromEntries(
  INPUTS.map((input) => [`binary_sensor.${input}`, input.endsWith('door') ? 'door' : 'window']),
);

describe('a sensor on a device several rooms share (#354)', () => {
  it('is the one in the thermostat’s own area, none where its room has none', () => {
    // each thermostat and each input in its room: the board itself in the technical room
    const hass = house(
      [
        ...THERMOSTATS.map((room): Entry => [`climate.${room}`, 'ipx', room]),
        ['binary_sensor.input_1', 'ipx', 'hall'],
        ['binary_sensor.input_2', 'ipx', 'kitchen'],
        ['binary_sensor.input_3', 'ipx', 'small_bath'],
      ],
      {
        'binary_sensor.input_1': 'door',
        'binary_sensor.input_2': 'window',
        'binary_sensor.input_3': 'window',
      },
      { ipx: 'technical_room' },
    );
    expect(windowSensor(hass, 'climate.kitchen')).toBe('binary_sensor.input_2');
    expect(windowSensor(hass, 'climate.hall')).toBe('binary_sensor.input_1');
    expect(windowSensor(hass, 'climate.small_bath')).toBe('binary_sensor.input_3');
    // the reporter's: no window of its own, and never the first of the board's
    expect(windowSensor(hass, 'climate.datacenter')).toBeUndefined();
    expect(windowSensor(hass, 'climate.game_room')).toBeUndefined();
  });

  it('is the one whose id is the thermostat’s with more words, where the areas say nothing', () => {
    // everything in the board's area: the rooms are in the ids alone
    const hass = house(
      [
        ...THERMOSTATS.map((room): Entry => [`climate.${room}`, 'ipx']),
        ...INPUTS.map((input): Entry => [`binary_sensor.${input}`, 'ipx']),
      ],
      windows,
      { ipx: 'technical_room' },
    );
    expect(windowSensor(hass, 'climate.kitchen')).toBe('binary_sensor.kitchen_window');
    expect(windowSensor(hass, 'climate.hall')).toBe('binary_sensor.hall_door');
    expect(windowSensor(hass, 'climate.living_room')).toBe('binary_sensor.living_room_window');
    expect(windowSensor(hass, 'climate.small_bath')).toBe('binary_sensor.small_bath_window');
    expect(windowSensor(hass, 'climate.datacenter')).toBeUndefined();
    expect(windowSensor(hass, 'climate.game_room')).toBeUndefined();
  });

  it('goes to the thermostat whose id it carries the most of', () => {
    const hass = house(
      [
        ['climate.kitchen', 'ipx'],
        ['climate.kitchen_annex', 'ipx'],
        ['binary_sensor.kitchen_annex_window', 'ipx'],
      ],
      { 'binary_sensor.kitchen_annex_window': 'window' },
    );
    expect(windowSensor(hass, 'climate.kitchen_annex')).toBe('binary_sensor.kitchen_annex_window');
    expect(windowSensor(hass, 'climate.kitchen')).toBeUndefined();
  });

  it('is none where several thermostats share its area and no id says whose it is', () => {
    const hass = house(
      [
        ['climate.zone_1', 'ipx', 'ground_floor'],
        ['climate.zone_2', 'ipx', 'ground_floor'],
        ['binary_sensor.input_4', 'ipx', 'ground_floor'],
      ],
      { 'binary_sensor.input_4': 'window' },
    );
    expect(windowSensor(hass, 'climate.zone_1')).toBeUndefined();
    expect(windowSensor(hass, 'climate.zone_2')).toBeUndefined();
  });

  it('is never an input in another room, one thermostat on the board or not', () => {
    // one thermostat set in the kitchen, the board's inputs in the rooms they watch
    const hass = house(
      [
        ['climate.kitchen', 'ipx', 'kitchen'],
        ['binary_sensor.input_1', 'ipx', 'hall'],
        ['binary_sensor.input_2', 'ipx', 'bathroom'],
      ],
      { 'binary_sensor.input_1': 'door', 'binary_sensor.input_2': 'window' },
      { ipx: 'technical_room' },
    );
    expect(windowSensor(hass, 'climate.kitchen')).toBeUndefined();
  });
});

describe('a sensor on a device of the entity’s own', () => {
  it('is its first, as ever: a valve’s window, a camera’s motion among its streams, a robot’s battery', () => {
    const hass = house(
      [
        ['climate.bedroom', 'valve', 'bedroom'],
        ['binary_sensor.bedroom_window_open', 'valve'],
        ['binary_sensor.bedroom_window_detection', 'valve'],
        ['camera.porch_fluent', 'reolink'],
        ['camera.porch_clear', 'reolink'],
        ['binary_sensor.porch_motion', 'reolink'],
        ['binary_sensor.porch_person', 'reolink'],
        ['sensor.robot_battery', 'robot'],
        ['vacuum.robot', 'robot'],
      ],
      {
        'binary_sensor.bedroom_window_open': 'window',
        'binary_sensor.bedroom_window_detection': 'window',
        'binary_sensor.porch_motion': 'motion',
        'binary_sensor.porch_person': 'motion',
        'sensor.robot_battery': 'battery',
      },
      { valve: 'bedroom', reolink: 'porch', robot: null },
    );
    expect(windowSensor(hass, 'climate.bedroom')).toBe('binary_sensor.bedroom_window_open');
    expect(batteryOf(hass, 'vacuum.robot')).toBe('sensor.robot_battery');
    // two streams of one camera, in one place, are one camera: its motion is either's
    expect(motionOf(hass, 'camera.porch_clear')).toBe('binary_sensor.porch_motion');
  });

  it('is its first where only the entity has an area: a valve set in its room, its device and its window in none', () => {
    const hass = house(
      [
        ['climate.radiator', 'trv', 'bedroom'],
        ['binary_sensor.trv_e1_window', 'trv'],
        ['camera.front', 'garden', 'porch'],
        ['binary_sensor.reolink_motion', 'garden'],
      ],
      { 'binary_sensor.trv_e1_window': 'window', 'binary_sensor.reolink_motion': 'motion' },
      { trv: null, garden: null },
    );
    expect(windowSensor(hass, 'climate.radiator')).toBe('binary_sensor.trv_e1_window');
    expect(motionOf(hass, 'camera.front')).toBe('binary_sensor.reolink_motion');
  });

  it('prefers a dedicated charge signal for gauges without changing how trackers resolve an older sensor', () => {
    const hass = house(
      [
        ['sensor.battery', 'laptop'],
        ['sensor.laptop_battery_state', 'laptop'],
        ['binary_sensor.plugged', 'laptop'],
      ],
      { 'sensor.battery': 'battery', 'binary_sensor.plugged': 'battery_charging' },
    );
    (hass.states['sensor.laptop_battery_state'] as { state: string }).state = 'Charging';
    expect(chargerOf(hass, 'sensor.battery')).toBe('binary_sensor.plugged');
    expect(charging(hass, { entity: 'sensor.battery' })).toBe(true);
  });

  it('says a phone charging by the charging sensor beside its battery', () => {
    const hass = house(
      [
        ['device_tracker.pixel', 'pixel'],
        ['sensor.pixel_battery_level', 'pixel'],
        ['binary_sensor.pixel_is_charging', 'pixel'],
        ['sensor.pixel_steps', 'pixel'],
      ],
      {
        'sensor.pixel_battery_level': 'battery',
        'binary_sensor.pixel_is_charging': 'battery_charging',
      },
    );
    expect(charging(hass, { entity: 'sensor.pixel_battery_level' })).toBe(false);
    (hass.states['binary_sensor.pixel_is_charging'] as { state: string }).state = 'on';
    expect(charging(hass, { entity: 'sensor.pixel_battery_level' })).toBe(true);
  });
});
