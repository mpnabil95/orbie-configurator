import ChromeProp from './ChromeProp';
import Marquee from '../shared/Marquee';
import CatalogProductVisual from '../catalog/CatalogProductVisual';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  CatalogProjection,
  Product,
  SavedDesignV3,
} from '../../../domain/controlledData';
import {
  LICHERA_PRODUCT_PREFIX,
  LICHERA_SERIES,
} from '../../../domain/controlledData';
import { ROUTE_PATHS } from '../../config/routes';
import { Sparkle } from '../shared/primitives';
import { formatCatalogMaterial } from '../catalog/catalogView';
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
  showcaseProductName,
} from './showcaseCatalog';

/** Showcase photo for the whole LICHÉRA resin line (never a single letter). */
const RESIN_PHOTO = `${import.meta.env.BASE_URL}image/y2k/beranda-resin-lichera.webp`;

/** The resin line is identified by series or id prefix, so it survives an API projection without `series`. */
function isResinProduct(product: Product): boolean {
  return product.series === LICHERA_SERIES || product.id.startsWith(LICHERA_PRODUCT_PREFIX);
}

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
  // Natural-height title: never truncate or clip, so descenders/units stay intact.
  const titleClassName =
    'showcase-card-title mt-[3px] font-display text-[18px] font-bold leading-[1.3] tracking-[-0.01em] text-[#1E1F33]';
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
  const allProducts = buildShowcaseProducts(catalog, starter);
  const [filter, setFilter] = useState<'all' | Product['role']>('all');
  const filters = ['all', 'base', 'connector', 'chain', 'charm'] as const;
  const products = filter === 'all' ? allProducts : allProducts.filter(product => product.role === filter);

  const [start, setStart] = useState(0);
  const [activeProductId, setActiveProductId] = useState<string>(
    () => products[0]?.id ?? '',
  );

  const window = getShowcaseWindow(products, start);
  const activeCardId = window.visible.some(product => product.id === activeProductId)
    ? activeProductId : window.visible[0]?.id;
  const maxStart = Math.max(0, products.length - SHOWCASE_PAGE_SIZE);
  const first = window.total === 0 ? 0 : window.start + 1;
  const counterStart = padTwo(first);
  const counterEnd = padTwo(window.end);
  const counterTotal = padTwo(window.total);

  const goPrev = () => setStart(Math.max(0, window.start - 1));
  const goNext = () => setStart(Math.min(maxStart, window.start + 1));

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
      className="beranda-showcase relative scroll-mt-60 overflow-hidden bg-transparent text-deep-ink sm:scroll-mt-40 lg:scroll-mt-24"
    >
      <ChromeProp asset="heart" className="chrome-float chrome-float--showcase" />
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
                start: first,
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

        <div role="group" aria-label={section.filters} className="mt-6 flex flex-wrap gap-2">
          {filters.map(role => (
            <button key={role} type="button" aria-pressed={filter === role}
              className="orbie-btn showcase-filter min-h-11 border px-4 text-sm"
              onClick={() => { setFilter(role); setStart(0); setActiveProductId(''); }}>
              {copy.catalogPage.tabs[role]}
            </button>
          ))}
        </div>
        {window.total === 0 && <p role="status" className="mt-4">{section.empty}</p>}
        <ul
          id="komponen-grid"
          aria-label={section.trackAria}
          className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          {window.visible.map((product, index) => {
            const globalIndex = window.start + index;
            const productName = showcaseProductName(product, locale);
            const roleLabel = copy.studio.roles[product.role];
            const isActive = activeCardId === product.id;
            // The whole LICHÉRA resin line is presented as one card identity, never as a
            // single letter: title, subtitle and photo all describe the line.
            const isResin = isResinProduct(product);
            const cardTitle = isResin ? section.resinTitle : productName;
            // The resin subtitle is guaranteed non-empty even if a stale copy bundle
            // predates the `resinLine` key: title and subtitle never resolve independently.
            const resinSubtitle = section.resinLine || (
              locale === 'en'
                ? '26 letters A–Z • 11 resin motifs'
                : '26 huruf A–Z • 11 motif resin'
            );
            const cardSubtitle = isResin ? resinSubtitle : roleLine(product);

            return (
              <li data-aos="up" key={product.id} className="relative h-full min-w-0">
                <article
                  data-showcase-card={product.id}
                  data-showcase-role={product.role}
                  data-product-id={product.id}
                  data-selectable={product.selectable ? 'true' : 'false'}
                  data-active={isActive ? 'true' : 'false'}
                  className="showcase-collectible group relative h-full min-w-0 transition-transform duration-200 hover:-translate-y-1 motion-reduce:transform-none"
                >
                  <div className="showcase-collectible-border h-full rounded-[22px] p-[1.5px]">
                    <div className="showcase-collectible-surface relative flex h-full flex-col overflow-hidden rounded-[20.5px] p-4 pb-5">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_0%_0%,rgb(189_169_255/0.18),transparent_42%),radial-gradient(circle_at_100%_0%,rgb(131_231_242/0.14),transparent_38%)]"
                      />

                      {product.selectable && (
                        <button
                          type="button"
                          aria-label={replaceTemplate(section.selectAria, { name: cardTitle })}
                          aria-pressed={isActive}
                          onClick={() => setActiveProductId(product.id)}
                          className="absolute inset-0 z-0 cursor-pointer rounded-[20.5px] border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5263FF]"
                        />
                      )}

                      <div className="pointer-events-none relative z-10 flex h-full min-w-0 flex-col">
                        <header className="showcase-card-header">
                          <span className="min-w-0 truncate text-[11px] font-semibold tracking-[0.14em] text-ink-muted">
                            {padTwo(globalIndex + 1)} / <span className="uppercase">{roleLabel}</span>
                          </span>
                          {isActive ? (
                            <span className="showcase-selected-pill">{section.selected}</span>
                          ) : (
                            <Sparkle
                              aria-hidden="true"
                              className="showcase-header-star size-3 shrink-0 text-[#BDA9FF]"
                            />
                          )}
                        </header>

                        {/* 32px of clearance under the media window keeps the 12px sparkle-pin
                            overhang clear (20px) of the Material row on every card. */}
                        <div className="relative mb-8">
                          <div className="showcase-aura showcase-media relative flex w-full items-center justify-center overflow-hidden rounded-[16px] ring-1 ring-[#BDA9FF]/50">
                            {isResin
                              ? <img src={RESIN_PHOTO} alt={section.resinAlt} width={2048} height={2048}
                                loading="lazy" decoding="async"
                                className="h-full w-full scale-110 object-contain p-1 drop-shadow-[0_6px_12px_rgba(37,36,58,0.22)]" />
                              : <CatalogProductVisual product={product} className="showcase-media-visual h-full w-full object-contain p-3" />}
                            <div aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-[11px] border border-white/65" />
                            <Sparkle aria-hidden="true" className="pointer-events-none absolute right-3 top-3 size-3 text-[#83E7F2]" />
                            <Sparkle aria-hidden="true" className="pointer-events-none absolute left-3 top-4 size-2.5 text-[#BDA9FF]" />
                          </div>
                          <span aria-hidden="true" className="absolute -bottom-3 left-1/2 grid size-8 -translate-x-1/2 place-items-center rounded-full border border-[#BDA9FF]/60 bg-white shadow-[0_3px_8px_rgba(91,99,240,0.18)]">
                            <Sparkle className="size-4 text-[#FF72B6]" />
                          </span>
                        </div>

                        {/* Identical 5-row body: material eyebrow, title, 1-line subtitle,
                            price, full-width CTA. Natural-height flex flow (no fixed tracks,
                            no overflow hidden), so every glyph renders intact and all four
                            cards keep the same baselines. */}
                        <div className="showcase-card-body flex min-w-0 flex-1 flex-col">
                          <p className="showcase-card-eyebrow text-[12px] font-medium leading-[1.4] text-[#5B617A]">
                            {copy.catalogPage.materialLabel}: {formatCatalogMaterial(product.material, locale)}
                          </p>
                          <ProductTitle name={cardTitle} />
                          <p className="showcase-card-subtitle mt-[5px] min-h-[1.45em] text-[13px] leading-[1.45] text-[#555B75]">
                            {cardSubtitle}
                          </p>
                          <p className="showcase-card-price mt-3 font-display text-[19px] font-bold leading-[1.35] tabular-nums text-[#4553E6]">
                            {formatSimulatedIdr(product.unitPriceIdr)}
                          </p>
                          <div className="showcase-card-cta pointer-events-auto mt-auto pt-4">
                            <Link
                              to={`${ROUTE_PATHS.catalog}#${product.role}`}
                              onClick={() => setActiveProductId(product.id)}
                              aria-label={replaceTemplate(section.viewAria, { name: cardTitle })}
                              className={`orbie-btn showcase-cta-btn w-full justify-center px-4 text-xs ${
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

        <div data-aos="up" className="mt-8 flex flex-col gap-3 rounded-[12px] border border-chrome-silver bg-paper-white/80 px-5 py-4 text-deep-ink sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-xs leading-relaxed sm:items-center sm:text-sm">
            <InfoIcon />
            {section.disclaimer}
          </p>
          <p
            data-catalog-count={allProducts.length}
            data-catalog-version={catalog.identities.catalogVersion}
            className="shrink-0 text-xs font-semibold tabular-nums sm:text-sm"
          >
            {replaceTemplate(section.footerCount, {
              count: allProducts.length,
            })}
          </p>
        </div>
      </div>
      <Marquee items={section.ribbon} visualRepetitions={4} pauseLabel={copy.marquee.pause} resumeLabel={copy.marquee.resume} />
    </section>
  );
}
