// @vitest-environment happy-dom
import type { ReactiveControllerHost } from 'lit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DETACH_AFTER,
  RETRY_AFTER,
  STREAM_WAIT,
  StreamHolder,
  cameraStream,
  type StreamElement,
} from './stream.js';

/** A card as the holder sees it: a connected element that takes controllers. */
function host(): ReactiveControllerHost & HTMLElement {
  const el = Object.assign(document.createElement('div'), {
    addController: () => undefined,
    removeController: () => undefined,
    requestUpdate: () => undefined,
    updateComplete: Promise.resolve(true),
  });
  document.body.append(el);
  return el;
}

describe("Home Assistant's stream element", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('is asked for through the card helpers, and asked again when it did not come in time', async () => {
    const made: unknown[] = [];
    (window as unknown as { loadCardHelpers: () => Promise<unknown> }).loadCardHelpers =
      async () => ({
        createCardElement: (config: unknown) => made.push(config),
      });
    const first = cameraStream('camera.one');
    await vi.advanceTimersByTimeAsync(STREAM_WAIT + 1);
    expect(await first).toBe(false);
    expect(made).toHaveLength(1);
    // not for the page's life: the next ask tries again
    const second = cameraStream('camera.one');
    await vi.advanceTimersByTimeAsync(STREAM_WAIT + 1);
    expect(await second).toBe(false);
    expect(made).toHaveLength(2);
  });
});

describe('the holder', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('waits a minute before asking again after a miss, then twice as long', async () => {
    (window as unknown as { loadCardHelpers?: unknown }).loadCardHelpers = undefined;
    const changes: number[] = [];
    const holder = new StreamHolder(host(), () => changes.push(Date.now()));
    holder.hostConnected();
    holder.ask('camera.one');
    expect(holder.state).toBe('asking');
    await vi.advanceTimersByTimeAsync(STREAM_WAIT + 1);
    expect(holder.state).toBe('none');
    holder.ask('camera.one');
    expect(holder.state).toBe('none'); // too soon
    await vi.advanceTimersByTimeAsync(RETRY_AFTER);
    holder.ask('camera.one');
    expect(holder.state).toBe('asking');
    await vi.advanceTimersByTimeAsync(STREAM_WAIT + 1);
    expect(holder.state).toBe('none');
    await vi.advanceTimersByTimeAsync(RETRY_AFTER); // the second wait is two minutes
    holder.ask('camera.one');
    expect(holder.state).toBe('none');
    await vi.advanceTimersByTimeAsync(RETRY_AFTER);
    holder.ask('camera.one');
    expect(holder.state).toBe('asking');
    expect(changes.length).toBeGreaterThanOrEqual(2);
  });

  it('keeps the element off screen for a while, then takes it out; back on screen it stays', () => {
    const changes: boolean[] = [];
    const holder = new StreamHolder(host(), () => changes.push(holder.attached));
    holder.hostConnected();
    holder.state = 'ready';
    holder.report(true);
    expect(holder.playing).toBe(true);
    holder.report(false);
    expect(holder.playing).toBe(true); // off screen: still there
    vi.advanceTimersByTime(DETACH_AFTER - 1);
    expect(holder.playing).toBe(true);
    vi.advanceTimersByTime(2);
    expect(holder.playing).toBe(false);
    holder.report(true);
    expect(holder.playing).toBe(true);
    // off and back before the wait is over: nothing happens
    holder.report(false);
    vi.advanceTimersByTime(DETACH_AFTER / 2);
    holder.report(true);
    vi.advanceTimersByTime(DETACH_AFTER);
    expect(holder.playing).toBe(true);
  });

  it('makes one element, keeps it across draws, and takes it out for good on teardown', () => {
    const holder = new StreamHolder(host(), () => undefined);
    holder.hostConnected();
    const props = {
      hass: {},
      stateObj: {},
      fitMode: 'cover' as const,
      aspectRatio: 16 / 9,
      className: 'dv-cam__stream',
    };
    const a = holder.draw(props);
    const b = holder.draw({ ...props, fitMode: 'contain' });
    expect(a).toBe(b);
    expect(a.fitMode).toBe('contain');
    expect(a.classList.contains('dv-cam__stream')).toBe(true);
    document.body.append(a);
    holder.teardown();
    expect(a.isConnected).toBe(false);
    expect(holder.element).toBeUndefined();
    // the next draw is a new element
    expect(holder.draw(props)).not.toBe(a);
  });

  it('gives up on a stream whose players all show an alert, and waits before asking again', async () => {
    const changes: string[] = [];
    const holder = new StreamHolder(host(), () => changes.push(holder.state));
    holder.hostConnected();
    holder.state = 'ready';
    holder.report(true);
    const element = holder.draw({
      hass: {},
      stateObj: {},
      fitMode: 'cover',
      aspectRatio: 1,
      className: 'x',
    });
    document.body.append(element);
    const root = element.attachShadow({ mode: 'open' });
    root.innerHTML = '<ha-alert>Stream failed</ha-alert>';
    element.dispatchEvent(
      new CustomEvent('streams', { detail: { hasVideo: false }, bubbles: true }),
    );
    await vi.advanceTimersByTimeAsync(1);
    expect(holder.state).toBe('none');
    expect(holder.element).toBeUndefined();
    expect(element.isConnected).toBe(false);
    holder.ask('camera.one');
    expect(holder.state).toBe('none'); // not before its wait
    expect(changes).toContain('none');
  });
});

