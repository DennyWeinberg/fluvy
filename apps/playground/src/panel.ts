import {
  DEMO_AREAS,
  DEMO_DASHBOARDS,
  DEMO_ENERGY_SOURCES,
  DEMO_EXTRAS,
  DEMO_FLOORS,
  DEMO_ROOMS,
  demoHass,
} from '@fluvy/demo-home';
import { COMMUNITY_PALETTES } from '@fluvy/tokens/community';
import '@fluvy/cards/panel';
import {
  CHART_DEFAULTS,
  HOUSE_DEFAULTS,
  WALL_DEFAULTS,
  writeDevice,
  type HassEntity,
  type HomeAssistant,
  type Look,
  type LookHandle,
  type SavedSeries,
} from '@fluvy/core';
import { defineFormStub } from './ha-form.js';
import { defineSelectorStub } from './ha-selector.js';
import { createMemoryLook, type MemoryLook } from './look-memory.js';
import { later, underWay } from './rest.js';

/**
 * A moment of the panel to look at, `?state=`: a look chosen but not applied (`pending`), a custom palette
 * being made (`custom`), someone who is not an administrator (`guest`), a house without the automatic
 * dashboard (`missing`), Reset armed (`armed`), the notice after a save (`saved`), a person wearing their own
 * look (`own`), the look on the whole of Home Assistant (`everywhere`, with the frame), a look tried on the whole
 * app with nothing changed (`trial`), a profile that chose the Fluvy theme (`themed`) or Fluvy Dark (`themed-dark`),
 * the house's default theme Fluvy Light (`house-light`), edits on the other tabs
 * waiting to be saved (`edits`), the language menu open (`menu`), every template's dashboard created, the home's
 * leaving out a water heater and the inverter's MPPT readings (`dashboards`), a dashboard's Recreate row armed
 * (`recreate`), this browser a wall panel (`wall`), read at 125 % with its screensaver at that size too (`sized`,
 * #190), three palettes saved by the house (`palettes`), the wall dark
 * with a veil on the mesh (`night`), a warning of the house's own saved and a danger in its very colour waiting
 * (`statuses`), the house's charts in the soft style with a gauge that moves (`styled`: every fine row, its waves
 * too), three sets of series colours kept by the house, the second worn (`sets`), a new set being made with two
 * colours too close, one too pale for a light card, which it wears deepened, and two of the palette's, the first
 * being picked (`editor`), the house's cards see-through at 80 % (`glass`). The home dashboard being customised
 * (`customise`, #170: on the demo home, opened by its address), with changes waiting — a card hidden, one moved first,
 * a light left out of a list and a switch added to it, a view hidden (`changes`) — with what was saved before
 * (`customised`: the clock as an analogue one, a room put first), its lights unfolded to their entities (`list`), the
 * clock's options in their sheet (`sheet`). The house's rooms in an order of its own, the home dashboard grouping by
 * room and drawing its scenes as chips (`rooms`, #189: with `dashboards`). And 1.21's (#188): the tabs unfolded under
 * the view's place among them (`tabs`), a row lifted on its way up the list (`drag`: the scenes, as a mouse or a
 * finger holds them), the kitchen's and the living room's scenes shown on Home as well and put first (`centre`: a
 * command centre of the rooms' scenes), the sheet "Add a card" on the dashboard's own cards with two of them picked
 * (`add`), on Fluvy's cards (`cards`) and on one of them in its own form, drawn over it (`new`). And 1.28's (#331): the
 * Sensors view named Car with an icon of its own, and a view of the person's own, Garage, with the car charger shown
 * from Energy and the garage door's card, opened on Car (`named`) or on Garage (`garage`); the sheet "Add a view", a
 * name typed and an icon picked (`addview`); and, without the
 * panel, what Home Assistant's pencil opens on the dashboard (`pencil`: its "Edit dashboard" dialog with the
 * strategy's form; `written`: on a dashboard whose lights a person wrote as `mini`, a value the form does not offer,
 * #202). A dashboard's own sidebar (#187: `sidebar`, its section opened on the home dashboard by its
 * address), which holds the ready-made one (`sidepreset`) or one of the person's own at the end, as a card, folding
 * (`sideown`), or opened on a dashboard kept in a YAML file (`sideyaml`). Several join with commas.
 */
