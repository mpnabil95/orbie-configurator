import { chainAssemblyFixture } from '../test/chainAssemblyFixture';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { attachComponent, removeComponent } from './semanticCommands';
import { listAvailableAnchors } from './occupancy';
import { calculateSimulatedPricing } from './simulatedPricing';
import { restoreSavedDesignV3 } from './savedDesignRestore';
import { validateSemanticDesign } from './semanticGraph';
import { serializeSavedDesignV3Json } from './savedDesignSerializer';
import { describe, expect, it } from 'vitest';
import type { Manifest } from './controlledData';
import { buildCatalogProjection, deepFreeze } from './catalogProjection';
import {
  addDecorativeCharm,
  removeDecorativeCharm,
  setInstanceColor,
  swapBase,
  swapChain,
  swapCharm,
} from './semanticCommands';
import type { CommandResult, SemanticDesignState } from './semanticState';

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

const manifestJson = readFileSync(
  resolve(process.cwd(), 'src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json'),
  'utf8',
);
const manifest = JSON.parse(manifestJson) as Manifest;
const catalog = buildCatalogProjection(manifest);

const starterState = (): MutableState =>
  chainAssemblyFixture() as MutableState;

const makeStateWithOccupiedSlots = (chainProductId: string, anchorIds: readonly string[]): MutableState => {
  const state = starterState();
  const chain = state.instances.find((instance) => instance.id === 'instance-chain');
  const product = catalog.products.find((candidate) => candidate.id === chainProductId);
  if (!chain || !product) throw new Error(`Missing chain fixture ${chainProductId}`);
  state.instances.pop();
  state.attachments.pop();
  chain.productId = chainProductId;
  chain.colorId = product.defaultColorId;
  anchorIds.forEach((anchorId, index) => {
    const instanceId = `instance-pre-ring-${index + 1}`;
    state.instances.push({ id: instanceId, productId: 'connector-01-jump-ring-10mm', colorId: 'silver' });
    state.attachments.push({
      parentInstance: 'instance-chain',
      parentAnchor: anchorId,
      childInstance: instanceId,
      childAnchor: 'inner',
      rotationOffset: [0, 0, 0, 1],
    });
  });
  return state;
};

const slotIds = (count: number): string[] =>
  Array.from({ length: count }, (_, index) => `link-${String(index + 1).padStart(2, '0')}`);

const addOk = (
  state: SemanticDesignState,
  instanceId: string,
  productId = 'charm-03-mini-star',
  colorId?: string,
): Extract<CommandResult<{ selectedAnchorId: string }>, { ok: true }> => {
  const result = addDecorativeCharm(state, catalog, {
    productId,
    ...(colorId !== undefined ? { colorId } : {}),
    createInstanceId: ids => ids.length === state.instances.length && !ids.includes('instance-connector-bottom')
      ? 'bridge-' + instanceId : instanceId,
  });
  if (!result.ok) throw new Error(`Expected add success, got ${result.reasonCode}`);
  return result;
};

const expectFailure = (result: CommandResult, reasonCode: string): void => {
  expect(result).toEqual({
    ok: false,
    reasonCode,
    message: expect.any(String),
    stateUnchanged: true,
  });
  expect(Object.keys(result).sort()).toEqual(['message', 'ok', 'reasonCode', 'stateUnchanged']);
};

const expectFrozenSuccess = (nextState: SemanticDesignState): void => {
  expect(Object.isFrozen(nextState)).toBe(true);
  expect(Object.isFrozen(nextState.instances)).toBe(true);
  expect(Object.isFrozen(nextState.attachments)).toBe(true);
};

