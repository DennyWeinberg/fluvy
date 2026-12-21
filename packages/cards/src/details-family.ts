import {
  appHass,
  isEntityId,
  moreInfo,
  runAction,
  type AnySheetKind,
  type DetailsSheetsOpener,
  type DeviceSheetKind,
  type HomeAssistant,
  type SheetKind,
  type Sheets,
} from '@fluvy/core';

/**
 * Fluvy's own details sheets (1.20, #162): which entities have one, and who opens it. Every page carries this file: it
 * stays tiny. The sheets themselves are a chunk of their own (`details/`), fetched the first time one opens.
 */

/** The kinds with a sheet of their own: each built round one control, as its card is. */
const KINDS = /^(light|climate|water_heater|humidifier|cover|valve|media_player|fan)\./;
/**
 * The kinds whose sheet is their own card (1.27, #289), told by their domain: a robot, a mower, a lock, an alarm, a
 * camera. A printer, an appliance and a car are told by the device of whatever entity is asked for.
 */
const DEVICES = /^(vacuum|lawn_mower|lock|alarm_control_panel|camera)\./;

/**
 * Who opens the details of a Fluvy card (`setDetailsSheets`): Fluvy's sheet for an entity that has one, where the action
 * asks for it (`details: fluvy`) or says nothing and the house does (`house`: its `sheets`, fluvy's settings); Home Assistant's
 * dialog for every other entity, where either says `home-assistant`, and where the sheets cannot be fetched. The sheet
 * shows its last 24 hours as the action says (`history`, #243), else where the house shows them for its kind (`days`:
 * its `sheetsHistory`; none said, every kind), and keeps its dial as the action says (`dial`, #258), else as the card
 * that opens it does, else where the house keeps it for its kind (`dials`: its `sheetsDial`; none said, every kind).
 * A device's sheet (#289) opens for the kinds the house turned on (`devices`: its `sheetsDevices`; none said, none),
 * for every kind where the action asks for Fluvy's: an entity of such a kind, or one with a device, which the sheets
 * read — Home Assistant's dialog where it is no such device's. A light group's sheet lists its lights as the action
 * says (`members`, #280), else as the house does (`groups`: its `sheetsMembers`; none said, not). The action's own
 * buttons and a player's Browse (`buttons`, `browse`, #299) go to the sheet as they are: it reads them itself.
 */
export const detailsSheets =
  (
    house: () => Sheets | undefined,
    days: () => readonly AnySheetKind[] | undefined = () => undefined,
    dials: () => readonly SheetKind[] | undefined = () => undefined,
    devices: () => readonly DeviceSheetKind[] | undefined = () => undefined,
    groups: () => boolean | undefined = () => undefined,
  ): DetailsSheetsOpener =>
  (node, hass, entityId, own) => {
    if ((own.details ?? house()) !== 'fluvy') return false;
    const kinds = own.details ? true : (devices() ?? []);
    if (
      !KINDS.test(entityId) &&
      ((kinds !== true && !kinds.length) ||
        !(DEVICES.test(entityId) || hass.entities?.[entityId]?.device_id))
    )
      return false;
    import('./details/open.js').then(
      ({ openDetails }) =>
        openDetails(
          node,
          hass,
          entityId,
          own.history ?? days(),
          own.dial ?? dials(),
          own.members ?? groups(),
          kinds,
          own,
        ),
      () => moreInfo(node, entityId),
    );
    return true;
  };

/**
 * Opens an entity's details as a Fluvy card's tap does (1.23, #219), for a card of one's own: public as
 * `window.__fluvy.openDetails(entityId, { from, history, dial, members, buttons, browse })`. Fluvy's sheet where the
 * house asks for them and the entity has one, else Home Assistant's dialog — asked of `from`, the element of the card
 * that asks (the focus goes back to it, and the sheet reads at its size), else of Home Assistant's own root; the house
 * Home Assistant's app holds, else the one `from` was handed; its last 24 hours as `history` says (#243), its dial as
 * `dial` does (#258) and a group's lights as `members` does (#280), else as the house has them; the buttons of one's
 * own under its controls and a player's Browse as `buttons` and `browse` say (#299), which the sheet reads as an
 * action's. An id that is no entity's opens nothing.
 */
export function openEntityDetails(
  entityId: unknown,
  options?: {
    readonly from?: unknown;
    readonly history?: unknown;
    readonly dial?: unknown;
    readonly modes?: unknown;
    readonly members?: unknown;
    readonly buttons?: unknown;
    readonly browse?: unknown;
  } | null,
): void {
  const from = options?.from;
  const own = from instanceof HTMLElement ? from : undefined;
  const node = own ?? document.querySelector('home-assistant');
  const hass = appHass() ?? (own as (HTMLElement & { hass?: HomeAssistant }) | undefined)?.hass;
  if (!hass || !isEntityId(entityId) || !(node instanceof HTMLElement)) return;
  const { history, dial, members, buttons, browse, modes } = options ?? {};
  void runAction(
    node,
    hass,
    {
      action: 'more-info',
      ...(typeof history === 'boolean' ? { history } : {}),
      ...(typeof dial === 'boolean' ? { dial } : {}),
      ...(typeof members === 'boolean' ? { members } : {}),
      ...(Array.isArray(modes) ? { modes } : {}),
      ...(Array.isArray(buttons) ? { buttons } : {}),
      ...(typeof browse === 'boolean' ? { browse } : {}),
    },
    entityId,
  );
}
