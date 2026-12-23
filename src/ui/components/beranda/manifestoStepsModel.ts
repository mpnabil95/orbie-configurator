import type { CatalogProjection, Product } from '../../../domain/controlledData';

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
