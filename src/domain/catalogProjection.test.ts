import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCatalogProjection, buildValidatedContext, deepFreeze } from './catalogProjection';
import type { Manifest } from './controlledData';

const manifest = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json'), 'utf8'),
) as Manifest;

describe('WP1-04 catalog projection (18 runtime / 18 selectable)', () => {
  const projection = buildCatalogProjection(manifest);

  it('exposes exactly 18 runtime products and 18 selectable cards', () => {
    expect(projection.products).toHaveLength(18);
    expect(projection.selectableCards).toHaveLength(18);
  });

  it('includes connector-01-jump-ring in selectable cards', () => {
    expect(projection.selectableCards.map((p) => p.id)).toContain('connector-01-jump-ring-6mm');
    expect(projection.productById['connector-01-jump-ring-6mm']?.selectable).toBe(true);
  });

  it('preserves exact color tokens: 17 unique / 58 combinations', () => {
    expect(projection.uniqueColorIds).toHaveLength(17);
    expect(projection.totalColorCombinations).toBe(58);
    expect(projection.uniqueColorIds).toContain('birel');
    expect(projection.uniqueColorIds).toContain('silver');
    expect(projection.uniqueColorIds).toContain('lichera-mystic-veil');
  });

  it('counts 74 anchors and exposes both rules + policy', () => {
    expect(projection.totalAnchors).toBe(74);
    expect(projection.rules.map((r) => r.id).sort()).toEqual(['RING_TO_BAIL', 'RING_TO_RING']);
    expect(projection.decorativePlacementPolicy.slotCapacitySource).toBe('active-chain-manifest-anchors');
  });
});

describe('WP1-08 runtime immutability', () => {
  it('deep-freezes the validated context at every level', () => {
    const context = buildValidatedContext(manifest, { verifiedFiles: 19, totalBytes: 3814171 });
    expect(Object.isFrozen(context)).toBe(true);
    expect(Object.isFrozen(context.catalog)).toBe(true);
    expect(Object.isFrozen(context.catalog.products)).toBe(true);
    expect(Object.isFrozen(context.catalog.products[0])).toBe(true);
    expect(Object.isFrozen(context.catalog.products[0]?.allowedColors)).toBe(true);
    expect(Object.isFrozen(context.starter)).toBe(true);
    expect(Object.isFrozen(context.starter.instances)).toBe(true);
    expect(Object.isFrozen(context.starter.attachments[0]?.rotationOffset)).toBe(true);
    expect(() => {
      (context.catalog.products as unknown[]).push({});
    }).toThrow();
  });

  it('deepFreeze is idempotent and ignores primitives', () => {
    const obj = { a: { b: [1, 2] } };
    deepFreeze(obj);
    deepFreeze(obj);
    expect(Object.isFrozen(obj.a.b)).toBe(true);
  });
});
