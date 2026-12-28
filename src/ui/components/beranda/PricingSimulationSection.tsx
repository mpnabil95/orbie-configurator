import { evaluateChainOccupancy } from '../../../domain/occupancy';
import { offeredColors } from '../../../application/catalogAvailability';
import type { CatalogAvailability } from '../../../application/catalogPorts';
import {
  LICHERA_SERIES,
  type CatalogProjection,
  type Product,
  type SavedDesignV3,
} from '../../../domain/controlledData';
import { workspaceCopy } from '../../i18n/workspace';
import { formatSimulatedIdr, localizeColorLabel, replaceTemplate } from '../../format/display';
import type { Locale } from '../../i18n';
import { useAvailability } from '../../catalog/catalogContext';
import { useLocale } from '../../i18n/localeContext';
import { ROUTE_PATHS } from '../../config/routes';
import { CapsuleButton, Pill, Sparkle } from '../shared/primitives';
import { shortCatalogVersion, showcaseProductName } from './showcaseCatalog';

const ROLE_ORDER = ['base', 'connector', 'chain', 'charm'] as const;
type PricingRole = (typeof ROLE_ORDER)[number];

const ROLE_PILL_CLASS: Record<PricingRole, string> = {
  base: 'pricing-role-pill--pink',
  connector: 'pricing-role-pill--silver',
  chain: 'pricing-role-pill--cyan',
  charm: 'pricing-role-pill--lilac',
};

const ROLE_DOT_COLOR: Record<PricingRole, string> = {
  base: '#FF72B6',
  connector: '#8A8D9E',
  chain: '#C4CCD9',
  charm: '#B8C3D5',
};

const DOT_STARS = [
  { top: '12%', left: '11%', size: 3, delay: '0s', duration: '3.2s', color: '#FFFFFF' },
  { top: '18%', left: '6%', size: 2.5, delay: '0.8s', duration: '4.1s', color: '#D9E4FF' },
  { top: '21%', left: '93%', size: 3, delay: '1.4s', duration: '3.6s', color: '#83E7F2' },
  { top: '29%', left: '88%', size: 2.5, delay: '0.2s', duration: '5.2s', color: '#FFFFFF' },
  { top: '39%', left: '4%', size: 3.5, delay: '1.9s', duration: '4.8s', color: '#D9E4FF' },
  { top: '49%', left: '96%', size: 3, delay: '0.5s', duration: '3.9s', color: '#83E7F2' },
  { top: '61%', left: '8%', size: 2.5, delay: '1.1s', duration: '5.8s', color: '#FFFFFF' },
  { top: '72%', left: '91%', size: 3.5, delay: '0.3s', duration: '4.4s', color: '#D9E4FF' },
  { top: '83%', left: '12%', size: 3, delay: '1.7s', duration: '2.8s', color: '#83E7F2' },
  { top: '88%', left: '86%', size: 2.5, delay: '2.2s', duration: '5.4s', color: '#FFFFFF' },
  { top: '92%', left: '28%', size: 2.5, delay: '1.3s', duration: '4.6s', color: '#D9E4FF' },
] as const;

const SPARKLE_STARS = [
  { top: '9%', left: '7%', size: 15, delay: '0.4s', duration: '4.6s', color: '#83E7F2' },
  { top: '13%', left: '91%', size: 13, delay: '1.2s', duration: '5.1s', color: '#FF72B6' },
  { top: '22%', left: '13%', size: 11, delay: '0.9s', duration: '3.8s', color: '#FFFFFF' },
  { top: '25%', left: '86%', size: 16, delay: '1.7s', duration: '5.6s', color: '#BDA9FF' },
  { top: '57%', left: '5%', size: 14, delay: '0.2s', duration: '4.2s', color: '#83E7F2' },
  { top: '68%', left: '94%', size: 12, delay: '2.1s', duration: '3.4s', color: '#FF72B6' },
  { top: '91%', left: '78%', size: 15, delay: '1.5s', duration: '5.8s', color: '#BDA9FF' },
] as const;

const SHOOTING_STARS = [
  { top: '7%', left: '16%', width: 150, delay: '0.8s', duration: '7s' },
  { top: '14%', left: '68%', width: 120, delay: '4.2s', duration: '10.5s' },
  { top: '24%', left: '38%', width: 160, delay: '8.5s', duration: '14s' },
] as const;