export type PanelState =
  | 'pending'
  | 'custom'
  | 'guest'
  | 'missing'
  | 'armed'
  | 'saved'
  | 'own'
  | 'everywhere'
  | 'trial'
  | 'themed'
  | 'themed-dark'
  | 'house-light'
  | 'edits'
  | 'menu'
  | 'dashboards'
  | 'recreate'
  | 'wall'
  | 'sized'
  | 'palettes'
  | 'night'
  | 'statuses'
  | 'styled'
  | 'sets'
  | 'editor'
  | 'glass'
  | 'customise'
  | 'changes'
  | 'customised'
  | 'list'
  | 'sheet'
  | 'rooms'
  | 'tabs'
  | 'drag'
  | 'centre'
  | 'add'
  | 'cards'
  | 'new'
  | 'named'
  | 'garage'
  | 'addview'
  | 'pencil'
  | 'written'
  | 'sidebar'
  | 'sidepreset'
  | 'sideown'
  | 'sideyaml';

/**
 * Three sets of series colours a house might keep: the earth's, which follows the palette (its colours named), the
 * sea's and an evening's (hexes, fixed).
 */
const SETS: readonly SavedSeries[] = [
  {
    id: 'garden',
    name: 'Garden',
    colours: ['graph-4', 'solar', 'graph-6', 'ok', 'water', 'graph-2'],
  },
  {
    id: 'sea',
    name: 'Sea',
    colours: ['#1d4ed8', '#0f766e', '#7c3aed', '#0e7490', '#be185d', '#4d7c0f'],
  },
  {
    id: 'evening',
    name: 'Evening',
    colours: ['#c2410c', '#9d174d', '#6d28d9', '#b45309', '#1e40af', '#047857'],
  },
];

/** The dashboards our templates create, as the panel would (the home's is `fluvy-auto` in the demo home already). */
const TEMPLATE_DASHBOARDS = [
  {
    url_path: 'fluvy-rooms',
    title: 'Fluvy · Rooms',
    icon: 'fluvy:rooms',
    type: 'custom:fluvy-rooms',
  },
  {
    url_path: 'fluvy-energy',
    title: 'Fluvy · Energy',
    icon: 'fluvy:bolt',
    type: 'custom:fluvy-energy',
  },
  {
    url_path: 'fluvy-security',
    title: 'Fluvy · Security',
    icon: 'fluvy:shield',
    type: 'custom:fluvy-security',
  },
  { url_path: 'fluvy-wall', title: 'Fluvy · Wall', icon: 'fluvy:frame', type: 'custom:fluvy-wall' },
  {
    url_path: 'fluvy-lights',
    title: 'Fluvy · Lights',
    icon: 'fluvy:bulb',
    type: 'custom:fluvy-lights',
  },
  {
    url_path: 'fluvy-climate',
    title: 'Fluvy · Climate',
    icon: 'fluvy:thermo',
    type: 'custom:fluvy-climate',
  },
] as const;
/** The template dashboards this page has (created by the state, or by the panel's Create). */
const created = new Map<string, (typeof TEMPLATE_DASHBOARDS)[number]>();
/** Tells the mounted panel the dashboards changed (Home Assistant hands a new `panels` in that case). */
let onPanels: (() => void) | undefined;

/**
 * The settings panel outside Home Assistant: `?panel=appearance` (or scope, dashboard, wall, preferences).
 * Its settings live in memory behind the same websocket messages Home Assistant answers, and the live
 * look engine applies them to this page — what the panel does here is what it does at home. A page that already
 * runs on a `MemoryLook` (the demo) hands it over, so the panel shows that page's settings.
 */
