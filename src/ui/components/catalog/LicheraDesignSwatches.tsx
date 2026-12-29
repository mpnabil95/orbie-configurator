import { isColorArchived, offeredColors } from '../../../application/catalogAvailability';
import { licheraRecipe } from '../../../data/licheraHybridData';
import type { Product } from '../../../domain/controlledData';
import { useAvailability } from '../../catalog/catalogContext';
import { localizeColorLabel } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import { motifSwatch } from '../beranda/motifSwatches';

export default function LicheraDesignSwatches({ product, colorId, onColor, showUnavailable = false, disabled = false }: {
  showUnavailable?: boolean;
  disabled?: boolean;
  product: Product; colorId?: string; onColor: (colorId: string) => void;
}) {
  const { locale, copy } = useLocale();
  const availability = useAvailability();
  return <>
    <div role="group" aria-label={copy.lichera.design} className="flex flex-wrap gap-1.5">
      {(showUnavailable ? product.allowedColors : offeredColors(product, availability, colorId)).map(color =>
        <button type="button" key={color.colorId} aria-pressed={colorId === color.colorId}
          data-color-id={color.colorId} disabled={disabled || isColorArchived(availability, product.id, color.colorId)}
          onClick={() => onColor(color.colorId)}
          className="inline-flex items-center gap-1.5 rounded-pill border border-chrome-silver bg-paper-white px-2.5 py-1 text-xs aria-pressed:border-electric-blue aria-pressed:font-semibold disabled:opacity-60">
          <span aria-hidden="true" className="studio-motif-dot size-3 rounded-full border border-chrome-silver"
            style={{ backgroundColor: color.hex, backgroundImage: motifSwatch(color.colorId) }} />
          {localizeColorLabel(color, locale)}
        </button>)}
    </div>
    {colorId && licheraRecipe(colorId)?.multiColorNote && <p className="text-xs leading-relaxed">
      {copy.lichera.multiColorRequestNote}
    </p>}
  </>;
}
