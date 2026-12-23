import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Manifest } from './controlledData';
import { buildCatalogProjection } from './catalogProjection';
import {
  addDecorativeCharm,
  removeDecorativeCharm,
  setInstanceColor,
  swapBase,
  swapChain,
} from './semanticCommands';
import { calculateSimulatedPricing } from './simulatedPricing';
import type { SemanticDesignState } from './semanticState';

const manifest = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json'), 'utf8'),
) as Manifest;
const catalog = buildCatalogProjection(manifest);

const starterState = (): SemanticDesignState =>
  JSON.parse(
    readFileSync(resolve(process.cwd(), 'src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json'), 'utf8'),
  ) as SemanticDesignState;

const pricingOf = (state: SemanticDesignState): { totalIdr: number; perInstance: readonly { unitPriceIdr: number }[] } => {
  const result = calculateSimulatedPricing(state, catalog);
  if (!result.ok) throw new Error(`Unexpected pricing failure ${result.reasonCode}`);
  return { totalIdr: result.totalIdr, perInstance: result.perInstance };
};

describe('WP2-DOM-14 calculateSimulatedPricing derived selector', () => {
  it('derives starter per-instance prices and total Rp 3.030 from committed state only', () => {
    const state = starterState();
    const before = JSON.stringify(state);
    const result = calculateSimulatedPricing(state, catalog);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.totalIdr).toBe(3030);
    expect(result.perInstance).toEqual([
      {
        instanceId: 'instance-base',
        productId: 'base-03-heart-carabiner',
        colorId: 'hitam',
        unitPriceIdr: 2500,
      },
      {
        instanceId: 'instance-connector-top',
        productId: 'connector-01-jump-ring-10mm',
        colorId: 'silver',
        unitPriceIdr: 100,
      },
      {
        instanceId: 'instance-chain',
        productId: 'chain-01-metal-extender-70mm',
        colorId: 'silver',
        unitPriceIdr: 350,
      },
      {
        instanceId: 'instance-connector-bottom',
        productId: 'connector-01-jump-ring-6mm',
        colorId: 'silver',
        unitPriceIdr: 80,
      },
    ]);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('tracks add, remove, swapBase, swapChain and setInstanceColor deltas without storing prices', () => {
    const starter = starterState();
    const added = addDecorativeCharm(starter, catalog, {
      productId: 'charm-01-double-starburst',
      createInstanceId: () => 'instance-charm-price',
    });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(Object.isFrozen(added.nextState)).toBe(true);
    expect(JSON.stringify(added.nextState)).not.toContain('unitPriceIdr');
    expect(pricingOf(added.nextState).totalIdr).toBe(3930);

    const removed = removeDecorativeCharm(added.nextState, catalog, {
      instanceId: 'instance-charm-price',
    });
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(pricingOf(removed.nextState).totalIdr).toBe(3030);

    const swappedBase = swapBase(starter, catalog, { targetProductId: 'base-01-star-ring' });
    expect(swappedBase.ok).toBe(true);
    if (!swappedBase.ok) return;
    expect(pricingOf(swappedBase.nextState).totalIdr).toBe(2030);

    const swappedChain = swapChain(starter, catalog, { targetProductId: 'chain-02-plastic-oval' });
    expect(swappedChain.ok).toBe(true);
    if (!swappedChain.ok) return;
    expect(pricingOf(swappedChain.nextState).totalIdr).toBe(3130);

    const recolored = setInstanceColor(starter, catalog, {
      instanceId: 'instance-base',
      targetColorId: 'birel',
    });
    expect(recolored.ok).toBe(true);
    if (!recolored.ok) return;
    expect(Object.isFrozen(recolored.nextState)).toBe(true);
    expect(pricingOf(recolored.nextState).totalIdr).toBe(3030);
    expect(recolored.nextState.instances[0]?.colorId).toBe('birel');
  });

  it('fails closed for unknown product references in pricing input', () => {
    const state = starterState();
    const mutated = {
      ...state,
      instances: [
        ...state.instances,
        { id: 'instance-ghost', productId: 'ghost-product', colorId: 'silver' },
      ],
    };
    const result = calculateSimulatedPricing(mutated, catalog);
    expect(result).toEqual({
      ok: false,
      reasonCode: 'WP2-PRICING-UNKNOWN-PRODUCT',
      message: expect.any(String),
    });
    expect(Object.keys(result).sort()).toEqual(['message', 'ok', 'reasonCode']);
  });

  it('covers all five command results with immutable input and deeply frozen committed nextState', () => {
    const state = starterState();
    const before = JSON.stringify(state);
    const operations: Array<{ readonly ok: boolean; readonly nextState?: SemanticDesignState }> = [
      addDecorativeCharm(state, catalog, {
        productId: 'charm-03-mini-star',
        createInstanceId: () => 'instance-freeze',
      }),
      swapBase(state, catalog, { targetProductId: 'base-02-round-spring-ring' }),
      swapChain(state, catalog, { targetProductId: 'chain-01-metal-extender-50mm' }),
      setInstanceColor(state, catalog, { instanceId: 'instance-chain', targetColorId: 'gold' }),
      removeDecorativeCharm(
        {
          ...state,
          instances: [
            ...state.instances,
            { id: 'instance-remove-freeze', productId: 'charm-03-mini-star', colorId: 'silver' },
          ],
          attachments: [
            ...state.attachments,
            {
              parentInstance: 'instance-connector-bottom',
              parentAnchor: 'outer',
              childInstance: 'instance-remove-freeze',
              childAnchor: 'top-bail',
              rotationOffset: [0, 0, 0, 1],
            },
          ],
        },
        catalog,
        { instanceId: 'instance-remove-freeze' },
      ),
    ];
    for (const operation of operations) {
      const result = operation as { ok: true; nextState: SemanticDesignState } | { ok: false };
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(Object.isFrozen(result.nextState)).toBe(true);
        expect(Object.isFrozen(result.nextState.attachments)).toBe(true);
        expect(result.nextState.attachments.some((attachment) => Object.isFrozen(attachment))).toBe(true);
      }
    }
    expect(JSON.stringify(state)).toBe(before);
  });
});
