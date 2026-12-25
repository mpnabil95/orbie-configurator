import { productVisualPath } from '../catalog/catalogView';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  CatalogProjection,
  Product,
  SavedDesignV3,
} from '../../../domain/controlledData';
import { ROUTE_PATHS } from '../../config/routes';
import {
  formatSimulatedIdr,
  localizeColorLabel,
  replaceTemplate,
} from '../../format/display';
import { useLocale } from '../../i18n/localeContext';
import {
  SHOWCASE_PAGE_SIZE,
  buildShowcaseProducts,
  getShowcaseWindow,
  shortCatalogVersion,
  showcaseProductName,
} from './showcaseCatalog';

function ChevronIcon({ direction }: { readonly direction: 'prev' | 'next' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {direction === 'prev' ? <path d="m14 6-6 6 6 6" /> : <path d="m10 6 6 6-6 6" />}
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

const padTwo = (value: number): string => String(value).padStart(2, '0');

const UNIT_TOKEN_PATTERN =
  /(\(\d+(?:\.\d+)?\s*(?:mm|cm|m|g|kg)\)|\d+(?:\.\d+)?\s*(?:mm|cm|m|g|kg))/i;

function ProductTitle({ name }: { readonly name: string }) {
  const titleClassName =
    'mt-1 font-display text-xl font-bold leading-tight tracking-[-0.01em] text-deep-ink';
  const match = name.match(UNIT_TOKEN_PATTERN);

  if (!match || match.index === undefined) {
    return <h3 className={titleClassName}>{name}</h3>;
  }

  const unit = match[0];
  const before = name.slice(0, match.index);
  const after = name.slice(match.index + unit.length);

  return (
    <h3 className={titleClassName}>
      {before}
      <span className="whitespace-nowrap">{unit}</span>
      {after}
    </h3>
  );
}

/**
 * Section 2 — Empat peran modular untuk gaya unikmu.
 * Seluruh identitas, nama, harga, warna, dan kapasitas slot dibaca dari
 * katalog referensi tervalidasi. Seleksi kartu hanya state tampilan.
 */
export default function ComponentCarouselSection({
  catalog,
  starter,
}: {
  readonly catalog: CatalogProjection;
  readonly starter: SavedDesignV3;
}) {
  const { locale, copy } = useLocale();
  const section = copy.home.showcase;
  const products = buildShowcaseProducts(catalog, starter);
  const [start, setStart] = useState(0);
  const [activeProductId, setActiveProductId] = useState<string>(
    () => products[0]?.id ?? '',
  );

  const window = getShowcaseWindow(products, start);
  const maxStart = Math.max(0, products.length - SHOWCASE_PAGE_SIZE);
  const counterStart = padTwo(window.start + 1);
  const counterEnd = padTwo(window.end);
  const counterTotal = padTwo(window.total);

  const goPrev = () => setStart((current) => Math.max(0, current - 1));
  const goNext = () => setStart((current) => Math.min(maxStart, current + 1));

  const roleLine = (product: Product): string => {
    if (product.role === 'chain') {
      const slots = product.anchors.filter(
        (anchor) => anchor.anchorRole === 'decorative-slot',
      ).length;
      return replaceTemplate(section.roleLines.chain, { slots });
    }

    if (product.role === 'charm') {
      const defaultColor = product.allowedColors.find(
        (color) => color.colorId === product.defaultColorId,
      );
      const colorLabel = defaultColor
        ? localizeColorLabel(defaultColor, locale)
        : product.defaultColorId;
      return replaceTemplate(section.roleLines.charm, { color: colorLabel });
    }

    if (product.role === 'connector') {
      return section.roleLines.connector;
    }

    return section.roleLines.base;
  };


  return (
    <section
      id="komponen"
      aria-labelledby="komponen-title"
      className="relative scroll-mt-60 overflow-hidden bg-transparent text-deep-ink sm:scroll-mt-40 lg:scroll-mt-24"
    >
      <div className="relative mx-auto w-full max-w-[1240px] px-4 py-16 sm:px-6 md:py-24 lg:px-8 lg:py-28">
        <div data-aos="up" className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
              {section.eyebrow}
            </p>
            <h2
              id="komponen-title"
              className="mt-3 font-display text-[28px] font-bold leading-[1.08] tracking-[-0.02em] text-deep-ink sm:text-[32px] lg:text-[36px]"
            >
              {section.titleLead}
              {section.titleAccent}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#5A5975]">{section.desc}</p>
          </div>

          <div className="flex items-center gap-3">
            <p
              aria-live="polite"
              aria-label={replaceTemplate(section.counterAria, {
                start: window.start + 1,
                end: window.end,
                total: window.total,
              })}
              className="text-sm font-semibold tabular-nums text-[#5A5975]"
            >
              {counterStart}–{counterEnd} / {counterTotal}
            </p>
            <button
              type="button"
              aria-label={section.prev}
              aria-controls="komponen-grid"
              onClick={goPrev}
              disabled={!window.canPrev}
              className="inline-flex h-11 w-11 items-center justify-center rounded-pill border border-[#B8C3D5] bg-white text-deep-ink transition-colors hover:bg-[#F6F7FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5263FF] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronIcon direction="prev" />
            </button>
            <button
              type="button"
              aria-label={section.next}
              aria-controls="komponen-grid"
              onClick={goNext}
              disabled={!window.canNext}
              className="inline-flex h-11 w-11 items-center justify-center rounded-pill border border-[#B8C3D5] bg-white text-deep-ink transition-colors hover:bg-[#F6F7FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5263FF] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronIcon direction="next" />
            </button>
          </div>
        </div>

        <ul
          id="komponen-grid"
          aria-label={section.trackAria}
          className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          {window.visible.map((product, index) => {
            const globalIndex = window.start + index;
            const productName = showcaseProductName(product, locale);
            const roleLabel = copy.studio.roles[product.role];
            const isActive = activeProductId === product.id;

            return (
              <li data-aos="up" key={product.id} className="relative h-full">
                <article
                  data-showcase-card={product.id}
                  data-product-id={product.id}
                  data-selectable={product.selectable ? 'true' : 'false'}
                  data-active={isActive ? 'true' : 'false'}
                  className={`relative flex h-full flex-col rounded-[20px] border bg-paper-white p-5 transition-colors duration-200 ${
                    isActive
                      ? 'border-[#FF72B6] shadow-[inset_0_0_0_1px_#FF72B6,0_8px_24px_rgba(255,114,182,0.14)]'
                      : 'border-[#B8C3D5] hover:border-[#8E99B5]'
                  }`}
                >
                  {product.selectable && (
                    <button
                      type="button"
                      aria-label={replaceTemplate(section.selectAria, { name: productName })}
                      aria-pressed={isActive}
                      onClick={() => setActiveProductId(product.id)}
                      className="absolute inset-0 z-0 cursor-pointer rounded-[20px] border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5263FF]"
                    />
                  )}

                  <div className="pointer-events-none relative z-10 flex h-full flex-col">
                    <header className="flex h-8 items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold tracking-[0.14em] text-ink-muted">
                        {padTwo(globalIndex + 1)} / <span className="uppercase">{roleLabel}</span>
                      </span>
                      {isActive && (
                        <span className="rounded-pill bg-[#FFE4F1] px-2.5 py-1 text-[10px] font-semibold text-deep-ink">
                          {section.selected}
                        </span>
                      )}
                    </header>

                    <div
                      className={`mt-4 flex h-44 items-center justify-center overflow-hidden rounded-[16px] bg-gradient-to-b ${
                        isActive
                          ? 'from-[#FFE4F1] via-[#FFF3F9] to-white'
                          : 'from-[#F6F7FC] to-white'
                      }`}
                    >
                      <img
                        src={productVisualPath(product)}
                        alt={productName}
                        width={176}
                        height={176}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-contain p-3"
                      />
                    </div>

                    <div className="mt-4 flex flex-1 flex-col">
                      <p className="text-xs font-medium leading-snug text-[#5A5975]">
                        {roleLine(product)}
                      </p>
                      <ProductTitle name={productName} />

                      <div className="mt-2 flex items-baseline gap-1.5">
                        <span className="font-display text-lg font-semibold tabular-nums text-electric-blue">
                          {formatSimulatedIdr(product.unitPriceIdr)}
                        </span>
                        <span className="text-[11px] font-medium text-[#5A5975]">
                          {section.simulated}
                        </span>
                      </div>

                      <div className="pointer-events-auto mt-auto pt-5">
                        {product.role === 'connector' && starter.instances.some(instance => instance.productId === product.id) && (
                          <p className="mb-2 text-center text-xs font-medium text-ink-muted">{section.automatic}</p>
                        )}
                          <Link
                            to={`${ROUTE_PATHS.catalog}#${product.role}`}
                            onClick={() => setActiveProductId(product.id)}
                            aria-label={replaceTemplate(section.viewAria, { name: productName })}
                            className={`orbie-btn w-full justify-center px-4 py-2.5 text-xs ${
                              isActive
                                ? 'orbie-btn--blue'
                                : 'border border-[#B8C3D5] bg-white text-deep-ink hover:bg-[#F6F7FC]'
                            }`}
                          >
                            {section.choose[product.role]}
                          </Link>
                      </div>
                    </div>
                  </div>
                </article>

                {index < window.visible.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-6 top-[156px] z-20 hidden h-4 w-6 items-center justify-center lg:flex"
                  >
                    <svg width="24" height="12" viewBox="0 0 24 12" fill="none">
                      <line
                        x1="0"
                        y1="6"
                        x2="18"
                        y2="6"
                        stroke="#B8C3D5"
                        strokeWidth="1.5"
                      />
                      <circle cx="2" cy="6" r="2" fill="#B8C3D5" />
                      <path
                        d="M16 2 L22 6 L16 10"
                        stroke="#B8C3D5"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        <div data-aos="up" className="mt-8 flex flex-col gap-3 rounded-[12px] bg-[#FFF0CC] px-5 py-4 text-deep-ink sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-xs leading-relaxed sm:items-center sm:text-sm">
            <InfoIcon />
            {section.disclaimer}
          </p>
          <p
            data-catalog-count={window.total}
            data-catalog-version={catalog.identities.catalogVersion}
            className="shrink-0 text-xs font-semibold tabular-nums sm:text-sm"
          >
            {replaceTemplate(section.footerCount, {
              count: window.total,
              version: shortCatalogVersion(catalog.identities.catalogVersion),
            })}
          </p>
        </div>
      </div>
    </section>
  );
}
