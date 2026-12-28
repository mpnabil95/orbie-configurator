import type { CSSProperties } from 'react';
import type { AllowedColor, Product } from '../../../domain/controlledData';
import { LICHERA_PRODUCT_PREFIX } from '../../../domain/controlledData';
import { formatSimulatedIdr, localizeColorLabel } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import { formatCatalogMaterial } from './catalogView';
import { CatalogDetailsButton, CollectibleCard } from './CollectibleCard';
import { catalogPhotoAlt, resinPhotos, type LicheraDesign } from './catalogPhotoRegistry';

export interface OfferedDesign {
  readonly design: LicheraDesign;
  /** Letters on sale in this design, in A–Z order; never empty. */
  readonly letters: readonly Product[];
}

export const letterOf = (product: Product) => product.id.slice(LICHERA_PRODUCT_PREFIX.length).toUpperCase();

export function ResinLetterPreview({ letter, color }: {
  readonly letter: string;
  readonly color: AllowedColor | undefined;
}) {
  return <div className="catalog-resin-letter" aria-hidden="true"
    style={{ '--catalog-resin-color': color?.hex } as CSSProperties}>{letter}</div>;
}

export const designColor = (design: LicheraDesign, product: Product): AllowedColor | undefined =>
  product.allowedColors.find(option => option.colorId === design.colorId);

/** Photo, name and price only; everything interactive lives in LicheraInspectDialog. */
export default function LicheraDesignCard({ offered, onInspect }: {
  readonly offered: OfferedDesign;
  readonly onInspect: () => void;
}) {
  const { locale, copy } = useLocale();
  const { design, letters } = offered;
  const photo = resinPhotos(design.colorId, letters.map(letterOf))[0];
  const product = letters.find(item => letterOf(item) === photo?.letter) ?? letters[0];
  const letter = letterOf(product);
  const color = designColor(design, product);
  const name = color ? localizeColorLabel(color, locale) : design.slug;

  return (
    <CollectibleCard design={design.slug} role={copy.studio.roles[product.role]} media={
      photo ? <img src={photo.src} alt={catalogPhotoAlt(photo, locale, name)}
        width={800} height={800} loading="lazy" decoding="async" className="h-full w-full object-cover" />
        : <ResinLetterPreview letter={letter} color={color} />
    }>
      <div className="relative mt-auto flex min-w-0 items-end justify-between gap-2 border-t border-lilac/40 pt-4">
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base font-bold leading-tight text-deep-ink [overflow-wrap:anywhere]">{name}</h3>
          <p className="mt-1 text-xs text-[#44485E]">{formatCatalogMaterial(product.material, locale)}</p>
          <p className="mt-1 font-display text-base font-bold tabular-nums text-[#4553E6]">
            {formatSimulatedIdr(product.unitPriceIdr)}
          </p>
        </div>
        <CatalogDetailsButton label={copy.catalogPage.inspect} name={name} onClick={onInspect} />
      </div>
    </CollectibleCard>
  );
}
