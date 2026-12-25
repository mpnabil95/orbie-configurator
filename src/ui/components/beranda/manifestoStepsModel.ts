import type { CatalogProjection, Product, ProductRole, SavedDesignV3 } from '../../../domain/controlledData';
import { localizeColorLabel } from '../../format/display';
import type { Locale } from '../../i18n';
import { showcaseProductName } from './showcaseCatalog';

/** CR-SAVE-01/02: ORBIÉ menyediakan maksimal 5 slot simpan lokal tetap. */
export const LOCAL_SAVE_SLOT_CAPACITY = 5;

export interface ManifestoCatalogFacts {
  readonly baseCount: number;
  readonly chainCount: number;
  readonly charmCount: number;
  readonly slotMin: number;
  readonly slotMax: number;
  readonly localSlotCount: number;
}

function countDecorativeSlots(product: Product): number {
  return product.anchors.filter((anchor) => anchor.anchorRole === 'decorative-slot').length;
}

/** Hitungan mikro-spec dibaca dari proyeksi katalog read-only, bukan mock baru. */
export function deriveManifestoFacts(
  catalog: Pick<CatalogProjection, 'products'>,
): ManifestoCatalogFacts {
  const baseProducts = catalog.products.filter((product) => product.role === 'base');
  const chainProducts = catalog.products.filter((product) => product.role === 'chain');
  const charmProducts = catalog.products.filter((product) => product.role === 'charm');
  const slotCapacities = chainProducts.map(countDecorativeSlots);

  return {
    baseCount: baseProducts.length,
    chainCount: chainProducts.length,
    charmCount: charmProducts.length,
    slotMin: slotCapacities.length > 0 ? Math.min(...slotCapacities) : 0,
    slotMax: slotCapacities.length > 0 ? Math.max(...slotCapacities) : 0,
    localSlotCount: LOCAL_SAVE_SLOT_CAPACITY,
  };
}

/** Current names of the starter's base and charm, for the copy templates. */
export function describeStarter(
  catalog: Pick<CatalogProjection, 'productById'>, starter: SavedDesignV3, locale: Locale,
) {
  const describe = (role: ProductRole) => {
    const part = starter.instances.find(({ productId }) => catalog.productById[productId].role === role);
    if (!part) return { name: '', color: '' };
    const product = catalog.productById[part.productId];
    const color = product.allowedColors.find(({ colorId }) => colorId === part.colorId);
    return { name: showcaseProductName(product, locale), color: color ? localizeColorLabel(color, locale) : '' };
  };
  const base = describe('base');
  const charm = describe('charm');
  return { base: base.name, baseColor: base.color, charm: charm.name, charmColor: charm.color };
}

/** Reducer navigasi keyboard roving-tabindex untuk daftar langkah. */
export function getNextStepIndex(
  key: string,
  index: number,
  lastIndex: number,
): number | null {
  if (lastIndex < 0) return null;

  if (key === 'ArrowDown' || key === 'ArrowRight') {
    return index === lastIndex ? 0 : index + 1;
  }
  if (key === 'ArrowUp' || key === 'ArrowLeft') {
    return index === 0 ? lastIndex : index - 1;
  }
  if (key === 'Home') return 0;
  if (key === 'End') return lastIndex;
  return null;
}

export function formatStepCounter(index: number, total: number): string {
  const current = String(index + 1).padStart(2, '0');
  const totalPadded = String(total).padStart(2, '0');
  return `${current} / ${totalPadded}`;
}
