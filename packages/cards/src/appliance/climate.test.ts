// @vitest-environment happy-dom
import {
  plain,
  resolveEntity,
  type HassEntity,
  type HomeAssistant,
  type LovelaceCardConfig,
} from '@fluvy/core';
import { demoHass } from '@fluvy/demo-home';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { applianceHeight, APPLIANCE_VARIANTS } from '../appliances-family.js';
import { cardsDefined } from '../index.js';
import { isLampSwitch } from '../shared/lamps.js';
import { says } from '../shared/words.js';
import { FluvyHomeStrategy } from '../strategy/home-strategy.js';
import { applianceHouseHeight, FluvyApplianceCard } from './appliance-card.js';
import { FluvyAppliancesCard } from './appliances-card.js';
import { conditionedWord, conditioning, roomOf, targetOf } from './climate.js';
import { callFor, confirmDefault, confirmOf } from './commands.js';
import { climateFixtures, houseOf } from './fixtures/index.js';
import {
  APPLIANCE_WORDS,
  applianceDevices,
  KIND_DEFAULTS,
  kindOf,
  signalsOf,
  type ApplianceKind,
} from './kinds.js';
import { SETTLE_MS } from './nudge.js';
import { findAppliance, readAppliance, type ApplianceConfig } from './reading.js';

/*
 * An air conditioner and a heater among the appliances (#278): read, switched and set as their thermostat is, drawn in
 * every layout at a height of their config alone, and never found by themselves — no device becomes an appliance on
 * the automatic dashboards, no thermostat leaves the Thermostats card, no name pulls a switch into the lamp rule.
 */

if (!customElements.get('fluvy-appliance-card'))
  customElements.define('fluvy-appliance-card', FluvyApplianceCard);
if (!customElements.get('fluvy-appliances-card'))
  customElements.define('fluvy-appliances-card', FluvyAppliancesCard);

// every card defined and what the index fetched as it started landed before this file's page goes
afterAll(() => cardsDefined());

const NOW = Date.parse('2026-07-14T15:00:00Z');
const AT = new Date(NOW).toISOString();
const FIXTURES = climateFixtures(NOW);

/** The three as a card names them. */
const AC = { device: 'ac-living', kind: 'air_conditioner' } as const;
const STUDY = { device: 'plug-study', entity: 'climate.study', kind: 'heater' } as const;
const BATHROOM = { device: 'plug-bathroom', kind: 'heater' } as const;

type Calls = Array<{ domain: string; service: string; data: Record<string, unknown> }>;

/** A house of the three, their states changed as `changes` says, Home Assistant's calls recorded. */
function house(
  changes: Record<string, { state?: string; attributes?: Record<string, unknown> }> = {},
): HomeAssistant & { calls: Calls } {
  const calls: Calls = [];
  const built = houseOf(FIXTURES, NOW);
  const states = { ...built.states };
  for (const [id, change] of Object.entries(changes)) {
    const was = states[id] as HassEntity;
    states[id] = {
      ...was,
      ...(change.state ? { state: change.state } : {}),
      attributes: { ...was.attributes, ...change.attributes },
    };
  }
  return {
    ...built,
    states,
    calls,
    themes: { darkMode: false },
    user: { id: 'u', name: 'U', is_admin: true },
    callService: async (domain: string, service: string, data: Record<string, unknown> = {}) => {
      calls.push({ domain, service, data });
    },
    callWS: async () => ({}),
  } as unknown as HomeAssistant & { calls: Calls };
}

/** Every entity of the three out of reach. */
const OUT = Object.fromEntries(
  FIXTURES.flatMap((fixture) => fixture.states.map(([id]) => [id, { state: 'unavailable' }])),
);

const read = (config: ApplianceConfig, hass: HomeAssistant = house()) =>
  readAppliance(hass, findAppliance(hass, config), config, NOW, null, {
    status: 'running',
    start: NOW - 20 * 60_000,
    end: null,
  });

/** A thermostat's state as a card reads it. */
const climate = (state: string, attributes: Record<string, unknown> = {}) =>
  resolveEntity(
    {
      states: { 'climate.x': { entity_id: 'climate.x', state, attributes } },
    } as unknown as HomeAssistant,
    'climate.x',
  );
const watts = (state: string) =>
  resolveEntity(
    {
      states: {
        'sensor.w': { entity_id: 'sensor.w', state, attributes: { unit_of_measurement: 'W' } },
      },
    } as unknown as HomeAssistant,
    'sensor.w',
  );

