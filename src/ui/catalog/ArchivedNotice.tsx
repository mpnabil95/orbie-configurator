import { archivedParts, type ArchivedPart } from '../../application/catalogAvailability';
import type { CatalogProjection } from '../../domain/controlledData';
import type { SemanticDesignState } from '../../domain/semanticState';
import { localizeColorLabel, localizeProductName, replaceTemplate } from '../format/display';
import type { Locale } from '../i18n';
import { catalogCopy } from '../i18n/catalog';
import { useLocale } from '../i18n/localeContext';
import { useAvailability } from './catalogContext';

function archivedNames(parts: readonly ArchivedPart[], catalog: CatalogProjection, locale: Locale): string {
  return parts.map(({ productId, colorId }) => {
    const product = catalog.productById[productId];
    const color = product.allowedColors.find(option => option.colorId === colorId);
    return localizeProductName(product, locale) + (color ? ` (${localizeColorLabel(color, locale)})` : '');
  }).join(', ');
}

/** Names the parts of a design that can no longer be ordered. */
export default function ArchivedNotice({ design, catalog, order = false }: {
  readonly design: SemanticDesignState;
  readonly catalog: CatalogProjection;
  readonly order?: boolean;
}) {
  const { locale } = useLocale();
  const parts = archivedParts(design, useAvailability());
  if (!parts.length) return null;
  const labels = catalogCopy[locale];
  return (
    <p role={order ? 'alert' : 'status'} data-archived-parts={parts.length}
      className="mt-3 rounded-card border border-[#F1D582] bg-[#FFF3CD] px-3 py-2 text-xs leading-relaxed text-[#6B541E]">
      {replaceTemplate(order ? labels.orderArchived : labels.archivedDesign, { names: archivedNames(parts, catalog, locale) })}
    </p>
  );
}
