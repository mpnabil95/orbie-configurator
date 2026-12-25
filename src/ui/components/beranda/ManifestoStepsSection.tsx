import { useRef, useState, type KeyboardEvent } from 'react';
import { ROUTE_PATHS } from '../../config/routes';
import type { CatalogProjection, SavedDesignV3 } from '../../../domain/controlledData';
import { useLocale } from '../../i18n/localeContext';
import { replaceTemplate } from '../../format/display';
import { CapsuleButton, Pill, SectionShell, Sparkle } from '../shared/primitives';
import {
  deriveManifestoFacts,
  describeStarter,
  formatStepCounter,
  getNextStepIndex,
} from './manifestoStepsModel';

function ChromeSparkle({ className = '' }: { readonly className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="manifesto-chrome-sparkle" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="48%" stopColor="#B8C3D5" />
          <stop offset="100%" stopColor="#8F9BB3" />
        </linearGradient>
      </defs>
      <path
        d="M20 2.5 L24.2 15.8 L37.5 20 L24.2 24.2 L20 37.5 L15.8 24.2 L2.5 20 L15.8 15.8 Z"
        fill="url(#manifesto-chrome-sparkle)"
        stroke="#FFFFFF"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="10" cy="10" r="8" />
      <path d="M10 9v4.5" />
      <path d="M10 6.5h.01" />
    </svg>
  );
}

/**
 * Section 4 — Manifesto + 3 langkah interaktif.
 * State langkah murni view-only; tidak memutasi semantic state atau data simpanan.
 */
