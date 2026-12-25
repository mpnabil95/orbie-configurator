import { describe, expect, it } from 'vitest';
import { revealAction, staggerDelay } from './useScrollReveal';

describe('scroll reveal decisions', () => {
  it('waits below the viewport, animates inside it, and shows skipped elements at once', () => {
    expect(revealAction({ isIntersecting: false, bottom: 1800 })).toBe('wait');
    expect(revealAction({ isIntersecting: true, bottom: 700 })).toBe('animate');
    expect(revealAction({ isIntersecting: true, bottom: -40 })).toBe('show');
    expect(revealAction({ isIntersecting: false, bottom: 0 })).toBe('show');
  });

  it('staggers elements that enter together and caps the delay', () => {
    expect([0, 1, 2, 4, 5, 40].map(staggerDelay)).toEqual([0, 70, 140, 280, 280, 280]);
  });
});
