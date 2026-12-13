import type { HomeAssistant } from '@fluvy/core';
import { describe, expect, it } from 'vitest';
import { arranged, dueOf, ordered, periodEnd } from './arrange.js';
import type { TodoCardConfig, TodoItem } from './todo-card.js';

/*
 * The To-do card's list by due date (#357), read as Home Assistant's own to-do list card reads `due_date_period` and
 * `display_order`: the period's end, the items within it (the overdue ones with them), the undated left out unless
 * kept, and the orders. The tests run in UTC (vitest.config.ts): a local day is a UTC one.
 */

/** Wednesday 9 December 2026, 15:30 (a week from Monday the 7th, or from Sunday the 6th). */
const NOW = new Date(2026, 11, 9, 15, 30);
const MONDAY = 1;
const SUNDAY = 0;

const item = (
  uid: string,
  due?: string,
  status: TodoItem['status'] = 'needs_action',
): TodoItem => ({
  uid,
  summary: uid,
  status,
  ...(due ? { due } : {}),
});

const period = (name: string, offset?: number): NonNullable<TodoCardConfig['due_date_period']> => ({
  calendar: { period: name, ...(offset === undefined ? {} : { offset }) },
});

const end = (config: TodoCardConfig['due_date_period'], first = MONDAY): string | undefined => {
  const at = periodEnd(config, first, NOW);
  return at === undefined ? undefined : new Date(at).toISOString();
};

describe('a due date', () => {
  it('is the last moment of its day for a date, its instant for a date and time', () => {
    expect(dueOf({ due: '2026-12-09' })).toBe(new Date(2026, 11, 10).getTime() - 1);
    expect(dueOf({ due: '2026-12-09T08:00:00+00:00' })).toBe(Date.UTC(2026, 11, 9, 8));
  });

  it('is none for an item without one, or one that cannot be read', () => {
    expect(dueOf({})).toBeUndefined();
    expect(dueOf({ due: null })).toBeUndefined();
    expect(dueOf({ due: 'soon' })).toBeUndefined();
  });
});

describe('the end of a period', () => {
  it('is the end of today, of this week, this month or this year', () => {
    expect(end(period('day'))).toBe('2026-12-09T23:59:59.999Z');
    expect(end(period('week'))).toBe('2026-12-13T23:59:59.999Z');
    expect(end(period('month'))).toBe('2026-12-31T23:59:59.999Z');
    expect(end(period('year'))).toBe('2026-12-31T23:59:59.999Z');
  });

  it('runs `offset` periods on, or back', () => {
    // the reporter's `day` and 6: today and the next six days
    expect(end(period('day', 6))).toBe('2026-12-15T23:59:59.999Z');
    expect(end(period('day', 1))).toBe('2026-12-10T23:59:59.999Z');
    expect(end(period('day', -1))).toBe('2026-12-08T23:59:59.999Z');
    expect(end(period('week', 1))).toBe('2026-12-20T23:59:59.999Z');
    expect(end(period('year', 1))).toBe('2027-12-31T23:59:59.999Z');
  });

  it('ends a month whole, whatever the length of this one', () => {
    expect(end(period('month', 1))).toBe('2027-01-31T23:59:59.999Z');
    expect(end(period('month', 2))).toBe('2027-02-28T23:59:59.999Z');
    // from a 30-day month, next month still ends on its 31st
    expect(
      new Date(periodEnd(period('month', 1), MONDAY, new Date(2026, 10, 30, 9))!).toISOString(),
    ).toBe('2026-12-31T23:59:59.999Z');
  });

  it('ends a week where the person starts it', () => {
    expect(end(period('week'), SUNDAY)).toBe('2026-12-12T23:59:59.999Z');
  });

  it('is none for a period it does not know, or none at all', () => {
    expect(end(period('fortnight'))).toBeUndefined();
    expect(end({})).toBeUndefined();
    expect(end(undefined)).toBeUndefined();
  });
});

describe('the order', () => {
  const items = [
    item('banana', '2026-12-20'),
    item('Apple'),
    item('cherry', '2026-12-09T08:00:00+00:00'),
    item('apple 10', '2026-12-09'),
    item('apple 9', '2026-12-01'),
  ];
  const uids = (list: readonly TodoItem[]): string[] => list.map((entry) => entry.uid);

  it('is the list’s own where it asks none', () => {
    expect(ordered(items, undefined, 'en')).toBe(items);
    expect(ordered(items, 'none', 'en')).toBe(items);
  });

  it('is by the words, case aside and figures as numbers', () => {
    expect(uids(ordered(items, 'alpha_asc', 'en'))).toEqual([
      'Apple',
      'apple 9',
      'apple 10',
      'banana',
      'cherry',
    ]);
    expect(uids(ordered(items, 'alpha_desc', 'en'))).toEqual([
      'cherry',
      'banana',
      'apple 10',
      'apple 9',
      'Apple',
    ]);
  });

  it('is by the due dates, a time before the end of its day, the undated last or first', () => {
    expect(uids(ordered(items, 'duedate_asc', 'en'))).toEqual([
      'apple 9',
      'cherry',
      'apple 10',
      'banana',
      'Apple',
    ]);
    expect(uids(ordered(items, 'duedate_desc', 'en'))).toEqual([
      'Apple',
      'banana',
      'apple 10',
      'cherry',
      'apple 9',
    ]);
  });
});

describe('the list a period leaves', () => {
  const hass = { language: 'en', locale: { first_weekday: 'monday' } } as unknown as HomeAssistant;
  const list = [
    item('overdue', '2026-11-30'),
    item('today', '2026-12-09'),
    item('ticked this week', '2026-12-11', 'completed'),
    item('next week', '2026-12-16'),
    item('march', '2027-03-15'),
    item('undated'),
  ];
  const shown = (config: Partial<TodoCardConfig>): string[] =>
    arranged(list, { type: 'custom:fluvy-todo-card', entity: 'todo.x', ...config }, hass, NOW).map(
      (entry) => entry.uid,
    );

  it('holds what is due by its end, the overdue and the ticked among it, without the undated', () => {
    expect(shown({ due_date_period: period('week') })).toEqual([
      'overdue',
      'today',
      'ticked this week',
    ]);
    expect(shown({ due_date_period: period('day', 6) })).toEqual([
      'overdue',
      'today',
      'ticked this week',
    ]);
    expect(shown({ due_date_period: period('day', 7) })).toEqual([
      'overdue',
      'today',
      'ticked this week',
      'next week',
    ]);
  });

  it('keeps the undated where it asks for them', () => {
    expect(shown({ due_date_period: period('day'), show_undated: true })).toEqual([
      'overdue',
      'today',
      'undated',
    ]);
  });

  it('is the whole list in its order where it names no period', () => {
    expect(shown({ display_order: 'duedate_desc' })).toEqual([
      'undated',
      'march',
      'next week',
      'ticked this week',
      'today',
      'overdue',
    ]);
  });

  it('filters, then orders', () => {
    expect(shown({ due_date_period: period('month', 3), display_order: 'alpha_asc' })).toEqual([
      'march',
      'next week',
      'overdue',
      'ticked this week',
      'today',
    ]);
  });
});
