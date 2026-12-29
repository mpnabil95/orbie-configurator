import { offeredColors } from '../../../application/catalogAvailability';
import type { CatalogProjection, Product } from '../../../domain/controlledData';
import { localizeColorLabel, replaceTemplate } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import {
  countDecorativeSlots,
  resolveActiveColor,
} from '../beranda/anatomyCatalog';
import { showcaseProductName } from '../beranda/showcaseCatalog';
import { useAvailability } from '../../catalog/catalogContext';
import { productVisualPath } from './catalogView';
import InspectPopup, { InspectContent } from './InspectPopup';
import { catalogPhotos } from './catalogPhotoRegistry';

export interface CatalogInspectDialogProps {
  readonly catalog: CatalogProjection;
  readonly product: Product | null;
  readonly initialColorId?: string;
  readonly onClose: () => void;
}

export default function CatalogInspectDialog({ catalog, product, initialColorId, onClose }: CatalogInspectDialogProps) {
  const regular = product && !product.series ? product : null;
  return (
    <InspectPopup open={regular !== null} onClose={onClose}>
      {titleId => regular && <InspectRegular key={regular.id} titleId={titleId} catalog={catalog} product={regular}
        initialColorId={initialColorId} onClose={onClose} />}
    </InspectPopup>
  );
}

/** Use the card’s selected color when the customer switches to 3D. */
function InspectRegular({ titleId, catalog, product, initialColorId, onClose }: CatalogInspectDialogProps & {
  readonly titleId: string;
  readonly product: Product;
}) {
  const { locale, copy } = useLocale();
  const availability = useAvailability();
  const name = showcaseProductName(product, locale);
  const colors = offeredColors(product, availability).map(option => localizeColorLabel(option, locale)).join(', ');

  return <InspectContent titleId={titleId} catalog={catalog} name={name} onClose={onClose}
    photos={catalogPhotos(product.id)}
    fallback={<img src={productVisualPath(product)} alt="" className="size-full object-contain p-4" />}
    productFor={() => product} color={resolveActiveColor(product, initialColorId ?? null)} modelAria={() => name}
    description={<>
      <p>{replaceTemplate(copy.inspectPopup.productDescription, { role: copy.studio.roles[product.role] })}</p>
      <p>{replaceTemplate(copy.inspectPopup.colorOptions, { colors })}</p>
      {product.role === 'chain' && <p>{copy.catalogPage.capacityLabel}: {countDecorativeSlots(product)}</p>}
    </>} />;
}
