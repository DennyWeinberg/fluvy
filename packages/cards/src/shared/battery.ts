import { areaOf, type HomeAssistant } from '@fluvy/core';

/*
 * What an entity belongs to, read off its device: its battery (Home Assistant keeps a device's battery in a sensor of
 * its own) — a robot's, a phone's tracker's — and the like (a camera's motion sensor, `motion.ts`).
 */

const LOOK_AGAIN = 30_000;

/** An id's words after its domain: `kitchen_window` of `binary_sensor.kitchen_window`. */
const words = (id: string): string => id.slice(id.indexOf('.') + 1);

/**
 * A finder of the entity on the same device that `matches` (its id, the house): one found is remembered per entity
 * registry (a new object whenever it changes); one not found is looked for again half a minute later, since an entity
 * whose state arrives after the first look is still to be found, and a card asks on every update.
 *
 * A device that is the entity's own — it, those of its domain on it and what matches all in one area — gives the first
 * that matches, as ever: a valve's window, a camera's motion (its streams one camera), a robot's battery. A device
 * shared out (#354) — things in several rooms on it, or, for what each thing has of its own (`each`: a room's window, a
 * zone's valve), several of the entity's domain: generic thermostats on one relay board — gives one only where it is
 * clearly the entity's, never a guess: the first whose own area (set on it, never the device's, which they all share)
 * is the entity's while no other of its domain on the device stands there; else the first whose id is the entity's with
 * more words (`binary_sensor.kitchen_window` by `climate.kitchen`), no other of its domain's being longer; else none.
 */
export function onItsDevice(
  matches: (id: string, hass: HomeAssistant) => boolean,
  each = false,
): (hass: HomeAssistant | undefined, entityId: string) => string | undefined {
  const found = new WeakMap<object, Map<string, string>>();
  const missed = new WeakMap<object, Map<string, number>>();
  return (hass, entityId) => {
    const registry = hass?.entities;
    if (!registry || !entityId) return undefined;
    let byEntity = found.get(registry);
    if (!byEntity) found.set(registry, (byEntity = new Map()));
    const known = byEntity.get(entityId);
    if (known) return known;
    let misses = missed.get(registry);
    if (!misses) missed.set(registry, (misses = new Map()));
    const last = misses.get(entityId);
    if (last !== undefined && Date.now() - last < LOOK_AGAIN) return undefined;
    const device = registry[entityId]?.device_id;
    const on = device
      ? Object.values(registry)
          .filter((entry) => entry.device_id === device)
          .map((entry) => entry.entity_id)
      : [];
    const hits = on.filter((id) => matches(id, hass));
    const peers = on.filter((id) => id.startsWith(entityId.slice(0, entityId.indexOf('.') + 1)));
    const where = areaOf(hass, entityId);
    // the peer whose words begin a sibling's and are the longest: `climate.kitchen` for `kitchen_window`
    const owner = (id: string): string | undefined =>
      peers
        .filter((peer) => words(id).startsWith(`${words(peer)}_`))
        .sort((a, b) => b.length - a.length)[0];
    // an area set nowhere (the entity's, or a sensor's and its device's) agrees with any
    const agrees = (id: string): boolean => {
      const area = areaOf(hass, id);
      return !area || !where || area === where;
    };
    const sibling =
      !(each && peers.length > 1) && [...peers, ...hits].every(agrees)
        ? hits[0]
        : ((where && peers.every((peer) => peer === entityId || areaOf(hass, peer) !== where)
            ? hits.find((id) => registry[id]?.area_id === where)
            : undefined) ?? hits.find((id) => owner(id) === entityId));
    if (sibling) byEntity.set(entityId, sibling);
    else misses.set(entityId, Date.now());
    return sibling;
  };
}

/** The `battery` sensor on the device `entityId` belongs to, if it has one. */
export const batteryOf = onItsDevice(
  (id, hass) => id.startsWith('sensor.') && hass.states[id]?.attributes.device_class === 'battery',
);

/** Where a charge is read: a battery sensor's state, or a tracker's own `battery_level` attribute. */
export interface BatterySource {
  readonly entity: string;
  readonly attribute?: 'battery_level';
}

/**
 * A phone's battery, for a person or one tracker: the battery sensor of the tracker they are seen by now (`source`),
 * else of any of their trackers (`device_trackers`); where none has one, a tracker's own `battery_level` (the mobile
 * app's, Life360's, iCloud3's).
 */
export function personBattery(
  hass: HomeAssistant | undefined,
  entityId: string,
): BatterySource | undefined {
  const attributes = hass?.states[entityId]?.attributes ?? {};
  const source = attributes['source'];
  const trackers = attributes['device_trackers'];
  const candidates = entityId.startsWith('person.')
    ? [
        ...(typeof source === 'string' ? [source] : []),
        ...(Array.isArray(trackers)
          ? trackers.filter((t): t is string => typeof t === 'string')
          : []),
      ]
    : [entityId];
  for (const tracker of candidates) {
    const battery = batteryOf(hass, tracker);
    if (battery) return { entity: battery };
  }
  const reporting = candidates.find(
    (tracker) => typeof hass?.states[tracker]?.attributes['battery_level'] === 'number',
  );
  return reporting ? { entity: reporting, attribute: 'battery_level' } : undefined;
}

/**
 * The charging sensor beside a battery on its device: a `battery_charging` binary sensor, as Android's companion app
 * has, or a battery-state sensor ("Charging"), as iOS's has.
 */
const chargeSignal = onItsDevice(
  (id, hass) =>
    id.startsWith('binary_sensor.') &&
    hass.states[id]?.attributes.device_class === 'battery_charging',
);

const deviceCharger = onItsDevice(
  (id, hass) =>
    (id.startsWith('binary_sensor.') &&
      hass.states[id]?.attributes.device_class === 'battery_charging') ||
    id.endsWith('_battery_state'),
);

/** For a gauge, prefer the dedicated binary signal when both sensors exist. */
export function chargerOf(hass: HomeAssistant | undefined, id: string): string | undefined {
  const match = deviceCharger(hass, id);
  return match?.startsWith('sensor.') ? (chargeSignal(hass, id) ?? match) : match;
}

/** Whether a tracker reports charging, on its own or through its existing device sensor. */
export function charging(hass: HomeAssistant | undefined, battery: BatterySource): boolean {
  const said = (value: unknown): boolean =>
    typeof value === 'string' && /^charging$/i.test(value.trim());
  if (said(hass?.states[battery.entity]?.attributes['battery_status'])) return true;
  const sensor = deviceCharger(hass, battery.entity);
  const state = sensor ? hass?.states[sensor] : undefined;
  if (!sensor || !state) return false;
  return sensor.startsWith('binary_sensor.') ? state.state === 'on' : said(state.state);
}
