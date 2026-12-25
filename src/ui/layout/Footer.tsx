import {
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import { useLocale } from '../i18n/localeContext';
import type { Locale } from '../i18n';
import { HOME_ANCHORS, ROUTE_PATHS } from '../config/routes';
import { OrbieLogo } from './OrbieLogo';
import { Sparkle } from '../components/shared/primitives';

const ORBIE_WEBSITE = ['orbie', 'id'].join('.');

interface FooterLink {
  readonly label: string;
  readonly to: string;
}

interface FooterContent {
  readonly brandBadge: string;
  readonly tagline: string;
  readonly description: string;
  readonly identityPills: readonly [string, string];
  readonly exploreTitle: string;
  readonly explore: readonly FooterLink[];
  readonly studioTitle: string;
  readonly localFirst: string;
  readonly features: readonly [string, string, string, string];
  readonly notice: string;
  readonly marquee: readonly [string, string, string, string, string];
  readonly copyright: string;
  readonly bottomLinks: readonly FooterLink[];
  readonly backToTop: string;
  readonly footerNavAria: string;
}

const FOOTER_CONTENT: Record<Locale, FooterContent> = {
  id: {
    brandBadge: '3D DIY CHARM STUDIO',
    tagline: 'Rancang di 3D, Wujudkan Gayamu.',
    description:
      'Racik bag charm versimu sendiri langsung di browser desktop. Bebas mix & match komponen katalog referensi tanpa login dan tanpa checkout.',
    identityPills: ['@orbie.id', ORBIE_WEBSITE],
    exploreTitle: 'JELAJAHI',
    explore: [
      { label: 'Beranda', to: ROUTE_PATHS.home },
      { label: 'Komponen', to: HOME_ANCHORS.components },
      { label: 'Alur Rakit', to: HOME_ANCHORS.flow },
      { label: 'Harga Simulasi', to: HOME_ANCHORS.pricing },
      { label: 'Pertanyaan Umum', to: HOME_ANCHORS.faq },
    ],
    studioTitle: 'STUDIO & TRANSPARANSI',
    localFirst: 'Local-First',
    features: [
      '{count} komponen katalog referensi tervalidasi',
      'Estimasi harga simulasi dalam Rupiah (IDR)',
      'Lima slot desain lokal',
      'Tanpa akun, tanpa login, tanpa checkout',
    ],
    notice:
      'Mode referensi digital — bukan klaim fisik atau transaksi checkout.',
    marquee: [
      'RANCANG DI 3D, WUJUDKAN GAYAMU',
      '{count} KOMPONEN REFERENSI',
      'LIMA SLOT LOKAL',
      'TANPA LOGIN & CHECKOUT',
      'HARGA SIMULASI IDR',
    ],
    copyright: '© 2026 ORBIÉ - Design in 3D, Wear Your Orbit.',
    bottomLinks: [
      { label: 'Katalog', to: ROUTE_PATHS.catalog },
      { label: 'Studio 3D', to: ROUTE_PATHS.studio },
      { label: 'Desain Tersimpan', to: ROUTE_PATHS.saved },
    ],
    backToTop: 'Kembali ke atas',
    footerNavAria: 'Navigasi footer',
  },
  en: {
    brandBadge: '3D DIY CHARM STUDIO',
    tagline: 'Design in 3D. Wear Your Orbit.',
    description:
      'Craft your own bag charm right in your desktop browser. Mix and match reference catalog components with no login and no checkout.',
    identityPills: ['@orbie.id', ORBIE_WEBSITE],
    exploreTitle: 'EXPLORE',
    explore: [
      { label: 'Home', to: ROUTE_PATHS.home },
      { label: 'Components', to: HOME_ANCHORS.components },
      { label: 'Build Flow', to: HOME_ANCHORS.flow },
      { label: 'Simulated Pricing', to: HOME_ANCHORS.pricing },
      { label: 'FAQ', to: HOME_ANCHORS.faq },
    ],
    studioTitle: 'STUDIO & TRANSPARENCY',
    localFirst: 'Local-First',
    features: [
      '{count} validated reference catalog components',
      'Simulated price estimate in Rupiah (IDR)',
      'Five local design slots',
      'No account, no login, no checkout',
    ],
    notice:
      'Digital reference mode — not a physical claim or checkout transaction.',
    marquee: [
      'DESIGN IN 3D, WEAR YOUR STYLE',
      '{count} REFERENCE COMPONENTS',
      'FIVE LOCAL SLOTS',
      'NO LOGIN & CHECKOUT',
      'SIMULATED IDR PRICE',
    ],
    copyright: '© 2026 ORBIÉ - Design in 3D, Wear Your Orbit.',
    bottomLinks: [
      { label: 'Catalog', to: ROUTE_PATHS.catalog },
      { label: '3D Studio', to: ROUTE_PATHS.studio },
      { label: 'Saved Designs', to: ROUTE_PATHS.saved },
    ],
    backToTop: 'Back to top',
    footerNavAria: 'Footer navigation',
  },
};

function InstagramIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function GlobeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5" />
      <path d="M12 8h.01" />
    </svg>
  );
}

function ArrowUpIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 19V5" />
      <path d="M5 12l7-7 7 7" />
    </svg>
  );
}

function buildFooterChamferedPath(
  width: number,
  height: number,
  radius = 16,
  cut = 18,
  strokeWidth = 2,
): string {
  if (width <= 0 || height <= 0) return '';

  const inset = strokeWidth / 2;
  const innerWidth = Math.max(width - strokeWidth, 0);
  const innerHeight = Math.max(height - strokeWidth, 0);
  const r = Math.max(0, Math.min(radius, innerWidth / 2, innerHeight / 2));
  const c = Math.max(0, Math.min(cut, innerWidth - r, innerHeight - r));

  const x0 = inset;
  const y0 = inset;
  const x1 = inset + innerWidth;
  const y1 = inset + innerHeight;

  return [
    `M ${x0 + r} ${y0}`,
    `H ${x1 - r}`,
    `Q ${x1} ${y0} ${x1} ${y0 + r}`,
    `V ${y1 - c}`,
    `L ${x1 - c} ${y1}`,
    `H ${x0 + r}`,
    `Q ${x0} ${y1} ${x0} ${y1 - r}`,
    `V ${y0 + r}`,
    `Q ${x0} ${y0} ${x0 + r} ${y0}`,
    'Z',
  ].join(' ');
}

interface FooterChamferedCardProps {
  readonly children: ReactNode;
  readonly className?: string;
}

