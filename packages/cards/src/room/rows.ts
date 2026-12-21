import {
  addEnglish,
  domainOf,
  formatNumber,
  idsOf,
  isUsable,
  localize,
  plural,
  resolveEntity,
  stateText,
  type EntityView,
  type HomeAssistant,
} from '@fluvy/core';
import words from '@fluvy/core/locales/en/room-rows.json';
import { countedForms, isWorking, setTone } from '../shared/counted.js';
import { iconOf, toneFor } from '../shared/domain.js';
import { membersOf, SETS } from '../shared/rounds.js';
import {
  roomLights,
  type RoomCardConfig,
  type RoomRow,
  type RoomRowDrawn,
  type RoomRowSpec,
} from './room-card.js';

/*
 * The Room card's rows of the person's choosing (#319), in a chunk of their own: the rows it lists, in its order — its
 * lights, its climate, its blinds, its fans, its media, every device, the devices no other row of it counts and rows of
 * the person's own (#353) — each with its own name, icon, tap and hold, its blinds', its fans' and the last two drawn
 * here. Fetched by the first room that lists its rows, which draws its first frame once it is here; a room that lists
 * none draws its four as ever and never pays for it.
 */

// the rows' words, in their chunk: said once it has landed, which a room that lists its rows waits for
addEnglish(words);

/**
 * The rows a room may list: each one of its sets, every device (`all`), the devices no other row it lists counts
 * (`other`, #353), or a row of the person's own (`custom`, #353), as many as it lists.
 */
export const ROOM_ROWS: readonly RoomRow[] = [
  'lights',
  'climate',
  'covers',
  'fans',
  'media',
  'all',
  'other',
  'custom',
];

/** The rows a room draws where it lists none: its lights, its climate, its media and every device. */
export const DEFAULT_ROWS: readonly RoomRow[] = ['lights', 'climate', 'media', 'all'];

/** A row a room lists: its word, and the entry that says more of it (its name, icon, tap, hold), where it is one. */
interface Listed {
  readonly row: RoomRow;
  readonly own?: RoomRowSpec;
}

/**
 * The rows a room's config lists, in its order: a word of its own alone, or an entry naming one (`row`); each once but
 * the person's own; what names none it knows is left out.
 */
export function listedRows(config: RoomCardConfig | undefined): Listed[] {
  const seen = new Set<string>();
  return (Array.isArray(config?.rows) ? config.rows : []).flatMap((entry: unknown): Listed[] => {
    const own = typeof entry === 'object' && entry !== null ? (entry as RoomRowSpec) : undefined;
    const row = (own ? own.row : entry) as RoomRow;
    if (!ROOM_ROWS.includes(row) || seen.has(row)) return [];
    if (row !== 'custom') seen.add(row);
    return [own ? { row, own } : { row }];
  });
}

/** The rows a room asks for: those it lists, else its four (an empty list, or one of words it does not know, as none). */
const askedRows = (config: RoomCardConfig | undefined): readonly Listed[] => {
  const listed = listedRows(config);
  return listed.length ? listed : DEFAULT_ROWS.map((row) => ({ row }));
};

/** What the rows read of their room: its house, its config, its devices as the card counts them and its lights. */
export interface RowsHost {
  readonly hass: HomeAssistant | undefined;
  readonly config: RoomCardConfig | undefined;
  readonly devices: readonly string[];
  /** Its lights as the card draws them (a lamp on a plug among them); its config's, else its `light.*`, where none. */
  readonly lights?: readonly string[];
}

/** Whether an entity carries one of these labels, its own or its device's. */
function labelled(hass: HomeAssistant | undefined, id: string, labels: readonly string[]): boolean {
  const entry = hass?.entities?.[id];
  const device = entry?.device_id ? hass?.devices?.[entry.device_id] : undefined;
  return [...(entry?.labels ?? []), ...(device?.labels ?? [])].some((label) =>
    labels.includes(label),
  );
}

/** What a row of its own names of a kind: a list of them, or one. */
const named = (said: unknown): string[] =>
  [said ?? []].flat().filter((one): one is string => typeof one === 'string' && one !== '');

/**
 * What a row of the person's own counts (#353): the entities it names, from anywhere in the house, and the room's
 * devices of its domains and with its labels (where it names both, those of both).
 */
function picked({ hass, devices }: RowsHost, own: RoomRowSpec | undefined): readonly string[] {
  const [domains, labels] = [named(own?.domain), named(own?.label)];
  const chosen =
    domains.length || labels.length
      ? devices.filter(
          (id) =>
            (!domains.length || domains.includes(domainOf(id))) &&
            (!labels.length || labelled(hass, id, labels)),
        )
      : [];
  return [
    ...new Set([
      ...idsOf([own?.entities ?? []].flat()).filter((id) => hass?.states[id]),
      ...chosen,
    ]),
  ];
}

/**
 * The devices a row a room lists counts: a set's (its lights as the card draws them, its thermostats, its blinds — never
 * a door or a gate — its fans, its players), every one (`all`), a row of the person's own (`picked`), or every one no
 * other row of `rows` counts (`other`, #353): a lamp never while a Lights row is listed, a fan no row shows always.
 */
