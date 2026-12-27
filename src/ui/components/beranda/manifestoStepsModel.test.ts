import { describe, expect, it } from 'vitest';
import { wp5Context as context } from '../../../test/wp5Reference';
import {
  deriveManifestoFacts,
  formatStepCounter,
  getNextStepIndex,
  LOCAL_SAVE_SLOT_CAPACITY,
} from './manifestoStepsModel';

describe('manifesto steps model', () => {
  it('derives catalog-aligned micro-spec facts', () => {
    expect(deriveManifestoFacts(context.catalog)).toEqual({
      baseCount: 4,
      chainCount: 4,
      charmCount: 29,
      slotMin: 4,
      slotMax: 19,
      localSlotCount: 5,
    });
  });

  it('keeps the fixed local slot capacity from CR-SAVE-01/02', () => {
    expect(LOCAL_SAVE_SLOT_CAPACITY).toBe(5);
  });

  it('maps keyboard navigation keys with wrapping and Home/End', () => {
    expect(getNextStepIndex('ArrowDown', 0, 2)).toBe(1);
    expect(getNextStepIndex('ArrowRight', 2, 2)).toBe(0);
    expect(getNextStepIndex('ArrowUp', 0, 2)).toBe(2);
    expect(getNextStepIndex('ArrowLeft', 1, 2)).toBe(0);
    expect(getNextStepIndex('Home', 2, 2)).toBe(0);
    expect(getNextStepIndex('End', 0, 2)).toBe(2);
  });

  it('ignores unrelated keys', () => {
    expect(getNextStepIndex('Tab', 0, 2)).toBeNull();
    expect(getNextStepIndex(' ', 1, 2)).toBeNull();
  });

  it('formats the visible step counter with padded numbers', () => {
    expect(formatStepCounter(0, 3)).toBe('01 / 03');
    expect(formatStepCounter(2, 3)).toBe('03 / 03');
  });
});
