import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Manifest } from './controlledData';
import { buildCatalogProjection } from './catalogProjection';
import {
  evaluateDemonstratorScope,
  evaluateFixtureCompatibility,
  FIXTURE_COMPATIBILITY_LABELS,
  FIXTURE_COMPATIBILITY_OUTCOMES,
  type DemonstratorCapability,
} from './d08Compatibility';

const manifest = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json'), 'utf8'),
) as Manifest;
const catalog = buildCatalogProjection(manifest);

describe('WP2-DOM-07 MVP-D08 four fixture compatibility outcomes', () => {
  it('returns SUPPORTED BY THIS REFERENCE FIXTURE for allowed RING_TO_BAIL and RING_TO_RING pairs', () => {
    const decorative = evaluateFixtureCompatibility(catalog, {
      parentProductId: 'connector-01-jump-ring-10mm',
      parentAnchorId: 'outer',
      childProductId: 'charm-01-double-starburst',
      childAnchorId: 'top-bail',
    });
    expect(decorative).toMatchObject({
      category: 'fixture-compatibility',
      outcome: FIXTURE_COMPATIBILITY_OUTCOMES.SUPPORTED,
      label: 'SUPPORTED BY THIS REFERENCE FIXTURE',
      ruleId: 'RING_TO_BAIL',
    });

    const structural = evaluateFixtureCompatibility(catalog, {
      parentProductId: 'base-03-heart-carabiner',
      parentAnchorId: 'lower-eye',
      childProductId: 'connector-01-jump-ring-10mm',
      childAnchorId: 'inner',
    });
    expect(structural).toMatchObject({
      outcome: FIXTURE_COMPATIBILITY_OUTCOMES.SUPPORTED,
      ruleId: 'RING_TO_RING',
    });
  });

  it('reports the excluded direct small-ring joint as a fixture mismatch', () => {
    const result = evaluateFixtureCompatibility(catalog, {
      parentProductId:'base-03-heart-carabiner', parentAnchorId:'lower-eye',
      childProductId:'connector-01-jump-ring-6mm', childAnchorId:'inner',
    });
    expect(result.outcome).toBe(FIXTURE_COMPATIBILITY_OUTCOMES.KNOWN_MISMATCH);
  });

  it('returns NOT REPRESENTED BY THIS FIXTURE for unknown fixture product or anchor', () => {
    const unknownProduct = evaluateFixtureCompatibility(catalog, {
      parentProductId: 'ghost-product',
      parentAnchorId: 'link-01',
      childProductId: 'charm-03-mini-star',
      childAnchorId: 'top-bail',
    });
    expect(unknownProduct).toMatchObject({
      category: 'fixture-compatibility',
      outcome: FIXTURE_COMPATIBILITY_OUTCOMES.NOT_REPRESENTED,
      label: 'NOT REPRESENTED BY THIS FIXTURE',
    });
    expect(unknownProduct.outcome).not.toBe(FIXTURE_COMPATIBILITY_OUTCOMES.KNOWN_MISMATCH);

    const unknownAnchor = evaluateFixtureCompatibility(catalog, {
      parentProductId: 'chain-01-metal-extender-70mm',
      parentAnchorId: 'ghost-anchor',
      childProductId: 'charm-03-mini-star',
      childAnchorId: 'top-bail',
    });
    expect(unknownAnchor.outcome).toBe(FIXTURE_COMPATIBILITY_OUTCOMES.NOT_REPRESENTED);
  });

  it('returns INSUFFICIENT INFORMATION when required query fields are missing', () => {
    const missingAnchor = evaluateFixtureCompatibility(catalog, {
      parentProductId: 'chain-01-metal-extender-70mm',
      childProductId: 'charm-03-mini-star',
      childAnchorId: 'top-bail',
    });
    expect(missingAnchor).toMatchObject({
      category: 'fixture-compatibility',
      outcome: FIXTURE_COMPATIBILITY_OUTCOMES.INSUFFICIENT,
      label: 'INSUFFICIENT INFORMATION',
    });
    expect(missingAnchor.outcome).not.toBe(FIXTURE_COMPATIBILITY_OUTCOMES.KNOWN_MISMATCH);

    const emptyChild = evaluateFixtureCompatibility(catalog, {
      parentProductId: 'chain-01-metal-extender-70mm',
      parentAnchorId: 'link-01',
      childProductId: '   ',
      childAnchorId: 'top-bail',
    });
    expect(emptyChild.outcome).toBe(FIXTURE_COMPATIBILITY_OUTCOMES.INSUFFICIENT);
  });

  it('returns KNOWN MISMATCH UNDER FIXTURE RULES for represented anchors with no allowed rule', () => {
    const mismatch = evaluateFixtureCompatibility(catalog, {
      parentProductId: 'charm-03-mini-star',
      parentAnchorId: 'top-bail',
      childProductId: 'chain-01-metal-extender-70mm',
      childAnchorId: 'link-01',
    });
    expect(mismatch).toMatchObject({
      category: 'fixture-compatibility',
      outcome: FIXTURE_COMPATIBILITY_OUTCOMES.KNOWN_MISMATCH,
      label: 'KNOWN MISMATCH UNDER FIXTURE RULES',
    });
  });

  it('keeps exactly the 4 fixture outcome labels distinct', () => {
    expect(Object.values(FIXTURE_COMPATIBILITY_OUTCOMES)).toHaveLength(4);
    expect(Object.values(FIXTURE_COMPATIBILITY_LABELS).sort()).toEqual([
      'INSUFFICIENT INFORMATION',
      'KNOWN MISMATCH UNDER FIXTURE RULES',
      'NOT REPRESENTED BY THIS FIXTURE',
      'SUPPORTED BY THIS REFERENCE FIXTURE',
    ]);
  });
});

describe('WP2-DOM-07 separate NOT SUPPORTED BY THIS DEMONSTRATOR scope response', () => {
  it('returns a separate scope category for every excluded capability', () => {
    const capabilities: DemonstratorCapability[] = [
      'physical-fit-or-load-claim',
      'freeform-editing',
      'cloud-sync',
      'commerce',
    ];
    const fixtureOutcomes = new Set<string>(Object.values(FIXTURE_COMPATIBILITY_OUTCOMES));
    for (const capability of capabilities) {
      const result = evaluateDemonstratorScope(capability);
      expect(result).toMatchObject({
        category: 'demonstrator-scope',
        outcome: 'NOT_SUPPORTED_BY_THIS_DEMONSTRATOR',
        label: 'NOT SUPPORTED BY THIS DEMONSTRATOR',
      });
      expect(fixtureOutcomes.has(result.outcome)).toBe(false);
    }
  });
});
