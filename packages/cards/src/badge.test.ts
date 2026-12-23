// @vitest-environment happy-dom
import type { HomeAssistant } from '@fluvy/core';
import { afterEach, describe, it, expect } from 'vitest';
import { FluvyBadge } from './badge.js';

const entity = 'sensor.office';
const type = 'custom:fluvy-badge';
const house = (value: string) =>
  ({
    language: 'en',
    locale: { language: 'en', number_format: 'language' },
    config: { unit_system: { temperature: '°C' } },
    entities: {},
    devices: {},
    areas: {},
    themes: { darkMode: false },
    states: {
      [entity]: {
        entity_id: entity,
        state: value,
        attributes: { friendly_name: 'Office', unit_of_measurement: '%' },
      },
    },
    localize: (key: string) => key,
  }) as unknown as HomeAssistant;
afterEach(() => document.body.replaceChildren());

describe('a native badge', () => {
  it('is listed once and opens a translated form only when requested', async () => {
    expect(window.customBadges?.filter((b) => b.type === 'fluvy-badge')).toHaveLength(1);
    expect(FluvyBadge.getStubConfig(undefined, ['light.desk', entity])).toEqual({ type, entity });
    expect((await FluvyBadge.getConfigElement()).localName).toBe('fluvy-rows-editor');
  });
  it('follows changes to the entity, with a state colour, a named fallback, and an inert action', async () => {
    const badge = new FluvyBadge();
    badge.setConfig({
      type,
      entity,
      name: 'Humidity',
      color: 'blue',
      state_colors: { '75': 'danger' },
      tap_action: { action: 'none' },
    });
    badge.hass = house('75');
    document.body.append(badge);
    await badge.updateComplete;
    const root = badge.shadowRoot!;
    expect(root.querySelector('button')?.disabled).toBe(true);
    expect(root.textContent).toContain('Humidity');
    expect(root.textContent).toMatch(/75\s*%/);
    const first = root.querySelector('i')?.getAttribute('data-ink');
    expect(first).toBeTruthy();
    badge.hass = house('54');
    await badge.updateComplete;
    expect(root.querySelector('i')?.getAttribute('data-ink')).not.toBe(first);
    expect(root.textContent).toMatch(/54\s*%/);
  });
  it('can show an entity-free action and treats markup as plain text', async () => {
    const badge = new FluvyBadge();
    badge.setConfig({
      type,
      name: '<b>Kitchen</b>',
      show_icon: false,
      tap_action: { action: 'fire-dom-event', fluvy_popup: { id: 'kitchen' } },
    });
    badge.hass = house('40');
    document.body.append(badge);
    await badge.updateComplete;
    const root = badge.shadowRoot!;
    expect(root.querySelector('b,i')).toBeNull();
    expect(root.textContent).toContain('<b>Kitchen</b>');
    expect(root.querySelector('button')?.disabled).toBe(false);
  });
});