function FooterChamferedCard({
  children,
  className = '',
}: FooterChamferedCardProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const node = frameRef.current;
    if (!node) return;

    const update = () => {
      const rect = node.getBoundingClientRect();
      const width = Math.round(rect.width * 100) / 100;
      const height = Math.round(rect.height * 100) / 100;
      setSize((current) =>
        current.width === width && current.height === height
          ? current
          : { width, height },
      );
    };

    update();

    if (typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const path = buildFooterChamferedPath(size.width, size.height);
  const svgProps = {
    width: size.width,
    height: size.height,
    viewBox: `0 0 ${size.width} ${size.height}`,
    'aria-hidden': true,
    focusable: false,
  } as const;

  return (
    <div data-aos="up" ref={frameRef} className={`footer-card ${className}`.trim()}>
      {path ? (
        <svg className="footer-card-fill" {...svgProps}>
          <path d={path} fill="#FFFFFF" />
        </svg>
      ) : null}

      <div className="footer-card-content">{children}</div>

      {path ? (
        <svg className="footer-card-border" {...svgProps}>
          <path
            d={path}
            fill="none"
            stroke="#B8C3D5"
            strokeWidth="2"
            strokeLinejoin="miter"
          />
        </svg>
      ) : null}
    </div>
  );
}

/** ORBIÉ footer — solid Soft Y2K / Chrome Pop with infinite marquee. */
export default function Footer({ componentCount }: { readonly componentCount: number }) {
  const { locale } = useLocale();
  const content = FOOTER_CONTENT[locale];
  const withCount = (text: string) => text.replace('{count}', String(componentCount));
  const logoSrc = `${import.meta.env.BASE_URL}image/header-nav.png`;
  const marqueeGroupItems = [...content.marquee, ...content.marquee];

  const backToTop = () => {
    if (typeof window === 'undefined') return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  };

  const renderMarqueeGroup = (group: 'a' | 'b', hidden: boolean) => (
    <div
      className="footer-marquee-group"
      aria-hidden={hidden ? 'true' : undefined}
    >
      {marqueeGroupItems.map((item, index) => {
        const isDuplicate = index >= content.marquee.length;
        return (
          <span
            key={`${group}-${index}`}
            className="footer-marquee-item"
            aria-hidden={!hidden && isDuplicate ? 'true' : undefined}
          >
            <Sparkle className="footer-marquee-sparkle" />
            <span>{withCount(item)}</span>
          </span>
        );
      })}
    </div>
  );

  return (
    <footer className="footer-shell">
      <div className="footer-bg" aria-hidden="true">
        <div className="footer-bg-grid" />
        <Sparkle className="footer-sparkle footer-sparkle--cyan-top" />
        <Sparkle className="footer-sparkle footer-sparkle--lilac-top" />
        <Sparkle className="footer-sparkle footer-sparkle--pink-card" />
        <Sparkle className="footer-sparkle footer-sparkle--cyan-brand" />
        <Sparkle className="footer-sparkle footer-sparkle--lilac-card-bottom" />
      </div>

      <div className="footer-marquee">
        <div className="footer-marquee-track">
          {renderMarqueeGroup('a', false)}
          {renderMarqueeGroup('b', true)}
        </div>
      </div>

      <div className="footer-main">
        <div className="footer-container footer-grid">
          <section data-aos="up" className="footer-brand">
            <div className="footer-brand-row">
              <OrbieLogo src={logoSrc} className="footer-brand-logo" />
              <span className="footer-brand-badge">{content.brandBadge}</span>
            </div>

            <p className="footer-tagline">{content.tagline}</p>
            <p className="footer-description">{content.description}</p>

            <div className="footer-identity-pills">
              <span className="footer-identity-pill">
                <InstagramIcon />
                {content.identityPills[0]}
              </span>
              <span className="footer-identity-pill">
                <GlobeIcon />
                {content.identityPills[1]}
              </span>
            </div>
          </section>

          <nav data-aos="up" className="footer-explore" aria-label={content.exploreTitle}>
            <h2 className="footer-explore-title">
              <Sparkle className="footer-explore-sparkle" />
              {content.exploreTitle}
            </h2>

            <ul className="footer-explore-list">
              {content.explore.map((link, index) => (
                <li key={link.to}>
                  <Link to={link.to} className="footer-explore-link">
                    <span className="footer-explore-number">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span>{link.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <FooterChamferedCard className="footer-studio-card">
            <div className="footer-card-titlebar">
              <h2 className="footer-card-title">{content.studioTitle}</h2>
              <span className="footer-local-pill">
                <span className="footer-local-dot" />
                {content.localFirst}
              </span>
            </div>

            <div className="footer-card-body">
              <ul className="footer-card-features">
                {content.features.map((feature, index) => (
                  <li key={withCount(feature)} className="footer-card-feature">
                    <Sparkle
                      className={`footer-feature-sparkle ${
                        index % 2 === 0
                          ? 'footer-feature-sparkle--pink'
                          : 'footer-feature-sparkle--blue'
                      }`}
                    />
                    <span>{withCount(feature)}</span>
                  </li>
                ))}
              </ul>

              <div className="footer-card-notice">
                <InfoIcon />
                <span>{content.notice}</span>
              </div>
            </div>
          </FooterChamferedCard>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="footer-bottom-inner footer-container">
          <p className="footer-copyright">{content.copyright}</p>

          <nav className="footer-bottom-links" aria-label={content.footerNavAria}>
            {content.bottomLinks.map((link, index) => (
              <Fragment key={link.to}>
                {index > 0 ? (
                  <span className="footer-bottom-separator" aria-hidden="true" />
                ) : null}
                <Link to={link.to} className="footer-bottom-link">
                  {link.label}
                </Link>
              </Fragment>
            ))}
          </nav>

          <button
            type="button"
            className="footer-back-to-top"
            onClick={backToTop}
          >
            <span>{content.backToTop}</span>
            <span className="footer-back-to-top-icon">
              <ArrowUpIcon />
            </span>
          </button>
        </div>
      </div>
    </footer>
  );
}
