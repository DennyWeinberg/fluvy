import {
  domainOf,
  ensureCard,
  isUsable,
  stateText,
  strings,
  type AnySheetKind,
  type DeviceSheetKind,
  type EntityName,
  type EntityView,
  type HomeAssistant,
  type LovelaceCard,
  type LovelaceCardConfig,
} from '@fluvy/core';
import type { IconRef, Tone } from '@fluvy/ui';
import { css, html, type CSSResultGroup, type ReactiveElement, type TemplateResult } from 'lit';
import { powerTints } from '../appliance/appliance-card.js';
import { applianceDevices } from '../appliance/kinds.js';
import type { DaySpec } from '../details/history.js';
import { configOf, DetailsSheet, type DetailsConfig, type Status } from '../details/sheet.js';
import { printerDevices } from '../printer/roles.js';
import { iconOf } from '../shared/domain.js';
import { vehicleDevices } from '../vehicle/roles.js';
import type { Said, Sayer } from './said.js';

/*
 * A device's details sheet (1.27, #289): the sheet's head, the device's own Fluvy card in its body, the day at its foot.
 * Fetched the first time a sheet of one opens; the cards it holds are their families', defined as the bundle starts.
 */

/** A device sheet's config: the card it holds, as `deviceSheet` found it; found again from its entity where none is said. */
export interface DeviceConfig extends DetailsConfig {
  card?: LovelaceCardConfig;
}

/** Each kind's card. */
const CARDS: Readonly<Record<DeviceSheetKind, string>> = {
  vacuum: 'fluvy-vacuum-card',
  lock: 'fluvy-lock-card',
  alarm: 'fluvy-alarm-card',
  camera: 'fluvy-camera-card',
  printer: 'fluvy-printer-card',
  appliance: 'fluvy-appliance-card',
  vehicle: 'fluvy-vehicle-card',
};

/** The kinds told by their entity's domain; the rest are told by the entity's device. */
const DOMAINS: Readonly<Record<string, DeviceSheetKind>> = {
  vacuum: 'vacuum',
  lawn_mower: 'vacuum',
  lock: 'lock',
  alarm_control_panel: 'alarm',
  camera: 'camera',
};

/** The kinds read by their entity, as each kind's sheet reads its own. */
const ENTITY_KINDS: ReadonlySet<DeviceSheetKind> = new Set(Object.values(DOMAINS));

/** The kinds told by their device, each by the house's list of them, in the order they are asked. */
const BY_DEVICE: ReadonlyArray<
  readonly [DeviceSheetKind, (hass: HomeAssistant) => readonly string[]]
> = [
  ['printer', printerDevices],
  ['vehicle', vehicleDevices],
  ['appliance', applianceDevices],
];

/**
 * What a sheet takes of the config of the card that opened it, where that is the kind's own card of the same device (a
 * Vacuum card's map, a Vehicle card's roles named by hand, its names, its parts in its own order): all but how the card
 * is laid out and where it stands — the sheet holds the whole card, on its own surface. A compact card's parts are its
 * compact layout's, which the whole card does not take.
 */
const LAYOUT = new Set([
  'type',
  'variant',
  'stretch',
  'grid_options',
  'layout_options',
  'view_layout',
  'visibility',
  'card_opacity',
  'card_blur',
  'card_border',
]);

/** How long a sheet waits for its card's family to land before Home Assistant's dialog opens in its place. */
const DEFINED_MS = 4000;

/** The kind of a card's config, by its type; none where it is no kind's. */
const kindOfCard = (type: unknown): DeviceSheetKind | undefined =>
  (Object.keys(CARDS) as DeviceSheetKind[]).find((kind) => type === `custom:${CARDS[kind]}`);

/** What a card's config is about: its device where it names one, else its entity's device, else its entity. */
const aboutOf = (hass: HomeAssistant, config: Readonly<Record<string, unknown>>): string =>
  typeof config['device'] === 'string'
    ? config['device']
    : (hass.entities?.[String(config['entity'])]?.device_id ?? String(config['entity']));

/**
 * The card a device sheet holds for `entityId`, of the kinds `kinds` names (every kind: `true`): its kind by the
 * entity's domain, else by the entity's device (a printer's, a car's, an appliance's); with what the card that asked
 * (`carried`) says, where that card is the kind's own, of the same device. Held: its head is the sheet's (`_held`),
 * solid on the sheet's surface, and out of reach it fades as when off, as a sheet's controls do (the sheet's head says
 * why).
 */
