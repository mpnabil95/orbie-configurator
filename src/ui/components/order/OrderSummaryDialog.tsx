import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  buildOrderSummaryText,
  buildWhatsAppOrderUrl,
  ORDER_NOTE_LIMIT,
  type FulfillmentMode,
} from '../../../application/orderSummary';
import { archivedParts, orderReadiness, stockShortages } from '../../../application/catalogAvailability';
import ArchivedNotice from '../../catalog/ArchivedNotice';
import { useCatalogHandle } from '../../catalog/catalogContext';
import RetryButton from '../../catalog/RetryButton';
import type { CatalogProjection } from '../../../domain/controlledData';
import type { SemanticDesignState } from '../../../domain/semanticState';
import { formatSimulatedIdr, localizeProductName, replaceTemplate } from '../../format/display';
import { catalogCopy } from '../../i18n/catalog';
import { useLocale } from '../../i18n/localeContext';
import { copyText } from '../../studio/copyText';

export type OrderPngSource =
  | { readonly kind: 'studio'; readonly capture: () => string | null }
  | { readonly kind: 'stored'; readonly thumbnail: string | null }
  /** Cloud picture, fetched only when the download is requested. */
  | { readonly kind: 'remote'; readonly thumbnail: string | null; readonly load: (url: string) => Promise<string | null> };

export interface OrderSummaryDialogProps {
  readonly open: boolean;
  readonly designState: SemanticDesignState;
  readonly catalog: CatalogProjection;
  readonly displayName: string;
  readonly pngSource: OrderPngSource;
  readonly returnFocusTo: RefObject<HTMLElement | null>;
  readonly onClose: () => void;
}

type ActionStatus =
  | 'idle'
  | 'copied'
  | 'copy-failed'
  | 'downloaded'
  | 'download-failed';

const ACTION =
  'rounded-pill border border-chrome-silver bg-paper-white px-4 py-2 text-sm font-medium text-deep-ink disabled:opacity-50';

function isPngDataUrl(value: string | null): value is string {
  const prefix = 'data:image/png;base64,';
  return typeof value === 'string' && value.startsWith(prefix) && value.length > prefix.length;
}

function safeSlug(value: string): string {
  const slug = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return slug || 'starter';
}

