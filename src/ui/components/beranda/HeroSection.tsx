import type { ValidatedReferenceContext } from '../../../domain/controlledData';
import { ROUTE_PATHS } from '../../config/routes';
import { useLocale } from '../../i18n/localeContext';
import { CapsuleButton, Pill, Sparkle } from '../shared/primitives';
import Interactive3DStage from './Interactive3DStage';

function BentoIcon({ icon }: { readonly icon: string }) {
  if (icon === 'sparkle') {
    return <Sparkle className="h-6 w-6 xl:h-7 xl:w-7" />;
  }
  if (icon === 'save') {
    return (
      <svg
        viewBox="0 0 24 24"
        className="h-6 w-6 xl:h-7 xl:w-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
        <path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7" />
        <path d="M7 3v4a1 1 0 0 0 1 1h7" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6 xl:h-7 xl:w-7"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

/**
 * Hero Beranda ORBIÉ — DESIGN.md §6.1.
 * Grid 3 kolom asimetris: kiri eyebrow, H1, body, CTA, badge MVP;
 * tengah Interactive3DStage; kanan 3 kartu bento.
 */
export default function HeroSection({ context }: { readonly context: ValidatedReferenceContext }) {
  const { copy } = useLocale();
  const hero = copy.home.hero;
  const eyebrowParts = hero.eyebrow.split(' ');
  const eyebrowGlyph = eyebrowParts[0];
  const eyebrowText = eyebrowParts.slice(1).join(' ');

  return (
    <section className="relative overflow-hidden bg-transparent">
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
      <div className="relative mx-auto w-full max-w-[1600px] px-6 lg:px-10 xl:px-12 2xl:max-w-[1800px]">
        <div className="grid grid-cols-1 items-center gap-6 py-6 lg:min-h-[calc(100vh-72px)] lg:grid-cols-[1.025fr_1.15fr_1.025fr] lg:gap-8 lg:py-8 xl:min-h-[calc(100vh-76px)] xl:grid-cols-[1.025fr_1.2fr_1.025fr] xl:gap-10">
          <div className="flex min-w-0 flex-col items-start justify-center lg:self-stretch">
            <Pill tone="eyebrow-gloss" className="gap-2 px-4 py-2 xl:text-[13px]">
              <span className="text-[#5263FF]" aria-hidden="true">
                {eyebrowGlyph}
              </span>
              <span>{eyebrowText}</span>
            </Pill>

            <div className="mt-5 flow-root w-full max-w-[300px] sm:max-w-[360px] lg:max-w-[390px] xl:max-w-[490px] 2xl:max-w-[520px]">
              <h1 className="sr-only">{`${hero.headlineTop} ${hero.headlineAccent}`}</h1>
              <img
                src={`${import.meta.env.BASE_URL}image/hero-custom-bag-charms.webp`}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="-ml-[7.6%] -mt-[13.45%] -mb-[13.06%] h-auto w-full select-none object-contain"
              />
            </div>

            <p data-aos="up" className="mt-5 max-w-[480px] text-[15px] leading-[1.6] text-ink-muted xl:text-[17px]">{hero.body}</p>

            <div data-aos="up" className="mt-7 flex flex-wrap items-center gap-3.5">
              <CapsuleButton
                to={ROUTE_PATHS.studio}
                variant="primary-save"
                className="orbie-hero-cta h-12 xl:h-[52px] border border-white/30 bg-gradient-to-b from-[#697DFF] to-[#4A5BFF] px-7 text-[14px] font-semibold text-white xl:px-8 xl:text-[15px] shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.48),0_8px_20px_rgba(82,99,255,0.28)] transition-all hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5263FF]"
              >
                {hero.ctaPrimary}
              </CapsuleButton>
              <CapsuleButton
                to={ROUTE_PATHS.catalog}
                variant="secondary"
                className="orbie-hero-secondary h-12 xl:h-[52px] border border-[#B8C3D5] bg-white px-7 text-[14px] font-semibold text-[#25243A] xl:px-8 xl:text-[15px] shadow-[inset_0_1px_1px_rgba(255,255,255,0.95),0_4px_12px_rgba(37,36,58,0.06)] hover:border-[#5263FF]/50"
              >
                {hero.ctaSecondary}
              </CapsuleButton>
            </div>

            <Pill
              tone="info-gloss"
              className="mt-5 gap-2 whitespace-normal px-4 py-2 text-[12px] leading-snug xl:text-[13px]"
            >
              {hero.badge}
            </Pill>
          </div>

          <div className="flex min-w-0 items-center justify-center lg:self-stretch">
            <Interactive3DStage context={context} />
          </div>

          <ul className="flex w-full min-w-0 flex-col justify-center gap-4 self-center xl:gap-5" aria-label={hero.headlineTop}>
            {hero.bentoCards.map((card) => {
              const badgeTone =
                card.icon === 'layers'
                  ? 'badge-blue'
                  : card.icon === 'sparkle'
                    ? 'badge-lilac'
                    : 'badge-pink';
              return (
                <li data-aos="up"
                  key={card.tag}
                  className="rounded-[18px] border border-[#B8C3D5] bg-white/95 px-5 py-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_16px_rgba(37,36,58,0.05)] xl:px-7 xl:py-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <Pill tone={badgeTone} className="px-3.5 py-1 text-[11px] xl:text-[12px]">{card.tag}</Pill>
                    <span aria-hidden="true" className="shrink-0 text-[#5A627A] opacity-100">
                      <BentoIcon icon={card.icon} />
                    </span>
                  </div>
                  <h2 className="mt-3.5 font-display text-[16px] font-semibold leading-snug text-deep-ink xl:text-[18px]">
                    {card.title}
                  </h2>
                  <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-[1.5] text-ink-muted xl:text-[15px]">{card.desc}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