export function cardFor(
  hass: HomeAssistant,
  entityId: string,
  kinds: true | readonly DeviceSheetKind[],
  carried?: Readonly<Record<string, unknown>>,
): { readonly kind: DeviceSheetKind; readonly card: LovelaceCardConfig } | undefined {
  const allows = (kind: DeviceSheetKind): boolean => kinds === true || kinds.includes(kind);
  const own = DOMAINS[domainOf(entityId)];
  const device = hass.entities?.[entityId]?.device_id;
  const found: [DeviceSheetKind, Record<string, string>] | undefined =
    own && allows(own)
      ? [own, { entity: entityId }]
      : device
        ? BY_DEVICE.flatMap(([kind, list]): Array<[DeviceSheetKind, Record<string, string>]> =>
            allows(kind) && list(hass).includes(device) ? [[kind, { device }]] : [],
          )[0]
        : undefined;
  if (!found) return undefined;
  const [kind, about] = found;
  const same =
    carried &&
    kindOfCard(carried['type']) === kind &&
    aboutOf(hass, carried) === (about['device'] ?? device ?? entityId);
  const compact = carried?.['variant'] === 'compact';
  const kept = same
    ? Object.fromEntries(
        Object.entries(carried).filter(
          ([key]) => !LAYOUT.has(key) && !(compact && key === 'sections'),
        ),
      )
    : {};
  return {
    kind,
    card: {
      ...kept,
      ...about,
      type: `custom:${CARDS[kind]}`,
      card_opacity: 100,
      unavailable: 'quiet',
      _held: true,
    },
  };
}

/** The device a sheet's card is about, to tell a request for its own details from one for another's. */
const deviceOf = (hass: HomeAssistant, card: LovelaceCardConfig | undefined): string =>
  card ? aboutOf(hass, card) : '';

/**
 * The config of a device's sheet for `entityId` (`details/open.ts`), of the kinds `devices` names, its last 24 hours
 * where `history` says; none where the entity is no such device's, where the card that asks stands in a sheet of that
 * very device (its own details are Home Assistant's dialog's), and where the kind's card has not landed in time.
 */
export async function deviceSheet(
  node: HTMLElement,
  hass: HomeAssistant,
  entityId: string,
  devices: true | readonly DeviceSheetKind[],
  history: boolean | readonly AnySheetKind[],
): Promise<DeviceConfig | undefined> {
  const found = cardFor(hass, entityId, devices, configOf(node));
  if (!found) return undefined;
  const holder = node.closest('fluvy-details-device');
  if (holder && deviceOf(hass, holder.config?.card) === deviceOf(hass, found.card))
    return undefined;
  const tag = CARDS[found.kind];
  if (!customElements.get(tag))
    await Promise.race([ensureCard(tag), new Promise((done) => setTimeout(done, DEFINED_MS))]);
  if (!customElements.get(tag)) return undefined;
  const day = typeof history === 'boolean' ? history : history.includes(found.kind);
  return {
    type: 'custom:fluvy-details-device',
    entity: entityId,
    card: found.card,
    ...(day ? {} : { show_history: false }),
  };
}

/** A lock's states that keep its door shut. */
const SHUT = new Set(['locked', 'locking']);
/** An alarm's states that ask for attention. */
const ALERTING = new Set(['triggered', 'arming', 'pending']);

/** A day of a state that is one thing or another, in the tone it is drawn in while it is. */
const stateDay = (active: (state: string) => boolean, word: string, tone: Tone) => ({
  spec: { kind: 'state', active, word } as DaySpec,
  tone,
});

/**
 * What a robot, a lock, an alarm and a camera say in the sheet's head, as their cards' heads say it: the entity's name
 * (the card's own, where it names one), its glyph, its state in its card's tone — a robot's accent while it works and
 * its warning when it fails, a lock's accent while its door is shut and its warning while it is not, an alarm's accent
 * while armed and its warning while it alerts, a camera's accent — and the day each kind is worth: how long the robot
 * worked, the door stood unlocked, the house was armed. A camera has none.
 */
