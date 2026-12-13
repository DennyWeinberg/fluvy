// @vitest-environment happy-dom
import type { HomeAssistant, LovelaceCardConfig } from '@fluvy/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hass as house } from '../shared/fixtures/house.js';
import { FluvyTodoCard, type TodoItem } from './todo-card.js';

if (!customElements.get('fluvy-todo-card')) customElements.define('fluvy-todo-card', FluvyTodoCard);

/*
 * The To-do card by due date (#357): the items due within a period, the overdue ones with them, in an order of their
 * own, as Home Assistant's own card reads `due_date_period` and `display_order`; its head counts what it shows, and a
 * list its period leaves nothing of says so. Its dates are the test's day's (the card reads the clock).
 */

const ymd = (offset: number): string => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

/** A home's maintenance list: two overdue jobs, one this week, two months away, one with no date. */
const ITEMS: readonly TodoItem[] = [
  { uid: 'f', summary: 'Change the furnace filter', status: 'needs_action', due: ymd(90) },
  { uid: 'l', summary: 'Change the cat litter', status: 'needs_action', due: ymd(2) },
  { uid: 't', summary: 'Washer: run tub clean', status: 'needs_action', due: ymd(-1) },
  { uid: 'd', summary: 'Dryer: rinse the lint filter', status: 'needs_action', due: ymd(-1) },
  { uid: 'm', summary: 'Arnie: replace the mop pads', status: 'needs_action', due: ymd(180) },
  { uid: 'b', summary: 'Buy light bulbs', status: 'needs_action' },
  { uid: 's', summary: 'Change the sheets', status: 'completed', due: ymd(0) },
];

/** The house with a list whose subscription answers at once with `items`. */
const withList = (items: readonly TodoItem[]): HomeAssistant =>
  ({
    ...house,
    states: {
      ...house.states,
      'todo.chores': {
        entity_id: 'todo.chores',
        state: String(items.filter((entry) => entry.status === 'needs_action').length),
        attributes: { friendly_name: 'Chores and maintenance', supported_features: 15 },
        last_changed: '2026-12-09T08:00:00+00:00',
        last_updated: '2026-12-09T08:00:00+00:00',
        context: { id: '1', parent_id: null, user_id: null },
      },
    },
    connection: {
      ...house.connection,
      subscribeMessage: (callback: (message: { items: readonly TodoItem[] }) => void) => {
        callback({ items });
        return Promise.resolve(() => undefined);
      },
    },
  }) as unknown as HomeAssistant;

const cards: FluvyTodoCard[] = [];
afterEach(() => {
  for (const card of cards.splice(0)) card.remove();
});

const draw = async (
  own: Partial<LovelaceCardConfig>,
  items: readonly TodoItem[] = ITEMS,
): Promise<FluvyTodoCard> => {
  const card = document.createElement('fluvy-todo-card') as FluvyTodoCard;
  card.width = 360;
  card.setConfig({ type: 'custom:fluvy-todo-card', entity: 'todo.chores', ...own });
  card.hass = withList(items);
  document.body.append(card);
  cards.push(card);
  await vi.waitFor(() =>
    expect(card.shadowRoot?.querySelector('.in-todo__row:not([aria-hidden])')).not.toBeNull(),
  );
  return card;
};

const summaries = (card: FluvyTodoCard): string[] =>
  [...(card.shadowRoot?.querySelectorAll('.in-todo__text') ?? [])].map(
    (node) => node.textContent?.trim() ?? '',
  );
const sub = (card: FluvyTodoCard): string =>
  card.shadowRoot?.querySelector('.fv-card__sub')?.textContent?.trim() ?? '';

describe('the To-do card filtered to a period', () => {
  it('shows what is due within it, the overdue jobs and the ticked ones too, the rest left out', async () => {
    const card = await draw({ due_date_period: { calendar: { period: 'day', offset: 6 } } });
    expect(summaries(card)).toEqual([
      'Change the cat litter',
      'Washer: run tub clean',
      'Dryer: rinse the lint filter',
      'Change the sheets',
    ]);
    // its head counts what it shows
    expect(sub(card)).toBe('3 of 4 left');
    expect(card.getCardSize()).toBe(5);
  });

  it('keeps the undated where asked, sorted soonest first', async () => {
    const card = await draw({
      due_date_period: { calendar: { period: 'week' } },
      show_undated: true,
      display_order: 'duedate_asc',
    });
    const shown = summaries(card);
    expect(shown.slice(0, 2)).toEqual(['Washer: run tub clean', 'Dryer: rinse the lint filter']);
    expect(shown).toContain('Buy light bulbs');
    expect(shown).not.toContain('Change the furnace filter');
  });

  it('says nothing is due where it leaves nothing, an empty list that nothing is left', async () => {
    const card = document.createElement('fluvy-todo-card') as FluvyTodoCard;
    card.width = 360;
    card.setConfig({
      type: 'custom:fluvy-todo-card',
      entity: 'todo.chores',
      due_date_period: { calendar: { period: 'day' } },
    });
    card.hass = withList(ITEMS.filter((entry) => entry.uid === 'f' || entry.uid === 'm'));
    document.body.append(card);
    cards.push(card);
    await vi.waitFor(() =>
      expect(card.shadowRoot?.querySelector('.fv-empty-state__text')?.textContent).toContain(
        'Nothing due',
      ),
    );
  });
});

describe('the To-do card in an order of its own', () => {
  it('stands its open items A to Z, the ticked after them', async () => {
    const card = await draw({ display_order: 'alpha_asc' });
    expect(summaries(card)).toEqual([
      'Arnie: replace the mop pads',
      'Buy light bulbs',
      'Change the cat litter',
      'Change the furnace filter',
      'Dryer: rinse the lint filter',
      'Washer: run tub clean',
      'Change the sheets',
    ]);
  });

  it('keeps the list’s own order where it asks for none', async () => {
    const card = await draw({});
    expect(summaries(card)[0]).toBe('Change the furnace filter');
    expect(sub(card)).toBe('6 of 7 left');
  });
});

describe('a config of Home Assistant’s own to-do list card', () => {
  it('reads `hide_create` as the "+" asked away', async () => {
    const card = await draw({ hide_create: true, display_order: 'duedate_asc' });
    expect(card.shadowRoot?.querySelector('.in-add')).toBeNull();
  });
});
