#!/usr/bin/env node
/**
 * The Rooms card (#225) on the playground's `rooms-card` sheet (real cards, simulated hass). Exit code 1 on any
 * failure.
 *   PLAYGROUND=http://127.0.0.1:5183/ node interactions-rooms-card.mjs
 * What it proves: the house's six rooms stand in its order, each with its readings and its rounds; a finger on a room
 * opens its page on the house's Rooms dashboard, and on the head every room; a tap on a room's lights' round switches
 * them all off in one call, drawn off at once, the page staying where it is, and its thermostat's opens its details; a
 * hold on a room that names none is its tap. A tile opens its room as its row does, its round its own. Out of
 * reach, an area the house no longer has is no button, and an unplugged lamp's round takes no tap. A room's robot
 * (#322) cleans that room at a tap, each floor's its own, lit while it cleans, its hold opening it. Folded (#323), the
 * rest of the rooms open in place behind "3 more" and fold again.
 */
import { calls, frame, moreInfo, reset, settle, startSuite } from './lib/suite.mjs';

const suite = await startSuite();
const { check } = suite;

const said = (list) =>
  list.map(
    (call) => `${call.s} ${[call.t?.entity_id ?? call.d?.entity_id ?? ''].flat().join('+')}`,
  );
/** A finger on a part: a tap, or held for 700 ms; at its centre, on whatever the browser hit-tests there. */
const press = async (page, locator, hold = false) => {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(hold ? 700 : 40);
  await page.mouse.up();
  await settle(page, 300);
};
/** Where the page is, and back to where it was. */
const here = (page) => page.evaluate(() => window.location.pathname);
const home = (page) => page.evaluate(() => window.history.replaceState(null, '', '/'));

const page = await suite.sheet('rooms-card');

/* ---------- the house ---------- */
const house = frame(page, 'The house').locator('fluvy-rooms-card');
const rows = house.locator('.fv-row');
check(
  'the house’s six rooms, in its order, each with its temperature and humidity',
  (await rows.locator('.fv-row__title').allTextContents()).join() ===
    'Kitchen,Living room,Office,Bathroom,Bedroom,Kids room' &&
    ((await rows.first().locator('.fv-row__sub').textContent()) ?? '').trim() === '20.7° · 57 %',
  (await rows.locator('.fv-row__title').allTextContents()).join(),
);
check(
  'its head says how many rooms and their average temperature',
  ((await house.locator('.fv-card__sub').textContent()) ?? '').trim() === '6 rooms · 20.9° average',
);

const living = rows.nth(1);
await home(page);
await press(page, living.locator('.fv-row__title'));
check(
  'a finger on the living room opens its page on the Rooms dashboard',
  (await here(page)) === '/fluvy-rooms/room-rs_living',
  await here(page),
);
await home(page);
await press(page, house.locator('.fv-head__open'));
check(
  'the head’s chevron opens every room',
  (await here(page)) === '/fluvy-rooms',
  await here(page),
);

await home(page);
await reset(page);
const lights = living.locator('.lt-bulb').first();
await press(page, lights);
check(
  'a tap on the living room’s lights switches them all off in one call, drawn off at once, the page staying',
  said(await calls(page)).join() ===
    'light.turn_off light.rs_living_ceiling+light.rs_living_floor' &&
    !(await lights.evaluate((round) => round.classList.contains('is-on'))) &&
    (await here(page)) === '/',
  said(await calls(page)).join(),
);
await reset(page);
await press(page, living.locator('.lt-bulb').nth(1));
check(
  'its thermostat’s round opens its details, switching nothing',
  JSON.stringify(await moreInfo(page)) === '["climate.rs_living"]' &&
    (await calls(page)).length === 0 &&
    (await here(page)) === '/',
  JSON.stringify(await moreInfo(page)),
);
await reset(page);
await press(page, rows.nth(2).locator('.fv-row__title'), true);
check(
  'a hold on a room that names none is its tap, as Home Assistant’s: it opens, opening no details',
  (await moreInfo(page)).length === 0 &&
    (await calls(page)).length === 0 &&
    (await here(page)) === '/fluvy-rooms/room-rs_office',
  await here(page),
);
await home(page);

