// @vitest-environment happy-dom
import { afterAll, describe, expect, it } from 'vitest';
import type { HomeAssistant } from '@fluvy/core';
import {
  DEMO_ENERGY_SOURCES,
  DEMO_EXTRAS,
  DEMO_HEAT_PUMP_READINGS,
  DEMO_ROOMS,
  demoHass,
  type DemoEntity,
} from '@fluvy/demo-home';
import {
  hcDishwasher,
  houseOf,
  lgFridge,
  plugWasher,
  tuyaKettle,
} from '../appliance/fixtures/index.js';
// the cards register their heights with core: the strategy lays columns out with them
import { cardsDefined } from '../index.js';
import { editOf, partOf, pinned } from './edit.js';
import { generateWith } from './generate.js';
import { TEMPLATES, templateById } from './templates.js';
import type { Card, FluvyStrategyConfig, MoreHost, TemplateId, View } from './types.js';

// every card defined and what the index fetched as it started landed before this file's page goes
afterAll(() => cardsDefined());

const entity = (
  id: string,
  state: string,
  attributes: Record<string, unknown> = {},
  registry: Record<string, unknown> = {},
): DemoEntity => ({ id, state, attributes, registry });

/** The moment the appliances' fixtures are read at. */
const AT = Date.parse('2026-09-17T19:47:00Z');
/** The demo home's Energy dashboard with a forecast linked to its array: tomorrow's production has a card. */
const SOURCES: readonly Record<string, unknown>[] = DEMO_ENERGY_SOURCES.map((source) =>
  source['type'] === 'solar' ? { ...source, config_entry_solar_forecast: ['forecast'] } : source,
);
/** The demo home with one of everything the library has a card for, and what a test adds on top. */
const house = (more: readonly DemoEntity[] = [], sources = SOURCES) =>
  houseOf(
    [lgFridge(AT), hcDishwasher(AT), plugWasher(AT), tuyaKettle(AT)],
    AT,
    demoHass({
      more: [...DEMO_EXTRAS, ...DEMO_ROOMS, ...DEMO_HEAT_PUMP_READINGS, ...more],
      consumption: ['sensor.washing_machine_energy_today', 'sensor.dryer_energy_today'],
      sources,
    }) as unknown as Partial<HomeAssistant>,
  ) as never;

/** A template's dashboard on that house: its views, and each view as it was built (its parts). */
async function built(
  id: TemplateId,
  edit?: unknown,
  more: readonly DemoEntity[] = [],
  options: Partial<FluvyStrategyConfig> = {},
  sources = SOURCES,
) {
  const template = templateById(id);
  const hosts: MoreHost[] = [];
  const config = {
    type: template.type,
    ...options,
    ...(edit === undefined ? {} : { edit }),
  } as FluvyStrategyConfig;
  const { views } = await generateWith(
    template,
    config,
    house(more, sources),
    '/fluvy-test',
    hosts,
  );
  const view = (path: string) => views.find((v) => v.path === path)!;
  const cards = (path: string): Card[] => view(path).sections.flatMap((section) => section.cards);
  /** A view's cards in reading order, each by its part's id (the frame's greeting has none). */
  const laid = (path: string): string[] =>
    cards(path)
      .map((card) => partOf(card) ?? '')
      .filter(Boolean);
  const of = (path: string, part: string): Card[] =>
    cards(path).filter((card) => partOf(card) === part);
  const host = (path: string) => hosts.find((h) => h.path === path)!;
  /** The ids of a view's parts in the order they are read, drawn or not. */
  const ids = (path: string): string[] => host(path).parts.map((p) => p.id);
  return { views, hosts, view, cards, laid, of, host, ids };
}
const tabs = (views: readonly { path: string; subview?: boolean }[]): string[] =>
  views.filter((v) => !v.subview).map((v) => v.path);
const HEADING = 'custom:fluvy-heading-card';

describe('the automatic dashboards’ parts (#170)', () => {
  it('stand every card of every view of every template in a part, each id once in its view', async () => {
    for (const template of TEMPLATES) {
      const { views, hosts } = await built(template.id);
      expect(hosts.length).toBeGreaterThan(0);
      for (const host of hosts) {
        const view = views.find((v) => v.path === host.path);
        const ids = host.parts.map((p) => p.id);
        expect(new Set(ids).size, `${template.id}/${host.path}`).toBe(ids.length);
        // none is the head of another's: `lights:light.sofa` is a card of the list `lights`, never a part beside it
        for (const id of ids)
          expect(
            ids.filter((other) => other.startsWith(`${id}:`)),
            `${template.id}/${host.path}/${id}`,
          ).toEqual([]);
        // every card is a part's, but the greeting the frame opens a view with
        for (const card of view?.sections.flatMap((section) => section.cards) ?? [])
          expect(
            partOf(card) ?? (card.type === 'custom:fluvy-hello-card' ? 'frame' : undefined),
            `${template.id}/${host.path}: ${card.type}`,
          ).toBeDefined();
      }
    }
  });

  it('keep their ids for a house with one of everything (golden file)', async () => {
    const all: Record<string, Record<string, string[]>> = {};
    for (const template of TEMPLATES) {
      const { hosts, views } = await built(template.id);
      all[template.id] = Object.fromEntries(
        hosts
          .filter((host) => views.some((v) => v.path === host.path))
          .map((host) => [host.path, host.parts.filter((p) => p.cards.length).map((p) => p.id)]),
      );
    }
    expect(all).toMatchSnapshot();
  });

  it('move none of them when a device is added elsewhere', async () => {
    const before = await built('home');
    const after = await built('home', undefined, [
      entity('light.attic_lamp', 'on', { friendly_name: 'Attic lamp' }),
      entity('sensor.attic_temperature', '19', {
        friendly_name: 'Attic temperature',
        device_class: 'temperature',
        unit_of_measurement: '°C',
      }),
      entity('lock.side_door', 'locked', { friendly_name: 'Side door' }),
      entity('media_player.attic_speaker', 'idle', { friendly_name: 'Attic speaker' }),
    ]);
    for (const host of before.hosts) {
      const was = host.parts.map((p) => p.id);
      // a light in no room makes a group of its own: every part that was there is, in its order
      expect(
        after.ids(host.path).filter((id) => was.includes(id)),
        host.path,
      ).toEqual(was);
    }
    expect(after.ids('home')).toEqual(before.ids('home'));
  });

  it('never write an id into a card’s config', async () => {
    const plain = await built('home');
    const { views } = await built('home', { cards: { 'home/clock': { order: 0 } } });
    for (const card of views.flatMap((v) => v.sections.flatMap((section) => section.cards)))
      expect(Object.keys(card).filter((key) => /^(id|part)$/.test(key))).toEqual([]);
    // a dashboard nobody changed is the house's alone, card for card
    expect((await built('home', {})).views).toEqual(plain.views);
  });
});

