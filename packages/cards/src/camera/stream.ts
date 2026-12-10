import type { ReactiveController, ReactiveControllerHost } from 'lit';

/**
 * Home Assistant's camera stream inside a card: one element for the card's life, kept while the card (or the part of it
 * the stream plays in) is on screen or only just off it, taken down for good when the card goes or changes its camera,
 * tried again a while after it failed. Each camera feed (`feed.ts`) holds one.
 *
 * Why the care: Home Assistant's players (`ha-hls-player`, `ha-web-rtc-player`) start a session when they are
 * connected and end it when they are not, and they manage a hidden tab themselves. A card that took the element out
 * on every scroll and put it back on the way up would open a session each time, which some cameras answer by going
 * away (issue #28). So the element stays put for `DETACH_AFTER` off screen, the tab is left to the players, and the
 * card itself never makes a second one.
 *
 * Every stream starts muted, so a page never makes a sound by itself (and the browsers let it play). Where the card
 * offers its speaker round (#348), a tap turns one camera's sound on: Home Assistant's element only unmutes its video,
 * the stream playing on. One camera sounds at a time on the page (`page.voice`).
 */

/** How long Home Assistant has to define its stream element before the card keeps to stills. */
export const STREAM_WAIT = 5000;
/** Off screen this long, the stream is taken out (and its session with it); back on screen sooner, it plays on. */
export const DETACH_AFTER = 45_000;
/** A stream that could not play is asked for again after this long, then after twice as long, up to ten minutes. */
export const RETRY_AFTER = 60_000;
export const RETRY_MOST = 600_000;

/** Home Assistant's camera stream element, as far as the cards set it. */
export type StreamElement = HTMLElement & {
  hass?: unknown;
  stateObj?: unknown;
  muted?: boolean;
  controls?: boolean;
  fitMode?: string;
  aspectRatio?: number;
};

/** What one of Home Assistant's players says its stream holds (its `streams` event). */
interface Tracks {
  readonly hasAudio?: boolean;
  readonly hasVideo?: boolean;
}

/**
 * Home Assistant's `ha-camera-stream`, which it defines with its picture cards: asked for once a page through the
 * card helpers (making a picture-entity card loads it), resolved true once it is defined. False when it is not within
 * `STREAM_WAIT`, and then the next ask tries again: a slow first load is not a missing element.
 */
let streamDefined: Promise<boolean> | undefined;
export function cameraStream(entity: string): Promise<boolean> {
  if (customElements.get('ha-camera-stream')) return Promise.resolve(true);
  streamDefined ??= (async () => {
    const helpers = (await window.loadCardHelpers?.().catch(() => undefined)) as
      { createCardElement?: (config: Record<string, unknown>) => unknown } | undefined;
    helpers?.createCardElement?.({ type: 'picture-entity', entity, camera_view: 'live' });
    const defined = await Promise.race([
      customElements.whenDefined('ha-camera-stream').then(() => true),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), STREAM_WAIT)),
    ]);
    if (!defined) streamDefined = undefined;
    return defined;
  })();
  return streamDefined;
}

/** The players Home Assistant shows in its element: a hidden one is still connecting behind the shown one. */
const shownPlayers = (root: ShadowRoot): Element[] =>
  [...root.querySelectorAll('ha-hls-player, ha-web-rtc-player')].filter(
    (player) => !player.classList.contains('hidden'),
  );

/** Whether every player Home Assistant shows in the element has given up (its alert where its video would be). */
function playersFailed(element: StreamElement): boolean {
  const root = element.shadowRoot;
  if (!root) return false;
  const players = shownPlayers(root);
  if (!players.length) return root.querySelector('ha-alert') !== null;
  return players.every((player) => player.shadowRoot?.querySelector('ha-alert'));
}

/**
 * The one Fluvy camera sounding on the page (#348): a camera turned up quiets the one that was, in its card or in any
 * other, so two streams never talk over each other. The page put away (another tab, the app in the background, a
 * screen asleep) quiets it: Home Assistant's players end their session a while later and start a new one on the way
 * back, which must not come back with sound by itself.
 */
const page: { voice?: StreamHolder | undefined } = {};
const putAway = (): void => {
  if (document.visibilityState === 'hidden') page.voice?.hush();
};

export type StreamState = '' | 'asking' | 'ready' | 'none';

