#!/usr/bin/env node
/**
 * The People card's compact row (#351) on the playground's `people-compact` sheet, in a real Chromium. Exit code 1 on
 * any failure.
 *   PLAYGROUND=http://127.0.0.1:5183/ node interactions-people.mjs
 * What it proves: everyone stands across the card in one row where it holds them (the sketch's seven at a 412 phone),
 * in even rows laid out alike where it does not (four and three at a 360 phone, five and five, three and two in a
 * narrow card), never scrolled or squeezed, each face a finger's 44; the head goes where asked and stays where not,
 * the map's round with it; a phone's battery is a badge, low in the warning ink, quiet where it says nothing, its
 * charge read with the person; a face opens its person's details on a tap, a hold and a key, and a person's own tap
 * goes where it says; the grid and the rows give their head away too.
 */
import { frame, moreInfo, reset, settle, startSuite } from './lib/suite.mjs';

const suite = await startSuite();
const { check } = suite;

const card = (page, title, n = 0) => frame(page, title).locator('fluvy-people-card').nth(n);

/** A card's faces as they stand: each one's box against the card's, its name, its state and what is read of it. */
const faces = (c) =>
  c.evaluate((el) => {
    const at = el.getBoundingClientRect();
    return [...el.shadowRoot.querySelectorAll('.pc-faces > .am-person')].map((face) => {
      const box = face.getBoundingClientRect();
      return {
        x: Math.round(box.left - at.left),
        y: Math.round(box.top - at.top),
        w: box.width,
        h: box.height,
        name: face.querySelector('.am-person__name')?.textContent.trim(),
        state: face.querySelector('.am-person__state')?.textContent.trim(),
        badge: face.querySelector('.pc-badge')?.className.replace(/\s+/g, ' ').trim() ?? null,
        low: face.querySelector('.pc-badge .fv-battery')?.classList.contains('is-low') ?? false,
        label: face.getAttribute('aria-label'),
      };
    });
  });

/** The faces in each row, by their tops. */
const rows = (list) => {
  const tops = [...new Set(list.map((face) => face.y))];
  return tops.map((top) => list.filter((face) => face.y === top));
};

/** What scrolls or spills: the card's own sideways overflow, and a face past the card's content box. */
const spills = (c) =>
  c.evaluate((el) => {
    const article = el.shadowRoot.querySelector('article');
    const box = article.getBoundingClientRect();
    const cs = getComputedStyle(article);
    const inner = box.right - parseFloat(cs.paddingRight);
    return {
      scrolls: article.scrollWidth > article.clientWidth + 0.5,
      past: [...el.shadowRoot.querySelectorAll('.pc-faces > .am-person')].some(
        (face) => face.getBoundingClientRect().right > inner + 0.5,
      ),
    };
  });

const head = (c) =>
  c.evaluate((el) => ({
    head: el.shadowRoot.querySelector('.fv-card__head') !== null,
    said: el.shadowRoot.querySelector('h3.fv-sr')?.textContent.trim() ?? null,
    round: el.shadowRoot.querySelector('.fv-round') !== null,
  }));

