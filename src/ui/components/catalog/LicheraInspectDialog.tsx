import { licheraRecipe } from '../../../data/licheraHybridData';
import type { CatalogProjection } from '../../../domain/controlledData';
import { localizeColorLabel, replaceTemplate } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import { resinPhotos } from './catalogPhotoRegistry';
import InspectPopup, { InspectContent } from './InspectPopup';
import { designColor, letterOf, ResinLetterPreview, type OfferedDesign } from './LicheraDesignCard';

interface InspectProps {
  readonly catalog: CatalogProjection;
  readonly onClose: () => void;
}

/** Popup for one resin design: photos, and the 3D model of the letter in the photo. */
export default function LicheraInspectDialog({ offered, ...props }: InspectProps & { readonly offered: OfferedDesign | undefined }) {
  return (
    <InspectPopup open={offered !== undefined} onClose={props.onClose}>
      {titleId => offered && <InspectDesign key={offered.design.slug} offered={offered} titleId={titleId} {...props} />}
    </InspectPopup>
  );
}

function InspectDesign({ catalog, offered, titleId, onClose }: InspectProps & {
  readonly offered: OfferedDesign;
  readonly titleId: string;
}) {
  const { locale, copy } = useLocale();
  const { design, letters } = offered;
  const photos = resinPhotos(design.colorId, letters.map(letterOf));
  const cover = letters.find(product => letterOf(product) === photos[0]?.letter) ?? letters[0];
  const color = designColor(design, cover);
  const name = color ? localizeColorLabel(color, locale) : design.slug;

  return (
    <InspectContent titleId={titleId} catalog={catalog} name={name} color={color} onClose={onClose}
      photos={photos} fallback={<ResinLetterPreview letter={letterOf(cover)} color={color} />}
      productFor={photo => letters.find(product => letterOf(product) === photo?.letter) ?? cover}
      modelAria={product => replaceTemplate(copy.lichera.modelAria, { design: name, letter: letterOf(product) })}
      description={<>
        <p>{replaceTemplate(copy.inspectPopup.licheraDescription, { design: name, count: letters.length })}</p>
        {color && licheraRecipe(color.colorId)?.multiColorNote && <p>{copy.lichera.multiColorRequestNote}</p>}
      </>} />
  );
}
