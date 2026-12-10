// @vitest-environment happy-dom
import type { HomeAssistant } from '@fluvy/core';
import { describe, expect, it, vi } from 'vitest';
import { FluvyPeopleCard } from './people-card.js';

if (!customElements.get('fluvy-people-card'))
  customElements.define('fluvy-people-card', FluvyPeopleCard);

/*
 * A People card whose config asks for the compact row (#351) after its first frame (a layout switched on a dashboard
 * already drawn): the row is fetched then and drawn once it is here. A file of its own: the row must not have been
 * fetched by any card before.
 */

const house = {
  language: 'en',
  locale: { language: 'en', number_format: 'language', time_format: '24' },
  config: { unit_system: {} },
  states: {},
  entities: {},
  devices: {},
  areas: {},
  localize: (key: string) => key,
  formatEntityState: (state: { state: string }) => state.state,
  hassUrl: (path: string) => path,
} as unknown as HomeAssistant;

describe('the People card switched to its compact row after its first frame', () => {
  it('draws the row once it is here', async () => {
    const card = document.createElement('fluvy-people-card') as FluvyPeopleCard;
    const people = ['person.marta', 'person.pau'];
    card.width = 360;
    card.setConfig({ type: 'custom:fluvy-people-card', people });
    card.hass = house;
    document.body.append(card);
    await card.updateComplete;
    expect(card.shadowRoot?.querySelector('.pc-faces')).toBeNull();
    card.setConfig({ type: 'custom:fluvy-people-card', people, variant: 'compact' });
    await vi.waitFor(() => expect(card.shadowRoot?.querySelector('.pc-faces')).not.toBeNull());
  });
});
