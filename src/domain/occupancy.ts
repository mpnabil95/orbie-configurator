/**
 * Dynamic chain occupancy evaluator (WP-2).
 * Slot capacity and order come only from the active chain product anchors.
 */
import { deepFreeze } from './catalogProjection';
import { allowedPair, inputAnchor, outputAnchor, treeDepths, validateSemanticDesign, requiresBridge, requiresLargeBridge, requiresResinSiblingBridge, SMALL_RING, permitsChild, bridgeFor, MAX_DEPTH, MAX_INSTANCES } from './semanticGraph';
import type { CatalogProjection, Product } from './controlledData';
import {
  commandFailure,
  type CommandFailure,
  type SemanticDesignState,
} from './semanticState';

export interface ChainOccupancy {
  readonly chainInstanceId: string;
  readonly chainProductId: string;
  readonly slotAnchorIds: readonly string[];
  readonly capacity: number;
  readonly occupiedAnchorIds: readonly string[];
  readonly availableAnchorIds: readonly string[];
  readonly occupancyCount: number;
}

export type OccupancyResult =
  | { readonly ok: true; readonly occupancy: ChainOccupancy }
  | CommandFailure;

function compareStrings(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function findProduct(catalog: CatalogProjection, productId: string): Product | undefined {
  return catalog.products.find((product) => product.id === productId);
}

export function firstChainId(state: SemanticDesignState, catalog: CatalogProjection): string | undefined {
  return state.instances.find(instance => catalog.productById[instance.productId]?.role === 'chain')?.id;
}

export function evaluateChainOccupancy(state: SemanticDesignState, catalog: CatalogProjection,
  chainInstanceId = firstChainId(state, catalog)): OccupancyResult {
  const chainInstance = state.instances.find((instance) => instance.id === chainInstanceId);
  if (!chainInstance || chainInstanceId === undefined) {
    return commandFailure('WP2-INSTANCE-NOT-FOUND', `Missing active chain instance ${chainInstanceId}`);
  }
  const chainProduct = findProduct(catalog, chainInstance.productId);
  if (!chainProduct) {
    return commandFailure('WP2-PRODUCT-NOT-FOUND', `Unknown active chain product ${chainInstance.productId}`);
  }

  if (chainProduct.role !== 'chain') return commandFailure('WP2-INVALID-PRODUCT-ROLE', chainInstanceId);

  const slotAnchorIds = chainProduct.anchors
    .filter((anchor) => anchor.anchorRole === 'decorative-slot')
    .map((anchor) => anchor.id);
  const slotAnchorSet = new Set(slotAnchorIds);
  const occupiedSet = new Set<string>();

  for (const attachment of state.attachments) {
    if (attachment.parentInstance === chainInstanceId && slotAnchorSet.has(attachment.parentAnchor)) {
      occupiedSet.add(attachment.parentAnchor);
    }
  }

  const occupiedAnchorIds = slotAnchorIds.filter(id => occupiedSet.has(id));
  const availableAnchorIds = slotAnchorIds.filter((anchorId) => !occupiedSet.has(anchorId));

  return {
    ok: true,
    occupancy: {
      chainInstanceId,
      chainProductId: chainProduct.id,
      slotAnchorIds,
      capacity: slotAnchorIds.length,
      occupiedAnchorIds,
      availableAnchorIds,
      occupancyCount: occupiedAnchorIds.length,
    },
  };
}

export function selectFirstAvailableAnchor(occupancy: ChainOccupancy): string | undefined {
  return occupancy.availableAnchorIds[0];
}

export interface AvailableAnchor {
  readonly instanceId: string;
  readonly anchorId: string;
  readonly canAttachDirectly: boolean;
  readonly canAutoBridge: boolean;
}

export function listAvailableAnchors(state: SemanticDesignState, catalog: CatalogProjection,
  filterProductId?: string, bridgeProductId?: string, filterColorId?: string): readonly AvailableAnchor[] {
  if (!validateSemanticDesign(state, catalog).ok) return Object.freeze([]);
  const targets = catalog.products.filter(p => p.selectable && p.role !== 'base' &&
    (filterProductId === undefined || p.id === filterProductId) &&
    (filterColorId === undefined || p.allowedColors.some(color => color.colorId === filterColorId)));
  const depths = treeDepths(state);
  const ports: AvailableAnchor[] = [];
  for (const [instanceId, depth] of depths) {
    const slots = Math.min(MAX_DEPTH - depth, MAX_INSTANCES - state.instances.length);
    if (slots < 1) continue;
    const instance = state.instances.find(i => i.id === instanceId)!;
    const product = findProduct(catalog, instance.productId)!;
    const incoming = state.attachments.find(e => e.childInstance === instanceId);
    const grandparent = incoming && state.instances.find(i => i.id === incoming.parentInstance);
    for (const anchor of product.anchors) {
      if (!outputAnchor(product, anchor) || state.attachments.some(e =>
        e.parentInstance === instanceId && e.parentAnchor === anchor.id)) continue;
      const canAttachDirectly = targets.some(target => {
        const input = inputAnchor(target);
        const undersized = product.id === SMALL_RING && grandparent && incoming &&
          requiresLargeBridge(grandparent.productId,incoming.parentAnchor,target.id,filterColorId ?? target.defaultColorId);
        return input && !undersized && permitsChild(product,target.id) &&
          !requiresBridge(product,anchor,target) &&
          !requiresResinSiblingBridge(state,instanceId,product.id,anchor.id,target.id) && allowedPair(catalog, anchor, input);
      });
      const canAutoBridge = slots >= 2 && targets.some(target => {
        const largeRequired = requiresLargeBridge(product.id,anchor.id,target.id,filterColorId ?? target.defaultColorId);
        const bridgeId = bridgeFor(instanceId,product.id,bridgeProductId,largeRequired);
        const ring = bridgeId && findProduct(catalog,bridgeId);
        if (!ring || !ring.selectable || !permitsChild(product,ring.id)) return false;
        const inner = inputAnchor(ring);
        const outer = ring.anchors.find(a => a.id === 'outer');
        const input = inputAnchor(target);
        return !!(inner && outer && input && allowedPair(catalog, anchor, inner) && allowedPair(catalog, outer, input));
      });
      if (canAttachDirectly || canAutoBridge) ports.push({ instanceId, anchorId: anchor.id, canAttachDirectly, canAutoBridge });
    }
  }
  return deepFreeze(ports.sort((a,b) => compareStrings(a.instanceId,b.instanceId)));
}
