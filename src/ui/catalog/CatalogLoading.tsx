import { catalogCopy } from '../i18n/catalog';
import { useLocale } from '../i18n/localeContext';

export default function CatalogLoading() {
  const labels = catalogCopy[useLocale().locale];
  return (
    <main data-catalog-loading="" className="grid min-h-dvh place-content-center gap-2 bg-frost-white px-6 text-center text-deep-ink">
      <p role="status" className="font-display text-xl font-semibold">{labels.loading}</p>
      <p className="text-sm text-ink-muted">{labels.loadingHint}</p>
    </main>
  );
}
