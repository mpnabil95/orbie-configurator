import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCatalogProjection, buildValidatedContext, deepFreeze } from './catalogProjection';
import type { Manifest } from './controlledData';

const manifest = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json'), 'utf8'),
) as Manifest;

describe('WP1-04 catalog projection (10 runtime / 9 selectable)', () => {
  const projection = buildCatalogProjection(manifest);

  it('exposes exactly 10 runtime products and 9 selectable cards', () => {
    expect(projection.products).toHaveLength(10);
    expect(projection.selectableCards).toHaveLength(9);
  });

  it('excludes only connector-01-jump-ring from selectable cards', () => {
    expect(projection.selectableCards.map((p) => p.id)).not.toContain('connector-01-jump-ring');
    expect(projection.productById['connector-01-jump-ring']?.selectable).toBe(false);
  });

  it('preserves exact color tokens: 16 unique / 44 combinations', () => {
    expect(projection.uniqueColorIds).toHaveLength(16);
    expect(projection.totalColorCombinations).toBe(44);
    expect(projection.uniqueColorIds).toContain('birel');
    expect(projection.uniqueColorIds).toContain('abu-abu');
    expect(projection.uniqueColorIds).toContain('oren');
  });

  it('counts 29 anchors and exposes both rules + policy', () => {
    expect(projection.totalAnchors).toBe(29);
    expect(projection.rules.map((r) => r.id).sort()).toEqual(['RING_TO_BAIL', 'RING_TO_RING']);
    expect(projection.decorativePlacementPolicy.slotCapacitySource).toBe('active-chain-manifest-anchors');
  });
});

describe('WP1-08 runtime immutability', () => {
  it('deep-freezes the validated context at every level', () => {
    const context = buildValidatedContext(manifest, { verifiedFiles: 12, totalBytes: 4043251 });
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