describe('a dashboard’s `edit` (#170)', () => {
  it('hides a part, and a list with its heading and its "N more" row', async () => {
    const caps = { caps: { lights: 2 } } as const;
    const plain = await built('home', undefined, [], caps);
    expect(plain.laid('home')).toEqual(expect.arrayContaining(['flow', 'lights', 'clock']));
    expect(plain.views.some((v) => v.path === 'home-lights')).toBe(true);
    const { laid, views, ids } = await built(
      'home',
      { cards: { 'home/flow': { hidden: true }, 'home/lights': { hidden: true } } },
      [],
      caps,
    );
    expect(laid('home')).not.toContain('flow');
    expect(laid('home')).not.toContain('lights');
    expect(laid('home')).toContain('clock');
    // a hidden list opens no subview of every one, and keeps its place among the view's parts
    expect(views.some((v) => v.path === 'home-lights')).toBe(false);
    expect(ids('home')).toEqual(plain.ids('home'));
    // the same card on another view stays
    expect(laid('energy')).toContain('flow');
  });

  it('lays a person’s options over a card’s config, takes a key away with null and never changes its type', async () => {
    const { of } = await built('home', {
      cards: {
        'home/clock': { options: { variant: 'analog', weather: null, type: 'custom:other' } },
        'home/lights': { options: { size: 'compact' } },
      },
    });
    const [clock] = of('home', 'clock');
    expect(clock).toMatchObject({ type: 'custom:fluvy-clock-card', variant: 'analog' });
    expect('weather' in clock!).toBe(false);
    // a list's options are its cards': every tile, never the heading that rides with them
    const tiles = of('home', 'lights').filter((c) => c.type === 'custom:fluvy-tile-card');
    expect(tiles.length).toBeGreaterThan(1);
    for (const tile of tiles) expect(tile['size']).toBe('compact');
    const heading = of('home', 'lights').find((c) => c.type === 'custom:fluvy-heading-card');
    expect(heading).toBeDefined();
    expect(heading?.['size']).toBeUndefined();
  });

  it('gives one card of a list options of its own', async () => {
    const plain = await built('home');
    const id = String(
      plain.of('home', 'lights').find((c) => c.type === 'custom:fluvy-tile-card')?.['entity'],
    );
    const { of } = await built('home', {
      cards: { [`home/lights:${id}`]: { options: { name: 'Reading lamp', icon: 'mdi:lamp' } } },
    });
    const tiles = of('home', 'lights').filter((c) => c.type === 'custom:fluvy-tile-card');
    expect(tiles.find((c) => c['entity'] === id)).toMatchObject({
      name: 'Reading lamp',
      icon: 'mdi:lamp',
    });
    expect(tiles.filter((c) => c['name'] === 'Reading lamp')).toHaveLength(1);
  });

  it('drops, adds and orders a list’s entities before its cards are made', async () => {
    const plain = await built('home');
    const lights = plain.host('home').lists.get('lights')!;
    expect(lights.takes).toContain('switch');
    const [first, second, third] = lights.items as [string, string, string];
    const more = [
      entity('switch.desk_socket', 'on', { friendly_name: 'Desk socket' }),
      entity('camera.driveway_extra', 'idle', { friendly_name: 'Driveway' }),
    ];
    const { of, host } = await built(
      'home',
      {
        entities: {
          'home/lights': {
            drop: [first],
            // a switch fits a tile; a camera does not, and an entity the house has not is no one's
            add: ['switch.desk_socket', 'camera.driveway_extra', 'light.nowhere', second],
            order: [third, 'switch.desk_socket'],
          },
        },
      },
      more,
    );
    const shown = of('home', 'lights')
      .filter((c) => c.type === 'custom:fluvy-tile-card')
      .map((c) => c['entity']);
    expect(shown.slice(0, 2)).toEqual([third, 'switch.desk_socket']);
    expect(shown).not.toContain(first);
    expect(shown.filter((id) => id === second)).toHaveLength(1);
    // the heading counts the list as the person left it
    const heading = of('home', 'lights').find((c) => c.type === 'custom:fluvy-heading-card')!;
    const counted = heading['entities'] as string[];
    expect(counted).not.toContain(first);
    expect(counted).toContain('switch.desk_socket');
    expect(counted).not.toContain('camera.driveway_extra');
    expect(counted).not.toContain('light.nowhere');
    // the house's own list is what Customise offers
    expect(host('home').lists.get('lights')?.items).toContain(first);
  });

  it('thins out and orders a band’s appliances, which are devices', async () => {
    const plain = await built('home');
    const devices = plain.host('home').lists.get('large')!.items;
    expect(devices.length).toBeGreaterThan(1);
    const [first, second] = devices as [string, string];
    const { of } = await built('home', {
      entities: { 'home/large': { drop: [first], add: ['light.sofa'], order: [second] } },
    });
    const card = of('home', 'large').find((c) => c.type === 'custom:fluvy-appliances-card')!;
    const shown = (card['appliances'] as { device: string }[]).map((a) => a.device);
    expect(shown).not.toContain(first);
    expect(shown[0]).toBe(second);
    expect(shown).not.toContain('light.sofa');
  });

  it('puts a part first, last or on a place, the others round it in the house’s order', async () => {
    const plain = await built('home');
    const rooms = plain.laid('rooms');
    expect(rooms.length).toBeGreaterThan(3);
    const [a, b, c, ...rest] = rooms as [string, string, string, ...string[]];
    const { laid } = await built('home', {
      cards: { [`rooms/${c}`]: { order: 0 }, [`rooms/${a}`]: { order: -1 } },
    });
    expect(laid('rooms')).toEqual([c, b, ...rest, a]);
    const middle = await built('home', { cards: { [`rooms/${a}`]: { order: 2 } } });
    expect(middle.laid('rooms')).toEqual([b, c, a, ...rest]);
  });

  it('cuts a view’s columns again round a part that moved, each still filled', async () => {
    const plain = await built('home');
    // the scenes close the columns' feet as the house lays them
    expect(plain.laid('home').indexOf('scenes')).toBeGreaterThan(8);
    const { view, laid, host } = await built('home', { cards: { 'home/scenes': { order: 1 } } });
    const columns = view('home').sections.filter((section) => !section.column_span);
    expect(columns).toHaveLength(3);
    for (const column of columns) expect(column.cards.length).toBeGreaterThan(0);
    // read second: in the first column, under what leads it
    expect(laid('home').slice(0, 2)).toEqual(['attention', 'scenes']);
    // every card of the view is still there, once
    expect([...laid('home')].sort()).toEqual([...plain.laid('home')].sort());
    // the appliances' bands stay bands
    expect(view('home').sections.filter((section) => section.column_span)).toHaveLength(1);
    expect(host('home').flow?.sections).toHaveLength(3);
  });

  it('keeps a balanced view balanced where its lead changes', async () => {
    const plain = await built('home');
    expect(plain.laid('climate')[0]).toBe('thermostats');
    const { view, laid } = await built('home', { cards: { 'climate/weather': { order: 0 } } });
    expect(laid('climate')[0]).toBe('weather');
    const columns = view('climate').sections.filter((section) => !section.column_span);
    for (const column of columns) expect(column.cards.length).toBeGreaterThan(0);
    expect([...laid('climate')].sort()).toEqual([...plain.laid('climate')].sort());
  });

  it('moves a card of the wall into the column of the card it follows', async () => {
    const plain = await built('wall');
    const [left, right] = plain.view('wall').sections;
    expect(left!.cards.map((c) => partOf(c)).slice(0, 2)).toEqual(['hello', 'clock']);
    expect(right!.cards.map((c) => partOf(c))).toContain('people');
    const { view } = await built('wall', { cards: { 'wall/people': { order: 1 } } });
    const [first, second] = view('wall').sections;
    expect(first!.cards.map((c) => partOf(c)).slice(0, 3)).toEqual(['hello', 'people', 'clock']);
    expect(second!.cards.map((c) => partOf(c))).not.toContain('people');
    // first of all, it leads the column of the card it now stands before
    const lead = await built('wall', { cards: { 'wall/people': { order: 0 } } });
    expect(lead.view('wall').sections[0]!.cards.map((c) => partOf(c))[0]).toBe('people');
  });

  it('leaves the wall’s greeting out where the dashboard has it nowhere, for Customise to show again', async () => {
    const { view, host } = await built('wall', undefined, [], { greeting: 'hide' });
    const left = view('wall').sections[0]!.cards;
    expect(left.some((card) => card.type.includes('hello'))).toBe(false);
    expect(left.map((c) => partOf(c))[0]).toBe('clock');
    // the part starts hidden, its card kept for Customise to offer
    const hello = host('wall').parts.find((p) => p.id === 'hello');
    expect(hello?.cards).toEqual([]);
    expect(hello?.off?.map((card) => card.type)).toEqual(['custom:fluvy-hello-card']);
    // shown again there, it is back
    const shown = await built('wall', { cards: { 'wall/hello': { hidden: false } } }, [], {
      greeting: 'hide',
    });
    expect(shown.view('wall').sections[0]!.cards.map((c) => partOf(c))[0]).toBe('hello');
  });

  it('moves a band into the columns, and a card into a band', async () => {
    const plain = await built('home');
    expect(plain.laid('home').at(-1)).toBe('small');
    const up = await built('home', { cards: { 'home/large': { order: 1 } } });
    const columns = up.view('home').sections.filter((section) => !section.column_span);
    expect(columns[0]!.cards.map((c) => partOf(c)).slice(0, 4)).toEqual(
      ['frame', 'attention', 'large', 'large'].map((id) => (id === 'frame' ? undefined : id)),
    );
    const down = await built('home', { cards: { 'home/clock': { order: -1 } } });
    const band = down.view('home').sections.find((section) => section.column_span)!;
    expect(partOf(band.cards.at(-1)!)).toBe('clock');
  });

  it('hides and tunes what the range charts, each usage a part of its own under the period bar', async () => {
    const plain = await built('energy');
    expect(plain.ids('today')).toEqual([
      'period',
      'day_flow',
      'sankey',
      'score',
      'day_balance',
      'usage',
      'usage_water',
      'usage_gas',
    ]);
    expect(plain.of('today', 'period')[0]).toMatchObject({ variant: 'bar' });
    expect(plain.of('today', 'usage_water')[0]).toMatchObject({ kind: 'water' });
    const { of, view } = await built('energy', {
      cards: {
        'today/period': { options: { variant: 'stacked' } },
        'today/usage': { order: 2 },
        'today/usage_water': { hidden: true },
        'today/usage_gas': { options: { show_legend: false } },
      },
    });
    // the bar keeps the view's width and the picker every card follows, whatever a person makes of it
    expect(of('today', 'period')).toEqual([
      { ...plain.of('today', 'period')[0], variant: 'stacked' },
    ]);
    expect(view('today').sections[0]).toMatchObject({ column_span: 3 });
    expect(of('today', 'usage')).toEqual(plain.of('today', 'usage'));
    expect(of('today', 'usage_water')).toEqual([]);
    expect(of('today', 'usage_gas')).toEqual([
      { ...plain.of('today', 'usage_gas')[0], show_legend: false },
    ]);
    // the electricity's usage moved up after the day's flow: among the columns' cards still, the bar alone in its band
    const [band, ...columns] = view('today').sections;
    expect(band!.cards.map((card) => partOf(card))).toEqual(['period']);
    const read = columns.flatMap((section) => section.cards.map((card) => partOf(card) ?? ''));
    expect(read.filter(Boolean).sort()).toEqual(
      ['day_balance', 'day_flow', 'sankey', 'score', 'usage', 'usage_gas'].sort(),
    );
    expect(columns[0]!.cards.map((card) => partOf(card)).filter(Boolean)[0]).toBe('day_flow');
  });

  it('keeps tomorrow’s production under today’s, each hidden, tuned and moved alone', async () => {
    for (const [template, path] of [
      ['energy', 'production'],
      ['home', 'energy'],
    ] as const) {
      const plain = await built(template);
      const column = (cards: (path: string) => Card[], of: string): (string | undefined)[] =>
        cards(of).map((card) => partOf(card));
      const order = column(plain.cards, path);
      const at = order.indexOf('production');
      expect(order[at + 1], template).toBe('tomorrow');
      expect(plain.of(path, 'tomorrow')).toEqual([
        { ...plain.of(path, 'production')[0], day: 'tomorrow' },
      ]);
      // in one column: the pair is a block the columns never cut
      const together = plain
        .view(path)
        .sections.find((section) => section.cards.some((card) => partOf(card) === 'production'))!;
      expect(together.cards.map((card) => partOf(card))).toContain('tomorrow');

      const edited = await built(template, {
        cards: {
          [`${path}/production`]: { hidden: true },
          [`${path}/tomorrow`]: { options: { name: 'Next day' } },
          [`${path}/history`]: { options: { color: null } },
        },
      });
      expect(edited.of(path, 'production')).toEqual([]);
      // tomorrow's is built from the house's, never from what a person made of today's
      expect(edited.of(path, 'tomorrow')).toEqual([
        { ...plain.of(path, 'tomorrow')[0], name: 'Next day' },
      ]);
      expect(edited.of(path, 'history')[0]).not.toHaveProperty('color');
      expect(edited.ids(path)).toEqual(plain.ids(path));

      const moved = await built(template, { cards: { [`${path}/tomorrow`]: { order: -1 } } });
      expect(column(moved.cards, path).filter(Boolean).sort()).toEqual(
        order.filter(Boolean).sort(),
      );
      expect(moved.ids(path)).toEqual(plain.ids(path));
    }
    // a house whose Energy dashboard links no forecast has no card for tomorrow, and the part keeps its place
    const none = await built('energy', undefined, [], {}, DEMO_ENERGY_SOURCES);
    expect(none.of('production', 'tomorrow')).toEqual([]);
    expect(none.ids('production')).toEqual((await built('energy')).ids('production'));
  });

  it('reads every array on Production and the History bars, the arrays still the house’s', async () => {
    const second = entity('sensor.garage_roof_daily_yield', '3.2', {
      friendly_name: 'Garage roof daily yield',
      device_class: 'energy',
      state_class: 'total_increasing',
      unit_of_measurement: 'kWh',
    });
    const sources = [
      ...SOURCES,
      { type: 'solar', stat_energy_from: 'sensor.garage_roof_daily_yield' },
    ];
    const { of } = await built(
      'energy',
      { cards: { 'production/production': { options: { show_forecast: false } } } },
      [second],
      {},
      sources,
    );
    const [today] = of('production', 'production');
    expect(today).toMatchObject({ show_forecast: false });
    expect((today!['arrays'] as { entity: string }[]).map((array) => array.entity)).toEqual([
      'sensor.solar_inverter_daily_yield',
      'sensor.garage_roof_daily_yield',
    ]);
    expect(of('production', 'tomorrow')[0]).not.toHaveProperty('show_forecast');
    expect(of('production', 'history')[0]).toMatchObject({
      entities: ['sensor.solar_inverter_daily_yield', 'sensor.garage_roof_daily_yield'],
    });
  });

  it('keeps a meter’s kind where a utility imports it, however its list is left', async () => {
    const sources = [
      ...SOURCES.filter((source) => source['type'] !== 'gas'),
      { type: 'gas', stat_energy_from: 'utility:gas' },
    ];
    const plain = await built('energy', undefined, [], {}, sources);
    expect(plain.of('water', 'water')[0]!['meters']).toEqual([
      { entity: 'sensor.water_meter' },
      { entity: 'utility:gas', kind: 'gas' },
    ]);
    expect(plain.host('water').lists.get('water')).toMatchObject({
      items: ['sensor.water_meter', 'utility:gas'],
      takes: ['sensor'],
    });
    const { of } = await built(
      'energy',
      {
        entities: {
          'water/water': {
            order: ['utility:gas'],
            // a sensor is taken; a light is no meter, and a statistic the house does not read cannot be added
            add: ['sensor.gas_meter', 'light.sofa', 'utility:water'],
          },
        },
      },
      [],
      {},
      sources,
    );
    expect(of('water', 'water')[0]!['meters']).toEqual([
      { entity: 'utility:gas', kind: 'gas' },
      { entity: 'sensor.water_meter' },
      { entity: 'sensor.gas_meter' },
    ]);
  });

  it('tells two alike apart among what a list is left with', async () => {
    const twins = [
      entity(
        'light.hall_ceiling',
        'on',
        { friendly_name: 'Ceiling light' },
        { area_id: 'living_room' },
      ),
      entity(
        'light.study_ceiling',
        'on',
        { friendly_name: 'Ceiling light' },
        { area_id: 'kitchen' },
      ),
    ];
    const names = (cards: readonly Card[]): unknown[] =>
      cards.filter((card) => card['entity']).map((card) => card['name']);
    const plain = await built('home', undefined, twins, { caps: 'none' });
    const both = names(plain.of('home', 'lights')).filter(Boolean);
    expect(new Set(both).size).toBe(both.length);
    expect(both.length).toBeGreaterThanOrEqual(2);
    // one of the two dropped: the other is alone, and reads as its card names it
    const { of } = await built(
      'home',
      { entities: { 'home/lights': { drop: ['light.study_ceiling'] } } },
      twins,
      { caps: 'none' },
    );
    const left = of('home', 'lights').find((card) => card['entity'] === 'light.hall_ceiling');
    const before = plain
      .of('home', 'lights')
      .find((card) => card['entity'] === 'light.hall_ceiling');
    expect(left).toBeDefined();
    expect(left!['name']).not.toBe(before!['name']);
  });

  it('ignores an id the house does not have, and a malformed edit', async () => {
    const plain = await built('home');
    const odd = await built('home', {
      views: { 'room-gone': { hidden: true }, home: 5 },
      cards: { 'rooms/room:gone': { hidden: true }, 'home/nothing': { order: 0 } },
      entities: { 'home/nothing': { drop: ['light.x'] }, 'home/lights': 'all' },
    });
    expect(odd.views).toEqual(plain.views);
    for (const edit of [
      5,
      'reset',
      [],
      null,
      { cards: [] },
      { views: 'x' },
      { cards: { 'home/clock': { order: 'first', hidden: 'yes', options: [1] } } },
      { entities: { 'home/lights': { drop: 'light.sofa', add: 7, order: {} } } },
    ])
      expect((await built('home', edit)).views, JSON.stringify(edit)).toEqual(plain.views);
    expect(editOf({ cards: { a: { hidden: true }, b: 1 }, views: {}, other: 2 })).toEqual({
      cards: { a: { hidden: true } },
    });
  });

  it('hides and orders views, the first always kept', async () => {
    const plain = await built('home');
    expect(tabs(plain.views).slice(0, 3)).toEqual(['home', 'rooms', 'lights']);
    const { views } = await built('home', {
      views: {
        home: { hidden: true },
        lights: { hidden: true },
        energy: { order: 0 },
        rooms: { order: -1 },
      },
    });
    expect(tabs(views)[0]).toBe('energy');
    expect(tabs(views).at(-1)).toBe('rooms');
    expect(tabs(views)).toContain('home');
    expect(tabs(views)).not.toContain('lights');
    expect([...tabs(views), 'lights'].sort()).toEqual([...tabs(plain.views)].sort());
  });

  it('lays a person’s own cards after a view’s, each a part that can be moved', async () => {
    const note = { type: 'markdown', content: 'Bins on Tuesday' };
    const clock = { type: 'custom:fluvy-clock-card', variant: 'analog' };
    const added = await built('home', {
      views: { climate: { add: [note, 'x', { content: 'no type' }, clock] } },
    });
    // each by its place in the list: what is no card leaves the others their names
    expect(added.ids('climate').slice(-2)).toEqual(['own:0', 'own:3']);
    expect(added.of('climate', 'own:0')).toEqual([note]);
    expect(added.of('climate', 'own:3')).toEqual([clock]);
    const first = await built('home', {
      views: { climate: { add: [note] } },
      cards: { 'climate/own:0': { order: 0 } },
    });
    expect(first.laid('climate')[0]).toBe('own:0');
    // on a wall they close its last column
    const wall = await built('wall', { views: { wall: { add: [note] } } });
    expect(partOf(wall.view('wall').sections.at(-1)!.cards.at(-1)!)).toBe('own:0');
  });

  describe('a part of another view shown on a view as well (`also`, #188)', () => {
    /** Two scenes of the kitchen: its page has a Scenes card. */
    const cooking = [
      entity(
        'scene.kitchen_cooking',
        'unknown',
        { friendly_name: 'Cooking' },
        { area_id: 'kitchen' },
      ),
      entity(
        'scene.kitchen_dinner',
        'unknown',
        { friendly_name: 'Dinner' },
        { area_id: 'kitchen' },
      ),
    ];
    const KITCHEN = 'room-kitchen/scenes';
    const BEDROOM = 'room-bedroom/lights';

    it('lays it after the view’s own, its cards together, and leaves it where it was', async () => {
      const plain = await built('home', undefined, cooking);
      const scenes = plain.of('room-kitchen', 'scenes');
      const lights = plain.of('room-bedroom', 'lights');
      expect(scenes).toHaveLength(1);
      expect(lights.length).toBeGreaterThan(1);
      const note = { type: 'markdown', content: 'Bins on Tuesday' };
      const shown = await built(
        'home',
        { views: { home: { also: [KITCHEN, BEDROOM], add: [note] } } },
        cooking,
      );
      // parts of their own, after the house's and the person's own cards
      expect(shown.ids('home').slice(-3)).toEqual(['own:0', `also:${KITCHEN}`, `also:${BEDROOM}`]);
      expect(shown.of('home', `also:${KITCHEN}`)).toEqual(scenes);
      expect(shown.of('home', `also:${BEDROOM}`)).toEqual(lights);
      // the room's page shows them still, and every card of Home is where it was
      expect(shown.of('room-kitchen', 'scenes')).toEqual(scenes);
      expect(shown.laid('home').filter((id) => !/^(own|also):/.test(id))).toEqual(
        expect.arrayContaining(plain.laid('home')),
      );
      // a part's cards stand together: a heading never parts from its tiles across two columns
      const column = shown
        .view('home')
        .sections.find((section) => section.cards.some((c) => partOf(c) === `also:${BEDROOM}`))!;
      const taken = column.cards.map((c) => partOf(c));
      expect(taken.filter((id) => id === `also:${BEDROOM}`)).toHaveLength(lights.length);
      expect(taken.lastIndexOf(`also:${BEDROOM}`) - taken.indexOf(`also:${BEDROOM}`)).toBe(
        lights.length - 1,
      );
    });

    it('stays automatic: what the house adds to it arrives on both views, with the person’s options', async () => {
      const more = [
        ...cooking,
        entity(
          'scene.kitchen_cleaning',
          'unknown',
          { friendly_name: 'Cleaning' },
          { area_id: 'kitchen' },
        ),
      ];
      const { of } = await built(
        'home',
        {
          views: { home: { also: [KITCHEN] } },
          cards: { [KITCHEN]: { options: { title: 'Cook' } } },
        },
        more,
      );
      const [card] = of('home', `also:${KITCHEN}`);
      expect(card!['title']).toBe('Cook');
      expect(card!['scenes']).toHaveLength(3);
      expect(of('room-kitchen', 'scenes')).toEqual([card]);
      // options of its own where it was taken: over its own view's, and never on its own view
      const named = await built(
        'home',
        {
          views: { home: { also: [KITCHEN, BEDROOM] } },
          cards: {
            [KITCHEN]: { options: { title: 'Cook', columns: 3 } },
            [`home/also:${KITCHEN}`]: { options: { title: 'Kitchen', type: 'custom:other' } },
            [`home/also:${BEDROOM}`]: { options: { title: 'Upstairs' } },
          },
        },
        more,
      );
      expect(named.of('home', `also:${KITCHEN}`)[0]).toEqual({
        ...card,
        title: 'Kitchen',
        columns: 3,
      });
      expect(named.of('room-kitchen', 'scenes')[0]!['title']).toBe('Cook');
      // a list's own cards take them, the heading that rides with them does not
      const lights = named.of('home', `also:${BEDROOM}`);
      const [heading, ...own] = lights;
      expect(heading!['type']).toBe('custom:fluvy-heading-card');
      expect(heading!['title']).not.toBe('Upstairs');
      expect(own[0]!['title']).toBe('Upstairs');
      expect(named.of('room-bedroom', 'lights').some((c) => c['title'] === 'Upstairs')).toBe(false);
    });

    it('moves it: hidden on its own view, it shows where it was taken', async () => {
      const plain = await built('home', undefined, cooking);
      const moved = await built(
        'home',
        { views: { home: { also: [KITCHEN] } }, cards: { [KITCHEN]: { hidden: true } } },
        cooking,
      );
      expect(moved.of('room-kitchen', 'scenes')).toEqual([]);
      expect(moved.of('home', `also:${KITCHEN}`)).toEqual(plain.of('room-kitchen', 'scenes'));
      // the page of a view that is hidden gives its parts all the same
      const media = await built('home', {
        views: { media: { hidden: true }, home: { also: ['media/media'] } },
      });
      expect(media.views.some((v) => v.path === 'media')).toBe(false);
      expect(media.of('home', 'also:media/media').length).toBeGreaterThan(0);
    });

    it('takes its place among the view’s parts, first with one place', async () => {
      const { laid, view } = await built(
        'home',
        {
          views: { home: { also: [KITCHEN] } },
          cards: { [`home/also:${KITCHEN}`]: { order: 0 } },
        },
        cooking,
      );
      expect(laid('home')[0]).toBe(`also:${KITCHEN}`);
      // under the greeting, in the first column
      expect(partOf(view('home').sections[0]!.cards[1]!)).toBe(`also:${KITCHEN}`);
      // on a wall, whose columns are its own, it closes the last one
      const wall = await built('wall', { views: { wall: { also: [KITCHEN] } } }, cooking);
      expect(partOf(wall.view('wall').sections.at(-1)!.cards.at(-1)!)).toBe(`also:${KITCHEN}`);
    });

    it('opens a list’s "N more" from the view that shows it, and comes back there', async () => {
      const edit = { views: { home: { also: [BEDROOM] } } };
      // four lights in the bedroom, its list capped at one: three wait behind its "3 more" row
      const lamps = ['reading', 'wardrobe'].map((name) =>
        entity(`light.bedroom_${name}`, 'off', { friendly_name: name }, { area_id: 'bedroom' }),
      );
      const { of, views } = await built('home', edit, lamps, { caps: { lights: 1 } });
      const more = of('home', `also:${BEDROOM}`).find((card) => card['more_path']);
      expect(more!['more_path']).toBe('/fluvy-test/home-room-bedroom-lights');
      const subview = views.find((v) => v.path === 'home-room-bedroom-lights')!;
      expect(subview.back_path).toBe('/fluvy-test/home');
      expect(subview.subview).toBe(true);
      // the room's own list still opens its own, back to the room
      const own = of('room-bedroom', 'lights').find((card) => card['more_path']);
      expect(own!['more_path']).toBe('/fluvy-test/room-bedroom-lights');
      expect(views.find((v) => v.path === 'room-bedroom-lights')!.back_path).toBe(
        '/fluvy-test/room-bedroom',
      );
      // one subview a list taken, whatever else its view caps
      expect(views.filter((v) => v.path.startsWith('home-room-'))).toHaveLength(1);
    });

    it('ignores what the dashboard does not have: a room deleted, the view’s own, anything malformed', async () => {
      const plain = await built('home', undefined, cooking);
      for (const also of [
        ['room-gone/scenes'],
        ['room-kitchen/nothing', 'home/clock', 'scenes', '', 5, null, { id: KITCHEN }],
        KITCHEN,
        { 0: KITCHEN },
      ]) {
        const odd = await built('home', { views: { home: { also } } }, cooking);
        expect(odd.views, JSON.stringify(also)).toEqual(plain.views);
      }
      // each keeps its place among the view's parts: the others stay where their places put them
      const kept = await built(
        'home',
        { views: { home: { also: ['room-gone/scenes', KITCHEN] } } },
        cooking,
      );
      expect(kept.ids('home').slice(-2)).toEqual(['also:room-gone/scenes', `also:${KITCHEN}`]);
      expect(kept.host('home').parts.at(-2)!.cards).toEqual([]);
      // named twice, it is shown once
      const twice = await built('home', { views: { home: { also: [KITCHEN, KITCHEN] } } }, cooking);
      expect(twice.of('home', `also:${KITCHEN}`)).toHaveLength(1);
      // a view the dashboard's own options leave out is no view of it: nothing is taken from it, nor from the
      // rooms' pages once the Rooms view is left out (Customise lists none of their cards)
      for (const hide of [['media'], ['rooms']] as const) {
        const left = await built('home', undefined, cooking, { hide });
        const asked = await built(
          'home',
          { views: { home: { also: ['media/media', KITCHEN] } } },
          cooking,
          { hide },
        );
        const expected = hide[0] === 'media' ? [`also:${KITCHEN}`] : ['also:media/media'];
        expect(
          [...new Set(asked.laid('home').filter((id) => id.startsWith('also:')))],
          hide[0],
        ).toEqual(expected);
        expect(asked.views.map((v) => v.path)).toEqual(left.views.map((v) => v.path));
      }
    });
  });

  it('keeps the dashboard’s other options working beside it', async () => {
    const { views, cards } = await built(
      'home',
      { cards: { 'home/clock': { hidden: true } } },
      [],
      { hide: ['media'], tile_size: 'compact' },
    );
    expect(views.some((v) => v.path === 'media')).toBe(false);
    expect(cards('home').some((c) => c.type === 'custom:fluvy-clock-card')).toBe(false);
    const tiles = cards('home').filter((c) => c.type === 'custom:fluvy-tile-card');
    expect(tiles.length).toBeGreaterThan(0);
    expect(tiles.every((c) => c['size'] === 'compact')).toBe(true);
  });
});

