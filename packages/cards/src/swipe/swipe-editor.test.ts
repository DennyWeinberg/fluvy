// @vitest-environment happy-dom
import type { HaFormSchemaItem, HomeAssistant, LovelaceCardConfig } from '@fluvy/core';
import { afterEach, describe, expect, it } from 'vitest';
import { cardsDefined } from '../index.js';
import {
  cardForm,
  drawEditor,
  listTitles,
  nextConfig,
  shownFields,
  shownNames,
} from '../shared/fixtures/editor.js';
import { visibleFields } from '../shared/form.js';
import type { FluvyRowsEditor } from '../shared/rows-editor.js';
import { defaults, getConfigForm } from './swipe-editor.js';

// the Swipe card's chunk lands before its editor is asked for
await cardsDefined();

/*
 * The swipe card's editor: Fluvy's form, and its cards in Home Assistant's stack editor under it, one list (the
 * Expander's editor, whose stack editor it shares), defined here the way Home Assistant defines it.
 */

const TYPE = 'custom:fluvy-swipe-card';
const CARDS: LovelaceCardConfig[] = [
  { type: 'custom:fluvy-camera-card', entity: 'camera.driveway' },
  { type: 'custom:fluvy-camera-card', entity: 'camera.garden' },
];
const HOUSE = { language: 'en', states: {} } as unknown as HomeAssistant;

/** Home Assistant's stack editor, as the swipe card's speaks to it. */
class StackEditor extends HTMLElement {
  hass: HomeAssistant | undefined;
  lovelace: unknown;
  config: LovelaceCardConfig | undefined;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = '<ha-form></ha-form><div id="editor"></div>';
  }

  setConfig(config: LovelaceCardConfig): void {
    if (!Array.isArray(config['cards'])) throw new Error('Expected an array of cards');
    this.config = config;
  }

  change(config: Record<string, unknown>): void {
    this.dispatchEvent(
      new CustomEvent('config-changed', {
        detail: { config: { ...this.config, ...config } },
        bubbles: true,
        composed: true,
      }),
    );
  }
}

window.loadCardHelpers = () =>
  Promise.resolve({
    createCardElement: () => {
      if (!customElements.get('hui-vertical-stack-card'))
        customElements.define(
          'hui-vertical-stack-card',
          class extends HTMLElement {
            static getConfigElement(): Promise<HTMLElement> {
              if (!customElements.get('hui-stack-card-editor'))
                customElements.define('hui-stack-card-editor', StackEditor);
              return Promise.resolve(document.createElement('hui-stack-card-editor'));
            }
          },
        );
      return document.createElement('hui-vertical-stack-card');
    },
  });

const element = customElements.get('fluvy-swipe-card') as unknown as {
  getConfigElement(): Promise<HTMLElement>;
};

async function edited(
  config: Record<string, unknown>,
): Promise<{ editor: FluvyRowsEditor; stack: () => StackEditor | null }> {
  const editor = (await element.getConfigElement()) as FluvyRowsEditor & { lovelace?: unknown };
  editor.hass = HOUSE;
  editor.lovelace = { views: [] };
  await drawEditor(editor, { type: TYPE, ...config });
  await editor.updateComplete;
  return {
    editor,
    stack: () => editor.shadowRoot!.querySelector<StackEditor>('hui-stack-card-editor'),
  };
}

/** The fields the form shows for `data`, as Home Assistant's form draws them. */
const shown = (data: Record<string, unknown>): string[] =>
  shownNames(visibleFields(getConfigForm().schema as HaFormSchemaItem[], data));

afterEach(() => {
  document.body.replaceChildren();
});

