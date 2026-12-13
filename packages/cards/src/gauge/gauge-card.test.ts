// @vitest-environment happy-dom
import { ensureLanguage, type HaFormSchemaItem, type HomeAssistant } from '@fluvy/core';
import { describe, expect, it, vi } from 'vitest';
import { cardsDefined } from '../index.js';
import { TextRuler } from '../shared/fit.js';
import { shownFields } from '../shared/fixtures/editor.js';
import { visibleFields } from '../shared/form.js';
import {
  FluvyGaugeCard,
  GAUGE_VARIANTS,
  gaugeLabel,
  statsOf,
  widestFigure,
  type GaugeCardConfig,
  type GaugeVariant,
} from './gauge-card.js';
import * as gaugeEditor from './gauge-editor.js';

await cardsDefined();

/** A house with one power sensor reading 2 308 W (or `state`), its registry precision when given. */
const house = (precision?: number, state = '2308'): HomeAssistant =>
  ({
    language: 'en',
    locale: { language: 'en', number_format: 'language', time_format: '24' },
    states: {
      'sensor.grid': {
        entity_id: 'sensor.grid',
        state,
        attributes: { unit_of_measurement: 'W', device_class: 'power', friendly_name: 'Grid' },
        last_changed: '',
        last_updated: '',
      },
    },
    entities: precision === undefined ? {} : { 'sensor.grid': { display_precision: precision } },
    devices: {},
    areas: {},
    localize: (key: string) => key,
    formatEntityState: (s: { state: string }) => s.state,
    callWS: async () => ({}),
  }) as unknown as HomeAssistant;

type CardElement = FluvyGaugeCard & { updateComplete: Promise<boolean> };

async function mount(config: Partial<GaugeCardConfig>, hass: HomeAssistant): Promise<CardElement> {
  const card = document.createElement('fluvy-gauge-card') as CardElement;
  // the bar: its figure is a readout (the ring's is the dial's own)
  card.setConfig({
    type: 'custom:fluvy-gauge-card',
    entity: 'sensor.grid',
    variant: 'bar',
    max: 5000,
    ...config,
  });
  card.hass = hass;
  document.body.append(card);
  await card.updateComplete;
  return card;
}

/** The figure over the bar: its number and its unit, as one run. */
const figure = (card: CardElement): string =>
  card.shadowRoot?.querySelector('.so-top .fv-readout__value')?.textContent?.replace(/\s+/g, '') ??
  '';

describe('the gauge’s unit and decimals (issue #69)', () => {
  it('reads in the unit the set asks for by default, the sensor’s precision in the sensor’s own unit', async () => {
    // 2 308 W under a 5 000 W ceiling: kilowatts, one decimal
    expect(figure(await mount({}, house()))).toBe('2.3kW');
    // a set under a kilowatt keeps watts, where the registry's precision is the sensor's own
    expect(figure(await mount({ max: 500 }, house(1, '450')))).toBe('450.0W');
  });

  it('reads in the unit asked, where it is of the sensor’s class, at the decimals asked', async () => {
    expect(figure(await mount({ unit: 'W' }, house()))).toBe('2,308W');
    expect(figure(await mount({ unit: 'kW', decimals: 2 }, house()))).toBe('2.31kW');
    expect(figure(await mount({ decimals: 0 }, house()))).toBe('2kW');
    // a unit of another class, or the editor's automatic one, is not asked
    expect(figure(await mount({ unit: 'kWh' }, house()))).toBe('2.3kW');
    expect(figure(await mount({ unit: 'auto', decimals: 'auto' as never }, house()))).toBe('2.3kW');
  });

  it('keeps its height whatever the figures ask', () => {
    for (const variant of ['ring', 'bar', 'signed'] as const)
      expect(FluvyGaugeCard.layoutHeight({ type: '', variant, unit: 'W', decimals: 0 })).toBe(
        FluvyGaugeCard.layoutHeight({ type: '', variant }),
      );
  });
});

