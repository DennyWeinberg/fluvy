import type { HomeAssistant } from '@fluvy/core';
import {
  addDays,
  addMonths,
  dayKey,
  firstWeekday,
  startOfDay,
  weekStart,
} from '../shared/dates.js';
import { Ticker, type TickerHost } from '../shared/ticker.js';
import type { TodoCardConfig, TodoItem } from './todo-card.js';

/*
 * What the To-do card lays its list out by (#357), read as Home Assistant's own to-do list card reads it, so a config
 * moves across unchanged: the items due within a period (`due_date_period`), the overdue ones with them and those
 * without a due date left out unless the card keeps them (`show_undated`); and the order they stand in
 * (`display_order`). A chunk of its own, fetched by the first card that asks for either; a list that asks for neither
 * never pays for it.
 */

/** A due date as a moment: a date and time is its instant, a date alone the last moment of its day (as Home Assistant reads both). */
export function dueOf(item: Pick<TodoItem, 'due'>): number | undefined {
  const due = item.due;
  if (!due) return undefined;
  const timed = due.includes('T');
  const time = timed
    ? new Date(due).getTime()
    : addDays(new Date(`${due}T00:00:00`), 1).getTime() - 1;
  return Number.isNaN(time) ? undefined : time;
}

/**
 * The last moment of the period a config names (`{ calendar: { period, offset } }`): the end of today, of this week (from
 * the day the person's profile starts it on), of this month or of this year, `offset` of them on (back, where it is
 * negative); none where it names no period. A month is a whole one (Home Assistant's card adds a month to the end of
 * this one, which stops a 30-day month's "next month" a day short).
 */
export function periodEnd(
  period: TodoCardConfig['due_date_period'],
  first: number,
  now = new Date(),
): number | undefined {
  const calendar = period?.calendar;
  const offset = Math.trunc(Number(calendar?.offset) || 0);
  const today = startOfDay(now);
  const next =
    calendar?.period === 'day'
      ? addDays(today, 1 + offset)
      : calendar?.period === 'week'
        ? addDays(weekStart(today, first), 7 * (1 + offset))
        : calendar?.period === 'month'
          ? addMonths(today, 1 + offset)
          : calendar?.period === 'year'
            ? new Date(today.getFullYear() + 1 + offset, 0, 1)
            : undefined;
  return next && next.getTime() - 1;
}

/**
 * The items in the order a config asks (`display_order`): by their words, A to Z or Z to A, as the language orders them
 * (case aside, figures as numbers); by their due dates, soonest or latest first, the undated after the soonest and before
 * the latest (as Home Assistant's card counts them: last of all); else as the list has them.
 */
export function ordered(
  items: readonly TodoItem[],
  order: TodoCardConfig['display_order'],
  language: string | undefined,
): readonly TodoItem[] {
  if (order === 'alpha_asc' || order === 'alpha_desc') {
    const way = order === 'alpha_asc' ? 1 : -1;
    return [...items].sort(
      (a, b) =>
        way *
        a.summary.localeCompare(b.summary, language, { sensitivity: 'accent', numeric: true }),
    );
  }
  if (order === 'duedate_asc' || order === 'duedate_desc') {
    const way = order === 'duedate_asc' ? 1 : -1;
    return [...items].sort((a, b) => {
      const at = dueOf(a) ?? Infinity;
      const bt = dueOf(b) ?? Infinity;
      return at === bt ? 0 : at < bt ? -way : way;
    });
  }
  return items;
}

/**
 * The list a card shows, ticked or not: the items due by the end of its period (`periodEnd`, overdue ones too), those
 * without a due date where it keeps them, in its order.
 */
export function arranged(
  items: readonly TodoItem[],
  config: TodoCardConfig,
  hass: HomeAssistant | undefined,
  now = new Date(),
): readonly TodoItem[] {
  const end = periodEnd(config.due_date_period, firstWeekday(hass, undefined), now);
  const kept =
    end === undefined
      ? items
      : items.filter((item) => {
          const due = dueOf(item);
          return due === undefined ? config.show_undated === true : due <= end;
        });
  return ordered(kept, config.display_order, hass?.language);
}

/** The day each card that filters by a period last laid its list out on. */
const laidOn = new WeakMap<TickerHost, number>();

/**
 * The list a card draws (`arranged`); one that filters by a period is kept current while it is on screen, its clock
 * (`Ticker`) asking each minute whether the day has turned since and drawing it again when it has (tomorrow's items
 * become today's, a week runs on).
 */
export function listed(
  host: TickerHost,
  items: readonly TodoItem[],
  config: TodoCardConfig,
  hass: HomeAssistant | undefined,
): readonly TodoItem[] {
  const now = new Date();
  if (config.due_date_period?.calendar) {
    if (!laidOn.has(host)) new Ticker(host, () => laidOn.get(host) !== dayKey(new Date()));
    laidOn.set(host, dayKey(now));
  }
  return arranged(items, config, hass, now);
}
