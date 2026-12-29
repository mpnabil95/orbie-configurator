import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type {
  CatalogProjection,
  Product,
  ProductRole,
  ValidatedReferenceContext,
} from '../../domain/controlledData';
import { LICHERA_LETTERS } from '../../domain/controlledData';
import { offeredColors, visibleProducts } from '../../application/catalogAvailability';
import { useAvailability } from '../catalog/catalogContext';
import CatalogConnectorSpotlight from '../components/catalog/CatalogConnectorSpotlight';
import CatalogInspectDialog from '../components/catalog/CatalogInspectDialog';
import LicheraDesignCard from '../components/catalog/LicheraDesignCard';
import LicheraInspectDialog from '../components/catalog/LicheraInspectDialog';
import { LICHERA_DESIGNS } from '../components/catalog/catalogPhotoRegistry';
import { CatalogOrnament } from '../components/catalog/CatalogOrnaments';
import CatalogProductCard from '../components/catalog/CatalogProductCard';
import {
  CapsuleButton,
  Pill,
  Sparkle,
} from '../components/shared/primitives';
import { ROUTE_PATHS } from '../config/routes';
import { formatSimulatedIdr, replaceTemplate } from '../format/display';
import { useLocale } from '../i18n/localeContext';
import type { SiteCopy } from '../i18n/id';

type CatalogFilter = 'all' | ProductRole;

const FILTERS: readonly CatalogFilter[] = ['all', 'base', 'connector', 'chain', 'charm'];
const GROUP_ORDER = ['base', 'connector', 'chain', 'charm'] as const;
const FOUR_COLUMNS = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
const ANCHOR_TO_FILTER: Readonly<Record<string, CatalogFilter>> = {
  base: 'base',
  chain: 'chain',
  charm: 'charm',
  connector: 'connector',
};

function resinSummary(letters: readonly Product[], motifs: number, page: SiteCopy['catalogPage']): string {
  const minPrice = Math.min(...letters.map(letter => letter.unitPriceIdr));
  const price = formatSimulatedIdr(minPrice);
  return replaceTemplate(page.resinBadge, {
    motifs,
    letters: replaceTemplate(letters.length === LICHERA_LETTERS.length ? page.resinLettersAZ : page.resinLetters, {
      count: letters.length,
    }),
    price: letters.some(letter => letter.unitPriceIdr !== minPrice)
      ? replaceTemplate(page.resinPriceFrom, { price }) : price,
  });
}

function InfoIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="mt-0.5 h-4 w-4 shrink-0 text-[#5263FF]"
      fill="none"
    >
      <circle
        cx="10"
        cy="10"
        r="7.25"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M10 9v4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="10" cy="6.75" r="0.9" fill="currentColor" />
    </svg>
  );
}

export default function Katalog({
  context,
}: {
  readonly context: ValidatedReferenceContext;
}) {
  const { hash } = useLocation();
  const anchor = hash.replace('#', '');

  const availability = useAvailability();
  const catalog = useMemo(() => ({ ...context.catalog, selectableCards: visibleProducts(context.catalog, availability) }),
    [context, availability]);

  const starterProductIds = useMemo(
    () =>
      new Set(
        context.starter.instances.map((instance) => instance.productId),
      ),
    [context.starter],
  );

  return (
    <KatalogView
      key={anchor}
      anchor={anchor}
      catalog={catalog}
      starterProductIds={starterProductIds}
    />
  );
}

