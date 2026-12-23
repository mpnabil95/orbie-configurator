import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Manifest, Product } from './controlledData';
import { buildCatalogProjection, deepFreeze } from './catalogProjection';
import { validateSemanticDesign } from './semanticGraph';
import { cloneDesignState, type SemanticDesignState } from './semanticState';

interface MutableInstance {
  id: string;
  productId: string;
  colorId: string;
}

interface MutableAttachment {
  parentInstance: string;
  parentAnchor: string;
  childInstance: string;
  childAnchor: string;
  rotationOffset: number[];
}

type MutableState = Omit<SemanticDesignState, 'instances' | 'attachments'> & {
  instances: MutableInstance[];
  attachments: MutableAttachment[];
};

const manifest = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json'), 'utf8'),
) as Manifest;
const catalog = buildCatalogProjection(manifest);

const starterState = (): MutableState =>
  JSON.parse(
    readFileSync(resolve(process.cwd(), 'src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json'), 'utf8'),
  ) as MutableState;

const errorCodes = (state: unknown): string[] => {
  const result = validateSemanticDesign(state, catalog);
  return result.ok ? [] : result.errors.map((error) => error.code);
};

const addValidCharm = (state: MutableState, instanceId = 'instance-charm-1', anchorId = 'link-01'): void => {
  const bridgeId = 'bridge-' + instanceId;
  state.instances.push({ id: bridgeId, productId: 'connector-01-jump-ring-10mm', colorId: 'silver' });
  state.instances.push({ id: instanceId, productId: 'charm-01-double-starburst', colorId: 'silver' });
  state.attachments.push({
    parentInstance: 'instance-chain',
    parentAnchor: anchorId,
    childInstance: bridgeId,
    childAnchor: 'inner',
    rotationOffset: [0, 0, 0, 1],
  }, {
    parentInstance: bridgeId,
    parentAnchor: 'outer',
    childInstance: instanceId,
    childAnchor: 'top-bail',
    rotationOffset: [0, 0, 0, 1],
  });
};

describe('WP2-DOM-01 pure semantic contracts and fixture baseline', () => {
  it('validates the real starter and keeps the exact 7-key v3 envelope without metadata', () => {
    const state = starterState();
    expect(validateSemanticDesign(state, catalog)).toEqual({ ok: true });
    expect(Object.keys(state).sort()).toEqual([
      'attachments',
      'catalogId',
      'catalogVersion',
      'designSchemaVersion',
      'fixtureVersion',
      'instances',
      'starterId',
    ]);
    expect(Object.keys(state.instances[0] ?? {}).sort()).toEqual(['colorId', 'id', 'productId']);
    expect(Object.keys(state.attachments[0] ?? {}).sort()).toEqual([
      'childAnchor',
      'childInstance',
      'parentAnchor',
      'parentInstance',
      'rotationOffset',
    ]);
    expect(JSON.stringify(state)).not.toContain('unitPriceIdr');
  });

  it('cloneDesignState returns fresh arrays and objects and can be deeply frozen', () => {
    const state = starterState();
    const clone = cloneDesignState(state);
    expect(clone).toEqual(state);
    expect(clone).not.toBe(state);
    expect(clone.instances).not.toBe(state.instances);
    expect(clone.instances[0]).not.toBe(state.instances[0]);
    expect(clone.attachments[0]).not.toBe(state.attachments[0]);
    expect(clone.attachments[0]?.rotationOffset).not.toBe(state.attachments[0]?.rotationOffset);
    const frozen = deepFreeze(clone);
    expect(Object.isFrozen(frozen)).toBe(true);
    expect(Object.isFrozen(frozen.instances)).toBe(true);
    expect(Object.isFrozen(frozen.attachments[0]?.rotationOffset)).toBe(true);
  });
});

describe('WP2-DOM-02 graph validator structural integrity and duplicate ids', () => {
  it('rejects duplicate instance ids', () => {
    const state = starterState();
    state.instances.push({ id: 'instance-chain', productId: 'chain-01-metal-extender-50mm', colorId: 'gold' });
    expect(errorCodes(state)).toContain('WP2-DUPLICATE-INSTANCE-ID');
  });

  it('rejects structural instance role mismatches and missing structural instance', () => {
    const wrongRole = starterState();
    const base = wrongRole.instances.find((instance) => instance.id === 'instance-base');
    if (!base) throw new Error('starter missing instance-base');
    base.productId = 'charm-03-mini-star';
    base.colorId = 'silver';
    expect(errorCodes(wrongRole)).toContain('WP2-STRUCTURAL-INTEGRITY');

    const missing = starterState();
    missing.instances = missing.instances.filter((instance) => instance.id !== 'instance-connector-top');
    expect(errorCodes(missing)).toContain('WP2-INSTANCE-NOT-FOUND');
  });
});

