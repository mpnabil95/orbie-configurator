import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Manifest } from './controlledData';
import { buildCatalogProjection } from './catalogProjection';
import { evaluateChainOccupancy, selectFirstAvailableAnchor } from './occupancy';
import { attachComponent } from './semanticCommands';
import type { SemanticDesignState } from './semanticState';

interface MutableInstance {
  id: string;
  productId: string;
  colorId: string;
}

type MutableState = Omit<SemanticDesignState, 'instances'> & { instances: MutableInstance[] };

const manifest = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json'), 'utf8'),
) as Manifest;
const catalog = buildCatalogProjection(manifest);

const starterState = (): MutableState =>
  JSON.parse(
    readFileSync(resolve(process.cwd(), 'src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json'), 'utf8'),
  ) as MutableState;

const stateWithChain = (chainProductId: string): SemanticDesignState => {
  const state = starterState();
  const chain = state.instances.find((instance) => instance.id === 'instance-chain');
  const product = catalog.products.find((candidate) => candidate.id === chainProductId);
  if (!chain || !product) throw new Error(`Missing chain fixture data for ${chainProductId}`);
  chain.productId = chainProductId;
  chain.colorId = product.defaultColorId;
  return state;
};

const occupySlot = (state: SemanticDesignState, instanceId: string): SemanticDesignState => {
  const occupied = evaluateChainOccupancy(state, catalog);
  if (!occupied.ok) throw Error(occupied.message);
  const result = attachComponent(state, catalog, {
    parentInstanceId: 'instance-chain', parentAnchorId: occupied.occupancy.availableAnchorIds[0],
    productId: 'connector-01-jump-ring-10mm',
    createInstanceId: () => instanceId,
  });
  if (!result.ok) throw new Error(`Expected add success, got ${result.reasonCode}`);
  return result.nextState;
};

const occupySequentialSlots = (state: SemanticDesignState, count: number, prefix: string): SemanticDesignState => {
  let current = state;
  for (let index = 1; index <= count; index += 1) {
    current = occupySlot(current, `${prefix}-${index}`);
  }
  return current;
};

describe('WP2-DOM-06 dynamic chain occupancy evaluator', () => {
  it('reads dynamic 14 / 19 / 8 / 4 capacities and sorted anchors from the active chain manifest', () => {
    const expected: ReadonlyArray<readonly [string, number, string]> = [
      ['chain-01-metal-extender-50mm', 14, 'link-14'],
      ['chain-01-metal-extender-70mm', 19, 'link-19'],
      ['chain-01-metal-extender-4link', 4, 'link-04'],
      ['chain-02-plastic-oval', 8, 'link-04-right'],
    ];
    for (const [productId, capacity, lastSlot] of expected) {
      const result = evaluateChainOccupancy(stateWithChain(productId), catalog);
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      expect(result.occupancy.chainProductId).toBe(productId);
      expect(result.occupancy.capacity).toBe(capacity);
      expect(result.occupancy.slotAnchorIds).toHaveLength(capacity);
      expect(result.occupancy.slotAnchorIds[0]).toBe(capacity === 8 ? 'link-01-left' : 'link-01');
      expect(result.occupancy.slotAnchorIds[capacity - 1]).toBe(lastSlot);
      expect(result.occupancy.occupancyCount).toBe(0);
      expect(selectFirstAvailableAnchor(result.occupancy)).toBe(capacity === 8 ? 'link-01-left' : 'link-01');
    }
  });

  it('computes occupancy purely from attachments and exposes sorted occupied/available anchors', () => {
    let state = stateWithChain('chain-01-metal-extender-70mm');
    state = occupySlot(state, 'instance-charm-01');
    state = occupySlot(state, 'instance-charm-02');
    state = occupySlot(state, 'instance-charm-03');
    const result = evaluateChainOccupancy(state, catalog);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.occupancy.occupiedAnchorIds).toEqual(['link-01', 'link-02', 'link-03']);
    expect(result.occupancy.availableAnchorIds[0]).toBe('link-04');
    expect(result.occupancy.occupancyCount).toBe(3);
    expect(selectFirstAvailableAnchor(result.occupancy)).toBe('link-04');
  });

  it('fails closed when the active chain instance is missing', () => {
    const state = starterState();
    state.instances = state.instances.filter((instance) => instance.id !== 'instance-chain');
    const result = evaluateChainOccupancy(state, catalog);
    expect(result).toEqual({
      ok: false,
      reasonCode: 'WP2-INSTANCE-NOT-FOUND',
      message: expect.any(String),
      stateUnchanged: true,
    });
  });

  it('WP2-DOM-06M gap-fill oracle: occupied link-01/03/05 selects link-02 next', () => {
    const state = starterState();
    const injectedAnchors = ['link-01', 'link-03', 'link-05'];
    let occupiedState: SemanticDesignState = {
      ...state,
      instances: [...state.instances],
      attachments: [
        ...state.attachments,
        ...injectedAnchors.map((anchorId, index) => ({
          parentInstance: 'instance-chain',
          parentAnchor: anchorId,
          childInstance: `instance-gap-charm-${index + 1}`,
          childAnchor: 'top-bail',
          rotationOffset: [0, 0, 0, 1],
        })),
      ],
    };
    occupiedState = {
      ...occupiedState,
      instances: [
        ...occupiedState.instances,
        ...injectedAnchors.map((_, index) => ({
          id: `instance-gap-charm-${index + 1}`,
          productId: 'charm-02-crescent-moon-star',
          colorId: 'silver',
        })),
      ],
    };

    const occupancy = evaluateChainOccupancy(occupiedState, catalog);
    expect(occupancy.ok).toBe(true);
    if (!occupancy.ok) return;
    expect(occupancy.occupancy.occupiedAnchorIds).toEqual(['link-01', 'link-03', 'link-05']);
    expect(occupancy.occupancy.availableAnchorIds.slice(0, 3)).toEqual(['link-02', 'link-04', 'link-06']);
    expect(selectFirstAvailableAnchor(occupancy.occupancy)).toBe('link-02');
  });

  it('WP2-DOM-06N final-slot oracle: 13/14 occupied selects link-14 and 18/19 occupied selects link-19', () => {
    const fiftyState = occupySequentialSlots(stateWithChain('chain-01-metal-extender-50mm'), 13, 'charm-50');
    const fiftyOccupancy = evaluateChainOccupancy(fiftyState, catalog);
    expect(fiftyOccupancy.ok).toBe(true);
    if (fiftyOccupancy.ok) {
      expect(fiftyOccupancy.occupancy.capacity).toBe(14);
      expect(fiftyOccupancy.occupancy.occupancyCount).toBe(13);
      expect(selectFirstAvailableAnchor(fiftyOccupancy.occupancy)).toBe('link-14');
    }

    const seventyState = occupySequentialSlots(stateWithChain('chain-01-metal-extender-70mm'), 18, 'charm-70');
    const seventyOccupancy = evaluateChainOccupancy(seventyState, catalog);
    expect(seventyOccupancy.ok).toBe(true);
    if (seventyOccupancy.ok) {
      expect(seventyOccupancy.occupancy.capacity).toBe(19);
      expect(seventyOccupancy.occupancy.occupancyCount).toBe(18);
      expect(selectFirstAvailableAnchor(seventyOccupancy.occupancy)).toBe('link-19');
    }
  });
});
