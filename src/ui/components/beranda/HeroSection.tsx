import ChromeProp from './ChromeProp';
import { useState, type CSSProperties } from 'react';
import { isArchived, offeredColors, visibleProducts } from '../../../application/catalogAvailability';
import { LICHERA_SERIES, type CatalogProjection, type ValidatedReferenceContext } from '../../../domain/controlledData';
import { useAvailability } from '../../catalog/catalogContext';
import { localizeColorLabel, replaceTemplate } from '../../format/display';
import { useAccountHandle } from '../../studio/accountContext';
import type { HeroMotifResult } from './GlbStageRenderer';
import { ROUTE_PATHS } from '../../config/routes';
import { useLocale } from '../../i18n/localeContext';
import { CapsuleButton, Pill, Sparkle } from '../shared/primitives';
import { motifSlug, motifSwatch } from './motifSwatches';
import Interactive3DStage from './Interactive3DStage';

export default function HeroSection({ context, catalog }: {
  readonly context: ValidatedReferenceContext;
  readonly catalog: CatalogProjection;
}) {
  const { copy, locale } = useLocale();
  const hero = copy.home.hero;
  const availability = useAvailability();
  const hasCloud = useAccountHandle() !== null;
  const letters = visibleProducts(catalog, availability).filter(product => product.series === LICHERA_SERIES);
  const motifs = new Set(letters.flatMap(product => offeredColors(product, availability).map(color => color.colorId)));
  const starterLetter = context.starter.instances.find(
    instance => context.catalog.productById[instance.productId].series === LICHERA_SERIES,
  );
  const letterProduct = starterLetter && catalog.productById[starterLetter.productId];
  const offered = letterProduct && !isArchived(availability, letterProduct.id)
    ? offeredColors(letterProduct, availability, starterLetter?.colorId) : [];
  const [choice, setChoice] = useState<{ instanceId: string; colorId: string; attempt: number }>();
  const [result, setResult] = useState<HeroMotifResult>();
  const requested = starterLetter && choice?.instanceId === starterLetter.id
    && offered.some(color => color.colorId === choice.colorId)
    ? choice.colorId : starterLetter?.colorId;
  const activeResult = result?.context === context ? result : undefined;
  const failed = activeResult?.kind === 'failed' && activeResult.colorId === requested;
  const ready = activeResult?.kind === 'ready' || activeResult?.kind === 'failed';
  const selected = failed ? activeResult.shownColorId : requested;
  const selectedMotif = offered.find(color => color.colorId === selected);
  const selectedCharacter = selected
    ? hero.motifCharacters[motifSlug(selected) as keyof typeof hero.motifCharacters]
      ?? hero.motifCharacterFallback
    : '';
  const pending = !failed && (ready
    ? activeResult.shownColorId !== requested
    : requested !== starterLetter?.colorId);

  return (
    <section className="beranda-hero relative overflow-hidden">
      <ChromeProp asset="chains" className="hero-chrome-chains" eager />
      <ChromeProp asset="chains" className="hero-chrome-chains hero-chrome-chains--echo" />
      <ChromeProp asset="star" className="chrome-float chrome-float--hero" />
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
        viewBox="0 0 1440 900"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <ellipse
          cx="720"
          cy="468"
          rx="560"
          ry="214"
          transform="rotate(-10 720 468)"
          stroke="#B8C3D5"
          strokeOpacity="0.5"
          strokeWidth="1.2"
        />
        <ellipse
          cx="742"
          cy="438"
          rx="680"
          ry="268"
          transform="rotate(14 742 438)"
          stroke="#B8C3D5"
          strokeOpacity="0.5"
          strokeWidth="1"
        />
      </svg>
      <div className="relative mx-auto w-full max-w-[1600px] px-6 lg:px-10 2xl:max-w-[1800px] 2xl:px-12">
        <div className="beranda-hero-layout grid items-center gap-6 py-10">
          <div className="beranda-hero-copy flex min-w-0 flex-col items-start justify-center self-center">
            <Pill tone="eyebrow-gloss" className="gap-2 px-4 py-2 xl:text-[13px]">
              <span className="text-[#5263FF]" aria-hidden="true">
                ✦
              </span>
              <span>{hero.eyebrow}</span>
            </Pill>

            <h1 className="hero-headline mt-3 max-w-full">
              <span className="sr-only">{hero.headlineTop} {hero.headlineAccent}</span>
              <img
                src={`${import.meta.env.BASE_URL}image/y2k/hero-custom-bag-charms.webp`}
                className="hero-headline-art"
                width={1400}
                height={1050}
                alt=""
                aria-hidden="true"
                draggable={false}
                loading="eager"
                decoding="async"
              />
            </h1>

            <p data-aos="up" className="mt-4 max-w-[520px] text-[15px] leading-[1.55] text-ink-muted xl:text-[15.5px]">{hero.body}</p>

            <div data-aos="up" className="mt-6 flex flex-wrap items-center gap-3.5">
              <CapsuleButton
                to={ROUTE_PATHS.studio}
                variant="primary-save"
                className="orbie-hero-cta min-h-12 px-6 py-3 text-[14.5px] font-semibold xl:min-h-[52px]"
              >
                {hero.ctaPrimary}
              </CapsuleButton>
              <CapsuleButton
                to={ROUTE_PATHS.catalog}
                variant="secondary"
                className="orbie-hero-secondary min-h-12 px-6 py-3 text-[14.5px] font-semibold xl:min-h-[52px]"
              >
                {hero.ctaSecondary}
              </CapsuleButton>
            </div>

            <Pill
              tone="soft"
              className="mt-4 gap-2 whitespace-normal px-4 py-2 text-[12px] leading-snug xl:text-[13px]"
            >
              {hero.badge}
            </Pill>
          </div>

          <div className="hero-stage-column flex min-w-0 items-center justify-center self-center">
            <Interactive3DStage context={context}
              motifInstanceId={starterLetter?.id} motifColorId={requested} motifAttempt={choice?.attempt ?? 0} onMotifResult={setResult} />
          </div>

          <ul className="beranda-hero-highlights grid w-full min-w-0 gap-4 self-center xl:gap-5">
            <li className="rounded-card border border-chrome-silver bg-paper-white px-5 py-5">
              <HighlightHeader number="01" title={hero.collection} icon="motif" />
              <p className="mt-2 text-sm text-ink-muted">
                {replaceTemplate(hero.collectionFacts, { letters: letters.length, motifs: motifs.size })}
              </p>
              {starterLetter && offered.length > 1 && activeResult?.kind !== 'unavailable' ? (
                <div className="mt-3">
                  <fieldset className="hero-motif-picker min-w-0">
                    <legend className="sr-only">{hero.motif}</legend>
                    <p className="hero-motif-hint">{hero.motifHint}</p>
                    <p className="hero-motif-current">
                      <span className="hero-motif-active-badge">
                        <span className="hero-motif-active-swatch" aria-hidden="true"
                          style={{ '--motif-swatch': motifSwatch(selected ?? '') } as CSSProperties} />
                        {hero.motifActiveLabel}
                      </span>
                      <strong>{selectedMotif && localizeColorLabel(selectedMotif, locale)}</strong>
                    </p>
                    <p className="hero-motif-character">{selectedCharacter}</p>
                    <div className="hero-motif-grid">
                      {offered.map(color => {
                        const label = localizeColorLabel(color, locale);
                        return (
                          <label key={color.colorId} className="hero-motif-choice" title={label}>
                            <input className="sr-only" type="radio" name="hero-motif" value={color.colorId}
                              aria-label={label} checked={color.colorId === selected}
                              onChange={() => {
                                if (failed) setResult({ context, kind: 'ready', shownColorId: activeResult.shownColorId });
                                setChoice(previous => ({ instanceId: starterLetter.id, colorId: color.colorId, attempt: (previous?.attempt ?? 0) + 1 }));
                              }} />
                            <span className="hero-motif-swatch" aria-hidden="true"
                              style={{ '--motif-swatch': motifSwatch(color.colorId) } as CSSProperties} />
                            <span className="hero-motif-name">{label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                  <span role="status" className="block text-xs text-ink-muted">
                    {failed ? hero.motifError : pending ? hero.motifLoading : ''}
                  </span>
                </div>
              ) : (
                <a className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold underline" href="#anatomi">{hero.anatomy}</a>
              )}
            </li>
            <li className="rounded-card border border-chrome-silver bg-paper-white px-5 py-5">
              <HighlightHeader number="02" title={hero.studioBadge} icon="studio" />
              <h2 className="mt-2 font-display text-lg font-semibold">{hero.tryTitle}</h2>
              <p className="mt-1 text-sm text-ink-muted">{hero.tryBody}</p>
            </li>
            <li className="rounded-card border border-chrome-silver bg-paper-white px-5 py-5">
              <HighlightHeader number="03" title={hero.saveBadge} icon="save" />
              <h2 className="mt-2 font-display text-lg font-semibold">{hero.saveTitle}</h2>
              <p className="mt-1 text-sm text-ink-muted">{hero.saveBody}{hasCloud ? ' ' + hero.cloud : ''}</p>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

function HighlightHeader({ number, title, icon }: {
  readonly number: string;
  readonly title: string;
  readonly icon: 'motif' | 'studio' | 'save';
}) {
  const label = <><span aria-hidden="true">{number} // </span>{title}</>;
  return (
    <div className="hero-highlight-header">
      {icon === 'motif'
        ? <h2 className="hero-chrome-pill">{label}</h2>
        : <span className="hero-chrome-pill">{label}</span>}
      <span className="hero-chrome-icon" aria-hidden="true">
        {icon === 'motif' ? <Sparkle /> : (
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
            {icon === 'studio'
              ? <path d="m10 2 7 4v8l-7 4-7-4V6l7-4ZM3 6l7 4 7-4m-7 4v8" />
              : <path d="M5 3h10v15l-5-3-5 3V3Z" />}
          </svg>
        )}
      </span>
    </div>
  );
}
