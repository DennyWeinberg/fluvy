// @vitest-environment happy-dom
import type { HomeAssistant } from '@fluvy/core';
import { afterEach, describe, expect, it } from 'vitest';
import { familiesDefined } from '../index.js';
import { RETRY_AFTER, type StreamHolder } from './stream.js';

// the camera lands with the devices family, defined before a page needs it
await familiesDefined;

/*
 * A live card whose stream could not play says so where "Live" stood ("Stream unavailable"), the stills showing
 * meanwhile; a card on stills, or one whose stream plays, says "Live". A live card asked for its sound button shows
 * one where its stream has sound (#348).
 */

const STAMP = '2026-10-17T19:00:00+00:00';
const hass = {
  language: 'en',
  locale: { language: 'en', number_format: 'language', time_format: '24' },
  config: { unit_system: { temperature: '°C', length: 'km' }, time_zone: 'UTC' },
  states: {
    'camera.porch': {
      entity_id: 'camera.porch',
      state: 'idle',
      attributes: {
        friendly_name: 'Porch',
        entity_picture: '/api/camera_proxy/camera.porch?token=1',
        supported_features: 2,
      },
      last_changed: STAMP,
      last_updated: STAMP,
    },
  },
  entities: {},
  devices: {},
  areas: {},
  localize: (key: string) => key,
  formatEntityState: (s: { state: string }) => s.state,
  hassUrl: (path: string) => path,
} as unknown as HomeAssistant;

type CardElement = HTMLElement & {
  setConfig(config: Record<string, unknown>): void;
  hass: HomeAssistant;
  width: number;
  updateComplete: Promise<boolean>;
  requestUpdate(): void;
  feed: { stamp: number; holder: { state: string; retryAt: number } };
};

async function pill(view: 'auto' | 'live', streamState: '' | 'none') {
  const card = document.createElement('fluvy-camera-card') as CardElement;
  card.setConfig({ type: 'custom:fluvy-camera-card', entity: 'camera.porch', camera_view: view });
  card.hass = hass;
  card.width = 360;
  document.body.append(card);
  await card.updateComplete;
  // a still has landed, and the stream stands where the holder says (one that could not play waits to be asked again)
  card.feed.stamp = Date.now();
  card.feed.holder.state = streamState;
  card.feed.holder.retryAt = Date.now() + RETRY_AFTER;
  card.requestUpdate();
  await card.updateComplete;
  const el = card.shadowRoot!.querySelector('.dv-cam__live')!;
  return {
    text: el.textContent?.trim(),
    label: el.getAttribute('aria-label'),
    failed: el.classList.contains('is-failed'),
  };
}

afterEach(() => document.body.replaceChildren());

describe('the camera’s live pill', () => {
  it('says "Live" on stills and while the stream is being asked for', async () => {
    expect(await pill('auto', '')).toEqual({ text: 'Live', label: 'Live', failed: false });
    expect(await pill('live', '')).toEqual({ text: 'Live', label: 'Live', failed: false });
  });

  it('says the stream is unavailable on a live card whose stream could not play', async () => {
    expect(await pill('live', 'none')).toEqual({
      text: 'Stream unavailable',
      label: 'Stream unavailable',
      failed: true,
    });
    // a card on stills never asked for one: nothing to say
    expect(await pill('auto', 'none')).toEqual({ text: 'Live', label: 'Live', failed: false });
  });
});

describe('the camera’s speaker round (#348)', () => {
  /** The plate's rounds, by what they say, with the stream playing (`audio`: its player says it has sound). */
  async function rounds(config: Record<string, unknown>, audio: boolean) {
    const card = document.createElement('fluvy-camera-card') as CardElement;
    card.setConfig({ type: 'custom:fluvy-camera-card', entity: 'camera.porch', ...config });
    card.hass = hass;
    card.width = 360;
    document.body.append(card);
    await card.updateComplete;
    card.feed.stamp = Date.now();
    Object.defineProperty(card.feed.holder, 'playing', { get: () => true, configurable: true });
    (card.feed.holder as unknown as { audio: boolean }).audio = audio;
    card.requestUpdate();
    await card.updateComplete;
    return [...card.shadowRoot!.querySelectorAll('.dv-cam__actions > button')].map((round) => {
      const pressed = round.getAttribute('aria-pressed');
      return `${round.getAttribute('aria-label')}${pressed === null ? '' : ` ${pressed}`}`;
    });
  }

  it('stands between the snapshot and full screen on a live card whose stream has sound, muted', async () => {
    expect(await rounds({ camera_view: 'live', show_audio: true }, true)).toEqual([
      'Snapshot',
      'Sound false',
      'Full screen',
    ]);
  });

  it('is nowhere unless asked for, on stills, or where the stream has no sound', async () => {
    const without = ['Snapshot', 'Full screen'];
    expect(await rounds({ camera_view: 'live' }, true)).toEqual(without);
    expect(await rounds({ show_audio: true }, true)).toEqual(without);
    expect(await rounds({ camera_view: 'live', show_audio: true }, false)).toEqual(without);
  });

  it('leaves its camera quiet when an edit takes the speaker away', async () => {
    const config = { camera_view: 'live', show_audio: true };
    await rounds(config, true);
    const card = document.body.lastElementChild as CardElement;
    const holder = card.feed.holder as unknown as StreamHolder;
    card.shadowRoot!.querySelector<HTMLButtonElement>('[data-sound]')!.click();
    await card.updateComplete;
    expect(holder.element?.muted).toBe(false);
    card.setConfig({
      type: 'custom:fluvy-camera-card',
      entity: 'camera.porch',
      ...config,
      name: 'Door',
    });
    await card.updateComplete;
    expect(holder.element?.muted).toBe(false);
    card.setConfig({
      type: 'custom:fluvy-camera-card',
      entity: 'camera.porch',
      camera_view: 'live',
    });
    await card.updateComplete;
    expect(holder.sounding).toBe(false);
    expect(holder.element?.muted).toBe(true);
  });
});
