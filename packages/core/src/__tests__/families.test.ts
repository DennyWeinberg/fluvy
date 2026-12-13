// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * The cards' families on demand (`families.ts`): fetched the first time Home Assistant asks the registry for one of
 * their tags, or a dashboard on screen names one; those this device's dashboards named lately fetched as a page
 * starts; every family while a dashboard is edited. Each test runs on a fresh copy of the module and a registry of its
 * own.
 */

type Families = typeof import('../families.js');

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 10, 12);
const today = Math.floor(NOW / DAY);
const KEPT = 'fluvy:families';

/** A registry as the browser's: `get` and `whenDefined` on its prototype, nothing of ours on it. */
function registry(): CustomElementRegistry & { defined: Set<string>; asked: string[] } {
  const defined = new Set<string>();
  const asked: string[] = [];
  const proto = {
    get(this: { defined: Set<string> }, tag: string) {
      asked.push(tag);
      return this.defined.has(tag) ? (class {} as CustomElementConstructor) : undefined;
    },
    whenDefined: () => new Promise<CustomElementConstructor>(() => undefined),
  };
  return Object.assign(Object.create(proto), { defined, asked });
}

/** A fresh module, with families A (two cards) and B, each fetch counted. */
async function start(): Promise<{ families: Families; fetched: Record<string, number> }> {
  vi.resetModules();
  const families = await import('../families.js');
  const fetched: Record<string, number> = { a: 0, b: 0 };
  const fetch = (name: string) => () => {
    fetched[name] = (fetched[name] ?? 0) + 1;
    return Promise.resolve();
  };
  families.announceFamily([['fluvy-test-a-card'], ['fluvy-test-a-more-card']], fetch('a'));
  families.announceFamily([['fluvy-test-b-card']], fetch('b'));
  return { families, fetched };
}

/** A dashboard's config as Home Assistant hands it: views, sections, cards holding cards. */
const dashboard = (...types: string[]): object => ({
  title: 'Home',
  views: [
    { title: 'One', sections: [{ type: 'grid', cards: [{ type: 'tile', entity: 'light.desk' }] }] },
    {
      title: 'Two',
      cards: [{ type: 'vertical-stack', cards: types.map((type) => ({ type })) }],
    },
  ],
});

const kept = (): unknown => JSON.parse(localStorage.getItem(KEPT) ?? 'null');

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a family asked for', () => {
  it('is fetched once, the first time Home Assistant asks for one of its tags, and the registry answers as before', async () => {
    localStorage.setItem(KEPT, '{}');
    const { families, fetched } = await start();
    const reg = registry();
    await families.startFamilies(reg);
    expect(fetched).toEqual({ a: 0, b: 0 });
    expect(reg.get('fluvy-test-a-card')).toBeUndefined();
    expect(reg.get('fluvy-test-a-more-card')).toBeUndefined();
    void reg.whenDefined('fluvy-test-a-card');
    expect(fetched).toEqual({ a: 1, b: 0 });
    reg.defined.add('fluvy-test-b-card');
    expect(reg.get('fluvy-test-b-card')).toBeDefined();
    expect(fetched).toEqual({ a: 1, b: 0 });
    expect(reg.asked).toEqual([
      'fluvy-test-a-card',
      'fluvy-test-a-more-card',
      'fluvy-test-a-card',
      'fluvy-test-b-card',
    ]);
  });

  it('leaves every other tag to the registry alone, and patches a registry once', async () => {
    localStorage.setItem(KEPT, '{}');
    const { families, fetched } = await start();
    const reg = registry();
    await families.startFamilies(reg);
    const patched = reg.get;
    await families.startFamilies(reg);
    expect(reg.get).toBe(patched);
    expect(reg.get('hui-tile-card')).toBeUndefined();
    expect(reg.get('fluvy-tile-card')).toBeUndefined();
    expect(reg.get('mushroom-light-card')).toBeUndefined();
    void reg.whenDefined('button-card');
    expect(fetched).toEqual({ a: 0, b: 0 });
  });

  it('is fetched by whoever of ours builds one of its cards (`ensureCard`), once', async () => {
    localStorage.setItem(KEPT, '{}');
    const { families, fetched } = await start();
    await families.startFamilies(registry());
    void families.ensureCard('fluvy-test-b-card');
    void families.ensureCard('fluvy-test-b-card');
    void families.ensureCard('fluvy-hello-card');
    expect(fetched).toEqual({ a: 0, b: 1 });
  });

  it('is fetched again where its fetch failed (a network that dropped), and every family settles either way', async () => {
    localStorage.setItem(KEPT, '{}');
    vi.resetModules();
    const families = await import('../families.js');
    let tries = 0;
    families.announceFamily([['fluvy-test-c-card']], () =>
      ++tries === 1 ? Promise.reject(new Error('offline')) : Promise.resolve(),
    );
    await families.startFamilies(registry());
    await expect(families.everyFamily()).resolves.toBeUndefined();
    void families.ensureCard('fluvy-test-c-card');
    await Promise.resolve();
    expect(tries).toBe(2);
  });
});