describe('views named and made by the person (#331)', () => {
  /** The headings that lead a view back to another: their words, by the path they lead to. */
  const backs = (views: readonly View[], to: string): string[] =>
    views
      .filter((view) => view.subview)
      .flatMap((view) => view.sections.flatMap((section) => section.cards))
      .filter((card) => card.type === HEADING && card['path'] === `/fluvy-test/${to}`)
      .map((card) => String(card['title']));
  const chips = (view: View): { label: string; icon: string; path: string }[] =>
    (view.sections[0]?.cards.find((card) => card.type === 'custom:fluvy-chips-card')?.['chips'] ??
      []) as { label: string; icon: string; path: string }[];

  it('names a tab in the person’s words and icon, its path and its cards kept', async () => {
    const plain = await built('home', undefined, [], { greeting_tabs: 'show' });
    const named = await built(
      'home',
      {
        views: {
          sensors: { title: '  Car ', icon: 'mdi:car-electric' },
          rooms: { title: 'Spaces' },
        },
      },
      [],
      { greeting_tabs: 'show' },
    );
    const car = named.view('sensors');
    expect([car.title, car.icon, car.path]).toEqual(['Car', 'mdi:car-electric', 'sensors']);
    expect(named.view('rooms').icon).toBe(plain.view('rooms').icon);
    expect(car.sections.slice(1)).toEqual(plain.view('sensors').sections.slice(1));
    expect(named.views.map((v) => v.path)).toEqual(plain.views.map((v) => v.path));
    // the greeting's chips say it on every view
    expect(chips(named.view('home')).find((chip) => chip.path.endsWith('/sensors'))).toEqual({
      label: 'Car',
      icon: 'mdi:car-electric',
      path: '/fluvy-test/sensors',
    });
    // a room's way back names the tab it goes back to as the person named it; untouched, as the house does
    expect(backs(plain.views, 'rooms').length).toBeGreaterThan(0);
    expect(new Set(backs(plain.views, 'rooms'))).toEqual(new Set(['All rooms']));
    expect(new Set(backs(named.views, 'rooms'))).toEqual(new Set(['Spaces']));
    // what a list opens from the tab is named after it on its way back
    const home = await built('home', { views: { home: { title: 'House' } } }, [], { caps: 2 });
    const from = (views: readonly View[]) =>
      views.filter(
        (v) => v.subview && v.back_path === '/fluvy-test/home' && v.path !== 'appliances',
      );
    expect(from(home.views).length).toBeGreaterThan(0);
    for (const view of from(home.views))
      expect(view.sections.flatMap((s) => s.cards).find((c) => c.type === HEADING)?.['title']).toBe(
        'House',
      );
  });

  it('keeps the house’s words where the name or the icon is no such thing', async () => {
    const plain = await built('home');
    for (const sensors of [
      { title: '   ' },
      { title: ['Car'] },
      { title: true },
      { icon: 'car' },
      { icon: 'https://example.com/car.png' },
      { icon: 'mdi:car electric' },
    ])
      expect((await built('home', { views: { sensors } })).views, JSON.stringify(sensors)).toEqual(
        plain.views,
      );
    expect(
      editOf({
        views: { sensors: { title: ' Car ', icon: 'car', hidden: true }, home: { icon: 3 } },
      }),
    ).toEqual({ views: { sensors: { title: 'Car', hidden: true }, home: {} } });
    // a figure YAML reads as a number is a name all the same
    const year = await built('home', {
      views: { sensors: { title: 2024 }, 'own-2024': { title: 2024 } },
    });
    expect([year.view('sensors').title, year.view('own-2024').title]).toEqual(['2024', '2024']);
  });

  it('builds a view of the person’s own after the tabs, with what they added to it', async () => {
    const note = { type: 'markdown', content: 'Charge to 80 % on weekdays' };
    const plain = await built('home');
    const { view, views, laid, of, ids } = await built('home', {
      views: {
        'own-garage': { title: 'Garage', icon: 'mdi:garage', add: [note], also: ['home/clock'] },
        'own-empty': { title: 'Shed' },
        // no name: none; no `own-`: a view the house may have one day, none either
        'own-untitled': { add: [note] },
        garage: { title: 'Garage' },
      },
    });
    expect(tabs(views)).toEqual([...tabs(plain.views), 'own-garage', 'own-empty']);
    const garage = view('own-garage');
    expect([garage.title, garage.icon, garage.max_columns]).toEqual(['Garage', 'mdi:garage', 3]);
    expect(laid('own-garage')).toEqual(['own:0', 'also:home/clock']);
    expect(ids('own-garage')).toEqual(['own:0', 'also:home/clock']);
    expect(of('own-garage', 'own:0')).toEqual([note]);
    expect(of('own-garage', 'also:home/clock')[0]?.type).toBe('custom:fluvy-clock-card');
    // framed as the others: the greeting over its first column, the template's columns
    expect(garage.sections[0]?.cards[0]?.type).toBe('custom:fluvy-hello-card');
    expect(garage.sections).toHaveLength(3);
    // one with nothing yet still stands, with its icon where it was given none
    const shed = view('own-empty');
    expect([shed.icon, shed.sections.flatMap((s) => s.cards).map((c) => c.type)]).toEqual([
      'fluvy:grid',
      ['custom:fluvy-hello-card'],
    ]);
  });

  it('places and hides a view of the person’s own as any tab, the greeting on it where it leads', async () => {
    const own = { title: 'Garage', add: [{ type: 'markdown', content: 'Tyres' }] };
    const first = await built('home', { views: { 'own-garage': { ...own, order: 0 } } }, [], {
      greeting: 'first',
    });
    expect(tabs(first.views)[0]).toBe('own-garage');
    expect(first.host('own-garage').lead).toBe(76);
    const hidden = await built('home', { views: { 'own-garage': { ...own, hidden: true } } });
    expect(tabs(hidden.views)).not.toContain('own-garage');
    // a wall has no tabs to stand it among: none, whatever its YAML says
    const plainWall = await built('wall');
    const wall = await built('wall', { views: { 'own-garage': own } });
    expect(wall.views.map((v) => v.path)).toEqual(plainWall.views.map((v) => v.path));
    expect(wall.views.some((v) => v.path === 'own-garage')).toBe(false);
  });
});