describe('WP2-DOM-08 addDecorativeCharm atomic add and O-WP2-01', () => {
  it('selects first available anchor, defaults color, injects id and returns affectedInstanceId/selectedAnchorId', () => {
    const state = starterState();
    const before = JSON.stringify(state);
    const seenIds: string[][] = [];
    const result = addDecorativeCharm(state, catalog, {
      productId: 'charm-02-crescent-moon-star',
      createInstanceId: (existingIds) => {
        seenIds.push([...existingIds]);
        return 'instance-charm-01';
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Object.keys(result).sort()).toEqual([
      'affectedInstanceId',
      'nextState',
      'ok',
      'selectedAnchorId',
    ]);
    expect(result.affectedInstanceId).toBe('instance-charm-01');
    expect(result.selectedAnchorId).toBe('outer');
    expect(seenIds).toEqual([['instance-base', 'instance-connector-top', 'instance-chain', 'instance-connector-bottom']]);
    expect(result.nextState).not.toBe(state);
    expectFrozenSuccess(result.nextState);
    expect(result.nextState.instances).toHaveLength(5);
    expect(result.nextState.instances[4]).toEqual({
      id: 'instance-charm-01',
      productId: 'charm-02-crescent-moon-star',
      colorId: 'silver',
    });
    expect(result.nextState.attachments).toHaveLength(4);
    expect(result.nextState.attachments[3]).toEqual({
      parentInstance: 'instance-connector-bottom',
      parentAnchor: 'outer',
      childInstance: 'instance-charm-01',
      childAnchor: 'top-bail',
      rotationOffset: [0, 0, 0, 1],
    });
    expect(JSON.stringify(state)).toBe(before);
  });

  it('rejects wrong role, non-selectable charm, disallowed color and full chain before invoking id factory', () => {
    const state = starterState();
    const before = JSON.stringify(state);
    let factoryCalls = 0;
    const createInstanceId = (): string => {
      factoryCalls += 1;
      return 'instance-never';
    };

    expectFailure(
      addDecorativeCharm(state, catalog, { productId: 'base-01-star-ring', createInstanceId }),
      'WP2-INVALID-PRODUCT-ROLE',
    );
    expectFailure(
      addDecorativeCharm(state, catalog, { productId: 'connector-01-jump-ring-6mm', createInstanceId }),
      'WP2-INVALID-PRODUCT-ROLE',
    );
    expectFailure(
      addDecorativeCharm(state, catalog, {
        productId: 'charm-01-double-starburst',
        colorId: 'gold',
        createInstanceId,
      }),
      'WP2-COLOR-NOT-ALLOWED',
    );

    const tamperedManifest = JSON.parse(manifestJson) as Manifest;
    const charm = tamperedManifest.products.find((product) => product.id === 'charm-03-mini-star');
    if (!charm) throw new Error('missing charm fixture');
    (charm as { selectable: boolean }).selectable = false;
    const tamperedCatalog = buildCatalogProjection(tamperedManifest);
    expectFailure(
      addDecorativeCharm(state, tamperedCatalog, { productId: 'charm-03-mini-star', createInstanceId }),
      'WP2-PRODUCT-NOT-SELECTABLE',
    );

    const fullState = makeStateWithOccupiedSlots('chain-01-metal-extender-70mm', slotIds(19));
    expectFailure(
      addDecorativeCharm(fullState, catalog, { productId: 'charm-03-mini-star', createInstanceId }),
      'WP2-NO-AVAILABLE-ANCHOR',
    );
    expect(factoryCalls).toBe(0);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('validates injected duplicate and empty instance ids with zero mutation and zero orphans', () => {
    const state = starterState();
    const before = JSON.stringify(state);
    const duplicate = addDecorativeCharm(state, catalog, {
      productId: 'charm-03-mini-star',
      createInstanceId: () => 'instance-base',
    });
    expectFailure(duplicate, 'WP2-DUPLICATE-INSTANCE-ID');
    expect(JSON.stringify(state)).toBe(before);

    const empty = addDecorativeCharm(state, catalog, {
      productId: 'charm-03-mini-star',
      createInstanceId: () => '   ',
    });
    expectFailure(empty, 'WP2-INVALID-INSTANCE-ID');
    expect(JSON.stringify(state)).toBe(before);
    expect(state.instances).toHaveLength(4);
    expect(state.attachments).toHaveLength(3);
  });

  it('WP2-DOM-06M/06N gap-fill and final-slot selection through addDecorativeCharm', () => {
    const gapState = makeStateWithOccupiedSlots('chain-01-metal-extender-70mm', ['link-01', 'link-03', 'link-05']);
    const gapAdd = addOk(gapState, 'instance-gap-next');
    expect(gapAdd.selectedAnchorId).toBe('link-02');

    const fiftyState = makeStateWithOccupiedSlots('chain-01-metal-extender-50mm', slotIds(13));
    const fiftyAdd = addOk(fiftyState, 'instance-final-50');
    expect(fiftyAdd.selectedAnchorId).toBe('link-14');

    const seventyState = makeStateWithOccupiedSlots('chain-01-metal-extender-70mm', slotIds(18));
    const seventyAdd = addOk(seventyState, 'instance-final-70');
    expect(seventyAdd.selectedAnchorId).toBe('link-19');
  });

  it('rejects atomically when full across 8 / 14 / 19 capacities without invoking factory', () => {
    const cases: ReadonlyArray<readonly [string, number]> = [
      ['chain-02-plastic-oval', 8],
      ['chain-01-metal-extender-50mm', 14],
      ['chain-01-metal-extender-70mm', 19],
    ];
    for (const [chainProductId, capacity] of cases) {
      const fullState = makeStateWithOccupiedSlots(chainProductId, catalog.productById[chainProductId].chainLinks!.links.flatMap(l => l.slotAnchorIds));
      const before = JSON.stringify(fullState);
      let factoryCalls = 0;
      const result = addDecorativeCharm(fullState, catalog, {
        productId: 'charm-03-mini-star',
        createInstanceId: () => {
          factoryCalls += 1;
          return `instance-overflow-${capacity}`;
        },
      });
      expectFailure(result, 'WP2-NO-AVAILABLE-ANCHOR');
      expect(factoryCalls).toBe(0);
      expect(JSON.stringify(fullState)).toBe(before);
    }
  });
});

describe('WP2-DOM-09 MVP-D07 safe leaf decorative removal', () => {
  it('removes only the leaf charm and its incoming attachment atomically', () => {
    const starter = starterState();
    const added = addOk(starter, 'instance-charm-remove');
    const before = JSON.stringify(added.nextState);
    const result = removeDecorativeCharm(added.nextState, catalog, { instanceId: 'instance-charm-remove' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Object.keys(result).sort()).toEqual(['affectedInstanceId', 'nextState', 'ok']);
    expect(result.affectedInstanceId).toBe('instance-charm-remove');
    expect(result.nextState.instances.map((instance) => instance.id)).toEqual([
      'instance-base',
      'instance-connector-top',
      'instance-chain',
      'instance-connector-bottom',
    ]);
    expect(result.nextState.attachments).toHaveLength(3);
    expectFrozenSuccess(result.nextState);
    expect(JSON.stringify(added.nextState)).toBe(before);
  });

  it('rejects unknown instance and all structural base/connector/chain instances', () => {
    const state = starterState();
    const before = JSON.stringify(state);
    expectFailure(
      removeDecorativeCharm(state, catalog, { instanceId: 'ghost-instance' }),
      'WP2-INSTANCE-NOT-FOUND',
    );
    for (const instanceId of ['instance-base', 'instance-connector-top', 'instance-chain', 'instance-connector-bottom']) {
      expectFailure(
        removeDecorativeCharm(state, catalog, { instanceId }),
        'WP2-STRUCTURAL-REMOVE-FORBIDDEN',
      );
    }
    expect(JSON.stringify(state)).toBe(before);
  });

  it('rejects dependent decorative parent with WP2-DEPENDENT-ATTACHMENTS and zero cascade', () => {
    const state = starterState();
    state.instances.push({ id: 'instance-parent-charm', productId: 'charm-02-crescent-moon-star', colorId: 'silver' });
    state.instances.push({ id: 'instance-child-charm', productId: 'charm-03-mini-star', colorId: 'silver' });
    state.attachments.push({
      parentInstance: 'instance-parent-charm',
      parentAnchor: 'top-bail',
      childInstance: 'instance-child-charm',
      childAnchor: 'top-bail',
      rotationOffset: [0, 0, 0, 1],
    });
    const before = JSON.stringify(state);
    expectFailure(
      removeDecorativeCharm(state, catalog, { instanceId: 'instance-parent-charm' }),
      'WP2-DEPENDENT-ATTACHMENTS',
    );
    expect(JSON.stringify(state)).toBe(before);
    expect(state.instances).toHaveLength(6);
    expect(state.attachments).toHaveLength(4);
  });
});

describe('WP2-DOM-10 swapBase Q1-B color preservation/fallback', () => {
  it('preserves current color when allowed and keeps structural links and attached charms', () => {
    const baseState = addOk(starterState(), 'instance-charm-keep').nextState;
    const before = JSON.stringify(baseState);
    const result = swapBase(baseState, catalog, { targetProductId: 'base-01-star-ring' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.affectedInstanceId).toBe('instance-base');
    expect(result.nextState.instances[0]).toEqual({
      id: 'instance-base',
      productId: 'base-01-star-ring',
      colorId: 'hitam',
    });
    expect(result.nextState.attachments).toEqual(baseState.attachments);
    expect(result.nextState.instances).toHaveLength(5);
    expectFrozenSuccess(result.nextState);
    expect(JSON.stringify(baseState)).toBe(before);
  });

  it('falls back to target defaultColorId when current color is disallowed and accepts explicit colors', () => {
    const recolored = setInstanceColor(starterState(), catalog, {
      instanceId: 'instance-base',
      targetColorId: 'birel',
    });
    expect(recolored.ok).toBe(true);
    if (!recolored.ok) return;

    const fallback = swapBase(recolored.nextState, catalog, { targetProductId: 'base-01-star-ring' });
    expect(fallback.ok).toBe(true);
    if (!fallback.ok) return;
    expect(fallback.nextState.instances[0]?.colorId).toBe('hitam');

    const explicit = swapBase(starterState(), catalog, {
      targetProductId: 'base-01-star-ring',
      targetColorId: 'kuning',
    });
    expect(explicit.ok).toBe(true);
    if (!explicit.ok) return;
    expect(explicit.nextState.instances[0]?.colorId).toBe('kuning');
  });

  it('rejects explicit disallowed color, wrong role and unknown product atomically', () => {
    const state = starterState();
    const before = JSON.stringify(state);
    expectFailure(
      swapBase(state, catalog, { targetProductId: 'base-01-star-ring', targetColorId: 'silver' }),
      'WP2-COLOR-NOT-ALLOWED',
    );
    expectFailure(
      swapBase(state, catalog, { targetProductId: 'chain-01-metal-extender-50mm' }),
      'WP2-INVALID-PRODUCT-ROLE',
    );
    expectFailure(swapBase(state, catalog, { targetProductId: 'ghost-product' }), 'WP2-PRODUCT-NOT-FOUND');
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe('WP2-DOM-11 swapChain fit and ascending re-map', () => {
  it('keeps occupied slots when they exist on the replacement chain', () => {
    const state = makeStateWithOccupiedSlots('chain-01-metal-extender-70mm', ['link-01', 'link-03', 'link-05']);
    const before = JSON.stringify(state);
    const result = swapChain(state, catalog, { targetProductId: 'chain-01-metal-extender-50mm' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.affectedInstanceId).toBe('instance-chain');
    const chain = result.nextState.instances.find((instance) => instance.id === 'instance-chain');
    expect(chain).toEqual({
      id: 'instance-chain',
      productId: 'chain-01-metal-extender-50mm',
      colorId: 'silver',
    });
    const decorativeAttachments = result.nextState.attachments.filter(
      (attachment) => attachment.parentInstance === 'instance-chain' && attachment.parentAnchor !== 'top-end',
    );
    expect(
      decorativeAttachments.map((attachment) => ({
        parentAnchor: attachment.parentAnchor,
        childInstance: attachment.childInstance,
        childAnchor: attachment.childAnchor,
        rotationOffset: attachment.rotationOffset,
      })),
    ).toEqual([
      {
        parentAnchor: 'link-01',
        childInstance: 'instance-pre-ring-1',
        childAnchor: 'inner',
        rotationOffset: [0, 0, 0, 1],
      },
      {
        parentAnchor: 'link-03',
        childInstance: 'instance-pre-ring-2',
        childAnchor: 'inner',
        rotationOffset: [0, 0, 0, 1],
      },
      {
        parentAnchor: 'link-05',
        childInstance: 'instance-pre-ring-3',
        childAnchor: 'inner',
        rotationOffset: [0, 0, 0, 1],
      },
    ]);
    const structuralLink = result.nextState.attachments.find(
      (attachment) =>
        attachment.parentInstance === 'instance-connector-top' && attachment.childInstance === 'instance-chain',
    );
    expect(structuralLink?.childAnchor).toBe('top-end');
    expectFrozenSuccess(result.nextState);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('applies Q1-B fallback, explicit color validation and wrong role rejection', () => {
    const fallback = swapChain(starterState(), catalog, { targetProductId: 'chain-02-plastic-oval' });
    expect(fallback.ok).toBe(true);
    if (!fallback.ok) return;
    expect(
      fallback.nextState.instances.find((instance) => instance.id === 'instance-chain')?.colorId,
    ).toBe('putih');

    const explicit = swapChain(starterState(), catalog, {
      targetProductId: 'chain-01-metal-extender-50mm',
      targetColorId: 'gold',
    });
    expect(explicit.ok).toBe(true);
    if (!explicit.ok) return;
    expect(
      explicit.nextState.instances.find((instance) => instance.id === 'instance-chain')?.colorId,
    ).toBe('gold');

    const state = starterState();
    const before = JSON.stringify(state);
    expectFailure(
      swapChain(state, catalog, {
        targetProductId: 'chain-01-metal-extender-50mm',
        targetColorId: 'putih',
      }),
      'WP2-COLOR-NOT-ALLOWED',
    );
    expectFailure(
      swapChain(state, catalog, { targetProductId: 'base-01-star-ring' }),
      'WP2-INVALID-PRODUCT-ROLE',
    );
    expect(JSON.stringify(state)).toBe(before);
  });

  it('fits the 14 occupied slots on metal and moves 4 plastic slots to metal', () => {
    const fullFifty = makeStateWithOccupiedSlots('chain-01-metal-extender-50mm', slotIds(14));
    const fiftySwap = swapChain(fullFifty, catalog, { targetProductId: 'chain-01-metal-extender-50mm' });
    expect(fiftySwap.ok).toBe(true);

    const fourOnPlastic = makeStateWithOccupiedSlots('chain-02-plastic-oval', ['link-01-left','link-01-right','link-02-left','link-02-right']);
    const plasticSwap = swapChain(fourOnPlastic, catalog, { targetProductId: 'chain-01-metal-extender-50mm' });
    expect(plasticSwap.ok).toBe(true);
    if (!plasticSwap.ok) return;
    expect(
      plasticSwap.nextState.attachments
        .filter((attachment) => attachment.parentInstance === 'instance-chain' && attachment.parentAnchor !== 'top-end')
        .map((attachment) => attachment.parentAnchor)
        .sort(),
    ).toEqual(['link-01', 'link-02', 'link-03', 'link-04']);
  });
});

describe('WP2-DOM-12 swapChain overflow reject with zero partial re-map', () => {
  it('rejects 9 occupied slots -> plastic capacity 8 atomically', () => {
    const state = makeStateWithOccupiedSlots('chain-01-metal-extender-70mm', slotIds(9));
    const before = JSON.stringify(state);
    const result = swapChain(state, catalog, { targetProductId: 'chain-02-plastic-oval' });
    expectFailure(result, 'WP2-CHAIN-CAPACITY-EXCEEDED');
    expect(JSON.stringify(state)).toBe(before);
    expect(
      state.attachments
        .filter((attachment) => attachment.parentInstance === 'instance-chain' && attachment.parentAnchor !== 'top-end')
        .map((attachment) => attachment.parentAnchor),
    ).toEqual(slotIds(9));
  });

  it('rejects 15 occupied slots -> 50mm capacity 14 atomically across repeated attempts', () => {
    const state = makeStateWithOccupiedSlots('chain-01-metal-extender-70mm', slotIds(15));
    const before = JSON.stringify(state);
    const result = swapChain(state, catalog, {
      targetProductId: 'chain-01-metal-extender-50mm',
      targetColorId: 'gold',
    });
    expectFailure(result, 'WP2-CHAIN-CAPACITY-EXCEEDED');
    expect(JSON.stringify(state)).toBe(before);
    const attemptedAgain = swapChain(state, catalog, { targetProductId: 'chain-01-metal-extender-50mm' });
    expectFailure(attemptedAgain, 'WP2-CHAIN-CAPACITY-EXCEEDED');
  });
});

describe('LICHÉRA swapCharm direct in-place replacement', () => {
  const withResinCharm = (colorId = 'lichera-violet-allure'): SemanticDesignState => {
    const added = addDecorativeCharm(starterState(), catalog, {
      productId: 'charm-lichera-letter-k',
      colorId,
      createInstanceId: () => 'instance-charm-swap',
    });
    if (!added.ok) throw new Error(`Expected charm add success, got ${added.reasonCode}`);
    return added.nextState;
  };

  it('replaces product and color on the exact instance, preserves attachments and is atomic', () => {
    const state = withResinCharm();
    const before = JSON.stringify(state);
    const result = swapCharm(state, catalog, {
      instanceId: 'instance-charm-swap',
      productId: 'charm-03-mini-star',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.affectedInstanceId).toBe('instance-charm-swap');
    expect(result.nextState.instances.find(instance => instance.id === 'instance-charm-swap')).toEqual({
      id: 'instance-charm-swap',
      productId: 'charm-03-mini-star',
      colorId: 'silver',
    });
    expect(result.nextState.attachments).toEqual(state.attachments);
    expect(result.nextState.instances.filter(instance => instance.id !== 'instance-charm-swap'))
      .toEqual(state.instances.filter(instance => instance.id !== 'instance-charm-swap'));
    expectFrozenSuccess(result.nextState);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('preserves the current color when allowed and falls back to the target default otherwise', () => {
    const state = withResinCharm('lichera-mystic-veil');
    const preserve = swapCharm(state, catalog, {
      instanceId: 'instance-charm-swap',
      productId: 'charm-lichera-letter-f',
    });
    expect(preserve.ok).toBe(true);
    if (!preserve.ok) return;
    expect(preserve.nextState.instances.find(instance => instance.id === 'instance-charm-swap')).toEqual({
      id: 'instance-charm-swap',
      productId: 'charm-lichera-letter-f',
      colorId: 'lichera-mystic-veil',
    });

    const explicit = swapCharm(preserve.nextState, catalog, {
      instanceId: 'instance-charm-swap',
      productId: 'charm-lichera-letter-a',
      colorId: 'lichera-black-forest',
    });
    expect(explicit.ok).toBe(true);
    if (!explicit.ok) return;
    expect(explicit.nextState.instances.find(instance => instance.id === 'instance-charm-swap')?.colorId)
      .toBe('lichera-black-forest');

    const metal = swapCharm(explicit.nextState, catalog, {
      instanceId: 'instance-charm-swap',
      productId: 'charm-01-double-starburst',
    });
    expect(metal.ok).toBe(true);
    if (!metal.ok) return;
    expect(metal.nextState.instances.find(instance => instance.id === 'instance-charm-swap')).toEqual({
      id: 'instance-charm-swap',
      productId: 'charm-01-double-starburst',
      colorId: 'silver',
    });
  });

  it('rejects missing/non-charm targets, unknown/unselectable/non-charm products and disallowed colors atomically', () => {
    const state = withResinCharm();
    const before = JSON.stringify(state);
    const unchanged = () => {
      expect(JSON.stringify(state)).toBe(before);
    };
    expectFailure(swapCharm(state, catalog, {
      instanceId: 'ghost-instance', productId: 'charm-03-mini-star',
    }), 'WP2-INSTANCE-NOT-FOUND');
    expectFailure(swapCharm(state, catalog, {
      instanceId: 'instance-base', productId: 'charm-03-mini-star',
    }), 'WP2-INVALID-PRODUCT-ROLE');
    expectFailure(swapCharm(state, catalog, {
      instanceId: 'instance-charm-swap', productId: 'ghost-product',
    }), 'WP2-PRODUCT-NOT-FOUND');
    expectFailure(swapCharm(state, catalog, {
      instanceId: 'instance-charm-swap', productId: 'base-01-star-ring',
    }), 'WP2-INVALID-PRODUCT-ROLE');
    expectFailure(swapCharm(state, catalog, {
      instanceId: 'instance-charm-swap', productId: 'charm-03-mini-star', colorId: 'gold',
    }), 'WP2-COLOR-NOT-ALLOWED');

    const tamperedManifest = JSON.parse(manifestJson) as Manifest;
    const charm = tamperedManifest.products.find(product => product.id === 'charm-03-mini-star');
    if (!charm) throw new Error('missing charm fixture');
    (charm as { selectable: boolean }).selectable = false;
    const tamperedCatalog = buildCatalogProjection(tamperedManifest);
    expectFailure(swapCharm(state, tamperedCatalog, {
      instanceId: 'instance-charm-swap', productId: 'charm-03-mini-star',
    }), 'WP2-PRODUCT-NOT-SELECTABLE');
    unchanged();
  });

  it('runs full semantic validation on the candidate and leaves input state untouched on failure', () => {
    const state = withResinCharm();
    const invalid = {
      ...state,
      instances: state.instances.map(instance => instance.id === 'instance-base'
        ? { ...instance, colorId: 'bogus-color' } : instance),
    };
    const before = JSON.stringify(invalid);
    const failure = swapCharm(invalid, catalog, {
      instanceId: 'instance-charm-swap', productId: 'charm-03-mini-star',
    });
    expectFailure(failure, 'WP2-COLOR-NOT-ALLOWED');
    expect(failure).toMatchObject({ stateUnchanged: true });
    expect(JSON.stringify(invalid)).toBe(before);
    if (failure.ok) return;
    expect(failure.message).toContain('bogus-color');
  });
});

describe('WP2-DOM-13 setInstanceColor including selectable connector', () => {
  it('changes connector-01-jump-ring color and other roles atomically', () => {
    const state = starterState();
    const before = JSON.stringify(state);
    const connector = setInstanceColor(state, catalog, {
      instanceId: 'instance-connector-top',
      targetColorId: 'gold',
    });
    expect(connector.ok).toBe(true);
    if (!connector.ok) return;
    expect(connector.affectedInstanceId).toBe('instance-connector-top');
    expect(connector.nextState.instances.find((instance) => instance.id === 'instance-connector-top')?.colorId).toBe(
      'gold',
    );
    expect(connector.nextState.instances.find((instance) => instance.id === 'instance-base')?.colorId).toBe('hitam');
    expectFrozenSuccess(connector.nextState);

    const base = setInstanceColor(connector.nextState, catalog, {
      instanceId: 'instance-base',
      targetColorId: 'birel',
    });
    expect(base.ok).toBe(true);
    if (!base.ok) return;
    expect(base.nextState.instances.find((instance) => instance.id === 'instance-base')?.colorId).toBe('birel');

    const chain = setInstanceColor(base.nextState, catalog, {
      instanceId: 'instance-chain',
      targetColorId: 'rose-gold',
    });
    expect(chain.ok).toBe(true);
    if (!chain.ok) return;
    expect(chain.nextState.instances.find((instance) => instance.id === 'instance-chain')?.colorId).toBe(
      'rose-gold',
    );
    expect(JSON.stringify(state)).toBe(before);
  });

  it('rejects unknown instance and disallowed color without mutation', () => {
    const state = starterState();
    const before = JSON.stringify(state);
    expectFailure(
      setInstanceColor(state, catalog, { instanceId: 'ghost-instance', targetColorId: 'silver' }),
      'WP2-INSTANCE-NOT-FOUND',
    );
    expectFailure(
      setInstanceColor(state, catalog, { instanceId: 'instance-connector-top', targetColorId: 'oren' }),
      'WP2-COLOR-NOT-ALLOWED',
    );
    expect(JSON.stringify(state)).toBe(before);
  });

  it('accepts a valid frozen nextState and preserves input even when input is deeply frozen', () => {
    const frozenState = deepFreeze(starterState());
    const result = setInstanceColor(frozenState, catalog, {
      instanceId: 'instance-connector-top',
      targetColorId: 'gold',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Object.isFrozen(result.nextState)).toBe(true);
    expect(result.nextState.instances.find((instance) => instance.id === 'instance-connector-top')?.colorId).toBe(
      'gold',
    );
  });
});

describe('CR-ASSET-03 modular assembly', () => {
  const ring = 'connector-01-jump-ring-6mm';
  const chain = 'chain-01-metal-extender-70mm';
  const charm = 'charm-03-mini-star';
  const bottom = 'instance-connector-bottom';
  function attach(state: SemanticDesignState, parentInstanceId: string, parentAnchorId: string,
    productId = ring, bridgeWithConnector = false) {
    return attachComponent(state, catalog, { parentInstanceId, parentAnchorId, productId, bridgeWithConnector,
      createInstanceId: ids => 'part-' + ids.length });
  }
  function next(result: CommandResult) {
    if (!result.ok) throw Error(result.reasonCode);
    expectFrozenSuccess(result.nextState);
    return result.nextState;
  }

  it('round-trips a manual branch and atomic bridge, pricing each independent ring', () => {
    const start = starterState();
    const manual = next(attach(start, 'instance-chain', 'link-02'));
    const nested = next(attach(manual, 'part-4', 'outer', chain));
    const result = attach(nested, 'part-5', 'link-01', charm, true);
    expect(result).toMatchObject({ bridgeInstanceId: 'part-6', affectedInstanceId: 'part-7' });
    const state = next(result);
    expect(state.instances[6]).toEqual({ id: 'part-6', productId: ring, colorId: 'silver' });
    expect(calculateSimulatedPricing(state, catalog)).toMatchObject({ totalIdr: 3030 + 80 + 350 + 80 + 400 });
    const painted = next(setInstanceColor(state, catalog, { instanceId: 'part-6', targetColorId: 'gold' }));
    expect(painted.instances[4].colorId).toBe('silver');
    const json = serializeSavedDesignV3Json(painted, catalog);
    if (!json.ok) throw Error(json.message);
    expect(restoreSavedDesignV3(start, json.json, catalog)).toEqual({ ok: true, design: painted });
    const ports = listAvailableAnchors(state, catalog, charm);
    expect(ports.some(p => p.instanceId === 'part-5' && p.anchorId === 'link-01')).toBe(false);
    expect(ports).toContainEqual({ instanceId: 'part-5', anchorId: 'bottom-end', canAttachDirectly: true, canAutoBridge: true });
    expect(listAvailableAnchors(state, catalog, 'missing')).toEqual([]);
  });

  it('rejects duplicate second IDs without leaving a bridge and uses bottom then links', () => {
    const start = starterState();
    const first = next(addDecorativeCharm(start, catalog, { productId: charm, createInstanceId: () => 'first' }));
    const before = JSON.stringify(first);
    expectFailure(addDecorativeCharm(first, catalog, { productId: charm, createInstanceId: () => 'same' }),
      'WP2-DUPLICATE-INSTANCE-ID');
    expect(JSON.stringify(first)).toBe(before);
    const second = next(addDecorativeCharm(first, catalog, { productId: charm, createInstanceId: ids => 'p' + ids.length }));
    expect(second.attachments.slice(-3).map(e => e.parentAnchor)).toEqual(['outer', 'link-01', 'outer']);
    expectFailure(attach(second, 'instance-chain', 'link-01'), 'WP2-ANCHOR-OCCUPIED');
  });

  it('protects the base, allows starter leaf removal and requires explicit subtree removal', () => {
    const start = starterState();
    expectFailure(removeComponent(start, catalog, { instanceId: 'instance-base', cascadeSubtree: true }),
      'WP2-STRUCTURAL-REMOVE-FORBIDDEN');
    expectFailure(removeComponent(start, catalog, { instanceId: 'instance-chain' }), 'WP2-DEPENDENT-ATTACHMENTS');
    const leaf = next(removeComponent(start, catalog, { instanceId: bottom }));
    expect(leaf.attachments).toHaveLength(2);
    const root = next(removeComponent(start, catalog, { instanceId: 'instance-connector-top', cascadeSubtree: true }));
    expect(root.instances).toEqual(start.instances.slice(0,1));
    expect(listAvailableAnchors(root,catalog).map(p => p.anchorId)).toEqual(['lower-eye']);
    expect(next(attach(root,'instance-base','lower-eye','connector-01-jump-ring-10mm')).instances).toHaveLength(2);
  });

  it('keeps nested end joints and remaps only displaced branches, rejecting overflow', () => {
    let state = next(attach(starterState(), bottom, 'outer', chain));
    for (const port of ['bottom-end','link-08','link-02','link-06','link-04']) {
      state = next(attach(state, 'part-4', port));
    }
    const request = { instanceId: 'part-4', targetProductId: 'chain-02-plastic-oval' };
    const swapped = next(swapChain(state, catalog, request));
    expect(swapped.attachments.slice(-6).map(e => e.parentAnchor))
      .toEqual(['outer','bottom-end','link-02-right','link-01-left','link-02-left','link-01-right']);
    expect(swapped.instances[2]).toEqual(state.instances[2]);
    for (const port of ['link-01','link-03','link-05','link-07']) state = next(attach(state,'part-4',port));
    const full = next(attach(state,'part-4','link-09'));
    expectFailure(swapChain(full,catalog,request), 'WP2-CHAIN-CAPACITY-EXCEEDED');
  });

  it.each(['depth','size'])('enforces %s at command, selector and restore boundaries', kind => {
    let state: SemanticDesignState = starterState();
    const depth = kind === 'depth';
    const limit = depth ? 13 : 32;
    const code = depth ? 'WP2-DEPTH-LIMIT' : 'WP2-INSTANCE-LIMIT';
    function port() {
      return listAvailableAnchors(state,catalog,ring).find(p => !depth || p.instanceId ===
        (state.instances.length === 4 ? bottom : state.instances.at(-1)!.id))!;
    }
    while (state.instances.length < limit - 1) {
      const p = port();
      state = next(attach(state,p.instanceId,p.anchorId, depth ? ring : chain));
    }
    const last = port();
    expect(last.canAutoBridge).toBe(false);
    expectFailure(attach(state,last.instanceId,last.anchorId,charm,true), code);
    state = next(attach(state,last.instanceId,last.anchorId));
    expect(restoreSavedDesignV3(state,state,catalog).ok).toBe(true);
    const parentInstance = state.instances.at(-1)!.id;
    expectFailure(attach(state,parentInstance,'outer'),code);
    const invalid = { ...state, instances: [...state.instances, { ...state.instances.at(-1)!, id: 'extra' }],
      attachments: [...state.attachments, { parentInstance, parentAnchor: 'outer', childInstance: 'extra',
        childAnchor: 'inner', rotationOffset: [0,0,0,1] }] };
    const result = restoreSavedDesignV3(state,invalid,catalog);
    if (result.ok) throw Error('Limit bypass');
    expect(result.reasonCode).toBe(code);
    expect(result.lastValidState).toBe(state);
  });
});

describe('Option B hub roles and bridge resolution', () => {
  const large = 'connector-01-jump-ring-10mm';
  const small = 'connector-01-jump-ring-6mm';
  const hub = 'connector-03-split-ring';
  const root = {...starterState(),instances:starterState().instances.slice(0,1),attachments:[]};
  function attach(state: SemanticDesignState, parent: string, port: string, productId: string,
    bridge = false, bridgeProductId?: string) {
    return attachComponent(state,catalog,{parentInstanceId:parent,parentAnchorId:port,productId,
      bridgeWithConnector:bridge,bridgeProductId,createInstanceId:ids => 'added-'+ids.length});
  }
  function next(result: CommandResult) {
    if (!result.ok) throw Error(result.reasonCode);
    return result.nextState;
  }
  it('preserves occupied side branches and blocks swaps to a single port', () => {
    const base = next(swapBase(starterState(),catalog,{targetProductId:hub}));
    const branch = next(attach(base,'instance-base','left-eye',small));
    expect(listAvailableAnchors(branch,catalog).filter(a => a.instanceId === 'instance-base')
      .map(a => a.anchorId)).toEqual(['right-eye']);
    expect(swapBase(branch,catalog,{targetProductId:'base-01-star-ring'}).ok).toBe(false);
    expect(branch.instances.at(-1)?.productId).toBe(small);
    expect(attach(branch,'instance-base','left-eye',large).ok).toBe(false);
    expect(attach(branch,'instance-base','inner',large).ok).toBe(false);
  });
  it('rejects the small ring on legacy bases through attach, bridge, availability, swap and restore', () => {
    const split = next(swapBase(root,catalog,{targetProductId:hub}));
    const withRing = next(attach(split,'instance-base','lower-eye',small));
    for (const product of catalog.products.slice(0,3)) {
      const base = next(swapBase(root,catalog,{targetProductId:product.id}));
      expect(attach(base,'instance-base','lower-eye',small).ok).toBe(false);
      expect(attach(base,'instance-base','lower-eye','charm-03-mini-star',true,small).ok).toBe(false);
      expect(listAvailableAnchors(base,catalog,small)[0].canAttachDirectly).toBe(false);
      expect(listAvailableAnchors(base,catalog,'charm-03-mini-star',small)[0].canAutoBridge).toBe(false);
      expect(swapBase(withRing,catalog,{targetProductId:product.id}).ok).toBe(false);
      const invalid = {...withRing,instances:[base.instances[0],withRing.instances[1]]};
      const restored = restoreSavedDesignV3(base,invalid,catalog);
      expect(restored.ok).toBe(false);
      if (!restored.ok) expect(restored.lastValidState).toBe(base);
    }
  });
  it('resolves automatic and explicit bridges by placement', () => {
    const base = next(swapBase(root,catalog,{targetProductId:hub}));
    const attached = next(attach(base,'instance-base','left-eye',hub));
    const figure = next(attach(base,'instance-base','right-eye','connector-02-figure-8'));
    for (const [state,parent,port,expected] of [
      [root,'instance-base','lower-eye',large], [base,'instance-base','lower-eye',large],
      [attached,'added-1','right-eye',small], [figure,'added-1','outer',large],
      [starterState(),'instance-chain','link-01',large], [starterState(),'instance-chain','link-19',small],
      [starterState(),'instance-connector-bottom','outer',small],
    ] as const) {
      const result = next(attach(state,parent,port,'charm-lichera-letter-k',true));
      expect(result.instances.at(-2)?.productId).toBe(expected);
    }
    for (const size of [large,small]) {
      const result = next(attach(base,'instance-base','lower-eye','charm-lichera-letter-o',true,size));
      expect(result.instances.at(-2)?.productId).toBe(size);
    }
    expect(attach(base,'instance-base','lower-eye','charm-lichera-letter-o',true,hub).ok).toBe(false);
  });
});

it('remaps branches to the four metal slots and rejects overflow atomically', () => {
  const targetProductId = 'chain-01-metal-extender-4link';
  const state = makeStateWithOccupiedSlots('chain-01-metal-extender-70mm',['link-02','link-07','link-12','link-19']);
  const swapped = swapChain(state,catalog,{ targetProductId });
  expect(swapped.ok).toBe(true);
  if (!swapped.ok) throw Error(swapped.message);
  expect(swapped.nextState.attachments.slice(2).map(edge => edge.parentAnchor))
    .toEqual(['link-02','link-01','link-03','link-04']);
  expect(swapped.nextState.instances.slice(3)).toEqual(state.instances.slice(3));
  const overflow = makeStateWithOccupiedSlots('chain-01-metal-extender-70mm',slotIds(5));
  const before = JSON.stringify(overflow);
  expectFailure(swapChain(overflow,catalog,{ targetProductId }),'WP2-CHAIN-CAPACITY-EXCEEDED');
  expect(JSON.stringify(overflow)).toBe(before);
});

it.each([
  ['chain-01-metal-extender-70mm','link-01'],
  ['chain-01-metal-extender-70mm','link-02'],
  ['chain-02-plastic-oval','link-01-left'],
  ['chain-02-plastic-oval','link-01-right'],
  ['chain-02-plastic-oval','link-02-left'],
  ['chain-02-plastic-oval','link-02-right'],
])('enforces the 10 mm Dreamy Cloud bridge on %s %s', (targetProductId,parentAnchorId) => {
  const swapped = swapChain(starterState(),catalog,{targetProductId});
  if (!swapped.ok) throw Error(swapped.message);
  const state = swapped.nextState;
  const request = {
    parentInstanceId:'instance-chain', parentAnchorId,
    productId:'charm-lichera-letter-o', createInstanceId:(ids: readonly string[]) => 'dreamy-' + ids.length,
  };
  const port = listAvailableAnchors(state,catalog,request.productId).find(a =>
    a.instanceId === request.parentInstanceId && a.anchorId === request.parentAnchorId);
  expect(port).toMatchObject({canAttachDirectly:false,canAutoBridge:true});
  const size = 'connector-01-jump-ring-6mm';
  expect(listAvailableAnchors(state,catalog,request.productId,size).some(a =>
    a.instanceId === request.parentInstanceId && a.anchorId === parentAnchorId)).toBe(false);
  const before = JSON.stringify(state);
  expectFailure(attachComponent(state,catalog,request),'WP2-RULE-NOT-ALLOWED');
  expect(attachComponent(state,catalog,{...request,bridgeWithConnector:true,
    bridgeProductId:'connector-01-jump-ring-6mm'}).ok).toBe(false);
  const bridged = attachComponent(state,catalog,{...request,bridgeWithConnector:true});
  expect(bridged.ok).toBe(true);
  if (!bridged.ok) throw Error(bridged.message);
  expect(bridged.nextState.instances.at(-2)?.productId).toBe('connector-01-jump-ring-10mm');
  const invalid = structuredClone(bridged.nextState);
  const instances = invalid.instances.map((instance,index) => index === invalid.instances.length-2
    ? {...instance,productId:'connector-01-jump-ring-6mm'} : instance);
  const undersized = {...invalid,instances};
  expect(validateSemanticDesign(undersized,catalog)).toMatchObject({
    ok:false,errors:expect.arrayContaining([expect.objectContaining({code:'WP2-RULE-NOT-ALLOWED'})]),
  });
  const restored = restoreSavedDesignV3(state,undersized,catalog);
  expect(restored).toMatchObject({ok:false,reasonCode:'WP2-RULE-NOT-ALLOWED'});
  if (restored.ok) throw Error('Unexpected restore success');
  expect(restored.lastValidState).toBe(state);
  expect(JSON.stringify(state)).toBe(before);
});

describe('Option A direct charm rejection', () => {
  const hub = 'connector-03-split-ring';
  const candidates = [
    ['root', hub, 'lower-eye'], ['root', hub, 'left-eye'], ['root', hub, 'right-eye'],
    ['connector', hub, 'lower-eye'], ['connector', hub, 'left-eye'], ['connector', hub, 'right-eye'],
    ['connector', 'connector-02-figure-8', 'outer'],
    ['chain', 'chain-01-metal-extender-50mm', 'link-14'],
    ['chain', 'chain-01-metal-extender-70mm', 'link-19'],
    ['chain', 'chain-01-metal-extender-4link', 'link-04'],
    ['chain', 'chain-02-plastic-oval', 'link-04-right'],
  ];
  function next(result: CommandResult) {
    if (!result.ok) throw Error(result.message);
    return result.nextState;
  }

  it.each(candidates)('requires a bridge on %s %s / %s', (role, parentProductId, parentAnchorId) => {
    const start = starterState();
    let state: SemanticDesignState;
    let parentInstanceId: string;
    if (role === 'root') {
      state = next(swapBase({ ...start, instances: start.instances.slice(0, 1), attachments: [] },
        catalog, { targetProductId: parentProductId }));
      parentInstanceId = 'instance-base';
    } else if (role === 'connector') {
      parentInstanceId = 'part';
      state = next(attachComponent(start, catalog, {
        parentInstanceId: 'instance-connector-bottom', parentAnchorId: 'outer',
        productId: parentProductId, createInstanceId: () => parentInstanceId,
      }));
    } else {
      state = next(swapChain(start, catalog, { targetProductId: parentProductId }));
      parentInstanceId = 'instance-chain';
    }
    const before = JSON.stringify(state);
    const productId = 'charm-03-mini-star';
    const request = { parentInstanceId, parentAnchorId, productId, createInstanceId: (ids: readonly string[]) => 'part-' + ids.length };
    const port = listAvailableAnchors(state, catalog, productId).find(anchor =>
      anchor.instanceId === parentInstanceId && anchor.anchorId === parentAnchorId);
    expect(port).toMatchObject({ canAttachDirectly: false, canAutoBridge: true });
    expectFailure(attachComponent(state, catalog, request), 'WP2-RULE-NOT-ALLOWED');
    expect(attachComponent(state, catalog, { ...request, bridgeWithConnector: true }).ok).toBe(true);
    const tampered = {
      ...state,
      instances: [...state.instances, { id: 'unbridged', productId, colorId: 'silver' }],
      attachments: [...state.attachments, {
        parentInstance: parentInstanceId, parentAnchor: parentAnchorId,
        childInstance: 'unbridged', childAnchor: 'top-bail', rotationOffset: [0, 0, 0, 1],
      }],
    };
    expect(validateSemanticDesign(tampered, catalog)).toMatchObject({
      ok: false, errors: expect.arrayContaining([expect.objectContaining({ code: 'WP2-RULE-NOT-ALLOWED' })]),
    });
    const restored = restoreSavedDesignV3(state, JSON.stringify(tampered), catalog);
    expect(restored.ok).toBe(false);
    if (restored.ok) throw Error('Unexpected restore success');
    expect(restored.lastValidState).toBe(state);
    expect(restored.reasonCode).toBe('WP2-RULE-NOT-ALLOWED');
    expect(JSON.stringify(state)).toBe(before);
  });
});

it('keeps a clear 6 mm end-slot branch and rejects a swap into a blocked 6 mm joint', () => {
  const starter = starterState();
  const short = swapChain(starter, catalog, { targetProductId: 'chain-01-metal-extender-4link' });
  if (!short.ok) throw Error(short.message);
  const state = short.nextState;
  const request = {
    parentInstanceId: 'instance-chain', parentAnchorId: 'link-04',
    productId: 'charm-lichera-letter-f', colorId: 'lichera-dark-galaxy',
    bridgeWithConnector: true, bridgeProductId: 'connector-01-jump-ring-6mm',
    createInstanceId: (ids: readonly string[]) => 'end-slot-' + ids.length,
  };
  const branch = attachComponent(state, catalog, request);
  if (!branch.ok) throw Error(branch.message);
  const before = JSON.stringify(branch.nextState);
  expectFailure(swapChain(branch.nextState, catalog, {
    targetProductId: 'chain-01-metal-extender-70mm',
  }), 'WP2-RULE-NOT-ALLOWED');
  expect(JSON.stringify(branch.nextState)).toBe(before);
  const movedBase = swapBase(branch.nextState, catalog, { targetProductId: 'base-04-lobster-clasp' });
  if (!movedBase.ok) throw Error(movedBase.message);
  expect(movedBase.nextState.attachments).toEqual(branch.nextState.attachments);
});

it('keeps all K designs on the same plastic bridge policy', () => {
  const swapped = swapChain(starterState(), catalog, { targetProductId: 'chain-02-plastic-oval' });
  if (!swapped.ok) throw Error(swapped.message);
  const state = swapped.nextState;
  const request = {
    parentInstanceId: 'instance-chain', parentAnchorId: 'link-03-left',
    productId: 'charm-lichera-letter-k', bridgeWithConnector: true,
    bridgeProductId: 'connector-01-jump-ring-6mm',
    createInstanceId: (ids: readonly string[]) => 'k-variant-' + ids.length,
  };
  const port = (colorId: string) => listAvailableAnchors(state,catalog,request.productId,request.bridgeProductId,colorId)
    .find(a => a.instanceId === request.parentInstanceId && a.anchorId === request.parentAnchorId);
  expect(port('lichera-mystic-veil')).toBeUndefined();
  expect(port('lichera-violet-allure')).toBeUndefined();
  expectFailure(attachComponent(state,catalog,{...request,colorId:'lichera-violet-allure'}), 'WP2-INVALID-PRODUCT-ROLE');
  const auto = attachComponent(state,catalog,{
    ...request,bridgeProductId:undefined,colorId:'lichera-mystic-veil',
  });
  if (!auto.ok) throw Error(auto.message);
  expect(auto.nextState.instances.find(i => i.id === auto.bridgeInstanceId)?.productId).toBe('connector-01-jump-ring-10mm');
  for (const { colorId } of catalog.productById[request.productId].allowedColors) {
    const changed = setInstanceColor(auto.nextState,catalog,{instanceId:auto.affectedInstanceId,targetColorId:colorId});
    expect(changed).toMatchObject({ ok: true });
    if (changed.ok) expect(changed.nextState.attachments).toEqual(auto.nextState.attachments);
  }
});

it('uses a bridge when the chainless placement helper reaches an occupied resin ring', () => {
  const gold = manifest.initialSavedDesignV3;
  const top = 'instance-connector-top';
  const state = { ...gold, instances: gold.instances.slice(0,2), attachments: gold.attachments.slice(0,1) };
  const direct = attachComponent(state, catalog, {
    parentInstanceId: top, parentAnchorId: 'outer-2', productId: 'charm-lichera-letter-k',
    colorId: 'lichera-violet-allure', createInstanceId: () => 'direct-resin',
  });
  if (!direct.ok) throw Error(direct.message);
  const result = addDecorativeCharm(direct.nextState, catalog, {
    productId: 'charm-lichera-letter-o', colorId: 'lichera-dreamy-cloud',
    createInstanceId: ids => 'added-' + ids.length,
  });
  expect(result).toMatchObject({ ok: true, nextState: { attachments: expect.arrayContaining([
    expect.objectContaining({ parentInstance: top, parentAnchor: 'outer', childAnchor: 'inner' }),
    expect.objectContaining({ parentInstance: 'added-3', childAnchor: 'top-bail' }),
  ]) } });
});
