import { stockStatus } from '../../application/catalogAvailability';
import { replaceTemplate } from '../format/display';
import { catalogCopy } from '../i18n/catalog';
import { useLocale } from '../i18n/localeContext';
import { useAvailability } from './catalogContext';

/** Shows nothing when stock is unknown or not counted. */
export default function StockLabel({ productId }: { readonly productId: string }) {
  const labels = catalogCopy[useLocale().locale];
  const stock = stockStatus(useAvailability(), productId);
  if (!stock) return null;
  const text = stock.kind === 'available' ? replaceTemplate(labels.stock, { count: stock.quantity })
    : stock.kind === 'empty' ? labels.stockEmpty
      : stock.leadTimeDays ? replaceTemplate(labels.preorderDays, { days: stock.leadTimeDays }) : labels.preorder;
  return (
    <span data-stock={stock.kind} className={`inline-flex w-fit items-center rounded-pill border px-2.5 py-0.5 text-[11px] font-semibold ${
      stock.kind === 'empty' ? 'border-[#F1B9B9] bg-[#FDECEC] text-[#8A2B2B]' : 'border-chrome-silver bg-frost-white text-deep-ink/75'}`}>
      {text}
    </span>
  );
}
