import { useCallback, useEffect, useId, useRef, useState, type ReactNode, type TouchEvent } from 'react';
import type { AllowedColor, CatalogProjection, Product } from '../../../domain/controlledData';
import StockLabel from '../../catalog/StockLabel';
import { formatSimulatedIdr, replaceTemplate } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import { workspaceCopy } from '../../i18n/workspace';
import { formatReferenceDimensions } from '../beranda/anatomyCatalog';
import AnatomyPreviewHost from '../beranda/AnatomyPreviewHost';
import { formatCatalogMaterial } from './catalogView';
import Modal from '../shared/Modal';
import { catalogPhotoAlt, type CatalogPhoto } from './catalogPhotoRegistry';

/** Shortest sideways finger movement, in pixels, that changes the photo. */
const SWIPE_DISTANCE = 40;

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5263FF] focus-visible:ring-offset-2';
const arrowButton = `absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-[#D7DDEB] bg-white/85 text-deep-ink transition-colors hover:border-[#5263FF] hover:text-[#5263FF] ${focusRing}`;

/** Portrait frame shared by both inspection popups. Keep it mounted: closing it gives the focus back. */
export default function InspectPopup({ open, onClose, children }: {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly children: (titleId: string) => ReactNode;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  return (
    <Modal open={open} titleId={titleId} onDismiss={onClose} dismissOnBackdrop
      className="catalog-detail-dialog w-[min(92vw,28rem)] max-w-none max-h-[92dvh] overflow-hidden rounded-[24px] p-0 focus-visible:outline-none">
      {children(titleId)}
    </Modal>
  );
}

function Arrow({ back = false }: { readonly back?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d={back ? 'M12 5l-5 5 5 5' : 'M8 5l5 5-5 5'} />
    </svg>
  );
}

/** Give it a key per product, so that another product starts at its first photo. */
export function InspectContent({ titleId, catalog, name, photos, productFor, color, modelAria, description, onClose, fallback }: {
  readonly titleId: string;
  readonly catalog: CatalogProjection;
  readonly name: string;
  readonly photos: readonly CatalogPhoto[];
  readonly fallback: ReactNode;
  /** The product whose size, price, stock and 3D model belong to a photo or to an empty place. */
  readonly productFor: (photo: CatalogPhoto | undefined) => Product;
  /** Without a color there are no catalog data yet: no material, price, stock or 3D model. */
  readonly color: AllowedColor | undefined;
  readonly modelAria: (product: Product) => string;
  readonly description: ReactNode;
  readonly onClose: () => void;
}) {
  const { locale, copy } = useLocale();
  const labels = copy.inspectPopup;
  const page = copy.catalogPage;
  const [selectedIndex, setIndex] = useState(0);
  const index = Math.min(selectedIndex, Math.max(0, photos.length - 1));
  const multiplePhotos = photos.length > 1;
  const [show3d, setShow3d] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const product = productFor(photos[index]);
  const dimensions = formatReferenceDimensions(product);
  const in3d = show3d && color !== undefined;

  const step = useCallback((offset: number) => {
    if (photos.length > 1) {
      setIndex(current => (Math.min(current, photos.length - 1) + offset + photos.length) % photos.length);
    }
  }, [photos.length]);

  // On window, because a click beside the buttons leaves the focus outside the popup's own elements.
  useEffect(() => {
    if (in3d || !multiplePhotos) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const offset = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
      if (!offset) return;
      event.preventDefault();
      step(offset);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [in3d, multiplePhotos, step]);

  const startTouch = ({ touches }: TouchEvent) => {
    touch.current = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
  };
  const endTouch = ({ changedTouches }: TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const x = changedTouches[0].clientX - start.x;
    const y = changedTouches[0].clientY - start.y;
    if (Math.abs(x) > SWIPE_DISTANCE && Math.abs(x) > Math.abs(y)) step(x < 0 ? 1 : -1);
  };

  return (
    <div data-inspect-popup data-photo-mode={in3d ? "3d" : "photo"} className="flex max-h-[calc(92dvh-2px)] flex-col">
      <header className="relative shrink-0 p-5 pb-4 pr-16">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{copy.studio.roles[product.role]}</p>
        <h2 id={titleId} className="mt-1 font-display text-xl font-bold leading-snug text-deep-ink">{name}</h2>
        {color && <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          {page.materialLabel}: {formatCatalogMaterial(product.material, locale)}{dimensions ? ` • ${dimensions}` : ''}
        </p>}
        <button type="button" onClick={onClose} aria-label={page.closeAria}
          className={`absolute right-4 top-4 grid size-9 place-items-center rounded-full border border-[#D7DDEB] bg-white text-sm text-deep-ink transition hover:border-[#5263FF] hover:text-[#5263FF] ${focusRing}`}>
          ✕
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 pb-5 [scrollbar-width:thin]">
        <div role="group" aria-label={replaceTemplate(labels.galleryAria, { name })}>
          <div className="relative mx-auto aspect-square w-[min(100%,48dvh)] overflow-hidden rounded-[16px] bg-[#F3F5FC]">
            {in3d ? (
              <AnatomyPreviewHost catalog={catalog} product={product} color={color} role={product.role}
                previewAria={modelAria(product)} loadingLabel={workspaceCopy[locale].previewLoading}
                fallbackLabel={workspaceCopy[locale].previewFallback} />
            ) : photos.length ? (
              <div className="h-full touch-pan-y" onTouchStart={startTouch} onTouchEnd={endTouch}
                onTouchCancel={() => { touch.current = null; }}>
                <div className="flex h-full transition-transform duration-300 ease-out motion-reduce:transition-none"
                  style={{ transform: `translateX(${index * -100}%)` }}>
                  {photos.map((photo, place) => {
                    const badge = locale === 'id' ? photo.badgeId : photo.badgeEn;
                    return (
                      <div key={place} data-photo-place={place + 1} aria-hidden={place !== index} className="relative h-full w-full shrink-0">
                        <img src={photo.src} alt={catalogPhotoAlt(photo, locale, name)} draggable={false} decoding="async"
                          className="h-full w-full object-contain" />
                        {badge && <span className="absolute bottom-3 left-3 rounded-pill border border-[#D7DDEB] bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-deep-ink">
                          {badge}
                        </span>}
                      </div>
                    );
                  })}
                </div>
                {multiplePhotos && <>
                  <button type="button" onClick={() => step(-1)} aria-label={labels.previousPhoto} className={`${arrowButton} left-2.5`}><Arrow back /></button>
                  <button type="button" onClick={() => step(1)} aria-label={labels.nextPhoto} className={`${arrowButton} right-2.5`}><Arrow /></button>
                </>}
              </div>
            ) : (
              <div data-photo-pending="" className="catalog-photo-pending grid h-full place-items-center gap-2 p-3 text-center">
                <div aria-hidden="true" className="catalog-photo-pending-visual size-full min-h-0 overflow-hidden rounded-xl">{fallback}</div>
                <div className="catalog-glass rounded-2xl px-3 py-2 text-deep-ink">
                  <p className="text-sm font-semibold">{labels.photoPending}</p>
                  <p className="mt-1 text-xs text-[#44485E]">{labels.photoPendingHint}</p>
                </div>
              </div>
            )}
          </div>

          {in3d ? (
            <p className="flex h-8 items-center justify-center text-xs font-medium text-deep-ink/75">{copy.lichera.dragHint}</p>
          ) : multiplePhotos && (
            <div className="flex min-h-8 flex-wrap items-center justify-center">
              {photos.map((photo, place) => (
                <button key={photo.src} type="button" onClick={() => setIndex(place)} aria-current={place === index ? 'true' : undefined}
                  aria-label={replaceTemplate(labels.goToPhoto, { n: place + 1 })}
                  className={`grid h-6 min-w-6 place-items-center rounded-full px-1 ${focusRing}`}>
                  <span aria-hidden="true" className={`h-2 rounded-full transition-all duration-300 motion-reduce:transition-none ${
                    place === index ? 'w-6 bg-[#5263FF]' : 'w-2 bg-[#C3C9D9]'}`} />
                </button>
              ))}
            </div>
          )}
          <p className="sr-only" aria-live="polite">
            {in3d || !multiplePhotos ? '' : replaceTemplate(labels.photoPosition, { n: index + 1, total: photos.length })}
          </p>
        </div>

        <section className="rounded-[16px] border border-[#D5DCF0] bg-[#EEF1FF] px-4 py-3 text-[13px] leading-relaxed text-deep-ink">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{labels.descriptionTitle}</h3>
          <div className="mt-1.5 grid gap-1.5">
            {description}
            <p className="text-[11px] text-ink-muted">{page.notice}</p>
          </div>
        </section>
      </div>

      <footer className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-3 border-t border-[#EDF0F7] px-5 py-4">
        <div className="flex flex-col items-start gap-1">
          <span className="font-display text-lg font-bold leading-tight tabular-nums text-[#5263FF]">{formatSimulatedIdr(product.unitPriceIdr)}</span>
          <StockLabel productId={product.id} />
        </div>
        <div className="ml-auto flex flex-wrap justify-end gap-2">
          <button type="button" disabled={!color} onClick={() => setShow3d(!show3d)} className={`orbie-btn orbie-btn--blue px-4 py-2.5 text-sm ${focusRing}`}>
            {show3d ? copy.lichera.showPhoto : copy.lichera.show3d}
          </button>
          <button type="button" onClick={onClose}
            className={`orbie-btn border border-[#D7DDEB] bg-white px-4 py-2.5 text-sm text-deep-ink hover:border-[#5263FF] hover:text-[#5263FF] ${focusRing}`}>
            {page.close}
          </button>
        </div>
      </footer>
    </div>
  );
}