export function mountPanel(
  stage: HTMLElement,
  hass: HomeAssistant,
  tab: string,
  dark: boolean,
  states: readonly PanelState[] = [],
  look: MemoryLook = createMemoryLook(document, dark),
): { panel: HTMLElement; look: MemoryLook } {
  const has = (state: PanelState): boolean => states.includes(state);
  created.clear();
  if (has('dashboards')) {
    for (const dashboard of TEMPLATE_DASHBOARDS) created.set(dashboard.url_path, dashboard);
    configs.set('fluvy-auto', {
      strategy: {
        type: 'custom:fluvy-home',
        exclude: ['water_heater.tank', 'sensor.inverter_mppt_*'],
      },
    });
    // the wall's "rooms shown" are the house's areas: the demo home's, on this page; the water heater the home leaves
    // out is the house's own, named
    hass = {
      ...hass,
      areas: Object.fromEntries(DEMO_AREAS.map((area) => [area.area_id, { ...area }])),
      states: {
        ...hass.states,
        'water_heater.tank': {
          entity_id: 'water_heater.tank',
          state: 'eco',
          attributes: { friendly_name: 'Water heater' },
          last_changed: '2026-09-17T19:47:00Z',
          last_updated: '2026-09-17T19:47:00Z',
        } as HassEntity,
      },
    } as HomeAssistant;
  }
  // the home dashboard by room, its scenes as chips, and the floors its rooms are on (#189)
  if (has('rooms')) {
    configs.set('fluvy-auto', {
      strategy: { type: 'custom:fluvy-home', group_by: 'room', scenes_style: 'chips' },
    });
    hass = {
      ...hass,
      floors: Object.fromEntries(DEMO_FLOORS.map((floor) => [floor.floor_id, { ...floor }])),
    } as HomeAssistant;
  }
  // Customise reads a whole house: the demo home's, with its rooms, its energy and one of everything
  demoHome = has('customise');
  if (demoHome) hass = withDemoHome(hass);
  if (has('customised'))
    configs.set('fluvy-auto', { strategy: { type: 'custom:fluvy-home', edit: SAVED_EDIT } });
  if (has('centre'))
    configs.set('fluvy-auto', { strategy: { type: 'custom:fluvy-home', edit: CENTRE_EDIT } });
  if (has('named') || has('garage'))
    configs.set('fluvy-auto', { strategy: { type: 'custom:fluvy-home', edit: NAMED_EDIT } });
  // a sidebar the home dashboard already has, beside its strategy: the ready-made one, or the person's own
  if (has('sidepreset') || has('sideown'))
    configs.set('fluvy-auto', {
      strategy: { type: 'custom:fluvy-home' },
      fluvy_sidebar: has('sideown') ? OWN_SIDEBAR : PRESET_SIDEBAR,
    });
  yamlMode = has('sideyaml');
  // two sensors that see a person, so the Screen card offers its wake-on-motion dropdown (a room as the hint)
  if (has('wall')) hass = withMotionSensors(hass);
  // the dashboards as Home Assistant hands them to every frontend (its own Overview, the house's, maybe ours)
  hass = { ...hass, panels: panelsFor(states) } as HomeAssistant;
  if (has('guest')) hass = { ...hass, user: { ...hass.user, is_admin: false } } as HomeAssistant;
  if (has('themed'))
    hass = {
      ...hass,
      selectedTheme: { theme: 'Fluvy' },
      themes: { ...hass.themes, theme: 'Fluvy' },
    } as HomeAssistant;
  // Home Assistant holds a theme of one mode to it: Fluvy Dark is dark whatever the profile's mode says
  if (has('themed-dark'))
    hass = {
      ...hass,
      selectedTheme: { theme: 'Fluvy Dark' },
      themes: { ...hass.themes, theme: 'Fluvy Dark', darkMode: true },
    } as HomeAssistant;
  if (has('house-light'))
    hass = {
      ...hass,
      themes: {
        ...hass.themes,
        default_theme: 'Fluvy Light',
        theme: 'Fluvy Light',
        darkMode: false,
      },
    } as HomeAssistant;
  const { handle } = look;
  const { store } = handle;

  if (has('own')) void store.savePersonal({ palette: 'blaze', shape: 'round' });
  // three palettes the house keeps (the community's, renamed, so "Yours" shows apart from "Community")
  if (has('palettes'))
    void store.saveHouse({
      palettes: COMMUNITY_PALETTES.map((file) => ({
        ...file,
        name: `ours-${file.name}`,
        title: `Our ${file.title.toLowerCase()}`,
        author: 'Marta',
      })),
    });
  if (has('everywhere')) void store.saveHouse({ scope: 'everywhere', frame: true });
  // #47's orange as the house's warning
  if (has('statuses')) void store.saveHouse({ statuses: { warning: '#dc630b' } });
  // the house's charts in the soft style with the liquid for its gauge (every fine row they act on, the waves too), and
  // its own sets of series colours, Sea worn
  if (has('styled') || has('sets'))
    void store.saveHouse({
      charts: {
        ...CHART_DEFAULTS,
        ...(has('styled') ? { style: 'soft' as const, gauge: 'liquid' as const } : {}),
        ...(has('sets') ? { series: 'sea' } : {}),
      },
      ...(has('sets') ? { chartSets: SETS } : {}),
    });
  // the house's rooms in an order of its own: the kitchen first, then the living room (#189)
  if (has('rooms'))
    void store.saveHouse({
      rooms: { sort: 'auto', order: ['kitchen', 'living_room', 'bedroom', 'garden'] },
    });
  // every card see-through at 80 %, what shows through blurred (the appearance preview on its picture)
  if (has('glass')) void store.saveHouse({ cards: { ...HOUSE_DEFAULTS.cards, opacity: 80 } });
  // the wall at night: always dark, veiled at 40 %, on the mesh (the tab's preview shows it so)
  if (has('night'))
    void store.saveHouse({
      wall: { ...WALL_DEFAULTS, theme: 'dark', nightDim: 40, background: 'wall' },
    });

  // what this browser is: the panel reads its memory when it is made
  writeDevice({
    wall: has('wall'),
    ...(has('sized') ? { zoom: 125 as const, screensaverZoom: true } : {}),
  });
  const panel = document.createElement('fluvy-panel') as HTMLElement & {
    hass: HomeAssistant;
    handle: LookHandle;
    route: { prefix: string; path: string };
    narrow: boolean;
    draft: Look | undefined;
    resetArmed: boolean;
    recreateArmed: string;
    tryOnApp: boolean;
    houseEdit: Record<string, unknown>;
    personalEdit: Record<string, unknown>;
    strategyEdits: Record<string, unknown>;
    seriesDraft: unknown;
    notice: string;
    updateComplete: Promise<boolean>;
  };
  panel.handle = handle;
  // Customise is opened as a link to it opens it: the dashboard's url path after the tab's
  panel.route = {
    prefix: '/fluvy',
    path: has('customise')
      ? '/dashboard/fluvy-auto'
      : has('sideyaml')
        ? '/dashboard/dashboard-energy/sidebar'
        : has('sidebar')
          ? '/dashboard/fluvy-auto/sidebar'
          : `/${tab}`,
  };
  panel.narrow = window.innerWidth < 870;
  panel.hass = hass;
  onPanels = () => {
    panel.hass = { ...panel.hass, panels: panelsFor(states) } as HomeAssistant;
  };
  stage.classList.add('pg-panel');
  // the Dashboards tab's entity picker is Home Assistant's, and so is the form a card's options are edited in
  defineSelectorStub();
  if (has('customise')) defineFormStub();
  stage.append(panel);
  // the panel drawn: defined once its words are here (another language's second part, 1.29), then its first update
  const drawn = customElements.whenDefined('fluvy-panel').then(() => panel.updateComplete);
  // the panel fits its words again 1.2 s after its first draw, its own safety net for a face usable late (`fontTimer`
  // in the panel): the page rests once it has
  underWay(drawn.then(() => new Promise((done) => setTimeout(done, 1200))));
  // the moment asked for, once the panel has its settings
  later(50, () => {
    if (has('pending')) panel.draft = { palette: 'volt', shape: 'round', pills: 'round' };
    if (has('custom'))
      panel.draft = {
        palette: {
          character: 'vivid',
          base: 'cool',
          accent: '#ff4a1a',
          fill: 'solid',
          highlight: '#e2ff3d',
        },
        shape: 'soft',
        pills: 'round',
      };
    if (has('armed')) panel.resetArmed = true;
    if (has('recreate')) panel.recreateArmed = 'fluvy-auto';
    if (has('trial')) panel.tryOnApp = true;
    if (has('edits')) {
      panel.houseEdit = { frame: false };
      panel.personalEdit = { haptics: false };
    }
    // a danger in the warning's very colour, not saved yet: the panel says the two are close
    if (has('statuses')) panel.houseEdit = { statuses: { warning: '#dc630b', danger: '#dc630b' } };
    // a set being made: two blues a breath apart (said), the palette's third series colour and its solar (they follow
    // the palette), a cream the light card wears deepened and a purple the dark one wears lifted (fitted, nothing to
    // say); the third is being picked
    if (has('editor'))
      panel.seriesDraft = {
        name: 'Dusk',
        colours: ['#1d4ed8', '#1f52dc', 'graph-3', 'solar', '#f4e9d0', '#7e22ce'],
        slot: 2,
      };
    if (has('changes'))
      panel.strategyEdits = {
        'fluvy-auto': { edit: { ...(has('customised') ? SAVED_EDIT : {}), ...PENDING_EDIT } },
      };
    if (has('list') || has('sheet')) later(400, () => unfold(panel, has('sheet')));
    const moment = (
      ['tabs', 'drag', 'add', 'cards', 'new', 'named', 'garage', 'addview'] as const
    ).find(has);
    if (moment) later(400, () => MOMENTS[moment](panel));
    if (has('saved')) panel.notice = hass.language === 'es' ? 'Guardado' : 'Saved';
    if (has('menu'))
      underWay(
        drawn.then(() => {
          const select = panel.shadowRoot?.querySelector('fluvy-select');
          if (select) select.open = true;
        }),
      );
  });
  return { panel, look };
}