/* ---------- active icons and a custom destination (#379, #367) ---------- */
const icons = frame(page, 'Active icons').locator('fluvy-rooms-card');
const office = icons.locator('.fv-row').last();
check(
  'the open blind leaves its room at rest while its own button stays lit',
  (await office.locator(':scope > .fv-ico--neutral').count()) === 1 &&
    (await office
      .locator('.lt-bulb')
      .last()
      .evaluate((round) => round.classList.contains('is-on'))),
);
await press(page, icons.locator('.fv-head__open'));
check(
  'the header arrow opens its custom destination',
  (await here(page)) === '/fluvy-rooms/floor-rs_ground',
  await here(page),
);
await home(page);

/* ---------- tiles ---------- */
const tiles = frame(page, 'The house · tiles').locator('fluvy-rooms-card .rs-tile');
await home(page);
await reset(page);
await press(page, tiles.first().locator('.lt-bulb').first());
check(
  'a tile’s round is its own: the kitchen’s spots go off, the page staying',
  said(await calls(page)).join() === 'light.turn_off light.rs_kitchen_spots' &&
    (await here(page)) === '/',
  said(await calls(page)).join(),
);
await press(page, tiles.first().locator('.rs-tile__name'));
check(
  'a finger on a tile opens its room',
  (await here(page)) === '/fluvy-rooms/room-rs_kitchen',
  await here(page),
);
await home(page);

/* ---------- out of reach ---------- */
const reach = frame(page, 'Out of reach').locator('fluvy-rooms-card .fv-row');
await reset(page);
await press(page, reach.nth(1).locator('.fv-row__title'));
check(
  'an area the house no longer has is no button',
  (await reach.nth(1).getAttribute('role')) === null && (await here(page)) === '/',
);
const unplugged = reach.first().locator('.lt-bulb').first();
await press(page, unplugged);
check(
  'an unplugged lamp’s round is the dashed ring and takes no tap',
  (await unplugged.getAttribute('aria-disabled')) === 'true' && (await calls(page)).length === 0,
);

/* ---------- the robot that cleans a room (#322) ---------- */
const cleaning = frame(page, 'Cleaning').locator('fluvy-rooms-card .fv-row');
await home(page);
await reset(page);
const robot = (row) => cleaning.nth(row).locator('.lt-bulb[aria-label="Vacuum"]');
await press(page, robot(1));
await press(page, robot(3));
check(
  'a tap on a room’s robot sends it to clean that room, the floor’s own upstairs, the page staying',
  JSON.stringify(
    (await calls(page)).map(({ s, d, t }) => [s, d?.cleaning_area_id, t?.entity_id]),
  ) ===
    JSON.stringify([
      ['vacuum.clean_area', ['rs_kitchen'], 'vacuum.rs_downstairs'],
      ['vacuum.clean_area', ['rs_bedroom'], 'vacuum.rs_upstairs'],
    ]) && (await here(page)) === '/',
  JSON.stringify(await calls(page)),
);
check(
  'it is lit while it cleans: downstairs’ is at it, upstairs’ docked',
  (await robot(0).evaluate((round) => round.classList.contains('is-on'))) &&
    !(await robot(3).evaluate((round) => round.classList.contains('is-on'))),
);
await reset(page);
await press(page, robot(0), true);
check(
  'a hold on it opens the robot',
  JSON.stringify(await moreInfo(page)) === '["vacuum.rs_downstairs"]' &&
    (await calls(page)).length === 0,
  JSON.stringify(await moreInfo(page)),
);

/* ---------- folded (#323) ---------- */
const folded = frame(page, 'Folded').locator('fluvy-rooms-card');
const titles = () =>
  folded
    .locator('.rs-rows > .fv-row')
    .evaluateAll((rows) =>
      rows.map((row) => row.querySelector('.fv-row__title')?.textContent?.trim()),
    );
check(
  'three rooms, the rest behind “3 more”, the head counting all six',
  (await titles()).join() === 'Kitchen,Living room,Office,3 more' &&
    ((await folded.locator('.fv-card__sub').textContent()) ?? '').trim() ===
      '6 rooms · 20.9° average',
  (await titles()).join(),
);
await press(page, folded.locator('.rs-rows > .fv-row').last());
check(
  'a finger on “3 more” opens them in place, “Show less” at their foot, the page staying',
  (await titles()).join() === 'Kitchen,Living room,Office,Bathroom,Bedroom,Kids room,Show less' &&
    (await here(page)) === '/',
  (await titles()).join(),
);
await press(page, folded.locator('.rs-rows > .fv-row').last());
check('“Show less” folds them again', (await titles()).length === 4, (await titles()).join());

await page.close();
await suite.finish();
