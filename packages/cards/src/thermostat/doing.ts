// the card's own words: here before a tile or a room's row says what a thermostat is doing
import './english.js';
import {
  degree,
  formatNumber,
  idsOf,
  isUsable,
  localize,
  numberAttr,
  resolveEntity,
  stateText,
  type EntityView,
  type HomeAssistant,
  type MessageKey,
} from '@fluvy/core';
import type { Tone } from '@fluvy/ui';
import { onItsDevice } from '../shared/battery.js';
import { haWord, pretty } from '../shared/mode-words.js';
import { ACTION_TONE, MODE_TONE } from './tones.js';

/*
 * What a thermostat is doing (1.21, #185), read once for everything that says it: the Thermostat card's head, its
 * details sheet, a climate's tile and a room's climate row. It travels with the card (the `climate` chunk): the tile
 * and the room, which every page carries, reach it where they are asked to say it (`climate-family.ts`).
 */

/** What may be asked of the reading beyond the action, each off until asked. */
export interface DoingAsk {
  /** Another entity whose state says the action, for an integration that sends no `hvac_action`. */
  state_entity?: string;
  /**
   * "Window open" while a window or a door is: as the thermostat says so itself, as the sensors named say
   * (`window_entity`, `window_entities`: open while any is, #354), else as one on its own device does; and what else
   * Better Thermostat says holds the heating back.
   */
  show_window?: boolean;
  window_entity?: string;
  window_entities?: readonly string[];
}

/** What a thermostat is doing, as a head says it. */
export interface Doing {
  /** The word: Home Assistant's own (the integration's) where Fluvy speaks the page's language, else Fluvy's. */
  readonly text: string;
  /** Fluvy's word where another is said: what a line too narrow for that one says. */
  readonly short?: string;
  /**
   * What it says, as Home Assistant writes it: the action, a window or a door that is open, what holds the heating
   * back, else the state — what a colour by state is asked of (`state_colors`).
   */
  readonly key: string;
  /** The tone the word wears: its action's, never its mode's — idle and off are quiet, an open window a warning. */
  readonly tone: Tone;
  /**
   * A sensor of its window cannot be read (#354): the word says so, its short form the action, which a tile says only
   * where the word would not hold.
   */
  readonly unread?: true;
}

/** Who reads: the house in the language Fluvy speaks, and as the page has it (Home Assistant's own words). */
export interface DoingHost {
  readonly hass: HomeAssistant | undefined;
  readonly rawHass: HomeAssistant | undefined;
}

/** What a mode does while it runs: what a switch that is on says of a thermostat in it (heating in any other). */
const RUNS: Readonly<Record<string, string>> = { cool: 'cooling', dry: 'drying', fan_only: 'fan' };

/**
 * The window or door sensor on a thermostat's own device: a valve that senses an open window says so by one; a room's
 * own, where several thermostats share a device (#354).
 */
export const windowSensor = onItsDevice(
  (id, hass) =>
    id.startsWith('binary_sensor.') &&
    /^(window|door|opening)$/.test(String(hass.states[id]?.attributes.device_class)),
  true,
);

/** Whether a thermostat's window is asked about: `show_window`, or a sensor named. */
export const asksWindow = (ask: DoingAsk): boolean =>
  Boolean(ask.show_window) || windowNamed(ask).length > 0;

/** The sensors a config names for a thermostat's window, each once: `window_entity`, then `window_entities`. */
const windowNamed = (ask: DoingAsk): string[] => [
  ...new Set(idsOf([ask.window_entity, ...[ask.window_entities ?? []].flat()])),
];

/** The sensors a thermostat's window is read by: those named (`windowNamed`), else the one on its own device. */
export function windowSensors(
  hass: HomeAssistant | undefined,
  view: EntityView,
  ask: DoingAsk,
): string[] {
  const named = windowNamed(ask);
  const found = named.length ? undefined : windowSensor(hass, view.id);
  return found ? [found] : named;
}

/**
 * A window or a door by a thermostat: open, shut, or `unread` where a sensor that says it cannot be read (out of reach,
 * unknown, gone) and none open — never shut then (#354); a door where the one open is, or every one read is; and the
 * sensor that says so: the one open, else the one that cannot be read, else the first read.
 */
