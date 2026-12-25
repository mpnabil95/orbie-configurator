import { useState } from 'react';
import { catalogCopy } from '../i18n/catalog';
import { useLocale } from '../i18n/localeContext';

export default function RetryButton({ onRetry }: { readonly onRetry: () => Promise<unknown> }) {
  const labels = catalogCopy[useLocale().locale];
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" disabled={busy}
      className="shrink-0 rounded-pill border border-chrome-silver bg-paper-white px-3 py-1 text-xs font-semibold text-deep-ink disabled:opacity-60"
      onClick={() => { setBusy(true); void onRetry().finally(() => setBusy(false)); }}>
      {busy ? labels.retrying : labels.retry}
    </button>
  );
}