function starterProductIds(starter: SavedDesignV3): ReadonlySet<string> {
  return new Set(starter.instances.map((instance) => instance.productId));
}

function productsForRole(
  catalog: CatalogProjection,
  starter: SavedDesignV3,
  role: PricingRole,
): Product[] {
  const starterIds = starterProductIds(starter);
  const products = catalog.selectableCards.filter((product) => product.role === role);
  return [
    ...products.filter((product) => starterIds.has(product.id)),
    ...products.filter((product) => !starterIds.has(product.id)),
  ];
}

interface LicheraGroupRow {
  readonly kind: 'lichera-group';
  readonly letters: number;
  readonly designs: number;
  readonly samePrice: boolean;
  readonly lowestPriceIdr: number;
}

type PricingDisplayRow =
  | { readonly kind: 'product'; readonly product: Product }
  | LicheraGroupRow;

function displayRowsForRole(
  products: readonly Product[],
  role: PricingRole,
  availability: CatalogAvailability | null,
): PricingDisplayRow[] {
  if (role !== 'charm') {
    return products.map((product) => ({ kind: 'product', product }));
  }

  const letterProducts = products.filter((product) => product.series === LICHERA_SERIES);
  const groupRow: LicheraGroupRow | null =
    letterProducts.length === 0
      ? null
      : {
          kind: 'lichera-group',
          letters: letterProducts.length,
          designs: new Set(
            letterProducts.flatMap((product) =>
              offeredColors(product, availability).map((color) => color.colorId),
            ),
          ).size,
          samePrice: letterProducts.every(
            (product) => product.unitPriceIdr === letterProducts[0].unitPriceIdr,
          ),
          lowestPriceIdr: Math.min(...letterProducts.map((product) => product.unitPriceIdr)),
        };

  const rows: PricingDisplayRow[] = [];
  let inserted = false;

  for (const product of products) {
    if (product.series === LICHERA_SERIES) {
      if (!inserted && groupRow) {
        rows.push(groupRow);
        inserted = true;
      }
      continue;
    }
    rows.push({ kind: 'product', product });
  }

  return rows;
}

function decorativeSlotCount(product: Product): number {
  return product.anchors.filter((anchor) => anchor.anchorRole === 'decorative-slot').length;
}

interface StarterRow {
  readonly instanceId: string;
  readonly product: Product;
  readonly colorLabel: string;
  readonly colorHex: string;
  readonly dotColor: string;
  readonly price: number;
}

function buildStarterRows(
  catalog: CatalogProjection,
  starter: SavedDesignV3,
  locale: Locale,
): StarterRow[] {
  return starter.instances.flatMap((instance) => {
    const product = catalog.productById[instance.productId];
    if (!product) return [];

    const color =
      product.allowedColors.find((candidate) => candidate.colorId === instance.colorId) ??
      product.allowedColors.find((candidate) => candidate.colorId === product.defaultColorId);

    return [
      {
        instanceId: instance.id,
        product,
        colorLabel: color ? localizeColorLabel(color, locale) : instance.colorId,
        colorHex: color?.hex ?? '#B8C3D5',
        dotColor: ROLE_DOT_COLOR[product.role],
        price: product.unitPriceIdr,
      },
    ];
  });
}

/**
 * Section 5 — Simulasi harga katalog.
 * Seluruh nama, harga, warna, slot, dan total starter dibaca dari konteks tervalidasi.
 */