function counted(host: RowsHost, { row, own }: Listed, rows: readonly Listed[]): readonly string[] {
  const { hass, devices } = host;
  if (row === 'all') return devices;
  if (row === 'custom') return picked(host, own);
  if (row !== 'other')
    return membersOf(
      { hass, devices, lights: host.lights ?? roomLights(host.config, devices) },
      row,
    );
  const others = new Set(
    rows
      .filter((one) => one.row !== 'all' && one.row !== 'other')
      .flatMap((one) => counted(host, one, rows)),
  );
  return devices.filter((id) => !others.has(id));
}

/**
 * The rows a room draws of those it asks for (`asked`, else those it lists or its four), each where it counts anything
 * (`counted`): its lights, its thermostat, its blinds, its fans, its players, any device for every device, what the
 * other rows leave, what a row of its own picks. What its height counts (`house-heights.ts`) and its editor shows.
 */
export function heldRows(
  hass: HomeAssistant | undefined,
  config: RoomCardConfig | undefined,
  devices: readonly string[],
  asked?: readonly RoomRow[],
): RoomRow[] {
  const host: RowsHost = { hass, config, devices };
  const rows = asked ? asked.map((row) => ({ row })) : askedRows(config);
  return rows.filter((one) => counted(host, one, rows).length > 0).map(({ row }) => row);
}

/** States a blind moves in. */
const MOVING: ReadonlySet<string> = new Set(['opening', 'closing']);

/**
 * What a room's blinds say (#319): one moving by Home Assistant's word for it ("Opening"); one alone its state, and
 * how far it is open where it stands between ("Open · 40 %"); several, how many are open ("2 of 5 open", "2/5" where
 * those words would not hold), else Home Assistant's word for them closed.
 */
function blindsLine(hass: HomeAssistant | undefined, views: readonly EntityView[]): string[] {
  const usable = views.filter(isUsable);
  const moving = usable.find((view) => MOVING.has(view.state));
  if (moving) return [stateText(hass, moving)];
  const [first = views[0]!] = usable;
  const position = first.attr<number>('current_position');
  const open = usable.filter((view) => view.state === 'open').length;
  return views.length === 1
    ? [
        typeof position === 'number' && position > 0 && position < 100
          ? `${stateText(hass, first)} · ${formatNumber(hass, position, { digits: 0 })} %`
          : stateText(hass, first),
      ]
    : open
      ? [
          localize(hass, 'room-rows.open_of', { on: open, count: views.length }),
          `${open}/${views.length}`,
        ]
      : [stateText(hass, first)];
}

/** The rows drawn here, never by the card: its blinds, its fans (#319), what the rest leave and its own (#353). */
const HERE: ReadonlySet<RoomRow> = new Set(['covers', 'fans', 'other', 'custom']);

/**
 * A row only a listed one draws, of what it counts (`counted`), none where that is none: its blinds, in their tone
 * while one is open; its fans and a row of the person's own (#353: its first device's glyph, "Devices" till it is
 * named), in theirs while one is on (its own `tone` first), saying how many are as its lights' row does; the devices
 * no other row counts (#353) in the accent or their own tone while any is on, saying how many cannot be read where
 * any cannot. Neutral at rest, as every row (#318).
 */
function hereRow(host: RowsHost, one: Listed, rows: readonly Listed[]): RoomRowDrawn | undefined {
  const { hass } = host;
  const { row, own } = one;
  const ids = counted(host, one, rows);
  if (!ids.length) return undefined;
  const views = ids.map((id) => resolveEntity(hass, id));
  const count = countedForms(hass, ids, (id) => resolveEntity(hass, id));
  const lit = views.some(isWorking);
  if (row === 'other') {
    const unavailable = views.filter((view) => !isUsable(view)).length;
    return [
      'dots',
      localize(hass, 'room-rows.other'),
      unavailable ? [plural(hass, 'room.unavailable', unavailable, { count: unavailable })] : count,
      setTone(lit, own?.tone ?? 'accent'),
      row,
    ];
  }
  if (row === 'custom')
    return [
      iconOf(views[0]!),
      localize(hass, 'entities.devices'),
      count,
      setTone(lit, own?.tone ?? toneFor(views[0]!)),
      row,
    ];
  const [word, glyph] = SETS[row as 'covers' | 'fans'];
  return [
    glyph,
    localize(hass, word),
    row === 'covers' ? blindsLine(hass, views) : count,
    setTone(lit, toneFor(views[0]!)),
    row,
  ];
}

/**
 * The rows a room lists, in its order (`listedRows`): the card's own as it drew them (`drawn`: its lights, climate,
 * media and every device, each where it has them), the rest drawn here (`hereRow`); each with its own icon and name,
 * the entry that says them handed on for its tap and hold. A list of none the card's four, as ever.
 */
export function listed(host: RowsHost, drawn: readonly RoomRowDrawn[]): readonly RoomRowDrawn[] {
  const rows = listedRows(host.config);
  if (!rows.length) return drawn;
  return rows.flatMap((one): RoomRowDrawn[] => {
    const { row, own } = one;
    const found = HERE.has(row) ? hereRow(host, one, rows) : drawn.find((each) => each[4] === row);
    if (!found) return [];
    const [glyph, title, sub, tone] = found;
    return own ? [[own.icon ?? glyph, own.name || title, sub, tone, row, own]] : [found];
  });
}