describe('WP2-DOM-03 graph validator product, color and v3 envelope rules', () => {
  it('rejects unknown productId and disallowed colorId', () => {
    const unknownProduct = starterState();
    const connector = unknownProduct.instances.find((instance) => instance.id === 'instance-connector-top');
    if (!connector) throw new Error('starter missing connector');
    connector.productId = 'ghost-product';
    expect(errorCodes(unknownProduct)).toContain('WP2-PRODUCT-NOT-FOUND');

    const badColor = starterState();
    const base = badColor.instances.find((instance) => instance.id === 'instance-base');
    if (!base) throw new Error('starter missing base');
    base.colorId = 'silver';
    expect(errorCodes(badColor)).toContain('WP2-COLOR-NOT-ALLOWED');
  });

  it('reuses WP-1 schema and identity checks without duplicating schemas', () => {
    const extraKey = starterState() as MutableState & Record<string, unknown>;
    extraKey.unitPriceIdr = 2920;
    expect(errorCodes(extraKey)).toContain('WP2-SCHEMA-INVALID');

    const oldSchema = starterState();
    (oldSchema as { designSchemaVersion: number }).designSchemaVersion = 2;
    expect(errorCodes(oldSchema)).toContain('WP2-IDENTITY-MISMATCH');
  });

  it('preserves exact lowercase color tokens without normalization', () => {
    const state = starterState();
    const base = state.instances.find((instance) => instance.id === 'instance-base');
    const connector = state.instances.find((instance) => instance.id === 'instance-connector-top');
    const chain = state.instances.find((instance) => instance.id === 'instance-chain');
    if (!base || !connector || !chain) throw new Error('starter structural instances missing');
    base.colorId = 'birel';
    connector.colorId = 'silver';
    chain.colorId = 'rose-gold';
    expect(validateSemanticDesign(state, catalog)).toEqual({ ok: true });
  });
});

describe('WP2-DOM-04 graph validator references, anchors and fixture rules', () => {
  it('rejects dangling instance and anchor references', () => {
    const danglingInstance = starterState();
    const firstAttachment = danglingInstance.attachments[0];
    if (!firstAttachment) throw new Error('starter missing attachment');
    firstAttachment.childInstance = 'ghost-instance';
    expect(errorCodes(danglingInstance)).toContain('WP2-INSTANCE-NOT-FOUND');

    const danglingAnchor = starterState();
    const anchorAttachment = danglingAnchor.attachments[0];
    if (!anchorAttachment) throw new Error('starter missing attachment');
    anchorAttachment.parentAnchor = 'ghost-anchor';
    expect(errorCodes(danglingAnchor)).toContain('WP2-ANCHOR-NOT-FOUND');
  });

  it('rejects disallowed connector rule pair while accepting derived RING_TO_RING and RING_TO_BAIL', () => {
    const validCharm = starterState();
    addValidCharm(validCharm);
    expect(validateSemanticDesign(validCharm, catalog)).toEqual({ ok: true });

    const reversedBail = starterState();
    reversedBail.instances.push({ id: 'instance-charm-parent', productId: 'charm-03-mini-star', colorId: 'silver' });
    reversedBail.attachments.push({
      parentInstance: 'instance-charm-parent',
      parentAnchor: 'top-bail',
      childInstance: 'instance-chain',
      childAnchor: 'top-end',
      rotationOffset: [0, 0, 0, 1],
    });
    expect(errorCodes(reversedBail)).toContain('WP2-RULE-NOT-ALLOWED');
  });
});

describe('WP2-DOM-05 graph validator occupancy, structural skeleton and orphans', () => {
  it('rejects double occupancy on one decorative anchor', () => {
    const state = starterState();
    addValidCharm(state, 'instance-charm-1', 'link-01');
    addValidCharm(state, 'instance-charm-2', 'link-01');
    expect(errorCodes(state)).toContain('WP2-ANCHOR-OCCUPIED');
  });

  it('rejects missing structural attachment, orphan charm and decorative charm parent', () => {
    const missingStructural = starterState();
    missingStructural.attachments = missingStructural.attachments.filter(
      (attachment) => attachment.parentInstance !== 'instance-connector-top',
    );
    expect(errorCodes(missingStructural)).toContain('WP2-ORPHAN-OR-CYCLE');

    const orphan = starterState();
    orphan.instances.push({ id: 'instance-orphan', productId: 'charm-02-crescent-moon-star', colorId: 'silver' });
    expect(errorCodes(orphan)).toContain('WP2-ORPHAN-OR-CYCLE');

    const charmParent = starterState();
    addValidCharm(charmParent, 'instance-charm-child', 'link-01');
    charmParent.instances.push({ id: 'instance-charm-leaf', productId: 'charm-03-mini-star', colorId: 'silver' });
    charmParent.attachments.push({
      parentInstance: 'instance-charm-child',
      parentAnchor: 'top-bail',
      childInstance: 'instance-charm-leaf',
      childAnchor: 'top-bail',
      rotationOffset: [0, 0, 0, 1],
    });
    expect(errorCodes(charmParent)).toContain('WP2-STRUCTURAL-INTEGRITY');
  });

  it('accepts a fixture charm attached to a wildcard-free decorative slot on every chain shape', () => {
    for (const chainProductId of [
      'chain-01-metal-extender-50mm',
      'chain-01-metal-extender-70mm',
      'chain-01-metal-extender-4link',
      'chain-02-plastic-oval',
    ]) {
      const state = starterState();
      const chain = state.instances.find((instance) => instance.id === 'instance-chain');
      if (!chain) throw new Error('starter missing chain');
      const chainProduct = catalog.products.find((product) => product.id === chainProductId) as Product;
      chain.productId = chainProductId;
      chain.colorId = chainProduct.defaultColorId;
      addValidCharm(state, `instance-charm-${chainProductId}`, chainProduct.chainLinks!.links[0].slotAnchorIds[0]);
      expect(validateSemanticDesign(state, catalog)).toEqual({ ok: true });
    }
  });
});

it('rejects disconnected cycles and duplicate child endpoints', () => {
  const state = starterState();
  state.attachments[0].parentInstance = 'instance-connector-bottom';
  state.attachments[0].parentAnchor = 'outer';
  expect(errorCodes(state)).toContain('WP2-ORPHAN-OR-CYCLE');
  state.attachments.push({ ...state.attachments[0], parentInstance: 'instance-base', parentAnchor: 'lower-eye' });
  expect(errorCodes(state)).toContain('WP2-ANCHOR-OCCUPIED');
});