function KatalogView({
  anchor,
  catalog,
  starterProductIds,
}: {
  readonly anchor: string;
  readonly catalog: CatalogProjection;
  readonly starterProductIds: ReadonlySet<string>;
}) {
  const { copy } = useLocale();
  const page = copy.catalogPage;
  const availability = useAvailability();
  const [inspectedDesign, setInspectedDesign] = useState<string | null>(null);
  const [filter, setFilter] = useState<CatalogFilter>(
    () => ANCHOR_TO_FILTER[anchor] ?? 'all',
  );
  const [inspectedProduct, setInspectedProduct] = useState<{ productId: string; colorId: string } | null>(
    null,
  );

  const closeInspection = useCallback(() => {
    setInspectedProduct(null);
  }, []);

  const { grouped, resinDesigns } = useMemo(() => {
    const grouped: Record<ProductRole, Product[]> = { base: [], connector: [], chain: [], charm: [] };
    const lettersByDesign = new Map<string, Product[]>();
    for (const product of catalog.selectableCards) {
      if (!product.series) {
        grouped[product.role].push(product);
        continue;
      }
      for (const { colorId } of offeredColors(product, availability)) {
        const letters = lettersByDesign.get(colorId);
        if (letters) letters.push(product);
        else lettersByDesign.set(colorId, [product]);
      }
    }
    const resinDesigns = LICHERA_DESIGNS.flatMap(design => {
      const letters = lettersByDesign.get(design.colorId);
      return letters?.length ? [{ design, letters }] : [];
    });
    return { grouped, resinDesigns };
  }, [catalog, availability]);
  const resinLetters = [...new Set(resinDesigns.flatMap(({ letters }) => letters))];
  const resinBadge = resinLetters.length ? resinSummary(resinLetters, resinDesigns.length, page) : '';

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !anchor ||
      !(anchor in ANCHOR_TO_FILTER)
    ) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      document.getElementById(anchor)?.scrollIntoView({ block: 'start' });
    }, 50);
    return () => window.clearTimeout(timer);
  }, [anchor]);

  const filteredCount = catalog.selectableCards.filter(
    (product) => filter === 'all' || product.role === filter,
  ).length;

  const counterText =
    filter === 'all'
      ? replaceTemplate(page.countAll, {
          cards: catalog.selectableCards.length,
        })
      : replaceTemplate(page.countFiltered, { count: filteredCount });

  return (
    <div className="catalog-page">
      <div className="catalog-wrap relative mx-auto pb-20 pt-10 md:pb-24 md:pt-14">
        <div data-aos="up" className="max-w-3xl">
          <Pill tone="soft" className="font-display">
            {page.eyebrow}
          </Pill>
          <h1 className="mt-5 font-display text-4xl font-bold leading-[1.04] tracking-[-0.02em] text-deep-ink md:text-5xl">
            {page.titleLead}
            <span className="catalog-title-accent">
              {page.titleAccent}
            </span>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-muted">
            {page.desc}
          </p>
        </div>

        <div data-aos="up" className="catalog-glass mt-5 flex max-w-3xl items-start gap-3 rounded-2xl px-4 py-3">
          <InfoIcon />
          <p className="text-[12px] leading-relaxed text-deep-ink sm:text-[13px]">
            {page.notice}
          </p>
        </div>

        <div data-aos="up" className="catalog-glass mt-8 flex flex-col gap-3 rounded-[20px] p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-4">
          <div
            role="group"
            aria-label={page.tabsAria}
            className="flex flex-wrap items-center gap-1.5"
          >
            {FILTERS.map((key) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(key)}
                  className={`min-h-11 whitespace-nowrap rounded-pill px-4 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5263FF] focus-visible:ring-offset-2 ${
                    active
                      ? 'bg-bubblegum-pink font-semibold text-deep-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
                      : 'font-medium text-deep-ink/70 hover:bg-frost-white hover:text-deep-ink'
                  }`}
                >
                  {page.tabs[key]}
                </button>
              );
            })}
          </div>

          <p
            aria-live="polite"
            className="px-1 text-sm font-medium tabular-nums text-ink-muted sm:px-0"
          >
            {counterText}
          </p>
        </div>

        <div className="mt-12 flex flex-col gap-14 lg:mt-14">
          {GROUP_ORDER.map((group, index) => {
            if (filter !== 'all' && filter !== group) return null;
            const groupItems = grouped[group];
            const grid = group === 'charm' ? 'grid-cols-1 sm:grid-cols-3' : FOUR_COLUMNS;
            return (
              <section key={group} id={group} aria-labelledby={`catalog-${group}-title`}
                className="relative scroll-mt-60 sm:scroll-mt-40 lg:scroll-mt-24">
                  {group === 'base' && <CatalogOrnament kind="bow" />}
                  {group === 'chain' && <CatalogOrnament kind="tag" />}
                <h2 id={`catalog-${group}-title`} data-aos="up" className="catalog-section-label">
                  {replaceTemplate(page.sectionHeading, {
                    number: String(index + 1).padStart(2, '0'),
                    name: page.sections[group],
                    count: groupItems.length,
                  })}
                </h2>
                {groupItems.length === 0 ? (
                  <p className="catalog-glass mt-6 rounded-card p-6 text-sm text-ink-muted">{page.empty}</p>
                ) : (
                  <ul aria-labelledby={`catalog-${group}-title`} className={`mt-6 grid items-stretch gap-4 xl:gap-6 ${grid}`}>
                    {groupItems.map(product => (
                      <li data-aos="up" key={product.id} className="h-full min-w-0">
                        <CatalogProductCard product={product} isStarter={starterProductIds.has(product.id)}
                          onInspect={(item, colorId) => setInspectedProduct({ productId: item.id, colorId })} />
                      </li>
                    ))}
                  </ul>
                )}
                {group === 'connector' && <CatalogConnectorSpotlight catalog={catalog} />}
              </section>
            );
          })}

          {(filter === 'all' || filter === 'charm') && resinDesigns.length > 0 && (
            <section id="lichera" aria-labelledby="catalog-lichera-title" className="relative">
                <CatalogOrnament kind="butterfly" />
              <div data-aos="up" className="flex flex-wrap items-center gap-3">
                <h2 id="catalog-lichera-title" className="catalog-section-label">{page.resinHeading}</h2>
                <p className="catalog-glass rounded-pill px-3.5 py-2 text-xs font-semibold text-deep-ink tabular-nums">{resinBadge}</p>
              </div>
              <ul aria-labelledby="catalog-lichera-title" className={`mt-6 grid auto-rows-fr items-stretch gap-4 xl:gap-6 ${FOUR_COLUMNS}`}>
                {resinDesigns.map(offered => (
                  <li data-aos="up" key={offered.design.slug} className="h-full min-w-0">
                    <LicheraDesignCard offered={offered} onInspect={() => setInspectedDesign(offered.design.slug)} />
                  </li>
                ))}
                <li data-aos="up" className="min-w-0">
                  <CapsuleButton to={ROUTE_PATHS.studio} variant="primary-add"
                    className="catalog-resin-cta min-h-48 w-full">
                    <span aria-hidden="true" className="catalog-cta-glints">
                      <Sparkle className="size-6" />
                      <Sparkle className="size-10" />
                      <Sparkle className="size-4" />
                    </span>
                    <span className="catalog-resin-cta-label">{replaceTemplate(page.resinCta, { count: resinLetters.length })}</span>
                  </CapsuleButton>
                </li>
              </ul>
            </section>
          )}
        </div>

        <div data-aos="up" className="catalog-glass mt-12 flex flex-col items-center justify-between gap-4 rounded-2xl px-6 py-4 sm:flex-row">
          <p className="text-center text-xs leading-relaxed text-ink-muted sm:text-left">
            {page.priceNote}
          </p>
          <CapsuleButton
            to={ROUTE_PATHS.studio}
            variant="primary-save"
            size="sm"
            className="shrink-0 px-5 py-2.5"
          >
            {page.ctaStudio}
          </CapsuleButton>
        </div>

        <LicheraInspectDialog catalog={catalog}
          offered={resinDesigns.find(({ design }) => design.slug === inspectedDesign)}
          onClose={() => setInspectedDesign(null)}
        />

        <CatalogInspectDialog catalog={catalog}
          product={inspectedProduct && catalog.productById[inspectedProduct.productId]}
          initialColorId={inspectedProduct?.colorId}
          onClose={closeInspection}
        />
      </div>
    </div>
  );
}
