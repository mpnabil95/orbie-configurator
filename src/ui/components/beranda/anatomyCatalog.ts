import type {
  AllowedColor,
  CatalogProjection,
  Product,
  ProductRole,
} from '../../../domain/controlledData';

export interface AnatomyRoleConfig {
  readonly role: ProductRole;
  readonly num: string;
  readonly productId: string;
  readonly code: string;
}

/** Urutan perakitan ORBIÉ: Base → Connector → Chain → Charm. */
export const ANATOMY_ROLE_CONFIGS: readonly AnatomyRoleConfig[] = [
  {
    role: 'base',
    num: '01',
    productId: 'base-03-heart-carabiner',
    code: 'BASE_03',
  },
  {
    role: 'connector',
    num: '02',
    productId: 'connector-01-jump-ring-10mm',
    code: 'CONNECTOR_01_10MM',
  },
  {
    role: 'chain',
    num: '03',
    productId: 'chain-01-metal-extender-70mm',
    code: 'CHAIN_01_LINK',
  },
  {
    role: 'charm',
    num: '04',
    productId: 'charm-02-crescent-moon-star',
    code: 'CHARM_02',
  },
] as const;

export const DEFAULT_ANATOMY_ROLE: ProductRole = 'charm';

export function getAnatomyRoleConfig(role: ProductRole): AnatomyRoleConfig {
  const config = ANATOMY_ROLE_CONFIGS.find((item) => item.role === role);
  if (!config) {
    throw new Error(`Unknown anatomy role: ${role}`);
  }
  return config;
}

export function getAnatomyProduct(
  catalog: Pick<CatalogProjection, 'productById'>,
  role: ProductRole,
): Product | undefined {
  const config = getAnatomyRoleConfig(role);
  return catalog.productById[config.productId];
}

export function countDecorativeSlots(product: Product): number {
  return product.anchors.filter((anchor) => anchor.anchorRole === 'decorative-slot').length;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** Format dimensi heterogen manifest tanpa mengarang field baru. */
export function formatReferenceDimensions(product: Product): string | null {
  const dimensions = product.dimensionsMm;
  const height = finiteNumber(dimensions.height);
  const width = finiteNumber(dimensions.width);
  const outerDiameter = finiteNumber(dimensions.outerDiameter);
  const length = finiteNumber(dimensions.length);

  if (height !== null && width !== null) {
    return `${height} × ${width} mm`;
  }
  if (outerDiameter !== null) {
    return `Ø ${outerDiameter} mm`;
  }
  if (length !== null) {
    return `${length} mm`;
  }
  return null;
}

export function resolveActiveColor(
  product: Product | undefined,
  colorId: string | null,
): AllowedColor | undefined {
  if (!product) return undefined;

  return (
    product.allowedColors.find((color) => color.colorId === colorId) ??
    product.allowedColors.find((color) => color.colorId === product.defaultColorId)
  );
}