/** What a person saved on the home dashboard before: the clock as an analogue one, the garden's card first. */
const SAVED_EDIT = {
  cards: {
    'home/clock': { options: { face: 'analog' } },
    'rooms/room:garden': { order: 0 },
  },
};
/**
 * What waits in the bar: the weather hidden, the energy flow read second, the patio's light left out of Home's lights
 * and the fan's switch added to them, the Media view hidden.
 */
const PENDING_EDIT = {
  views: { media: { hidden: true } },
  cards: {
    ...SAVED_EDIT.cards,
    'home/weather': { hidden: true },
    'home/flow': { order: 1 },
  },
  entities: {
    'home/lights': { drop: ['switch.patio_light'], add: ['switch.washing_machine_outlet'] },
  },
};

/**
 * A command centre on Home (#188): the kitchen's and the living room's scenes shown there as well, read first and
 * second, each still its room's own card and titled here after its room.
 */
const CENTRE_EDIT = {
  views: { home: { also: ['room-kitchen/scenes', 'room-living_room/scenes'] } },
  cards: {
    'home/also:room-kitchen/scenes': { order: 0, options: { title: 'Kitchen' } },
    'home/also:room-living_room/scenes': { order: 1, options: { title: 'Living room' } },
  },
};

/**
 * Views named and made by the person (#331): the Sensors view as their car's, under its icon, and a Garage of their own
 * after the tabs, the car charger the Energy view draws shown there as well and the garage door's card of their own.
 */
