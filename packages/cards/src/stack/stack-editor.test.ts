// @vitest-environment happy-dom
import type { HaFormSchemaItem, HomeAssistant, LovelaceCardConfig } from '@fluvy/core';
import { afterEach, describe, expect, it } from 'vitest';
import { cardsDefined } from '../index.js';
import {
  cardForm,
  drawEditor,
  listTitles,
  nextConfig,
  shownNames,
} from '../shared/fixtures/editor.js';
import { visibleFields } from '../shared/form.js';
import type { FluvyRowsEditor } from '../shared/rows-editor.js';
import { defaults, getConfigForm } from './stack-editor.js';

// the Stack card's chunk lands before its editor is asked for
await cardsDefined();

/*
 * The stack card's editor: Fluvy's form, and its cards in Home Assistant's stack editor under it, one list (the
 * Expander's editor, whose stack editor it shares), defined here the way Home Assistant defines it.
 */

const TYPE = 'custom:fluvy-stack-card';
const CARDS: LovelaceCardConfig[] = [
  { type: 'custom:fluvy-lock-card', entity: 'lock.gate' },
  { type: 'custom:fluvy-lock-card', entity: 'lock.terrace' },
];
const HOUSE = { language: 'en', states: {} } as unknown as HomeAssistant;

/** Home Assistant's stack editor, as the stack card's speaks to it. */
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

const element = customElements.get('fluvy-stack-card') as unknown as {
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

describe('the stack card’s editor', () => {
  it('edits its cards in Home Assistant’s stack editor, one list under the form, whose code field leaves', async () => {
    const { editor, stack } = await edited({ cards: CARDS });
    expect(editor.localName).toBe('fluvy-stack-editor');
    expect(listTitles(editor)).toEqual(['Cards']);
    expect(stack()?.config).toEqual({ type: 'vertical-stack', cards: CARDS });
    expect(stack()?.lovelace).toEqual({ views: [] });
    expect(shownNames(cardForm(editor).schema)).not.toContain('cards');
    // no head's list: it has none
    expect(editor.shadowRoot!.querySelector('.list .more')).toBeNull();
  });

  it('writes what the stack editor changes into cards', async () => {
    const { editor, stack } = await edited({ cards: CARDS, divider: true });
    const written = nextConfig(editor);
    stack()?.change({ cards: [CARDS[1]] });
    expect(await written).toEqual({ type: TYPE, divider: true, cards: [CARDS[1]] });
  });

  it('shows the shares of a row and its least width only for a row of two cards at least', () => {
    for (const name of ['weights', 'wrap']) {
      expect(shown({ cards: CARDS, direction: 'row' }), name).toContain(name);
      expect(shown({ cards: CARDS }), name).not.toContain(name);
      expect(shown({ cards: CARDS.slice(0, 1), direction: 'row' }), name).not.toContain(name);
    }
  });

  it('shows the hairline, the room between cards and what a surface wears on its surface alone', () => {
    for (const name of ['divider', 'gap', 'card_color', 'card_opacity']) {
      expect(shown({ cards: CARDS }), name).toContain(name);
      expect(shown({ cards: CARDS, keep_cards: true }), name).not.toContain(name);
    }
    // joined, the hairlines of the block are its own, and so is its colour as named
    for (const name of ['card_border', 'exact_colors', 'color'])
      expect(shown({ cards: CARDS, keep_cards: true }), name).toContain(name);
    expect(shown({ cards: CARDS, card_opacity: 60 })).toContain('card_blur');
    expect(shown({ cards: CARDS, card_opacity: 60, keep_cards: true })).not.toContain('card_blur');
  });

  it('shows what a head is made of, and what it answers, once it has a title', () => {
    for (const name of ['icon', 'subtitle', 'show_icon', 'tone', 'tap_action']) {
      expect(shown({ cards: CARDS, title: 'Doors' }), name).toContain(name);
      expect(shown({ cards: CARDS }), name).not.toContain(name);
    }
  });

  it('shows what the card does where the config says nothing', () => {
    expect(defaults({ type: TYPE }, HOUSE)).toEqual({
      direction: 'column',
      wrap: 148,
      divider: false,
      keep_cards: false,
      gap: 16,
    });
    expect(defaults({ type: TYPE, divider: true }, HOUSE)).toMatchObject({ gap: 40 });
  });
});
