import { licheraRecipe } from '../../../data/licheraHybridData';
import type { CatalogProjection } from '../../../domain/controlledData';
import { localizeColorLabel, replaceTemplate } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import { licheraGallery } from './gallery';
import InspectPopup, { InspectContent } from './InspectPopup';
import { designColor, letterIndex, letterOf, type OfferedDesign } from './LicheraDesignCard';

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
  const cover = letters[letterIndex(offered, design.coverLetter)];
  const color = designColor(design, cover);
  const name = color ? localizeColorLabel(color, locale) : copy.lichera.blankName;

  return (
    <InspectContent titleId={titleId} catalog={catalog} name={name} color={color} onClose={onClose}
      photos={licheraGallery(design, letters.map(letterOf), letterOf(cover))}
      productFor={photo => letters.find(product => letterOf(product) === photo?.letter) ?? cover}
      modelAria={product => replaceTemplate(copy.lichera.modelAria, { design: name, letter: letterOf(product) })}
      description={color ? <>
        <p>{replaceTemplate(copy.inspectPopup.licheraDescription, { design: name, count: letters.length })}</p>
        {licheraRecipe(color.colorId)?.multiColorNote && <p>{copy.lichera.multiColorRequestNote}</p>}
      </> : <>
        <p>{replaceTemplate(copy.inspectPopup.blankDescription, { design: name })}</p>
        <p>{copy.lichera.no3dYet}</p>
      </>} />
  );
}