describe('the ring’s gauge styles', () => {
  const ring = (gauge?: GaugeCardConfig['gauge']) =>
    mount({ variant: 'ring', ...(gauge ? { gauge } : {}) }, house());

  it('draws its ticks as 1.10 did while the house keeps its factory gauge: the dial in gauge mode, its own', async () => {
    const card = await ring();
    const dial = card.shadowRoot!.querySelector('.so-gauge > fluvy-dial');
    expect(dial?.hasAttribute('gauge')).toBe(true);
    expect((dial as unknown as { radius: number }).radius).toBe(96);
    expect(card.shadowRoot!.querySelector('.fc-gauge')).toBeNull();
  });

  it('draws the small dial in half a section, inside its column: a tile’s ticks, 4 of air, R 44 at most', async () => {
    const card = await ring();
    const dial = (): HTMLElement & { radius: number; tick: number; air: number } =>
      card.shadowRoot!.querySelector('.so-gauge > fluvy-dial')!;
    for (const [columns, radius, tick, air] of [
      [152, 44, 8, 4],
      [172, 44, 8, 4],
      [192, 52, 12, 12],
      [360, 96, 12, 12],
    ] as const) {
      (card as unknown as { width: number }).width = columns;
      await card.updateComplete;
      expect([dial().radius, dial().tick, dial().air], `${columns}`).toEqual([radius, tick, air]);
      // its box, twice its radius, ticks and air on the 4 grid, within the card's 40 of padding
      expect(Math.ceil((radius + tick + air) / 4) * 8, `${columns}`).toBeLessThanOrEqual(
        columns - 40,
      );
    }
  });

  it('draws the thermostat’s dial read, and a ring with its knob, in the dial’s room', async () => {
    const dial = await ring('dial');
    const read = dial.shadowRoot!.querySelector('.so-gauge fluvy-dial');
    expect(read?.hasAttribute('readonly')).toBe(true);
    expect(read?.hasAttribute('gauge')).toBe(false);
    const root = (await ring('ring')).shadowRoot!;
    expect(root.querySelector('.fc-ring__lit')).not.toBeNull();
    expect(root.querySelector('.fc-gauge .fv-knob')).not.toBeNull();
    // the dial's room: its box wide, as tall as it is down to its range's labels, the ring as tall as it
    const room = root.querySelector('.so-gauge > div') as HTMLElement;
    expect([room.style.width, room.style.height]).toEqual(['240px', '224px']);
    expect((root.querySelector('.fc-gauge') as HTMLElement).style.height).toBe('224px');
  });

  it('offers the ring its three styles and the moving ones, and the bar and the signed ring none', () => {
    const field = shownFields(gaugeEditor.getConfigForm().schema).find(
      (item) => item.name === 'gauge',
    ) as HaFormSchemaItem | undefined;
    const options = (field?.selector as { select: { options: { value: string }[] } }).select
      .options;
    expect(options.map((o) => o.value)).toEqual([
      'ticks',
      'dial',
      'ring',
      'liquid',
      'thermo',
      'tank',
      'battery',
      'pulse',
      'air',
      'sun',
    ]);
    expect(field?.when?.({})).toBe(true);
    expect(field?.when?.({ variant: 'bar' })).toBe(false);
    expect(field?.when?.({ variant: 'signed' })).toBe(false);
  });
});