describe('the greeting on the first view alone (discussion #208)', () => {
  /** The views that carry the greeting's height over their first column, each by its path. */
  const leads = async (options: Partial<FluvyStrategyConfig>, edit?: unknown) =>
    (await built('home', edit, [], options)).hosts
      .filter((host) => host.lead !== undefined)
      .map((host) => [host.path, host.lead]);

  it('is counted over that view’s first column, and over no other’s: every view’s header is the tabs’ alone', async () => {
    // on every view, or on none: the header every view shares says it, or says nothing
    expect(await leads({})).toEqual([]);
    expect(await leads({ greeting: 'hide' })).toEqual([]);
    expect(await leads({ greeting: 'first' })).toEqual([['home', 76]]);
  });

  it('stands on the tab a person put first, its height with it', async () => {
    const moved = { views: { lights: { order: 0 } } };
    expect(await leads({ greeting: 'first' }, moved)).toEqual([['lights', 76]]);
    const { views } = await built('home', moved, [], { greeting: 'first' });
    expect(tabs(views)[0]).toBe('lights');
    expect(
      views
        .filter((view) => view.sections.some((s) => s.cards.some((c) => c.type.includes('hello'))))
        .map((view) => view.path),
    ).toEqual(['lights']);
  });

  it('moves, its height with it, to the tab that stands first where the one put first holds nothing', async () => {
    // the media tab put first, its players left out of the dashboard: it holds nothing, and Home stands first
    const players = Object.keys((house() as HomeAssistant).states).filter((id) =>
      id.startsWith('media_player.'),
    );
    const moved = { views: { media: { order: 0 } } };
    const options = { greeting: 'first', exclude: players } as const;
    const { views, hosts } = await built('home', moved, [], options);
    expect(tabs(views)[0]).toBe('home');
    expect(tabs(views)).not.toContain('media');
    // of the tabs drawn, Home alone has the greeting's height over its first column
    expect(
      hosts
        .filter((host) => host.lead !== undefined && tabs(views).includes(host.path))
        .map((host) => [host.path, host.lead]),
    ).toEqual([['home', 76]]);
    expect(
      views
        .filter((view) => view.sections.some((s) => s.cards.some((c) => c.type.includes('hello'))))
        .map((view) => view.path),
    ).toEqual(['home']);
  });
});

