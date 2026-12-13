import {
  mdiAirplane,
  mdiAlertCircleOutline,
  mdiAlertOutline,
  mdiArchive,
  mdiBattery,
  mdiBatteryAlert,
  mdiBatteryCharging,
  mdiBatteryOutline,
  mdiBed,
  mdiBedKing,
  mdiBlindsHorizontal,
  mdiBriefcase,
  mdiCarElectric,
  mdiChairRolling,
  mdiCheckCircleOutline,
  mdiCoatRack,
  mdiCropPortrait,
  mdiDesk,
  mdiDeskLamp,
  mdiDoor,
  mdiDumbbell,
  mdiFan,
  mdiFence,
  mdiFish,
  mdiFishbowl,
  mdiFlash,
  mdiFlashAlert,
  mdiFlashOutline,
  mdiFlower,
  mdiFlowerPollen,
  mdiGarage,
  mdiGasStation,
  mdiGauge,
  mdiHeatPump,
  mdiHome,
  mdiHomeAccount,
  mdiHomeAssistant,
  mdiHomeOutline,
  mdiHumanGreeting,
  mdiLamp,
  mdiLampOutline,
  mdiLeaf,
  mdiLightbulbGroup,
  mdiLightningBolt,
  mdiLock,
  mdiMicrosoftXboxController,
  mdiMonitor,
  mdiMushroom,
  mdiMolecule,
  mdiMoleculeCo2,
  mdiOutdoorLamp,
  mdiPackageVariantClosed,
  mdiPalette,
  mdiPowerSocketUk,
  mdiRadiator,
  mdiRadio,
  mdiSchool,
  mdiShower,
  mdiSilverwareForkKnife,
  mdiSnowflakeAlert,
  mdiSofa,
  mdiSpeaker,
  mdiSpotify,
  mdiSprout,
  mdiStairs,
  mdiStove,
  mdiTableChair,
  mdiTeddyBear,
  mdiThermometerLines,
  mdiToilet,
  mdiTools,
  mdiTrain,
  mdiTumbleDryer,
  mdiUmbrellaOutline,
  mdiVibrate,
  mdiWater,
  mdiWashingMachine,
  mdiWaterBoiler,
  mdiWaterOutline,
  mdiWaterPump,
  mdiWeatherNight,
} from '@mdi/js';
import { ICON_SET, iconOutline } from '@fluvy/core';
import { CARD_ICONS } from '@fluvy/ui';

/*
 * Home Assistant's <ha-icon> and <ha-state-icon> are not here: a stub draws them as Home Assistant does, from
 * `@mdi/js` (pinned to the version Home Assistant ships) — an icon by its name (`MDI`: the ones the sheets, the houses
 * and the demo name), a state by its own `icon` attribute, else by its class (`BY_CLASS`: Home Assistant's icons for
 * the classes the sheets draw that Fluvy has no glyph for) — a glyph of Fluvy's set by its name (`fluvy:router`, and as
 * a card asks for it, `fluvy-card:router`) as Home Assistant asks the set for it (`iconOutline`: its part fetched, its
 * grid, what it draws faint at the set's opacity), and
 * a neutral disc for anything else, so every reference has a visible box. A sheet that names another icon, or draws
 * another such class, adds it here.
 */
