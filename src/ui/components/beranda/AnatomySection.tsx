import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { LICHERA_SERIES, type CatalogProjection, type Product, type ProductRole } from '../../../domain/controlledData';
import { ROUTE_PATHS } from '../../config/routes';
import {
  formatSimulatedIdr,
  localizeColorLabel,
  replaceTemplate,
} from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import { CapsuleButton, Sparkle } from '../shared/primitives';
import AnatomyPreviewHost from './AnatomyPreviewHost';
import {
  ANATOMY_ROLE_CONFIGS,
  DEFAULT_ANATOMY_ROLE,
  countDecorativeSlots,
  formatReferenceDimensions,
  getAnatomyProduct,
  resolveActiveColor,
} from './anatomyCatalog';
import { motifSwatch } from './motifSwatches';
import { showcaseProductName } from './showcaseCatalog';

type AnatomyStarKind = 'sparkle' | 'dot';

interface AnatomyStarSpec {
  readonly kind: AnatomyStarKind;
  readonly top: string;
  readonly left: string;
  readonly size: number;
  readonly color: string;
  readonly duration: string;
  readonly delay: string;
}

interface AnatomyShootingStarSpec {
  readonly top: string;
  readonly left: string;
  readonly width: number;
  readonly height: number;
  readonly duration: string;
  readonly delay: string;
}

const ANATOMY_STARS: readonly AnatomyStarSpec[] = [
  { kind: 'sparkle', top: '14%', left: '6%', size: 14, color: '#83E7F2', duration: '4.8s', delay: '0.3s' },
  { kind: 'sparkle', top: '20%', left: '91%', size: 12, color: '#BDA9FF', duration: '5.6s', delay: '1.1s' },
  { kind: 'sparkle', top: '47%', left: '3%', size: 13, color: '#FF72B6', duration: '4.2s', delay: '2.0s' },
  { kind: 'sparkle', top: '78%', left: '94%', size: 15, color: '#83E7F2', duration: '6.1s', delay: '0.8s' },
  { kind: 'sparkle', top: '11%', left: '57%', size: 12, color: '#FFFFFF', duration: '5.2s', delay: '1.7s' },
  { kind: 'dot', top: '12%', left: '22%', size: 3, color: '#FFFFFF', duration: '3.8s', delay: '0.2s' },
  { kind: 'dot', top: '18%', left: '39%', size: 2.5, color: '#D9E4FF', duration: '4.4s', delay: '1.4s' },
  { kind: 'dot', top: '28%', left: '96%', size: 3, color: '#83E7F2', duration: '5.0s', delay: '2.6s' },
  { kind: 'dot', top: '38%', left: '1.5%', size: 2.5, color: '#FFFFFF', duration: '3.4s', delay: '0.9s' },
  { kind: 'dot', top: '52%', left: '97%', size: 3.5, color: '#D9E4FF', duration: '6.4s', delay: '3.1s' },
  { kind: 'dot', top: '63%', left: '2%', size: 3, color: '#83E7F2', duration: '4.1s', delay: '1.9s' },
  { kind: 'dot', top: '72%', left: '90%', size: 2.5, color: '#FFFFFF', duration: '5.8s', delay: '0.5s' },
  { kind: 'dot', top: '86%', left: '12%', size: 3, color: '#D9E4FF', duration: '4.7s', delay: '2.3s' },
  { kind: 'dot', top: '88%', left: '68%', size: 2.5, color: '#83E7F2', duration: '3.9s', delay: '1.2s' },
  { kind: 'dot', top: '33%', left: '86%', size: 2, color: '#FFFFFF', duration: '5.4s', delay: '3.7s' },
  { kind: 'dot', top: '58%', left: '8%', size: 2.5, color: '#D9E4FF', duration: '4.9s', delay: '2.8s' },
];

const ANATOMY_SHOOTING_STARS: readonly AnatomyShootingStarSpec[] = [
  { top: '18%', left: '12%', width: 120, height: 2, duration: '7s', delay: '1s' },
  { top: '34%', left: '68%', width: 100, height: 1.5, duration: '11s', delay: '5.5s' },
  { top: '64%', left: '24%', width: 140, height: 2, duration: '15s', delay: '9.5s' },
];