export class StreamHolder implements ReactiveController {
  /** Whether Home Assistant's element is known: not asked, being asked, defined, or not to be had for now. */
  state: StreamState = '';
  /** The host's last report from the viewport: on screen, or not. False until the first one. */
  onScreen = false;
  /** On screen, or off it for under `DETACH_AFTER`: the element may be in the page. */
  attached = false;
  /** The element, once the host has drawn it. */
  element: StreamElement | undefined;
  /** The player Home Assistant shows says its stream has sound (#348): a speaker round may turn it on. */
  audio = false;

  private observer: IntersectionObserver | undefined;
  /** The element the viewport is watched for: the host, or the part of it the stream plays in. */
  private observed: Element | undefined;
  private detachTimer = 0;
  private retryAt = 0;
  private backoff = RETRY_AFTER;
  /** The players' word, read once Home Assistant has drawn what it made of it. */
  private reading = 0;
  /** What each player of the element last said its stream holds, by the player. */
  private tracks = new WeakMap<EventTarget, Tracks>();

  constructor(
    private readonly host: ReactiveControllerHost & HTMLElement,
    /** Called when what the host should draw may have changed. */
    private readonly onChange: () => void,
    /**
     * The part of the host whose place on screen counts (a tile among several): watched once it is drawn, and again
     * through `watch` when it is drawn anew. Without it, the host's own.
     */
    private readonly target?: () => Element | null,
  ) {
    host.addController(this);
  }

  hostConnected(): void {
    this.host.addEventListener('hass-more-info', this.onDetails);
    if (typeof IntersectionObserver === 'function') {
      // the observer's first report, a frame from now, says otherwise: until then the element stays out — a card put
      // back off screen (another view, a scroll away) would otherwise play on from `teardown`'s last word, with no
      // countdown to take it out
      this.onScreen = false;
      this.attached = false;
      this.observer = new IntersectionObserver((entries) => {
        const seen = entries[entries.length - 1]?.isIntersecting ?? true;
        if (seen === this.onScreen) return;
        this.onScreen = seen;
        this.report(seen);
      });
      // a target not drawn yet is watched once the host has drawn it
      const element = this.target ? this.target() : this.host;
      if (element) this.watch(element);
    } else {
      this.onScreen = true;
      this.attached = true;
    }
  }

  hostDisconnected(): void {
    this.host.removeEventListener('hass-more-info', this.onDetails);
    this.observer?.disconnect();
    this.observer = undefined;
    this.observed = undefined;
    this.teardown();
  }

  /** The host has drawn: its target, where it has one, may be a new element. */
  hostUpdated(): void {
    const element = this.target?.();
    if (element) this.watch(element);
  }

  /**
   * Watches `element` for the viewport from now on: the target drawn anew (a tile re-rendered) is a new element, the
   * same one again is nothing to do. Its first report says whether it is on screen, as the host's did.
   */
  watch(element: Element): void {
    if (!this.observer || element === this.observed) return;
    if (this.observed) this.observer.unobserve(this.observed);
    this.observed = element;
    this.observer.observe(element);
  }

  /**
   * The viewport's word (the observer's, or a test's): on screen, the element may play at once; off it, it plays on
   * for `DETACH_AFTER`, then it is taken out.
   */
  report(onScreen: boolean): void {
    this.onScreen = onScreen;
    window.clearTimeout(this.detachTimer);
    this.detachTimer = 0;
    if (onScreen) {
      this.attached = true;
      this.onChange();
      return;
    }
    this.detachTimer = window.setTimeout(() => {
      this.detachTimer = 0;
      this.attached = false;
      this.onChange();
    }, DETACH_AFTER);
    this.onChange();
  }

  /** Whether the host should draw the stream now: known, allowed to be in the page, and not just failed. */
  get playing(): boolean {
    return this.state === 'ready' && this.attached;
  }

  /** Asks Home Assistant for its element where the card wants it live: once, and again after a failure's wait. */
  ask(entity: string): void {
    if (this.state === 'asking' || this.state === 'ready') return;
    if (this.state === 'none' && Date.now() < this.retryAt) return;
    this.state = 'asking';
    void cameraStream(entity).then((ok) => {
      this.state = ok ? 'ready' : 'none';
      if (!ok) this.later();
      this.onChange();
    });
  }

