import type { ReactNode } from 'react';
import { isArchived, isColorArchived, offeredDesignId } from '../../../application/catalogAvailability';
import { LICHERA_PRODUCT_PREFIX, type Product } from '../../../domain/controlledData';
import { useAvailability } from '../../catalog/catalogContext';
import StockLabel from '../../catalog/StockLabel';
import { formatSimulatedIdr, localizeProductName } from '../../format/display';
import { catalogCopy } from '../../i18n/catalog';
import { useLocale } from '../../i18n/localeContext';
import LicheraDesignSwatches from './LicheraDesignSwatches';

export type LicheraChoice = Readonly<{ productId: string; colorId: string }>;

export default function LicheraCatalogCard({ letters, picked, onPick, actions, studio = false }: {
  letters: readonly Product[];
  picked?: LicheraChoice;
  onPick(choice: LicheraChoice): void;
  studio?: boolean;
  actions?(product: Product, colorId: string | undefined, unavailable: boolean): ReactNode;
}) {
  const { locale, copy } = useLocale();
  const availability = useAvailability();
  const offered = letters.filter(letter => !isArchived(availability, letter.id));
  const product = letters.find(letter => letter.id === picked?.productId) ?? offered[0] ?? (studio ? letters[0] : undefined);
  if (!product) return null;
  const color = picked?.productId === product.id ? picked.colorId : offeredDesignId(product, availability);
  const archived = isArchived(availability, product.id) || !!color && isColorArchived(availability, product.id, color);
  return <article data-lichera-card className="grid gap-3 rounded-card border border-chrome-silver bg-frost-white p-4">
    <h3 className="font-display text-sm font-semibold text-deep-ink">{copy.lichera.title}</h3>
    <div role="group" aria-label={copy.lichera.letter} className="grid grid-cols-7 gap-1">
      {letters.filter(letter => studio || letter === product || offered.includes(letter)).map(letter => {
        const token = letter.id.slice(LICHERA_PRODUCT_PREFIX.length).toUpperCase();
        const next = offeredDesignId(letter, availability, color);
        return <button key={letter.id} type="button" aria-label={`${copy.lichera.letter} ${token}`}
          data-lichera-letter={token} aria-pressed={letter === product}
          disabled={!next || isArchived(availability, letter.id)}
          onClick={() => { if (next) onPick({ productId: letter.id, colorId: next }); }}
          className="min-h-8 rounded-md border border-chrome-silver bg-paper-white text-xs font-medium aria-pressed:border-electric-blue aria-pressed:bg-soft-pink disabled:opacity-60">
          {token}
        </button>;
      })}
    </div>
    <LicheraDesignSwatches product={product} colorId={color} showUnavailable={studio}
      onColor={colorId => { if (!isArchived(availability, product.id)) onPick({ productId: product.id, colorId }); }} disabled={isArchived(availability, product.id)} />
    <div className="flex flex-wrap items-center gap-2 text-xs" aria-live="polite">
      <strong>{localizeProductName(product, locale)} · {formatSimulatedIdr(product.unitPriceIdr)}</strong>
      {!archived && <StockLabel productId={product.id} />}
      {archived && <p role="status">{catalogCopy[locale].archivedChoice}</p>}
    </div>
    {actions?.(product, color, archived || !color)}
  </article>;
}
