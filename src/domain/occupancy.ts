/**
 * Dynamic chain occupancy evaluator (WP-2).
 * Slot capacity and order come only from the active chain product anchors.
 */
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

export function evaluateChainOccupancy(state: SemanticDesignState, catalog: CatalogProjection): OccupancyResult {
  const chainInstanceId = catalog.decorativePlacementPolicy.targetInstanceId;
  const chainInstance = state.instances.find((instance) => instance.id === chainInstanceId);
  if (!chainInstance) {
    return commandFailure('WP2-INSTANCE-NOT-FOUND', `Missing active chain instance ${chainInstanceId}`);
  }
  const chainProduct = findProduct(catalog, chainInstance.productId);
  if (!chainProduct) {
    return commandFailure('WP2-PRODUCT-NOT-FOUND', `Unknown active chain product ${chainInstance.productId}`);
  }

  const slotAnchorIds = chainProduct.anchors
    .filter((anchor) => anchor.anchorRole === 'decorative-slot')
    .map((anchor) => anchor.id)
    .sort(compareStrings);
  const slotAnchorSet = new Set(slotAnchorIds);
  const occupiedSet = new Set<string>();

  for (const attachment of state.attachments) {
    if (attachment.parentInstance === chainInstanceId && slotAnchorSet.has(attachment.parentAnchor)) {
      occupiedSet.add(attachment.parentAnchor);
    }
  }

  const occupiedAnchorIds = [...occupiedSet].sort(compareStrings);
  const occupiedLookup = new Set(occupiedAnchorIds);
  const availableAnchorIds = slotAnchorIds.filter((anchorId) => !occupiedLookup.has(anchorId));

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
