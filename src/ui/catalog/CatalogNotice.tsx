import { replaceTemplate } from '../format/display';
import { catalogCopy } from '../i18n/catalog';
import { useLocale } from '../i18n/localeContext';
import { useCatalogHandle } from './catalogContext';
import RetryButton from './RetryButton';

/** Says that the shown catalog is not confirmed by the server. Never covers or blocks the page. */
export default function CatalogNotice() {
  const { locale } = useLocale();
  const labels = catalogCopy[locale];
  const catalog = useCatalogHandle();
  if (!catalog || (catalog.origin === 'api' && catalog.staleSince === null)) return null;
  const text = catalog.staleSince === null ? labels[catalog.origin === 'fixture' ? 'fixture' : 'fallback']
    : replaceTemplate(labels.stale, {
        time: new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en', { timeStyle: 'short' }).format(catalog.staleSince),
      });
  return (
    <div role="status" data-catalog-notice={catalog.staleSince === null ? catalog.origin : 'stale'}
      className="sticky top-20 z-40 mx-4 my-2 flex max-w-3xl flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-card border border-[#F1D582] bg-[#FFF3CD] px-4 py-2 text-center text-[13px] font-medium text-[#6B541E] shadow-sm sm:mx-auto">
      <span>{text}</span>
      {catalog.origin !== 'fixture' && <RetryButton onRetry={catalog.refresh} />}
    </div>
  );
}