const MDI: Readonly<Record<string, string>> = {
  'mdi:airplane': mdiAirplane,
  'mdi:alert-circle-outline': mdiAlertCircleOutline,
  'mdi:alert-outline': mdiAlertOutline,
  'mdi:archive': mdiArchive,
  'mdi:battery-alert': mdiBatteryAlert,
  'mdi:bed': mdiBed,
  'mdi:bed-king': mdiBedKing,
  'mdi:blinds-horizontal': mdiBlindsHorizontal,
  'mdi:briefcase': mdiBriefcase,
  'mdi:car-electric': mdiCarElectric,
  'mdi:chair-rolling': mdiChairRolling,
  'mdi:check-circle-outline': mdiCheckCircleOutline,
  'mdi:coat-rack': mdiCoatRack,
  'mdi:desk': mdiDesk,
  'mdi:desk-lamp': mdiDeskLamp,
  'mdi:door': mdiDoor,
  'mdi:dumbbell': mdiDumbbell,
  'mdi:fan': mdiFan,
  'mdi:fence': mdiFence,
  'mdi:fish': mdiFish,
  'mdi:fishbowl': mdiFishbowl,
  'mdi:flash': mdiFlash,
  'mdi:flash-alert': mdiFlashAlert,
  'mdi:flash-outline': mdiFlashOutline,
  'mdi:flower': mdiFlower,
  'mdi:flower-pollen': mdiFlowerPollen,
  'mdi:garage': mdiGarage,
  'mdi:gas-station': mdiGasStation,
  'mdi:heat-pump': mdiHeatPump,
  'mdi:home': mdiHome,
  'mdi:home-account': mdiHomeAccount,
  'mdi:home-assistant': mdiHomeAssistant,
  'mdi:home-outline': mdiHomeOutline,
  'mdi:human-greeting': mdiHumanGreeting,
  'mdi:lamp': mdiLamp,
  'mdi:lamp-outline': mdiLampOutline,
  'mdi:leaf': mdiLeaf,
  'mdi:lightbulb-group': mdiLightbulbGroup,
  'mdi:lightning-bolt': mdiLightningBolt,
  'mdi:lock': mdiLock,
  'mdi:microsoft-xbox-controller': mdiMicrosoftXboxController,
  'mdi:monitor': mdiMonitor,
  'mdi:molecule-co2': mdiMoleculeCo2,
  'mdi:mushroom': mdiMushroom,
  'mdi:outdoor-lamp': mdiOutdoorLamp,
  'mdi:package-variant-closed': mdiPackageVariantClosed,
  'mdi:palette': mdiPalette,
  'mdi:power-socket-uk': mdiPowerSocketUk,
  'mdi:radiator': mdiRadiator,
  'mdi:radio': mdiRadio,
  'mdi:school': mdiSchool,
  'mdi:shower': mdiShower,
  'mdi:silverware-fork-knife': mdiSilverwareForkKnife,
  'mdi:snowflake-alert': mdiSnowflakeAlert,
  'mdi:sofa': mdiSofa,
  'mdi:speaker': mdiSpeaker,
  'mdi:spotify': mdiSpotify,
  'mdi:sprout': mdiSprout,
  'mdi:stairs': mdiStairs,
  'mdi:stove': mdiStove,
  'mdi:table-chair': mdiTableChair,
  'mdi:teddy-bear': mdiTeddyBear,
  'mdi:toilet': mdiToilet,
  'mdi:tools': mdiTools,
  'mdi:train': mdiTrain,
  'mdi:tumble-dryer': mdiTumbleDryer,
  'mdi:umbrella-outline': mdiUmbrellaOutline,
  'mdi:washing-machine': mdiWashingMachine,
  'mdi:water-boiler': mdiWaterBoiler,
  'mdi:water': mdiWater,
  'mdi:water-outline': mdiWaterOutline,
  'mdi:water-pump': mdiWaterPump,
  'mdi:weather-night': mdiWeatherNight,
};

/** The path of an mdi icon the sheets name (`mdi:sofa`); undefined for any other. */
export const mdiPath = (name: string | undefined): string | undefined =>
  name ? MDI[name] : undefined;

/** Home Assistant's icon for a state by `domain.device_class` (its icon translations): off, and on where it differs. */
const BY_CLASS: Readonly<Record<string, readonly [off: string, on?: string]>> = {
  'sensor.atmospheric_pressure': [mdiThermometerLines],
  'sensor.pressure': [mdiGauge],
  'sensor.pm25': [mdiMolecule],
  'sensor.carbon_dioxide': [mdiMoleculeCo2],
  'binary_sensor.vibration': [mdiCropPortrait, mdiVibrate],
  'binary_sensor.battery': [mdiBattery, mdiBatteryOutline],
  'binary_sensor.battery_charging': [mdiBattery, mdiBatteryCharging],
};

