import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type {
  CatalogProjection,
  Product,
  ProductRole,
  ValidatedReferenceContext,
} from '../../domain/controlledData';
import { isColorArchived, visibleProducts } from '../../application/catalogAvailability';
import { useAvailability } from '../catalog/catalogContext';
import CatalogConnectorSpotlight from '../components/catalog/CatalogConnectorSpotlight';
import CatalogInspectDialog from '../components/catalog/CatalogInspectDialog';
import LicheraCatalogCard, { type LicheraChoice } from '../components/catalog/LicheraCatalogCard';
import LicheraDesignCard from '../components/catalog/LicheraDesignCard';
import LicheraInspectDialog from '../components/catalog/LicheraInspectDialog';
import { LICHERA_DESIGNS } from '../components/catalog/licheraPhotos';
import CatalogProductCard from '../components/catalog/CatalogProductCard';
import {
  CapsuleButton,
  Pill,
  Sparkle,
} from '../components/shared/primitives';
import { ROUTE_PATHS } from '../config/routes';
import { replaceTemplate } from '../format/display';
import { useLocale } from '../i18n/localeContext';

type CatalogFilter = 'all' | ProductRole;

const FILTERS: readonly CatalogFilter[] = ['all', 'base', 'connector', 'chain', 'charm'];
const GROUP_ORDER: readonly ProductRole[] = ['base', 'connector', 'chain', 'charm'];
const ANCHOR_TO_FILTER: Readonly<Record<string, CatalogFilter>> = {
  base: 'base',
  chain: 'chain',
  charm: 'charm',
  connector: 'connector',
};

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
  const navigate = useNavigate();
  const [licheraChoice, setLicheraChoice] = useState<LicheraChoice>();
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

  const grouped = useMemo(() => {
    const byRole: Record<ProductRole, Product[]> = { base: [], connector: [], chain: [], charm: [] };
    for (const product of catalog.selectableCards) byRole[product.role].push(product);
    return byRole;
  }, [catalog]);

  const photoDesigns = useMemo(() => {
    const onSale = catalog.selectableCards.filter(product => product.series);
    return LICHERA_DESIGNS.map(design => ({
      design,
      letters: onSale.filter(({ id }) => !design.colorId || !isColorArchived(availability, id, design.colorId)),
    })).filter(({ letters }) => letters.length > 0);
  }, [catalog, availability]);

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
    <div className="relative overflow-hidden bg-orbie-light">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-28 top-0 h-96 w-96 rounded-full"
        style={{
          background:
            'radial-gradient(closest-side, rgb(255 228 241 / 0.45), transparent)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-20 top-40 h-80 w-80 rounded-full"
        style={{
          background:
            'radial-gradient(closest-side, rgb(189 169 255 / 0.20), transparent)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-24 h-[26rem] w-[26rem] rounded-full"
        style={{
          background:
            'radial-gradient(closest-side, rgb(131 231 242 / 0.20), transparent)',
        }}
      />
      <Sparkle className="pointer-events-none absolute left-[7%] top-[16%] h-4 w-4 text-lilac/40" />
      <Sparkle className="pointer-events-none absolute right-[9%] top-[38%] h-5 w-5 text-ice-cyan/40" />
      <Sparkle className="pointer-events-none absolute bottom-[10%] left-[12%] h-4 w-4 text-bubblegum-pink/40" />

      <section className="relative">
        <div className="relative mx-auto w-full max-w-[1200px] px-6 pb-20 pt-10 md:pb-24 md:pt-14 lg:px-8">
          <div data-aos="up" className="max-w-3xl">
            <Pill tone="soft" className="font-display">
              {page.eyebrow}
            </Pill>
            <h1 className="mt-5 font-display text-4xl font-bold leading-[1.04] tracking-[-0.02em] text-deep-ink md:text-5xl">
              {page.titleLead}
              <span className="bg-gradient-to-r from-[#5263FF] to-[#BDA9FF] bg-clip-text text-transparent">
                {page.titleAccent}
              </span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-muted">
              {page.desc}
            </p>
          </div>

          <div data-aos="up" className="mt-5 flex items-start gap-3 rounded-2xl border border-[#D5DCF0] bg-[#EEF1FF]/80 px-4 py-3">
            <InfoIcon />
            <p className="text-[12px] leading-relaxed text-deep-ink sm:text-[13px]">
              {page.notice}
            </p>
          </div>

          <div data-aos="up" className="mt-8 flex flex-col gap-3 rounded-[20px] border border-[#D7DDEB] bg-paper-white/90 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-4">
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
                    className={`whitespace-nowrap rounded-pill px-4 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5263FF] focus-visible:ring-offset-2 ${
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
            {GROUP_ORDER.filter(
              (group) => filter === 'all' || filter === group,
            ).map((group) => {
              const groupItems = grouped[group];
              const groupName = page.tabs[group];
              return (
                <section
                  key={group}
                  id={group}
                  aria-labelledby={`catalog-${group}-title`}
                  className="scroll-mt-60 sm:scroll-mt-40 lg:scroll-mt-24"
                >
                  <div data-aos="up">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                      {page.selectableLabel} •{' '}
                      {replaceTemplate(page.count, {
                        count: groupItems.length,
                      })}
                    </p>
                    <h2
                      id={`catalog-${group}-title`}
                      className="mt-2 font-display text-2xl font-bold tracking-[-0.01em] text-deep-ink md:text-[28px]"
                    >
                      {groupName}
                    </h2>
                  </div>

                  {groupItems.length === 0 && !(group === 'charm' && licheraChoice) ? (
                    <p className="mt-6 rounded-card border border-dashed border-chrome-silver bg-paper-white p-6 text-sm text-ink-muted">
                      {page.empty}
                    </p>
                  ) : (
                    <ul
                      aria-label={replaceTemplate(page.groupAria, {
                        name: groupName,
                      })}
                      className="mt-6 grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:grid-cols-3"
                    >
                      {group === 'charm' && <li className="md:col-span-2">
                        <LicheraCatalogCard letters={catalog.products.filter(product => product.series)}
                          picked={licheraChoice} onPick={setLicheraChoice}
                          actions={(product, colorId, unavailable) => <div className="flex flex-wrap gap-2">
                            <button type="button" disabled={!colorId} className="orbie-btn border border-chrome-silver bg-paper-white px-4 py-2 text-xs"
                              onClick={() => { if (colorId) setInspectedProduct({ productId: product.id, colorId }); }}>
                              {copy.lichera.preview}
                            </button>
                            <button type="button" disabled={unavailable} className="orbie-btn orbie-btn--blue px-4 py-2 text-xs disabled:opacity-50"
                              onClick={() => navigate(ROUTE_PATHS.studio, { state: { licheraChoice: { productId: product.id, colorId } } })}>
                              {copy.lichera.addInStudio}
                            </button>
                          </div>} />
                      </li>}
                      {groupItems.filter(product => !product.series).map((product) => (
                        <li data-aos="up" key={product.id} className="h-full">
                          <CatalogProductCard
                            product={product}
                            isStarter={starterProductIds.has(product.id)}
                            onInspect={(product, colorId) => setInspectedProduct({ productId: product.id, colorId })}
                          />
                        </li>
                      ))}
                    </ul>
                  )}

                  {group === 'charm' && photoDesigns.length > 0 && <>
                    <h3 id="catalog-lichera-photos-title" className="mt-12 font-display text-xl font-bold tracking-[-0.01em] text-deep-ink">
                      {copy.lichera.photoCardsTitle}
                    </h3>
                    <ul aria-labelledby="catalog-lichera-photos-title"
                      className="mt-6 grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:grid-cols-3">
                      {photoDesigns.map((offered) => (
                        <li data-aos="up" key={offered.design.slug} className="h-full">
                          <LicheraDesignCard offered={offered} onInspect={() => setInspectedDesign(offered.design.slug)} />
                        </li>
                      ))}
                    </ul>
                  </>}
                </section>
              );
            })}

            {(filter === 'all' || filter === 'connector') && <CatalogConnectorSpotlight catalog={catalog} />}
          </div>

          <div data-aos="up" className="mt-12 flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#D7DDEB] bg-paper-white px-6 py-4 shadow-[0_10px_30px_rgba(37,36,58,0.06)] sm:flex-row">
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
            offered={photoDesigns.find(({ design }) => design.slug === inspectedDesign)}
            onClose={() => setInspectedDesign(null)}
            onAdd={choice => navigate(ROUTE_PATHS.studio, { state: { licheraChoice: choice } })}
          />

          <CatalogInspectDialog catalog={catalog}
            product={inspectedProduct && catalog.productById[inspectedProduct.productId]}
        initialColorId={inspectedProduct?.colorId}
            onClose={closeInspection}
          />
        </div>
      </section>
    </div>
  );
}
