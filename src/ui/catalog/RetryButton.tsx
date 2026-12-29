import { useState } from 'react';
import RakitCharm from '../components/shared/RakitCharm';
import { catalogCopy } from '../i18n/catalog';
import { useLocale } from '../i18n/localeContext';

export default function RetryButton({ onRetry }: { readonly onRetry: () => Promise<unknown> }) {
  const labels = catalogCopy[useLocale().locale];
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" disabled={busy}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-pill border border-chrome-silver bg-paper-white px-3 py-1 text-xs font-semibold text-deep-ink disabled:opacity-60"
      onClick={() => { setBusy(true); void onRetry().finally(() => setBusy(false)); }}>
      {busy && <RakitCharm mini className="h-4 w-4" />}
      {busy ? labels.retrying : labels.retry}
    </button>
  );
}