const NAMED_EDIT = {
  views: {
    sensors: { title: 'Car', icon: 'mdi:car-electric' },
    'own-garage': {
      title: 'Garage',
      icon: 'mdi:garage',
      add: [{ type: 'custom:fluvy-cover-card', entity: 'cover.garage_door' }],
      also: ['energy/charger'],
    },
  },
};

/** The rooms' own scenes of the house Customise reads: what a person brings to Home as a command centre. */
const ROOM_SCENES = [
  ['scene.kitchen_cooking', 'Cooking', 'kitchen'],
  ['scene.kitchen_dinner', 'Dinner', 'kitchen'],
  ['scene.kitchen_cleaning_up', 'Cleaning up', 'kitchen'],
  ['scene.living_room_reading', 'Reading', 'living_room'],
  ['scene.living_room_film', 'Film night', 'living_room'],
] as const;

/** The ready-made sidebar, as the panel's *Clock and pages* writes it for a house with no weather. */
const PRESET_SIDEBAR = {
  header: { cards: [{ type: 'custom:fluvy-clock-card', face: 'digital' }] },
  menu: { items: 'views' },
  footer: {
    cards: [
      {
        type: 'custom:fluvy-alerts-card',
        variant: 'banner',
        alerts: ['hazards', 'open', 'unlocked', 'errors', 'low_battery'].map((preset) => ({
          preset,
        })),
      },
    ],
  },
};
/** A sidebar of a person's own: at the end, as one card that folds, a thermostat in its middle. */
const OWN_SIDEBAR = {
  position: 'end',
  style: 'card',
  width: { tablet: 240 },
  collapsible: true,
  ...PRESET_SIDEBAR,
  cards: [{ type: 'custom:fluvy-thermostat-card', entity: 'climate.living', variant: 'compact' }],
};

