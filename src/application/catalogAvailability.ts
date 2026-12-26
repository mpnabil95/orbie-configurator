import type { AllowedColor, CatalogProjection, Product } from '../domain/controlledData';
import type { SemanticDesignState } from '../domain/semanticState';
import type { CatalogAvailability } from './catalogPorts';

/** Null means unknown, for example while bundled data is shown: everything is sold, nothing is counted. */
type Availability = CatalogAvailability | null;

export function isArchived(availability: Availability, productId: string): boolean {
  return availability?.[productId]?.archived ?? false;
}

export function isColorArchived(availability: Availability, productId: string, colorId: string): boolean {
  return availability?.[productId]?.archivedColorIds.includes(colorId) ?? false;
}

/** Products offered for new choices. The catalog itself keeps archived ones for older designs. */
export function visibleProducts(catalog: CatalogProjection, availability: Availability): readonly Product[] {
  return catalog.selectableCards.filter(product => !isArchived(availability, product.id));
}

/** Colors offered for new choices, plus the one already in use. */
export function offeredColors(product: Product, availability: Availability, currentColorId?: string): readonly AllowedColor[] {
  return product.allowedColors.filter(({ colorId }) =>
    colorId === currentColorId || !isColorArchived(availability, product.id, colorId));
}

export type StockStatus =
  | { readonly kind: 'available'; readonly quantity: number }
  | { readonly kind: 'empty' }
  | { readonly kind: 'preorder'; readonly leadTimeDays: number | null };

export function stockStatus(availability: Availability, productId: string): StockStatus | null {
  const entry = availability?.[productId];
  if (!entry) return null;
  if (entry.preorder) return { kind: 'preorder', leadTimeDays: entry.leadTimeDays };
  if (entry.stockQty === null) return null;
  return entry.stockQty > 0 ? { kind: 'available', quantity: entry.stockQty } : { kind: 'empty' };
}

export interface ArchivedPart {
  readonly productId: string;
  /** Null when the whole product is no longer sold. */
  readonly colorId: string | null;
}

/** Parts of a design that can no longer be ordered, each once. */
export function archivedParts(design: SemanticDesignState, availability: Availability): readonly ArchivedPart[] {
  const parts = new Map<string, ArchivedPart>();
  for (const { productId, colorId } of design.instances) {
    if (isArchived(availability, productId)) parts.set(productId, { productId, colorId: null });
    else if (isColorArchived(availability, productId, colorId)) parts.set(`${productId}/${colorId}`, { productId, colorId });
  }
  return [...parts.values()];
}

export type OrderReadiness = 'ready' | 'checking' | 'unconfirmed' | 'archived';

/** An order needs prices the server has just confirmed, and parts that are still sold. */
export function orderReadiness({ checked, canOrder, archivedCount }: {
  readonly checked: boolean;
  readonly canOrder: boolean;
  readonly archivedCount: number;
}): OrderReadiness {
  if (!checked) return 'checking';
  if (!canOrder) return 'unconfirmed';
  return archivedCount > 0 ? 'archived' : 'ready';
}

export interface StockShortage {
  readonly productId: string;
  readonly needed: number;
  readonly stockQty: number;
}

/** Stock is counted per product, over all of its colors. Pre-orders are never short. */
export function stockShortages(design: SemanticDesignState, availability: Availability): readonly StockShortage[] {
  const needed = new Map<string, number>();
  for (const { productId } of design.instances) needed.set(productId, (needed.get(productId) ?? 0) + 1);
  return [...needed].flatMap(([productId, quantity]) => {
    const entry = availability?.[productId];
    return entry && !entry.preorder && entry.stockQty !== null && quantity > entry.stockQty
      ? [{ productId, needed: quantity, stockQty: entry.stockQty }] : [];
  });
}

/** Keep the design while choosing a different letter when that design is offered. */
export function offeredDesignId(product: Product, availability: Availability, preferred?: string): string | undefined {
  const colors = offeredColors(product, availability);
  return colors.find(color => color.colorId === preferred)?.colorId ??
    colors.find(color => color.colorId === product.defaultColorId)?.colorId ?? colors[0]?.colorId;
}