/* ---------- the row: one where it holds everyone, even rows where it does not ---------- */
{
  const page = await suite.sheet('people-compact', { width: 412 });
  const seven = card(page, 'People · compact, the sketch’s seven at a 412 phone (#351)');
  const one = await faces(seven);
  check(
    'compact: the sketch’s seven stand in one row across a 412 phone, each a finger’s 44, never scrolled',
    one.length === 7 &&
      rows(one).length === 1 &&
      one.every((face) => face.w >= 44 && face.h >= 44) &&
      !Object.values(await spills(seven)).some(Boolean),
    JSON.stringify({ one, spills: await spills(seven) }),
  );
  const gaps = one.slice(1).map((face, i) => +(face.x - one[i].x).toFixed(1));
  check(
    'compact: their faces are spaced evenly across the row',
    Math.max(...gaps) - Math.min(...gaps) <= 1,
    gaps.join(' / '),
  );
  check(
    'compact: each says where they are, whole, a line of their own in its place; the head gone, its title read',
    JSON.stringify(one.map((face) => face.state)) ===
      JSON.stringify(['Home', 'Home', 'School', 'Moving', 'Driving', 'Away', '—']) &&
      JSON.stringify(await head(seven)) ===
        JSON.stringify({ head: false, said: 'Who is home', round: false }),
    JSON.stringify({ states: one.map((face) => face.state), head: await head(seven) }),
  );
  check(
    'compact: a phone’s charge is a badge, low in the warning ink, quiet where the phone says nothing, read aloud',
    one[0].badge === 'pc-badge' &&
      one[1].low &&
      !one[0].low &&
      one[4].badge === 'pc-badge is-unread' &&
      one[2].badge === null &&
      one[0].label === 'Marta · Home · Battery 82 %' &&
      one[3].label === 'Inés · Away · Moving · Battery 64 %',
    JSON.stringify(one.map(({ badge, low, label }) => ({ badge, low, label }))),
  );
  const ten = rows(await faces(card(page, 'People · compact, ten at a 412 phone')));
  check(
    'compact: ten at 412 are two rows of five, the second laid out as the first',
    ten.length === 2 &&
      ten.every((row) => row.length === 5) &&
      ten[1].every((face, i) => face.x === ten[0][i].x),
    JSON.stringify(ten.map((row) => row.map((face) => face.x))),
  );
  const shown = await head(card(page, 'People · compact with its head at a 412 phone'));
  check(
    'compact: the head stays unless it is taken away, the map’s round in it',
    shown.head && shown.round,
    JSON.stringify(shown),
  );
  await page.close();
}

{
  const page = await suite.sheet('people-compact');
  const two = rows(await faces(card(page, 'People · compact at a 360 phone')));
  check(
    'compact: at a 360 phone’s column the seven are four and three, the short row from the first column',
    two.length === 2 &&
      two[0].length === 4 &&
      two[1].length === 3 &&
      two[1].every((face, i) => face.x === two[0][i].x),
    JSON.stringify(two.map((row) => row.map((face) => face.x))),
  );
  const narrow = card(page, 'People · compact in a narrow card · 211');
  const three = rows(await faces(narrow));
  check(
    'compact: a narrow card’s five are three and two, never scrolled',
    three.length === 2 &&
      three[0].length === 3 &&
      three[1].length === 2 &&
      !Object.values(await spills(narrow)).some(Boolean),
    JSON.stringify(three.map((row) => row.map((face) => face.x))),
  );
  const out = await faces(card(page, 'People · compact, someone out of reach'));
  check(
    'compact: someone out of reach says so on their quiet face',
    out[2].state === 'Unavailable' && out[2].label === 'Guest · Unavailable',
    JSON.stringify(out.map(({ state, label }) => ({ state, label }))),
  );
  const own = await faces(card(page, 'People · compact, each their own'));
  const times = await card(page, 'People · compact, each their own').evaluate((el) =>
    [...el.shadowRoot.querySelectorAll('.pc-time')].map((time) => time.textContent.trim()),
  );
  check(
    'compact: each their own name, and how long each has been as they are where it is asked',
    own[2].name === 'Jan' &&
      JSON.stringify(times) === JSON.stringify(['2 h', '47 min', '4 h', '5 h', '1 d']),
    JSON.stringify({ names: own.map((face) => face.name), times }),
  );

  /* a face's tap, hold and key open its person's details */
  const row = card(page, 'People · compact at a 360 phone').locator('.pc-faces > .am-person');
  await reset(page);
  await row.nth(1).click();
  await settle(page, 300);
  check(
    'compact: a tap on a face opens its person’s details',
    (await moreInfo(page)).join() === 'person.pc_pau',
  );
  await reset(page);
  const box = await row.nth(2).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  await settle(page, 300);
  check(
    'compact: a hold opens the details once, never also as a tap',
    (await moreInfo(page)).join() === 'person.pc_ona',
  );
  await reset(page);
  await row.nth(0).focus();
  await page.keyboard.press('Enter');
  await settle(page, 300);
  check(
    'compact: a face is a key’s button too',
    (await moreInfo(page)).join() === 'person.pc_marta',
  );

  /* the grid and the rows without their head */
  const bare = await Promise.all(
    [0, 1].map((n) => head(card(page, 'People · grid and rows without their head', n))),
  );
  check(
    'the grid and the rows take their head away too, the map’s round with it, the title read',
    bare.every((one) => !one.head && !one.round && one.said === 'Who is home'),
    JSON.stringify(bare),
  );
  await page.close();
}

await suite.finish();