describe('a part of ours that throws', () => {
  it('steps the patch aside, said once, and every family is fetched as before 1.29', async () => {
    localStorage.setItem(KEPT, '{}');
    vi.resetModules();
    const families = await import('../families.js');
    const { asidesOf } = await import('../shell/patches.js');
    let attempts = 0;
    families.announceFamily([['fluvy-test-a-card']], () => {
      attempts += 1;
      if (attempts === 1) throw new Error('reshaped');
      return Promise.resolve();
    });
    let fetchedB = 0;
    families.announceFamily([['fluvy-test-b-card']], () => Promise.resolve((fetchedB += 1)));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const reg = registry();
    await families.startFamilies(reg);
    expect(reg.get('fluvy-test-a-card')).toBeUndefined();
    expect(reg.get('fluvy-test-b-card')).toBeUndefined();
    await families.everyFamily();
    expect([attempts, fetchedB]).toEqual([2, 1]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(
      /^\[fluvy\] families stepped aside: Error: reshaped/,
    );
    expect(asidesOf(document)['families']).toBe('stepped aside: Error: reshaped');
  });

  it('on a registry that cannot be patched: steps aside, said once, every family fetched', async () => {
    localStorage.setItem(KEPT, '{}');
    const { families, fetched } = await start();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const reg = Object.freeze(registry());
    await families.startFamilies(reg);
    expect(fetched).toEqual({ a: 1, b: 1 });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/^\[fluvy\] families stepped aside: TypeError/);
  });
});

describe('what a page fetches as it starts', () => {
  it('is none on a device that has shown no dashboard yet, nor where its list cannot be read', async () => {
    let { families, fetched } = await start();
    await families.startFamilies(registry());
    expect(fetched).toEqual({ a: 0, b: 0 });

    localStorage.setItem(KEPT, 'not json');
    ({ families, fetched } = await start());
    await families.startFamilies(registry());
    expect(fetched).toEqual({ a: 0, b: 0 });
  });

  it('is the families its dashboards named in the last 30 days, and none where they named none', async () => {
    localStorage.setItem(
      KEPT,
      JSON.stringify({ 'fluvy-test-a-more-card': today - 29, 'fluvy-test-b-card': today - 30 }),
    );
    let { families, fetched } = await start();
    await families.startFamilies(registry());
    expect(fetched).toEqual({ a: 1, b: 0 });

    localStorage.setItem(KEPT, '{}');
    ({ families, fetched } = await start());
    await families.startFamilies(registry());
    expect(fetched).toEqual({ a: 0, b: 0 });
  });
});

describe('a dashboard on screen', () => {
  it('fetches the families its config names anywhere, once a config, and keeps them by the day', async () => {
    localStorage.setItem(KEPT, JSON.stringify({ 'fluvy-test-b-card': today - 40 }));
    const { families, fetched } = await start();
    await families.startFamilies(registry());
    const config = dashboard('custom:fluvy-test-a-more-card', 'custom:fluvy-tile-card', 'entities');
    families.dashboardShown(config, false);
    families.dashboardShown(config, false);
    expect(fetched).toEqual({ a: 1, b: 0 });
    expect(kept()).toEqual({ 'fluvy-test-a-more-card': today });
  });

  it('starts the list on a device that showed none with what it names, and writes none where it names nothing', async () => {
    let { families } = await start();
    families.dashboardShown(dashboard('custom:fluvy-tile-card'), false);
    expect(kept()).toBeNull();
    ({ families } = await start());
    families.dashboardShown(dashboard('custom:fluvy-test-b-card'), false);
    expect(kept()).toEqual({ 'fluvy-test-b-card': today });
  });

  it('writes the list once a day for what it names', async () => {
    localStorage.setItem(KEPT, JSON.stringify({ 'fluvy-test-a-card': today }));
    const { families } = await start();
    const write = vi.spyOn(localStorage, 'setItem');
    families.dashboardShown(dashboard('custom:fluvy-test-a-card'), false);
    expect(write).not.toHaveBeenCalled();
    families.dashboardShown(
      dashboard('custom:fluvy-test-a-card', 'custom:fluvy-test-b-card'),
      false,
    );
    expect(write).toHaveBeenCalledTimes(1);
    expect(kept()).toEqual({ 'fluvy-test-a-card': today, 'fluvy-test-b-card': today });
  });

  it('fetches every family while it is edited', async () => {
    localStorage.setItem(KEPT, '{}');
    const { families, fetched } = await start();
    await families.startFamilies(registry());
    families.dashboardShown(dashboard(), true);
    expect(fetched).toEqual({ a: 1, b: 1 });
  });

  it('is heard from the update of hui-root, and from a root drawn before the bundle arrived (`look/tabs.ts`)', async () => {
    localStorage.setItem(KEPT, '{}');
    const { families, fetched } = await start();
    const { patchViewRoots } = await import('../look/tabs.js');
    class Root extends HTMLElement {
      updated(): void {
        /* Home Assistant's */
      }
    }
    customElements.define('hui-root', Root);
    const root = Object.assign(document.body.appendChild(new Root()), {
      hass: { panelUrl: 'lovelace' },
      lovelace: { editMode: false, config: dashboard('custom:fluvy-test-a-card') },
    });
    expect(await patchViewRoots(customElements, () => null)).toBe(true);
    expect(fetched).toEqual({ a: 1, b: 0 });
    root.lovelace = { editMode: false, config: dashboard('custom:fluvy-test-b-card') };
    root.updated();
    expect(fetched).toEqual({ a: 1, b: 1 });
    expect(kept()).toEqual({ 'fluvy-test-a-card': today, 'fluvy-test-b-card': today });
    await families.everyFamily();
  });
});