function entitySaid(
  hass: HomeAssistant | undefined,
  view: EntityView,
  kind: DeviceSheetKind,
  card: LovelaceCardConfig,
  name: string,
): Said {
  const state = view.state;
  const icon = typeof card['icon'] === 'string' ? card['icon'] : undefined;
  const said = { name, glyph: iconOf(view, icon), parts: [stateText(hass, view)], entity: view.id };
  if (kind === 'lock')
    return {
      ...said,
      glyph: icon ?? (SHUT.has(state) ? 'lock' : 'unlock'),
      tone: view.status === 'unknown' ? 'neutral' : SHUT.has(state) ? 'accent' : 'warning',
      day: stateDay(
        (s) => s === 'unlocked' || s === 'unlocking' || s === 'open' || s === 'opening',
        stateText(hass, view, 'unlocked'),
        'warning',
      ),
    };
  if (kind === 'alarm')
    return {
      ...said,
      tone: ALERTING.has(state) ? 'warning' : state.startsWith('armed_') ? 'accent' : 'neutral',
      day: stateDay((s) => s.startsWith('armed_'), strings('alarm')(hass, 'armed'), 'accent'),
    };
  if (kind === 'camera') return { ...said, tone: 'accent' };
  // a robot: a mower mows where a vacuum cleans
  const working = view.domain === 'lawn_mower' ? 'mowing' : 'cleaning';
  return {
    ...said,
    tone:
      state === 'error'
        ? 'warning'
        : state === working || state === 'returning'
          ? 'accent'
          : 'neutral',
    day: stateDay((s) => s === working, stateText(hass, view, working), 'accent'),
  };
}

/** The held card as the sheet speaks to it. */
type Held = LovelaceCard & Partial<Sayer> & Pick<ReactiveElement, 'addController'>;

/**
 * A device's details sheet (#289): the sheet's head — the device's name and what it is doing, the round to Home
 * Assistant's own details and the one that closes — over the device's own card, held on the sheet's surface as an
 * Expander holds a card (its head the sheet's, no surface of its own, its column the sheet's: a child of the sheet's,
 * in the slot of its body, as a card stands in an Expander's), and the device's last
 * 24 hours at the foot where its kind has a day. What the card asks of Home Assistant's root (an entity's details, a
 * question before an action runs) the sheet hands on through the card that opened it: an entity's details as the
 * sheet steps aside, as its own round does. The card is the sheet's body whole: its controls, its safety and its
 * rules are its own, so the sheet never offers more than the card.
 */
export class FluvyDetailsDevice extends DetailsSheet {
  static override styles: CSSResultGroup = [
    ...(DetailsSheet.styles as CSSResultGroup[]),
    powerTints,
    css`
      /* the card 16 under the head, on the sheet's surface: none of its own, its padding turned out (surfaces.css) */
      .dt-held {
        display: grid;
        margin-top: 16px;
        --fv-held: none;
        --fv-held-bleed: -1;
      }
    `,
  ];

  declare config?: DeviceConfig;

  /** The card held, once its family has landed; the config it was built from. */
  private heldCard: Held | undefined;
  private heldFor: LovelaceCardConfig | undefined;
  /** The kind and the card found for a config without one, while the registry stays the same. */
  private foundFor:
    { readonly key: unknown; readonly found: ReturnType<typeof cardFor> } | undefined;
  /** What the device says now, read once an update; and what it said when the sheet last drew. */
  private saying: Said | undefined;
  private told = '';

  override get hass(): HomeAssistant | undefined {
    return super.hass;
  }

  /** The house goes to the card at once, whether or not the sheet draws again: the card answers for its own body. */
  override set hass(value: HomeAssistant | undefined) {
    super.hass = value;
    if (this.heldCard) this.heldCard.hass = this.rawHass;
  }

  /** The kind and the card it holds: as its config says, else found again from its entity, every kind allowed. */
  private found(): ReturnType<typeof cardFor> {
    const config = this.config;
    const hass = this.rawHass;
    if (!config?.entity || !hass) return undefined;
    const card = config.card;
    const kind = card && kindOfCard(card['type']);
    if (kind && card) return { kind, card };
    const key = hass.entities;
    if (this.foundFor?.key !== key)
      this.foundFor = { key, found: cardFor(hass, config.entity, true) };
    return this.foundFor.found;
  }

