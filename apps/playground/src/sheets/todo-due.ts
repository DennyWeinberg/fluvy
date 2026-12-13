import '../editor-card.js';
import type { StateSeed } from '../hass.js';
import type { SheetSpec } from '../scenes.js';
import { day, todoWs, type TodoItem } from './inputs.js';

/*
 * The To-do card by due date (#357): a home's maintenance list, its jobs due from last week to next autumn, filtered to
 * the next seven days with the overdue ones among them and sorted soonest first, beside the same list whole; the next
 * three days' jobs with the undated ones kept, A to Z; and a garden's list whose jobs all fall later than today, which
 * says nothing is due (periods of days: what they hold is the same whatever the day the sheet is drawn on). Their days are counted off the page's clock (`?at=` pins it). Light and dark are the page's (`&mode=dark`).
 */

const TODO = 'custom:fluvy-todo-card';

/** The reporter's `day` and 6: today and the next six days. */
const NEXT_7_DAYS = { calendar: { period: 'day', offset: 6 } } as const;

/** The lists, built when the cards ask: after the page's clock is pinned, their due dates off it. */
const LISTS = (): Readonly<Record<string, readonly TodoItem[]>> => ({
  'todo.maintenance': [
    { uid: 'm1', summary: 'Change the furnace filter', status: 'needs_action', due: day(94) },
    { uid: 'm2', summary: 'Change the cat litter', status: 'needs_action', due: day(0) },
    { uid: 'm3', summary: 'Bleed the radiators', status: 'needs_action', due: day(12) },
    {
      uid: 'm4',
      summary: 'Robot vacuum: rinse the dirty water tank and check the brushes',
      status: 'needs_action',
      due: day(2),
    },
    { uid: 'm5', summary: 'Washer: run the tub clean', status: 'needs_action', due: day(-3) },
    { uid: 'm6', summary: 'Clean the dishwasher filter', status: 'needs_action', due: day(-1) },
    { uid: 'm7', summary: 'Replace both sets of mop pads', status: 'needs_action', due: day(176) },
    { uid: 'm8', summary: 'Water the orchids', status: 'needs_action', due: day(1) },
    { uid: 'm9', summary: 'Buy smoke alarm batteries', status: 'needs_action' },
    { uid: 'm10', summary: 'Service the boiler', status: 'needs_action', due: day(268) },
    { uid: 'm11', summary: 'Descale the kettle', status: 'completed', due: day(-1) },
  ],
  'todo.garden': [
    { uid: 'g1', summary: 'Prune the roses', status: 'needs_action', due: day(40) },
    { uid: 'g2', summary: 'Clear the gutters', status: 'needs_action', due: day(62) },
    { uid: 'g3', summary: 'Sow the sweet peas', status: 'needs_action', due: day(98) },
  ],
});

const STATES: readonly StateSeed[] = [
  ['todo.maintenance', '10', { friendly_name: 'Home maintenance', supported_features: 15 }],
  ['todo.garden', '3', { friendly_name: 'Garden', supported_features: 15 }],
];

export const sheet: SheetSpec = {
  states: STATES,
  ws: todoWs(LISTS),
  frames: [
    {
      title: 'Maintenance · the next 7 days, soonest first (#357)',
      cards: [
        {
          type: TODO,
          entity: 'todo.maintenance',
          name: 'Due this week',
          due_date_period: NEXT_7_DAYS,
          display_order: 'duedate_asc',
        },
      ],
    },
    {
      title: 'Maintenance · every item, as the list has them',
      cards: [{ type: TODO, entity: 'todo.maintenance' }],
    },
    {
      title: 'Maintenance · the next 3 days and the undated, A to Z (#357)',
      cards: [
        {
          type: TODO,
          entity: 'todo.maintenance',
          due_date_period: { calendar: { period: 'day', offset: 2 } },
          show_undated: true,
          show_completed: false,
          display_order: 'alpha_asc',
        },
      ],
    },
    // the editor: the period in Home Assistant's own control (its next 7 days), the order, the undated kept
    {
      title: 'The editor · due within a period, in an order (#357)',
      // the "Edit card" dialog's width; Home Assistant's form, not a card of ours to measure
      width: 560,
      measure: false,
      cards: [
        {
          type: 'custom:pg-editor-card',
          card: {
            type: TODO,
            entity: 'todo.maintenance',
            due_date_period: { calendar: { period: 'day', offset: 7 } },
            show_undated: true,
            display_order: 'duedate_asc',
          },
        },
      ],
    },
    {
      title: 'Garden · nothing due today (#357)',
      cards: [
        {
          type: TODO,
          entity: 'todo.garden',
          due_date_period: { calendar: { period: 'day' } },
        },
      ],
    },
  ],
};
