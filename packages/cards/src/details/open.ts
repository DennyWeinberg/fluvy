import {
  DEVICE_SHEET_KINDS,
  domainOf,
  moreInfo,
  SHEET_KINDS,
  type ActionConfig,
  type AnySheetKind,
  type DeviceSheetKind,
  type HomeAssistant,
  type SheetKind,
} from '@fluvy/core';
import { zoomOf } from '@fluvy/ui';
import './climate.js';
import './cover.js';
import './fan.js';
import './light.js';
import './media.js';
import {
  configOf,
  type DetailsConfig,
  type DetailsSheet,
  type LiveHass,
  type SheetBack,
} from './sheet.js';

/**
 * Each domain's sheet, the kind the house names it by (what `details-family.ts` lists, one for one) and the card built
 * round that kind's one control, which may say how its own entity's sheet is drawn (`sheet_dial`, #258).
 */
const SHEETS: Readonly<
  Record<string, readonly [tag: keyof HTMLElementTagNameMap, kind: SheetKind, card: string]>
> = {
  light: ['fluvy-details-light', 'light', 'fluvy-light-card'],
  climate: ['fluvy-details-climate', 'climate', 'fluvy-thermostat-card'],
  water_heater: ['fluvy-details-climate', 'climate', 'fluvy-thermostat-card'],
  humidifier: ['fluvy-details-climate', 'climate', 'fluvy-thermostat-card'],
  cover: ['fluvy-details-cover', 'cover', 'fluvy-cover-card'],
  valve: ['fluvy-details-cover', 'cover', 'fluvy-cover-card'],
  media_player: ['fluvy-details-media', 'media', 'fluvy-media-card'],
  fan: ['fluvy-details-fan', 'fan', 'fluvy-fan-card'],
};

/** Every kind of sheet: the kinds that show their last 24 hours where nobody says. */
const EVERY_KIND: readonly AnySheetKind[] = [...SHEET_KINDS, ...DEVICE_SHEET_KINDS];

/** The sheet open now: one at a time, as a dialog is. */
let current: DetailsSheet | undefined;

/**
 * The size a card reads at: the CSS zoom it is drawn under (a view a device reads larger), never the passing scale of
 * a transform round it as it is tapped (a press, a popup sliding in); its box against its own width where the browser
 * cannot say.
 */
const sizeOf = (node: HTMLElement): number => node.currentCSSZoom ?? zoomOf(node);

/**
 * Whether the card that asked says its own entity's sheet keeps its dial (`sheet_dial`): the kind's own card, of that
 * entity. A tile, a row or a card of many says it on its action; none here.
 */
function cardDial(node: HTMLElement, entityId: string, card: string): boolean | undefined {
  const config = configOf(node);
  const own =
    config?.['entity'] === entityId && String(config['type']).endsWith(card)
      ? config['sheet_dial']
      : undefined;
  return typeof own === 'boolean' ? own : undefined;
}

/**
 * Puts a sheet of `tag` on the page's body for the card that asked (`node`) — over the dashboard, the sidebar and
 * whatever popup the card stands in — which reads at the size that card reads at (a view a device reads larger, an
 * edit mode or a panel that does not), follows Home Assistant through that card, gives the focus back to what was
 * tapped in it, and goes from the page as it closes. Asked from the sheet open now (a lamp of its group, #280; a card
 * it holds asking for another's details, #289), the new one takes its place before the same card, its circle the way
 * back (`back`: that sheet, as it was opened; `null`, none), and that way back opens it again with its own.
 */
