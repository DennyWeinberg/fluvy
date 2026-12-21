import { readDevice } from '@fluvy/core';
import { css, unsafeCSS, type CSSResult } from 'lit';

/**
 * The screen's inset on one side, as a term of a `calc()`, `max()` or `min()`: the one the Companion app hands Home
 * Assistant (`--safe-area-inset-*`), else the browser's, in the pixels of what is drawn at the size the variable `zoom`
 * names (a view's or a card's: the inset is the screen's, whatever the size).
 */
export const screenInset = (side: 'top' | 'right' | 'bottom' | 'left', zoom: string): CSSResult =>
  unsafeCSS(`var(--safe-area-inset-${side}, env(safe-area-inset-${side}, 0px)) / var(${zoom}, 1)`);

/** On a sheet's host: this device opens a phone's sheets across the whole screen (#304). */
export const FULL_WIDTH = 'full-width';

/**
 * Opens a sheet's dialog, the one way every sheet of ours opens: the host says first how wide this device opens a
 * phone's sheets (Preferences › This device, #304), read as it opens.
 */
export function openSheet(host: Element, dialog: HTMLDialogElement): void {
  host.toggleAttribute(FULL_WIDTH, readDevice().sheets === 'full');
  dialog.showModal();
}

/**
 * A modal bottom sheet's dialog, the frame every sheet of ours draws in (a light's details, the alerts', the cameras',
 * an item's, a schedule's, a day's heating, the room lights' colours, the robot's drive, the keypad, the Energy
 * period's): the whole screen under a scrim of the darkest neutral at 48 %, which fades in as the sheet (`.fv-sheet`,
 * 392 at most) rises from its foot, and out as it goes down again (`is-leaving`). The scrim fades by its colour and
 * the sheet by itself: a dialog that fades whole would cut a see-through sheet off from the page it blurs (#289). A
 * finger on the scrim moves nothing under it; one on the sheet scrolls the sheet alone. On a phone held upright (a
 * screen under 600 wide) a device that asks for it (`openSheet`) has the sheet across the whole screen: its top
 * corners round, its sides flush with the screen's, its foot clear of the system's bar as ever; a wide screen's dialog
 * (`wide`, a details sheet's) keeps its size. A sheet drawn in the flow (the playground's) has no dialog, and none of
 * this.
 */
export const sheetDialog = css`
  dialog {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    flex-direction: column;
    justify-content: flex-end;
    align-items: center;
    /* Focus must not scroll the frame towards a control still sliding into view (#361).
       Older engines keep the hidden fallback. Long content scrolls inside .fv-sheet. */
    overflow: hidden;
    overflow: clip;
    padding: 0;
    border: 0;
    background: color-mix(in srgb, var(--fluvy-neutral-05) 48%, transparent);
    color: inherit;
    touch-action: none;
    overscroll-behavior: contain;
    animation: fv-scrim-in 240ms var(--fv-ease) both;
  }
  dialog[open] {
    display: flex;
  }
  dialog::backdrop {
    background: none;
  }
  @keyframes fv-scrim-in {
    from {
      background-color: transparent;
    }
  }
  @keyframes fv-scrim-out {
    to {
      background-color: transparent;
    }
  }
  @keyframes fv-sheet-up {
    from {
      transform: translateY(100%);
    }
    to {
      transform: none;
    }
  }
  @keyframes fv-sheet-down {
    to {
      transform: translateY(100%);
    }
  }
  @keyframes fv-sheet-out {
    to {
      opacity: 0;
    }
  }
  /* the sheet scrolls inside the dialog, which is the viewport */
  dialog .fv-sheet {
    max-width: 392px;
    overflow-y: auto;
    touch-action: pan-y;
    overscroll-behavior: contain;
    animation:
      fv-sheet-up 320ms var(--fv-ease-out) both,
      fv-fade 240ms var(--fv-ease) both;
  }
  dialog.is-leaving {
    animation: fv-scrim-out 200ms var(--fv-ease) both;
  }
  dialog.is-leaving .fv-sheet {
    animation:
      fv-sheet-down 200ms var(--fv-ease) both,
      fv-sheet-out 200ms var(--fv-ease) both;
  }
  .fv-sheet {
    position: relative;
    width: 100%;
  }
  @media (max-width: 599px) {
    :host([full-width]:not([wide])) dialog .fv-sheet {
      max-width: none;
    }
  }
`;

/**
 * Where a modal bottom sheet stands on a phone (#190), the one rule every sheet of ours shares (a light's details,
 * the alerts', the cameras', an item's, a schedule's, the room lights' colours, the robot's drive, the keypad, the
 * Energy period's, Customise's options): its foot clears the system's bar — the inset the Companion app hands Home
 * Assistant (`--safe-area-inset-bottom`), else the browser's — and a tall one stops short of the top by 24, or by the
 * status bar and the notch where they take more, so there is always scrim to tap and its body scrolls. The insets
 * are the screen's pixels: a sheet drawn larger (`--fv-zoom`, the size of the view or of the card that opened it)
 * takes them in its own.
 *
 * And what every sheet is made of where the house makes Home Assistant's dialogs see-through (#289): the look on the
 * page's root says how opaque they are (`--fv-dialog-glass`, never under 75 %) and how what shows through is blurred
 * (`--fv-dialog-blur`, none on a device that draws Lite), and the sheet takes its own colour at that opacity; while it
 * is see-through (a style query on that opacity), its secondary and disabled words go towards its main ink as a
 * see-through card's quiet inks go (`ui/styles/glass.css`), taken from the colours the sheet stands in. Said nothing, it
 * is its colour whole, as before; a browser that blurs nothing or mixes no colours keeps it solid.
 */
export const sheetInsets = css`
  dialog .fv-sheet {
    max-height: calc(100% - max(24px, ${screenInset('top', '--fv-zoom')}));
    padding-bottom: max(16px, ${screenInset('bottom', '--fv-zoom')});
  }
  @supports ((backdrop-filter: none) or (-webkit-backdrop-filter: none)) and
    (color: color-mix(in srgb, red, red)) {
    .fv-sheet {
      background: color-mix(in srgb, var(--fluvy-card) var(--fv-dialog-glass, 100%), transparent);
      -webkit-backdrop-filter: var(--fv-dialog-blur, none);
      backdrop-filter: var(--fv-dialog-blur, none);
    }
    @container style(--fv-dialog-glass) {
      .fv-sheet {
        --fv-sheet-quiet: clamp(0%, var(--fv-dialog-glass) * 2 - 100%, 100%);
        --fv-sheet-secondary: var(--fluvy-text-secondary);
        --fv-sheet-disabled: var(--fluvy-text-disabled);
      }
      .fv-sheet > * {
        --fluvy-text-secondary: color-mix(
          in srgb,
          var(--fv-sheet-secondary) var(--fv-sheet-quiet),
          var(--fluvy-text)
        );
        --fluvy-text-disabled: color-mix(
          in srgb,
          var(--fv-sheet-disabled) var(--fv-sheet-quiet),
          var(--fluvy-text)
        );
      }
    }
  }
`;