export default function PricingSimulationSection({
  catalog,
  starter,
  starterSimulatedPriceIdr,
}: {
  readonly catalog: CatalogProjection;
  readonly starter: SavedDesignV3;
  readonly starterSimulatedPriceIdr: number;
}) {
  const { locale, copy } = useLocale();
  const availability = useAvailability();
  const pricing = copy.home.pricing;
  const starterIds = starterProductIds(starter);

  const version = shortCatalogVersion(catalog.identities.catalogVersion);
  const pillText = replaceTemplate(pricing.pill, { version });

  const occupancies = starter.instances.flatMap(instance => {
    if (catalog.productById[instance.productId].role !== 'chain') return [];
    const result = evaluateChainOccupancy(starter, catalog, instance.id);
    return result.ok ? [result.occupancy] : [];
  });
  const capacity = occupancies.reduce((total, chain) => total + chain.capacity, 0);
  const occupied = occupancies.reduce((total, chain) => total + chain.occupancyCount, 0);
  const componentCount = starter.instances.length;
  const metaText = replaceTemplate(pricing.starterMeta, {
    components: componentCount,
    occupied,
    capacity,
  });

  const starterRows = buildStarterRows(catalog, starter, locale);
  const roleLabel = (role: PricingRole) => copy.studio.roles[role];
  const slotText = (count: number) => replaceTemplate(pricing.slotTemplate, { count });

  return (
    <section
      id="harga"
      className="pricing-simulation-section scroll-mt-60 sm:scroll-mt-40 lg:scroll-mt-24"
    >
      <div className="pricing-celestial" aria-hidden="true">
        <div className="pricing-celestial-grid" />
        <div className="pricing-celestial-orbs">
          <span className="pricing-orb pricing-orb--blue" />
          <span className="pricing-orb pricing-orb--lilac" />
          <span className="pricing-orb pricing-orb--pink" />
          <span className="pricing-orb pricing-orb--cyan" />
        </div>
        <div className="pricing-star-field">
          {DOT_STARS.map((star, index) => (
            <span
              key={`pricing-dot-${index}`}
              className="pricing-star pricing-star--dot"
              style={{
                top: star.top,
                left: star.left,
                width: star.size,
                height: star.size,
                color: star.color,
                animationDelay: star.delay,
                animationDuration: star.duration,
              }}
            />
          ))}
          {SPARKLE_STARS.map((star, index) => (
            <Sparkle
              key={`pricing-sparkle-${index}`}
              className="pricing-star pricing-star--sparkle"
              style={{
                top: star.top,
                left: star.left,
                width: star.size,
                height: star.size,
                color: star.color,
                animationDelay: star.delay,
                animationDuration: star.duration,
              }}
            />
          ))}
          {SHOOTING_STARS.map((star, index) => (
            <span
              key={`pricing-shooting-${index}`}
              className="pricing-shooting-star"
              style={{
                top: star.top,
                left: star.left,
                width: star.width,
                animationDelay: star.delay,
                animationDuration: star.duration,
              }}
            />
          ))}
        </div>
      </div>

      <div className="pricing-content-shell">
        <header data-aos="up" className="pricing-header">
          <span className="pricing-eyebrow-badge">
            <Sparkle className="pricing-eyebrow-sparkle" />
            {pillText}
          </span>
          <h2 className="pricing-title">
            {pricing.titleLead}
            <span className="pricing-title-accent">{pricing.titleAccent}</span>
          </h2>
          <p className="pricing-subtitle">{pricing.subtitle}</p>
        </header>

        <div className="pricing-layout">
          <div className="pricing-cards-grid" role="group" aria-label={pricing.cardsAria}>
            {ROLE_ORDER.map((role, roleIndex) => {
              const rows = displayRowsForRole(
                productsForRole(catalog, starter, role),
                role,
                availability,
              );
              const licheraGroup = rows.find(
                (row): row is LicheraGroupRow => row.kind === 'lichera-group',
              );
              return (
                <article data-aos="up"
                  key={role}
                  className={`pricing-component-card pricing-component-card--${role}`}
                  aria-labelledby={`pricing-card-${role}`}
                >
                  <svg
                    className="pricing-card-shape"
                    viewBox="0 0 360 280"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <defs>
                      <linearGradient
                        id={`pricing-card-fill-${role}`}
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop offset="0%" stopColor="#3A385C" stopOpacity="0.88" />
                        <stop offset="55%" stopColor="#2A2944" stopOpacity="0.8" />
                        <stop offset="100%" stopColor="#1E1D32" stopOpacity="0.84" />
                      </linearGradient>
                      <linearGradient
                        id={`pricing-card-stroke-${role}`}
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop offset="0%" stopColor="#D5E0F2" />
                        <stop offset="45%" stopColor="#B8C3D5" stopOpacity="0.55" />
                        <stop offset="100%" stopColor="#B8C3D5" stopOpacity="0.35" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M18 1 H342 Q359 1 359 18 V258 L339 279 H18 Q1 279 1 262 V18 Q1 1 18 1 Z"
                      fill={`url(#pricing-card-fill-${role})`}
                      stroke={`url(#pricing-card-stroke-${role})`}
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d="M18 2.5 H338"
                      fill="none"
                      stroke="rgba(255, 255, 255, 0.22)"
                      strokeWidth="1"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>

                  <div className="pricing-card-inner">
                    <h3
                      id={`pricing-card-${role}`}
                      className={`pricing-role-pill ${ROLE_PILL_CLASS[role]}`}
                    >
                      {String(roleIndex + 1).padStart(2, '0')} / {roleLabel(role)}
                    </h3>

                    <ul className="pricing-component-list">
                      {rows.map((row, rowIndex) => {
                        const isFeatured = rowIndex === 0;

                        if (row.kind === 'lichera-group') {
                          const price = formatSimulatedIdr(row.lowestPriceIdr);
                          return (
                            <li key="lichera-group" className="pricing-component-row">
                              <div className="pricing-component-main">
                                <span className="pricing-component-name">
                                  {pricing.licheraGroupName}
                                </span>
                              </div>
                              <span
                                className={`pricing-component-price${
                                  isFeatured ? ' is-featured' : ''
                                }`}
                              >
                                {row.samePrice
                                  ? price
                                  : replaceTemplate(pricing.licheraPriceFrom, { price })}
                              </span>
                            </li>
                          );
                        }

                        const product = row.product;
                        const isStarter = starterIds.has(product.id);
                        const name = showcaseProductName(product, locale);
                        const slots = decorativeSlotCount(product);
                        const showBaseStarterTag = role === 'base' && isStarter;
                        const showChainTag = role === 'chain';

                        return (
                          <li key={product.id} className="pricing-component-row">
                            <div className="pricing-component-main">
                              <span className="pricing-component-name">{name}</span>
                              {showChainTag && (
                                <span className="pricing-tag pricing-tag--muted">
                                  {slotText(slots)}
                                  {isStarter ? ` • ${pricing.starterTag}` : ''}
                                </span>
                              )}
                              {showBaseStarterTag && (
                                <span className="pricing-tag pricing-tag--starter">
                                  {pricing.starterTag}
                                </span>
                              )}
                            </div>
                            <span
                              className={`pricing-component-price${
                                isFeatured ? ' is-featured' : ''
                              }`}
                            >
                              {formatSimulatedIdr(product.unitPriceIdr)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>

                    {role === 'charm' && licheraGroup && (
                      <p className="pricing-connector-note" style={{ marginTop: 12 }}>
                        {replaceTemplate(pricing.licheraGroupNote, {
                          letters: licheraGroup.letters,
                          designs: licheraGroup.designs,
                        })}
                        {licheraGroup.samePrice ? ` ${pricing.licheraSamePriceNote}` : ''}
                      </p>
                    )}

                    {role === 'connector' && (
                      <div className="pricing-connector-extra">
                        <span className="pricing-auto-tag">{pricing.autoTag}</span>
                        <p className="pricing-connector-note">{pricing.connectorDescription}</p>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <aside data-aos="up" className="pricing-receipt-stack" aria-labelledby="pricing-receipt-title">
            <div className="pricing-receipt-frame">
              <div className="pricing-receipt-folder" aria-hidden="true">
                <svg viewBox="0 0 300 120" preserveAspectRatio="none" focusable="false">
                  <defs>
                    <linearGradient id="pricing-folder-gradient" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#C9B8FF" />
                      <stop offset="100%" stopColor="#BDA9FF" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M14 2 H132 Q142 2 150 10 L164 24 H286 Q298 24 298 36 V104 Q298 118 284 118 H14 Q2 118 2 104 V16 Q2 2 14 2 Z"
                    fill="url(#pricing-folder-gradient)"
                    stroke="#A58FF8"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d="M17 6 H126"
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.55)"
                    strokeWidth="1"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <span className="pricing-receipt-folder-label">{pricing.folderLabel}</span>
              </div>

              <div className="pricing-receipt-plate" aria-hidden="true">
                <svg viewBox="0 0 240 140" preserveAspectRatio="none" focusable="false">
                  <path
                    d="M22 2 H212 Q232 2 232 22 V118 Q232 138 212 138 H22 Q2 138 2 118 V22 Q2 2 22 2 Z"
                    fill="#83E7F2"
                    stroke="#B8C3D5"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              </div>

              <div className="pricing-receipt-card">
                <svg
                  className="pricing-receipt-shape"
                  viewBox="0 0 360 390"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  focusable="false"
                >
                  <defs>
                    <linearGradient
                      id="pricing-receipt-top-gradient"
                      x1="0"
                      y1="0"
                      x2="1"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#FFE1F0" />
                      <stop offset="52%" stopColor="#F8F9FE" />
                      <stop offset="100%" stopColor="#C9F6FB" />
                    </linearGradient>
                    <linearGradient id="pricing-receipt-rim" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#EEF3FA" />
                      <stop offset="28%" stopColor="#AEB9CC" />
                      <stop offset="52%" stopColor="#EEF3FA" />
                      <stop offset="76%" stopColor="#9AA7BC" />
                      <stop offset="100%" stopColor="#D5E0F2" />
                    </linearGradient>
                    <clipPath id="pricing-receipt-clip">
                      <path d="M26 2 H334 Q358 2 358 26 V152 A12 12 0 0 0 358 176 V364 Q358 388 334 388 H26 Q2 388 2 364 V176 A12 12 0 0 0 2 152 V26 Q2 2 26 2 Z" />
                    </clipPath>
                  </defs>

                  <g clipPath="url(#pricing-receipt-clip)">
                    <rect x="0" y="0" width="360" height="164" fill="url(#pricing-receipt-top-gradient)" />
                    <rect x="0" y="164" width="360" height="226" fill="#FFFFFF" />
                  </g>

                  <path
                    d="M26 2 H334 Q358 2 358 26 V152 A12 12 0 0 0 358 176 V364 Q358 388 334 388 H26 Q2 388 2 364 V176 A12 12 0 0 0 2 152 V26 Q2 2 26 2 Z"
                    fill="none"
                    stroke="url(#pricing-receipt-rim)"
                    strokeWidth="4"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  <g clipPath="url(#pricing-receipt-clip)">
                    <path
                      d="M26 2 H334 Q358 2 358 26 V152 A12 12 0 0 0 358 176 V364 Q358 388 334 388 H26 Q2 388 2 364 V176 A12 12 0 0 0 2 152 V26 Q2 2 26 2 Z"
                      fill="none"
                      stroke="rgba(255, 255, 255, 0.85)"
                      strokeWidth="2"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                  <line
                    x1="14"
                    y1="164"
                    x2="346"
                    y2="164"
                    stroke="#B8C3D5"
                    strokeWidth="1.5"
                    strokeDasharray="6 5"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>

                <div className="pricing-receipt-content">
                  <div className="pricing-receipt-top">
                    <span id="pricing-receipt-title" className="pricing-receipt-pill">
                      {pricing.totalLabel}
                    </span>
                    <p className="pricing-receipt-price">
                      {formatSimulatedIdr(starterSimulatedPriceIdr)}
                    </p>
                    <p className="pricing-receipt-meta">{metaText}</p>
                  </div>

                  <div className="pricing-receipt-bottom">
                    <p className="pricing-receipt-label">{pricing.compositionLabel}</p>
                    <ul className="pricing-receipt-rows">
                      {starterRows.map((row) => (
                        <li key={row.instanceId} className="pricing-receipt-row" data-starter-row={row.instanceId}>
                          <span className="pricing-receipt-row-name">
                            <span
                              className="pricing-color-dot"
                              style={{ backgroundColor: row.dotColor }}
                            />
                            <span>
                              {showcaseProductName(row.product, locale)} • {row.colorLabel}
                                {row.product.role === 'connector' && <span data-starter-ring-included=""> · {workspaceCopy[locale].included}</span>}
                            </span>
                          </span>
                          <span className="pricing-receipt-row-price">
                            {formatSimulatedIdr(row.price)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <CapsuleButton
                      to={ROUTE_PATHS.studio}
                      variant="secondary"
                      size="md"
                      className="pricing-receipt-cta"
                    >
                      {pricing.cta}
                    </CapsuleButton>

                    <p className="pricing-receipt-note">{pricing.receiptNotice}</p>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>

        <footer data-aos="fade" className="pricing-footer">
          <Pill tone="warning" className="pricing-disclaimer-pill">
            <svg
              className="pricing-disclaimer-icon"
              viewBox="0 0 16 16"
              aria-hidden="true"
              focusable="false"
            >
              <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <path
                d="M8 7.2v3.4M8 4.8v.4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
            {pricing.disclaimer}
          </Pill>
        </footer>
      </div>
    </section>
  );
}
