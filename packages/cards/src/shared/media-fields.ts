/** The media players' `controls` field, which the Media card's editor and the Now playing card's share. */
import type { HaFormSchemaItem, MessageKey } from '@fluvy/core';
import { editorWord, orderedField } from './form.js';
import { MEDIA_CONTROLS, type MediaControl } from './media.js';

/** Each round's word, for the editor's chips. */
const CONTROL_WORDS: Readonly<Record<MediaControl, MessageKey>> = {
  power: 'media.power',
  previous: 'media.previous',
  play: 'media.play',
  next: 'media.next',
  volume: 'media.volume',
};

/** The editor's `controls` field: the rounds by their words, dragged into order. */
export const controlsField = (): HaFormSchemaItem =>
  orderedField(
    'controls',
    MEDIA_CONTROLS.map((value) => ({ value, label: editorWord(CONTROL_WORDS[value]) })),
  );
