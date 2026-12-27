import type { Product } from '../../../domain/controlledData';
import { LICHERA_PRODUCT_PREFIX } from '../../../domain/controlledData';
import { productVisualPath } from './catalogView';

export default function CatalogProductVisual({ product, className }: { product: Product; className?: string }) {
  if (product.series) return <span aria-hidden="true"
    className={`grid place-items-center font-display text-5xl font-semibold text-deep-ink ${className ?? ''}`}>
    {product.id.slice(LICHERA_PRODUCT_PREFIX.length).toUpperCase()}
  </span>;
  return <img src={productVisualPath(product)} alt="" loading="lazy" decoding="async" className={className} />;
}