describe('the ring’s moving gauges', () => {
  it('draws one that reads the sensor in the dial’s room, in its own tone where the card names none', async () => {
    const root = (await mount({ variant: 'ring', gauge: 'pulse' }, house())).shadowRoot!;
    const scene = root.querySelector('.so-gauge .fc-pulse') as HTMLElement;
    // the column's width (the card's 360 less its padding), the dial's height down to its range
    expect([scene.style.width, scene.style.height]).toEqual(['320px', '224px']);
    expect(scene.classList.contains('fv-tone--accent')).toBe(true);
    expect(root.querySelector('.fc-reading b')?.textContent).toBe('2.3');
  });

  it('draws one that does not read it as its ticks: the sky is for a temperature', async () => {
    const root = (await mount({ variant: 'ring', gauge: 'thermo' }, house())).shadowRoot!;
    expect(root.querySelector('.fc-scene')).toBeNull();
    expect(root.querySelector('.so-gauge > fluvy-dial')?.hasAttribute('gauge')).toBe(true);
  });

  it('lays its window’s row one a row in a half card, live or out of reach: the figures never set its height', async () => {
    const columns = async (state: string, width: number): Promise<string | undefined> => {
      const card = await mount({ variant: 'ring', gauge: 'pulse' }, house(undefined, state));
      (card as unknown as { width: number }).width = width;
      await card.updateComplete;
      return card.shadowRoot!.querySelector<HTMLElement>('.so-cols')?.style.gridTemplateColumns;
    };
    for (const state of ['2308', 'unavailable'])
      expect([await columns(state, 152), await columns(state, 172)]).toEqual([
        'repeat(1, minmax(0, 1fr))',
        'repeat(1, minmax(0, 1fr))',
      ]);
  });

  it('rests on its first frame where the card says so', async () => {
    const root = (await mount({ variant: 'ring', gauge: 'sun', animate: false }, house()))
      .shadowRoot!;
    expect(root.querySelector('.fc-sun')?.classList.contains('is-still')).toBe(true);
  });

  it('offers the ring the gauges that read the sensor, and motion only beside one of them', () => {
    const hass = house();
    const config = { type: 'custom:fluvy-gauge-card', entity: 'sensor.grid' };
    const gauges = gaugeEditor.choices(config, hass)['gauge']?.map((o) => o.value);
    expect(gauges).toEqual(['ticks', 'dial', 'ring', 'pulse', 'sun']);
    const animate = shownFields(gaugeEditor.getConfigForm().schema).find(
      (item) => item.name === 'animate',
    );
    expect(animate?.when?.({ ...config, gauge: 'pulse' }, hass)).toBe(true);
    expect(animate?.when?.({ ...config, gauge: 'thermo' }, hass)).toBe(false);
    expect(animate?.when?.({ ...config, gauge: 'ring' }, hass)).toBe(false);
    expect(gaugeEditor.defaults({ ...config, gauge: 'thermo' }, hass)['gauge']).toBe('ticks');
  });
});

