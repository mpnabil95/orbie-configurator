import { useEffect, useId, useState } from 'react';
import { licheraRecipe } from '../../../data/licheraHybridData';
import type { CatalogProjection } from '../../../domain/controlledData';
import StockLabel from '../../catalog/StockLabel';
import { formatSimulatedIdr, localizeColorLabel, replaceTemplate } from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import { workspaceCopy } from '../../i18n/workspace';
import AnatomyPreviewHost from '../beranda/AnatomyPreviewHost';
import Modal from '../shared/Modal';
import { designColor, letterIndex, letterOf, type OfferedDesign } from './LicheraDesignCard';

const roundButton = 'grid size-10 shrink-0 place-items-center rounded-full border border-chrome-silver bg-paper-white text-lg leading-none text-deep-ink transition hover:border-[#5263FF] hover:text-[#5263FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5263FF] focus-visible:ring-offset-2';

interface InspectProps {
  readonly catalog: CatalogProjection;
  readonly onClose: () => void;
  readonly onAdd: (choice: { productId: string; colorId: string }) => void;
}

/** Large popup for one resin design: letter slider, photo or 3D model, and the way into the Studio. */
export default function LicheraInspectDialog({ offered, ...props }: InspectProps & { readonly offered: OfferedDesign | undefined }) {
  const titleId = useId();
  const open = offered !== undefined;

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  return (
    <Modal open={open} titleId={titleId} onDismiss={props.onClose} dismissOnBackdrop
      className="h-[88dvh] w-[92vw] max-w-none overflow-hidden rounded-[24px] p-0 md:h-[max(76dvh,min(34rem,92dvh))] md:w-[78vw]">
      {offered && <InspectDesign key={offered.design.slug} offered={offered} titleId={titleId} {...props} />}
    </Modal>
  );
}

function InspectDesign({ catalog, offered, titleId, onClose, onAdd }: InspectProps & {
  readonly offered: OfferedDesign;
  readonly titleId: string;
}) {
  const { locale, copy } = useLocale();
  const labels = copy.lichera;
  const sliderId = useId();
  const { design, letters } = offered;
  const [chosen, setChosen] = useState(design.coverLetter);
  const [show3d, setShow3d] = useState(false);
  const index = letterIndex(offered, chosen);
  const product = letters[index];
  const letter = letterOf(product);
  const color = designColor(design, product);
  const name = color ? localizeColorLabel(color, locale) : labels.blankName;
  const photo = design.photos[letter];
  const text = (template: string) => replaceTemplate(template, { design: name, letter });
  const step = (offset: number) => setChosen(letterOf(letters[(index + offset + letters.length) % letters.length]));

  return (
    <div data-lichera-inspect={design.slug} className="relative flex h-full flex-col landscape:md:flex-row">
      <div className="relative min-h-0 flex-1 bg-[#F3F5FC] landscape:md:aspect-square landscape:md:h-full landscape:md:max-w-[56%] landscape:md:flex-none">
        {show3d && color ? <>
          <AnatomyPreviewHost catalog={catalog} product={product} color={color} role={product.role}
            previewAria={text(labels.modelAria)} loadingLabel={workspaceCopy[locale].previewLoading}
            fallbackLabel={workspaceCopy[locale].previewFallback} />
          <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs font-medium text-deep-ink/75">
            {labels.dragHint}
          </p>
        </> : photo ? (
          <img src={photo} alt={text(labels.photoAlt)} className="absolute inset-0 h-full w-full object-contain" />
        ) : (
          <div data-photo-pending={letter} className="absolute inset-5 grid content-center justify-items-center gap-3 rounded-card border border-dashed border-chrome-silver bg-frost-white p-4 text-center">
            <span aria-hidden="true" className="font-display text-8xl font-bold text-deep-ink/25">{letter}</span>
            <p className="text-sm text-ink-muted">{text(labels.photoPending)}</p>
          </div>
        )}
      </div>

      <div className="flex min-w-0 shrink-0 flex-col gap-5 overflow-y-auto p-6 landscape:md:flex-1 landscape:md:shrink landscape:md:justify-center landscape:md:p-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{copy.studio.roles[product.role]}</p>
            <h2 id={titleId} className="mt-1 font-display text-2xl font-bold leading-snug text-deep-ink">{name}</h2>
            <p className="mt-1 text-sm text-ink-muted" aria-live="polite">{text(labels.letterLabel)}</p>
          </div>
          {color && <div className="flex flex-col items-end gap-1.5">
            <span className="font-display text-xl font-bold tabular-nums text-[#5263FF]">{formatSimulatedIdr(product.unitPriceIdr)}</span>
            <StockLabel productId={product.id} />
          </div>}
        </div>

        <div className="flex items-center gap-3">
          <button type="button" className={roundButton} aria-label={labels.previousLetter} onClick={() => step(-1)}>‹</button>
          <div className="min-w-0 flex-1">
            <label htmlFor={sliderId} className="sr-only">{text(labels.sliderLabel)}</label>
            <input id={sliderId} type="range" min={0} max={letters.length - 1} step={1} value={index}
              aria-valuetext={text(labels.letterLabel)} onChange={event => setChosen(letterOf(letters[Number(event.target.value)]))}
              className="block w-full cursor-pointer accent-[#5263FF]" />
            <div aria-hidden="true" className="flex justify-between text-[11px] font-semibold text-ink-muted">
              <span>{letterOf(letters[0])}</span><span>{letterOf(letters[letters.length - 1])}</span>
            </div>
          </div>
          <button type="button" className={roundButton} aria-label={labels.nextLetter} onClick={() => step(1)}>›</button>
        </div>

        {color ? <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => setShow3d(!show3d)}
            className="orbie-btn flex-1 whitespace-nowrap border border-chrome-silver bg-paper-white px-5 py-2.5 text-sm">
            {show3d ? labels.showPhoto : labels.show3d}
          </button>
          <button type="button" onClick={() => onAdd({ productId: product.id, colorId: color.colorId })}
            className="orbie-btn orbie-btn--blue flex-1 whitespace-nowrap px-5 py-2.5 text-sm">
            {labels.addInStudio}
          </button>
        </div> : <p className="text-sm leading-relaxed text-ink-muted">{labels.no3dYet}</p>}

        {show3d && color && licheraRecipe(color.colorId)?.multiColorNote &&
          <p className="text-xs leading-relaxed text-ink-muted">{labels.multiColorRequestNote}</p>}
      </div>

      <button type="button" onClick={onClose} aria-label={copy.catalogPage.closeAria}
        className={`${roundButton} absolute right-4 top-4 text-sm`}>✕</button>
    </div>
  );
}
