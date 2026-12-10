// the preview shows the real cards: the catalogue is defined first (in the build it already is)
import '../index.js';
import { pagesWords } from '@fluvy/core';
import { FluvyPanel } from './panel.js';

/**
 * Fluvy's settings panel as Home Assistant's custom panel names it (`panel_custom`: `fluvy-panel`), defined once its
 * words are here (the pages' part of the language, fetched beside this file: `loadPanel`), so its first frame says
 * them: Home Assistant's element upgrades in place then.
 */
void pagesWords().then(() => {
  if (!customElements.get('fluvy-panel')) customElements.define('fluvy-panel', FluvyPanel);
});

export { FluvyPanel };