  /** The element with its camera and fit as the host wants them now: made once, kept across renders. */
  draw(props: {
    hass: unknown;
    stateObj: unknown;
    fitMode: 'cover' | 'contain';
    aspectRatio: number;
    className: string;
  }): StreamElement {
    if (!this.element) {
      const element = document.createElement('ha-camera-stream') as StreamElement;
      element.classList.add(props.className);
      element.muted = true;
      element.controls = false;
      // the players say what they got: video, and the next failure waits a minute again, not the last wait twice;
      // nothing to show in any of them, and the stills come back; sound in the one shown, and its round may show
      element.addEventListener('streams', (event) => {
        const said = (event as CustomEvent<Tracks | undefined>).detail ?? {};
        if (said.hasVideo === true) this.backoff = RETRY_AFTER;
        this.tracks.set(event.composedPath()[0] ?? element, said);
        window.clearTimeout(this.reading);
        this.reading = window.setTimeout(() => {
          this.reading = 0;
          if (!this.element) return;
          if (playersFailed(this.element)) this.failed();
          else this.heard(this.element);
        }, 0);
      });
      this.element = element;
    }
    this.element.hass = props.hass;
    this.element.stateObj = props.stateObj;
    this.element.fitMode = props.fitMode;
    this.element.aspectRatio = props.aspectRatio;
    return this.element;
  }

  /**
   * Whether the player Home Assistant shows has sound, as it said: a hidden one still connecting behind it has no say
   * (Home Assistant 2026.11 and before chose another player for an unmuted stream; this never unmutes one it hides).
   */
  private heard(element: StreamElement): void {
    const root = element.shadowRoot;
    const audio =
      root !== null &&
      shownPlayers(root).some((player) => {
        const said = this.tracks.get(player);
        return said?.hasAudio === true && said.hasVideo === true;
      });
    if (audio === this.audio) return;
    this.audio = audio;
    if (!audio) this.hush();
    this.host.requestUpdate();
  }

  /** This camera is the page's voice: its sound is on. */
  get sounding(): boolean {
    return page.voice === this;
  }

  /**
   * Turns the stream's sound on, the camera that was sounding going quiet, or off; at once either way, and the stream
   * plays on: Home Assistant's element only unmutes its players' video. A stream with no sound stays muted.
   */
  sound(on: boolean): void {
    if (!on) {
      this.hush();
      return;
    }
    if (!this.element || !this.audio || page.voice === this) return;
    page.voice?.hush();
    page.voice = this;
    document.addEventListener('visibilitychange', putAway);
    this.element.muted = false;
    this.host.requestUpdate();
  }

  /** Muted again at once, and no longer the page's voice. Nothing happens to a camera that was not sounding. */
  hush(): void {
    if (page.voice !== this) return;
    page.voice = undefined;
    document.removeEventListener('visibilitychange', putAway);
    if (this.element) this.element.muted = true;
    this.host.requestUpdate();
  }

  /**
   * The stream out of the page (off screen a while, the camera out of reach, the card gone): its sound ends with it,
   * and what its players said (back, they start muted and say it anew).
   */
  quiet(): void {
    this.hush();
    this.audio = false;
    this.tracks = new WeakMap();
  }

  /** Home Assistant's details of a camera, opened from the card, play it with sound of their own: this one goes quiet. */
  private readonly onDetails = (event: Event): void => {
    const asked = (event as CustomEvent<{ entityId?: unknown } | undefined>).detail?.entityId;
    if (typeof asked === 'string' && asked.startsWith('camera.')) this.hush();
  };

  /** The stream could not play: out with it, stills meanwhile, and another try after a wait. */
  private failed(): void {
    this.state = 'none';
    this.later();
    this.teardown();
    this.onChange();
  }

  private later(): void {
    this.retryAt = Date.now() + this.backoff;
    this.backoff = Math.min(this.backoff * 2, RETRY_MOST);
  }

  /** Takes the element out for good (its session ends with it): the card is gone or its camera changed. */
  teardown(): void {
    window.clearTimeout(this.detachTimer);
    this.detachTimer = 0;
    window.clearTimeout(this.reading);
    this.reading = 0;
    this.quiet();
    this.element?.remove();
    this.element = undefined;
    this.attached = this.onScreen;
  }
}
