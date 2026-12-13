import { refitsPending } from '@fluvy/cards/fonts';

/**
 * When a page is at rest, said by the page to the tools that read it (the measurer, the suites, heights) in place of a
 * fixed time they waited: its faces loaded, every card measured again on them (their safety net, 1.2 s after the first
 * card came in, included: `refitsPending`) and every moment the page took on to reach the state its address asks for
 * done (`underWay`, `later`). `fluvyResting()` says whether it is now, `fluvyAtRest()` waits for it (main.ts).
 */

/** The moments under way (`underWay`), not done yet. */
let moments = 0;

/** A moment under way to reach the state the address asks for (a wall coming up): the page rests once it has settled. */
export function underWay(moment: Promise<unknown>): void {
  moments += 1;
  void moment.finally(() => (moments -= 1));
}

/** A moment `ms` from now (a panel's list unfolded, a collection that lands late), under way from now (`underWay`). */
export function later(ms: number, moment: () => unknown): void {
  underWay(new Promise((resolve) => setTimeout(resolve, ms)).then(moment));
}

/** Whether the page is at rest now: its faces loaded, no card still to measure again on them, no moment under way. */
export const resting = (): boolean =>
  document.fonts.status === 'loaded' && refitsPending() === 0 && moments === 0;

/**
 * The first frame the page is at rest (true), or false once `within` ms have passed without it: a page that never
 * rests is read as it is then, never waited on for ever.
 */
export function atRest(within = 20_000): Promise<boolean> {
  const until = performance.now() + within;
  return new Promise((resolve) => {
    const look = (): void => {
      if (resting()) resolve(true);
      else if (performance.now() >= until) resolve(false);
      else requestAnimationFrame(look);
    };
    look();
  });
}