export interface Opening {
  readonly state: 'open' | 'shut' | 'unread';
  readonly door: boolean;
  readonly entity?: string | undefined;
}

/**
 * Whether a window or a door stands open by a thermostat, as it says so itself (Better Thermostat's
 * `heating_blocked_by`, a climate's `window_open` and `door_open`) or as its sensors do (`windowSensors`): open while
 * any is; undefined where it has nothing to read.
 */
export function opening(
  hass: HomeAssistant | undefined,
  view: EntityView,
  ask: DoingAsk = {},
): Opening | undefined {
  const blocked = view.attr<unknown>('heating_blocked_by');
  const [window, door] = [view.attr<unknown>('window_open'), view.attr<unknown>('door_open')];
  if (blocked === 'window' || blocked === 'door')
    return { state: 'open', door: blocked === 'door' };
  if (window === true) return { state: 'open', door: false };
  if (door === true) return { state: 'open', door: true };
  const sensors = windowSensors(hass, view, ask);
  const doorOf = (id: string): boolean => hass?.states[id]?.attributes.device_class === 'door';
  const open = sensors.find((id) => hass?.states[id]?.state === 'on');
  if (open) return { state: 'open', door: doorOf(open), entity: open };
  const unread = sensors.filter((id) => resolveEntity(hass, id).status !== 'ok');
  if (unread.length) return { state: 'unread', door: unread.every(doorOf), entity: unread[0] };
  if (sensors.length) return { state: 'shut', door: sensors.every(doorOf), entity: sensors[0] };
  return window === false || door === false ? { state: 'shut', door: false } : undefined;
}

/**
 * What another entity's state says a thermostat is doing (`state_entity`): one of Home Assistant's actions as it is;
 * a switch that is on, what the thermostat's mode does; off, idle. None where it says nothing of the kind.
 */
function stated(
  hass: HomeAssistant | undefined,
  id: string | undefined,
  state: string,
): string | undefined {
  const said = hass?.states[id ?? '']?.state.toLowerCase();
  if (said === 'on') return RUNS[state] ?? 'heating';
  if (said === 'off') return state === 'off' ? 'off' : 'idle';
  return said && ACTION_TONE.has(said) ? said : undefined;
}

/** Home Assistant's word for a value of an attribute, where Fluvy speaks the page's language and it has one. */
const haSaid = (
  host: DoingHost,
  view: EntityView,
  attribute: string,
  value: string,
): string | undefined => {
  const stateObj = view.stateObj;
  return stateObj
    ? haWord(host.rawHass, value, (h) => h.formatEntityAttributeValue?.(stateObj, attribute, value))
    : undefined;
};

/**
 * What a thermostat is doing — a climate, a water heater or a humidifier, in the state it shows (`state`: the expected
 * one while a change is in flight): out of reach; then, where asked (`asksWindow`) and while it is on, a window or a
 * door open and what else Better Thermostat says holds the heating back, in its word; then its action (`acting`) —
 * said, where a sensor of its window cannot be read and none is open, as "Window unknown" in the action's tone (the
 * action its short form) and never as shut (#354).
 */
export function doing(
  host: DoingHost,
  view: EntityView,
  state: string,
  tone: Tone,
  ask: DoingAsk = {},
): Doing {
  if (!isUsable(view)) return { text: stateText(host.hass, view), key: state, tone: 'off' };
  const asked = state !== 'off' && asksWindow(ask);
  const by = asked ? opening(host.hass, view, ask) : undefined;
  const kind = by?.door ? 'door' : 'window';
  if (by?.state === 'open')
    return { text: localize(host.hass, `climate.${kind}_open`), key: kind, tone: 'warning' };
  const held = asked ? view.attr<unknown>('heating_blocked_by') : undefined;
  if (typeof held === 'string' && held && held !== 'hvac_off')
    return {
      text: haSaid(host, view, 'heating_blocked_by', held) ?? pretty(held),
      short: localize(host.hass, 'climate.action.idle'),
      key: held,
      tone: 'neutral',
    };
  const act = acting(host, view, state, tone, ask.state_entity);
  return by?.state === 'unread'
    ? {
        text: localize(host.hass, `thermostat.${kind}_unknown`),
        short: act.short ?? act.text,
        key: act.key,
        tone: act.tone,
        unread: true,
      }
    : act;
}