describe('an air conditioner and a heater, read', () => {
  it('say what their thermostat is doing, in the Thermostat card’s words and tones', () => {
    expect(conditioning(climate('cool', { hvac_action: 'cooling' }), undefined, 5)).toEqual({
      status: 'running',
      word: 'climate.action.cooling',
      tone: 'cool',
    });
    // an air conditioner that heats is the heat's
    expect(conditioning(climate('heat', { hvac_action: 'heating' }), undefined, 5)).toEqual({
      status: 'running',
      word: 'climate.action.heating',
      tone: 'heat',
    });
    expect(conditioning(climate('cool', { hvac_action: 'idle' }), undefined, 5)).toEqual({
      status: 'idle',
      word: 'climate.action.idle',
    });
    expect(conditioning(climate('off'), undefined, 5).status).toBe('off');
    expect(conditioning(climate('unavailable'), undefined, 5).status).toBe('offline');
  });

  it('where the thermostat tells no action: what its mode does while its plug draws, idle under it, its mode with none', () => {
    expect(conditioning(climate('heat'), watts('1480'), 5)).toEqual({
      status: 'running',
      word: 'climate.action.heating',
      tone: 'heat',
    });
    expect(conditioning(climate('heat'), watts('0.4'), 5).status).toBe('idle');
    expect(conditioning(climate('cool'), undefined, 5)).toEqual({
      status: 'running',
      word: 'climate.mode.cool',
      tone: 'cool',
    });
  });

  it('on a plug alone, a heater at work heats and either at rest is idle; a failure is said as one', () => {
    expect(conditionedWord('heater', 'running', undefined)).toBe('climate.action.heating');
    expect(conditionedWord('air_conditioner', 'running', undefined)).toBe(
      'appliance.status_running',
    );
    expect(conditionedWord('heater', 'idle', undefined)).toBe('climate.action.idle');
    expect(
      conditionedWord('heater', 'error', { status: 'running', word: 'climate.action.heating' }),
    ).toBe('appliance.status_error');
  });

  it('read the room from the thermostat, else from the sensor a card names; a range where it holds one', () => {
    const hass = { config: { unit_system: { temperature: '°C' } } } as HomeAssistant;
    expect(
      roomOf(hass, climate('cool', { current_temperature: 26.5, temperature: 23 }), undefined),
    ).toMatchObject({ current: 26.5, target: 23, unit: '°C' });
    const sensor = resolveEntity(
      { states: { 'sensor.t': { entity_id: 'sensor.t', state: '21.4', attributes: {} } } } as never,
      'sensor.t',
    );
    expect(roomOf(hass, climate('heat', { temperature: 21 }), sensor).current).toBe(21.4);
    expect(
      roomOf(hass, climate('heat_cool', { target_temp_low: 20, target_temp_high: 24 }), undefined),
    ).toMatchObject({ target: null, range: [20, 24] });
  });

  it('take a target where their thermostat does: its own step, else a half degree, a whole one in Fahrenheit', () => {
    const state = (attributes: Record<string, unknown>): HassEntity => ({
      entity_id: 'climate.x',
      state: 'cool',
      attributes: { min_temp: 16, max_temp: 30, ...attributes },
      last_changed: AT,
      last_updated: AT,
    });
    const celsius = { config: { unit_system: { temperature: '°C' } } } as HomeAssistant;
    const fahrenheit = { config: { unit_system: { temperature: '°F' } } } as HomeAssistant;
    expect(targetOf(celsius, state({ supported_features: 1 }))).toMatchObject({
      service: 'set_temperature',
      min: 16,
      max: 30,
      step: 0.5,
    });
    expect(targetOf(fahrenheit, state({ supported_features: 1 }))?.step).toBe(1);
    expect(targetOf(celsius, state({ supported_features: 1, target_temp_step: 1 }))?.step).toBe(1);
    // a fan's thermostat with no target
    expect(targetOf(celsius, state({ supported_features: 8 }))).toBeUndefined();
  });

  it('are their thermostat on the card that says so, and nobody’s on any other', () => {
    const hass = house();
    expect(findAppliance(hass, AC).entities.roles.climate).toBe('climate.living_room_ac');
    expect(findAppliance(hass, STUDY).entities.roles).toMatchObject({
      climate: 'climate.study',
      power: 'switch.study_heater',
      watts: 'sensor.study_heater_power',
    });
    // read as anything else, or as nothing, the device's thermostat plays no part
    for (const kind of ['auto', 'fridge', 'appliance'] as const)
      expect(findAppliance(hass, { ...AC, kind }).entities.roles.climate, kind).toBeUndefined();
  });

  it('read what they do, the room and its target, in the tone of what they do', () => {
    const ac = read(AC);
    expect(ac).toMatchObject({
      kind: 'air_conditioner',
      status: 'running',
      statusWord: 'climate.action.cooling',
      tone: 'cool',
      plug: false,
    });
    expect(ac.heat).toMatchObject({ current: 26.5, target: 23 });
    // the study's heater: its thermostat says what it does, its plug what it draws
    expect(read(STUDY)).toMatchObject({ status: 'running', statusWord: 'climate.action.heating' });
    // the bathroom's on a plug alone: at work while it draws, never done
    expect(read(BATHROOM)).toMatchObject({
      plug: true,
      status: 'running',
      statusWord: 'climate.action.heating',
      heat: null,
    });
    const rested = readAppliance(house(), findAppliance(house(), BATHROOM), BATHROOM, NOW, null, {
      status: 'finished',
      start: NOW - 30 * 60_000,
      end: NOW - 5 * 60_000,
    });
    expect(rested).toMatchObject({ status: 'idle', statusWord: 'climate.action.idle' });
  });

  it('switch on and off as Home Assistant’s toggle switches their thermostat, never by its plug, and ask nothing first', () => {
    const hass = house();
    const roles = findAppliance(hass, STUDY).entities.roles;
    expect(callFor(hass, 'shelly', roles, 'power_off')).toEqual({
      domain: 'climate',
      service: 'turn_off',
      data: { entity_id: 'climate.study' },
    });
    expect(callFor(hass, 'shelly', roles, 'power_on')).toEqual({
      domain: 'climate',
      service: 'turn_on',
      data: { entity_id: 'climate.study' },
    });
    // a thermostat with no off of its own goes to its Off mode; with no on of its own, off, to the mode Home
    // Assistant's own turn_on would set (Home Assistant refuses `climate.turn_on` there)
    const bare = house({ 'climate.study': { attributes: { supported_features: 1 } } });
    expect(callFor(bare, 'shelly', roles, 'power_off')).toEqual({
      domain: 'climate',
      service: 'set_hvac_mode',
      data: { entity_id: 'climate.study', hvac_mode: 'off' },
    });
    const bareOff = house({
      'climate.study': { state: 'off', attributes: { supported_features: 1 } },
    });
    expect(callFor(bareOff, 'shelly', roles, 'power_on')).toEqual({
      domain: 'climate',
      service: 'set_hvac_mode',
      data: { entity_id: 'climate.study', hvac_mode: 'heat' },
    });
    // nothing turns on one whose modes offer none Home Assistant would turn on, as no toggle does
    const fanOnly = house({
      'climate.study': {
        state: 'off',
        attributes: { supported_features: 1, hvac_modes: ['off', 'fan_only', 'dry'] },
      },
    });
    expect(callFor(fanOnly, 'shelly', roles, 'power_on')).toBeUndefined();
    // on a plug alone, its switch
    expect(
      callFor(hass, 'shelly', findAppliance(hass, BATHROOM).entities.roles, 'power_off'),
    ).toEqual({
      domain: 'switch',
      service: 'turn_off',
      data: { entity_id: 'switch.bathroom_heater' },
    });
    for (const kind of ['air_conditioner', 'heater'] as const) {
      expect(confirmDefault(kind)).toEqual([]);
      expect(confirmOf(undefined, kind)).toEqual([]);
    }
    expect(confirmOf(['off'], 'heater')).toEqual(['off']);
  });
});

