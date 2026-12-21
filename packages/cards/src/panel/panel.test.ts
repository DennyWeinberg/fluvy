// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  BACKGROUND_DEFAULTS,
  DEVICE_SHEET_KINDS,
  HOUSE_DEFAULTS,
  paletteOf,
  readDevice,
  SETTINGS_VERSION,
  SettingsStore,
  writeDevice,
  type EffectiveSettings,
  type HomeAssistant,
  type LookHandle,
  type SettingsHass,
  TABS_DEFAULTS,
  CHROME_DEFAULTS,
  CHART_DEFAULTS,
  SHEET_KINDS,
  WALL_DEFAULTS,
} from '@fluvy/core';
import { exportSettings, importPalette, importSettings } from './actions.js';
import { COMMUNITY_PALETTES } from '@fluvy/tokens/community';
import type { PanelContext } from './model.js';
import type { FluvyPanel } from './panel.js';

/** A Home Assistant that keeps fluvy's settings in memory and answers the panel's dashboard questions. */
function fixture(admin = true, extra: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = { system: null, user: null };
  const subscribers: Record<string, Set<(message: { value: unknown }) => void>> = {
    system: new Set(),
    user: new Set(),
  };
  const layer = (type: string) => (type.includes('system') ? 'system' : 'user');
  const written: { type: string; value: unknown }[] = [];
  const storage = {
    connection: {
      subscribeMessage: async (
        callback: (m: { value: unknown }) => void,
        message: { type: string },
      ) => {
        subscribers[layer(message.type)]!.add(callback);
        callback({ value: data[layer(message.type)] });
        return () => undefined;
      },
    },
    callWS: async (message: { type: string; value: unknown }) => {
      written.push(message);
      data[layer(message.type)] = message.value;
      for (const listener of subscribers[layer(message.type)]!) listener({ value: message.value });
    },
  } as unknown as SettingsHass;
  const store = new SettingsStore(() => storage, undefined);
  const listeners = new Set<(settings: EffectiveSettings) => void>();
  const previews: unknown[] = [];
  /** How this device draws, each time the panel had the look wear its saved settings. */
  const worn: string[] = [];
  const handle: LookHandle = {
    store,
    settings: () => store.effective,
    preview: (look) => void previews.push(look),
    onChange: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    settled: () => Promise.resolve(),
    setWall: () => undefined,
    wearDevice: () => void worn.push(readDevice().performance),
    stop: () => undefined,
  };
  store.start((settings) => listeners.forEach((listener) => listener(settings)));
  const hass = {
    language: 'en',
    locale: { language: 'en' },
    themes: { darkMode: false },
    states: {},
    entities: {},
    devices: {},
    areas: {},
    user: { id: 'u', name: 'U', is_admin: admin },
    config: { unit_system: { temperature: '°C', length: 'km' }, time_zone: 'Europe/Madrid' },
    callService: async () => undefined,
    panels: {
      lovelace: { component_name: 'lovelace', url_path: 'lovelace', title: null, icon: null },
      'fluvy-auto': {
        component_name: 'lovelace',
        url_path: 'fluvy-auto',
        title: 'Fluvy auto',
        icon: 'fluvy:sun',
      },
    },
    localize: (key: string) => key,
    callWS: async (message: { type: string; url_path?: string | null }) =>
      message.type === 'lovelace/config' && message.url_path === 'fluvy-auto'
        ? { strategy: { type: 'custom:fluvy-home' } }
        : { views: [] },
    formatEntityState: (s: { state: string }) => s.state,
    ...extra,
  } as unknown as HomeAssistant;
  return { handle, hass, written, previews, worn };
}

async function mount(admin = true, extra: Record<string, unknown> = {}) {
  await import('./define.js');
  const f = fixture(admin, extra);
  const panel = document.createElement('fluvy-panel') as HTMLElement & {
    hass: HomeAssistant;
    handle: LookHandle;
    tab: string;
    updateComplete: Promise<boolean>;
  };
  panel.handle = f.handle;
  panel.hass = f.hass;
  document.body.append(panel);
  await panel.updateComplete;
  const root = panel.shadowRoot!;
  const swatch = (name: string) =>
    [...root.querySelectorAll<HTMLButtonElement>('.pn-swatch')].find(
      (b) => b.querySelector('.pn-swatch__name')?.textContent?.trim() === name,
    )!;
  const button = (text: string) =>
    [...root.querySelectorAll<HTMLButtonElement>('.pn-bar button')].find(
      (b) => b.textContent?.trim() === text,
    );
  const row = (title: string) =>
    [...root.querySelectorAll<HTMLElement>('.fv-row')].find(
      (r) => r.querySelector('.fv-row__title')?.textContent?.trim() === title,
    );
  const chip = (text: string) =>
    [...root.querySelectorAll<HTMLElement>('.fv-chip')].find((c) => c.textContent?.trim() === text);
  /** Opens the tab's dropdown and chooses the row with this name, as a finger would. */
  const pick = async (name: string) => {
    const select = root.querySelector('fluvy-select')!;
    const inside = select.shadowRoot!;
    inside.querySelector<HTMLButtonElement>('.fv-select')!.click();
    await select.updateComplete;
    [...inside.querySelectorAll<HTMLElement>('.fv-menu__item')]
      .find((r) => r.querySelector('.fv-menu__name')?.textContent?.trim() === name)!
      .click();
    await select.updateComplete;
  };
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await panel.updateComplete;
  };
  return { ...f, panel, root, swatch, button, row, chip, pick, settle };
}

/**
 * Waits until `ready` holds: a section's own file landing, a save's writes and their echo done. As long as the machine
 * needs (a loaded runner is many times slower than a laptop, and a fixed wait there is a test that fails now and
 * then), five seconds at most.
 */
const until = async (ready: () => unknown): Promise<void> => {
  for (let waited = 0; waited < 5000 && !ready(); waited += 10)
    await new Promise((resolve) => setTimeout(resolve, 10));
};
/** The apply bar gone: every write of a Save done, or an edit back to what is saved (the bar leaves in 160 ms). */
const barGone = (root: ParentNode): Promise<void> => until(() => !root.querySelector('.pn-bar'));