  /**
   * The card, built once for its config and handed the house; none until its family has landed. A card that says what
   * it is doing may say something new with no change of the house's (its words landing, its clock running on): the
   * sheet reads it again each time the card draws, and draws again where it changed.
   */
  private card(card: LovelaceCardConfig): Held | undefined {
    if (this.heldFor === card) return this.heldCard;
    const tag = String(card['type']).slice('custom:'.length);
    if (!customElements.get(tag)) {
      void ensureCard(tag).then(() => this.requestUpdate());
      return undefined;
    }
    const element = document.createElement(tag) as Held;
    // in the unit of temperatures the sheet was asked for, where the card that opened it has one of its own (#316)
    const unit = this.config?.temperature_unit;
    element.setConfig(unit ? { ...card, temperature_unit: unit } : card);
    element.hass = this.rawHass;
    if (element.sheetHead)
      element.addController({
        hostUpdated: () => {
          if (FluvyDetailsDevice.key(this.said()) !== this.told) this.requestUpdate();
        },
      });
    this.replaceChildren(element);
    this.heldCard = element;
    this.heldFor = card;
    return element;
  }

  /** What the device says of itself now: the card's own words, else its entity's as its kind reads them. */
  private said(): Said | undefined {
    const found = this.found();
    if (!found) return undefined;
    const { kind, card } = found;
    if (!ENTITY_KINDS.has(kind)) return this.card(card)?.sheetHead?.();
    const view = this.entity(this.config?.entity);
    const name = this.nameFor(view, card['name'] as EntityName | undefined);
    return entitySaid(this.hass, view, kind, card, name);
  }

  /** What a said reads as, to tell whether it changed. */
  private static key(said: Said | undefined): string {
    return said
      ? [said.name, String(said.glyph), said.tone, said.entity, ...said.parts].join('|')
      : '';
  }

  /**
   * The sheet draws again where its card or its entity would, and where what the device says changed (a printer's job,
   * a car's place): read once an update, and kept for the update's draw.
   */
  protected override shouldUpdate(changed: Map<PropertyKey, unknown>): boolean {
    this.saying = this.said();
    const key = FluvyDetailsDevice.key(this.saying);
    if (!super.shouldUpdate(changed) && key === this.told) return false;
    this.told = key;
    return true;
  }

  /** The entity the head and the day are about: the one the device is read by, else the one asked for. */
  protected override subject(): string | undefined {
    return this.saying?.entity ?? this.config?.entity;
  }

  protected override headName(view: EntityView): string {
    return this.saying?.name ?? this.nameFor(view, undefined);
  }

  protected override glyph(view: EntityView): IconRef | string {
    return this.saying?.glyph ?? iconOf(view);
  }

  protected tone(): Tone {
    return this.saying?.tone ?? 'neutral';
  }

  protected active(): boolean {
    return this.tone() !== 'neutral';
  }

  protected status(view: EntityView): Status {
    return { parts: this.saying?.parts ?? [stateText(this.hass, view)] };
  }

  protected override ownRound(): TemplateResult | undefined {
    return this.saying?.round;
  }

  /** Its day as the device says it: a number of the entity's own state in the entity's own unit. */
  protected daySpec(view: EntityView): DaySpec | undefined {
    const spec = this.saying?.day?.spec;
    const unit = view.attr<unknown>('unit_of_measurement');
    return spec?.kind === 'value' && !spec.attribute && typeof unit === 'string'
      ? { ...spec, unit }
      : spec;
  }

  protected override dayTone(): Tone {
    return this.saying?.day?.tone ?? 'neutral';
  }

  protected dayLevel(view: EntityView): number | null {
    const spec = this.daySpec(view);
    if (!spec || !isUsable(view)) return null;
    if (spec.kind === 'state') return spec.active(view.state) ? 1 : 0;
    const value = Number(view.state);
    return view.state.trim() && Number.isFinite(value) ? value : null;
  }

  /**
   * The card in the slot of the sheet's body: what it asks of Home Assistant's root (an entity's details, a question
   * before an action runs) reaches the sheet, which hands it on as it does its buttons' (`DetailsSheet`).
   */
  protected renderBody(): TemplateResult {
    const found = this.found();
    if (found) this.card(found.card);
    return html`<div class="dt-held"><slot></slot></div>`;
  }
}

if (!customElements.get('fluvy-details-device'))
  customElements.define('fluvy-details-device', FluvyDetailsDevice);

declare global {
  interface HTMLElementTagNameMap {
    'fluvy-details-device': FluvyDetailsDevice;
  }
}