describe('the holder across a reconnect and a recovered stream (1.9)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** A viewport whose observer the test drives: its last callback, called with one entry. */
  function viewport(): { connect(): void; see(seen: boolean): void } {
    let callback: IntersectionObserverCallback | undefined;
    class FakeObserver {
      constructor(cb: IntersectionObserverCallback) {
        callback = cb;
      }
      observe(): void {}
      disconnect(): void {}
    }
    (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver =
      FakeObserver;
    return {
      connect: () => undefined,
      see: (seen) =>
        callback?.(
          [{ isIntersecting: seen } as IntersectionObserverEntry],
          {} as IntersectionObserver,
        ),
    };
  }

  it('comes back from a disconnect with the element out until the viewport says it is seen', () => {
    const view = viewport();
    const holder = new StreamHolder(host(), () => undefined);
    holder.hostConnected();
    holder.state = 'ready';
    view.see(true);
    expect(holder.playing).toBe(true);
    // the card leaves the page while on screen (another view): teardown remembers it as seen
    holder.hostDisconnected();
    // and comes back off screen: nothing plays, and the first report that it is not seen is not dropped
    holder.hostConnected();
    expect(holder.attached).toBe(false);
    expect(holder.playing).toBe(false);
    view.see(false);
    expect(holder.playing).toBe(false);
    // seen again: it plays at once
    view.see(true);
    expect(holder.playing).toBe(true);
    delete (globalThis as unknown as { IntersectionObserver?: unknown }).IntersectionObserver;
  });

  it('watches its target where it has one, once drawn, and the target drawn anew in its place (1.10)', () => {
    const watched: Element[] = [];
    const left: Element[] = [];
    class FakeObserver {
      observe(element: Element): void {
        watched.push(element);
      }
      unobserve(element: Element): void {
        left.push(element);
      }
      disconnect(): void {}
    }
    (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver =
      FakeObserver;
    const card = host();
    // no target: the host itself
    new StreamHolder(card, () => undefined).hostConnected();
    expect(watched).toEqual([card]);
    watched.length = 0;
    // a tile not drawn yet: nothing is watched until the host has drawn it
    let tile: Element | null = null;
    const holder = new StreamHolder(
      card,
      () => undefined,
      () => tile,
    );
    holder.hostConnected();
    expect(watched).toEqual([]);
    tile = card.appendChild(document.createElement('div'));
    holder.hostUpdated();
    expect(watched).toEqual([tile]);
    // drawn again as the same element: nothing to do
    holder.hostUpdated();
    holder.watch(tile);
    expect(watched).toEqual([tile]);
    // drawn anew: the new element in the old one's place
    const redrawn = card.appendChild(document.createElement('div'));
    holder.watch(redrawn);
    expect(left).toEqual([tile]);
    expect(watched).toEqual([tile, redrawn]);
    // back in the page: the target as it is drawn now, at once
    tile = redrawn;
    holder.hostDisconnected();
    holder.hostConnected();
    expect(watched).toEqual([tile, redrawn, redrawn]);
    delete (globalThis as unknown as { IntersectionObserver?: unknown }).IntersectionObserver;
  });

  it('waits a minute again after a stream that played, not twice the last wait', async () => {
    const holder = new StreamHolder(host(), () => undefined);
    holder.hostConnected();
    holder.report(true);
    const props = {
      hass: {},
      stateObj: {},
      fitMode: 'cover' as const,
      aspectRatio: 1,
      className: 'x',
    };
    /** Home Assistant's element, drawn and in the page, saying whether it has video. */
    const streams = async (hasVideo: boolean): Promise<void> => {
      holder.state = 'ready';
      const element = holder.draw(props);
      if (!element.isConnected) document.body.append(element);
      if (!hasVideo && !element.shadowRoot)
        element.attachShadow({ mode: 'open' }).innerHTML = '<ha-alert>Stream failed</ha-alert>';
      element.dispatchEvent(new CustomEvent('streams', { detail: { hasVideo }, bubbles: true }));
      await vi.advanceTimersByTimeAsync(1);
    };
    // two failures: the waits grow to a minute, then two
    await streams(false);
    expect(holder.state).toBe('none');
    await streams(false);
    expect(holder.state).toBe('none');
    // then the stream plays: the players say they have video
    await streams(true);
    expect(holder.state).toBe('ready');
    // it fails later: the next ask waits one minute, not four
    await streams(false);
    expect(holder.state).toBe('none');
    await vi.advanceTimersByTimeAsync(RETRY_AFTER - 1000);
    holder.ask('camera.one');
    expect(holder.state).toBe('none'); // not before its minute
    await vi.advanceTimersByTimeAsync(1001);
    holder.ask('camera.one');
    expect(holder.state).toBe('asking');
  });
});

describe('the stream’s sound (1.29, #348)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
  });

  /** A card's holder whose element is drawn, in the page, with the players Home Assistant shows in it. */
  function playing(players = '<ha-web-rtc-player></ha-web-rtc-player>'): {
    holder: StreamHolder;
    card: HTMLElement;
    element: StreamElement;
    draws: () => number;
  } {
    const card = host();
    let draws = 0;
    card.requestUpdate = () => {
      draws += 1;
    };
    const holder = new StreamHolder(card, () => undefined);
    holder.hostConnected();
    holder.state = 'ready';
    holder.report(true);
    const element = holder.draw({
      hass: {},
      stateObj: { entity_id: 'camera.front_door' },
      fitMode: 'cover',
      aspectRatio: 16 / 9,
      className: 'x',
    });
    document.body.append(element);
    element.attachShadow({ mode: 'open' }).innerHTML = players;
    return { holder, card, element, draws: () => draws };
  }

  /** A player of the element says what its stream holds, and Home Assistant has drawn what it made of it. */
  async function says(
    element: StreamElement,
    player: string,
    tracks: { hasAudio: boolean; hasVideo: boolean },
  ): Promise<void> {
    element.shadowRoot
      ?.querySelector(player)
      ?.dispatchEvent(
        new CustomEvent('streams', { detail: tracks, bubbles: true, composed: true }),
      );
    await vi.advanceTimersByTimeAsync(1);
  }

  it('starts muted, and has sound only where the player shown says so', async () => {
    const { holder, element } = playing(
      '<ha-hls-player></ha-hls-player><ha-web-rtc-player class="hidden"></ha-web-rtc-player>',
    );
    expect(element.muted).toBe(true);
    expect(holder.audio).toBe(false);
    // the hidden player, still connecting behind the shown one, has no say
    await says(element, 'ha-web-rtc-player', { hasAudio: true, hasVideo: true });
    expect(holder.audio).toBe(false);
    await says(element, 'ha-hls-player', { hasAudio: false, hasVideo: true });
    expect(holder.audio).toBe(false);
    // Home Assistant shows it once it plays: its word stands now
    element.shadowRoot!.querySelector('ha-hls-player')!.remove();
    element.shadowRoot!.querySelector('ha-web-rtc-player')!.classList.remove('hidden');
    await says(element, 'ha-web-rtc-player', { hasAudio: true, hasVideo: true });
    expect(holder.audio).toBe(true);
    // sound without a picture is no stream to listen to
    await says(element, 'ha-web-rtc-player', { hasAudio: true, hasVideo: false });
    expect(holder.audio).toBe(false);
  });

  it('turns the sound on and off at once on the same element, never made anew', async () => {
    const { holder, element, draws } = playing();
    // no sound said yet: nothing to turn on
    holder.sound(true);
    expect(element.muted).toBe(true);
    expect(holder.sounding).toBe(false);
    await says(element, 'ha-web-rtc-player', { hasAudio: true, hasVideo: true });
    const before = draws();
    holder.sound(true);
    expect(element.muted).toBe(false);
    expect(holder.sounding).toBe(true);
    expect(draws()).toBe(before + 1);
    expect(holder.element).toBe(element);
    holder.sound(false);
    expect(element.muted).toBe(true);
    expect(holder.sounding).toBe(false);
    // drawn again: the same element, muted
    expect(
      holder.draw({ hass: {}, stateObj: {}, fitMode: 'cover', aspectRatio: 1, className: 'x' }),
    ).toBe(element);
    expect(element.muted).toBe(true);
  });

  it('lets one camera sound at a time on the page, the one that was going quiet in its own card', async () => {
    const a = playing();
    const b = playing();
    await says(a.element, 'ha-web-rtc-player', { hasAudio: true, hasVideo: true });
    await says(b.element, 'ha-web-rtc-player', { hasAudio: true, hasVideo: true });
    a.holder.sound(true);
    const drawn = a.draws();
    b.holder.sound(true);
    expect([a.element.muted, b.element.muted]).toEqual([true, false]);
    expect([a.holder.sounding, b.holder.sounding]).toEqual([false, true]);
    // the first card draws its round again, muted
    expect(a.draws()).toBe(drawn + 1);
    b.holder.sound(false);
    expect([a.element.muted, b.element.muted]).toEqual([true, true]);
  });

  it('goes quiet when its stream loses its sound, leaves the page, or the card goes', async () => {
    const one = playing();
    await says(one.element, 'ha-web-rtc-player', { hasAudio: true, hasVideo: true });
    one.holder.sound(true);
    await says(one.element, 'ha-web-rtc-player', { hasAudio: false, hasVideo: true });
    expect(one.element.muted).toBe(true);
    expect(one.holder.sounding).toBe(false);
    // out of the page (off screen a while, out of reach): quiet, its players' word forgotten until they say it anew
    await says(one.element, 'ha-web-rtc-player', { hasAudio: true, hasVideo: true });
    one.holder.sound(true);
    one.holder.quiet();
    expect(one.element.muted).toBe(true);
    expect(one.holder.audio).toBe(false);
    // the card leaves: quiet before the element goes
    await says(one.element, 'ha-web-rtc-player', { hasAudio: true, hasVideo: true });
    one.holder.sound(true);
    one.holder.hostDisconnected();
    expect(one.element.muted).toBe(true);
    expect(one.element.isConnected).toBe(false);
    expect(one.holder.sounding).toBe(false);
  });

  it('goes quiet when the page is put away, and when Home Assistant’s details of a camera open from its card', async () => {
    const { holder, card, element } = playing();
    await says(element, 'ha-web-rtc-player', { hasAudio: true, hasVideo: true });
    holder.sound(true);
    // another tab, the app in the background
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(element.muted).toBe(true);
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(element.muted).toBe(true); // back, it stays quiet
    // a sensor's details: the camera sounds on; a camera's (Home Assistant's player plays its own sound): quiet
    holder.sound(true);
    card.dispatchEvent(
      new CustomEvent('hass-more-info', { detail: { entityId: 'binary_sensor.person' } }),
    );
    expect(element.muted).toBe(false);
    card.dispatchEvent(
      new CustomEvent('hass-more-info', { detail: { entityId: 'camera.front_door' } }),
    );
    expect(element.muted).toBe(true);
  });
});
