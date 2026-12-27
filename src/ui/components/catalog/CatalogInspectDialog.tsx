import { useEffect, useRef, useState } from 'react';
import { offeredColors } from '../../../application/catalogAvailability';
import type { CatalogProjection, Product } from '../../../domain/controlledData';
import { formatSimulatedIdr, localizeColorLabel, replaceTemplate } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import {
  countDecorativeSlots,
  formatReferenceDimensions,
  resolveActiveColor,
} from '../beranda/anatomyCatalog';
import { showcaseProductName } from '../beranda/showcaseCatalog';
import AnatomyPreviewHost from '../beranda/AnatomyPreviewHost';
import { useAvailability } from '../../catalog/catalogContext';
import StockLabel from '../../catalog/StockLabel';
import { workspaceCopy } from '../../i18n/workspace';
import { productVisualPath } from './catalogView';
import { productGallery } from './gallery';
import InspectPopup, { InspectContent } from './InspectPopup';
import LicheraDesignSwatches from './LicheraDesignSwatches';
import { productPhotos } from './productPhotos';

export interface CatalogInspectDialogProps {
  readonly catalog: CatalogProjection;
  readonly product: Product | null;
  readonly initialColorId?: string;
  readonly onClose: () => void;
}

export default function CatalogInspectDialog({ catalog, product, initialColorId, onClose }: CatalogInspectDialogProps) {
  const regular = product && !product.series ? product : null;
  return <>
    {product?.series && <InspectSeries key={product.id} catalog={catalog} product={product} initialColorId={initialColorId} onClose={onClose} />}
    <InspectPopup open={regular !== null} onClose={onClose}>
      {titleId => regular && <InspectRegular key={regular.id} titleId={titleId} catalog={catalog} product={regular}
        initialColorId={initialColorId} onClose={onClose} />}
    </InspectPopup>
  </>;
}

/** Photos first; the 3D model uses the color chosen on the card. */
function InspectRegular({ titleId, catalog, product, initialColorId, onClose }: CatalogInspectDialogProps & {
  readonly titleId: string;
  readonly product: Product;
}) {
  const { locale, copy } = useLocale();
  const availability = useAvailability();
  const name = showcaseProductName(product, locale);
  const colors = offeredColors(product, availability).map(option => localizeColorLabel(option, locale)).join(', ');

  return <InspectContent titleId={titleId} catalog={catalog} name={name} onClose={onClose}
    photos={productGallery(productPhotos(product.id), productVisualPath(product))}
    productFor={() => product} color={resolveActiveColor(product, initialColorId ?? null)} modelAria={() => name}
    description={<>
      <p>{replaceTemplate(copy.inspectPopup.productDescription, { role: copy.studio.roles[product.role] })}</p>
      <p>{replaceTemplate(copy.inspectPopup.colorOptions, { colors })}</p>
      {product.role === 'chain' && <p>{copy.catalogPage.capacityLabel}: {countDecorativeSlots(product)}</p>}
    </>} />;
}

/** "Pratinjau 3D" of the A–Z panel: the 3D model at once, with the resin designs to choose from. */
function InspectSeries({ catalog, product, initialColorId, onClose }: CatalogInspectDialogProps & { readonly product: Product }) {
  const { locale, copy } = useLocale();
  const page = copy.catalogPage;
  const labels = workspaceCopy[locale];
  const [colorId, setColorId] = useState(initialColorId ?? product.defaultColorId);
  const color = product.allowedColors.find(option => option.colorId === colorId);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [product.id, onClose]);

  const productName = showcaseProductName(product, locale);
  const dimensions = formatReferenceDimensions(product);
  const roleLabel = copy.studio.roles[product.role];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-deep-ink/55"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="catalog-inspect-title"
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[24px] border border-[#D7DDEB] bg-paper-white p-6 shadow-[0_24px_70px_rgba(37,36,58,0.28)]"
      >
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label={page.closeAria}
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-pill border border-[#D7DDEB] bg-white text-deep-ink transition hover:border-[#5263FF] hover:text-[#5263FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5263FF] focus-visible:ring-offset-2"
        >
          ✕
        </button>

        <div className="flex items-start gap-4 pr-10">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              {roleLabel}
            </p>
            <h2
              id="catalog-inspect-title"
              className="mt-1 font-display text-xl font-bold leading-snug text-deep-ink"
            >
              {productName}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              {page.materialLabel}: {product.material}
              {dimensions ? ` • ${dimensions}` : ''}
            </p>
          </div>
        </div>

        <div className="relative mt-4 h-56 overflow-hidden rounded-card bg-frost-white">
          <AnatomyPreviewHost catalog={catalog} product={product} color={color} role={product.role}
            previewAria={productName} loadingLabel={labels.previewLoading} fallbackLabel={labels.previewFallback} />
        </div>
        <div className="mt-4 grid gap-2">
          <LicheraDesignSwatches product={product} colorId={colorId} onColor={setColorId} />
        </div>

        <p className="mt-5 rounded-2xl border border-[#D5DCF0] bg-[#EEF1FF]/80 px-4 py-3 text-xs leading-relaxed text-deep-ink">
          {page.notice}
        </p>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#EDF0F7] pt-4">
          <span className="font-display text-lg font-bold tabular-nums text-[#5263FF]">
            {formatSimulatedIdr(product.unitPriceIdr)}
          </span>
          <StockLabel productId={product.id} />
          <button
            type="button"
            onClick={onClose}
            className="rounded-pill border border-[#D7DDEB] bg-white px-4 py-2 text-xs font-semibold text-deep-ink transition hover:border-[#5263FF] hover:text-[#5263FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5263FF] focus-visible:ring-offset-2"
          >
            {page.close}
          </button>
        </div>
      </div>
    </div>
  );
}
