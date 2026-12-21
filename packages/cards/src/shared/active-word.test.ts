import { describe, expect, it } from 'vitest';
import { activeOf } from './active-word.js';

describe('activeOf: on by the house’s rule', () => {
  it.each([
    'on',
    'true',
    'True',
    'yes',
    'open',
    'home',
    'playing',
    'heat',
    '1',
    '0.5',
    '-2',
    ' on ',
  ])('%j is on', (text) => expect(activeOf(text)).toBe(true));

  it.each([
    '',
    '  ',
    'off',
    'false',
    'False',
    'no',
    'closed',
    'idle',
    'not_home',
    'unavailable',
    '0',
    '0.0',
  ])('%j is off', (text) => expect(activeOf(text)).toBe(false));
});
