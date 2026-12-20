/**
 * Pure deterministic simulated IDR pricing selector (WP-2).
 * Pricing is derived only from committed semantic state and catalog prices.
 */
import type { CatalogProjection } from './controlledData';
import type { SemanticDesignState } from './semanticState';

export interface InstanceSimulatedPrice {
  readonly instanceId: string;
  readonly productId: string;
  readonly colorId: string;
  readonly unitPriceIdr: number;
}

export interface SimulatedPricingBreakdown {
  readonly ok: true;
  readonly perInstance: readonly InstanceSimulatedPrice[];
  readonly totalIdr: number;
}

export type SimulatedPricingResult =
  | SimulatedPricingBreakdown
  | {
      readonly ok: false;
      readonly reasonCode: 'WP2-PRICING-UNKNOWN-PRODUCT';
      readonly message: string;
    };

export function calculateSimulatedPricing(
  designState: SemanticDesignState,
  catalog: CatalogProjection,
): SimulatedPricingResult {
  const perInstance: InstanceSimulatedPrice[] = [];
  let totalIdr = 0;

  for (const instance of designState.instances) {
    const product = catalog.products.find((candidate) => candidate.id === instance.productId);
    if (!product) {
      return {
        ok: false,
        reasonCode: 'WP2-PRICING-UNKNOWN-PRODUCT',
        message: `Unknown productId "${instance.productId}" for instance "${instance.id}"`,
      };
    }
    perInstance.push({
      instanceId: instance.id,
      productId: instance.productId,
      colorId: instance.colorId,
      unitPriceIdr: product.unitPriceIdr,
    });
    totalIdr += product.unitPriceIdr;
  }

  return {
    ok: true,
    perInstance,
    totalIdr,
  };
}