/**
 * Its action — another entity's (`state_entity`), else its own `hvac_action` or a humidifier's `action` — in Home
 * Assistant's word where Fluvy speaks the page's language, else Fluvy's for the nine Home Assistant knows, else the
 * action, tidied, in the action's tone; else the mode it is in, in the mode's (`tone`).
 */
function acting(
  host: DoingHost,
  view: EntityView,
  state: string,
  tone: Tone,
  by: string | undefined,
): Doing {
  const attribute = view.domain === 'humidifier' ? 'action' : 'hvac_action';
  const action = stated(host.hass, by, state) ?? view.attr<unknown>(attribute);
  if (typeof action === 'string' && action) {
    const known = ACTION_TONE.get(action);
    const short = known
      ? localize(host.hass, `climate.action.${action}` as MessageKey)
      : pretty(action);
    const said = haSaid(host, view, attribute, action);
    return {
      text: said ?? short,
      ...(said && said !== short ? { short } : {}),
      key: action,
      tone: known ?? tone,
    };
  }
  return {
    text:
      state === 'off' && view.domain === 'climate'
        ? localize(host.hass, 'climate.mode.off')
        : stateText(host.hass, view),
    key: state,
    tone,
  };
}

/** A target's figure as a thermostat writes it: a tenth where its step is under one. */
const figure = (hass: HomeAssistant | undefined, value: number, step: number): string => {
  const digits = step < 1 ? 1 : 0;
  return formatNumber(hass, value, { digits, minDigits: digits });
};

/** Degrees as a thermostat writes a target ("21.5°", "71°F" in another unit than the house's: `degree`). */
export function degrees(
  hass: HomeAssistant | undefined,
  value: number | null | undefined,
  step: number,
): string {
  if (value === undefined || value === null) return '';
  return `${figure(hass, value, step)}${degree(hass)}`;
}

/**
 * What a thermostat is set to, as a line says it beside the word: a climate's target ("21.5°": a whole degree in
 * Fahrenheit, a half in Celsius, where the entity says no step), its low and its high while it holds a range
 * ("20–24°"), a humidifier's humidity ("50 %"); none where it is set to nothing.
 */
export function setpoint(hass: HomeAssistant | undefined, view: EntityView, state: string): string {
  if (view.domain === 'humidifier') {
    const humidity = numberAttr(view, 'humidity');
    return humidity === null ? '' : `${formatNumber(hass, humidity, { digits: 0 })} %`;
  }
  const [low, high] = [numberAttr(view, 'target_temp_low'), numberAttr(view, 'target_temp_high')];
  if ((state === 'heat_cool' || state === 'auto') && low !== null && high !== null)
    return `${figure(hass, low, 1)}–${degrees(hass, high, 1)}`;
  const step =
    numberAttr(view, 'target_temp_step') ??
    (hass?.config.unit_system.temperature === '°F' ? 1 : 0.5);
  return degrees(hass, numberAttr(view, 'temperature'), step);
}

/**
 * What a line says of a thermostat beside its name (a climate's tile, a room's climate row, where asked): the word and
 * what it is set to ("Heating · 21.5°", "Idle · 21.5°"), the word alone while a window is open or it is off; the
 * words it gives way to, in order, where a line holds not even its first — Fluvy's own, then the mode; and the tone
 * the word wears, its action's (one that sends none, its mode's), what a room's row is drawn in (#318).
 */
export function doingLine(
  host: DoingHost,
  view: EntityView,
  state: string,
): { readonly line: string; readonly forms: readonly string[]; readonly tone: Tone } {
  const said = doing(host, view, state, MODE_TONE[state] ?? 'accent', { show_window: true });
  const set = said.tone === 'warning' || state === 'off' ? '' : setpoint(host.hass, view, state);
  return {
    line: set ? `${said.text} · ${set}` : said.text,
    forms: [...(said.short ? [said.short] : []), stateText(host.hass, view)],
    tone: said.tone,
  };
}