describe('pinned', () => {
  const order =
    (pins: Record<string, number>) =>
    (item: string): unknown =>
      pins[item];
  const items = ['a', 'b', 'c', 'd', 'e'];

  it('leaves a list nobody ordered as it is', () => {
    expect(pinned(items, order({}))).toEqual(items);
  });

  it('counts from the first, and from the last when negative', () => {
    expect(pinned(items, order({ e: 0 }))).toEqual(['e', 'a', 'b', 'c', 'd']);
    expect(pinned(items, order({ a: -1 }))).toEqual(['b', 'c', 'd', 'e', 'a']);
    expect(pinned(items, order({ a: 2 }))).toEqual(['b', 'c', 'a', 'd', 'e']);
    expect(pinned(items, order({ a: -2, e: 1 }))).toEqual(['b', 'e', 'c', 'a', 'd']);
  });

  it('keeps a place past either end inside the list, and two on one place side by side', () => {
    expect(pinned(items, order({ a: 99 }))).toEqual(['b', 'c', 'd', 'e', 'a']);
    expect(pinned(items, order({ e: -99 }))).toEqual(['e', 'a', 'b', 'c', 'd']);
    expect(pinned(items, order({ d: 1, e: 1 }))).toEqual(['a', 'd', 'e', 'b', 'c']);
    expect(pinned(items, order({ a: 0, b: 1, c: 2, d: 3, e: 4 }))).toEqual(items);
    expect(pinned(['a'], (item) => (item === 'a' ? 1.5 : undefined))).toEqual(['a']);
  });
});
