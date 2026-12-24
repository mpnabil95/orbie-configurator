import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  buildOrderSummaryText,
  buildWhatsAppOrderUrl,
  ORDER_NOTE_LIMIT,
  type FulfillmentMode,
} from '../../../application/orderSummary';
import type { CatalogProjection } from '../../../domain/controlledData';
import type { SemanticDesignState } from '../../../domain/semanticState';
import { formatSimulatedIdr, replaceTemplate } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';

export type OrderPngSource =
  | { readonly kind: 'studio'; readonly capture: () => string | null }
  | { readonly kind: 'stored'; readonly thumbnail: string | null };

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

async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the temporary-textarea fallback.
  }
  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  document.body.appendChild(textarea);
  textarea.select();
  let copied: boolean;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  textarea.remove();
  active?.focus();
  return copied;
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

  const summary = useMemo(
    () => buildOrderSummaryText({
      designState,
      catalog,
      locale,
      displayName,
      fulfillmentMode,
      customerNote,
    }),
    [designState, catalog, locale, displayName, fulfillmentMode, customerNote],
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
  }, [open, designState, displayName]);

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

  function handleDownload() {
    const dataUrl = pngSource.kind === 'studio'
      ? pngSource.capture()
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
    if (!summary.ok) return;
    setStatus(await copyText(summary.text) ? 'copied' : 'copy-failed');
  }

  function handleWhatsApp() {
    if (!whatsapp || typeof window === 'undefined') return;
    window.open(whatsapp.url, '_blank', 'noopener,noreferrer');
  }

  const downloadUnavailable = pngSource.kind === 'stored' && pngSource.thumbnail === null;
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
            className={ACTION} onClick={onClose}>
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

        {!summary.ok && <p role="alert" className="text-sm font-medium">{labels.summaryError}</p>}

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

        <div className="flex flex-wrap gap-2 border-t border-chrome-silver/60 pt-4">
          <button type="button" className={ACTION} disabled={downloadUnavailable}
            title={downloadUnavailable ? labels.downloadUnavailable : undefined}
            onClick={handleDownload}>
            {labels.download}
          </button>
          <button type="button" className={ACTION} disabled={!summary.ok}
            onClick={() => void handleCopy()}>
            {labels.copy}
          </button>
          <button type="button" className="orbie-btn orbie-btn--blue px-4 py-2 text-sm disabled:opacity-50"
            disabled={!summary.ok || !whatsapp} onClick={handleWhatsApp}>
            {labels.whatsapp}
          </button>
        </div>
      </div>
    </dialog>
  );
}