/** Whether the page's house is the demo home (the energy preferences are then its own). */
let demoHome = false;
/** Whether the house's Energy dashboard is kept in a YAML file (Home Assistant then refuses to save it). */
let yamlMode = false;

/** A name the demo home left as its entity's id (`heat_pump`), as a person would write it ("Heat pump"). */
const named = (name: unknown): { friendly_name?: string } =>
  typeof name === 'string' && /^[a-z0-9_]+$/.test(name)
    ? { friendly_name: (name[0]?.toUpperCase() ?? '') + name.slice(1).replace(/_/g, ' ') }
    : {};

/** The house as the demo home: its rooms, floors and devices, its entities over the page's own. */
function withDemoHome(hass: HomeAssistant): HomeAssistant {
  const demo = demoHass({
    more: [
      ...DEMO_EXTRAS,
      ...DEMO_ROOMS,
      ...ROOM_SCENES.map(([id, name, area]) => ({
        id,
        state: 'unknown',
        attributes: { friendly_name: name },
        registry: { area_id: area },
      })),
    ],
    sources: DEMO_ENERGY_SOURCES,
  });
  const stamp = '2026-09-17T19:47:00Z';
  return {
    ...hass,
    states: {
      ...hass.states,
      ...Object.fromEntries(
        Object.entries(demo.states).map(([entity_id, state]) => [
          entity_id,
          {
            entity_id,
            ...state,
            attributes: { ...state.attributes, ...named(state.attributes['friendly_name']) },
            last_changed: stamp,
            last_updated: stamp,
          },
        ]),
      ),
    },
    entities: demo.entities,
    devices: demo.devices,
    areas: demo.areas,
    floors: demo.floors,
  } as unknown as HomeAssistant;
}

/**
 * What a selector finds in the panel, once it is drawn (five seconds at most): the first, the one at a place among
 * them, or the one that says a text (a card's name, as the card picker says it in the page's language).
 */