describe('the settings panel', () => {
  it('shows the house’s look chosen, and a picked palette as pending until it is applied', async () => {
    const { panel, root, swatch, written } = await mount();
    expect(swatch('Linen').classList.contains('is-active')).toBe(true);
    expect(root.querySelector('.pn-bar')).toBeNull();
    swatch('Volt').click();
    await panel.updateComplete;
    expect(swatch('Volt').classList.contains('is-active')).toBe(true);
    expect(root.querySelector('.pn-bar')).not.toBeNull();
    expect(written).toEqual([]);
    panel.remove();
  });

  it('applies the chosen look to the house', async () => {
    const { panel, swatch, button, written, handle } = await mount();
    swatch('Blaze').click();
    await panel.updateComplete;
    button('Apply to the house')!.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(written.at(-1)?.type).toBe('frontend/set_system_data');
    expect(handle.settings().look.palette).toBe('blaze');
    panel.remove();
  });

  it('names the change it would apply, and keeps offering it on every tab', async () => {
    const { panel, root, swatch } = await mount();
    swatch('Volt').click();
    await panel.updateComplete;
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('Linen → Volt');
    panel.tab = 'preferences';
    await panel.updateComplete;
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('Linen → Volt');
    panel.remove();
  });

  it('wears the look being chosen on the whole panel', async () => {
    const { panel, root, swatch } = await mount();
    const accent = () =>
      [...(root as ShadowRoot).adoptedStyleSheets]
        .flatMap((sheet) => [...sheet.cssRules])
        .map((rule) => rule.cssText)
        .find((text) => /^:host\s*\{/.test(text) && text.includes('--fluvy-accent:'));
    const before = accent();
    swatch('Blaze').click();
    await panel.updateComplete;
    expect(accent()).toBeDefined();
    expect(accent()).not.toBe(before);
    panel.remove();
  });

  it('offers a person who is not an admin one way to apply: for themselves', async () => {
    const { panel, swatch, button } = await mount(false);
    swatch('Mint').click();
    await panel.updateComplete;
    expect(button('Apply to the house')).toBeUndefined();
    expect(button('Only for me')).toBeUndefined();
    expect(button('Apply for me')?.classList.contains('fv-btn--accent')).toBe(true);
    panel.remove();
  });

  it('tells someone who is not an admin the truth about the dashboards', async () => {
    const { panel, root, row } = await mount(false);
    panel.tab = 'dashboard';
    await new Promise((resolve) => setTimeout(resolve, 0));
    await panel.updateComplete;
    // the house's home dashboard as it is; the templates it does not have, said plainly and without a button
    expect(row('Fluvy auto')?.textContent).not.toContain('Not created yet');
    expect(row('Rooms')?.textContent).toContain('Not created yet');
    expect(row('Rooms')?.querySelector('.fv-row__btn')).toBeNull();
    expect(root.textContent).not.toContain('Create');
    panel.tab = 'scope';
    await panel.updateComplete;
    // their own Overview under its Home Assistant name, and the automatic dashboard, as they are: a switch they may
    // only look at, read-only at full strength (not the disabled skin of one out of reach)
    expect(row('Overview')).toBeDefined();
    const fixed = row('Fluvy auto')?.querySelector('.fv-switch');
    expect(fixed?.getAttribute('aria-readonly')).toBe('true');
    expect(fixed?.getAttribute('aria-disabled')).toBe('false');
    expect(fixed?.closest('.fv-hit')?.classList.contains('is-fixed')).toBe(true);
    panel.tab = 'dashboard';
    await panel.updateComplete;
    // the sidebar switch is an administrator's
    expect(row('Show in the sidebar')).toBeUndefined();
    panel.remove();
  });

  it('lists the automatic dashboard in the sidebar, or takes its entry out', async () => {
    const updates: Record<string, unknown>[] = [];
    const { panel, row, settle } = await mount(true, {
      callWS: async (message: { type: string; url_path?: string | null }) => {
        if (message.type === 'lovelace/dashboards/update') {
          updates.push(message);
          return {};
        }
        if (message.type === 'lovelace/dashboards/list') {
          return [
            {
              id: 'fluvy_auto',
              url_path: 'fluvy-auto',
              title: 'Fluvy auto',
              icon: 'fluvy:sun',
              show_in_sidebar: updates.length === 0,
            },
          ];
        }
        return message.type === 'lovelace/config' && message.url_path === 'fluvy-auto'
          ? { strategy: { type: 'custom:fluvy-home' } }
          : { views: [] };
      },
    });
    panel.tab = 'dashboard';
    await settle();
    const sidebar = row('Show in the sidebar')!;
    expect(sidebar.querySelector('.fv-switch')?.getAttribute('aria-checked')).toBe('true');
    sidebar.querySelector<HTMLElement>('.fv-hit')!.click();
    await settle();
    await settle();
    expect(updates).toEqual([
      { type: 'lovelace/dashboards/update', dashboard_id: 'fluvy_auto', show_in_sidebar: false },
    ]);
    // the list answers again, and the row shows it
    expect(
      row('Show in the sidebar')?.querySelector('.fv-switch')?.getAttribute('aria-checked'),
    ).toBe('false');
    panel.remove();
  });

  it('creates a template’s dashboard with one tap: the dashboard, then its bare strategy, then the list again', async () => {
    const calls: Record<string, unknown>[] = [];
    let made = false;
    const { panel, row, settle } = await mount(true, {
      callWS: async (message: { type: string; url_path?: string | null }) => {
        if (
          message.type === 'lovelace/dashboards/create' ||
          message.type === 'lovelace/config/save'
        ) {
          calls.push(message);
          if (message.type === 'lovelace/config/save') made = true;
          return {};
        }
        if (message.type === 'lovelace/dashboards/list') return [];
        if (message.type === 'lovelace/config')
          return message.url_path === 'fluvy-auto'
            ? { strategy: { type: 'custom:fluvy-home' } }
            : message.url_path === 'fluvy-energy' && made
              ? { strategy: { type: 'custom:fluvy-energy' } }
              : { views: [] };
        return { views: [] };
      },
    });
    panel.tab = 'dashboard';
    await settle();
    const energy = row('Energy')!;
    expect(energy.querySelector('.fv-row__btn')?.textContent?.trim()).toBe('Create');
    energy.click();
    await settle();
    await settle();
    expect(calls).toEqual([
      {
        type: 'lovelace/dashboards/create',
        url_path: 'fluvy-energy',
        title: 'Fluvy · Energy',
        icon: 'fluvy:bolt',
        show_in_sidebar: true,
        require_admin: false,
        mode: 'storage',
      },
      {
        type: 'lovelace/config/save',
        url_path: 'fluvy-energy',
        config: { strategy: { type: 'custom:fluvy-energy' } },
      },
    ]);
    // once Home Assistant lists it, the row opens it and its options card appears
    panel.hass = {
      ...panel.hass,
      panels: {
        ...panel.hass.panels,
        'fluvy-energy': {
          component_name: 'lovelace',
          url_path: 'fluvy-energy',
          title: 'Fluvy · Energy',
          icon: 'fluvy:bolt',
        },
      },
    } as HomeAssistant;
    await settle();
    await settle();
    expect(row('Fluvy · Energy')?.querySelector('.fv-row__chevron')).not.toBeNull();
    expect(row('Production')?.querySelector('.fv-switch')).not.toBeNull();
    panel.remove();
  });

  it('edits each dashboard’s options apart and saves them with one Apply; Recreate takes two taps', async () => {
    const saved: { type: string; url_path?: string; config?: unknown }[] = [];
    const { panel, root, row, chip, button, settle } = await mount(true, {
      panels: {
        lovelace: { component_name: 'lovelace', url_path: 'lovelace', title: null, icon: null },
        'fluvy-auto': {
          component_name: 'lovelace',
          url_path: 'fluvy-auto',
          title: 'Fluvy auto',
          icon: 'fluvy:sun',
        },
        'fluvy-security': {
          component_name: 'lovelace',
          url_path: 'fluvy-security',
          title: 'Fluvy · Security',
          icon: 'fluvy:shield',
        },
      },
      callWS: async (message: { type: string; url_path?: string | null; config?: unknown }) => {
        if (message.type === 'lovelace/config/save') {
          saved.push(message as never);
          return {};
        }
        if (message.type === 'lovelace/dashboards/list') return [];
        if (message.type === 'lovelace/config')
          return message.url_path === 'fluvy-auto'
            ? { strategy: { type: 'custom:fluvy-home' } }
            : message.url_path === 'fluvy-security'
              ? { strategy: { type: 'custom:fluvy-security', camera_refresh: 30 } }
              : { views: [] };
        return { views: [] };
      },
    });
    panel.tab = 'dashboard';
    await settle();
    // the security dashboard's own chips: 30 s chosen as saved; the home's thermostats untouched
    expect(chip('30 s')?.classList.contains('is-active')).toBe(true);
    chip('Ruler')!.click();
    chip('5 s')!.click();
    await settle();
    // two dashboards edited: the bar counts them and saves both
    expect(root.querySelector('.pn-bar')?.textContent).toContain('2 changes');
    button('Save')!.click();
    await settle();
    await settle();
    expect(saved).toEqual([
      {
        type: 'lovelace/config/save',
        url_path: 'fluvy-auto',
        config: { strategy: { type: 'custom:fluvy-home', thermostat_variant: 'ruler' } },
      },
      {
        type: 'lovelace/config/save',
        url_path: 'fluvy-security',
        config: { strategy: { type: 'custom:fluvy-security' } },
      },
    ]);
    // Recreate: the first tap arms the row, the second writes the bare strategy
    const recreate = [...root.querySelectorAll<HTMLElement>('.fv-row')].filter(
      (r) => r.querySelector('.fv-row__title')?.textContent?.trim() === 'Start over',
    );
    expect(recreate.length).toBe(2);
    recreate[1]!.click();
    await settle();
    expect(row('Tap again')).toBeDefined();
    expect(saved.length).toBe(2);
    row('Tap again')!.click();
    await settle();
    await settle();
    expect(saved.at(-1)).toEqual({
      type: 'lovelace/config/save',
      url_path: 'fluvy-security',
      config: { strategy: { type: 'custom:fluvy-security' } },
    });
    panel.remove();
  });

  it('shows a choice its dashboard holds and it does not offer first, chosen and inert, never its default (#202)', async () => {
    const config = { strategy: { type: 'custom:fluvy-home', tile_size: 'mini' } };
    const { panel, root, chip, settle } = await mount(true, {
      callWS: async (message: { type: string; url_path?: string | null }) => {
        if (message.type === 'lovelace/dashboards/list') return [];
        return message.type === 'lovelace/config' && message.url_path === 'fluvy-auto'
          ? config
          : { views: [] };
      },
    });
    panel.tab = 'dashboard';
    await settle();
    await settle();
    const lights = chip('Mini')!.closest('.fv-chips')!;
    const said = [...lights.querySelectorAll<HTMLElement>('.fv-chip')].map(
      (c) => `${c.textContent?.trim()}${c.getAttribute('aria-pressed') === 'true' ? '*' : ''}`,
    );
    expect(said).toEqual(['Mini*', 'Large', 'Rows']);
    expect(chip('Mini')!.getAttribute('aria-disabled')).toBe('true');
    chip('Mini')!.click();
    await settle();
    expect(root.querySelector('.pn-bar')).toBeNull();
    panel.remove();
  });

  it('reads an automatic dashboard again before it saves: what was written in Home Assistant since the panel opened is kept', async () => {
    const saved: { config?: unknown }[] = [];
    let config: Record<string, unknown> = { strategy: { type: 'custom:fluvy-home' } };
    const { panel, chip, button, settle } = await mount(true, {
      callWS: async (message: {
        type: string;
        url_path?: string | null;
        config?: Record<string, unknown>;
      }) => {
        if (message.type === 'lovelace/config/save') {
          saved.push(message as never);
          config = message.config!;
          return {};
        }
        if (message.type === 'lovelace/dashboards/list') return [];
        return message.type === 'lovelace/config' && message.url_path === 'fluvy-auto'
          ? config
          : { views: [] };
      },
    });
    panel.tab = 'dashboard';
    await settle();
    // meanwhile, in the raw configuration editor: a key beside the strategy, and an option of its own
    config = {
      kiosk_mode: { hide_header: true },
      strategy: { type: 'custom:fluvy-home', flow_style: 'rail' },
    };
    chip('Ruler')!.click();
    await settle();
    button('Save')!.click();
    await settle();
    await settle();
    expect(saved.at(-1)?.config).toEqual({
      kiosk_mode: { hide_header: true },
      strategy: { type: 'custom:fluvy-home', flow_style: 'rail', thermostat_variant: 'ruler' },
    });
  });

  it('keeps what a dashboard’s configuration holds beside its strategy: saving its options, Recreate and an imported file each write it back, and Recreate keeps what Customise changed', async () => {
    const saved: { type: string; url_path?: string; config?: unknown }[] = [];
    // what a person wrote beside `strategy:` in the raw configuration, none of it the panel's
    const beside = {
      kiosk_mode: { hide_header: true },
      background: { image: '/local/garden.jpg', opacity: 60 },
      title: 'Home',
    };
    const edit = { cards: { 'home/weather': { hidden: true } } };
    let config: Record<string, unknown> = {
      ...beside,
      strategy: { type: 'custom:fluvy-home', tile_size: 'compact', edit },
    };
    const { panel, row, chip, button, settle } = await mount(true, {
      callWS: async (message: {
        type: string;
        url_path?: string | null;
        config?: Record<string, unknown>;
      }) => {
        if (message.type === 'lovelace/config/save') {
          saved.push(message as never);
          config = message.config!;
          return {};
        }
        if (message.type === 'lovelace/dashboards/list') return [];
        return message.type === 'lovelace/config' && message.url_path === 'fluvy-auto'
          ? config
          : { views: [] };
      },
    });
    panel.tab = 'dashboard';
    await settle();
    // an option saved from the bar: the strategy changes, the rest is written back as it was read
    chip('Ruler')!.click();
    await settle();
    button('Save')!.click();
    await settle();
    await settle();
    expect(saved.at(-1)?.config).toEqual({
      ...beside,
      strategy: {
        type: 'custom:fluvy-home',
        tile_size: 'compact',
        thermostat_variant: 'ruler',
        edit,
      },
    });
    // Recreate: every option back to its default; the views and cards a person changed and the rest stay
    row('Start over')!.click();
    await settle();
    row('Tap again')!.click();
    await settle();
    await settle();
    expect(saved.at(-1)?.config).toEqual({
      ...beside,
      strategy: { type: 'custom:fluvy-home', edit },
    });
    // a settings file brings its options: they land in the strategy, beside what was there
    importSettings(
      panel as unknown as FluvyPanel,
      new File(
        [JSON.stringify({ fluvy: 1, dashboards: { 'fluvy-auto': { flow_style: 'legs' } } })],
        'fluvy-settings.json',
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(saved.at(-1)?.config).toEqual({
      ...beside,
      strategy: { type: 'custom:fluvy-home', flow_style: 'legs', edit },
    });
    panel.remove();
  });

  it('offers what is a room’s photo’s alone — its name’s place, its readouts’ row and labels — while the rooms may be photos (#159)', async () => {
    const saved: { type: string; url_path?: string; config?: unknown }[] = [];
    const { panel, chip, button, settle } = await mount(true, {
      panels: {
        'fluvy-rooms': {
          component_name: 'lovelace',
          url_path: 'fluvy-rooms',
          title: 'Fluvy · Rooms',
          icon: 'fluvy:rooms',
        },
      },
      callWS: async (message: { type: string; url_path?: string | null; config?: unknown }) => {
        if (message.type === 'lovelace/config/save') saved.push(message as never);
        return message.type === 'lovelace/config' && message.url_path === 'fluvy-rooms'
          ? { strategy: { type: 'custom:fluvy-rooms' } }
          : message.type === 'lovelace/dashboards/list'
            ? []
            : { views: [] };
      },
    });
    panel.tab = 'dashboard';
    await settle();
    // the defaults chosen, and written nowhere: the name at the bottom, one row, labels that give way by themselves
    for (const label of ['Bottom', 'One row', 'Auto'])
      expect(chip(label)?.classList.contains('is-active'), label).toBe(true);
    chip('Top')!.click();
    chip('Several rows')!.click();
    chip('Icons')!.click();
    await settle();
    button('Save')!.click();
    await settle();
    await settle();
    expect(saved.at(-1)?.config).toEqual({
      strategy: {
        type: 'custom:fluvy-rooms',
        room_name_position: 'top',
        room_readout_style: 'wrap',
        room_readout_labels: 'icons',
      },
    });
    // back to a default: its key goes
    chip('Bottom')!.click();
    await settle();
    button('Save')!.click();
    await settle();
    await settle();
    expect(saved.at(-1)?.config).toEqual({
      strategy: {
        type: 'custom:fluvy-rooms',
        room_readout_style: 'wrap',
        room_readout_labels: 'icons',
      },
    });
    // the rooms as tiles or rows draw no photo: none of the three is offered, what was chosen is kept
    chip('Tile')!.click();
    await settle();
    for (const label of ['Top', 'Several rows', 'Icons'])
      expect(chip(label), label).toBeUndefined();
    chip('Photo')!.click();
    await settle();
    expect(chip('Several rows')?.classList.contains('is-active')).toBe(true);
    panel.remove();
  });

  it('offers a dashboard’s long lists shortened or in full, its own caps kept until in full is chosen (#78)', async () => {
    const saved: { type: string; url_path?: string; config?: unknown }[] = [];
    const { panel, root, chip, button, settle } = await mount(true, {
      panels: {
        'fluvy-auto': {
          component_name: 'lovelace',
          url_path: 'fluvy-auto',
          title: 'Fluvy auto',
          icon: 'fluvy:sun',
        },
      },
      callWS: async (message: { type: string; url_path?: string | null; config?: unknown }) => {
        if (message.type === 'lovelace/config/save') {
          saved.push(message as never);
          return {};
        }
        if (message.type === 'lovelace/dashboards/list') return [];
        if (message.type === 'lovelace/config' && message.url_path === 'fluvy-auto')
          return { strategy: { type: 'custom:fluvy-home', caps: { lights: 12 } } };
        return { views: [] };
      },
    });
    panel.tab = 'dashboard';
    await settle();
    // a list's own cap reads as shortened, and a tap on it changes nothing
    expect(chip('Shortened')?.classList.contains('is-active')).toBe(true);
    chip('Shortened')!.click();
    await settle();
    expect(root.querySelector('.pn-bar')?.textContent ?? '').not.toContain('1 change');
    chip('In full')!.click();
    await settle();
    button('Save')!.click();
    await settle();
    await settle();
    expect(saved.at(-1)).toEqual({
      type: 'lovelace/config/save',
      url_path: 'fluvy-auto',
      config: { strategy: { type: 'custom:fluvy-home', caps: 'none' } },
    });
    panel.remove();
  });

  it('offers every list up to a number on a stepper (#231), a list’s own number kept beside it', async () => {
    const saved: { type: string; url_path?: string; config?: unknown }[] = [];
    let strategy: Record<string, unknown> = { type: 'custom:fluvy-home' };
    const { panel, root, chip, button, settle } = await mount(true, {
      panels: {
        'fluvy-auto': {
          component_name: 'lovelace',
          url_path: 'fluvy-auto',
          title: 'Fluvy auto',
          icon: 'fluvy:sun',
        },
      },
      callWS: async (message: { type: string; url_path?: string | null; config?: unknown }) => {
        if (message.type === 'lovelace/config/save') {
          saved.push(message as never);
          strategy = (message.config as { strategy: Record<string, unknown> }).strategy;
          return {};
        }
        if (message.type === 'lovelace/dashboards/list') return [];
        if (message.type === 'lovelace/config' && message.url_path === 'fluvy-auto')
          return { strategy };
        return { views: [] };
      },
    });
    panel.tab = 'dashboard';
    await settle();
    const row = (): HTMLElement | undefined =>
      [...root.querySelectorAll<HTMLElement>('.fv-row')].find((r) =>
        r.textContent?.includes('per list'),
      );
    const half = (name: 'Increase' | 'Decrease'): HTMLButtonElement =>
      row()!.querySelector<HTMLButtonElement>(`.fv-stepper__half[aria-label$="${name}"]`)!;
    // shortened: no stepper
    expect(row()).toBeUndefined();
    chip('Up to…')!.click();
    await settle();
    expect(chip('Up to…')?.classList.contains('is-active')).toBe(true);
    expect(row()?.textContent).toContain('Up to 10 per list');
    // a keyboard's press on +: one step
    half('Increase').click();
    await settle();
    expect(row()?.textContent).toContain('Up to 11 per list');
    button('Save')!.click();
    await settle();
    await settle();
    expect(saved.at(-1)?.config).toEqual({ strategy: { type: 'custom:fluvy-home', caps: 11 } });
    panel.remove();
    // a list's own number in the raw configuration stays, the one for every list beside it
    strategy = { type: 'custom:fluvy-home', caps: { lights: 12 } };
    const again = await mount(true, {
      panels: {
        'fluvy-auto': {
          component_name: 'lovelace',
          url_path: 'fluvy-auto',
          title: 'Fluvy auto',
          icon: 'fluvy:sun',
        },
      },
      callWS: async (message: { type: string; url_path?: string | null; config?: unknown }) => {
        if (message.type === 'lovelace/config/save') {
          saved.push(message as never);
          return {};
        }
        if (message.type === 'lovelace/dashboards/list') return [];
        if (message.type === 'lovelace/config' && message.url_path === 'fluvy-auto')
          return { strategy };
        return { views: [] };
      },
    });
    again.panel.tab = 'dashboard';
    await again.settle();
    again.chip('Up to…')!.click();
    await again.settle();
    again.button('Save')!.click();
    await again.settle();
    await again.settle();
    expect(saved.at(-1)?.config).toEqual({
      strategy: { type: 'custom:fluvy-home', caps: { lights: 12, all: 10 } },
    });
    again.panel.remove();
  });

  it('lists what a dashboard leaves out in Home Assistant’s entity picker, and saves the list it changes to (#141)', async () => {
    const saved: { type: string; url_path?: string; config?: unknown }[] = [];
    const strategy = {
      type: 'custom:fluvy-home',
      exclude: ['climate.water_heater', 'sensor.debug_*'],
    };
    const { panel, root, button, settle } = await mount(true, {
      panels: {
        'fluvy-auto': {
          component_name: 'lovelace',
          url_path: 'fluvy-auto',
          title: 'Fluvy auto',
          icon: 'fluvy:sun',
        },
      },
      callWS: async (message: { type: string; url_path?: string | null; config?: unknown }) => {
        if (message.type === 'lovelace/config/save') {
          saved.push(message as never);
          return {};
        }
        if (message.type === 'lovelace/dashboards/list') return [];
        if (message.type === 'lovelace/config' && message.url_path === 'fluvy-auto')
          return { strategy };
        return { views: [] };
      },
    });
    panel.tab = 'dashboard';
    await settle();
    const picker = root.querySelector('ha-selector') as HTMLElement & {
      selector: unknown;
      value: unknown;
      disabled: boolean;
    };
    // under its words, the list as written, a pattern too
    expect(picker.previousElementSibling?.textContent).toBe(
      'Shown on no view and counted nowhere, as if the house had none',
    );
    expect(picker.selector).toEqual({ entity: { multiple: true } });
    expect(picker.value).toEqual(strategy.exclude);
    expect(picker.disabled).toBe(false);
    const choose = async (value: unknown) => {
      picker.dispatchEvent(new CustomEvent('value-changed', { detail: { value } }));
      await settle();
    };
    await choose(['sensor.debug_*']);
    expect(root.querySelector('.pn-bar')?.textContent).toContain('Fluvy auto · Entities left out');
    button('Save')!.click();
    await settle();
    await settle();
    expect(saved.at(-1)?.config).toEqual({
      strategy: { type: 'custom:fluvy-home', exclude: ['sensor.debug_*'] },
    });
    // none left takes the key away
    await choose([]);
    button('Save')!.click();
    await settle();
    await settle();
    expect(saved.at(-1)?.config).toEqual({ strategy: { type: 'custom:fluvy-home' } });
    panel.remove();
  });

  it('edits the wall whole and this device apart: the screensaver minutes saved with the house, the device on Save', async () => {
    localStorage.removeItem('fluvy:device');
    const { panel, root, row, chip, button, handle, settle } = await mount();
    panel.tab = 'wall';
    await settle();
    // this device is not a wall, and the row says so, with what turning it on does under it (#183); the house's
    // wall waits ten minutes
    const hint = (): string | undefined =>
      [...root.querySelectorAll('.pn-hint')]
        .map((p) => p.textContent ?? '')
        .find((words) => words.includes('this browser'));
    expect(row('Wall panel')?.querySelector('.fv-switch')?.getAttribute('aria-checked')).toBe(
      'false',
    );
    expect(row('Wall panel')?.textContent).toContain('Off in this browser');
    expect(hint()).toContain('no sidebar and no header');
    expect(chip('10 min')?.classList.contains('is-active')).toBe(true);
    chip('5 min')!.click();
    await settle();
    expect(root.querySelector('.pn-bar')?.textContent).toContain('Wall · Screensaver after');
    row('Wall panel')!.querySelector<HTMLElement>('.fv-hit')!.click();
    await settle();
    // on, the row says so and the hint has nothing left to say
    expect(row('Wall panel')?.textContent).toContain('On in this browser');
    expect(hint()).toBeUndefined();
    expect(root.querySelector('.pn-bar')?.textContent).toContain('2 changes');
    button('Save')!.click();
    // the house's write, the store's echo and the device's memory take a few ticks
    await barGone(root);
    await settle();
    // the house keeps every other wall setting as it was; the device remembers itself
    expect(handle.settings().wall).toMatchObject({
      after: 5,
      clock: true,
      theme: 'follow',
      background: 'plain',
    });
    expect(JSON.parse(localStorage.getItem('fluvy:device') ?? '{}')).toMatchObject({ wall: true });
    expect(root.querySelector('.pn-bar')).toBeNull();
    panel.remove();
    localStorage.removeItem('fluvy:device');
  });

  it('copies the wall\u2019s address and says so, or says what to do when it cannot', async () => {
    const { panel, root, settle } = await mount();
    panel.tab = 'wall';
    await settle();
    expect(root.querySelector('.pn-address__url')?.textContent?.trim().endsWith('?kiosk')).toBe(
      true,
    );
    const address = root.querySelector<HTMLElement>('.pn-address button')!;
    address.click();
    await new Promise((resolve) => setTimeout(resolve, 50));
    await settle();
    expect(root.querySelector('.pn-notice')?.textContent).toContain('Address copied');
    // a plain-HTTP page has no Clipboard API, and a browser may refuse the selection command too: honest words
    const clipboard = Object.getOwnPropertyDescriptor(Navigator.prototype, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    const exec = document.execCommand;
    document.execCommand = () => false;
    address.click();
    await new Promise((resolve) => setTimeout(resolve, 50));
    await settle();
    expect(root.querySelector('.pn-notice')?.textContent).toContain('Could not copy');
    document.execCommand = exec;
    if (clipboard) Object.defineProperty(Navigator.prototype, 'clipboard', clipboard);
    else delete (navigator as { clipboard?: unknown }).clipboard;
    panel.remove();
  });

  it('lets the house choose the wall\u2019s way out: the button by default, or the long press', async () => {
    const { panel, root, chip, button, handle, settle } = await mount();
    panel.tab = 'wall';
    await settle();
    expect(chip('Button')?.classList.contains('is-active')).toBe(true);
    chip('Long press')!.click();
    await settle();
    expect(root.querySelector('.pn-bar')?.textContent).toContain('Wall · Way out');
    button('Save')!.click();
    await barGone(root);
    await settle();
    expect(handle.settings().wall.exit).toBe('hold');
    panel.remove();
  });

  it('lets the house leave a wall’s subview with no way back (#222), saying how it is left then', async () => {
    const { panel, root, chip, button, handle, settle } = await mount();
    panel.tab = 'wall';
    await settle();
    const hint = 'Fluvy’s subviews lead back from their heading';
    expect(chip('Back button')?.classList.contains('is-active')).toBe(true);
    expect(root.textContent).not.toContain(hint);
    chip('None')!.click();
    await settle();
    expect(chip('None')?.classList.contains('is-active')).toBe(true);
    expect(root.textContent).toContain(hint);
    expect(root.querySelector('.pn-bar')?.textContent).toContain('Wall · Back from a subview');
    button('Save')!.click();
    await barGone(root);
    await settle();
    expect(handle.settings().wall.subview).toBe('none');
    panel.remove();
  });

  it('offers every motion sensor in a dropdown to wake the wall, its room as the hint', async () => {
    const sensor = (id: string, device_class: string, friendly_name: string) => ({
      entity_id: id,
      state: 'off',
      attributes: { device_class, friendly_name },
      last_changed: '',
      last_updated: '',
    });
    const { panel, root, settle } = await mount(true, {
      states: {
        'binary_sensor.porch': sensor('binary_sensor.porch', 'occupancy', 'Porch'),
        'binary_sensor.hall': sensor('binary_sensor.hall', 'motion', 'Hall motion'),
        'binary_sensor.door': sensor('binary_sensor.door', 'door', 'Front door'),
      },
      entities: { 'binary_sensor.hall': { entity_id: 'binary_sensor.hall', area_id: 'hall' } },
      areas: { hall: { area_id: 'hall', name: 'Hall' } },
    });
    panel.tab = 'wall';
    await settle();
    const select = root.querySelector('fluvy-select') as HTMLElement & {
      value: string;
      options: readonly { value: string; label: string; hint?: string }[];
    };
    expect(select.value).toBe('');
    // None first, then the sensors that see a person by name (a door is not one), each with its room
    expect(select.options.map((o) => [o.value, o.label, o.hint ?? ''])).toEqual([
      ['', 'None', ''],
      ['binary_sensor.hall', 'Hall motion', 'Hall'],
      ['binary_sensor.porch', 'Porch', ''],
    ]);
    select.dispatchEvent(
      new CustomEvent('fluvy-change', { detail: { value: 'binary_sensor.porch' }, bubbles: true }),
    );
    await settle();
    expect(root.querySelector('.pn-bar')?.textContent).toContain('Wake on motion');
    panel.remove();
  });

  it('shows the screensaver as the wall would, over the panel, until a tap', async () => {
    const { panel, root, row, settle } = await mount();
    panel.tab = 'wall';
    await settle();
    row('See the screensaver')!.click();
    // the wall's pieces are fetched (a chunk of their own): as long as that takes, up to two seconds on a slow runner
    for (
      let waited = 0;
      waited < 2000 && !root.querySelector('fluvy-wall-screensaver');
      waited += 20
    )
      await new Promise((resolve) => setTimeout(resolve, 20));
    await settle();
    const saver = root.querySelector('fluvy-wall-screensaver') as HTMLElement & {
      clock: boolean;
      dim: boolean;
      zoom: number;
    };
    expect(saver).not.toBeNull();
    expect(saver.hasAttribute('preview')).toBe(true); // a desktop keeps its pointer
    expect(saver.clock).toBe(true);
    expect(saver.dim).toBe(false);
    expect(saver.zoom).toBe(1); // at 100 % unless the device asks it to follow its size (#190)
    saver.shadowRoot!.querySelector('dialog')!.dispatchEvent(new MouseEvent('click'));
    await new Promise((resolve) => setTimeout(resolve, 260)); // its fade
    expect(root.querySelector('fluvy-wall-screensaver')).toBeNull();
    panel.remove();
  });

  it('offers the screensaver at this device’s size where it is not 100 %, off until asked, its preview following it (#190)', async () => {
    localStorage.removeItem('fluvy:device');
    const { panel, root, row, chip, button, written, settle } = await mount();
    panel.tab = 'wall';
    await settle();
    const saverRow = () => row('Screensaver too');
    // at 100 % it has nothing to follow
    expect(saverRow()).toBeUndefined();
    chip('125 %')!.click();
    await settle();
    expect(saverRow()?.querySelector('.fv-switch')?.getAttribute('aria-checked')).toBe('false');
    saverRow()!.querySelector<HTMLElement>('.fv-hit')!.click();
    await settle();
    expect(root.querySelector('.pn-bar')?.textContent).toContain('2 changes');
    // the preview reads at the size being chosen, before it is saved
    row('See the screensaver')!.click();
    for (
      let waited = 0;
      waited < 2000 && !root.querySelector('fluvy-wall-screensaver');
      waited += 20
    )
      await new Promise((resolve) => setTimeout(resolve, 20));
    await settle();
    const saver = root.querySelector('fluvy-wall-screensaver') as HTMLElement & {
      zoom: number;
      updateComplete: Promise<boolean>;
    };
    await saver.updateComplete;
    expect(saver.zoom).toBe(1.25);
    expect(
      saver.shadowRoot!.querySelector<HTMLElement>('.column')!.style.getPropertyValue('--ws-zoom'),
    ).toBe('1.25');
    saver.shadowRoot!.querySelector('dialog')!.dispatchEvent(new MouseEvent('click'));
    await new Promise((resolve) => setTimeout(resolve, 260));
    button('Save')!.click();
    await barGone(root);
    await settle();
    // the device's own memory, nothing of the house's
    expect(written).toEqual([]);
    expect(JSON.parse(localStorage.getItem('fluvy:device') ?? '{}')).toMatchObject({
      zoom: 125,
      screensaverZoom: true,
    });
    panel.remove();
    localStorage.removeItem('fluvy:device');
    document.documentElement.style.removeProperty('--fluvy-zoom');
  });

  it('draws the wall preview in the night the settings give, veiled as the night darkens it', async () => {
    const { panel, root, chip, settle } = await mount();
    panel.tab = 'wall';
    await settle();
    const preview = () => root.querySelector('.pn-preview--wall')!;
    expect(preview().classList.contains('pn-night')).toBe(false); // Follow: the app's mode, which is light
    const option = [...root.querySelectorAll<HTMLElement>('.fv-option')].find((o) =>
      o.textContent?.includes('Always'),
    )!;
    option.click();
    chip('40 %')!.click();
    await settle();
    expect(preview().classList.contains('pn-night')).toBe(true);
    expect(preview().querySelector<HTMLElement>('.pn-preview__veil')?.style.opacity).toBe('0.4');
    // the preview's cards are told the night too
    const tile = preview().querySelector('fluvy-tile-card') as HTMLElement & {
      hass?: { themes: { darkMode: boolean } };
    };
    expect(tile.hass?.themes.darkMode).toBe(true);
    chip('Off')!.click();
    await settle();
    expect(preview().querySelector('.pn-preview__veil')).toBeNull();
    panel.remove();
  });

  it('lists the house’s palettes under Yours and the community’s with their authors; a matching draft is that palette', async () => {
    const { panel, root, swatch, handle, settle } = await mount();
    const moss = COMMUNITY_PALETTES.find((file) => file.name === 'moss')!;
    // the house's own copy of the community's moss, under the same name: it stands in for it
    await handle.store.saveHouse({ palettes: [{ ...moss, title: 'My moss', author: 'Marta' }] });
    await settle();
    expect(root.textContent).toContain('Yours');
    expect(swatch('My moss')).toBeDefined();
    expect(swatch('My moss').querySelector('.pn-swatch__by')?.textContent?.trim()).toBe('by Marta');
    expect(swatch('Citrus').querySelector('.pn-swatch__by')?.textContent?.trim()).toBe('by Fluvy');
    // the house's copy of moss stands in for the community's
    expect(swatch('Moss')).toBeUndefined();
    swatch('My moss').click();
    await panel.updateComplete;
    expect(swatch('My moss').classList.contains('is-active')).toBe(true);
    expect(root.querySelector('.pn-custom.is-active')).toBeNull();
    expect(root.querySelector('.pn-bar')?.textContent).toContain('Linen → My moss');
    panel.remove();
  });

  it('a custom palette says how its cards stand off the page: filled, outlined or in ink (#154)', async () => {
    const { panel, root, chip, swatch, settle } = await mount();
    const own = { character: 'soft', base: 'warm', accent: '#716345' } as const;
    const drafted = () => (panel as unknown as { draft: { palette?: unknown } }).draft.palette;
    (panel as unknown as { draft: unknown }).draft = {
      palette: own,
      shape: 'soft',
      pills: 'round',
    };
    await settle();
    expect(root.textContent).toContain('Outlined puts the cards on a page of their own colour');
    expect(chip('Filled')?.classList.contains('is-active')).toBe(true);
    chip('Outlined')!.click();
    await settle();
    expect(drafted()).toEqual({ ...own, surface: 'line' });
    expect(chip('Outlined')?.classList.contains('is-active')).toBe(true);
    chip('Ink')!.click();
    await settle();
    expect(drafted()).toEqual({ ...own, surface: 'ink' });
    // filled is what a palette is when it says nothing: the draft carries no surface
    chip('Filled')!.click();
    await settle();
    expect(drafted()).toEqual(own);
    // an electric palette keeps its surface when its highlight is picked or dropped
    (panel as unknown as { draft: unknown }).draft = {
      palette: {
        character: 'vivid',
        base: 'cool',
        accent: '#2f5bff',
        fill: 'tint',
        surface: 'line',
      },
      shape: 'soft',
      pills: 'round',
    };
    await settle();
    const dots = [...root.querySelectorAll<HTMLButtonElement>('.pn-dot')];
    dots.at(-1)!.click();
    await settle();
    expect(drafted()).toMatchObject({ surface: 'line', highlight: expect.any(String) });
    root.querySelector<HTMLButtonElement>('.pn-dot--none')!.click();
    await settle();
    expect(drafted()).toEqual({
      character: 'vivid',
      base: 'cool',
      accent: '#2f5bff',
      fill: 'tint',
      surface: 'line',
    });
    // the community's E-ink is outlined: its miniature's page and card are one colour, its card closed by the edge
    const eink = COMMUNITY_PALETTES.find((file) => file.name === 'e-ink')!;
    expect(eink.palette.surface).toBe('line');
    swatch('E-ink').click();
    await settle();
    expect(chip('Outlined')?.classList.contains('is-active')).toBe(true);
    const art = swatch('E-ink').querySelector<HTMLElement>('[style*="--sw-page"]')!;
    expect(art.style.getPropertyValue('--sw-page')).toBe(art.style.getPropertyValue('--sw-card'));
    expect(art.style.getPropertyValue('--sw-border')).toBe('#95958e');
    panel.remove();
  });

  it('shares a custom palette as a file named after its title, and reads one back', async () => {
    const { panel, root, settle } = await mount();
    (panel as unknown as { draft: unknown }).draft = {
      palette: { character: 'vivid', base: 'cool', accent: '#ff4a1a', fill: 'tint' },
      shape: 'soft',
      pills: 'round',
    };
    await settle();
    const inputs = [...root.querySelectorAll<HTMLInputElement>('.pn-text input')];
    expect(inputs).toHaveLength(2);
    const type = (input: HTMLInputElement, value: string): void => {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    type(inputs[0]!, 'Warm Sand');
    type(inputs[1]!, 'Marta');
    await settle();
    let file: Blob | undefined;
    let name = '';
    const create = URL.createObjectURL;
    URL.createObjectURL = (blob: Blob) => ((file = blob), 'blob:fluvy');
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      name = this.download;
    };
    [...root.querySelectorAll<HTMLButtonElement>('.fv-btn')]
      .find((b) => b.textContent?.trim() === 'Share this palette')!
      .click();
    URL.createObjectURL = create;
    HTMLAnchorElement.prototype.click = click;
    expect(name).toBe('warm-sand.fluvy-palette.json');
    const shared = JSON.parse(await file!.text()) as Record<string, unknown>;
    expect(shared).toMatchObject({
      fluvy_palette: 1,
      name: 'warm-sand',
      title: 'Warm Sand',
      author: 'Marta',
      palette: { character: 'vivid', base: 'cool', accent: '#ff4a1a', fill: 'tint' },
    });
    // a file back in: its palette is the draft and its words are the card's; a foreign file is refused
    const ops = panel as unknown as { context(): PanelContext };
    const citrus = COMMUNITY_PALETTES.find((f) => f.name === 'citrus')!;
    importPalette(
      panel as unknown as FluvyPanel,
      ops.context(),
      new File(
        [JSON.stringify({ ...citrus, name: 'sunny', title: 'Sunny' })],
        'sunny.fluvy-palette.json',
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    await settle();
    expect((panel as unknown as { draft: { palette: unknown } }).draft.palette).toEqual(
      citrus.palette,
    );
    expect(root.querySelector<HTMLInputElement>('.pn-text input')?.value).toBe('Sunny');
    importPalette(
      panel as unknown as FluvyPanel,
      ops.context(),
      new File([JSON.stringify({ hello: 1 })], 'x.json'),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    await settle();
    expect(root.textContent).toContain('That file holds no Fluvy palette');
    panel.remove();
  });

  it('saves a palette to the house and removes it (an administrator), stops at twelve, and shows a guest no such row', async () => {
    const { panel, root, row, handle, settle } = await mount();
    const draft = {
      palette: { character: 'soft', base: 'warm', accent: '#6b5a3c' },
      shape: 'soft',
      pills: 'round',
    };
    (panel as unknown as { draft: unknown }).draft = draft;
    await settle();
    const inputs = root.querySelectorAll<HTMLInputElement>('.pn-text input');
    inputs[0]!.value = 'Garden';
    inputs[0]!.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    row('Save to the house’s palettes')!.click();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await settle();
    expect(handle.store.house.palettes.map((f) => f.name)).toEqual(['garden']);
    expect(row('Remove from the house’s palettes')).toBeDefined();
    row('Remove from the house’s palettes')!.click();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await settle();
    expect(handle.store.house.palettes).toEqual([]);
    // twelve kept: a thirteenth has no row, only the reason
    const moss = COMMUNITY_PALETTES.find((file) => file.name === 'moss')!;
    await handle.store.saveHouse({
      palettes: Array.from({ length: 12 }, (_, i) => ({ ...moss, name: `p${i}`, title: `P${i}` })),
    });
    await settle();
    expect(row('Save to the house’s palettes')).toBeUndefined();
    expect(root.textContent).toContain('The house keeps twelve palettes');
    panel.remove();
    const guest = await mount(false);
    (guest.panel as unknown as { draft: unknown }).draft = draft;
    await guest.settle();
    // a guest may still share and import (a palette for their own look), never save for the house
    expect(guest.row('Save to the house’s palettes')).toBeUndefined();
    expect(guest.root.querySelector('.pn-file')).not.toBeNull();
    guest.panel.remove();
  });

  it('lets the house keep Home Assistant’s own icons in the sidebar or in Settings, each its own switch, shown before it is saved', async () => {
    const { panel, root, row, button, written, handle, previews, settle } = await mount();
    await handle.store.saveHouse({ scope: 'everywhere' });
    panel.tab = 'scope';
    await panel.updateComplete;
    const SIDEBAR = 'Our icons in the sidebar';
    const SETTINGS = 'Our icons in Settings';
    const switches = (): (string | null | undefined)[] =>
      [SIDEBAR, SETTINGS].map((title) =>
        row(title)?.querySelector('.fv-switch')?.getAttribute('aria-checked'),
      );
    const flip = async (title: string): Promise<void> => {
      row(title)?.querySelector<HTMLElement>('.fv-hit')?.click();
      await settle();
    };
    const bar = (): string | undefined => root.querySelector('.pn-bar__text')?.textContent?.trim();
    // two rows where there was one, beside the frame, each with its glyph and what off keeps
    expect(switches()).toEqual(['true', 'true']);
    expect(row('Our icons in the menus')).toBeUndefined();
    const titles = [...root.querySelectorAll('.fv-row__title')].map((t) => t.textContent?.trim());
    expect(
      titles.slice(titles.indexOf('Floating frame'), titles.indexOf('Floating frame') + 3),
    ).toEqual(['Floating frame', SIDEBAR, SETTINGS]);
    expect(row(SIDEBAR)?.querySelector('.fv-row__sub')?.textContent).toBe(
      'Its pages, apps and notifications; off keeps Home Assistant’s',
    );
    const saves = written.length;
    // Settings' alone: an edit, on the screen at once, saved only from the bar
    await flip(SETTINGS);
    expect(written.length).toBe(saves);
    expect(switches()).toEqual(['true', 'false']);
    expect(previews.at(-1)).toEqual({ icons: { sidebar: true, settings: false } });
    expect(bar()).toBe('Our icons in Settings · Off');
    // the sidebar's too, then Settings' back: each switch moves its own place alone
    await flip(SIDEBAR);
    expect(previews.at(-1)).toEqual({ icons: { sidebar: false, settings: false } });
    expect(bar()).toBe('2 changes');
    await flip(SETTINGS);
    expect(switches()).toEqual(['false', 'true']);
    expect(previews.at(-1)).toEqual({ icons: { sidebar: false, settings: true } });
    expect(bar()).toBe('Our icons in the sidebar · Off');
    button('Save')!.click();
    await settle();
    expect(written.at(-1)?.type).toBe('frontend/set_system_data');
    expect(written.at(-1)?.value).toMatchObject({ icons: { sidebar: false, settings: true } });
    expect(handle.settings().icons).toEqual({ sidebar: false, settings: true });
    // Home Assistant handed the saved value back: nothing is pending (the bar is on its way out), nothing previewed
    expect(root.querySelector('.pn-foot:not(.is-leaving) .pn-bar')).toBeNull();
    expect(previews.at(-1)).toBeNull();
    panel.remove();
  });

  it('lets the house draw a line in the sidebar after the items it chooses, each named as the sidebar names it', async () => {
    const { panel, root, row, button, handle, settle } = await mount(true, {
      panels: {
        lovelace: { component_name: 'lovelace', url_path: 'lovelace', title: null, icon: null },
        'fluvy-auto': {
          component_name: 'lovelace',
          url_path: 'fluvy-auto',
          title: 'Fluvy auto',
          icon: 'fluvy:sun',
        },
        history: {
          component_name: 'history',
          url_path: 'history',
          title: 'history',
          icon: 'mdi:chart-box',
        },
        // never in the sidebar, or drawn at its foot by Home Assistant itself: no line to choose
        light: {
          component_name: 'light',
          url_path: 'light',
          title: 'light',
          icon: 'mdi:lamps',
          show_in_sidebar: false,
        },
        config: { component_name: 'config', url_path: 'config', title: 'config', icon: null },
      },
      localize: (key: string) => (key === 'panel.history' ? 'History' : key),
    });
    const listed = (): string[] =>
      [...root.querySelectorAll('.fv-row__sub')]
        .map((sub) => sub.textContent?.trim() ?? '')
        .filter((sub) => sub.startsWith('/'));
    // the sidebar is Home Assistant's own until the look covers the whole app
    expect(listed()).toEqual([]);
    await handle.store.saveHouse({ scope: 'everywhere' });
    await settle();
    expect(listed()).toEqual(['/lovelace', '/fluvy-auto', '/history']);
    expect(row('Overview')).toBeDefined();
    row('History')?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    button('Apply to the house')!.click();
    await settle();
    expect(handle.settings().look.chrome?.separators).toEqual(['history']);
    panel.remove();
  });

  it('lets the house say how lights show their colour where a card says nothing (#41)', async () => {
    const { panel, root, row, chip, button, handle, previews, settle } = await mount();
    // on the Look tab: never, by default, so nothing changes on upgrade
    expect(chip('Never')?.classList.contains('is-active')).toBe(true);
    const colours = row('In their bulb’s colour');
    expect(colours?.querySelector('.fv-switch')?.getAttribute('aria-checked')).toBe('false');
    chip('When on')!.click();
    await settle();
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Lights · Show their colour · When on',
    );
    colours?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    // shown on every card at once, saved only from the bar
    expect(previews.at(-1)).toEqual({ lightTint: 'on', lightColors: true });
    button('Save')!.click();
    await settle();
    expect([handle.settings().lightTint, handle.settings().lightColors]).toEqual(['on', true]);
    panel.remove();
    // someone who is not an administrator reads them, and changes nothing
    const guest = await mount(false);
    expect(guest.root.textContent).toContain('Lights');
    guest.chip('Always')?.click();
    await guest.settle();
    expect(guest.previews.at(-1)).not.toEqual(expect.objectContaining({ lightTint: 'always' }));
    guest.panel.remove();
  });

  it('lets the house make every card see-through, and blur what shows through (#121)', async () => {
    const { panel, root, row, button, handle, previews, settle } = await mount();
    // the column laid out: the opacity's ruler is drawn to its width
    (panel as unknown as { content: number }).content = 400;
    await settle();
    const card = [...root.querySelectorAll<HTMLElement>('.pn-card')].find(
      (c) => c.querySelector('.fv-card__title')?.textContent?.trim() === 'Cards',
    )!;
    // solid, by default: nothing changes on upgrade; the blur is on, said for every see-through card
    expect(row('Opacity')?.querySelector('.fv-row__value')?.textContent?.trim()).toBe('100 %');
    const ruler = card.querySelector('fluvy-ruler') as HTMLElement & { value: number };
    expect(ruler.value).toBe(100);
    const blur = row('Blur what shows through');
    expect(blur?.querySelector('.fv-switch')?.getAttribute('aria-checked')).toBe('true');
    ruler.dispatchEvent(new CustomEvent('fluvy-change', { detail: { value: 80 } }));
    await settle();
    expect(row('Opacity')?.querySelector('.fv-row__value')?.textContent?.trim()).toBe('80 %');
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('Cards · Opacity · 80 %');
    // the preview's cards stand on a picture while they are see-through
    expect(root.querySelector('.pn-preview--glass')).not.toBeNull();
    blur?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    // shown on every card at once, saved only from the bar
    expect(previews.at(-1)).toEqual({
      cards: { ...HOUSE_DEFAULTS.cards, opacity: 80, blur: false },
    });
    button('Save')!.click();
    await settle();
    expect(handle.settings().cards).toEqual({ ...HOUSE_DEFAULTS.cards, opacity: 80, blur: false });
    panel.remove();
    // someone who is not an administrator reads them, and changes nothing
    const guest = await mount(false);
    (guest.panel as unknown as { content: number }).content = 400;
    await guest.settle();
    const read = guest.root.querySelector('fluvy-ruler')!;
    expect(read.hasAttribute('readonly')).toBe(true);
    guest.row('Blur what shows through')?.querySelector<HTMLElement>('.fv-hit')?.click();
    await guest.settle();
    expect(guest.previews.at(-1)).not.toEqual(
      expect.objectContaining({ cards: expect.anything() }),
    );
    guest.panel.remove();
  });

  it('takes back what a ruler’s drag showed when the drag is taken away: the opacity and the dim as they began', async () => {
    const { panel, root, row, previews, settle } = await mount();
    (panel as unknown as { content: number }).content = 400;
    await settle();
    const card = (title: string) =>
      [...root.querySelectorAll<HTMLElement>('.pn-card')].find(
        (c) => c.querySelector('.fv-card__title')?.textContent?.trim() === title,
      )!;
    const ruler = (title: string) => card(title).querySelector('fluvy-ruler')!;
    const say = async (type: string, value?: number) => {
      ruler('Cards').dispatchEvent(
        new CustomEvent(type, value === undefined ? {} : { detail: { value } }),
      );
      await settle();
    };
    const opacity = () => row('Opacity')?.querySelector('.fv-row__value')?.textContent?.trim();
    // a drag shows what it reaches as it moves; taken away, the cards are as they were, nothing to save
    await say('fluvy-input', 70);
    await say('fluvy-input', 60);
    expect(opacity()).toBe('60 %');
    await say('fluvy-cancel');
    expect(opacity()).toBe('100 %');
    expect(previews.at(-1)).not.toEqual(expect.objectContaining({ cards: expect.anything() }));
    // a release keeps where it stopped; the next drag taken away goes back there
    await say('fluvy-input', 80);
    await say('fluvy-change', 80);
    await say('fluvy-input', 40);
    await say('fluvy-cancel');
    expect(opacity()).toBe('80 %');
    // a cancel with no drag before it changes nothing
    await say('fluvy-cancel');
    expect(opacity()).toBe('80 %');
    // the picture's dim the same way
    [...card('Background').querySelectorAll<HTMLElement>('.fv-option')]
      .find((tile) => tile.querySelector('.fv-option__value')?.textContent?.trim() === 'Image')!
      .click();
    await settle();
    const dim = () => row('Dim')?.querySelector('.fv-row__value')?.textContent?.trim();
    expect(dim()).toBe('40 %');
    ruler('Background').dispatchEvent(new CustomEvent('fluvy-input', { detail: { value: 70 } }));
    await settle();
    expect(dim()).toBe('70 %');
    ruler('Background').dispatchEvent(new CustomEvent('fluvy-cancel'));
    await settle();
    expect(dim()).toBe('40 %');
    panel.remove();
  });

  it('lets the house choose the style every slider is drawn in, the ruler until chosen (1.18, #144)', async () => {
    const { panel, root, button, handle, previews, settle } = await mount();
    const card = () =>
      [...root.querySelectorAll<HTMLElement>('.pn-card')].find(
        (c) => c.querySelector('.fv-card__title')?.textContent?.trim() === 'Sliders',
      )!;
    const tile = (value: string) =>
      [...card().querySelectorAll<HTMLElement>('.fv-option')].find(
        (t) => t.querySelector('.fv-option__value')?.textContent?.trim() === value,
      );
    const chip = (words: string) =>
      [...card().querySelectorAll<HTMLElement>('.fv-chip')].find(
        (c) => c.textContent?.trim() === words,
      );
    // the ruler, by default: nothing changes on upgrade; the words are a bar's or a liquid's to offer
    expect(tile('Ruler')?.classList.contains('is-active')).toBe(true);
    expect(tile('Fill')).toBeDefined();
    expect(card().textContent).toContain('Fill acts on tiles; a card draws the ruler.');
    expect(chip('Ends and middle')).toBeUndefined();
    tile('Bar')!.click();
    await settle();
    expect(tile('Bar')?.classList.contains('is-active')).toBe(true);
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('Sliders · Style · Bar');
    // shown on every card at once, saved only from the bar
    expect(previews.at(-1)).toEqual({
      sliders: { style: 'bar', words: 'ends', reading: 'needle' },
    });
    expect(chip('Ends and middle')?.classList.contains('is-active')).toBe(true);
    chip('None')!.click();
    await settle();
    expect(previews.at(-1)).toEqual({
      sliders: { style: 'bar', words: 'none', reading: 'needle' },
    });
    // two lines of the bar: the style's and the words'
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('2 changes');
    // how a reading nobody can move is drawn (1.27, #271): its needle until chosen, the note saying no card moves
    expect(chip('Needle')?.classList.contains('is-active')).toBe(true);
    expect(card().textContent).toContain('The cards keep their height');
    chip('Bar')!.click();
    await settle();
    expect(previews.at(-1)).toEqual({ sliders: { style: 'bar', words: 'none', reading: 'bar' } });
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('3 changes');
    button('Save')!.click();
    await settle();
    expect(handle.settings().sliders).toEqual({ style: 'bar', words: 'none', reading: 'bar' });
    panel.remove();
    // someone who is not an administrator reads it, and changes nothing
    const guest = await mount(false);
    const theirs = [...guest.root.querySelectorAll<HTMLElement>('.pn-card')].find(
      (c) => c.querySelector('.fv-card__title')?.textContent?.trim() === 'Sliders',
    )!;
    expect(theirs.querySelector('button.fv-option')).toBeNull();
    expect(theirs.querySelector('.pn-chips--static')).not.toBeNull();
    guest.panel.remove();
  });

  it('lets the house choose how Home Assistant’s fields look, one box with no line until chosen', async () => {
    const { panel, root, button, handle, previews, settle } = await mount();
    const card = () =>
      [...root.querySelectorAll<HTMLElement>('.pn-card')].find(
        (c) => c.querySelector('.fv-card__title')?.textContent?.trim() === 'Fields',
      )!;
    const tile = (value: string) =>
      [...card().querySelectorAll<HTMLElement>('.fv-option')].find(
        (t) => t.querySelector('.fv-option__value')?.textContent?.trim() === value,
      );
    // a tile each, Home Assistant's own among them; soft from the factory
    expect(card().textContent).toContain('In Home Assistant’s forms and dialogs');
    expect(
      [...card().querySelectorAll('.fv-option__value')].map((v) => v.textContent?.trim()),
    ).toEqual(['Soft', 'Outline', 'Filled with outline', 'Home Assistant’s']);
    expect(tile('Soft')?.classList.contains('is-active')).toBe(true);
    expect(tile('Outline')?.textContent).toContain('Line, no fill');
    tile('Home Assistant’s')!.click();
    await settle();
    expect(tile('Home Assistant’s')?.classList.contains('is-active')).toBe(true);
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Fields · Home Assistant’s',
    );
    // shown on the page at once, saved only from the bar
    expect(previews.at(-1)).toEqual({ fields: 'ha' });
    button('Save')!.click();
    await settle();
    expect(handle.settings().fields).toBe('ha');
    panel.remove();
    // someone who is not an administrator reads it, and changes nothing
    const guest = await mount(false);
    const theirs = [...guest.root.querySelectorAll<HTMLElement>('.pn-card')].find(
      (c) => c.querySelector('.fv-card__title')?.textContent?.trim() === 'Fields',
    )!;
    expect(theirs.querySelector('button.fv-option')).toBeNull();
    guest.panel.remove();
  });

  it('lets the house choose the page behind every dashboard’s cards: plain until chosen, the chosen kind’s rows alone (1.19, #155)', async () => {
    const { panel, root, row, button, handle, settle } = await mount();
    (panel as unknown as { content: number }).content = 400;
    await settle();
    const card = () =>
      [...root.querySelectorAll<HTMLElement>('.pn-card')].find(
        (c) => c.querySelector('.fv-card__title')?.textContent?.trim() === 'Background',
      )!;
    const tile = (value: string) =>
      [...card().querySelectorAll<HTMLElement>('.fv-option')].find(
        (t) => t.querySelector('.fv-option__value')?.textContent?.trim() === value,
      );
    const typed = async (input: HTMLInputElement, text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('change'));
      await settle();
    };
    // plain, by default: nothing changes on upgrade; the card stands just above the cards' surface
    expect(['Plain', 'Gradient', 'Colour', 'Image'].map((v) => !!tile(v))).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(tile('Plain')?.classList.contains('is-active')).toBe(true);
    const titles = [...root.querySelectorAll('.pn-card .fv-card__title')].map((t) =>
      t.textContent?.trim(),
    );
    expect(titles.indexOf('Background')).toBe(titles.indexOf('Cards') - 1);
    expect(card().querySelector('fluvy-ruler, .fv-field')).toBeNull();
    expect(root.querySelector('.pn-preview[fluvy-bg]')).toBeNull();
    // a picture: its address, its dim on a ruler at 40 %, its blur off; no address yet, the preview stays plain
    tile('Image')!.click();
    await settle();
    const field = card().querySelector<HTMLInputElement>('.pn-picture input')!;
    expect(row('Dim')?.querySelector('.fv-row__value')?.textContent?.trim()).toBe('40 %');
    expect(row('Blur')?.querySelector('.fv-switch')?.getAttribute('aria-checked')).toBe('false');
    expect(root.querySelector('.pn-preview[fluvy-bg]')).toBeNull();
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('Background · Image');
    // an address it cannot draw: the field says so while it is typed, and nothing is kept
    await typed(field, '/local/a (copy).jpg');
    expect(field.validationMessage).not.toBe('');
    expect(root.querySelector('.pn-preview[fluvy-bg]')).toBeNull();
    // one it draws: the preview's page wears it
    await typed(field, ' /local/backgrounds/dunes.jpg ');
    expect(field.validationMessage).toBe('');
    const preview = () => root.querySelector<HTMLElement>('.pn-preview[fluvy-bg]')!;
    expect(preview().getAttribute('fluvy-bg')).toBe('image');
    expect(preview().style.getPropertyValue('--fluvy-bg-image')).toBe(
      'url("/local/backgrounds/dunes.jpg")',
    );
    expect(preview().querySelector('.pn-preview__bg')).not.toBeNull();
    card()
      .querySelector('fluvy-ruler')!
      .dispatchEvent(new CustomEvent('fluvy-change', { detail: { value: 60 } }));
    row('Blur')?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(preview().hasAttribute('fluvy-bg-blur')).toBe(true);
    expect(preview().style.getPropertyValue('--fluvy-bg-dim')).toBe('60%');
    button('Save')!.click();
    await settle();
    expect(handle.settings().background).toEqual({
      type: 'image',
      colors: ['#dbe5d8'],
      image: '/local/backgrounds/dunes.jpg',
      dim: 60,
      blur: true,
    });
    // a colour, then two: the second's field only once asked for; a deep one gives the greeting the light ink
    tile('Colour')!.click();
    await settle();
    expect(card().querySelectorAll('.pn-hex').length).toBe(1);
    expect(card().querySelector('.pn-picture')).toBeNull();
    row('Two colours')?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(card().querySelectorAll('.pn-hex').length).toBe(2);
    await typed(card().querySelector<HTMLInputElement>('.pn-hex__input')!, '#1D4ED8');
    expect(preview().getAttribute('fluvy-bg')).toBe('color');
    expect(preview().style.getPropertyValue('--fluvy-bg-1')).toBe('#1d4ed8');
    expect(preview().style.getPropertyValue('--fluvy-bg-2')).toBe('#a9c2a4');
    expect(preview().style.getPropertyValue('--fluvy-page-ink')).toBe('#ffffff');
    panel.remove();
    // someone who is not an administrator reads it, and changes nothing
    const guest = await mount(false);
    const theirs = [...guest.root.querySelectorAll<HTMLElement>('.pn-card')].find(
      (c) => c.querySelector('.fv-card__title')?.textContent?.trim() === 'Background',
    )!;
    expect(theirs.querySelector('button.fv-option')).toBeNull();
    guest.panel.remove();
  });

  it('gives each automatic dashboard the house’s background or its own, saved in its strategy (1.19, #155)', async () => {
    const saved: { type: string; url_path?: string; config?: unknown }[] = [];
    const { panel, root, chip, button, settle } = await mount(true, {
      callWS: async (message: { type: string; url_path?: string | null; config?: unknown }) => {
        if (message.type === 'lovelace/config/save') {
          saved.push(message as never);
          return {};
        }
        if (message.type === 'lovelace/dashboards/list') return [];
        return message.type === 'lovelace/config' && message.url_path === 'fluvy-auto'
          ? { strategy: { type: 'custom:fluvy-home' } }
          : { views: [] };
      },
    });
    panel.tab = 'dashboard';
    (panel as unknown as { content: number }).content = 400;
    await settle();
    const tile = (value: string) =>
      [...root.querySelectorAll<HTMLElement>('.fv-option')].find(
        (t) => t.querySelector('.fv-option__value')?.textContent?.trim() === value,
      );
    // as the house, by default: its strategy says nothing of it, and no tile is offered
    expect(chip('As the house')?.classList.contains('is-active')).toBe(true);
    expect(tile('Gradient')).toBeUndefined();
    chip('Its own')!.click();
    await settle();
    tile('Gradient')!.click();
    await settle();
    expect(root.querySelector('.pn-preview[fluvy-bg="gradient"]')).not.toBeNull();
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Fluvy auto · Background',
    );
    button('Save')!.click();
    await settle();
    await settle();
    expect(saved.at(-1)).toEqual({
      type: 'lovelace/config/save',
      url_path: 'fluvy-auto',
      config: {
        strategy: {
          type: 'custom:fluvy-home',
          background: { type: 'gradient', colors: ['#dbe5d8'], image: '', dim: 40, blur: false },
        },
      },
    });
    panel.remove();
  });

  it('lets the house draw a card out of reach as when off, dashed until chosen (#126)', async () => {
    const { panel, root, button, handle, previews, settle } = await mount();
    const card = [...root.querySelectorAll<HTMLElement>('.pn-card')].find(
      (c) => c.querySelector('.fv-card__title')?.textContent?.trim() === 'Cards',
    )!;
    const chip = (words: string) =>
      [...card.querySelectorAll<HTMLElement>('.fv-chip')].find(
        (c) => c.textContent?.trim() === words,
      );
    // dashed, by default: nothing changes on upgrade
    expect(
      [...card.querySelectorAll('.pn-label')].map((label) => label.textContent?.trim()),
    ).toContain('When unavailable');
    expect(chip('Dashed')?.classList.contains('is-active')).toBe(true);
    expect(chip('As when off')?.classList.contains('is-active')).toBe(false);
    chip('As when off')?.click();
    await settle();
    expect(chip('As when off')?.classList.contains('is-active')).toBe(true);
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Cards · When unavailable · As when off',
    );
    // shown on every card at once, saved only from the bar
    expect(previews.at(-1)).toEqual({ cards: { ...HOUSE_DEFAULTS.cards, unavailable: 'quiet' } });
    button('Save')!.click();
    await settle();
    expect(handle.settings().cards.unavailable).toBe('quiet');
    panel.remove();
    // someone who is not an administrator reads it, and changes nothing
    const guest = await mount(false);
    const theirs = [...guest.root.querySelectorAll<HTMLElement>('.pn-card')].find(
      (c) => c.querySelector('.fv-card__title')?.textContent?.trim() === 'Cards',
    )!;
    expect(theirs.querySelector('.pn-chips--static')).not.toBeNull();
    [...theirs.querySelectorAll<HTMLElement>('.fv-chip')].at(-1)?.click();
    await guest.settle();
    expect(guest.previews.at(-1)).not.toEqual(
      expect.objectContaining({ cards: expect.anything() }),
    );
    guest.panel.remove();
  });

  it('lets the house draw a tile’s icon at rest grey, the accent until chosen (1.28, #321)', async () => {
    const { panel, root, button, handle, previews, settle } = await mount();
    const card = [...root.querySelectorAll<HTMLElement>('.pn-card')].find(
      (c) => c.querySelector('.fv-card__title')?.textContent?.trim() === 'Cards',
    )!;
    const labels = [...card.querySelectorAll('.pn-label')];
    const row = labels.find((label) => label.textContent?.trim() === 'Icons at rest')
      ?.nextElementSibling as HTMLElement;
    const chip = (words: string) =>
      [...row.querySelectorAll<HTMLElement>('.fv-chip')].find(
        (c) => c.textContent?.trim() === words,
      );
    // the accent, by default: nothing changes on upgrade
    expect(chip('Accent')?.classList.contains('is-active')).toBe(true);
    expect(chip('Neutral')?.classList.contains('is-active')).toBe(false);
    chip('Neutral')?.click();
    await settle();
    expect(chip('Neutral')?.classList.contains('is-active')).toBe(true);
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Cards · Icons at rest · Neutral',
    );
    // shown on every card at once, saved only from the bar
    expect(previews.at(-1)).toEqual({ cards: { ...HOUSE_DEFAULTS.cards, restIcon: 'neutral' } });
    button('Save')!.click();
    await settle();
    expect(handle.settings().cards.restIcon).toBe('neutral');
    panel.remove();
  });

  it('lets the house say when the devices show their state’s colour and as what, never until chosen (1.22, #196)', async () => {
    const { panel, root, button, handle, previews, settle } = await mount();
    const card = () =>
      [...root.querySelectorAll<HTMLElement>('.pn-card')].find(
        (c) => c.querySelector('.fv-card__title')?.textContent?.trim() === 'Cards',
      )!;
    const labels = () =>
      [...card().querySelectorAll('.pn-label')].map((label) => label.textContent?.trim());
    /** A chip of the row under a label of the card's. */
    const chip = (label: string, words: string) => {
      const above = [...card().querySelectorAll('.pn-label')].find(
        (l) => l.textContent?.trim() === label,
      );
      return [...(above?.nextElementSibling?.querySelectorAll<HTMLElement>('.fv-chip') ?? [])].find(
        (c) => c.textContent?.trim() === words,
      );
    };
    // never, by default: nothing changes on upgrade; as what is a choice only while they show it
    expect(labels()).toContain('Devices show their state’s colour');
    expect(labels()).not.toContain('Shown as');
    expect(
      chip('Devices show their state’s colour', 'Never')?.classList.contains('is-active'),
    ).toBe(true);
    chip('Devices show their state’s colour', 'When active')!.click();
    await settle();
    expect(labels()).toContain('Shown as');
    expect(chip('Shown as', 'Wash')?.classList.contains('is-active')).toBe(true);
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Cards · Devices show their state’s colour · When active',
    );
    chip('Shown as', 'Edge')!.click();
    await settle();
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('2 changes');
    // shown on every card at once, saved only from the bar
    expect(previews.at(-1)).toEqual({ stateTint: 'on', stateTintStyle: 'edge' });
    button('Save')!.click();
    await settle();
    expect([handle.settings().stateTint, handle.settings().stateTintStyle]).toEqual(['on', 'edge']);
    panel.remove();
    // someone who is not an administrator reads it, and changes nothing
    const guest = await mount(false);
    const theirs = [...guest.root.querySelectorAll<HTMLElement>('.pn-card')].find(
      (c) => c.querySelector('.fv-card__title')?.textContent?.trim() === 'Cards',
    )!;
    [...theirs.querySelectorAll<HTMLElement>('.fv-chip')].at(-1)?.click();
    await guest.settle();
    expect(guest.previews.at(-1)).not.toEqual(expect.objectContaining({ stateTint: 'always' }));
    guest.panel.remove();
  });

  it('lets the house draw every card without its border, drawn until chosen (1.19, #171)', async () => {
    const { panel, root, row, button, handle, previews, settle } = await mount();
    // drawn, by default: nothing changes on upgrade
    const border = () => row('Border')?.querySelector('.fv-switch');
    expect(row('Border')?.textContent).toContain('The hairline round every card and tile');
    expect(border()?.getAttribute('aria-checked')).toBe('true');
    row('Border')?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(border()?.getAttribute('aria-checked')).toBe('false');
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('Cards · Border · Off');
    // shown on every card at once, saved only from the bar
    expect(previews.at(-1)).toEqual({
      cards: { ...HOUSE_DEFAULTS.cards, border: false },
    });
    button('Save')!.click();
    await settle();
    expect(handle.settings().cards.border).toBe(false);
    panel.remove();
    // someone who is not an administrator reads it, and changes nothing
    const guest = await mount(false);
    guest.row('Border')?.querySelector<HTMLElement>('.fv-hit')?.click();
    await guest.settle();
    expect(guest.previews.at(-1)).not.toEqual(
      expect.objectContaining({ cards: expect.anything() }),
    );
    guest.panel.remove();
  });

  it('lets the house dress Home Assistant’s own cards as its own, off until chosen (1.28, #333)', async () => {
    const { panel, root, row, button, handle, previews, settle } = await mount();
    const native = () => row('Home Assistant’s cards too');
    // off, by default: nothing changes on upgrade; it says what follows and what else does
    expect(native()?.textContent).toContain(
      'See-through and border as above, on the dashboards; most HACS cards too',
    );
    expect(native()?.querySelector('.fv-switch')?.getAttribute('aria-checked')).toBe('false');
    native()?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(native()?.querySelector('.fv-switch')?.getAttribute('aria-checked')).toBe('true');
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Cards · Home Assistant’s cards too · On',
    );
    // shown on the dashboards at once, saved only from the bar
    expect(previews.at(-1)).toEqual({ cards: { ...HOUSE_DEFAULTS.cards, native: true } });
    button('Save')!.click();
    await settle();
    expect(handle.settings().cards.native).toBe(true);
    panel.remove();
    // someone who is not an administrator reads it, and changes nothing
    const guest = await mount(false);
    guest.row('Home Assistant’s cards too')?.querySelector<HTMLElement>('.fv-hit')?.click();
    await guest.settle();
    expect(guest.previews.at(-1)).not.toEqual(
      expect.objectContaining({ cards: expect.anything() }),
    );
    guest.panel.remove();
  });

  it('previews the section gap, saves it and restores the default without a stored override', async () => {
    const { panel, root, button, handle, previews, settle } = await mount();
    const choose = async (label: string) => {
      const row = [...root.querySelectorAll('.pn-label')].find(
        (item) => item.textContent?.trim() === 'Grid spacing (px)',
      )!.nextElementSibling!;
      [...row.querySelectorAll<HTMLElement>('.fv-chip')]
        .find((item) => item.textContent?.trim() === label)!
        .click();
      await settle();
    };
    await choose('8');
    expect(previews.at(-1)).toEqual({ cards: { ...HOUSE_DEFAULTS.cards, gridGap: 8 } });
    button('Save')!.click();
    await settle();
    expect(handle.settings().cards.gridGap).toBe(8);
    await choose('16');
    button('Save')!.click();
    await settle();
    expect(handle.settings().cards).toEqual(HOUSE_DEFAULTS.cards);
    panel.remove();
  });

  it('lets the house make every card as tall as its row, off until chosen (1.27, #276)', async () => {
    const { panel, root, row, button, handle, previews, settle } = await mount();
    // off, by default: nothing changes on upgrade
    const stretch = () => row('As tall as their row')?.querySelector('.fv-switch');
    expect(row('As tall as their row')?.textContent).toContain('Cards side by side in a section');
    expect(stretch()?.getAttribute('aria-checked')).toBe('false');
    row('As tall as their row')?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(stretch()?.getAttribute('aria-checked')).toBe('true');
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Cards · As tall as their row · On',
    );
    // shown on every card at once, saved only from the bar
    expect(previews.at(-1)).toEqual({
      cards: { ...HOUSE_DEFAULTS.cards, stretch: true },
    });
    button('Save')!.click();
    await settle();
    expect(handle.settings().cards.stretch).toBe(true);
    panel.remove();
    // someone who is not an administrator reads it, and changes nothing
    const guest = await mount(false);
    guest.row('As tall as their row')?.querySelector<HTMLElement>('.fv-hit')?.click();
    await guest.settle();
    expect(guest.previews.at(-1)).not.toEqual(
      expect.objectContaining({ cards: expect.anything() }),
    );
    guest.panel.remove();
  });

  it('lets the house show the levels in Fluvy’s icons, off until chosen (1.23, #226)', async () => {
    const { panel, root, row, button, handle, previews, settle } = await mount();
    const name = 'Icons show their level';
    // off, by default: nothing changes on upgrade
    const levels = () => row(name)?.querySelector('.fv-switch');
    expect(row(name)?.textContent).toContain(
      'A battery’s charge, a signal’s bars, a valve open or shut',
    );
    expect(levels()?.getAttribute('aria-checked')).toBe('false');
    row(name)?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(levels()?.getAttribute('aria-checked')).toBe('true');
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Cards · Icons show their level · On',
    );
    // shown on every card at once, saved only from the bar
    expect(previews.at(-1)).toEqual({ levelIcons: true });
    button('Save')!.click();
    await settle();
    expect(handle.settings().levelIcons).toBe(true);
    panel.remove();
    // someone who is not an administrator reads it, and changes nothing
    const guest = await mount(false);
    guest.row(name)?.querySelector<HTMLElement>('.fv-hit')?.click();
    await guest.settle();
    expect(guest.previews.at(-1)).not.toEqual(expect.objectContaining({ levelIcons: false }));
    guest.panel.remove();
  });

  it('lets the house wear the colours its cards name as they are named, off until chosen (1.25, #250)', async () => {
    const { panel, root, row, button, handle, previews, settle } = await mount();
    const name = 'Exact colours';
    // off, by default: nothing changes on upgrade
    const exact = () => row(name)?.querySelector('.fv-switch');
    expect(row(name)?.textContent).toContain(
      'Colour names as Home Assistant draws them and a hex as typed, not the palette’s shades',
    );
    expect(exact()?.getAttribute('aria-checked')).toBe('false');
    row(name)?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(exact()?.getAttribute('aria-checked')).toBe('true');
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Cards · Exact colours · On',
    );
    // shown on every card at once, saved only from the bar
    expect(previews.at(-1)).toEqual({ exactColors: true });
    button('Save')!.click();
    await settle();
    expect(handle.settings().exactColors).toBe(true);
    panel.remove();
    // someone who is not an administrator reads it, and changes nothing
    const guest = await mount(false);
    guest.row(name)?.querySelector<HTMLElement>('.fv-hit')?.click();
    await guest.settle();
    expect(guest.previews.at(-1)).not.toEqual(expect.objectContaining({ exactColors: false }));
    guest.panel.remove();
  });

  it('lets the house make the dialogs as see-through as its cards, off until chosen and said only where it can act (1.27, #289)', async () => {
    const { panel, root, row, button, handle, previews, settle } = await mount();
    const name = 'See-through dialogs';
    // solid cards, or the look on the dashboards alone: nothing for the dialogs to wear, no row
    expect(row(name)).toBeUndefined();
    await handle.store.saveHouse({ cards: { ...HOUSE_DEFAULTS.cards, opacity: 60 } });
    await settle();
    expect(row(name)).toBeUndefined();
    await handle.store.saveHouse({ scope: 'everywhere' });
    await settle();
    // off, by default: nothing changes on upgrade; its floor said in its words, the figure held to its sign
    const glass = () => row(name)?.querySelector('.fv-switch');
    expect(row(name)?.textContent).toContain(
      'Home Assistant’s dialogs and Fluvy’s sheets, never under 75 %',
    );
    expect(glass()?.getAttribute('aria-checked')).toBe('false');
    row(name)?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(glass()?.getAttribute('aria-checked')).toBe('true');
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Cards · See-through dialogs · On',
    );
    // shown on the page at once, saved only from the bar
    expect(previews.at(-1)).toEqual({ seeThroughDialogs: true });
    button('Save')!.click();
    await settle();
    expect(handle.settings().seeThroughDialogs).toBe(true);
    panel.remove();
  });

  it('lets the house choose which sheets show their last 24 hours, every kind until chosen (1.25, #243)', async () => {
    const { panel, root, row, button, handle, settle } = await mount();
    const label = 'Sheets show their last 24 hours';
    /** The kinds' chips under the sheets' row; none while the row is off. */
    const chips = () => {
      const title = [...root.querySelectorAll('.pn-label')].find(
        (p) => p.textContent?.trim() === label,
      );
      return title
        ? [...title.nextElementSibling!.querySelectorAll<HTMLElement>('.fv-chip')]
        : null;
    };
    /** …each with its words and whether it is chosen. */
    const kinds = () =>
      chips()?.map((chip) => [chip.textContent?.trim(), chip.classList.contains('is-active')]) ??
      null;
    const tap = (word: string) =>
      chips()!
        .find((chip) => chip.textContent?.trim() === word)!
        .click();
    // every kind, by default: nothing changes on upgrade
    expect(kinds()).toEqual([
      ['Lights', true],
      ['Climate', true],
      ['Blinds', true],
      ['Media', true],
      ['Fans', true],
    ]);
    tap('Media');
    await settle();
    tap('Fans');
    await settle();
    expect(kinds()?.map(([, on]) => on)).toEqual([true, true, true, false, false]);
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Details sheets · Sheets show their last 24 hours · Lights, Climate, Blinds',
    );
    button('Save')!.click();
    await settle();
    // the devices' days kept as they were, their sheets not opened: no chip of theirs was offered
    expect(handle.settings().sheetsHistory).toEqual([
      'light',
      'climate',
      'cover',
      ...DEVICE_SHEET_KINDS,
    ]);
    // the sheets off: Home Assistant's dialog has no such day to choose
    row('Fluvy’s details sheets')?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(kinds()).toBeNull();
    panel.remove();
    // someone who is not an administrator reads it, and changes nothing
    const guest = await mount(false);
    [...guest.root.querySelectorAll<HTMLElement>('.fv-chip')]
      .find((chip) => chip.textContent?.trim() === 'Lights')
      ?.click();
    await guest.settle();
    expect(guest.root.querySelector('.pn-bar')).toBeNull();
    guest.panel.remove();
  });

  it('lets the house choose which sheets keep their dial, every kind until chosen (1.26, #258)', async () => {
    const { panel, root, row, button, handle, settle } = await mount();
    const label = 'Sheets with a dial';
    /** The kinds' chips under the row's label, each with its words and whether it is chosen; none while the sheets are off. */
    const chips = () => {
      const title = [...root.querySelectorAll('.pn-label')].find(
        (p) => p.textContent?.trim() === label,
      );
      return title
        ? [...title.nextElementSibling!.querySelectorAll<HTMLElement>('.fv-chip')]
        : null;
    };
    const kinds = () =>
      chips()?.map((chip) => [chip.textContent?.trim(), chip.classList.contains('is-active')]) ??
      null;
    // every kind, by default: nothing changes on upgrade
    expect(kinds()).toEqual([
      ['Lights', true],
      ['Climate', true],
      ['Blinds', true],
      ['Media', true],
      ['Fans', true],
    ]);
    // it stands under the row of the last 24 hours, and moves none of that row's
    const labels = [...root.querySelectorAll('.pn-label')].map((p) => p.textContent?.trim());
    expect(labels.indexOf(label)).toBe(labels.indexOf('Sheets show their last 24 hours') + 1);
    chips()!
      .find((chip) => chip.textContent?.trim() === 'Blinds')!
      .click();
    await settle();
    expect(kinds()?.map(([, on]) => on)).toEqual([true, true, false, true, true]);
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Details sheets · Sheets with a dial · Lights, Climate, Media, Fans',
    );
    button('Save')!.click();
    await settle();
    expect(handle.settings().sheetsDial).toEqual(['light', 'climate', 'media', 'fan']);
    expect(handle.settings().sheetsHistory).toEqual([...SHEET_KINDS, ...DEVICE_SHEET_KINDS]);
    // none chosen is every sheet on a ruler
    for (const word of ['Lights', 'Climate', 'Media', 'Fans']) {
      chips()!
        .find((chip) => chip.textContent?.trim() === word)!
        .click();
      await settle();
    }
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Details sheets · Sheets with a dial · None',
    );
    // the sheets off: Home Assistant's dialog has no dial of ours to keep
    row('Fluvy’s details sheets')?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(kinds()).toBeNull();
    panel.remove();
  });

  it('lets the house have a light group’s sheet list its lights, off until chosen (1.27, #280)', async () => {
    const { panel, row, button, handle, settle, root } = await mount();
    const members = 'A group’s sheet lists its lights';
    const switched = () => row(members)?.querySelector('.fv-switch')?.getAttribute('aria-checked');
    // off, by default: nothing changes on upgrade
    expect(switched()).toBe('false');
    row(members)?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(switched()).toBe('true');
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Details sheets · A group’s sheet lists its lights · On',
    );
    button('Save')!.click();
    await settle();
    expect(handle.settings().sheetsMembers).toBe(true);
    // the sheets off: Home Assistant's dialog lists no lamps
    row('Fluvy’s details sheets')?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(row(members)).toBeUndefined();
    panel.remove();
    // someone who is not an administrator reads it, and changes nothing
    const guest = await mount(false);
    guest.row(members)?.querySelector<HTMLElement>('.fv-hit')?.click();
    await guest.settle();
    expect(guest.root.querySelector('.pn-bar')).toBeNull();
    guest.panel.remove();
  });

  it('lets the house choose which kinds of device open a sheet, none until chosen, each one’s day offered while it opens (1.27, #289)', async () => {
    const { panel, root, row, button, handle, settle } = await mount();
    /** The chips under a label, each with its words and whether it is chosen; none while the sheets are off. */
    const chips = (label: string) => {
      const title = [...root.querySelectorAll('.pn-label')].find(
        (p) => p.textContent?.trim() === label,
      );
      return title
        ? [...title.nextElementSibling!.querySelectorAll<HTMLElement>('.fv-chip')]
        : null;
    };
    const kinds = (label: string) =>
      chips(label)?.map((chip) => [
        chip.textContent?.trim(),
        chip.classList.contains('is-active'),
      ]) ?? null;
    const tap = (label: string, word: string) =>
      chips(label)!
        .find((chip) => chip.textContent?.trim() === word)!
        .click();
    const devices = 'Devices with a sheet';
    const days = 'Sheets show their last 24 hours';
    // none, by default: nothing changes on upgrade; the devices first, the days offered the five alone
    expect(kinds(devices)).toEqual([
      ['Vacuum', false],
      ['Lock', false],
      ['Alarm', false],
      ['Camera', false],
      ['3D printer', false],
      ['Appliance', false],
      ['Vehicle', false],
    ]);
    const labels = [...root.querySelectorAll('.pn-label')].map((p) => p.textContent?.trim());
    expect(labels.indexOf(devices)).toBe(labels.indexOf(days) - 1);
    expect(kinds(days)?.map(([word]) => word)).toEqual([
      'Lights',
      'Climate',
      'Blinds',
      'Media',
      'Fans',
    ]);
    // a car's sheet and a camera's: the car's day offered, on as every day is; a camera's has none
    tap(devices, 'Vehicle');
    await settle();
    tap(devices, 'Camera');
    await settle();
    expect(kinds(days)?.slice(5)).toEqual([['Vehicle', true]]);
    const bar = () => root.querySelector('.pn-bar__text')?.textContent?.trim();
    expect(bar()).toBe('Details sheets · Devices with a sheet · Camera, Vehicle');
    button('Save')!.click();
    await settle();
    expect(handle.settings().sheetsDevices).toEqual(['camera', 'vehicle']);
    // its day taken away, said among the days offered; the rest of the devices' kept as they were
    tap(days, 'Vehicle');
    await settle();
    expect(bar()).toBe(
      'Details sheets · Sheets show their last 24 hours · Lights, Climate, Blinds, Media, Fans',
    );
    button('Save')!.click();
    await settle();
    expect(handle.settings().sheetsHistory).toEqual([
      ...SHEET_KINDS,
      ...DEVICE_SHEET_KINDS.filter((kind) => kind !== 'vehicle'),
    ]);
    // the sheets off: Home Assistant's dialog opens for every kind
    row('Fluvy’s details sheets')?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(kinds(devices)).toBeNull();
    panel.remove();
    // someone who is not an administrator reads them, and changes nothing
    const guest = await mount(false);
    [...guest.root.querySelectorAll<HTMLElement>('.fv-chip')]
      .find((chip) => chip.textContent?.trim() === 'Lock')
      ?.click();
    await guest.settle();
    expect(guest.root.querySelector('.pn-bar')).toBeNull();
    guest.panel.remove();
  });

  it('lets the house give Home Assistant’s history back in its details dialog, ours until then (1.20, #162)', async () => {
    const { panel, root, row, button, handle, settle } = await mount();
    await handle.store.saveHouse({ scope: 'everywhere' });
    panel.tab = 'scope';
    await settle();
    const name = 'Our chart in the details dialog';
    const ours = () => row(name)?.querySelector('.fv-switch');
    expect(ours()?.getAttribute('aria-checked')).toBe('true');
    row(name)?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(ours()?.getAttribute('aria-checked')).toBe('false');
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Our chart in the details dialog · Off',
    );
    button('Save')!.click();
    await settle();
    expect(handle.settings().details).toBe(false);
    panel.remove();
  });

  it('lets the house order its rooms: each list’s own until it says, Home Assistant’s, A to Z, or its own by drag and by arrows (1.21, #189)', async () => {
    const house = {
      areas: {
        living: { area_id: 'living', name: 'Living room', floor_id: 'ground' },
        kitchen: { area_id: 'kitchen', name: 'Kitchen', floor_id: 'ground' },
        attic: { area_id: 'attic', name: 'Attic' },
      },
      floors: { ground: { floor_id: 'ground', name: 'Ground floor', level: 0 } },
    };
    const { panel, root, chip, button, handle, settle } = await mount(true, house);
    panel.tab = 'dashboard';
    await settle();
    const bar = () => root.querySelector('.pn-bar__text')?.textContent?.trim();
    const chosen = () =>
      ['Automatic', 'As in Home Assistant', 'A to Z', 'Your own'].filter((word) =>
        chip(word)?.classList.contains('is-active'),
      );
    const rooms = () =>
      [...root.querySelectorAll('.pn-room .fv-row__title')].map((title) =>
        title.textContent?.trim(),
      );
    const arrow = (room: string, way: 'up' | 'down') =>
      root.querySelector<HTMLButtonElement>(`.pn-room[data-room="${room}"] .pn-room__${way}`)!;
    const save = async () => {
      button('Save')!.click();
      await settle();
    };
    // each list's own order, as before: nothing to save, and no list of rooms
    expect(chosen()).toEqual(['Automatic']);
    expect(rooms()).toEqual([]);
    expect(bar()).toBeUndefined();
    chip('A to Z')!.click();
    await settle();
    expect(chosen()).toEqual(['A to Z']);
    expect(bar()).toBe('Rooms in order · A to Z');
    await save();
    expect(handle.settings().rooms).toEqual({ sort: 'name', order: [] });
    // their own: every room as a row, in the order they stood, each with its floor and its two arrows
    chip('Your own')!.click();
    await settle();
    expect(chosen()).toEqual(['Your own']);
    expect(rooms()).toEqual(['Attic', 'Kitchen', 'Living room']);
    expect(root.querySelector('.pn-room[data-room="kitchen"] .fv-row__sub')?.textContent).toBe(
      'Ground floor',
    );
    expect(root.querySelector('.pn-room[data-room="attic"] .fv-row__sub')).toBeNull();
    expect(root.querySelector('.pn-hint')?.textContent).toContain('Drag a room by its circle');
    expect(arrow('kitchen', 'up').getAttribute('aria-label')).toBe('Move Kitchen up');
    expect(arrow('kitchen', 'down').getAttribute('aria-label')).toBe('Move Kitchen down');
    // the first goes no higher, the last no lower
    expect(arrow('attic', 'up').disabled).toBe(true);
    expect(arrow('living', 'down').disabled).toBe(true);
    // an arrow moves its room a place, and the keyboard stays on it
    arrow('living', 'up').click();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await settle();
    expect(rooms()).toEqual(['Attic', 'Living room', 'Kitchen']);
    expect(root.activeElement).toBe(arrow('living', 'up'));
    // at the top its arrow up is gone: the other takes the focus
    arrow('living', 'up').click();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await settle();
    expect(rooms()).toEqual(['Living room', 'Attic', 'Kitchen']);
    expect(root.activeElement).toBe(arrow('living', 'down'));
    // a drag is Home Assistant's own sortable's: it says where the room went
    root
      .querySelector('ha-sortable')!
      .dispatchEvent(new CustomEvent('item-moved', { detail: { oldIndex: 2, newIndex: 0 } }));
    await settle();
    expect(rooms()).toEqual(['Kitchen', 'Living room', 'Attic']);
    expect(bar()).toBe('Rooms in order · Your own');
    await save();
    // every room named, the rest of the house's sort kept for a room added later
    expect(handle.settings().rooms).toEqual({
      sort: 'name',
      order: ['kitchen', 'living', 'attic'],
    });
    // Home Assistant's order drops theirs
    chip('As in Home Assistant')!.click();
    await settle();
    expect(rooms()).toEqual([]);
    await save();
    expect(handle.settings().rooms).toEqual({ sort: 'home_assistant', order: [] });
    chip('Automatic')!.click();
    await settle();
    await save();
    expect(handle.settings().rooms).toEqual({ sort: 'auto', order: [] });
    panel.remove();
    // someone who is not an administrator reads the house's order and moves nothing
    const guest = await mount(false, house);
    await guest.handle.store.saveHouse({ rooms: { sort: 'auto', order: ['kitchen', 'attic'] } });
    guest.panel.tab = 'dashboard';
    await guest.settle();
    expect(
      [...guest.root.querySelectorAll('.pn-room .fv-row__title')].map((title) =>
        title.textContent?.trim(),
      ),
    ).toEqual(['Kitchen', 'Attic', 'Living room']);
    expect(guest.root.querySelector('.pn-room .fv-round')).toBeNull();
    guest.chip('A to Z')!.click();
    await guest.settle();
    expect(guest.root.querySelector('.pn-bar')).toBeNull();
    guest.panel.remove();
    // a house of one room has no order to choose
    const one = await mount(true, { areas: { hall: { area_id: 'hall', name: 'Hall' } } });
    one.panel.tab = 'dashboard';
    await one.settle();
    expect(one.chip('A to Z')).toBeUndefined();
    one.panel.remove();
  });

  it('gathers what a card opens in a Details sheets card of its own, with the way to this device’s width (#307)', async () => {
    localStorage.setItem('fluvy:device', JSON.stringify({ version: 1, sheets: 'full' }));
    const { panel, root, row, settle } = await mount();
    const titled = (title: string) =>
      [...root.querySelectorAll<HTMLElement>('.pn-card')].find(
        (card) => card.querySelector('.fv-card__title')?.textContent?.trim() === title,
      );
    const titles = (card: HTMLElement | undefined) =>
      [...(card?.querySelectorAll('.fv-row__title, .pn-label') ?? [])].map((one) =>
        one.textContent?.trim(),
      );
    const sheets = titled('Details sheets');
    // right after the cards' surface, whose card keeps the surface alone
    expect(sheets?.previousElementSibling).toBe(titled('Cards'));
    expect(titles(sheets)).toEqual([
      'Fluvy’s details sheets',
      'Devices with a sheet',
      'Sheets show their last 24 hours',
      'Sheets with a dial',
      'A group’s sheet lists its lights',
      'This device',
    ]);
    expect(titles(titled('Cards'))).not.toContain('Fluvy’s details sheets');
    // this device's width said where it is set, and a tap opens it there
    const device = row('This device')!;
    expect(device.querySelector('.fv-row__sub')?.textContent?.trim()).toBe('Sheets · Full width');
    device.click();
    await settle();
    expect(panel.tab).toBe('preferences');
    expect(root.querySelector('#device .fv-card__title')?.textContent?.trim()).toBe('This device');
    panel.remove();
    localStorage.removeItem('fluvy:device');
  });

  it('lets the house keep Home Assistant’s details dialog, Fluvy’s sheets until then (1.20, #162)', async () => {
    const { panel, root, row, button, handle, settle } = await mount();
    const name = 'Fluvy’s details sheets';
    const sheets = () => row(name)?.querySelector('.fv-switch');
    // Fluvy's own sheets, by default: said on upgrade
    expect(row(name)?.textContent).toContain(
      'For a light, a thermostat, a cover, a player or a fan; off opens Home Assistant’s dialog',
    );
    expect(sheets()?.getAttribute('aria-checked')).toBe('true');
    row(name)?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(sheets()?.getAttribute('aria-checked')).toBe('false');
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Details sheets · Fluvy’s details sheets · Off',
    );
    button('Save')!.click();
    await settle();
    expect(handle.settings().sheets).toBe('home-assistant');
    // and back
    row(name)?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    button('Save')!.click();
    await settle();
    expect(handle.settings().sheets).toBe('fluvy');
    panel.remove();
    // someone who is not an administrator reads it, and changes nothing
    const guest = await mount(false);
    guest.row(name)?.querySelector<HTMLElement>('.fv-hit')?.click();
    await guest.settle();
    expect(guest.row(name)?.querySelector('.fv-switch')?.getAttribute('aria-checked')).toBe('true');
    guest.panel.remove();
  });

  it('lets the house give each status a colour of its own, the palette’s until then (1.9)', async () => {
    const { panel, root, button, handle, previews, settle } = await mount();
    const card = () =>
      [...root.querySelectorAll<HTMLElement>('.pn-card')].find(
        (c) => c.querySelector('.fv-card__title')?.textContent?.trim() === 'Status colours',
      )!;
    /** A status's block: its label, its Auto · Custom chips, and (Custom) its dots, its field, its line. */
    const block = (status: string) => {
      const label = [...card().querySelectorAll<HTMLElement>('.pn-label')].find(
        (p) => p.textContent?.trim() === status,
      )!;
      const parts: HTMLElement[] = [];
      for (let el = label.nextElementSibling; el && !el.classList.contains('pn-label');)
        el = (parts.push(el as HTMLElement), el.nextElementSibling);
      const find = (selector: string) => parts.find((part) => part.matches(selector));
      return {
        chip: (text: string) =>
          [...(find('.fv-chips')?.querySelectorAll<HTMLElement>('.fv-chip') ?? [])].find(
            (c) => c.textContent?.trim() === text,
          )!,
        dots: find('.pn-dots'),
        hex: find('.pn-hex')?.querySelector<HTMLInputElement>('.pn-hex__input'),
        line: find('.pn-hint')?.textContent?.trim(),
      };
    };
    const worn = () =>
      [...((panel.shadowRoot as ShadowRoot).adoptedStyleSheets ?? [])]
        .flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText))
        .join('');
    // four statuses, each the palette's: nothing changes on upgrade
    for (const status of ['Warning', 'Danger', 'Success', 'Notice']) {
      expect(block(status).chip('Auto').classList.contains('is-active'), status).toBe(true);
      expect(block(status).dots, status).toBeUndefined();
    }
    // Custom: the warning starts on #47's orange, shown on the panel and the page at once, saved from the bar
    block('Warning').chip('Custom').click();
    await settle();
    expect(previews.at(-1)).toEqual({ statuses: { warning: '#dc630b' } });
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Status colours · Warning · #dc630b',
    );
    expect(block('Warning').dots?.querySelectorAll('.pn-dot').length).toBe(6);
    expect(block('Warning').hex?.value).toBe('#dc630b');
    const orange = paletteOf('linen', { warning: '#dc630b' }).light.semantic.warning;
    expect(worn()).toMatch(new RegExp(`--fluvy-warning: ?${orange.ink}`));
    // a swatch, then any colour typed
    block('Warning').dots!.querySelectorAll<HTMLElement>('.pn-dot')[5]!.click();
    await settle();
    expect(previews.at(-1)).toEqual({ statuses: { warning: '#7048e8' } });
    const field = block('Warning').hex!;
    field.value = '#E8590C';
    field.dispatchEvent(new Event('change'));
    await settle();
    expect(previews.at(-1)).toEqual({ statuses: { warning: '#e8590c' } });
    // a danger in the warning's very colour: the panel says so under both, and turns nothing aside
    block('Danger').chip('Custom').click();
    await settle();
    expect(block('Danger').line).toBeUndefined();
    const danger = block('Danger').hex!;
    danger.value = '#e8590c';
    danger.dispatchEvent(new Event('change'));
    await settle();
    expect(previews.at(-1)).toEqual({ statuses: { warning: '#e8590c', danger: '#e8590c' } });
    expect(block('Danger').line).toBe('Close to Warning: the two may be mistaken for each other');
    expect(block('Warning').line).toBe('Close to Danger: the two may be mistaken for each other');
    expect(block('Success').line).toBeUndefined();
    block('Danger').chip('Auto').click();
    await settle();
    expect(block('Warning').line).toBeUndefined();
    button('Save')!.click();
    await settle();
    expect(handle.settings().statuses).toEqual({ warning: '#e8590c' });
    expect(root.querySelector('.pn-foot:not(.is-leaving) .pn-bar')).toBeNull();
    // back to the palette's: an edit, and the panel wears the palette's own again
    block('Warning').chip('Auto').click();
    await settle();
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Status colours · Warning · Auto',
    );
    expect(worn()).toMatch(
      new RegExp(`--fluvy-warning: ?${paletteOf('linen').light.semantic.warning.ink}`),
    );
    panel.remove();
    // someone who is not an administrator sees them, and changes nothing
    const guest = await mount(false);
    const guestCard = [...guest.root.querySelectorAll<HTMLElement>('.pn-card')].find(
      (c) => c.querySelector('.fv-card__title')?.textContent?.trim() === 'Status colours',
    )!;
    expect(guestCard.textContent).toContain('Only an administrator can change this');
    [...guestCard.querySelectorAll<HTMLElement>('.fv-chip')]
      .find((c) => c.textContent?.trim() === 'Custom')!
      .click();
    await guest.settle();
    expect(guest.previews.at(-1)).not.toEqual(
      expect.objectContaining({ statuses: expect.anything() }),
    );
    guest.panel.remove();
  });

  it('chooses the house’s charts like its look: a style and a gauge as tiles, what the style tunes, motion (1.11)', async () => {
    const { panel, root, chip, row, button, handle, previews, settle } = await mount();
    const host = panel as unknown as { content: number };
    panel.tab = 'charts';
    host.content = 288;
    await settle();
    const tile = (name: string) =>
      [...root.querySelectorAll<HTMLButtonElement>('.pn-tile')].find(
        (b) => b.querySelector('.pn-swatch__label')?.textContent?.trim() === name,
      )!;
    // the Details card's rows (the Time card's are every style's)
    const labels = () =>
      [...root.querySelectorAll('.pn-card')]
        .filter((card) => card.querySelector('.fv-card__title')?.textContent?.trim() === 'Details')
        .flatMap((card) => [...card.querySelectorAll('.pn-label')])
        .map((p) => p.textContent?.trim());
    // eight styles and eleven gauges (Fluvy's four controls, the seven that move, each on a reading of its kind), each
    // drawn by the engine; classic and ticks from the factory
    expect(root.querySelectorAll('.pn-art--style svg.fc-chart').length).toBe(8);
    expect(root.querySelectorAll('.pn-art--gauge').length).toBe(11);
    expect(root.querySelectorAll('.pn-art--gauge .fc-scene').length).toBe(7);
    // every row full: two a row on a phone, the eleventh gauge's row its own; four on a wide panel, the last three
    // gauges sharing theirs
    const rows = (kind: 'style' | 'gauge') =>
      [...root.querySelector(`.pn-art--${kind}`)!.closest('.pn-tiles')!.children].map(
        (line) => line.querySelectorAll('.pn-tile').length,
      );
    expect([rows('style'), rows('gauge')]).toEqual([
      [2, 2, 2, 2],
      [2, 2, 2, 2, 2, 1],
    ]);
    const wide = panel as unknown as { wide: boolean };
    wide.wide = true;
    host.content = 600;
    await settle();
    expect([rows('style'), rows('gauge')]).toEqual([
      [4, 4],
      [4, 4, 3],
    ]);
    wide.wide = false;
    host.content = 288;
    await settle();
    expect(tile('Classic').getAttribute('aria-pressed')).toBe('true');
    expect(tile('Ticks').getAttribute('aria-pressed')).toBe('true');
    // classic tunes nothing but motion: it says so, and offers no row
    expect(labels()).toEqual([]);
    expect(root.textContent).toContain('Classic is the chart as Fluvy has always drawn it');
    expect(row('Motion')).toBeDefined();
    // a style: on the panel's preview and every card of the page at once, saved from the bar
    tile('Soft').click();
    await settle();
    expect(previews.at(-1)).toEqual({ charts: { ...handle.settings().charts, style: 'soft' } });
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('Charts · Style · Soft');
    expect(root.querySelector('.fc-preview svg.fc-chart--soft')).not.toBeNull();
    // the rows the soft style draws with, none it does not (the waves are a moving gauge's)
    expect(labels()).toEqual([
      'Line',
      'Soft shadow',
      'Shadow strength',
      'Fill',
      'Gridlines',
      'Line’s end',
      'Now',
      'Bars’ ends',
      'Bubble',
    ]);
    tile('Bars').click();
    await settle();
    expect(labels()).toEqual(['Gridlines', 'Bars’ ends', 'Bubble']);
    tile('Soft').click();
    await settle();
    chip('Bold')!.click();
    await settle();
    chip('7 px')!.click();
    await settle();
    // a gauge that moves: its waves are the house's to tune
    tile('Liquid').click();
    await settle();
    expect(labels().at(-1)).toBe('Waves');
    tile('Ring').click();
    await settle();
    expect(labels()).not.toContain('Waves');
    expect(handle.settings().charts.style).toBe('classic');
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('4 changes');
    // motion off: the previews draw their resting frame
    row('Motion')!.querySelector<HTMLElement>('.fv-hit')!.click();
    await settle();
    expect(root.querySelectorAll('.fc-preview svg.fc-chart:not(.is-still)').length).toBe(0);
    expect(root.querySelectorAll('.pn-art--style svg.fc-chart.is-still').length).toBe(8);
    button('Save')!.click();
    await settle();
    expect(handle.settings().charts).toMatchObject({
      style: 'soft',
      gauge: 'ring',
      line: 'bold',
      glow: { offset: 7, opacity: 0.35 },
      animate: false,
    });
    expect(root.querySelector('.pn-foot:not(.is-leaving) .pn-bar')).toBeNull();
    panel.remove();
    // someone who is not an administrator reads them, and changes nothing
    const guest = await mount(false);
    guest.panel.tab = 'charts';
    await guest.settle();
    expect(guest.root.textContent).toContain('Only an administrator can change this');
    [...guest.root.querySelectorAll<HTMLButtonElement>('.pn-tile')]
      .find((b) => b.textContent?.includes('Glow'))!
      .click();
    await guest.settle();
    expect(guest.previews.at(-1)).not.toEqual(
      expect.objectContaining({ charts: expect.anything() }),
    );
    expect(guest.row('New set…')).toBeUndefined();
    guest.panel.remove();
  });

  it('chooses how much of the past every chart shows and how far apart its points stand, in every style (1.18)', async () => {
    const { panel, root, chip, button, handle, previews, settle } = await mount();
    panel.tab = 'charts';
    (panel as unknown as { content: number }).content = 288;
    await settle();
    const card = [...root.querySelectorAll('.pn-card')].find(
      (c) => c.querySelector('.fv-card__title')?.textContent?.trim() === 'Time',
    )!;
    const chips = () =>
      [...card.querySelectorAll('.fv-chip')].map(
        (c) => `${c.textContent?.trim()}${c.getAttribute('aria-pressed') === 'true' ? ' ✓' : ''}`,
      );
    expect([...card.querySelectorAll('.pn-label')].map((p) => p.textContent?.trim())).toEqual([
      'Time shown',
      'A point every',
    ]);
    // the last 12 hours, the points as each card's width draws them calmly: from the factory, classic or not
    expect(chips()).toEqual([
      '4 h',
      '12 h ✓',
      '24 h',
      '48 h',
      '7 d',
      'Automatic ✓',
      '5 min',
      '15 min',
      '30 min',
      '1 h',
    ]);
    expect(card.querySelector('.pn-hint')?.textContent).toContain('Home Assistant’s reading');
    chip('24 h')!.click();
    await settle();
    expect(previews.at(-1)).toEqual({ charts: { ...handle.settings().charts, window: 24 } });
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Charts · Time shown · 24 h',
    );
    chip('30 min')!.click();
    await settle();
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('2 changes');
    button('Save')!.click();
    await settle();
    expect(handle.settings().charts).toMatchObject({ window: 24, points: '30m' });
    panel.remove();
  });

  it('makes, checks, keeps, renames and lets go of the house’s own series colours (1.11)', async () => {
    const { panel, root, row, handle, settle } = await mount();
    panel.tab = 'charts';
    (panel as unknown as { content: number }).content = 288;
    await settle();
    const editor = () => root.querySelector<HTMLElement>('.pn-editor');
    const slots = () => [...editor()!.querySelectorAll<HTMLButtonElement>('.pn-slot')];
    const swatch = (name: string) =>
      editor()!.querySelector<HTMLButtonElement>(`.pn-dot[aria-label="${name}"]`)!;
    const custom = () => editor()!.querySelector<HTMLInputElement>('.pn-hex__input')!;
    const mark = () => editor()!.querySelector('.pn-mark')?.textContent?.trim();
    const set = (name: string) =>
      [...root.querySelectorAll<HTMLButtonElement>('.pn-set')].find(
        (b) => b.querySelector('.pn-custom__title')?.textContent?.trim() === name,
      );
    const saveButton = () =>
      [...editor()!.querySelectorAll<HTMLButtonElement>('.fv-btn')].find(
        (b) => b.textContent?.trim() === 'Save set',
      )!;
    // the palette's six, worn from the factory
    expect(set('From the palette')?.getAttribute('aria-pressed')).toBe('true');
    row('New set…')!.click();
    await settle();
    // the palette's own six, each following the palette, the first being picked; no name yet: nothing to save
    expect(slots().map((slot) => slot.getAttribute('aria-label'))).toEqual(
      [1, 2, 3, 4, 5, 6].map((n) => `Colour ${n}: Series ${n} · Follows the palette`),
    );
    expect(slots()[0]!.getAttribute('aria-pressed')).toBe('true');
    expect(editor()!.querySelector('.pn-slot-head__title')?.textContent).toBe('Colour 1');
    expect(mark()).toBe('Follows the palette');
    expect(swatch('Series 1').getAttribute('aria-pressed')).toBe('true');
    // the picker: the palette's twelve, its accent with the statuses and the lit light, the energy states, each by its
    // token; Custom starts on the colour's hex here
    expect(
      [...editor()!.querySelectorAll('.pn-label')].map((label) => label.textContent?.trim()),
    ).toEqual(['Name', 'Colours', 'Series', 'Tones', 'Energy', 'Custom']);
    expect(
      [...editor()!.querySelectorAll('.pn-dot')].map((dot) => dot.getAttribute('aria-label')),
    ).toEqual([
      ...Array.from({ length: 12 }, (_u, n) => `Series ${n + 1}`),
      'Accent',
      'Success',
      'Warning',
      'Danger',
      'Notice',
      'Light',
      'Solar',
      'Grid',
      'Battery',
      'Water',
      'Gas',
      'House',
    ]);
    expect(swatch('Solar').getAttribute('style')).toContain(
      '--dot:var(--fluvy-state-energy-solar)',
    );
    expect(custom().value).toBe(paletteOf('linen').light.graph[0]);
    expect(saveButton().disabled).toBe(true);
    // picking a swatch names the palette's colour: the second follows the palette's solar
    slots()[1]!.click();
    await settle();
    swatch('Solar').click();
    await settle();
    expect(slots()[1]!.getAttribute('aria-label')).toBe('Colour 2: Solar · Follows the palette');
    // two of the palette's own that sit together are said by their words
    swatch('Accent').click();
    await settle();
    expect(editor()!.querySelector('.pn-status')?.textContent?.trim()).toBe(
      'Series 1 and Accent are too close to tell apart',
    );
    // six that read on either card and stand apart pass: a hex typed under Custom is fixed
    const type = async (n: number, colour: string) => {
      slots()[n]!.click();
      await settle();
      custom().value = colour;
      custom().dispatchEvent(new Event('change'));
      await settle();
    };
    await type(0, '#2563eb');
    expect(slots()[0]!.getAttribute('aria-label')).toBe('Colour 1: #2563eb · Fixed');
    expect(mark()).toBe('Fixed');
    expect(editor()!.querySelector('.pn-dot.is-active')).toBeNull();
    const both = ['#2563eb', '#d97706', '#16a34a', '#dc2626', '#9333ea', '#0891b2'];
    for (const [n, colour] of both.entries()) await type(n, colour);
    expect(editor()!.querySelector('.pn-status')).toBeNull();
    expect(editor()!.textContent).toContain('Every colour stands apart and reads on either card');
    // the lines each mode draws: the set as that mode's card wears it
    const inks = (mode: 'light' | 'dark') =>
      [...editor()!.querySelectorAll(`.pn-mode[data-mode="${mode}"] g[style]`)].map((g) =>
        g.getAttribute('style'),
      );
    // a colour too pale for the light card, or too deep for the dark one, is worn fitted there: nothing to say
    await type(4, '#f4e9d0');
    expect(editor()!.querySelector('.pn-status')).toBeNull();
    expect(inks('dark')[4]).toBe('--tone-ink:#f4e9d0');
    expect(inks('light')[4]).not.toBe('--tone-ink:#f4e9d0');
    await type(4, '#3b2a1a');
    expect(editor()!.querySelector('.pn-status')).toBeNull();
    expect(inks('light')[4]).toBe('--tone-ink:#3b2a1a');
    expect(inks('dark')[4]).not.toBe('--tone-ink:#3b2a1a');
    // two colours a breath apart: it says which, and why
    await type(1, '#2463ea');
    expect(editor()!.querySelector('.pn-status')?.textContent?.trim()).toBe(
      '#2563eb and #2463ea are too close to tell apart',
    );
    // two pale blues deepened to read on the light card meet there: it says where
    await type(1, '#d97706');
    await type(0, '#93c5fd');
    await type(5, '#60a5fa');
    expect(editor()!.querySelector('.pn-status')?.textContent?.trim()).toBe(
      '#93c5fd and #60a5fa are too close to tell apart on a light card',
    );
    // a fixed colour made the palette's again: both modes draw it by its token, as each mode's look has it
    slots()[2]!.click();
    await settle();
    swatch('Series 3').click();
    await settle();
    expect([inks('light')[2], inks('dark')[2]]).toEqual([
      '--tone-ink:var(--fluvy-graph-3)',
      '--tone-ink:var(--fluvy-graph-3)',
    ]);
    // both modes drawn side by side, six lines each
    expect(editor()!.querySelectorAll('.pn-mode svg.fc-chart').length).toBe(2);
    expect([inks('light').length, inks('dark').length]).toEqual([6, 6]);
    const name = editor()!.querySelector<HTMLInputElement>('.pn-text input')!;
    name.value = 'Dusk';
    name.dispatchEvent(new Event('input'));
    await settle();
    saveButton().click();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await settle();
    // kept by the house at once — its hexes as typed, the palette's colour by its name — the editor closed, the charts
    // wearing it from the bar
    expect(handle.store.house.chartSets).toEqual([
      {
        id: 'dusk',
        name: 'Dusk',
        colours: ['#93c5fd', '#d97706', 'graph-3', '#dc2626', '#3b2a1a', '#60a5fa'],
      },
    ]);
    expect(editor()).toBeNull();
    expect(set('Dusk')?.getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Charts · Series colours · Dusk',
    );
    // renamed in its place
    row('Edit this set')!.click();
    await settle();
    const rename = editor()!.querySelector<HTMLInputElement>('.pn-text input')!;
    rename.value = 'Evening';
    rename.dispatchEvent(new Event('input'));
    await settle();
    saveButton().click();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await settle();
    expect(handle.store.house.chartSets.map((s) => [s.id, s.name])).toEqual([['dusk', 'Evening']]);
    // let go: the charts wear the palette's again, and nothing waits in the bar
    row('Edit this set')!.click();
    await settle();
    row('Delete this set')!.click();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await settle();
    expect(handle.store.house.chartSets).toEqual([]);
    expect(set('From the palette')?.getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelector('.pn-foot:not(.is-leaving) .pn-bar')).toBeNull();
    panel.remove();
  });

  it('lays a row of choices out by measure: three while every word holds its third, else two and one', async () => {
    const { panel, chip } = await mount();
    const host = panel as unknown as {
      content: number;
      ruler: { width: (c: string, t: string) => number };
    };
    const tracks = (): string | undefined =>
      chip('When on')
        ?.parentElement?.getAttribute('style')
        ?.match(/repeat\((\d+),/)?.[1];
    // a phone's card (288 of content, 8 apart: thirds of 90.7): "When on" at 70 + its sides holds a third
    host.ruler.width = (_class, text) => (text === 'When on' ? 70 : 40);
    host.content = 288;
    await panel.updateComplete;
    expect(tracks()).toBe('3');
    // a word too long for its third (pt-BR's "Quando ligado" at 94 + its 16): two and one, the third across both
    host.ruler.width = (_class, text) => (text === 'When on' ? 94 : 40);
    host.content = 289;
    await panel.updateComplete;
    expect(tracks()).toBe('2');
    // the lights' own Always, beside their When on (the devices' row says When active)
    const always = [...(chip('When on')?.parentElement?.children ?? [])].find(
      (c) => c.textContent?.trim() === 'Always',
    );
    expect(always?.getAttribute('style')).toContain('span 2');
    panel.remove();
  });

  it('lets the house keep Home Assistant’s own Activity page', async () => {
    const { panel, root, row, button, handle, previews, settle } = await mount();
    await handle.store.saveHouse({ scope: 'everywhere' });
    panel.tab = 'scope';
    await panel.updateComplete;
    const activity = row('Our Activity view');
    expect(activity?.querySelector('.fv-switch')?.getAttribute('aria-checked')).toBe('true');
    activity?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(previews.at(-1)).toEqual({ activity: false });
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Our Activity view · Off',
    );
    button('Save')!.click();
    await settle();
    expect(handle.settings().activity).toBe(false);
    panel.remove();
  });

  it('lets the house show who did each entry in its Activity view, off until chosen and offered only with it (1.25)', async () => {
    const { panel, root, row, button, handle, previews, settle } = await mount();
    await handle.store.saveHouse({ scope: 'everywhere' });
    panel.tab = 'scope';
    await settle();
    const name = 'Who did it';
    // off, by default: nothing changes on upgrade
    const who = () => row(name)?.querySelector('.fv-switch');
    expect(row(name)?.textContent).toContain(
      'Each Activity entry names the person behind it, with their picture; a filter by person',
    );
    expect(who()?.getAttribute('aria-checked')).toBe('false');
    row(name)?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(who()?.getAttribute('aria-checked')).toBe('true');
    expect(previews.at(-1)).toEqual({ activityWho: true });
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('Who did it · On');
    button('Save')!.click();
    await settle();
    expect(handle.settings().activityWho).toBe(true);
    // Home Assistant's own Activity page kept: nothing of ours to name anyone in
    row('Our Activity view')?.querySelector<HTMLElement>('.fv-hit')?.click();
    await settle();
    expect(row(name)).toBeUndefined();
    panel.remove();
    // someone who is not an administrator reads it, and changes nothing
    const guest = await mount(false);
    await guest.handle.store.saveHouse({ scope: 'everywhere' });
    guest.panel.tab = 'scope';
    await guest.settle();
    guest.row(name)?.querySelector<HTMLElement>('.fv-hit')?.click();
    await guest.settle();
    expect(guest.previews.at(-1)).not.toEqual(expect.objectContaining({ activityWho: false }));
    guest.panel.remove();
  });

  it('shows a language on the panel before it is saved, and discards it back', async () => {
    const { panel, root, pick, button, written, previews, settle } = await mount();
    panel.tab = 'preferences';
    await panel.updateComplete;
    const shown = () =>
      root
        .querySelector('fluvy-select')
        ?.shadowRoot?.querySelector('.fv-select__value')
        ?.textContent?.trim();
    expect(shown()).toBe('Automatic');
    await pick('Español');
    await settle();
    expect(written).toEqual([]);
    expect(previews.at(-1)).toEqual({ language: 'es' });
    // the panel speaks the chosen language as soon as its words arrive (a chunk of their own)
    expect(shown()).toBe('Español');
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toMatch(
      /^(Language|Idioma) · Español$/,
    );
    (button('Descartar') ?? button('Discard'))!.click();
    await settle();
    expect(previews.at(-1)).toBeNull();
    expect(shown()).toBe('Automatic');
    panel.remove();
  });

  it('offers both Englishes first, Automatic saying which one the house reads, its country with it (#267)', async () => {
    const { panel, root, settle } = await mount(false);
    panel.tab = 'preferences';
    await settle();
    const options = () =>
      (root.querySelector('fluvy-select') as unknown as { options: readonly object[] }).options;
    expect(options().slice(0, 3)).toEqual([
      { value: 'auto', label: 'Automatic', hint: 'English (United Kingdom)' },
      { value: 'en', label: 'English (United Kingdom)' },
      { value: 'en-US', label: 'English (United States)' },
    ]);
    panel.hass = { ...panel.hass, config: { ...panel.hass.config, country: 'US' } };
    await settle();
    expect(options()[0]).toEqual({
      value: 'auto',
      label: 'Automatic',
      hint: 'English (United States)',
    });
    panel.hass = { ...panel.hass, config: { ...panel.hass.config, country: null } };
    await settle();
    panel.remove();
  });

  it('holds sliders for this person from Just for you, shown on the page before it is saved (#166)', async () => {
    const { panel, root, row, button, handle, previews, settle } = await mount(false);
    panel.tab = 'preferences';
    await settle();
    const titles = [...root.querySelectorAll('.pn-card')][0]!.querySelectorAll('.fv-row__title');
    expect([...titles].map((title) => title.textContent?.trim())).toEqual([
      'Reduce motion',
      'Hold to slide',
      'Haptics',
      'Activity on a card',
      'Translations',
    ]);
    const hold = row('Hold to slide')!;
    expect(hold.querySelector('.fv-row__sub')?.textContent?.trim()).toBe(
      'On a touch screen, a slider waits for a short hold',
    );
    const toggle = hold.querySelector<HTMLElement>('[role="switch"]')!;
    expect(toggle.getAttribute('aria-checked')).toBe('false'); // off from the factory
    toggle.click();
    await settle();
    expect(previews.at(-1)).toEqual({ holdToSlide: true });
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('Hold to slide · On');
    button('Save')!.click();
    await settle();
    expect(handle.settings().holdToSlide).toBe(true);
    expect(handle.store.personal.holdToSlide).toBe(true);
    panel.remove();
  });

  it('reads temperatures in this person’s unit from Preferences: the house’s until chosen, shown before it is saved (#316)', async () => {
    const { panel, root, chip, button, handle, previews, settle } = await mount(false);
    panel.tab = 'preferences';
    await settle();
    const units = () =>
      [...root.querySelectorAll<HTMLElement>('.fv-chip')]
        .filter((c) => /°/.test(c.textContent ?? ''))
        .map((c) => `${c.textContent?.trim()}${c.classList.contains('is-active') ? '*' : ''}`);
    // the house's from the factory, its own unit named
    expect(units()).toEqual(['House (°C)*', '°C', '°F']);
    chip('°F')!.click();
    await settle();
    expect(previews.at(-1)).toEqual({ temperatureUnit: 'F' });
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('Temperatures in · °F');
    button('Save')!.click();
    await settle();
    expect(handle.settings().temperatureUnit).toBe('F');
    expect(handle.store.personal.temperatureUnit).toBe('F');
    expect(units()).toEqual(['House (°C)', '°C', '°F*']);
    panel.remove();
  });

  it('sizes this device from Preferences: the chips, the bar’s line, saved to the device and shown at once', async () => {
    localStorage.removeItem('fluvy:device');
    document.documentElement.style.removeProperty('--fluvy-zoom');
    const { panel, root, chip, button, written, settle } = await mount(false); // everyone's, not an administrator's
    panel.tab = 'preferences';
    await settle();
    const sizes = () =>
      [...root.querySelectorAll<HTMLElement>('.fv-chip')]
        .filter((c) => /%/.test(c.textContent ?? ''))
        .map((c) => `${c.textContent?.trim()}${c.classList.contains('is-active') ? '*' : ''}`);
    expect(sizes()).toEqual(['90 %', '100 %*', '110 %', '125 %', '150 %']);
    chip('125 %')!.click();
    await settle();
    expect(sizes()).toContain('125 %*');
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('Size · 125 %');
    // nothing is saved or applied before the bar says so
    expect(localStorage.getItem('fluvy:device')).toBeNull();
    expect(document.documentElement.style.getPropertyValue('--fluvy-zoom')).toBe('');
    chip('100 %')!.click();
    await barGone(root); // the bar leaves in 160
    await settle();
    expect(root.querySelector('.pn-bar')).toBeNull(); // back to what is saved: no edit
    chip('125 %')!.click();
    await settle();
    button('Save')!.click();
    await barGone(root);
    await settle();
    // the device's own memory, nothing of the house's or the person's; the view's size is on the page already
    expect(written).toEqual([]);
    expect(JSON.parse(localStorage.getItem('fluvy:device') ?? '{}')).toMatchObject({ zoom: 125 });
    expect(document.documentElement.style.getPropertyValue('--fluvy-zoom')).toBe('1.25');
    expect(root.querySelector('.pn-bar')).toBeNull();
    expect(sizes()).toContain('125 %*');
    panel.remove();
    // the Wall tab's device card offers the same choice, remembered
    const again = await mount();
    again.panel.tab = 'wall';
    await again.settle();
    expect(
      [...again.root.querySelectorAll<HTMLElement>('.fv-chip.is-active')].some(
        (c) => c.textContent?.trim() === '125 %',
      ),
    ).toBe(true);
    again.panel.remove();
    localStorage.removeItem('fluvy:device');
    document.documentElement.style.removeProperty('--fluvy-zoom');
  });

  it('draws this device Lite from Preferences: Auto, Full or Lite, saved to the device and worn at once (#165)', async () => {
    localStorage.removeItem('fluvy:device');
    const { panel, root, chip, button, written, worn, settle } = await mount(false);
    panel.tab = 'preferences';
    await settle();
    const device = [...root.querySelectorAll('.pn-card')].find(
      (card) => card.querySelector('.fv-card__title')?.textContent?.trim() === 'This device',
    )!;
    expect([...device.querySelectorAll('.pn-label')].map((p) => p.textContent?.trim())).toEqual([
      'Size',
      'Sheets',
      'Performance',
    ]);
    const modes = () =>
      [...device.querySelectorAll<HTMLElement>('.fv-chip')]
        .filter((c) => !/%|Standard|Full width/.test(c.textContent ?? ''))
        .map((c) => `${c.textContent?.trim()}${c.classList.contains('is-active') ? '*' : ''}`);
    expect(modes()).toEqual(['Auto*', 'Full', 'Lite']);
    expect(device.querySelector('.pn-hint:last-child')?.textContent?.trim()).toBe(
      'Lite: no blur behind see-through cards, no entrance, gauges and liquids at rest',
    );
    chip('Lite')!.click();
    await settle();
    expect(modes()).toEqual(['Auto', 'Full', 'Lite*']);
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('Performance · Lite');
    expect(worn).toEqual([]); // nothing worn before the bar says so
    button('Save')!.click();
    await barGone(root);
    await settle();
    // the device's own memory, nothing of the house's or the person's, and the page wears it at once
    expect(written).toEqual([]);
    expect(JSON.parse(localStorage.getItem('fluvy:device') ?? '{}')).toMatchObject({
      performance: 'lite',
    });
    expect(worn).toEqual(['lite']);
    panel.remove();
    localStorage.removeItem('fluvy:device');
  });

  it('opens a phone’s sheets across the screen as this device’s own choice, from Preferences: Standard from the factory, saved to the device alone (#304)', async () => {
    localStorage.removeItem('fluvy:device');
    const { panel, root, chip, button, written, settle } = await mount(false); // everyone's, not an administrator's
    panel.tab = 'preferences';
    await settle();
    const device = [...root.querySelectorAll('.pn-card')].find(
      (card) => card.querySelector('.fv-card__title')?.textContent?.trim() === 'This device',
    )!;
    const widths = () =>
      [...device.querySelectorAll<HTMLElement>('.fv-chip')]
        .filter((c) => /^(Standard|Full width)$/.test(c.textContent?.trim() ?? ''))
        .map((c) => `${c.textContent?.trim()}${c.classList.contains('is-active') ? '*' : ''}`);
    expect(widths()).toEqual(['Standard*', 'Full width']);
    expect(
      [...device.querySelectorAll('.pn-hint')].map((hint) => hint.textContent?.trim()),
    ).toContain('Full width: on a phone, across the whole screen');
    chip('Full width')!.click();
    await settle();
    expect(widths()).toEqual(['Standard', 'Full width*']);
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('Sheets · Full width');
    button('Save')!.click();
    await barGone(root);
    await settle();
    // nothing of it goes to Home Assistant: the device keeps it, and every sheet reads it as it opens
    expect(written).toEqual([]);
    expect(readDevice().sheets).toBe('full');
    panel.remove();
    localStorage.removeItem('fluvy:device');
  });

  it('has its menu beside a hidden sidebar, as Home Assistant’s pages do, where nothing else would bring it back (#173)', async () => {
    const menu = (root: ShadowRoot) => root.querySelector('.pn-top [aria-label="Open the menu"]');
    const docked = await mount(false, { dockedSidebar: 'docked' });
    expect(menu(docked.root)).toBeNull(); // the sidebar's own beside it
    docked.panel.remove();
    const hidden = await mount(false, { dockedSidebar: 'always_hidden' });
    const asked: Event[] = [];
    window.addEventListener('hass-toggle-menu', (event) => asked.push(event), { once: true });
    (menu(hidden.root) as HTMLElement).click();
    expect(asked).toHaveLength(1);
    hidden.panel.remove();
  });

  it('keeps the sidebar beside the page as this device’s own, from Preferences: off from the factory, saved to the device alone (#173)', async () => {
    localStorage.removeItem('fluvy:device');
    const { panel, root, row, button, written, settle } = await mount(false); // everyone's, not an administrator's
    panel.tab = 'preferences';
    await settle();
    const device = [...root.querySelectorAll('.pn-card')].find(
      (card) => card.querySelector('.fv-card__title')?.textContent?.trim() === 'This device',
    )!;
    const dock = row('Sidebar beside the page')!;
    expect(device.contains(dock)).toBe(true);
    expect(dock.querySelector('.fv-row__sub')?.textContent?.trim()).toBe(
      'On a wide screen, hidden until the menu opens it',
    );
    const toggle = dock.querySelector<HTMLElement>('[role="switch"]')!;
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    toggle.click();
    await settle();
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Sidebar beside the page · On',
    );
    button('Save')!.click();
    await barGone(root);
    await settle();
    expect(written).toEqual([]);
    expect(readDevice().dock).toBe(true);
    expect(
      row('Sidebar beside the page')!.querySelector('.fv-switch')?.getAttribute('aria-checked'),
    ).toBe('true');
    panel.remove();
    localStorage.removeItem('fluvy:device');
  });

  it('hides the dashboards’ own sidebars on this device from Preferences: shown from the factory, saved to the device alone (#187)', async () => {
    localStorage.removeItem('fluvy:device');
    const { panel, root, row, button, written, settle } = await mount(false); // everyone's, not an administrator's
    panel.tab = 'preferences';
    await settle();
    const device = [...root.querySelectorAll('.pn-card')].find(
      (card) => card.querySelector('.fv-card__title')?.textContent?.trim() === 'This device',
    )!;
    const hide = row('Hide dashboard sidebars')!;
    expect(device.contains(hide)).toBe(true);
    expect(hide.querySelector('.fv-row__sub')?.textContent?.trim()).toBe(
      'A dashboard’s own sidebar is not drawn on this screen',
    );
    const toggle = hide.querySelector<HTMLElement>('[role="switch"]')!;
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    toggle.click();
    await settle();
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe(
      'Hide dashboard sidebars · On',
    );
    button('Save')!.click();
    await barGone(root);
    await settle();
    // nothing of it goes to Home Assistant: the device keeps it
    expect(written).toEqual([]);
    expect(readDevice().hideSidebars).toBe(true);
    expect(
      row('Hide dashboard sidebars')!.querySelector('.fv-switch')?.getAttribute('aria-checked'),
    ).toBe('true');
    panel.remove();
    localStorage.removeItem('fluvy:device');
  });

  it('gives an automatic dashboard a sidebar from its card: none until chosen, the ready-made one or the person’s own written beside its strategy, a default never written, and taken away again (1.21, #187)', async () => {
    const saved: { type: string; url_path?: string | null; config?: Record<string, unknown> }[] =
      [];
    const beside = { kiosk_mode: { hide_header: true } };
    let config: Record<string, unknown> = { ...beside, strategy: { type: 'custom:fluvy-home' } };
    const { panel, root, row, chip, button, settle } = await mount(true, {
      callWS: async (message: {
        type: string;
        url_path?: string | null;
        config?: Record<string, unknown>;
      }) => {
        if (message.type === 'lovelace/config/save') {
          saved.push(message);
          if (message.url_path === 'fluvy-auto') config = message.config!;
          return {};
        }
        if (message.type === 'lovelace/dashboards/list') return [];
        return message.type === 'lovelace/config' && message.url_path === 'fluvy-auto'
          ? config
          : { views: [] };
      },
    });
    const tile = (name: string) =>
      [...root.querySelectorAll<HTMLButtonElement>('.fv-option')].find(
        (option) => option.querySelector('.fv-option__value')?.textContent?.trim() === name,
      )!;
    /** The section's own file lands, then the panel draws it. */
    const landed = async () => {
      await until(() => tile('None'));
      await settle();
    };
    /** Saved, and the bar gone (it leaves in 160 ms). */
    const save = async () => {
      button('Save')!.click();
      await barGone(root);
      await settle();
    };
    panel.tab = 'dashboard';
    await settle();
    // nothing of it by itself: a row in the dashboard's card, which says what it would give
    const way = row('Sidebar')!;
    expect(way.querySelector('.fv-row__sub')?.textContent?.trim()).toBe(
      'A clock, its pages and your cards beside its views',
    );
    way.click();
    await landed();
    expect(tile('None').getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelector('.se-mock__side')).toBeNull();
    expect(button('Save')).toBeUndefined();
    // the ready-made one: a clock, the views as its menu, what needs a look — an edit for the bar
    tile('Clock and pages').click();
    await settle();
    expect(tile('Clock and pages').getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelector('.se-mock__side--panel')).not.toBeNull();
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('Fluvy auto · Sidebar');
    await save();
    const preset = {
      header: { cards: [{ type: 'custom:fluvy-clock-card', face: 'digital' }] },
      menu: { items: 'views' },
      footer: {
        cards: [
          {
            type: 'custom:fluvy-alerts-card',
            variant: 'banner',
            alerts: ['hazards', 'open', 'unlocked', 'errors', 'low_battery'].map((name) => ({
              preset: name,
            })),
          },
        ],
      },
    };
    // written beside the strategy, and what else stood there is kept
    expect(saved.at(-1)).toMatchObject({ url_path: 'fluvy-auto' });
    expect(saved.at(-1)?.config).toEqual({
      ...beside,
      strategy: { type: 'custom:fluvy-home' },
      fluvy_sidebar: preset,
    });
    expect(button('Save')).toBeUndefined();
    // where it stands: only what was chosen is written, and a choice that is the default takes its key away
    chip('At the end')!.click();
    await settle();
    chip('Card')!.click();
    await settle();
    chip('360')!.click();
    await settle();
    chip('Drawer')!.click();
    await settle();
    row('Folds to its icons')!.querySelector<HTMLElement>('[role="switch"]')!.click();
    await settle();
    expect(root.querySelector('.se-mock__row.is-end .se-mock__side--card')).not.toBeNull();
    await save();
    expect(saved.at(-1)?.config?.['fluvy_sidebar']).toEqual({
      ...preset,
      position: 'end',
      style: 'card',
      width: { tablet: 360 },
      phone: 'drawer',
      collapsible: true,
    });
    chip('At the start')!.click();
    await settle();
    chip('Panel')!.click();
    await settle();
    chip('280')!.click();
    await settle();
    await save();
    expect(saved.at(-1)?.config?.['fluvy_sidebar']).toEqual({
      ...preset,
      phone: 'drawer',
      collapsible: true,
    });
    // their own: what it holds — the menu off is the key gone, and the tabs' row goes with it
    expect(row('Pages menu')).toBeUndefined();
    tile('Your own').click();
    await settle();
    expect(tile('Your own').getAttribute('aria-pressed')).toBe('true');
    expect(row('Hide the header’s tabs')).toBeDefined();
    row('Pages menu')!.querySelector<HTMLElement>('[role="switch"]')!.click();
    await settle();
    expect(row('Hide the header’s tabs')).toBeUndefined();
    expect(chip('Head · 1')).toBeDefined();
    expect(chip('Middle')).toBeDefined();
    await save();
    expect(saved.at(-1)?.config?.['fluvy_sidebar']).toEqual({
      header: preset.header,
      footer: preset.footer,
      phone: 'drawer',
      collapsible: true,
    });
    // Two changes to the same dashboard travel in a single save, without crossing into the other panel.
    chip('Sidebar 2')!.click();
    await settle();
    expect(tile('None').getAttribute('aria-pressed')).toBe('true');
    tile('Clock and pages').click();
    await settle();
    expect(root.querySelector('.se-mock__row.is-end')).not.toBeNull();
    expect(
      row('Open over the view')?.querySelector('[role=switch]')?.getAttribute('aria-checked'),
    ).toBe('true');
    chip('72')!.click();
    await settle();
    chip('Sidebar 1')!.click();
    await settle();
    chip('Card')!.click();
    await settle();
    const before = saved.length;
    await save();
    expect(saved).toHaveLength(before + 1);
    expect(config['fluvy_secondary_sidebar']).toEqual({ ...preset, collapsed_width: 72 });
    expect(config['fluvy_sidebar']).toEqual({
      header: preset.header,
      footer: preset.footer,
      phone: 'drawer',
      collapsible: true,
      style: 'card',
    });
    chip('Sidebar 2')!.click();
    await settle();
    tile('None').click();
    await settle();
    await save();
    expect(config['fluvy_secondary_sidebar']).toBeUndefined();
    expect(config['fluvy_sidebar']).toMatchObject({ style: 'card' });
    chip('Sidebar 1')!.click();
    await settle();
    // back in the tab its row says it has one
    root.querySelector<HTMLElement>('.fv-round[aria-label="Close"]')!.click();
    await settle();
    expect(row('Sidebar')!.querySelector('.fv-row__sub')?.textContent?.trim()).toBe(
      'Beside its views, on every one',
    );
    // none again: the key goes, the rest as it was before any of it
    row('Sidebar')!.click();
    await settle();
    tile('None').click();
    await settle();
    await save();
    expect(saved.at(-1)?.config).toEqual({ ...beside, strategy: { type: 'custom:fluvy-home' } });
    panel.remove();
  });

  it('gives a dashboard of the person’s own a sidebar too, beside its views as they are when it is saved; one kept in a file gets the YAML to copy, and one Home Assistant draws by itself is not offered (1.21, #187)', async () => {
    const saved: { type: string; url_path?: string | null; config?: Record<string, unknown> }[] =
      [];
    const asked: (string | null | undefined)[] = [];
    const panels = {
      lovelace: { component_name: 'lovelace', url_path: 'lovelace', title: null, icon: null },
      'fluvy-auto': {
        component_name: 'lovelace',
        url_path: 'fluvy-auto',
        title: 'Fluvy auto',
        icon: 'fluvy:sun',
      },
      tablet: { component_name: 'lovelace', url_path: 'tablet', title: 'Tablet', icon: null },
      plans: {
        component_name: 'lovelace',
        url_path: 'plans',
        title: 'Plans',
        icon: null,
        config: { mode: 'yaml' },
      },
    };
    let tablet: Record<string, unknown> = { views: [{ title: 'Home' }] };
    const { panel, root, row, chip, button, settle } = await mount(true, {
      panels,
      callWS: async (message: {
        type: string;
        url_path?: string | null;
        force?: boolean;
        config?: Record<string, unknown>;
      }) => {
        if (message.type === 'lovelace/config/save') {
          saved.push(message);
          if (message.url_path === 'tablet') tablet = message.config!;
          return {};
        }
        if (message.type === 'lovelace/dashboards/list') return [];
        if (message.type !== 'lovelace/config') return {};
        if (message.force) asked.push(message.url_path);
        // the default dashboard is Home Assistant's own: it has no configuration to read
        if (message.url_path === null) throw new Error('config_not_found');
        if (message.url_path === 'fluvy-auto') return { strategy: { type: 'custom:fluvy-home' } };
        return message.url_path === 'tablet' ? tablet : { views: [{ title: 'Plans' }] };
      },
    });
    const tile = (name: string) =>
      [...root.querySelectorAll<HTMLButtonElement>('.fv-option')].find(
        (option) => option.querySelector('.fv-option__value')?.textContent?.trim() === name,
      )!;
    panel.tab = 'dashboard';
    await settle();
    // the first card leads to the dashboards that are not automatic
    row('Other dashboards')!.click();
    await until(() => root.querySelector('.fv-card__sub')?.textContent?.trim() === 'Tablet');
    await settle();
    expect(root.querySelector('.fv-card__sub')?.textContent?.trim()).toBe('Tablet');
    expect(chip('Fluvy auto')).toBeDefined();
    expect(chip('Plans')).toBeDefined();
    // the one with nothing to write beside is not among them
    expect(chip('Overview')).toBeUndefined();
    tile('Clock and pages').click();
    await settle();
    // a person changed its views in Home Assistant meanwhile: the save reads it again and keeps them
    tablet = { views: [{ title: 'Home' }, { title: 'Garden' }], title: 'Tablet' };
    button('Save')!.click();
    await barGone(root);
    await settle();
    expect(asked).toEqual(['tablet']);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ url_path: 'tablet' });
    expect(saved[0]!.config).toMatchObject({
      views: [{ title: 'Home' }, { title: 'Garden' }],
      title: 'Tablet',
      fluvy_sidebar: { menu: { items: 'views' } },
    });
    // a dashboard kept in a file: nothing for the bar, the YAML to copy in its place
    chip('Plans')!.click();
    await settle();
    expect(root.querySelector('.se-code')).toBeNull();
    tile('Clock and pages').click();
    await settle();
    chip('At the end')!.click();
    await settle();
    expect(button('Save')).toBeUndefined();
    const code = root.querySelector('.se-code')!.textContent!;
    expect(code.split('\n').slice(0, 4)).toEqual([
      'fluvy_sidebar:',
      '  header:',
      '    cards:',
      '      - type: custom:fluvy-clock-card',
    ]);
    expect(code).toContain('\n  position: end');
    expect(saved).toHaveLength(1);
    // an address that names the dashboard Home Assistant draws by itself: the head alone, and the way back
    (panel as unknown as FluvyPanel).sidebar('lovelace');
    await settle();
    expect(root.querySelectorAll('.fv-option')).toHaveLength(0);
    expect(root.querySelector('.fv-round[aria-label="Close"]')).not.toBeNull();
    panel.remove();
  });

  it('edits a sidebar’s three lists of cards in Home Assistant’s stack editor, a list at a time: the head’s and the foot’s under cards, an emptied list’s key gone (1.21, #187)', async () => {
    /** Home Assistant's stack editor, as the section speaks to it. */
    class StackEditor extends HTMLElement {
      hass: unknown;
      lovelace: unknown;
      config: Record<string, unknown> | undefined;
      constructor() {
        super();
        this.attachShadow({ mode: 'open' }).innerHTML = '<ha-form></ha-form>';
      }
      setConfig(config: Record<string, unknown>): void {
        this.config = config;
      }
      change(cards: unknown[]): void {
        this.dispatchEvent(
          new CustomEvent('config-changed', {
            detail: { config: { ...this.config, cards } },
            bubbles: true,
            composed: true,
          }),
        );
      }
    }
    // defined the way Home Assistant does: the stack card's own `getConfigElement` brings its editor
    customElements.define(
      'hui-vertical-stack-card',
      class extends HTMLElement {
        static getConfigElement(): Promise<HTMLElement> {
          if (!customElements.get('hui-stack-card-editor'))
            customElements.define('hui-stack-card-editor', StackEditor);
          return Promise.resolve(document.createElement('hui-stack-card-editor'));
        }
      },
    );
    const clock = { type: 'custom:fluvy-clock-card', face: 'digital' };
    const tile = { type: 'tile', entity: 'light.hall' };
    const saved: Record<string, unknown>[] = [];
    let config: Record<string, unknown> = {
      strategy: { type: 'custom:fluvy-home' },
      fluvy_sidebar: { header: [clock], cards: [tile], footer: { cards: [tile] }, views: ['home'] },
    };
    const { panel, root, chip, button, hass, settle } = await mount(true, {
      callWS: async (message: {
        type: string;
        url_path?: string | null;
        config?: Record<string, unknown>;
      }) => {
        if (message.type === 'lovelace/config/save') {
          saved.push(message.config!);
          config = message.config!;
          return {};
        }
        if (message.type === 'lovelace/dashboards/list') return [];
        return message.type === 'lovelace/config' && message.url_path === 'fluvy-auto'
          ? config
          : { views: [] };
      },
    });
    const save = async () => {
      button('Save')!.click();
      await barGone(root);
      await settle();
    };
    panel.tab = 'dashboard';
    await settle();
    (panel as unknown as FluvyPanel).sidebar('fluvy-auto');
    await until(() => root.querySelector('.se-stack hui-stack-card-editor'));
    await settle();
    // one written by hand is the person's own: its lists open, the head's first
    const stack = root.querySelector<StackEditor>('.se-stack hui-stack-card-editor')!;
    expect(stack.config).toEqual({ type: 'vertical-stack', cards: [clock] });
    expect(stack.hass).toBe(hass);
    expect(stack.lovelace).toEqual({ views: [] });
    expect(root.querySelector('.se-yaml')).toBeNull();
    // its own Title field is left out: a list has no title
    expect(stack.shadowRoot!.adoptedStyleSheets).toHaveLength(1);
    // a card added there: the head's list as it was written (a list alone) becomes its cards
    stack.change([clock, tile]);
    await settle();
    expect(chip('Head · 2')).toBeDefined();
    await save();
    expect(saved.at(-1)?.['fluvy_sidebar']).toEqual({
      header: { cards: [clock, tile] },
      cards: [tile],
      footer: { cards: [tile] },
      views: ['home'],
    });
    // the middle: its own cards handed over, and emptied, its key goes
    chip('Middle · 1')!.click();
    await settle();
    expect(stack.config).toEqual({ type: 'vertical-stack', cards: [tile] });
    stack.change([]);
    await settle();
    expect(chip('Middle')).toBeDefined();
    chip('Foot · 1')!.click();
    await settle();
    stack.change([]);
    await settle();
    await save();
    // what the panel does not edit (the views it is shown on) stays as written
    expect(saved.at(-1)?.['fluvy_sidebar']).toEqual({
      header: { cards: [clock, tile] },
      views: ['home'],
    });
    panel.remove();
  });

  it('says why only on dashboards cannot hold while the profile wears the Fluvy theme', async () => {
    const { panel, root, settle } = await mount(true, {
      selectedTheme: { theme: 'Fluvy' },
      themes: { darkMode: false, theme: 'Fluvy', default_theme: 'default', themes: {} },
    });
    panel.tab = 'scope';
    await settle();
    expect(root.querySelector('.pn-status')?.textContent).toContain(
      'Your profile uses the Fluvy theme',
    );
    const asked: unknown[] = [];
    panel.addEventListener('settheme', (event) => asked.push((event as CustomEvent).detail));
    root.querySelector<HTMLButtonElement>('.pn-status .fv-btn')!.click();
    expect(asked).toEqual([{ theme: '' }]);
    panel.remove();
  });

  it('names Fluvy Light or Fluvy Dark where Home Assistant wears one, and takes the house back from both (#174)', async () => {
    const profile = await mount(true, {
      selectedTheme: { theme: 'Fluvy Dark' },
      themes: { darkMode: true, theme: 'Fluvy Dark', default_theme: 'default', themes: {} },
    });
    profile.panel.tab = 'scope';
    await profile.settle();
    expect(profile.root.querySelector('.pn-status')?.textContent).toContain(
      'Your profile uses the Fluvy Dark theme',
    );
    profile.panel.remove();
    // the house's default theme Fluvy Light, its dark one Fluvy Dark (as an automation or `mode: dark` sets them)
    const called: unknown[] = [];
    const house = await mount(true, {
      selectedTheme: {},
      themes: {
        darkMode: false,
        theme: 'Fluvy Light',
        default_theme: 'Fluvy Light',
        default_dark_theme: 'Fluvy Dark',
        themes: {},
      },
      callService: async (domain: string, service: string, data: unknown) =>
        void called.push([domain, service, data]),
    });
    house.panel.tab = 'scope';
    await house.settle();
    expect(house.root.querySelector('.pn-status')?.textContent).toContain(
      'Home Assistant’s default theme is Fluvy Light',
    );
    house.root.querySelector<HTMLButtonElement>('.pn-status .fv-btn')!.click();
    await house.settle();
    expect(called).toEqual([
      ['frontend', 'set_theme', { name: 'default' }],
      ['frontend', 'set_theme', { name: 'none', mode: 'dark' }],
    ]);
    house.panel.remove();
  });

  it('says a theme of their own keeps Home Assistant, and offers the Fluvy theme', async () => {
    const { panel, root, handle, settle } = await mount(true, {
      selectedTheme: { theme: 'default' },
      themes: { darkMode: false, theme: 'default', default_theme: 'default', themes: {} },
    });
    await handle.store.saveHouse({ scope: 'everywhere' });
    panel.tab = 'scope';
    await settle();
    expect(root.querySelector('.pn-status')?.textContent).toContain('Your theme is Home Assistant');
    const asked: unknown[] = [];
    panel.addEventListener('settheme', (event) => asked.push((event as CustomEvent).detail));
    root.querySelector<HTMLButtonElement>('.pn-status .fv-btn')!.click();
    expect(asked).toEqual([{ theme: 'Fluvy' }]);
    panel.remove();
  });

  it('offers the accents of the style chosen, and keeps a listed one’s place when the style changes', async () => {
    const { panel, root, settle } = await mount();
    (panel as unknown as { draft: unknown }).draft = {
      palette: { character: 'vivid', base: 'cool', accent: '#ff4a1a', fill: 'tint' },
      shape: 'soft',
      pills: 'round',
    };
    await settle();
    const dots = () =>
      [...root.querySelectorAll<HTMLElement>('.pn-card .pn-dots')][0]!.querySelectorAll('.pn-dot');
    expect(dots()[2]?.getAttribute('aria-label')).toBe('#ff4a1a');
    expect(dots()[2]?.getAttribute('aria-pressed')).toBe('true');
    [...root.querySelectorAll<HTMLElement>('.fv-chip')]
      .find((c) => c.textContent?.trim() === 'Pastel')!
      .click();
    await settle();
    expect(dots()[2]?.getAttribute('aria-label')).toBe('#f9c09e');
    expect(dots()[2]?.getAttribute('aria-pressed')).toBe('true');
    panel.remove();
  });

  it('saves the buttons’ roundness with the look', async () => {
    const { panel, root, button, handle, settle } = await mount();
    [...root.querySelectorAll<HTMLElement>('.fv-option')]
      .find((o) => o.textContent?.includes('Crisp') && o.textContent.includes('6'))!
      .click();
    await settle();
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('Pill → Crisp');
    button('Apply to the house')!.click();
    await settle();
    expect(handle.settings().look.pills).toBe('crisp');
    panel.remove();
  });

  it('offers square buttons as a fourth step, on a tile of their own (#332)', async () => {
    const { panel, root, button, handle, settle } = await mount();
    const card = [...root.querySelectorAll('.pn-card')].find(
      (one) => one.querySelector('.fv-card__title')?.textContent?.trim() === 'Buttons',
    )!;
    const tiles = [...card.querySelectorAll<HTMLElement>('.fv-option')];
    expect(tiles.map((tile) => tile.textContent?.replace(/\s+/g, '').trim())).toEqual([
      'FullPill',
      '12Soft',
      '6Crisp',
      '0Square',
    ]);
    // its glyph a box with square corners: the panel brings it
    expect(tiles[3]!.querySelector('svg rect')?.getAttribute('stroke-linejoin')).toBe('miter');
    tiles[3]!.click();
    await settle();
    expect(root.querySelector('.pn-bar__text')?.textContent?.trim()).toBe('Pill → Square');
    button('Apply to the house')!.click();
    await settle();
    expect(handle.settings().look.pills).toBe('square');
    panel.remove();
  });

  it('resets the house only on a second tap, and says so after the first', async () => {
    const { panel, row, written } = await mount();
    panel.tab = 'preferences';
    await panel.updateComplete;
    row('House settings')!.click();
    await panel.updateComplete;
    expect(row('Tap again')).toBeDefined();
    expect(written).toEqual([]);
    row('Tap again')!.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(written.at(-1)?.type).toBe('frontend/set_system_data');
    panel.remove();
  });

  it('exports every setting and the automatic dashboard’s options, and imports them back — the charts and their sets too (1.11), the cards’ surface (1.15), their look out of reach (1.16), their border, a person’s hold to slide and the page’s background, the house’s and a dashboard’s own (1.19), whether the details dialog’s history is ours (1.20), the order of the house’s rooms (1.21), the devices’ state colour (1.22), the icons’ levels and a wall with no way back from a subview (1.23), whether the cards are as tall as their row and the see-through dialogs (1.27)', async () => {
    const saved: { type: string; url_path?: string; config?: unknown }[] = [];
    // the long lists' caps travel too, list by list (#78)
    const caps = { lights: 12, humidity: 'none' };
    // a dashboard's own background (#155), every field off its default
    const own = { type: 'color', colors: ['#1d4ed8', '#60a5fa'], image: '', dim: 40, blur: false };
    // and the tiles' switches, hidden (#160)
    const strategy = {
      type: 'custom:fluvy-home',
      thermostat_variant: 'ruler',
      tile_switch: 'hide',
      hide: ['media'],
      caps,
      background: own,
    };
    // the house's: a picture, dimmed and blurred off their defaults
    const background = {
      type: 'image',
      colors: ['#dbe5d8'],
      image: 'https://example.com/garden.jpg',
      dim: 65,
      blur: true,
    } as const;
    const { panel, handle, settle } = await mount(true, {
      callWS: async (message: { type: string; url_path?: string | null; config?: unknown }) => {
        if (message.type === 'lovelace/config/save') saved.push(message as never);
        return message.type === 'lovelace/config' && message.url_path === 'fluvy-auto'
          ? { strategy }
          : { views: [] };
      },
    });
    // the Charts tab's choices and a set of the house's own colours travel with the rest (1.11): every one off its
    // default, so a key lost on the way would come back as the default and be seen
    const charts = {
      ...CHART_DEFAULTS,
      style: 'soft',
      gauge: 'dial',
      line: 'bold',
      glow: { offset: 7, opacity: 0.45 },
      fill: 24,
      grid: 'dashed',
      endpoint: 'dot',
      caps: 'top',
      now: 'line',
      wave: 'high',
      bubble: 'tone',
      series: 'sea',
      animate: false,
      // how much of the past, and how far apart a line's points (1.18)
      window: 4,
      points: '30m',
    } as const;
    expect(
      Object.entries(charts).filter(
        ([key, value]) =>
          JSON.stringify(value) === JSON.stringify(CHART_DEFAULTS[key as keyof typeof charts]),
      ),
    ).toEqual([]);
    const sea = {
      id: 'sea',
      name: 'Sea',
      colours: ['#1f5fbf', '#2a9d8f', '#6a4c93', '#e76f51', '#264653', '#8ab17d'],
    } as const;
    // a set that follows the palette: its colours named, a hex of its own among them
    const garden = {
      id: 'garden',
      name: 'Garden',
      colours: ['graph-1', 'accent', 'ok', 'solar', '#1f5fbf', 'graph-12'],
    } as const;
    await handle.store.saveHouse({
      palette: 'volt',
      shape: 'round',
      pills: 'soft',
      frame: false,
      // our icons, place by place (1.19)
      icons: { sidebar: false, settings: true },
      // Home Assistant's own history in its details dialog (1.20, #162)
      details: false,
      charts,
      chartSets: [sea, garden],
      // the cards' surface travels too (1.15), how one out of reach looks (1.16), and the sliders' style (1.18); the
      // cards' border (1.19); whether they are as tall as their row (1.27, #276); a tile's icon at rest (1.28, #321);
      // whether Home Assistant's cards wear it too (1.28, #333)
      cards: {
        opacity: 75,
        blur: false,
        unavailable: 'quiet',
        border: false,
        stretch: true,
        restIcon: 'neutral',
        native: true,
      },
      sliders: { style: 'bar', words: 'none', reading: 'bar' },
      background,
      // whose details a card opens (1.20, #162), which kinds' show their last 24 hours (1.25, #243) and which keep
      // their dial (1.26, #258)
      sheets: 'home-assistant',
      sheetsHistory: ['climate', 'cover', 'vehicle'],
      sheetsDial: ['light', 'fan'],
      // which kinds of device open a sheet of Fluvy's and whether a light group's lists its lights (1.27, #289, #280)
      sheetsDevices: ['lock', 'vehicle'],
      sheetsMembers: true,
      // the order every list by room reads the rooms in (1.21, #189)
      rooms: { sort: 'home_assistant', order: ['kitchen', 'hall'] },
      // when the devices show their state's colour, and as what (1.22, #196)
      stateTint: 'always',
      stateTintStyle: 'edge',
      // whether Fluvy's icons show their level (1.23, #226)
      levelIcons: true,
      // whether the Activity view shows who did each entry (1.25)
      activityWho: true,
      // whether the cards wear their colours as named (1.25, #250)
      exactColors: true,
      // whether Home Assistant's dialogs and Fluvy's sheets are as see-through as the cards (1.27, #289)
      seeThroughDialogs: true,
      // the face of Home Assistant's fields
      fields: 'outline',
      // a wall's subviews with no way back (1.23, #222)
      wall: { ...WALL_DEFAULTS, subview: 'none' },
    });
    // and the person's own: their sliders wait for a hold on a touch screen (1.19, #166)
    await handle.store.savePersonal({
      language: 'es',
      haptics: false,
      holdToSlide: true,
      temperatureUnit: 'F',
    });
    await settle();
    // the file the browser would download
    let file: Blob | undefined;
    const create = URL.createObjectURL;
    URL.createObjectURL = (blob: Blob) => ((file = blob), 'blob:fluvy');
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = () => undefined;
    // what this screen keeps for itself (#173's sidebar beside the page, #190's screensaver at its size among it)
    // travels with no file
    writeDevice({ dock: true, zoom: 125, screensaverZoom: true });
    const ops = panel as unknown as { context(): PanelContext };
    exportSettings(panel as unknown as FluvyPanel, ops.context());
    URL.createObjectURL = create;
    HTMLAnchorElement.prototype.click = click;
    const exported = JSON.parse(await file!.text()) as Record<string, Record<string, unknown>>;
    expect(exported['fluvy']).toBe(1);
    expect(Object.keys(exported).sort()).toEqual([
      'dashboards',
      'exported',
      'fluvy',
      'house',
      'personal',
      'version',
    ]);
    expect(JSON.stringify(exported)).not.toContain('dock');
    expect(JSON.stringify(exported)).not.toContain('screensaverZoom');
    expect(exported['house']).toMatchObject({
      palette: 'volt',
      shape: 'round',
      pills: 'soft',
      frame: false,
      icons: { sidebar: false, settings: true },
      details: false,
      charts,
      chartSets: [sea, garden],
      cards: {
        opacity: 75,
        blur: false,
        unavailable: 'quiet',
        border: false,
        stretch: true,
        restIcon: 'neutral',
        native: true,
      },
      sliders: { style: 'bar', words: 'none', reading: 'bar' },
      background,
      sheets: 'home-assistant',
      sheetsHistory: ['climate', 'cover', 'vehicle'],
      sheetsDial: ['light', 'fan'],
      sheetsDevices: ['lock', 'vehicle'],
      sheetsMembers: true,
      rooms: { sort: 'home_assistant', order: ['kitchen', 'hall'] },
      stateTint: 'always',
      stateTintStyle: 'edge',
      levelIcons: true,
      activityWho: true,
      exactColors: true,
      seeThroughDialogs: true,
      fields: 'outline',
      wall: { subview: 'none' },
    });
    expect(exported['personal']).toMatchObject({
      version: SETTINGS_VERSION,
      language: 'es',
      haptics: false,
      holdToSlide: true,
      temperatureUnit: 'F',
    });
    expect(exported['dashboards']).toEqual({
      'fluvy-auto': {
        thermostat_variant: 'ruler',
        tile_switch: 'hide',
        hide: ['media'],
        caps,
        background: own,
      },
    });
    // another house, reset; the file brings it all back
    await handle.store.saveHouse({
      palette: 'linen',
      shape: 'soft',
      pills: 'round',
      frame: true,
      icons: { sidebar: true, settings: true },
      details: true,
      charts: CHART_DEFAULTS,
      chartSets: [],
      cards: HOUSE_DEFAULTS.cards,
      sliders: { style: 'ruler', words: 'ends', reading: 'needle' },
      background: BACKGROUND_DEFAULTS,
      sheets: 'fluvy',
      sheetsHistory: ['light', 'climate', 'cover', 'media', 'fan'],
      sheetsDial: ['light', 'climate', 'cover', 'media', 'fan'],
      sheetsDevices: [],
      sheetsMembers: false,
      rooms: { sort: 'auto', order: [] },
      stateTint: 'off',
      stateTintStyle: 'wash',
      levelIcons: false,
      exactColors: false,
      seeThroughDialogs: false,
      fields: 'soft',
      wall: WALL_DEFAULTS,
    });
    await handle.store.savePersonal({
      language: 'auto',
      haptics: true,
      holdToSlide: false,
      temperatureUnit: 'house',
    });
    importSettings(
      panel as unknown as FluvyPanel,
      new File([JSON.stringify(exported)], 'fluvy-settings.json'),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(handle.settings().look).toEqual({
      palette: 'volt',
      shape: 'round',
      pills: 'soft',
      tabs: TABS_DEFAULTS,
      chrome: CHROME_DEFAULTS,
    });
    expect(handle.settings().frame).toBe(false);
    expect(handle.settings().icons).toEqual({ sidebar: false, settings: true });
    expect(handle.settings().details).toBe(false);
    expect(handle.settings().language).toBe('es');
    expect(handle.settings().holdToSlide).toBe(true);
    expect(handle.settings().temperatureUnit).toBe('F');
    expect(handle.settings().charts).toEqual(charts);
    expect(handle.store.house.chartSets).toEqual([sea, garden]);
    expect(handle.settings().cards).toEqual({
      opacity: 75,
      blur: false,
      unavailable: 'quiet',
      border: false,
      stretch: true,
      restIcon: 'neutral',
      native: true,
    });
    expect(handle.settings().sliders).toEqual({ style: 'bar', words: 'none', reading: 'bar' });
    expect(handle.settings().background).toEqual(background);
    // this device's own choices stay as they were
    expect(readDevice()).toMatchObject({ dock: true, zoom: 125 });
    localStorage.removeItem('fluvy:device');
    expect(handle.settings().sheets).toBe('home-assistant');
    expect(handle.settings().sheetsHistory).toEqual(['climate', 'cover', 'vehicle']);
    expect(handle.settings().sheetsDial).toEqual(['light', 'fan']);
    expect(handle.settings().sheetsDevices).toEqual(['lock', 'vehicle']);
    expect(handle.settings().sheetsMembers).toBe(true);
    expect(handle.settings().rooms).toEqual({ sort: 'home_assistant', order: ['kitchen', 'hall'] });
    expect([handle.settings().stateTint, handle.settings().stateTintStyle]).toEqual([
      'always',
      'edge',
    ]);
    expect(handle.settings().levelIcons).toBe(true);
    expect(handle.settings().exactColors).toBe(true);
    expect(handle.settings().seeThroughDialogs).toBe(true);
    expect(handle.settings().fields).toBe('outline');
    expect(handle.settings().wall.subview).toBe('none');
    expect(saved.at(-1)?.config).toEqual({
      strategy: {
        type: 'custom:fluvy-home',
        thermostat_variant: 'ruler',
        tile_switch: 'hide',
        hide: ['media'],
        caps,
        background: own,
      },
    });
    // a 1.18 file says our icons with one switch: both places take it
    importSettings(
      panel as unknown as FluvyPanel,
      new File(
        [
          JSON.stringify({
            ...exported,
            house: { ...exported['house'], version: 3, icons: false },
          }),
        ],
        'fluvy-settings.json',
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(handle.settings().icons).toEqual({ sidebar: false, settings: false });
    // a 1.2 file names only the home dashboard's options: they land on it too
    importSettings(
      panel as unknown as FluvyPanel,
      new File(
        [JSON.stringify({ fluvy: 1, dashboard: { tile_size: 'compact', flow_style: 'legs' } })],
        'fluvy-settings.json',
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(saved.at(-1)?.config).toEqual({
      strategy: { type: 'custom:fluvy-home', tile_size: 'compact', flow_style: 'legs' },
    });
    panel.remove();
  });

  it('attaches to the look when it starts after the panel is made (Home Assistant makes it first)', async () => {
    await import('./define.js');
    const f = fixture();
    const panel = document.createElement('fluvy-panel') as HTMLElement & {
      hass: HomeAssistant;
      handle: LookHandle;
      updateComplete: Promise<boolean>;
    };
    document.body.append(panel);
    await panel.updateComplete;
    expect(panel.shadowRoot!.querySelector('.pn-card')).toBeNull();
    panel.handle = f.handle;
    panel.hass = f.hass;
    await panel.updateComplete;
    expect(panel.shadowRoot!.querySelector('.pn-card')).not.toBeNull();
    panel.remove();
  });

  it('ends a look tried on the whole app when the panel closes', async () => {
    const { panel, root, previews } = await mount();
    // the preview's switch: "Try it on the whole app"
    const toggle = root.querySelector<HTMLElement>(
      '.pn-card--preview :is(.fv-switch, [role="switch"])',
    );
    toggle?.click();
    await panel.updateComplete;
    expect(previews.at(-1)).toEqual({
      look: {
        palette: 'linen',
        shape: 'soft',
        pills: 'round',
        tabs: TABS_DEFAULTS,
        chrome: CHROME_DEFAULTS,
      },
    });
    panel.remove();
    expect(previews.at(-1)).toBeNull();
  });
});