describe('the swipe card’s editor', () => {
  it('edits its cards in Home Assistant’s stack editor, one list under the form, whose code field leaves', async () => {
    const { editor, stack } = await edited({ cards: CARDS });
    expect(editor.localName).toBe('fluvy-swipe-editor');
    expect(listTitles(editor)).toEqual(['Cards']);
    expect(editor.shadowRoot!.querySelector('.list .list__helper')?.textContent).toBe(
      'One a page, in this order',
    );
    expect(stack()?.config).toEqual({ type: 'vertical-stack', cards: CARDS });
    expect(stack()?.lovelace).toEqual({ views: [] });
    expect(shownNames(cardForm(editor).schema)).not.toContain('cards');
    // no head's list: it has none
    expect(editor.shadowRoot!.querySelector('.list .more')).toBeNull();
  });

  it('writes what the stack editor changes into cards', async () => {
    const { editor, stack } = await edited({ cards: CARDS, loop: true });
    const written = nextConfig(editor);
    stack()?.change({ cards: [CARDS[1]] });
    expect(await written).toEqual({ type: TYPE, loop: true, cards: [CARDS[1]] });
  });

  it('shows what turns a page only with two cards to turn between', () => {
    const turning = ['columns', 'gap', 'start', 'show_indicators', 'loop', 'remember', 'autoplay'];
    for (const name of turning) {
      expect(shown({ cards: CARDS }), name).toContain(name);
      expect(shown({ cards: CARDS.slice(0, 1) }), name).not.toContain(name);
    }
  });

  it('shows a wash, an opacity and a border on its surface alone', () => {
    for (const name of ['card_color', 'card_opacity', 'card_border']) {
      expect(shown({ cards: CARDS }), name).toContain(name);
      expect(shown({ cards: CARDS, style: 'plain' }), name).not.toContain(name);
    }
    expect(shown({ cards: CARDS, style: 'plain' })).toContain('color');
  });

  it('shows the blur of what shows through on a see-through surface alone (#213)', () => {
    expect(shown({ cards: CARDS, card_opacity: 60 })).toContain('card_blur');
    expect(shown({ cards: CARDS, card_opacity: 100 })).not.toContain('card_blur');
    expect(shown({ cards: CARDS, card_opacity: 60, style: 'plain' })).not.toContain('card_blur');
  });

  it('shows what the card does where the config says nothing', () => {
    expect(defaults({ type: TYPE }, HOUSE)).toEqual({
      style: 'card',
      columns: '1',
      gap: 40,
      show_indicators: true,
      indicators: 'dots',
      auto_height: false,
      header: 'none',
      header_position: 'top',
      header_names: false,
      loop: false,
      start: 1,
      remember: 'session',
      autoplay: 0,
    });
    expect(defaults({ type: TYPE, style: 'plain' }, HOUSE)?.['gap']).toBe(16);
  });
});

describe('its pages’ own words in the editor (#286)', () => {
  const ICONS = { cards: CARDS, indicators: 'icons' };
  /** The rows of the pages' own words over the stack editor, as their forms hold them. */
  const pageRows = (editor: FluvyRowsEditor) =>
    [
      ...editor.shadowRoot!.querySelectorAll<HTMLElement & { data: unknown }>('.page > ha-form'),
    ].map((form) => form.data);
  /** A page's row says its words, as its form says them. */
  const say = (editor: FluvyRowsEditor, at: number, value: Record<string, unknown>): void => {
    const form = editor.shadowRoot!.querySelectorAll('.page > ha-form').item(at);
    form.dispatchEvent(
      new CustomEvent('value-changed', { detail: { value }, bubbles: true, composed: true }),
    );
  };

  it('asks what its marks are only where it draws them, and its height with two cards', () => {
    expect(shown({ cards: CARDS })).toContain('indicators');
    expect(shown({ cards: CARDS, show_indicators: false })).not.toContain('indicators');
    expect(shown({ cards: CARDS.slice(0, 1) })).not.toContain('indicators');
    expect(shown({ cards: CARDS })).toContain('auto_height');
    expect(shown({ cards: CARDS.slice(0, 1) })).not.toContain('auto_height');
  });

  it('shows a row a page for its name and its icon only where its marks draw them', async () => {
    expect(pageRows((await edited({ cards: CARDS })).editor)).toEqual([]);
    const { editor } = await edited({
      ...ICONS,
      cards: [{ ...CARDS[0], page: { name: 'Drive' } }, CARDS[1]],
    });
    expect(pageRows(editor)).toEqual([{ name: 'Drive' }, {}]);
  });

  it('writes a page’s words on its card, and takes them off with its last word', async () => {
    const { editor } = await edited(ICONS);
    let written = nextConfig(editor);
    say(editor, 1, { name: 'Garden', icon: 'mdi:flower' });
    expect((await written)['cards']).toEqual([
      CARDS[0],
      { ...CARDS[1], page: { name: 'Garden', icon: 'mdi:flower' } },
    ]);
    written = nextConfig(editor);
    say(editor, 1, { name: '' });
    expect((await written)['cards']).toEqual(CARDS);
  });

  it('never hands `page` to the stack editor, and keeps it on each card through the stack editor’s changes', async () => {
    const lounge = { ...CARDS[0], page: { name: 'Lounge' } } as LovelaceCardConfig;
    const { editor, stack } = await edited({ ...ICONS, cards: [lounge, CARDS[1]] });
    const handed = stack()?.config?.['cards'] as LovelaceCardConfig[];
    expect(handed).toEqual(CARDS);
    // its card edited in its tab: a new object where the one it was edited from stood
    let written = nextConfig(editor);
    stack()?.change({ cards: [{ ...handed[0], entity: 'camera.porch' }, handed[1]] });
    expect((await written)['cards']).toEqual([{ ...lounge, entity: 'camera.porch' }, CARDS[1]]);
    // moved: the same object at its new place
    const again = stack()?.config?.['cards'] as LovelaceCardConfig[];
    written = nextConfig(editor);
    stack()?.change({ cards: [again[1], again[0]] });
    expect((await written)['cards']).toEqual([CARDS[1], { ...lounge, entity: 'camera.porch' }]);
    // a card added has none of its own
    const moved = stack()?.config?.['cards'] as LovelaceCardConfig[];
    written = nextConfig(editor);
    stack()?.change({ cards: [...moved, { type: 'custom:fluvy-clock-card' }] });
    expect((await written)['cards']).toEqual([
      CARDS[1],
      { ...lounge, entity: 'camera.porch' },
      { type: 'custom:fluvy-clock-card' },
    ]);
  });
});