async function find(
  panel: HTMLElement,
  selector: string,
  which: number | string = 0,
): Promise<HTMLElement | null> {
  for (let tries = 0; tries < 100; tries++) {
    const all = [...(panel.shadowRoot?.querySelectorAll<HTMLElement>(selector) ?? [])];
    const found =
      typeof which === 'number'
        ? all[which]
        : all.find((node) => node.textContent?.trim() === which);
    if (found) return found;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return null;
}

/**
 * Unfolds Home's lights to their entities, as a tap on their row does; with `sheet`, the clock instead, and its
 * options in their sheet (the sliders among its buttons). Each waits for what it taps to be drawn.
 */
async function unfold(panel: HTMLElement, sheet: boolean): Promise<void> {
  const part = `.cz-part[data-part="home/${sheet ? 'clock' : 'lights'}"]`;
  (await find(panel, `${part} > .fv-row`))?.click();
  // the fifth of its buttons, after its four moves
  if (sheet) (await find(panel, `${part} > .cz-detail > .cz-actions .fv-action`, 4))?.click();
}

/** The sheet "Add a card", opened as a tap on its row opens it; then a way of its three, as a tap on its chip. */
async function adding(panel: HTMLElement, way = 0): Promise<void> {
  (await find(panel, '.cz-view .fv-row:has(> .fv-row__btn)'))?.click();
  if (way) (await find(panel, '.cz-sheet .fv-chip', way))?.click();
}

/** The moments of Customise (1.21's, #188; 1.28's, #331), each reached as a person reaches it: by taps on it. */
const MOMENTS: Record<
  'tabs' | 'drag' | 'add' | 'cards' | 'new' | 'named' | 'garage' | 'addview',
  (panel: HTMLElement) => Promise<void>
> = {
  tabs: async (panel) => {
    (await find(panel, '.cz-place > .fv-row'))?.click();
  },
  // the scenes on their way up the list, as Home Assistant's sorting holds a row: lifted, three rows from the top
  drag: async (panel) => {
    const scenes = await find(panel, '.cz-part[data-part="home/scenes"]');
    const rows = scenes?.parentElement?.querySelectorAll('.cz-part');
    if (!scenes || !rows) return;
    scenes.classList.add('sortable-chosen', 'sortable-ghost');
    rows[2]?.before(scenes);
  },
  // the rooms' scenes found and picked: what a command centre on Home is made of
  add: async (panel) => {
    // searched by the dashboard's own word for scenes, in the page's language: what Home's row is called
    const word = (await find(panel, '.cz-part[data-part="home/scenes"] .fv-row__title'))
      ?.textContent;
    await adding(panel);
    const field = await find(panel, '.cz-sheet .cz-search input');
    if (!(field instanceof HTMLInputElement)) return;
    field.value = word?.trim() ?? '';
    field.dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, 100));
    // the rooms' own, each under its room's name (the house's, in no language)
    for (const rows of panel.shadowRoot?.querySelectorAll<HTMLElement>('.cz-sheet .pn-rows') ?? [])
      if (['Kitchen', 'Living room'].includes(rows.previousElementSibling?.textContent ?? ''))
        rows.querySelector<HTMLElement>('.fv-row')?.click();
  },
  cards: (panel) => adding(panel, 1),
  new: async (panel) => {
    await adding(panel, 1);
    // the light card's row, by the name the card picker gives it in the page's language (#193)
    const light = window.customCards?.find((card) => card.type === 'fluvy-light-card')?.name;
    (
      await find(panel, '.cz-sheet .fv-row__title', light?.replace(/^Fluvy · /, '') ?? 'Light')
    )?.click();
  },
  // a view by its chip, as a tap on it opens it: named by the person, so the same in every language
  named: async (panel) => (await find(panel, '.cz-top .fv-chip', 'Car'))?.click(),
  garage: async (panel) => (await find(panel, '.cz-top .fv-chip', 'Garage'))?.click(),
  // the sheet opened by its row's button, a name typed into its field and an icon picked in Home Assistant's picker
  addview: async (panel) => {
    (await find(panel, '.cz-top .fv-row:has(> .fv-row__btn)'))?.click();
    const [name, icon] = [
      await find(panel, '.cz-sheet ha-selector'),
      await find(panel, '.cz-sheet ha-selector', 1),
    ];
    await (name as (HTMLElement & { updateComplete?: Promise<unknown> }) | null)?.updateComplete;
    const input = name?.shadowRoot?.querySelector('input');
    if (input) {
      input.value = 'Garage';
      input.dispatchEvent(new Event('input'));
    }
    icon?.dispatchEvent(new CustomEvent('value-changed', { detail: { value: 'mdi:garage' } }));
  },
};

/** The dashboard panels of the demo home (one of them the home template's, unless `missing`) and the created ones. */
const MOTION_SENSORS = [
  ['binary_sensor.pg_hall_motion', 'Hallway motion', 'motion', 'pg_hall', 'Hallway'],
  ['binary_sensor.pg_porch_occupancy', 'Porch occupancy', 'occupancy', undefined, undefined],
] as const;