function show(
  node: HTMLElement,
  hass: HomeAssistant,
  tag: keyof HTMLElementTagNameMap,
  config: DetailsConfig,
  back?: SheetBack | null,
): void {
  // what was tapped, read before a sheet already open leaves and hands the focus back to its own opener
  const tapped = node.shadowRoot?.activeElement;
  const held = current?.contains(node) ? current : undefined;
  const card = node as HTMLElement & Partial<LiveHass>;
  const [openedBy, source, zoom] = held
    ? held.opener
    : [
        tapped instanceof HTMLElement ? tapped : node,
        'rawHass' in card ? (card as LiveHass) : undefined,
        // the card's size, in whole percents (a device's sizes are)
        Math.round(sizeOf(node) * 100) / 100,
      ];
  // the sheet it takes the place of, as it was opened: what its way back opens again
  const before = held?.config && {
    tag: held.localName as keyof HTMLElementTagNameMap,
    config: held.config,
    back: held.back ?? null,
    name: held.heading,
  };
  current?.remove();
  const sheet = document.createElement(tag) as DetailsSheet;
  sheet.setConfig(config);
  sheet.back =
    back === undefined && before
      ? {
          name: before.name,
          go: (open) => show(open, open.rawHass ?? hass, before.tag, before.config, before.back),
        }
      : (back ?? undefined);
  // the card's own `hass` is already in the language Fluvy speaks: the sheet takes Home Assistant's, as a card does
  sheet.hass = card.rawHass ?? hass;
  sheet.addEventListener(
    'fluvy-closed',
    () => {
      sheet.remove();
      if (current === sheet) current = undefined;
    },
    { once: true },
  );
  // a lamp of the group it shows (#280): that lamp's own sheet, as this one is drawn, with the way back here; the
  // group's own buttons (#299) stay the group's
  sheet.addEventListener('fluvy-member', (event) => {
    const { entity } = (event as CustomEvent<{ entity: string }>).detail;
    const { buttons: _group, ...drawn } = config;
    void _group;
    show(sheet, sheet.rawHass ?? hass, tag, { ...drawn, entity });
  });
  document.body.append(sheet);
  current = sheet;
  sheet.open(openedBy, source, zoom);
}

/**
 * Opens an entity's details sheet for the card that asked (`node`): a sheet of its kind (`show`). Its last 24 hours
 * stand at its foot as `history` says (#243): an action's yes or no, else the kinds the house shows them for. It is
 * built round its dial as `dial` says (#258): an action's yes or no; else as the card that asked says of its own
 * entity's sheet; else for the kinds the house keeps the dial for; a ruler across the sheet where it is not. A light
 * group's lists its lights where `members` says so (#280: an action's, else the house's). The action's own buttons
 * stand under its controls, and a player's offers its media browser, as the action asks (`asked`: its `buttons` and
 * `browse`, #299), on a sheet of every kind.
 *
 * Any other entity is a device's (#289), its sheet that device's own card, read by a chunk of its own: of the kinds
 * `devices` names (every kind where an action asks for Fluvy's; the house's otherwise). Home Assistant's dialog opens
 * where the entity is no such device's, and where that chunk cannot be fetched.
 */
export function openDetails(
  node: HTMLElement,
  hass: HomeAssistant,
  entityId: string,
  history: boolean | readonly AnySheetKind[] = EVERY_KIND,
  dial: boolean | readonly SheetKind[] = SHEET_KINDS,
  members = false,
  devices: true | readonly DeviceSheetKind[] = [],
  asked: Pick<ActionConfig, 'buttons' | 'browse' | 'modes'> = {},
): void {
  const [tag, kind, own] = SHEETS[domainOf(entityId)] ?? [];
  // the unit of temperatures the card that asked shows them in, its own (#316): the sheet shows them in it too
  const unit = (configOf(node) as DetailsConfig | undefined)?.temperature_unit;
  const extra = {
    ...(Array.isArray(asked.buttons) && asked.buttons.length ? { buttons: asked.buttons } : {}),
    ...(asked.browse === true ? { browse: true } : {}),
    ...(unit ? { temperature_unit: unit } : {}),
  };
  if (tag && kind && own) {
    const day = typeof history === 'boolean' ? history : history.includes(kind);
    const dialled =
      typeof dial === 'boolean' ? dial : (cardDial(node, entityId, own) ?? dial.includes(kind));
    show(node, hass, tag, {
      type: `custom:${tag}`,
      entity: entityId,
      ...(day ? {} : { show_history: false }),
      ...(dialled ? {} : { show_dial: false }),
      ...(members ? { show_members: true } : {}),
      ...(kind === 'climate' && Array.isArray(asked.modes) ? { modes: asked.modes } : {}),
      ...extra,
    });
    return;
  }
  const dialog = (): void => moreInfo(node, entityId);
  import('../details-devices/sheet.js')
    .then(({ deviceSheet }) => deviceSheet(node, hass, entityId, devices, history))
    .then((config) => {
      if (config) show(node, hass, 'fluvy-details-device', { ...config, ...extra });
      else dialog();
    }, dialog);
}
