import { pagesWords } from './i18n/index.js';
import type { LayoutHeight } from './layout-heights.js';
import { announceCard } from './register.js';
import { guard, stepAside } from './shell/patches.js';
import { readStored, writeStored } from './storage.js';

/*
 * The cards' families, fetched on demand (1.29). Every page announces a family's cards as the bundle starts (their
 * names in the card picker, their heights) and fetches its chunk once one of its cards is wanted:
 * - a dashboard on screen names its cards (`dashboardShown`): the families of every card in it, every view, are
 *   fetched, and kept on this device (`KEPT`), whose next pages fetch them as the bundle starts, so a card shown again
 *   is drawn as soon as before; a dashboard edited fetches every family, as its card picker and editors may ask for
 *   any card;
 * - Home Assistant asks the registry whether a card's tag is defined before it builds the card (`customElements.get`)
 *   and, where it is not, keeps an error card hidden in the card's place for two seconds and builds the card again the
 *   moment its tag is defined (`whenDefined`): the registry is patched to fetch the family of a tag of ours asked for
 *   and not defined, and nothing else; what it answers stays Home Assistant's, and every other tag goes straight
 *   through;
 * - who of ours builds a card asks for its family first (`ensureCard`).
 * A device that has shown no dashboard yet fetches none as the bundle starts: its first dashboard fetches what it names
 * (on a slow network, sooner than every family fetched at once, as every page did before 1.29).
 */

/** A family of cards: what fetches its chunk (which defines its cards as it lands), and the fetch while it stands. */
interface Family {
  readonly fetch: () => Promise<unknown>;
  landed?: Promise<unknown> | undefined;
}

const families: Family[] = [];
const byTag = new Map<string, Family>();

/** The patch's name in the shell's report, and its mark on the registry: the first build on a page puts it on. */
const PATCH = 'families';
const MARK = '__fluvyFamilies';

/** Where this device keeps the family cards its dashboards named, each tag by the day a dashboard last named it. */
const KEPT = 'fluvy:families';
/** How long a family no dashboard of this device names any longer is still fetched as a page starts. */
const KEEP_DAYS = 30;

const today = (): number => Math.floor(Date.now() / 86_400_000);

/** Fetches a family, once: one whose fetch failed (a network that dropped) is fetched again the next time it is asked. */
const land = (family: Family): Promise<unknown> =>
  (family.landed ??= family.fetch().catch((error: unknown) => {
    family.landed = undefined;
    throw error;
  }));

/** Fetches families, once each: what they fetched, landed (a fetch that throws is one that failed, never a throw). */
const landAll = (list: readonly Family[]): Promise<unknown> =>
  Promise.all(list.map((family) => new Promise((done) => done(land(family)))));

/** The families of tags, those of ours. */
const familiesOf = (tags: Iterable<string>): Family[] =>
  [...tags].flatMap((tag) => byTag.get(tag) ?? []);

/** A family's cards, announced (their names, their heights) with what fetches their chunk. */
export function announceFamily(
  entries: readonly (readonly [tag: string, height?: LayoutHeight])[],
  fetch: () => Promise<unknown>,
): void {
  const family: Family = { fetch };
  families.push(family);
  for (const [tag, height] of entries) {
    announceCard(tag, height);
    byTag.set(tag, family);
  }
}

let every: Promise<unknown> | undefined;

/**
 * Every family fetched and defined: settled either way, so what waits on it draws with what landed; asked again after
 * one failed, those not landed are fetched again.
 */
export const everyFamily = (): Promise<unknown> =>
  (every ??= landAll(families).catch(() => {
    every = undefined;
  }));

/** `customElements.whenDefined` for a card, its family fetched first where it is one of ours. */
export function ensureCard(tag: string): Promise<CustomElementConstructor> {
  void landAll(familiesOf([tag]));
  return customElements.whenDefined(tag);
}

/** The family tags this device's dashboards named in the last `KEEP_DAYS`, each by the day. */
function kept(): Record<string, number> {
  const named = readStored<Record<string, number>>(KEPT);
  const since = today() - KEEP_DAYS;
  return named && typeof named === 'object'
    ? Object.fromEntries(Object.entries(named).filter(([, day]) => day > since))
    : {};
}

/**
 * Asks for the family of a tag asked for and not defined, on the registry Home Assistant asks (`get` and
 * `whenDefined`, each still answering as it did). A part of ours that throws steps the patch aside, said once, and
 * every family is fetched, as before 1.29.
 */
function patch(registry: CustomElementRegistry): void {
  const marked = registry as CustomElementRegistry & { [MARK]?: true };
  if (marked[MARK]) return;
  const { get, whenDefined } = registry;
  const ask = (tag: string): void => {
    const family = byTag.get(tag);
    if (family && !family.landed && guard(PATCH, () => land(family)) === undefined)
      void everyFamily();
  };
  try {
    Object.assign(registry, {
      get(this: CustomElementRegistry, tag: string) {
        const found = get.call(this, tag);
        if (!found) ask(tag);
        return found;
      },
      whenDefined(this: CustomElementRegistry, tag: string) {
        if (!get.call(this, tag)) ask(tag);
        return whenDefined.call(this, tag);
      },
      [MARK]: true,
    });
  } catch (error) {
    stepAside(PATCH, error);
    void everyFamily();
  }
}

/**
 * The families as the bundle starts: the registry patched, and the families this device's dashboards named lately
 * fetched. What it fetched, landed.
 */
export function startFamilies(registry: CustomElementRegistry = customElements): Promise<unknown> {
  patch(registry);
  return landAll(familiesOf(Object.keys(kept())));
}

/** The tags of our family cards a dashboard's config names, anywhere (its views, its sections, the cards they hold). */
function tagsIn(config: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(config)) for (const item of config) tagsIn(item, found);
  else if (config && typeof config === 'object')
    for (const [key, value] of Object.entries(config)) {
      const tag = key === 'type' && typeof value === 'string' ? value.replace(/^custom:/, '') : '';
      if (byTag.has(tag)) found.add(tag);
      else tagsIn(value, found);
    }
  return found;
}

/** The configs already read: a dashboard's root updates with every change of the house, its config stays. */
const read = new WeakSet<object>();

/**
 * A dashboard on screen, by its config: the families of its cards fetched, and kept on this device by the day; every
 * family while it is edited (its card picker and editors may ask for any card).
 */
export function dashboardShown(config: object, editing: boolean): void {
  // a dashboard edited: every card for the picker, and the words its search reads under each name
  if (editing) void Promise.all([everyFamily(), pagesWords()]);
  if (editing || read.has(config)) return;
  read.add(config);
  const tags = [...tagsIn(config)];
  void landAll(familiesOf(tags));
  const named = kept();
  const day = today();
  if (tags.some((tag) => named[tag] !== day))
    writeStored(KEPT, { ...named, ...Object.fromEntries(tags.map((tag) => [tag, day])) });
}