describe('an air conditioner and a heater are only what a card says', () => {
  it('no device of theirs is an appliance by itself: the house’s search lists none, nothing says their kind', () => {
    const hass = house();
    expect(applianceDevices(hass)).toEqual([]);
    for (const fixture of FIXTURES) {
      const verdict = kindOf(signalsOf(hass, fixture.device.id));
      expect(
        Boolean(verdict && 'kind' in verdict && KIND_DEFAULTS[verdict.kind].hero === 'climate'),
        fixture.title,
      ).toBe(false);
    }
    // no word of any language says one
    const kinds = new Set(APPLIANCE_WORDS.map(([kind]) => kind));
    for (const kind of ['air_conditioner', 'heater'] as ApplianceKind[])
      expect(kinds.has(kind), kind).toBe(false);
    for (const name of ['Air conditioner', 'Heater', 'Klimaanlage', 'Radiateur', 'エアコン'])
      expect(says(plain(name), APPLIANCE_WORDS), name).toBeUndefined();
  });

  it('their names pull no switch into the lamp rule', () => {
    for (const [id, name] of [
      ['switch.study_heater', 'Study heater'],
      ['switch.bathroom_heater', 'Bathroom heater'],
      ['switch.living_room_ac', 'Living room air conditioner'],
      ['switch.heizlufter', 'Heizlüfter'],
    ] as const)
      expect(isLampSwitch(id, name), name).toBe(false);
  });

  it('the automatic dashboards make none of them an appliance, and keep every thermostat on the Thermostats card', async () => {
    const hass = houseOf(FIXTURES, NOW, demoHass() as never);
    const { views } = await FluvyHomeStrategy.generate({ type: 'custom:fluvy-home' }, hass);
    const all = JSON.stringify(views);
    expect(all).not.toMatch(/fluvy-appliances?-card/);
    expect(views.some((view) => view.path === 'appliances')).toBe(false);
    const climate = JSON.stringify(views.find((view) => view.path === 'climate'));
    expect(climate).toContain('climate.living_room_ac');
    expect(climate).toContain('climate.study');
  });
});