describe('the window’s row and the signed ring, laid out by what the card can write', () => {
  /** A stand-in for the card's ruler: a label's letters at 7, a figure's with its unit at 11 at s and 9 at xs, any other 8. */
  const pace = (cls: string): number =>
    cls.includes('fv-readout__label')
      ? 7
      : cls.includes('fv-readout--xs')
        ? 9
        : cls.includes('fv-readout--s')
          ? 11
          : 8;
  const now = Date.now() / 1000;
  /** A day of readings swaying a tenth about `value`, as the recorder gives it. */
  const day = (value: number) =>
    Array.from({ length: 49 }, (_unused, i) => ({
      s: String(Math.round(value * (1 + 0.1 * Math.sin(i / 5)) * 100) / 100),
      lu: now - (48 - i) * 1800,
    }));
  /** A house in `language` with a sensor at each of `values` (its day recorded), and one out of reach, unrecorded. */
  const readings = (
    language: string,
    prefix: string,
    attributes: Readonly<Record<string, string>>,
    values: readonly number[],
  ): HomeAssistant => {
    const seeds: [string, string][] = [
      ...values.map((v): [string, string] => [`sensor.${prefix}_${v}`, String(v)]),
      [`sensor.${prefix}_away`, 'unavailable'],
    ];
    return {
      language,
      locale: { language, number_format: 'language', time_format: '24' },
      states: Object.fromEntries(
        seeds.map(([id, state]) => [
          id,
          { entity_id: id, state, attributes, last_changed: '', last_updated: '' },
        ]),
      ),
      entities: {},
      devices: {},
      areas: {},
      localize: (key: string) => key,
      formatEntityState: (s: { state: string }) => s.state,
      callWS: async ({ entity_ids: [id = ''] }: { entity_ids: string[] }) => {
        const value = values.find((v) => `sensor.${prefix}_${v}` === id);
        return value === undefined ? {} : { [id]: day(value) };
      },
    } as unknown as HomeAssistant;
  };
  /**
   * What sets the card's height, its range left to the window: its row's columns and readouts' size, and a signed
   * ring's height.
   */
  const layout = async (
    hass: HomeAssistant,
    entity: string,
    variant: GaugeVariant,
    width: number,
  ): Promise<string> => {
    const card = document.createElement('fluvy-gauge-card') as CardElement;
    card.setConfig({ type: 'custom:fluvy-gauge-card', entity, variant });
    card.hass = hass;
    document.body.append(card);
    await card.updateComplete;
    (card as unknown as { width: number }).width = width;
    await new Promise((done) => setTimeout(done, 0)); // the window answers
    await card.updateComplete;
    const root = card.shadowRoot!;
    const row = root.querySelector<HTMLElement>('.so-cols')!;
    const sizes = new Set([...row.querySelectorAll('.fv-readout')].map((r) => r.className));
    const ring = root.querySelector<HTMLElement>('.en-gauge')?.style.height ?? '';
    card.remove();
    return [row.style.gridTemplateColumns, row.className, ...sizes, ring].join(' · ');
  };

  it('is one at any value and out of reach, from the full card’s floor to a phone, in every language', async () => {
    await Promise.all((['de', 'pt-PT', 'ja'] as const).map((code) => ensureLanguage(code)));
    const ruler = vi
      .spyOn(TextRuler.prototype, 'width')
      .mockImplementation(
        (cls: string, text: string, _unit?: string, unit = '') =>
          (text.length + (unit ? unit.length + 1 : 0)) * pace(cls),
      );
    try {
      const sensors = [
        ['wind', { unit_of_measurement: 'km/h', device_class: 'wind_speed' }, [4, 18, 46]],
        ['charge', { unit_of_measurement: '%', device_class: 'battery' }, [0, 50, 100]],
      ] as const;
      const differ: string[] = [];
      for (const [prefix, attributes, values] of sensors)
        for (const language of ['en', 'de', 'pt', 'ja'])
          for (const variant of GAUGE_VARIANTS)
            for (const width of [211, 266, 328, 360]) {
              const hass = readings(language, prefix, attributes, values);
              const ids = [...values.map((v) => `sensor.${prefix}_${v}`), `sensor.${prefix}_away`];
              const layouts = new Set<string>();
              for (const id of ids) layouts.add(await layout(hass, id, variant, width));
              if (layouts.size > 1)
                differ.push(
                  `${prefix} ${language} ${variant} @${width}: ${[...layouts].join(' | ')}`,
                );
            }
      expect(differ).toEqual([]);
    } finally {
      ruler.mockRestore();
    }
  }, 60_000);

  it('lays a unit past a thousand out for what it reaches, where the card names no top: its row holds 98,000 lx', async () => {
    const ruler = vi
      .spyOn(TextRuler.prototype, 'width')
      .mockImplementation(
        (cls: string, text: string, _unit?: string, unit = '') =>
          (text.length + (unit ? unit.length + 1 : 0)) * pace(cls),
      );
    try {
      const sensors = [
        ['daylight', { unit_of_measurement: 'lx', device_class: 'illuminance' }, [0, 12500, 98000]],
        ['pressure', { unit_of_measurement: 'hPa' }, [987, 1013, 1041]],
      ] as const;
      for (const [prefix, attributes, values] of sensors)
        for (const width of [211, 266, 328, 360]) {
          const hass = readings('en', prefix, attributes, values);
          const card = document.createElement('fluvy-gauge-card') as CardElement;
          card.setConfig({
            type: 'custom:fluvy-gauge-card',
            entity: `sensor.${prefix}_${values[2]}`,
          });
          card.hass = hass;
          document.body.append(card);
          await card.updateComplete;
          (card as unknown as { width: number }).width = width;
          await new Promise((done) => setTimeout(done, 0)); // the window answers
          await card.updateComplete;
          const row = card.shadowRoot!.querySelector<HTMLElement>('.so-cols')!;
          const columns = /repeat\((\d+)/.exec(row.style.gridTemplateColumns)?.[1];
          const room = (width - 8 * (Number(columns) - 1)) / Number(columns);
          for (const readout of row.querySelectorAll('.fv-readout')) {
            const value = readout.querySelector('.fv-readout__value')!;
            const unit = value.querySelector('.fv-unit')?.textContent ?? '';
            const figure = (value.textContent ?? '').replace(unit, '').trim();
            const drawn = (figure.length + unit.length + 1) * pace(readout.className);
            expect(drawn, `${prefix} @${width}: ${figure} ${unit}`).toBeLessThanOrEqual(room);
          }
          card.remove();
        }
    } finally {
      ruler.mockRestore();
    }
  });

  it('writes its widest figure by the figures’ rule: three and a separator, or the decimals fixed and a range’s whole figures', () => {
    const hass = house();
    expect(widestFigure(hass, undefined, 3, false)).toBe('88.8');
    expect(widestFigure(hass, undefined, 4, false)).toBe('8,888');
    expect(widestFigure(hass, 1, 3, true)).toBe('−888.8');
    expect(widestFigure(hass, 0, 2, false)).toBe('88');
  });
});

describe('the window’s row as the card asks it (issue #83)', () => {
  const labels = (card: CardElement): string[] =>
    [...card.shadowRoot!.querySelectorAll('.so-cols .fv-readout__label')].map(
      (label) => label.textContent?.trim() ?? '',
    );

  it('lists the figures asked, in their order, each once; none where the row is off or the list is empty', () => {
    expect(statsOf({ type: '' })).toEqual(['min', 'max', 'average']);
    expect(statsOf({ type: '', stats: ['average', 'max', 'average'] })).toEqual(['average', 'max']);
    expect(statsOf({ type: '', stats: ['median' as never, 'min'] })).toEqual(['min']);
    expect(statsOf({ type: '', stats: [] })).toEqual([]);
    expect(statsOf({ type: '', show_stats: false, stats: ['max'] })).toEqual([]);
  });

  it('draws the figures asked, in their order, and no row at all where none is', async () => {
    for (const variant of GAUGE_VARIANTS) {
      expect(labels(await mount({ variant, stats: ['max', 'average'] }, house()))).toEqual([
        'Max',
        'Average',
      ]);
      const bare = await mount({ variant, show_stats: false }, house());
      expect(bare.shadowRoot!.querySelector('.so-cols')).toBeNull();
    }
  });

  it('declares the row’s 60 less where it draws none, and its height with any figures it draws', () => {
    for (const variant of GAUGE_VARIANTS) {
      const full = FluvyGaugeCard.layoutHeight({ type: '', variant });
      expect(FluvyGaugeCard.layoutHeight({ type: '', variant, show_stats: false })).toBe(full - 60);
      expect(FluvyGaugeCard.layoutHeight({ type: '', variant, stats: [] })).toBe(full - 60);
      expect(FluvyGaugeCard.layoutHeight({ type: '', variant, stats: ['max'] })).toBe(full);
    }
  });

  it('offers the figures while the row is shown', () => {
    const offers = (data: Record<string, unknown>) =>
      JSON.stringify(visibleFields(gaugeEditor.getConfigForm().schema, data)).includes('"stats"');
    expect(offers({ entity: 'sensor.grid' })).toBe(true);
    expect(offers({ entity: 'sensor.grid', show_stats: false })).toBe(false);
    expect(gaugeEditor.keys).toEqual(expect.arrayContaining(['show_stats', 'stats']));
  });
});

describe('its line and its badge: words, an entity or a template (Discussion #156)', () => {
  /** One `render_template` subscription: the template, where to answer, whether the card let it go. */
  interface Open {
    readonly message: Record<string, unknown>;
    readonly answer: (event: unknown) => void;
    released: boolean;
  }
  /** The house with the reporter's stored energy, written with its unit, and a socket that answers when told to. */
  function battery(): { hass: HomeAssistant; open: Open[] } {
    const open: Open[] = [];
    const base = house();
    const hass = {
      ...base,
      states: {
        ...base.states,
        'sensor.battery_energy': {
          entity_id: 'sensor.battery_energy',
          state: '7.4',
          attributes: { unit_of_measurement: 'kWh', device_class: 'energy_storage' },
          last_changed: '',
          last_updated: '',
        },
      },
      formatEntityState: (s: { state: string; attributes: Record<string, unknown> }) =>
        `${s.state} ${String(s.attributes['unit_of_measurement'] ?? '')}`.trim(),
      user: { id: 'u1', name: 'Marta', is_admin: false },
      connection: {
        subscribeMessage: (
          callback: (event: unknown) => void,
          message: Record<string, unknown>,
        ) => {
          const entry: Open = { message, answer: callback, released: false };
          open.push(entry);
          return Promise.resolve(() => {
            entry.released = true;
          });
        },
      },
    } as unknown as HomeAssistant;
    return { hass, open };
  }
  const sub = (card: CardElement): string | undefined =>
    card.shadowRoot!.querySelector('.fv-card__sub')?.textContent ?? undefined;
  const badge = (card: CardElement): string | undefined =>
    card.shadowRoot!.querySelector('.fv-badge')?.textContent ?? undefined;
  const settled = async (card: CardElement): Promise<void> => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await card.updateComplete;
  };

  it('keeps words as they are written, a word that only looks like an entity’s id among them', async () => {
    const { hass } = battery();
    const card = await mount({ subtitle: 'South roof · 5.4 kWp', badge: 'Charging' }, hass);
    expect([sub(card), badge(card)]).toEqual(['South roof · 5.4 kWp', 'Charging']);
    const named = await mount({ subtitle: 'sensor.nowhere', badge: 'sensor.nowhere' }, hass);
    expect([sub(named), badge(named)]).toEqual(['sensor.nowhere', 'sensor.nowhere']);
    card.remove();
    named.remove();
  });

  it('says an entity’s state with its unit, and says it again when it changes', async () => {
    const { hass } = battery();
    const card = await mount({ subtitle: 'sensor.battery_energy' }, hass);
    expect(sub(card)).toBe('7.4 kWh');
    // only the named entity moved: the card draws again for it, as for a watched one
    const energy = hass.states['sensor.battery_energy']!;
    card.hass = {
      ...hass,
      states: { ...hass.states, 'sensor.battery_energy': { ...energy, state: '7.6' } },
    };
    await card.updateComplete;
    expect(sub(card)).toBe('7.6 kWh');
    card.remove();
  });

  it('renders a template live for the card’s entity: blank before its first answer, never the template', async () => {
    const { hass, open } = battery();
    const card = await mount(
      {
        subtitle: "{{ states('sensor.battery_energy') }} kWh",
        badge: "{{ states('sensor.battery_runtime') }} left",
      },
      hass,
    );
    // the line holds its place, the badge waits
    expect([sub(card), badge(card)]).toEqual([' ', undefined]);
    await settled(card);
    expect(open.map((entry) => entry.message['variables'])).toEqual([
      { entity: 'sensor.grid', user: 'Marta' },
      { entity: 'sensor.grid', user: 'Marta' },
    ]);
    const asked = (word: string) =>
      open.find((entry) => String(entry.message['template']).includes(word))!;
    asked('energy').answer({ result: '7.4 kWh' });
    asked('runtime').answer({ result: '3 h 20 min left' });
    await card.updateComplete;
    expect([sub(card), badge(card)]).toEqual(['7.4 kWh', '3 h 20 min left']);
    asked('runtime').answer({ result: '3 h 5 min left' });
    await card.updateComplete;
    expect(badge(card)).toBe('3 h 5 min left');
    // one subscription a template, kept while it is on the page, let go when it leaves
    expect(open).toHaveLength(2);
    card.remove();
    expect(open.every((entry) => entry.released)).toBe(true);
  });

  it('says in the editor that either field takes an entity or a template', () => {
    const fields = JSON.stringify(gaugeEditor.getConfigForm().schema);
    for (const name of ['subtitle', 'badge'])
      expect(fields).toContain(
        `{"name":"${name}","selector":{"text":{}},"helper":"editor.own_text_helper"}`,
      );
  });

  it('lets go of a template the config no longer asks for', async () => {
    const { hass, open } = battery();
    const card = await mount({ badge: "{{ states('sensor.battery_runtime') }} left" }, hass);
    await settled(card);
    card.setConfig({
      type: 'custom:fluvy-gauge-card',
      entity: 'sensor.grid',
      variant: 'bar',
      max: 5000,
      badge: 'Charging',
    });
    await settled(card);
    expect(badge(card)).toBe('Charging');
    expect(open.map((entry) => entry.released)).toEqual([true]);
    card.remove();
  });
});

