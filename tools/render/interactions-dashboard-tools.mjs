#!/usr/bin/env node
/** Optional dashboard controls, including dashboards with no sidebar and switching between configurations. */
import { startSuite, settle } from './lib/suite.mjs';
const suite = await startSuite();
const { check } = suite;
for (const width of [320, 768, 1200]) {
  const page = await suite.page('dashboard=sidebar&width=328&at=2026-09-17T19:50:00Z', {
    viewport: { width, height: 760 },
    reducedMotion: 'reduce',
  });
  const host = page.locator('fluvy-dashboard-tools');
  const bar = host.locator('header');
  const dialog = host.locator('dialog');
  const badge = host.locator('fluvy-badge button');
  const layout = () =>
    page.evaluate(() => {
      const row = document.querySelector('hui-root').shadowRoot.querySelector('#view');
      const view = row.lastElementChild.getBoundingClientRect();
      return [view.x, view.y, view.width].map(Math.round);
    });
  const original = await layout();
  check(
    `no dashboard tools or imported dialog on an existing dashboard at ${width}`,
    (await host.count()) === 0 &&
      (await page.evaluate(() => !window.customElements.get('fluvy-dashboard-tools'))),
  );
  await page.evaluate(() => {
    const root = document.querySelector('hui-root');
    Object.assign(root.lovelace.config, {
      fluvy_header: {
        title: 'Home',
        badges: [
          {
            name: 'Living room',
            icon: 'fluvy:home',
            tap_action: { action: 'fire-dom-event', fluvy_popup: { id: 'room' } },
          },
        ],
      },
      fluvy_popups: [
        {
          id: 'room',
          title: 'Living room',
          width: 580,
          cards: [{ type: 'custom:fluvy-light-card', entity: 'light.ceiling' }],
        },
      ],
    });
    root.requestUpdate();
  });
  await bar.waitFor();
  await settle(page, 250);
  const added = await layout();
  const rect = await bar.boundingBox();
  check(
    `the header reserves just its height at ${width}`,
    Math.abs(added[1] - original[1] - rect.height) < 2 &&
      original[2] === added[2] &&
      rect.x >= 0 &&
      rect.x + rect.width <= width + 1,
    JSON.stringify({ rect, original, added }),
  );
  const request = async (id, action) =>
    page.evaluate(
      ({ id, action }) =>
        window.dispatchEvent(
          new CustomEvent('ll-custom', { detail: { fluvy_popup: { id, action } } }),
        ),
      { id, action },
    );
  await request('not-configured', 'open');
  check('unrecognised popup names do nothing', (await dialog.count()) === 0);
  await badge.focus();
  await page.keyboard.press('Enter');
  await dialog.waitFor();
  await host.locator('fluvy-light-card').waitFor();
  const box = await dialog.boundingBox();
  check(
    `a badge opens a local popup at ${width}`,
    box.width === Math.min(width, 580) && (width > 600 || Math.abs(box.y + box.height - 760) < 1),
    JSON.stringify(box),
  );
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  check(
    'focus returns to the badge, and the card is removed',
    (await badge.evaluate((b) => b.matches(':focus'))) &&
      (await host.locator('fluvy-light-card').count()) === 0,
  );
  await request('room', 'toggle');
  await dialog.waitFor();
  await page.mouse.click(2, 2);
  await dialog.waitFor({ state: 'detached' });
  await page.evaluate(() => {
    const root = document.querySelector('hui-root');
    delete root.lovelace.config.fluvy_header;
    root.lovelace.config.fluvy_popups[0].close_after = 1;
    root.requestUpdate();
  });
  await bar.waitFor({ state: 'detached' });
  await settle(page, 150);
  check(
    'popup definitions alone preserve the view',
    JSON.stringify(await layout()) === JSON.stringify(original),
  );
  await request('room', 'open');
  await dialog.waitFor();
  await dialog.waitFor({ state: 'detached', timeout: 4500 });
  await page.evaluate(() => {
    const root = document.querySelector('hui-root');
    delete root.lovelace.config.fluvy_popups;
    root.requestUpdate();
  });
  await host.waitFor({ state: 'detached' });
  check(
    'removing the keys restores the original layout',
    JSON.stringify(await layout()) === JSON.stringify(original),
  );
  await page.close();
}
await suite.finish();
