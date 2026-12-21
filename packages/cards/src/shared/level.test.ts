// @vitest-environment happy-dom
import type { ReactiveControllerHost } from 'lit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Level } from './level.js';

function drag() {
  const host: ReactiveControllerHost = {
    addController: vi.fn(),
    removeController: vi.fn(),
    requestUpdate: vi.fn(),
    updateComplete: Promise.resolve(true),
  };
  const sent: number[] = [];
  const level = new Level(host, (value) => sent.push(value));
  vi.useFakeTimers();
  vi.advanceTimersByTime(250);
  return { level, sent };
}

describe('live ruler updates', () => {
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('does not repeat an acknowledged live value on a slow move or on release', () => {
    const { level, sent } = drag();
    level.input(20, true);
    expect(sent).toEqual([20]);
    level.read(20);
    vi.advanceTimersByTime(250);
    level.input(20, true);
    level.set(20);
    expect(sent).toEqual([20]);
    expect(level.preview).toBeNull();
    level.set(20);
    expect(sent).toEqual([20, 20]);
  });

  it('commits the final value when the throttle skipped it, including zero', () => {
    const { level, sent } = drag();
    level.input(20, true);
    level.input(0, true);
    expect(sent).toEqual([20]);
    level.set(0);
    expect(sent).toEqual([20, 0]);
  });

  it('sends a return to the starting level and forgets a cancelled gesture', () => {
    const { level, sent } = drag();
    for (const value of [20, 30, 20]) {
      level.input(value, true);
      vi.advanceTimersByTime(250);
    }
    level.cancel();
    level.set(20);
    expect(sent).toEqual([20, 30, 20, 20]);
  });

  it('keeps the normal release for a drag without live update', () => {
    const { level, sent } = drag();
    level.input(0, true);
    level.hostDisconnected();
    level.input(0, false);
    expect(sent).toEqual([0]);
    level.set(0);
    expect(sent).toEqual([0, 0]);
  });
});
