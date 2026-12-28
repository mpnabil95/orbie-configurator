import type { Product, SavedDesignV3 } from '../../../domain/controlledData';
import { localizeProductName } from '../../format/display';
import type { Locale } from '../../i18n';

export const SHOWCASE_PAGE_SIZE = 4;
export const DEFAULT_SHOWCASE_CHARM_ID = 'charm-02-crescent-moon-star';

export interface ShowcaseWindow {
  readonly visible: readonly Product[];
  readonly start: number;
  readonly end: number;
  readonly total: number;
  readonly canPrev: boolean;
  readonly canNext: boolean;
}

/**
 * Urutan showcase diturunkan dari starter tervalidasi, lalu charm contoh,
 * kemudian seluruh produk runtime katalog. Tidak memutasi data katalog.
 */
export function buildShowcaseProducts(
  catalog: {
    readonly selectableCards: readonly Product[];
    readonly productById: Readonly<Record<string, Product>>;
  },
  starter: SavedDesignV3,
): Product[] {
  const orderedIds: string[] = [];
  const offered = new Set(catalog.selectableCards.map((product) => product.id));

  const pushId = (productId: string) => {
    if (offered.has(productId) && !orderedIds.includes(productId)) {
      orderedIds.push(productId);
    }
  };

  for (const instance of starter.instances) {
    pushId(instance.productId);
  }
  pushId(DEFAULT_SHOWCASE_CHARM_ID);
  for (const product of catalog.selectableCards) {
    pushId(product.id);
  }

  const ordered = orderedIds.map((productId) => catalog.productById[productId]);
  const representatives = (['base', 'connector', 'chain', 'charm'] as const)
    .flatMap(role => ordered.find(product => product.role === role) ?? []);
  return [...representatives, ...ordered.filter(product => !representatives.includes(product))];
}

export function getShowcaseWindow(products: readonly Product[], start: number): ShowcaseWindow {
  const total = products.length;
  const maxStart = Math.max(0, total - SHOWCASE_PAGE_SIZE);
  const clampedStart = Math.min(Math.max(0, start), maxStart);
  const visible = products.slice(clampedStart, clampedStart + SHOWCASE_PAGE_SIZE);

  return {
    visible,
    start: clampedStart,
    end: clampedStart + visible.length,
    total,
    canPrev: clampedStart > 0,
    canNext: clampedStart < maxStart,
  };
}

/**
 * Nama produk mengikuti bahasa aktif. NameId manifest dapat berisi nama
 * bilingual "Indonesia / English (unit)"; tampilan Indonesia hanya mengambil
 * segmen lokal dan mempertahankan keterangan unit dalam kurung.
 */
export function showcaseProductName(product: Product, locale: Locale): string {
  const raw = localizeProductName(product, locale);
  if (locale !== 'id' || !raw.includes(' / ')) {
    return raw;
  }

  const slashIndex = raw.indexOf(' / ');
  const indonesianPart = raw.slice(0, slashIndex).trim();
  const afterSlash = raw.slice(slashIndex + 3).trim();
  const parentheticalNote = afterSlash.match(/\s*\([^)]*\)\s*$/)?.[0]?.trim();

  if (!parentheticalNote) {
    return indonesianPart;
  }

  // Connector mempertahankan keterangan diameter dalam kurung, sedangkan
  // rantai menampilkan panjang sebagai satuan nama tanpa kurung.
  const note =
    product.role === 'chain'
      ? parentheticalNote.replace(/^\(([^)]*)\)$/, '$1')
      : parentheticalNote;

  return `${indonesianPart} ${note}`;
}