function downloadPngDataUrl(dataUrl: string, filename: string) {
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export default function OrderSummaryDialog({
  open,
  designState,
  catalog,
  displayName,
  pngSource,
  returnFocusTo,
  onClose,
}: OrderSummaryDialogProps) {
  const { locale, copy } = useLocale();
  const labels = copy.order;
  const modal = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const [fulfillmentMode, setFulfillmentMode] = useState<FulfillmentMode>('assemble-for-me');
  const [customerNote, setCustomerNote] = useState('');
  const [status, setStatus] = useState<ActionStatus>('idle');
  const source = useCatalogHandle();
  const refresh = source?.refresh;
  const availability = source?.availability ?? null;
  const stockCopy = catalogCopy[locale];
  /** The server was asked since the dialog opened; `canOrder` holds its answer. */
  const [checked, setChecked] = useState(!source);
  const [openedTotal, setOpenedTotal] = useState<number | null>(null);
  const shortages = useMemo(() => stockShortages(designState, availability), [designState, availability]);
  const readiness = orderReadiness({
    checked, canOrder: source?.canOrder ?? true, archivedCount: archivedParts(designState, availability).length,
  });
  /** Without confirmed prices the summary must not leave this page in any form. */
  const confirmed = readiness === 'ready' || readiness === 'archived';

  const summary = useMemo(
    () => buildOrderSummaryText({
      designState,
      catalog,
      locale,
      displayName,
      fulfillmentMode,
      customerNote,
      shortages,
    }),
    [designState, catalog, locale, displayName, fulfillmentMode, customerNote, shortages],
  );
  const whatsapp = useMemo(
    () => summary.ok ? buildWhatsAppOrderUrl(summary.text, summary.fallback) : null,
    [summary],
  );

  useEffect(() => {
    if (!open) return;
    setFulfillmentMode('assemble-for-me');
    setCustomerNote('');
    setStatus('idle');
    // Later price changes are compared with the total seen first.
    setOpenedTotal(summary.ok ? summary.totalIdr : null);
  }, [open, designState, displayName]);

  useEffect(() => {
    if (!open || !refresh) return;
    let current = true;
    void refresh().finally(() => { if (current) setChecked(true); });
    return () => {
      current = false;
      setChecked(false);
    };
  }, [open, refresh]);

  useEffect(() => {
    const node = modal.current;
    if (!node) return;
    if (open && !wasOpen.current) {
      wasOpen.current = true;
      if (!node.open) {
        if (typeof document !== 'undefined' && document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
        }
        node.showModal();
        closeButton.current?.focus();
      }
    } else if (!open && wasOpen.current) {
      wasOpen.current = false;
      if (node.open) node.close();
      const previous = returnFocusTo.current;
      const disabled = previous instanceof HTMLButtonElement && previous.disabled;
      if (previous?.isConnected && !disabled) previous.focus();
      else document.getElementById('main')?.focus();
    }
  }, [open, returnFocusTo]);

  useEffect(() => () => {
    const node = modal.current;
    if (node?.open) node.close();
  }, []);

  function handleNoteChange(value: string) {
    const characters = Array.from(value);
    setCustomerNote(
      characters.length <= ORDER_NOTE_LIMIT
        ? value
        : characters.slice(0, ORDER_NOTE_LIMIT).join(''),
    );
  }

  async function handleDownload() {
    const dataUrl = pngSource.kind === 'studio'
      ? pngSource.capture()
      : pngSource.kind === 'remote' && pngSource.thumbnail
        ? await pngSource.load(pngSource.thumbnail)
        : pngSource.thumbnail;
    if (!isPngDataUrl(dataUrl)) {
      setStatus('download-failed');
      return;
    }
    try {
      downloadPngDataUrl(dataUrl, `orbie-design-${safeSlug(displayName)}.png`);
      setStatus('downloaded');
    } catch {
      setStatus('download-failed');
    }
  }

  async function handleCopy() {
    if (!summary.ok || !confirmed) return;
    setStatus(await copyText(summary.text) ? 'copied' : 'copy-failed');
  }

  function handleWhatsApp() {
    if (!whatsapp || readiness !== 'ready' || typeof window === 'undefined') return;
    window.open(whatsapp.url, '_blank', 'noopener,noreferrer');
  }

  const downloadUnavailable = pngSource.kind !== 'studio' && pngSource.thumbnail === null;
  const noteCount = Array.from(customerNote).length;
  const statusMessage = status === 'copied'
    ? labels.copied
    : status === 'copy-failed'
      ? labels.copyFailed
      : status === 'downloaded'
        ? labels.downloadDone
        : status === 'download-failed'
          ? labels.downloadFailed
          : null;

  return (
    <dialog
      ref={modal}
      data-order-summary-dialog=""
      aria-labelledby="order-summary-title"
      className="m-auto max-h-[90dvh] w-[min(94vw,46rem)] overflow-y-auto rounded-panel border border-chrome-silver bg-paper-white p-5 text-deep-ink backdrop:bg-black/50 sm:p-6"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="grid min-w-0 gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-deep-ink/60">
              {labels.eyebrow}
            </p>
            <h2 id="order-summary-title" className="mt-1 font-display text-xl font-semibold">
              {labels.dialogTitle}
            </h2>
            <p className="mt-1 break-words text-sm font-medium">
              {summary.ok ? summary.displayName : displayName}
            </p>
          </div>
          <button ref={closeButton} type="button" aria-label={labels.closeAria}
            className={ACTION} data-dialog-action="secondary" onClick={onClose}>
            {labels.close}
          </button>
        </div>

        <p className="inline-flex w-fit items-center rounded-pill border border-chrome-silver bg-frost-white px-3 py-1 text-xs font-semibold tabular-nums">
          {summary.ok
            ? replaceTemplate(labels.simulatedBadge, {
                count: summary.itemCount,
                total: formatSimulatedIdr(summary.totalIdr),
              })
            : '—'}
        </p>

        {summary.ok && openedTotal !== null && summary.totalIdr !== openedTotal && (
          <p role="status" data-price-changed="" className="rounded-card border border-[#F1D582] bg-[#FFF3CD] px-3 py-2 text-sm font-medium text-[#6B541E]">
            {replaceTemplate(stockCopy.orderPriceChanged, {
              from: formatSimulatedIdr(openedTotal), to: formatSimulatedIdr(summary.totalIdr),
            })}
          </p>
        )}

        {!summary.ok && <p role="alert" className="text-sm font-medium">{labels.summaryError}</p>}

        {pngSource.kind === 'studio' && <p data-reference-disclosure="" className="text-xs">{copy.studio.banner.message}</p>}

        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-semibold">{labels.fulfillmentLegend}</legend>
          <label className="flex items-start gap-2 rounded-card border border-chrome-silver/70 bg-frost-white px-3 py-2 text-sm">
            <input type="radio" name="order-fulfillment" checked={fulfillmentMode === 'assemble-for-me'}
              onChange={() => setFulfillmentMode('assemble-for-me')} />
            <span>{labels.assemble}</span>
          </label>
          <label className="flex items-start gap-2 rounded-card border border-chrome-silver/70 bg-frost-white px-3 py-2 text-sm">
            <input type="radio" name="order-fulfillment" checked={fulfillmentMode === 'diy-kit'}
              onChange={() => setFulfillmentMode('diy-kit')} />
            <span>{labels.diy}</span>
          </label>
        </fieldset>

        <label className="grid gap-1 text-sm">
          <span className="flex items-center justify-between gap-3">
            <span className="font-semibold">{labels.noteLabel}</span>
            <span className="text-xs tabular-nums text-deep-ink/60">
              {replaceTemplate(labels.noteCount, { count: noteCount })}
            </span>
          </span>
          <textarea
            className="min-h-20 rounded-card border border-chrome-silver bg-paper-white px-3 py-2 text-sm"
            value={customerNote}
            placeholder={summary.ok && summary.hasLicheraResinCharm
              ? labels.notePlaceholderResin
              : labels.notePlaceholder}
            onChange={(event) => handleNoteChange(event.target.value)}
          />
          <span className="text-xs text-deep-ink/70">{labels.noteHint}</span>
        </label>

        <div className="grid min-w-0 gap-1">
          <p className="text-sm font-semibold">{labels.previewLabel}</p>
          <pre
            tabIndex={0}
            aria-label={labels.previewLabel}
            className="max-h-64 min-w-0 overflow-y-auto whitespace-pre-wrap break-words rounded-card border border-chrome-silver/70 bg-frost-white p-3 text-xs leading-relaxed [overflow-wrap:anywhere]"
          >
            {summary.ok ? summary.text : labels.summaryError}
          </pre>
        </div>

        {whatsapp?.isTruncatedFallback && (
          <p role="status" className="rounded-card border border-chrome-silver bg-frost-white px-3 py-2 text-xs leading-relaxed">
            {labels.truncatedNotice}
          </p>
        )}

        {downloadUnavailable && (
          <p role="status" className="text-xs text-deep-ink/70">{labels.downloadUnavailable}</p>
        )}

        {statusMessage && (
          <p role={status === 'copy-failed' || status === 'download-failed' ? 'alert' : 'status'}
            className="text-sm font-medium">
            {statusMessage}
          </p>
        )}

        {shortages.length > 0 && (
          <p role="status" data-stock-shortage="" className="rounded-card border border-[#F1D582] bg-[#FFF3CD] px-3 py-2 text-xs leading-relaxed text-[#6B541E]">
            {replaceTemplate(stockCopy.orderShortage, {
              items: shortages.map(({ productId, needed, stockQty }) => replaceTemplate(stockCopy.shortageItem, {
                name: localizeProductName(catalog.productById[productId], locale), needed, stock: stockQty,
              })).join(', '),
            })}
          </p>
        )}
        <ArchivedNotice order design={designState} catalog={catalog} />
        {!confirmed && (
          <div data-order-readiness={readiness} className="flex flex-wrap items-center gap-3 text-sm font-medium">
            <p role="status">{readiness === 'checking' ? stockCopy.orderChecking : stockCopy.orderUnconfirmed}</p>
            {readiness === 'unconfirmed' && refresh && <RetryButton onRetry={refresh} />}
          </div>
        )}

        <div className="flex flex-wrap gap-2 border-t border-chrome-silver/60 pt-4">
          <button type="button" className={ACTION} data-dialog-action="secondary" disabled={downloadUnavailable}
            title={downloadUnavailable ? labels.downloadUnavailable : undefined}
            onClick={() => void handleDownload()}>
            {labels.download}
          </button>
          <button type="button" className={ACTION} data-dialog-action="secondary" disabled={!summary.ok || !confirmed}
            onClick={() => void handleCopy()}>
            {labels.copy}
          </button>
          <button type="button" className="orbie-btn border border-electric-blue bg-electric-blue px-4 py-2 text-sm text-white hover:bg-electric-blue-deep disabled:opacity-50" data-dialog-action="primary"
            disabled={!summary.ok || !whatsapp || readiness !== 'ready'} onClick={handleWhatsApp}>
            {labels.whatsapp}
          </button>
        </div>
      </div>
    </dialog>
  );
}
