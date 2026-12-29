import type { Product } from '../../../domain/controlledData';

/** Jumlah dot warna yang ditampilkan dalam satu baris sebelum tombol +N. */
export const VISIBLE_SWATCH_LIMIT = 5;

/**
 * Thumbnail statis unik per produk. Aset SVG ini sudah ada di
 * public/image/components dan dipakai juga oleh showcase landing; tidak ada
 * konteks WebGL baru dan tidak ada mutasi file GLB.
 */
export function productVisualPath(product: Product): string {
  return `${import.meta.env.BASE_URL}image/components/${product.id}.svg`;
}

/** Capitalize display words while preserving the catalog's spelling and acronyms. */
export function formatCatalogMaterial(material: string, locale: string): string {
  return material.replace(/\p{L}+/gu, word => word[0].toLocaleUpperCase(locale) + word.slice(1));
}
