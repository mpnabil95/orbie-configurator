import {
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import { useLocale } from '../i18n/localeContext';
import { useAccountHandle } from '../studio/accountContext';
import { HOME_ANCHORS, ROUTE_PATHS } from '../config/routes';
import { OrbieLogo } from './OrbieLogo';
import Marquee from '../components/shared/Marquee';
import { Sparkle } from '../components/shared/primitives';

const ORBIE_WEBSITE = ['orbie', 'id'].join('.');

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
          <path d={path} fill="var(--footer-card-fill)" />
        </svg>
      ) : null}

      <div className="footer-card-content">{children}</div>

      {path ? (
        <svg className="footer-card-border" {...svgProps}>
          <path
            d={path}
            fill="none"
            stroke="var(--footer-card-rim)"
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
  const { copy } = useLocale();
  const content = copy.footer;
  const hasCloud = useAccountHandle() !== null;
  const features = hasCloud ? [...content.features, content.cloud] : content.features;
  const explorePaths = [ROUTE_PATHS.home, HOME_ANCHORS.components, HOME_ANCHORS.flow, HOME_ANCHORS.pricing, HOME_ANCHORS.faq];
  const bottomLinks = [
    { label: copy.nav.catalog, to: ROUTE_PATHS.catalog },
    { label: copy.nav.studio, to: ROUTE_PATHS.studio },
    { label: copy.nav.saved, to: ROUTE_PATHS.saved },
  ];
  const withCount = (text: string) => text.replace('{count}', String(componentCount));
  const logoSrc = `${import.meta.env.BASE_URL}image/header-nav.png`;

  const backToTop = () => {
    if (typeof window === 'undefined') return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  };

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

      <Marquee items={content.marquee.map(withCount)} pauseLabel={copy.marquee.pause} resumeLabel={copy.marquee.resume} />

      <div className="footer-main">
        <div className="footer-container footer-grid">
          <section data-aos="up" className="footer-brand">
            <div className="footer-brand-row">
              <OrbieLogo src={logoSrc} className="footer-brand-logo" />
              <span className="footer-brand-badge">{copy.common.brandSub}</span>
            </div>

            <p className="footer-tagline">{content.tagline}</p>
            <p className="footer-description">{content.description}</p>

            <div className="footer-identity-pills">
              <span className="footer-identity-pill">
                <InstagramIcon />
                {'@orbie.id'}
              </span>
              <span className="footer-identity-pill">
                <GlobeIcon />
                {ORBIE_WEBSITE}
              </span>
            </div>
          </section>

          <nav data-aos="up" className="footer-explore" aria-label={content.exploreTitle}>
            <h2 className="footer-explore-title">
              <Sparkle className="footer-explore-sparkle" />
              {content.exploreTitle}
            </h2>

            <ul className="footer-explore-list">
              {explorePaths.map((to, index) => (
                <li key={to}>
                  <Link to={to} className="footer-explore-link">
                    <span className="footer-explore-number">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span>{content.links[index]}</span>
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
                {content.guest}
              </span>
            </div>

            <div className="footer-card-body">
              <ul className="footer-card-features">
                {features.map((feature, index) => (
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
            {bottomLinks.map((link, index) => (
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