describe('its header in the editor (#291)', () => {
  const CHIPS = { cards: CARDS, header: 'chips' };
  /** The helper under each page's id, as its row's form says it. */
  const idHelpers = (editor: FluvyRowsEditor) =>
    [
      ...editor.shadowRoot!.querySelectorAll<
        HTMLElement & { computeHelper: (schema: { name: string }) => string | undefined }
      >('.page > ha-form'),
    ].map((form) => form.computeHelper({ name: 'id' }));

  it('asks for its header with two pages, where it stands and its names only with one, and a card of the person’s in its code field', () => {
    expect(shown({ cards: CARDS })).toContain('header');
    expect(shown({ cards: CARDS.slice(0, 1) })).not.toContain('header');
    expect(shown({ cards: CARDS })).not.toContain('header_position');
    expect(shown({ cards: CARDS })).not.toContain('header_names');
    expect(shown(CHIPS)).toEqual(expect.arrayContaining(['header_position', 'header_names']));
    expect(shown({ cards: CARDS, header: 'none' })).not.toContain('header_position');
    const own = { cards: CARDS, header: { type: 'custom:fluvy-chips-card' } };
    expect(shown(own)).toEqual(expect.arrayContaining(['header', 'header_position']));
    expect(shown(own)).not.toContain('header_names');
    const field = shownFields(
      visibleFields(getConfigForm().schema as HaFormSchemaItem[], own),
    ).find((one) => one.name === 'header');
    expect(field?.selector).toEqual({ object: {} });
  });

  it('takes the header out of the config where None is chosen, as before one was', async () => {
    const { editor } = await edited({ ...CHIPS, header_position: 'bottom' });
    const written = nextConfig(editor);
    cardForm(editor).change('header', 'none');
    const config = await written;
    expect(config).not.toHaveProperty('header');
    expect(config).toMatchObject({ cards: CARDS, header_position: 'bottom' });
  });

  it('shows each page’s id under its name and its icon, with the action another card turns to it with', async () => {
    const { editor } = await edited({
      ...CHIPS,
      cards: [{ ...CARDS[0], page: { id: 'drive' } }, CARDS[1]],
    });
    expect(idHelpers(editor)).toEqual([
      'Another card opens this page with this action in its YAML: tap_action: {action: fire-dom-event, fluvy_swipe: {page: drive}}',
      'Another card opens this page with this action in its YAML: tap_action: {action: fire-dom-event, fluvy_swipe: {page: 2}}',
    ]);
  });
});