describe('the word over the figure', () => {
  /** A word's width at 7 a letter: "Elektrisk effekt" is 112, "Power" 35. */
  const width = (text: string): number => text.length * 7;

  it('is a person’s own whatever its width where its first letters hold, the device class’s word only where its line holds it', () => {
    expect(gaugeLabel(undefined, 'Power', 100, width)).toEqual({ text: 'Power', fits: true });
    expect(gaugeLabel(undefined, 'Elektrisk effekt', 100, width)).toBeNull();
    expect(gaugeLabel(undefined, 'Elektrisk effekt', 112, width)).toEqual({
      text: 'Elektrisk effekt',
      fits: true,
    });
    expect(gaugeLabel('Solar on the south roof', 'Power', 100, width)).toEqual({
      text: 'Solar on the south roof',
      fits: false,
    });
    expect(gaugeLabel('', 'Power', 100, width)).toBeNull();
    // a room that holds not even a name's first three letters and its ellipsis (a small read dial's disc): none
    expect(gaugeLabel('Solar on the south roof', 'Power', 31, width)).toBeNull();
  });

  it('leaves the bar, the dial and the signed ring where Home Assistant’s word does not fit, and stays where it does', async () => {
    const ruler = vi
      .spyOn(TextRuler.prototype, 'width')
      .mockImplementation((_cls: string, text: string) => text.length * 8);
    /** A house whose Home Assistant names a power sensor `word`: Danish's sixteen letters (128), or English's five. */
    const speaking = (word: string): HomeAssistant => {
      const key = 'component.sensor.entity_component.power.name';
      return { ...house(), localize: (asked: string) => (asked === key ? word : asked) };
    };
    /** The word a drawing sets over its figure, in a column `columns` wide. */
    const said = async (variant: GaugeVariant, columns: number, word: string): Promise<string> => {
      const card = await mount({ variant }, speaking(word));
      (card as unknown as { width: number }).width = columns;
      await card.updateComplete;
      const root = card.shadowRoot!;
      const text =
        variant === 'bar'
          ? root.querySelector('.so-top .fv-readout__label')?.textContent
          : variant === 'signed'
            ? root.querySelector('.en-gauge__label')?.textContent
            : root.querySelector<HTMLElement & { label: string }>('fluvy-dial')?.label;
      card.remove();
      return (text ?? '').trim();
    };
    try {
      for (const [variant, columns] of [
        ['bar', 156],
        ['ring', 211],
        ['signed', 211],
      ] as const) {
        expect(await said(variant, columns, 'Elektrisk effekt'), variant).toBe('');
        expect(await said(variant, columns, 'Power'), variant).toBe('Power');
      }
      // a column wide enough holds Home Assistant's word on the bar and on the dial
      expect(await said('bar', 328, 'Elektrisk effekt')).toBe('Elektrisk effekt');
      expect(await said('ring', 360, 'Elektrisk effekt')).toBe('Elektrisk effekt');
    } finally {
      ruler.mockRestore();
    }
  });
});
