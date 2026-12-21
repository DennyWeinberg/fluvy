import { isActiveState } from '@fluvy/core';

/**
 * Whether an answer says on, by the house's rule: a number is on unless it is 0, `true` and `yes` are on, `false` and
 * `no` are off, and any other word is on unless it is one of the states that read as off (`off`, `closed`, `idle`,
 * `not_home` …). Nothing at all is off.
 */
export function activeOf(text: string): boolean {
  const word = text.trim().toLowerCase();
  if (word === '' || word === 'false' || word === 'no') return false;
  if (word === 'true' || word === 'yes') return true;
  const number = Number(word);
  return Number.isFinite(number) ? number !== 0 : isActiveState('', word);
}
