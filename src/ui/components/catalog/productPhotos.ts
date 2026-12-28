/**
 * Real photos of the regular products: src/assets/produk/<productId>/1.webp to 5.webp.
 * Adding a file is enough; see src/assets/CARA-TAMBAH-FOTO.md.
 */
const files = import.meta.glob<string>('../../../assets/produk/*/[1-5].webp', {
  eager: true, query: '?url', import: 'default',
});

const photosById = new Map<string, string[]>();
for (const path of Object.keys(files).sort()) {
  const productId = path.split('/').slice(-2)[0];
  photosById.set(productId, [...photosById.get(productId) ?? [], files[path]]);
}

/** In file number order; empty while the product has no photo. */
export const productPhotos = (productId: string): readonly string[] => photosById.get(productId) ?? [];