const BOX =
  '<style>:host{display:inline-flex;width:20px;height:20px}svg{width:100%;height:100%}</style>';
const DISC =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="12" r="8"/><path d="M8 12h16"/></svg>';

/** A state as the stub reads it: its entity, its own icon, its class. */
interface StateLike {
  readonly entity_id?: string;
  readonly state?: string;
  readonly attributes?: { readonly icon?: unknown; readonly device_class?: unknown };
}

/** The path a state draws: its own icon, else its class's in the state it is drawn in. */
function statePath(state: StateLike | undefined, value: string | undefined): string | undefined {
  const own = state?.attributes?.icon;
  if (typeof own === 'string') return MDI[own];
  const [off, on = off] =
    BY_CLASS[`${state?.entity_id?.split('.')[0]}.${state?.attributes?.device_class}`] ?? [];
  return (value ?? state?.state) === 'on' ? on : off;
}

/**
 * Defines the stubs where nothing has defined the tags yet: the playground after its page is mounted (a dashboard
 * brings an `ha-icon` of its own), the demo as it starts. Each draws again whenever a card hands it another icon or
 * state (a template's icon changes with its answer).
 */
export function defineIconStubs(): void {
  for (const tag of ['ha-icon', 'ha-state-icon'])
    if (!customElements.get(tag))
      customElements.define(
        tag,
        class extends HTMLElement {
          private named: string | undefined;
          private state: StateLike | undefined;
          private value: string | undefined;

          get icon(): string | undefined {
            return this.named;
          }
          set icon(icon: string | undefined) {
            this.named = icon;
            this.draw();
          }
          get stateObj(): StateLike | undefined {
            return this.state;
          }
          set stateObj(state: StateLike | undefined) {
            this.state = state;
            this.draw();
          }
          /** The state the circle draws (an activity's row: one the entity had). */
          get stateValue(): string | undefined {
            return this.value;
          }
          set stateValue(value: string | undefined) {
            this.value = value;
            this.draw();
          }

          connectedCallback(): void {
            // a card drew the element before the stub was defined: what it was handed is an own property, read anew
            for (const key of ['icon', 'stateObj', 'stateValue'] as const)
              if (Object.hasOwn(this, key)) {
                const given: unknown = this[key];
                delete (this as Partial<Record<typeof key, unknown>>)[key];
                Object.assign(this, { [key]: given });
              }
            this.draw();
          }

          private draw(): void {
            if (!this.isConnected) return;
            const named = this.named;
            const [set = '', name = ''] = named?.split(':') ?? [];
            if (set === ICON_SET || set === CARD_ICONS) {
              void iconOutline(name, set === CARD_ICONS).then(
                ({ path, secondaryPath, viewBox }) => {
                  if (this.named === named) this.paint(path, secondaryPath, viewBox);
                },
              );
              return;
            }
            this.paint(named ? MDI[named] : statePath(this.state, this.value));
          }

          /** The icon's path, and what it draws faint (Home Assistant's `secondaryPath`) on its grid; the disc for none. */
          private paint(path: string | undefined, faint?: string, viewBox = '0 0 24 24'): void {
            (this.shadowRoot ?? this.attachShadow({ mode: 'open' })).innerHTML = `${BOX}${
              path || faint
                ? `<svg viewBox="${viewBox}" fill="currentColor">${path ? `<path d="${path}"/>` : ''}${
                    faint
                      ? `<path d="${faint}" style="opacity: var(--icon-secondary-opactity, 0.5)"/>`
                      : ''
                  }</svg>`
                : DISC
            }`;
          }
        },
      );
}
