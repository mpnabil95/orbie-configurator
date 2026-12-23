/**
 * Pure read-only catalog projection builder (WP-1).
 * Input must already have passed validateManifestAndStarter.
 */
import type { CatalogProjection, Manifest, Product, ValidatedReferenceContext } from './controlledData';
import { deriveStarterSimulatedPriceIdr } from './validateControlledData';

export function deepFreeze<T>(value: T): T {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) {
    return value;
  }
  if (Object.isFrozen(value)) {
    return value;
  }
  Object.freeze(value);
  for (const key of Object.keys(value as Record<string, unknown>)) {
    deepFreeze((value as Record<string, unknown>)[key]);
  }
  return value;
}

export function assetPaths(product: Product): string[] {
  return product.variantPaths ? Object.values(product.variantPaths) : [product.glbPath];
}

export function buildCatalogProjection(manifest: Manifest): CatalogProjection {
  const products = manifest.products;
  const productById: Record<string, CatalogProjection['products'][number]> = {};
  for (const product of products) {
    productById[product.id] = product;
  }
  const uniqueColorIds = [...new Set(products.flatMap((p) => p.allowedColors.map((c) => c.colorId)))].sort();
  return {
    identities: {
      catalogId: manifest.fixtureIdentity.catalogId,
      catalogVersion: manifest.fixtureIdentity.catalogVersion,
      starterId: manifest.fixtureIdentity.starterId,
      fixtureVersion: manifest.fixtureIdentity.fixtureVersion,
      designSchemaVersion: manifest.fixtureIdentity.designSchemaVersion,
    },
    products,
    selectableCards: products.filter((p) => p.selectable === true),
    productById,
    uniqueColorIds,
    totalColorCombinations: products.reduce((n, p) => n + p.allowedColors.length, 0),
    totalAnchors: products.reduce((n, p) => n + p.anchors.length, 0),
    rules: manifest.digitalCompatibilityRules,
    decorativePlacementPolicy: manifest.digitalDecorativePlacementPolicy,
    coordinateSystem: manifest.coordinateSystem,
  };
}

/** Build the deeply immutable validated context. Caller must have validated first. */
export function buildValidatedContext(
  manifest: Manifest,
  integrity: ValidatedReferenceContext['integrity'],
): ValidatedReferenceContext {
  const price = deriveStarterSimulatedPriceIdr(manifest.initialSavedDesignV3, manifest.products);
  if (price === undefined) {
    throw new Error('Cannot derive starter price: starter references unknown product');
  }
  const context: ValidatedReferenceContext = {
    identities: {
      catalogId: manifest.fixtureIdentity.catalogId,
      catalogVersion: manifest.fixtureIdentity.catalogVersion,
      starterId: manifest.fixtureIdentity.starterId,
      fixtureVersion: manifest.fixtureIdentity.fixtureVersion,
      designSchemaVersion: manifest.fixtureIdentity.designSchemaVersion,
    },
    catalog: buildCatalogProjection(manifest),
    starter: manifest.initialSavedDesignV3,
    starterSimulatedPriceIdr: price,
    integrity,
  };
  return deepFreeze(context);
}