type Mounted = FluvyApplianceCard & { updateComplete: Promise<boolean> };

async function mount(
  config: Record<string, unknown>,
  hass: HomeAssistant = house(),
  width = 360,
): Promise<Mounted> {
  const card = document.createElement('fluvy-appliance-card') as Mounted;
  card.setConfig({
    type: 'custom:fluvy-appliance-card',
    _now: AT,
    ...config,
  } as LovelaceCardConfig);
  card.hass = hass;
  (card as unknown as { width: number }).width = width;
  document.body.append(card);
  await card.updateComplete;
  await card.updateComplete;
  return card;
}

const root = (card: Mounted): ShadowRoot => card.shadowRoot as ShadowRoot;
const text = (el: Element | null | undefined): string =>
  (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const rows = (card: Mounted): string[] =>
  [...root(card).querySelectorAll('.ap-item .ap-item__text')].map(text);
const values = (card: Mounted): string[] =>
  [...root(card).querySelectorAll('.ap-item')].map((row) =>
    text(row.querySelector('.ap-item__value')),
  );
const halves = (card: Mounted): HTMLButtonElement[] => [
  ...root(card).querySelectorAll<HTMLButtonElement>('.ap-target .fv-stepper__half'),
];

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('the appliance card, as an air conditioner or a heater', () => {
  it('shows the room’s temperature over its target, its − and + beside them, and what it does', async () => {
    const card = await mount(AC);
    expect(text(root(card).querySelector('.ap-figures'))).toMatch(
      /Temperature\s*26\.5 °C.*Target 23 °C/,
    );
    expect(text(root(card).querySelector('.fv-card__head'))).toContain('Cooling');
    expect(halves(card)).toHaveLength(2);
    // the card's own say: no − and +
    expect(halves(await mount({ ...AC, show_stepper: false }))).toHaveLength(0);
    // switched off, they stay, still
    const off = await mount(AC, house({ 'climate.living_room_ac': { state: 'off' } }));
    expect(halves(off).every((half) => half.disabled)).toBe(true);
  });

  it('sets its target by its thermostat’s step, once the taps settle', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const hass = house();
    const card = await mount(AC, hass);
    for (let tap = 0; tap < 3; tap++) {
      halves(card)[0]?.dispatchEvent(
        new MouseEvent('click', { detail: 0, bubbles: true, composed: true }),
      );
      await card.updateComplete;
    }
    expect(text(root(card).querySelector('.ap-figures'))).toContain('Target 21.5 °C');
    expect(hass.calls).toEqual([]);
    vi.advanceTimersByTime(SETTLE_MS);
    expect(hass.calls).toEqual([
      {
        domain: 'climate',
        service: 'set_temperature',
        data: { entity_id: 'climate.living_room_ac', temperature: 21.5 },
      },
    ]);
  });

  it('fills its rows with what it has: its mode, its fan, what it draws, its preset; on a plug alone its time', async () => {
    expect(rows(await mount(AC))).toEqual(['Mode', 'Fan', 'Power']);
    // the study's heater has no fan: no fan's row, never a dash in its place
    expect(rows(await mount(STUDY))).toEqual(['Mode', 'Power', 'Preset']);
    expect(rows(await mount(BATHROOM))).toEqual(['Elapsed', 'Temperature', 'No alarm']);
    // the room's temperature is its thermostat's, never the outdoor unit's
    const own = await mount({ ...AC, rows: ['temperature', 'humidity', 'preset'] });
    expect(rows(own)).toEqual(['Temperature', 'Humidity', 'Preset']);
    expect(values(own)).toEqual(['26.5 °C', '54 %', 'None']);
  });

  it('switches its thermostat from the round, asking nothing, and a tap opens its thermostat', async () => {
    const hass = house();
    const card = await mount(STUDY, hass);
    root(card).querySelector<HTMLButtonElement>('.fv-card__head .ap-power')?.click();
    expect(hass.calls).toEqual([
      { domain: 'climate', service: 'turn_off', data: { entity_id: 'climate.study' } },
    ]);
    // a thermostat off with no on of its own comes on in its mode, its power key live
    const bare = house({
      'climate.study': { state: 'off', attributes: { supported_features: 1 } },
    });
    const off = await mount({ ...STUDY, show_controls: true, controls: ['power'] }, bare);
    const key = root(off).querySelector<HTMLButtonElement>('[data-action="power"]');
    expect(key?.disabled).toBe(false);
    root(off).querySelector<HTMLButtonElement>('.fv-card__head .ap-power')?.click();
    expect(bare.calls).toEqual([
      {
        domain: 'climate',
        service: 'set_hvac_mode',
        data: { entity_id: 'climate.study', hvac_mode: 'heat' },
      },
    ]);
    // one that neither comes on nor goes off draws no power key
    const fixed = house({
      'climate.study': {
        state: 'off',
        attributes: { supported_features: 1, hvac_modes: ['fan_only', 'dry'] },
      },
    });
    const none = await mount({ ...STUDY, show_controls: true, controls: ['power'] }, fixed);
    expect(root(none).querySelector('[data-action="power"]')).toBeNull();
    const handed: Array<{ entityId?: string }> = [];
    const listen = (event: Event): void => void handed.push((event as CustomEvent).detail);
    document.body.addEventListener('hass-more-info', listen);
    try {
      const ac = await mount(AC);
      root(ac)
        .querySelector('.fv-card__tap')
        ?.dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }),
        );
      expect(handed.at(-1)?.entityId).toBe('climate.living_room_ac');
    } finally {
      document.body.removeEventListener('hass-more-info', listen);
    }
  });

  it('keeps its anatomy out of reach: the same parts, its values a dash, its − and + still', async () => {
    for (const config of [AC, STUDY, BATHROOM]) {
      const live = await mount(config);
      const gone = await mount(config, house(OUT));
      // its alarm's row says nothing out of reach
      expect(rows(gone)).toEqual(rows(live).map((row) => (row === 'No alarm' ? '—' : row)));
      expect(values(gone).every((value) => value === '—' || value === '')).toBe(true);
      expect(text(root(gone).querySelector('.ap-figures__value'))).toBe('—');
      expect(halves(gone)).toHaveLength(halves(live).length);
      expect(halves(gone).every((half) => half.disabled)).toBe(true);
    }
  });

  it('is as tall as an appliance on a plug in every layout, by its config alone', () => {
    const hass = house();
    for (const variant of APPLIANCE_VARIANTS)
      for (const kind of ['air_conditioner', 'heater'] as const) {
        const config = { type: 'x', variant, kind };
        expect(applianceHeight(config), `${kind} ${variant}`).toBe(
          applianceHeight({ ...config, kind: 'appliance' }),
        );
        expect(FluvyApplianceCard.layoutHeight(config), `${kind} ${variant}`).toBe(
          applianceHeight(config),
        );
      }
    for (const variant of APPLIANCE_VARIANTS)
      expect(applianceHouseHeight({ type: 'x', variant, ...AC }, hass), variant).toBe(
        applianceHeight({ type: 'x', variant, kind: 'air_conditioner' }),
      );
  });
});

describe('the list of appliances, with an air conditioner and a heater', () => {
  it('says the room’s temperature at a row’s end and what it does under it; a tap opens the thermostat', async () => {
    const card = document.createElement('fluvy-appliances-card') as FluvyAppliancesCard & {
      updateComplete: Promise<boolean>;
    };
    card.setConfig({
      type: 'custom:fluvy-appliances-card',
      _now: AT,
      appliances: [AC, STUDY],
    } as LovelaceCardConfig);
    card.hass = house();
    (card as unknown as { width: number }).width = 360;
    document.body.append(card);
    await card.updateComplete;
    await card.updateComplete;
    const lines = [...(card.shadowRoot?.querySelectorAll('.fv-row') ?? [])].map(text);
    expect(lines).toEqual([
      expect.stringMatching(/Living room AC.*Cooling.*26\.5°/),
      expect.stringMatching(/Study heater.*Heating.*18\.6°/),
    ]);
  });
});