function AnatomyCelestialBackground() {
  return (
    <div
      data-anatomy-celestial="true"
      aria-hidden="true"
      className="anatomy-celestial-background"
    >
      <div className="anatomy-celestial-grid" />
      <div className="anatomy-celestial-glow" />

      <div className="anatomy-star-field">
        {ANATOMY_STARS.map((star, index) => {
          const style: CSSProperties = {
            top: star.top,
            left: star.left,
            width: star.size,
            height: star.size,
            color: star.color,
            animationDuration: star.duration,
            animationDelay: star.delay,
          };

          if (star.kind === 'sparkle') {
            return (
              <Sparkle
                key={`anatomy-sparkle-${index}`}
                data-anatomy-star="sparkle"
                className="anatomy-star anatomy-star--sparkle"
                style={style}
              />
            );
          }

          return (
            <span
              key={`anatomy-dot-${index}`}
              data-anatomy-star="dot"
              className="anatomy-star anatomy-star--dot"
              style={style}
            />
          );
        })}
      </div>

      {ANATOMY_SHOOTING_STARS.map((star, index) => (
        <span
          key={`anatomy-shooting-star-${index}`}
          data-anatomy-shooting-star="true"
          className="anatomy-shooting-star"
          style={{
            top: star.top,
            left: star.left,
            width: star.width,
            height: star.height,
            animationDuration: star.duration,
            animationDelay: star.delay,
          }}
        />
      ))}
    </div>
  );
}

function AnatomyOrbitDecor() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 600 500"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient
          id="anatomy-orbit-chrome"
          x1="0"
          y1="0"
          x2="600"
          y2="500"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#B8C3D5" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="#83E7F2" stopOpacity="0.7" />
          <stop offset="1" stopColor="#BDA9FF" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      <g opacity="0.55" stroke="url(#anatomy-orbit-chrome)" strokeWidth="1.4">
        <ellipse cx="300" cy="250" rx="210" ry="78" transform="rotate(-18 300 250)" />
        <ellipse cx="300" cy="250" rx="170" ry="105" transform="rotate(24 300 250)" />
      </g>
      <path
        d="M118 118l5 14 14 5-14 5-5 14-5-14-14-5 14-5z"
        fill="#FF72B6"
        opacity="0.75"
      />
      <path
        d="M482 372l4 11 11 4-11 4-4 11-4-11-11-4 11-4z"
        fill="#83E7F2"
        opacity="0.8"
      />
    </svg>
  );
}

/**
 * Section anatomi komponen — data nama, harga, warna, material, dimensi,
 * dan kapasitas slot dibaca dari CatalogProjection tervalidasi.
 * Interaksi tab/warna hanya mengubah state tampilan lokal.
 */