/** The house with two sensors that see a person, one of them in a room. */
function withMotionSensors(hass: HomeAssistant): HomeAssistant {
  const states = { ...hass.states };
  const entities = { ...hass.entities };
  const areas = { ...hass.areas };
  const stamp = new Date().toISOString();
  for (const [id, name, cls, area, areaName] of MOTION_SENSORS) {
    states[id] = {
      entity_id: id,
      state: 'off',
      attributes: { friendly_name: name, device_class: cls },
      last_changed: stamp,
      last_updated: stamp,
    } as HassEntity;
    if (area) {
      entities[id] = { entity_id: id, area_id: area } as never;
      areas[area] = { area_id: area, name: areaName } as never;
    }
  }
  return { ...hass, states, entities, areas } as HomeAssistant;
}

function panelsFor(states: readonly PanelState[]): HomeAssistant['panels'] {
  const dashboards = [
    ...DEMO_DASHBOARDS.filter(
      (dashboard) => !(states.includes('missing') && dashboard.url_path === 'fluvy-auto'),
    ),
    ...[...created.values()].map(({ url_path, title, icon }) => ({ url_path, title, icon })),
  ];
  return {
    lovelace: { component_name: 'lovelace', url_path: 'lovelace', title: null, icon: null },
    ...Object.fromEntries(
      dashboards.map((dashboard) => [
        dashboard.url_path,
        {
          component_name: 'lovelace',
          ...dashboard,
          ...(yamlMode && dashboard.url_path === 'dashboard-energy'
            ? { config: { mode: 'yaml' } }
            : {}),
        },
      ]),
    ),
    fluvy: { component_name: 'custom', url_path: 'fluvy', title: 'Fluvy', icon: 'fluvy:sun' },
  };
}

/** Whether the demo home's dashboards are listed in the sidebar (the panel's switch changes it here). */
const inSidebar = new Map(DEMO_DASHBOARDS.map((dashboard) => [dashboard.url_path, true]));

/** What Home Assistant answers the panel about the dashboards: their configs and the dashboards collection. */
/** What a template dashboard's configuration says (its options, once saved here). */
const configs = new Map<string, Record<string, unknown>>();

export const PANEL_WS: Record<string, (message: Record<string, unknown>) => unknown> = {
  // the demo home's own energy dashboard, where the page's house is the demo home (the page's own otherwise)
  'energy/get_prefs': () =>
    demoHome
      ? {
          energy_sources: DEMO_ENERGY_SOURCES,
          device_consumption: [{ stat_consumption: 'sensor.washing_machine_energy_today' }],
        }
      : undefined,
  'lovelace/config': (message) => {
    const url = String(message['url_path']);
    const saved = configs.get(url);
    if (saved) return saved;
    if (url === 'fluvy-auto') return { strategy: { type: 'custom:fluvy-home' } };
    const made = created.get(url);
    return made ? { strategy: { type: made.type } } : { views: [] };
  },
  'lovelace/config/save': (message) => {
    configs.set(String(message['url_path']), message['config'] as Record<string, unknown>);
    return undefined;
  },
  'lovelace/dashboards/create': (message) => {
    const made = TEMPLATE_DASHBOARDS.find(
      (dashboard) => dashboard.url_path === message['url_path'],
    );
    if (made) {
      created.set(made.url_path, made);
      // a created dashboard reaches every frontend as a new `panels`: the panel reads the list again
      setTimeout(() => onPanels?.(), 0);
    }
    return undefined;
  },
  'lovelace/dashboards/list': () =>
    [...DEMO_DASHBOARDS, ...created.values()].map((dashboard) => ({
      id: dashboard.url_path.replace(/-/g, '_'),
      url_path: dashboard.url_path,
      title: dashboard.title,
      icon: dashboard.icon,
      show_in_sidebar: inSidebar.get(dashboard.url_path) ?? true,
      require_admin: false,
      mode: 'storage',
    })),
  'lovelace/dashboards/update': (message) => {
    const url = String(message['dashboard_id']).replace(/_/g, '-');
    if (typeof message['show_in_sidebar'] === 'boolean')
      inSidebar.set(url, message['show_in_sidebar']);
    return undefined;
  },
};