export default function ManifestoStepsSection({
  catalog,
  starter,
}: {
  readonly catalog: CatalogProjection;
  readonly starter: SavedDesignV3;
}) {
  const { copy, locale } = useLocale();
  const manifesto = copy.home.manifesto;
  const steps = manifesto.steps;
  const [activeId, setActiveId] = useState(steps[0].num);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const facts = deriveManifestoFacts({ products: catalog.selectableCards });
  const starterNames = describeStarter(catalog, starter, locale);
  const specValues = {
    base: facts.baseCount,
    chain: facts.chainCount,
    charm: facts.charmCount,
    min: facts.slotMin,
    max: facts.slotMax,
    slots: facts.localSlotCount,
  };

  const activeIndex = Math.max(
    0,
    steps.findIndex((step) => step.num === activeId),
  );
  const activeStep = steps[activeIndex];

  const selectStep = (index: number) => {
    setActiveId(steps[index].num);
    tabRefs.current[index]?.focus();
  };

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const nextIndex = getNextStepIndex(event.key, index, steps.length - 1);
    if (nextIndex === null) return;
    event.preventDefault();
    selectStep(nextIndex);
  };

  const headline = manifesto.headline;
  const folderLabel = replaceTemplate(manifesto.folderLabel, {
    num: activeStep.num,
  });
  const disclaimer = replaceTemplate(manifesto.disclaimer, {
    slots: facts.localSlotCount,
  });
  const progressAria = replaceTemplate(manifesto.progressAria, {
    current: activeIndex + 1,
    total: steps.length,
  });
  const counter = formatStepCounter(activeIndex, steps.length);

  return (
    <SectionShell
      id="manifesto"
      tone="light"
      padding="py-16 md:py-24 lg:py-32"
      className="manifesto-section overflow-hidden scroll-mt-60 sm:scroll-mt-40 lg:scroll-mt-24"
    >
      <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-14">
        <div data-aos="up" className="min-w-0">
          <span className="manifesto-tag">
            <svg
              className="manifesto-tag-shape"
              viewBox="0 0 220 36"
              preserveAspectRatio="none"
              aria-hidden="true"
              focusable="false"
            >
              <defs>
                <linearGradient
                  id="manifesto-tag-stroke"
                  x1="0"
                  y1="0"
                  x2="1"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#B8C3D5" />
                  <stop offset="48%" stopColor="#FFFFFF" />
                  <stop offset="100%" stopColor="#B8C3D5" />
                </linearGradient>
              </defs>
              <path
                d="M13 1 H207 Q219 1 219 13 V23 L207 35 H13 Q1 35 1 23 V13 Q1 1 13 1 Z"
                fill="#F8FAFF"
                stroke="url(#manifesto-tag-stroke)"
                strokeWidth="1.25"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <span className="manifesto-tag-inner">
              <Sparkle className="h-3.5 w-3.5 text-deep-ink" />
              {manifesto.pill}
            </span>
          </span>

          <h2 className="mt-5 font-display text-[34px] font-bold leading-[1.04] tracking-[-0.02em] text-deep-ink sm:text-4xl lg:text-[52px]">
            <span className="block">{headline[0]}</span>
            <span className="manifesto-headline-accent block">{headline[1]}</span>
            <span className="block">{headline[2]}</span>
          </h2>
        </div>

        <div data-aos="up" className="relative min-w-0 lg:justify-self-end lg:pt-8">
          <div className="manifesto-bento">
            <svg
              className="manifesto-bento-shape"
              viewBox="0 0 480 240"
              preserveAspectRatio="none"
              aria-hidden="true"
              focusable="false"
            >
              <defs>
                <linearGradient
                  id="manifesto-bento-stroke"
                  x1="0"
                  y1="0"
                  x2="1"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#C5B6FF" />
                  <stop offset="100%" stopColor="#B8C3D5" />
                </linearGradient>
              </defs>
              <path
                d="M21 1 H354 C362 1 366 5 374 13 C382 21 388 21 396 21 H463 Q479 21 479 37 V219 Q479 239 459 239 H21 Q1 239 1 219 V21 Q1 1 21 1 Z"
                fill="#FFFFFF"
                stroke="url(#manifesto-bento-stroke)"
                strokeWidth="1.5"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <ChromeSparkle className="manifesto-bento-sparkle" />
            <div className="manifesto-bento-inner">
              <h3 className="font-display text-xl font-semibold leading-snug tracking-[-0.01em] text-deep-ink sm:text-2xl">
                {manifesto.asideTitle}
              </h3>
              <p className="mt-4 text-base leading-relaxed text-ink-muted">
                {replaceTemplate(manifesto.asideBody, starterNames)}
              </p>
              <CapsuleButton
                href="#alur"
                variant="secondary"
                size="sm"
                className="mt-6"
              >
                {manifesto.asideCta}
              </CapsuleButton>
            </div>
          </div>
        </div>
      </div>

      <div
        id="alur"
        className="mt-14 grid scroll-mt-60 gap-10 sm:scroll-mt-40 lg:mt-20 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-14"
      >
        <div data-aos="up" className="min-w-0">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
              {manifesto.stepsPill}
            </span>
            <span aria-hidden="true" className="h-px w-9 bg-chrome-silver" />
          </div>

          <h3 className="mt-4 font-display text-2xl font-bold leading-tight tracking-[-0.02em] text-deep-ink sm:text-[32px]">
            {manifesto.stepsTitle}
          </h3>

          <div
            role="tablist"
            aria-label={manifesto.stepsAria}
            className="manifesto-tablist relative mt-7 flex flex-col gap-3"
          >
            <span aria-hidden="true" className="manifesto-rail" />

            {steps.map((step, index) => {
              const active = step.num === activeStep.num;
              return (
                <button
                  key={step.num}
                  ref={(element) => {
                    tabRefs.current[index] = element;
                  }}
                  type="button"
                  role="tab"
                  id={`steps-tab-${step.num}`}
                  aria-selected={active}
                  aria-controls="steps-panel"
                  tabIndex={active ? 0 : -1}
                  onClick={() => selectStep(index)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  data-manifesto-tab={step.num}
                  data-active={active ? 'true' : 'false'}
                  className="manifesto-tab"
                >
                  <svg
                    className="manifesto-tab-shape"
                    viewBox="0 0 400 64"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path
                      d="M15 1 H385 Q399 1 399 15 V39 Q399 41 397.6 42.4 L378.4 61.6 Q377 63 375 63 H15 Q1 63 1 49 V15 Q1 1 15 1 Z"
                      vectorEffect="non-scaling-stroke"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span aria-hidden="true" className="manifesto-tab-node" />
                  <span className="manifesto-step-num">{step.num}</span>
                  <span className="manifesto-tab-label">{step.tab}</span>
                  {active ? (
                    <span className="manifesto-active-pill">
                      {manifesto.activeLabel}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div data-aos="up" className="manifesto-folder-deck relative min-w-0">
          <div className="manifesto-deck-stage">
            <div className="manifesto-folder-backing-layer" aria-hidden="true">
              <svg
                className="manifesto-layer-svg"
                viewBox="0 0 548 300"
                preserveAspectRatio="none"
                focusable="false"
              >
                <defs>
                  <linearGradient
                    id="manifesto-folder-fill"
                    x1="0"
                    y1="0"
                    x2="1"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#DDD2FF" />
                    <stop offset="100%" stopColor="#C6B5FF" />
                  </linearGradient>
                  <linearGradient
                    id="manifesto-folder-stroke"
                    x1="0"
                    y1="0"
                    x2="1"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#A992FA" />
                    <stop offset="100%" stopColor="#C6B5FF" />
                  </linearGradient>
                </defs>
                <path
                  d="M16 0 H182 C194 0 198 6 206 14 C214 22 218 22 230 22 H424 Q440 22 440 38 V90 H14 V300 Q0 300 0 282 V16 Q0 0 16 0 Z"
                  fill="url(#manifesto-folder-fill)"
                  stroke="url(#manifesto-folder-stroke)"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d="M18 3 H176"
                  fill="none"
                  stroke="rgba(255,255,255,0.55)"
                  strokeWidth="1"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <span className="manifesto-folder-label">{folderLabel}</span>
            </div>

            <div className="manifesto-folder-plate-layer" aria-hidden="true">
              <svg
                className="manifesto-layer-svg"
                viewBox="0 0 240 180"
                preserveAspectRatio="none"
                focusable="false"
              >
                <defs>
                  <linearGradient
                    id="manifesto-plate-fill"
                    x1="0"
                    y1="0"
                    x2="1"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#A8F3FA" />
                    <stop offset="100%" stopColor="#7DE2EF" />
                  </linearGradient>
                </defs>
                <path
                  d="M19 1 H221 Q239 1 239 19 V161 Q239 179 221 179 H19 Q1 179 1 161 V19 Q1 1 19 1 Z"
                  fill="url(#manifesto-plate-fill)"
                  stroke="#6AC7D6"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d="M24 5 H216 Q235 5 235 24"
                  fill="none"
                  stroke="rgba(255,255,255,0.65)"
                  strokeWidth="1"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>

            <div className="manifesto-deck-card">
              <svg
                className="manifesto-deck-card-shape"
                viewBox="0 0 520 380"
                preserveAspectRatio="none"
                aria-hidden="true"
                focusable="false"
              >
                <path
                  d="M21 1 H499 Q519 1 519 21 V349 Q519 367 501 367 H326 C318 367 316 371 310 379 H21 Q1 379 1 359 V21 Q1 1 21 1 Z"
                  fill="#FFFFFF"
                  stroke="none"
                />
              </svg>

              <svg
                className="manifesto-deck-wave"
                viewBox="0 0 280 230"
                preserveAspectRatio="none"
                aria-hidden="true"
                focusable="false"
              >
                <defs>
                  <linearGradient
                    id="manifesto-wave-fill"
                    x1="0"
                    y1="0"
                    x2="1"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#FFE6F2" />
                    <stop offset="52%" stopColor="#F3EDFF" />
                    <stop offset="100%" stopColor="#9CEBF6" />
                  </linearGradient>
                  <linearGradient
                    id="manifesto-wave-stroke"
                    x1="0"
                    y1="0"
                    x2="1"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#83E7F2" />
                    <stop offset="50%" stopColor="#BDA9FF" />
                    <stop offset="100%" stopColor="#FF72B6" />
                  </linearGradient>
                  <clipPath id="manifesto-wave-clip">
                    <path d="M0 0 H260 Q280 0 280 20 V230 H0 Z" />
                  </clipPath>
                </defs>
                <g clipPath="url(#manifesto-wave-clip)">
                  <path
                    d="M58 0 C64 70 104 108 146 132 C190 157 238 160 280 210 L280 0 Z"
                    fill="url(#manifesto-wave-fill)"
                    opacity="0.92"
                  />
                  <path
                    d="M58 0 C64 70 104 108 146 132 C190 157 238 160 280 210"
                    fill="none"
                    stroke="url(#manifesto-wave-stroke)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d="M66 0 C72 64 110 100 152 124 C194 148 236 152 272 196"
                    fill="none"
                    stroke="rgba(255,255,255,0.72)"
                    strokeWidth="1.1"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              </svg>

              <svg
                className="manifesto-deck-card-rim"
                viewBox="0 0 520 380"
                preserveAspectRatio="none"
                aria-hidden="true"
                focusable="false"
              >
                <defs>
                  <linearGradient
                    id="manifesto-card-rim"
                    x1="0"
                    y1="0"
                    x2="1"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="48%" stopColor="#D5DFEE" />
                    <stop offset="100%" stopColor="#A8B6CC" />
                  </linearGradient>
                </defs>
                <path
                  d="M21 1 H499 Q519 1 519 21 V349 Q519 367 501 367 H326 C318 367 316 371 310 379 H21 Q1 379 1 359 V21 Q1 1 21 1 Z"
                  fill="none"
                  stroke="#9AA8BE"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d="M21 1 H499 Q519 1 519 21 V349 Q519 367 501 367 H326 C318 367 316 371 310 379 H21 Q1 379 1 359 V21 Q1 1 21 1 Z"
                  fill="none"
                  stroke="url(#manifesto-card-rim)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  transform="translate(260 190) scale(0.9885 0.9842) translate(-260 -190)"
                />
              </svg>

              <img
                src={`${import.meta.env.BASE_URL}image/icon-card.webp`}
                alt=""
                aria-hidden="true"
                className="manifesto-deck-logo"
                width={108}
                height={108}
                loading="lazy"
                decoding="async"
                data-manifesto-logo="true"
              />

              <div
                role="tabpanel"
                id="steps-panel"
                aria-labelledby={`steps-tab-${activeStep.num}`}
                key={activeStep.num}
                data-manifesto-panel={activeStep.num}
                className="manifesto-step-content relative z-10 p-6 sm:p-8"
              >
                <div className="manifesto-step-header flex items-center gap-3.5 pr-20 sm:pr-28">
                  <span aria-hidden="true" className="manifesto-deck-number">
                    {activeStep.num}
                  </span>
                  <Pill
                    tone="pink"
                    className="manifesto-step-badge font-display tracking-[0.08em]"
                  >
                    {manifesto.stepBadgePrefix}
                    {activeStep.num}
                  </Pill>
                </div>

                <h4 className="manifesto-step-title mt-4 font-display text-2xl font-bold leading-tight tracking-[-0.01em] text-deep-ink">
                  {activeStep.title}
                </h4>
                <p className="manifesto-step-desc mt-3 text-[15px] leading-relaxed text-ink-muted">
                  {replaceTemplate(activeStep.desc, starterNames)}
                </p>

                <div className="manifesto-spec-row mt-5 flex flex-wrap gap-2">
                  {activeStep.specs.map((spec) => (
                    <span key={spec} className="manifesto-spec-pill">
                      {replaceTemplate(spec, specValues)}
                    </span>
                  ))}
                </div>

                <div className="manifesto-step-footer mt-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <CapsuleButton
                    to={activeStep.num === '03' ? ROUTE_PATHS.saved : ROUTE_PATHS.studio}
                    variant="primary-save"
                    size="sm"
                    className="manifesto-cta"
                  >
                    {activeStep.cta}
                  </CapsuleButton>

                  <div className="flex items-center gap-3" aria-label={progressAria}>
                    <div aria-hidden="true" className="manifesto-progress">
                      {steps.map((step, index) => (
                        <span
                          key={step.num}
                          className={`manifesto-progress-segment ${
                            index <= activeIndex ? 'is-filled' : ''
                          } ${index === activeIndex ? 'is-current' : ''}`}
                        />
                      ))}
                    </div>
                    <span className="manifesto-counter tabular-nums">{counter}</span>
                  </div>
                </div>
              </div>
            </div>

            <Sparkle className="manifesto-deck-sparkle manifesto-deck-sparkle--lilac" />
            <Sparkle className="manifesto-deck-sparkle manifesto-deck-sparkle--pink" />
          </div>
        </div>
      </div>

      <div
        className="manifesto-disclaimer mt-8"
        data-mvp-d06="true"
        data-reference-only="MVP-D06"
      >
        <InfoIcon />
        <span>{disclaimer}</span>
      </div>
    </SectionShell>
  );
}