export default function AnatomySection({
  catalog,
}: {
  readonly catalog: CatalogProjection;
}) {
  const { locale, copy } = useLocale();
  const anatomy = copy.home.anatomy;

  const [activeRole, setActiveRole] = useState<ProductRole>(DEFAULT_ANATOMY_ROLE);
  const [productId, setProductId] = useState<string | null>(null);
  const [colorId, setColorId] = useState<string | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeIndex = Math.max(
    0,
    ANATOMY_ROLE_CONFIGS.findIndex((item) => item.role === activeRole),
  );
  const activeConfig = ANATOMY_ROLE_CONFIGS[activeIndex];
  const products = catalog.selectableCards.filter(product => product.role === activeRole);
  const letters = products.filter(product => product.series === LICHERA_SERIES)
    .sort((left, right) => left.id.localeCompare(right.id, 'en'));
  const activeProduct = products.find(product => product.id === productId) ?? getAnatomyProduct(catalog, activeRole);
  const activeColor = resolveActiveColor(activeProduct, colorId);
  const activeName = activeProduct
    ? showcaseProductName(activeProduct, locale)
    : activeConfig.productId;
  const activeColorLabel = activeColor ? localizeColorLabel(activeColor, locale) : '';
  const productChip = (product: Product, label: string) => (
    <label key={product.id} className="relative inline-flex max-w-full cursor-pointer">
      <input type="radio" name="anatomy-product" value={product.id}
        aria-label={showcaseProductName(product, locale)}
        checked={activeProduct?.id === product.id}
        onChange={() => { setProductId(product.id); setColorId(null); }}
        className="peer sr-only" />
      <span className="anatomy-choice inline-flex w-full items-center justify-center rounded-pill border px-3 text-center text-sm">
        {label}
      </span>
    </label>
  );
  const eyebrowParts = anatomy.eyebrow.split('•');
  const eyebrowLead = eyebrowParts[0]?.trim() ?? anatomy.eyebrow;
  const eyebrowTail = eyebrowParts.slice(1).join('•').trim();

  const selectRole = (role: ProductRole, index: number) => {
    setActiveRole(role);
    setProductId(null);
    setColorId(null);
    tabRefs.current[index]?.focus();
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = ANATOMY_ROLE_CONFIGS.length - 1;
    let next: number | null = null;

    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      next = index === last ? 0 : index + 1;
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      next = index === 0 ? last : index - 1;
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = last;
    }

    if (next === null) return;
    event.preventDefault();
    selectRole(ANATOMY_ROLE_CONFIGS[next].role, next);
  };

  if (!activeProduct || !activeColor) {
    return (
      <section
        id="anatomi"
        aria-labelledby="anatomi-title"
        className="relative overflow-hidden bg-orbie-dark text-paper-white"
      >
        <div className="relative mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
            <span className="text-paper-white">{anatomy.titleLead}</span>
            <span className="text-bubblegum-pink">{anatomy.titleAccent}</span>
          </h2>
          <p className="mt-4 max-w-xl text-sm text-paper-white/70">{anatomy.unavailable}</p>
        </div>
      </section>
    );
  }

  const roleCopy = anatomy.roles[activeRole];
  const slots = countDecorativeSlots(activeProduct);
  const dimensions = formatReferenceDimensions(activeProduct);
  const total = ANATOMY_ROLE_CONFIGS.length;
  const progressText = `${activeConfig.num} / ${String(total).padStart(2, '0')}`;

  const material = activeProduct.material.trim();
  const materialLabel = material ? anatomy.labels.material : anatomy.labels.role;
  const materialValue = material.toLowerCase() === 'resin' ? 'Resin' : material || roleCopy.label;
  const isLichera = activeProduct.series === LICHERA_SERIES;

  let sizeLabel = anatomy.labels.size;
  let sizeValue: string;

  if (!dimensions) {
    sizeLabel = anatomy.labels.capacity;
    const fallback = anatomy.capacityFallback[activeRole];
    sizeValue =
      activeRole === 'chain' ? replaceTemplate(fallback, { slots }) : fallback;
  } else if (activeRole === 'chain' && slots > 0) {
    sizeValue = `${dimensions} • ${replaceTemplate(anatomy.capacityFallback.chain, {
      slots,
    })}`;
  } else {
    sizeValue = dimensions;
  }

  return (
    <section
      id="anatomi"
      aria-labelledby="anatomi-title"
      data-anatomy-product={activeProduct.id}
      data-anatomy-selectable={activeProduct.selectable ? 'true' : 'false'}
      className="relative overflow-hidden bg-deep-ink text-paper-white scroll-mt-60 sm:scroll-mt-40 lg:scroll-mt-24"
    >
      <AnatomyCelestialBackground />

      <div className="relative z-[1] mx-auto max-w-[1240px] px-4 py-16 sm:px-6 md:py-24 lg:px-8 lg:py-28">
        <header data-aos="up" className="max-w-3xl">
          <span data-anatomy-badge="true" className="anatomy-eyebrow-badge">
            <Sparkle className="anatomy-badge-sparkle" />
            <span className="anatomy-eyebrow-text">
              {eyebrowLead}
              {eyebrowTail ? (
                <>
                  {' '}
                  <span className="anatomy-eyebrow-dot" aria-hidden="true">
                    •
                  </span>{' '}
                  {eyebrowTail}
                </>
              ) : null}
            </span>
          </span>
          <h2
            id="anatomi-title"
            className="mt-5 font-display text-3xl font-bold leading-[1.05] tracking-[-0.02em] sm:text-4xl lg:text-5xl"
          >
            <span className="text-paper-white">{anatomy.titleLead}</span>
            <span className="text-bubblegum-pink [text-shadow:0_1px_0_rgba(255,255,255,0.22)]">
              {anatomy.titleAccent}
            </span>
          </h2>
        </header>

        <div data-aos="fade" className="mt-10 rounded-[24px] bg-[linear-gradient(135deg,#B8C3D5,#83E7F2_45%,#BDA9FF)] p-px shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
          <div className="anatomy-workbench grid overflow-hidden rounded-[23px] lg:grid-cols-2">
            {/* Panel kiri — Y2K holographic orbital stage */}
            <div className="anatomy-spotlight relative flex min-h-[420px] min-w-0 flex-col overflow-hidden p-4 sm:min-h-[500px] sm:p-5">
              <div
                aria-hidden="true"
                className="anatomy-stage-grid pointer-events-none absolute inset-0 opacity-70"
              />
              <AnatomyOrbitDecor />

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-4 z-10 font-mono text-lg text-deep-ink/25"
              >
                <span className="absolute left-0 top-0">+</span>
                <span className="absolute right-0 top-0">+</span>
                <span className="absolute bottom-0 left-0">+</span>
                <span className="absolute bottom-0 right-0">+</span>
              </div>

              <div className="relative z-20 flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center rounded-pill border border-chrome-silver bg-paper-white/75 px-3 py-1.5 text-[11px] font-bold tracking-[0.14em] text-deep-ink">
                  {anatomy.stageLabel}
                </span>
                <span className="anatomy-stage-label font-mono text-[11px] font-semibold tracking-[0.08em] sm:text-xs">
                  {activeName} · {activeColorLabel}
                </span>
              </div>

              <div className="relative z-10 min-h-[300px] flex-1 sm:min-h-[360px]">
                <AnatomyPreviewHost catalog={catalog}
                  product={activeProduct}
                  color={activeColor}
                  role={activeRole}
                  previewAria={replaceTemplate(anatomy.previewAria, { name: activeName })}
                  loadingLabel={anatomy.previewLoading}
                  fallbackLabel={anatomy.previewFallback}
                />
              </div>

              <div className="relative z-20 flex flex-wrap items-center justify-between gap-3">
                  <CapsuleButton
                    to={`${ROUTE_PATHS.catalog}#${activeRole}`}
                    variant="secondary"
                    size="sm"
                    className="bg-paper-white/85"
                    aria-label={replaceTemplate(anatomy.catalogCtaAria, {
                      name: activeName,
                    })}
                  >
                    {anatomy.catalogCta}
                  </CapsuleButton>

                <div className="flex items-center gap-3">
                  <span
                    id="anatomy-progress-label"
                    className="anatomy-stage-label text-xs font-semibold tabular-nums"
                  >
                    {progressText}
                  </span>
                  <div
                    role="progressbar"
                    aria-labelledby="anatomy-progress-label"
                    aria-valuemin={1}
                    aria-valuemax={total}
                    aria-valuenow={activeIndex + 1}
                    aria-valuetext={progressText}
                    className="flex items-center gap-1.5"
                  >
                    {ANATOMY_ROLE_CONFIGS.map((item, index) => (
                      <span
                        key={item.role}
                        aria-hidden="true"
                        className={`h-1.5 w-6 rounded-pill ${
                          index === activeIndex
                            ? 'bg-[linear-gradient(90deg,#FF72B6,#5263FF)]'
                            : 'bg-chrome-silver/60'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Panel kanan — tactile inspector */}
            <div className="anatomy-inspector flex min-w-0 flex-col p-5 sm:p-7 lg:p-5">
              <div
                role="tablist"
                aria-label={anatomy.tabsAria}
                aria-orientation="vertical"
                className="flex flex-col gap-2 lg:gap-1"
              >
                {ANATOMY_ROLE_CONFIGS.map((config, index) => {
                  const active = config.role === activeRole;
                  const roleTabCopy = anatomy.roles[config.role];

                  return (
                    <button
                      key={config.role}
                      ref={(element) => {
                        tabRefs.current[index] = element;
                      }}
                      type="button"
                      role="tab"
                      id={`anatomy-tab-${config.role}`}
                      aria-selected={active}
                      aria-controls={`anatomy-panel-${config.role}`}
                      tabIndex={active ? 0 : -1}
                      data-anatomy-tab={config.role}
                      data-active={active ? 'true' : 'false'}
                      onClick={() => selectRole(config.role, index)}
                      onKeyDown={(event) => handleTabKeyDown(event, index)}
                      className={`flex w-full items-center justify-between gap-3 rounded-[18px] px-4 py-3 text-left font-display lg:py-1 text-sm font-semibold transition-colors focus-orbie sm:text-base ${
                        active
                          ? 'border-2 border-bubblegum-pink bg-soft-pink text-deep-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]'
                          : 'border border-chrome-silver bg-paper-white text-deep-ink/70 hover:bg-frost-white hover:text-deep-ink'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="tabular-nums">{config.num}</span> {roleTabCopy.label}
                      </span>
                      {active ? (
                        <span className="inline-flex shrink-0 items-center rounded-pill bg-bubblegum-pink px-2.5 py-1 text-[11px] font-bold text-deep-ink">
                          {anatomy.selected}
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs font-medium text-ink-muted sm:text-sm">
                          {roleTabCopy.short}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div
                role="tabpanel"
                id={`anatomy-panel-${activeRole}`}
                aria-labelledby={`anatomy-tab-${activeRole}`}
                tabIndex={-1}
                data-anatomy-panel={activeRole}
                className="mt-6 flex flex-1 flex-col lg:mt-3"
              >
                <fieldset className="mb-3 min-w-0">
                  <legend className="mb-2 text-sm font-semibold">{anatomy.product}</legend>
                  <div className="flex flex-wrap gap-2">
                    {products.filter(product => product.series !== LICHERA_SERIES).map(product =>
                      productChip(product, showcaseProductName(product, locale)))}
                  </div>
                  {letters.length > 0 && (
                    <div className="mt-3 lg:mt-2" role="group" aria-label={anatomy.letters}>
                      <p className="mb-2 text-sm font-semibold">{anatomy.letters}</p>
                      <div className="anatomy-letters grid gap-1.5 lg:gap-1">
                        {letters.map(product =>
                          productChip(product, product.id.slice(-1).toUpperCase()))}
                      </div>
                    </div>
                  )}
                </fieldset>
                <h3 className="font-display text-2xl font-bold leading-tight tracking-[-0.01em] text-deep-ink">
                  {activeName}
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-[#4A4965] lg:mt-1 lg:text-sm">
                  {roleCopy.desc}
                </p>

                <dl className="anatomy-facts mt-5 grid gap-3 rounded-card border p-4 text-sm sm:grid-cols-3 lg:mt-3 lg:px-3 lg:py-2">
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                      {anatomy.labels.price}
                    </dt>
                    <dd className="mt-1 font-display text-lg font-bold tabular-nums text-electric-blue">
                      {formatSimulatedIdr(activeProduct.unitPriceIdr)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                      {materialLabel}
                    </dt>
                    <dd className="mt-1 font-medium text-deep-ink">{materialValue}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                      {sizeLabel}
                    </dt>
                    <dd className="mt-1 font-medium tabular-nums text-deep-ink">{sizeValue}</dd>
                  </div>
                </dl>

                <div className="mt-4 lg:mt-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                    {isLichera ? anatomy.motifs : anatomy.labels.colors}
                  </p>
                  <ul className="mt-2 flex flex-wrap gap-2 lg:mt-1 lg:gap-1">
                    {activeProduct.allowedColors.map((color) => {
                      const isActive = color.colorId === activeColor.colorId;
                      const label = localizeColorLabel(color, locale);
                      const swatch = isLichera ? (
                        <span className="anatomy-resin-swatch" aria-hidden="true"
                          style={{ '--motif-swatch': motifSwatch(color.colorId) } as CSSProperties} />
                      ) : (
                        <span className="h-3 w-3 rounded-full border border-chrome-silver"
                          style={{ backgroundColor: color.hex }} aria-hidden="true" />
                      );

                      if (activeProduct.allowedColors.length === 1) {
                        return (
                          <li key={color.colorId} className="flex items-center gap-2">
                            <span
                              data-color-id={color.colorId}
                              className="inline-flex items-center gap-2 rounded-pill border border-chrome-silver bg-frost-white px-3 py-1.5 text-xs font-semibold text-deep-ink"
                            >
                              {swatch}
                              {label}
                            </span>
                            <span className="text-xs text-ink-muted">{anatomy.fixedColor}</span>
                          </li>
                        );
                      }

                      return (
                        <li key={color.colorId}>
                          <button
                            type="button"
                            data-color-id={color.colorId}
                            data-active={isActive ? 'true' : 'false'}
                            aria-pressed={isActive}
                            aria-label={replaceTemplate(anatomy.colorAria, { color: label })}
                            onClick={() => setColorId(color.colorId)}
                            className="anatomy-choice inline-flex items-center gap-2 rounded-pill border px-3 text-xs font-semibold lg:px-2.5"
                          >
                            {swatch}
                            {label}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-6 lg:gap-2 lg:pt-3">
                  <CapsuleButton to={ROUTE_PATHS.studio} variant="primary-add" size="sm">
                    {anatomy.studioCta}
                  </CapsuleButton>
                  <p className="text-xs text-ink-muted">
                    {anatomy.notice}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
