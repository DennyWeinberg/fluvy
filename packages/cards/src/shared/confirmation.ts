import type { ActionConfig, ActionConfirmation, HomeAssistant } from '@fluvy/core';
import type { RoundsHost } from './rounds.js';
/**
 * The rounds Home Assistant's dialog asks about, each by the very action handed to it: its yes hands that action back.
 * An action answered no is Home Assistant's to drop, and the question goes with it.
 */
const asked = new WeakMap<object, () => void>();
/** Whether the window hears the yes Home Assistant fires from its root: from the first question on, once. */
let hearing = false;

/**
 * Home Assistant's yes: its `fire-dom-event` comes back as `ll-custom`, from its root on 2026.9 (it bubbles to the
 * window, never through the card) and from the card that asked on later frontends (which hears it on itself, in the
 * page or drawn anew since); only the action it asked about moves its round, and only once.
 */
export function answered(event: Event): void {
  // any other `ll-custom` (a frontend integration's, a page's) is no question of the rounds'
  const action = (event as CustomEvent<object>).detail;
  const yes = asked.get(action);
  if (!yes) return;
  asked.delete(action);
  yes();
}

/**
 * Asks Home Assistant's own dialog before `yes` runs, in the words `confirmation` says, else `text`: one
 * `fire-dom-event` it hands back once answered yes (`answered`), nothing moving before — what several calls are asked
 * about as one with (a round's members, a card's All off).
 */
export function askFirst(
  host: Pick<RoundsHost, 'run'>,
  confirmation: true | ActionConfirmation,
  text: string,
  yes: () => void,
): void {
  const own = typeof confirmation === 'object' ? confirmation : {};
  const action: ActionConfig = {
    action: 'fire-dom-event',
    confirmation: { ...own, text: own.text ?? text },
  };
  asked.set(action, yes);
  if (!hearing) {
    window.addEventListener('ll-custom', answered);
    hearing = true;
  }
  host.run(action, undefined);
}

/** Ask about one gesture. HA returns the same action object on acceptance, at most once. */
export function confirmControl(
  hass: HomeAssistant | undefined,
  name: string,
  what: string,
  run: (action: ActionConfig) => void,
  go: () => void,
): void {
  const action = `${name}: ${what}`;
  const key = 'ui.panel.lovelace.cards.actions.action_confirmation';
  const said = hass?.localize?.(key, { action });
  askFirst({ run }, true, said && said !== key ? said : action, go);
}
