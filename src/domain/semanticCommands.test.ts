import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { attachComponent, removeComponent } from './semanticCommands';
import { listAvailableAnchors } from './occupancy';
import { calculateSimulatedPricing } from './simulatedPricing';
import { restoreSavedDesignV3 } from './savedDesignRestore';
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
  JSON.parse(
    readFileSync(resolve(process.cwd(), 'src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json'), 'utf8'),
  ) as MutableState;

const makeStateWithCharms = (chainProductId: string, anchorIds: readonly string[]): MutableState => {
  const state = starterState();
  const chain = state.instances.find((instance) => instance.id === 'instance-chain');
  const product = catalog.products.find((candidate) => candidate.id === chainProductId);
  if (!chain || !product) throw new Error(`Missing chain fixture ${chainProductId}`);
  state.instances.pop();
  state.attachments.pop();
  chain.productId = chainProductId;
  chain.colorId = product.defaultColorId;
  anchorIds.forEach((anchorId, index) => {
    const instanceId = `instance-pre-charm-${index + 1}`;
    state.instances.push({ id: instanceId, productId: 'charm-03-mini-star', colorId: 'silver' });
    state.attachments.push({
      parentInstance: 'instance-chain',
      parentAnchor: anchorId,
      childInstance: instanceId,
      childAnchor: 'top-bail',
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
      addDecorativeCharm(state, catalog, { productId: 'connector-01-jump-ring', createInstanceId }),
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

    const fullState = makeStateWithCharms('chain-01-metal-extender-70mm', slotIds(19));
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
    const gapState = makeStateWithCharms('chain-01-metal-extender-70mm', ['link-01', 'link-03', 'link-05']);
    const gapAdd = addOk(gapState, 'instance-gap-next');
    expect(gapAdd.selectedAnchorId).toBe('link-02');

    const fiftyState = makeStateWithCharms('chain-01-metal-extender-50mm', slotIds(13));
    const fiftyAdd = addOk(fiftyState, 'instance-final-50');
    expect(fiftyAdd.selectedAnchorId).toBe('link-14');

    const seventyState = makeStateWithCharms('chain-01-metal-extender-70mm', slotIds(18));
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
      const fullState = makeStateWithCharms(chainProductId, catalog.productById[chainProductId].chainLinks!.links.flatMap(l => l.slotAnchorIds));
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
    const state = makeStateWithCharms('chain-01-metal-extender-70mm', ['link-01', 'link-03', 'link-05']);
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
        childInstance: 'instance-pre-charm-1',
        childAnchor: 'top-bail',
        rotationOffset: [0, 0, 0, 1],
      },
      {
        parentAnchor: 'link-03',
        childInstance: 'instance-pre-charm-2',
        childAnchor: 'top-bail',
        rotationOffset: [0, 0, 0, 1],
      },
      {
        parentAnchor: 'link-05',
        childInstance: 'instance-pre-charm-3',
        childAnchor: 'top-bail',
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

  it('fits the 14 charms on metal and moves 4 plastic slots to metal', () => {
    const fullFifty = makeStateWithCharms('chain-01-metal-extender-50mm', slotIds(14));
    const fiftySwap = swapChain(fullFifty, catalog, { targetProductId: 'chain-01-metal-extender-50mm' });
    expect(fiftySwap.ok).toBe(true);

    const fourOnPlastic = makeStateWithCharms('chain-02-plastic-oval', ['link-01-left','link-01-right','link-02-left','link-02-right']);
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
  it('rejects 9 charms -> plastic capacity 8 atomically', () => {
    const state = makeStateWithCharms('chain-01-metal-extender-70mm', slotIds(9));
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

  it('rejects 15 charms -> 50mm capacity 14 atomically across repeated attempts', () => {
    const state = makeStateWithCharms('chain-01-metal-extender-70mm', slotIds(15));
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

describe('WP2-DOM-13 setInstanceColor including selectable connector', () => {
  it('changes connector-01-jump-ring color and other roles atomically', () => {
    const state = starterState();
    const before = JSON.stringify(state);
    const connector = setInstanceColor(state, catalog, {
      instanceId: 'instance-connector-top',
      targetColorId: 'emas',
    });
    expect(connector.ok).toBe(true);
    if (!connector.ok) return;
    expect(connector.affectedInstanceId).toBe('instance-connector-top');
    expect(connector.nextState.instances.find((instance) => instance.id === 'instance-connector-top')?.colorId).toBe(
      'emas',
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
      setInstanceColor(state, catalog, { instanceId: 'instance-connector-top', targetColorId: 'silver' }),
      'WP2-COLOR-NOT-ALLOWED',
    );
    expect(JSON.stringify(state)).toBe(before);
  });

  it('accepts a valid frozen nextState and preserves input even when input is deeply frozen', () => {
    const frozenState = deepFreeze(starterState());
    const result = setInstanceColor(frozenState, catalog, {
      instanceId: 'instance-connector-top',
      targetColorId: 'oren',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Object.isFrozen(result.nextState)).toBe(true);
    expect(result.nextState.instances.find((instance) => instance.id === 'instance-connector-top')?.colorId).toBe(
      'oren',
    );
  });
});

describe('CR-ASSET-03 modular assembly', () => {
  const ring = 'connector-01-jump-ring';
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
    expect(state.instances[6]).toEqual({ id: 'part-6', productId: ring, colorId: 'abu-abu' });
    expect(calculateSimulatedPricing(state, catalog)).toMatchObject({ totalIdr: 2990 + 70 + 350 + 70 + 400 });
    const painted = next(setInstanceColor(state, catalog, { instanceId: 'part-6', targetColorId: 'emas' }));
    expect(painted.instances[4].colorId).toBe('abu-abu');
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
    expect(next(attach(root,'instance-base','lower-eye')).instances).toHaveLength(2);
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
