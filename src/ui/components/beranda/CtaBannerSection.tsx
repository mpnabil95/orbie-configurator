import type { CatalogProjection } from '../../../domain/controlledData';
import type { CSSProperties } from 'react';
import { ROUTE_PATHS } from '../../config/routes';
import { useLocale } from '../../i18n/localeContext';
import type { Locale } from '../../i18n';
import { CapsuleButton, Sparkle } from '../shared/primitives';

interface CtaContent {
  readonly tab: string;
  readonly titleLead: string;
  readonly titleAccent: string;
  readonly subtitle: string;
  readonly pills: readonly [string, string, string];
  readonly primary: string;
  readonly secondary: string;
  readonly disclaimer: string;
}

const CTA_CONTENT: Record<Locale, CtaContent> = {
  id: {
    tab: 'ORBIÉ STUDIO 3D • TANPA LOGIN',
    titleLead: 'Siap racik bag charm',
    titleAccent: 'versimu sendiri?',
    subtitle:
      'Rancang di 3D, wujudkan gayamu. Bebas mix & match {count} komponen referensi langsung di browser—tanpa login dan tanpa checkout.',
    pills: ['Tanpa Login', '5 Slot Simpan Lokal', 'Simulasi IDR'],
    primary: 'Buka Studio 3D →',
    secondary: 'Jelajahi Katalog ↗',
    disclaimer:
      'Demo referensi digital • estimasi simulasi IDR, bukan transaksi checkout',
  },
  en: {
    tab: 'ORBIÉ STUDIO 3D • NO LOGIN',
    titleLead: 'Ready to design your',
    titleAccent: 'own bag charm?',
    subtitle:
      'Design in 3D, shape your style. Mix & match {count} reference components right in your browser—no login and no checkout.',
    pills: ['No Login', '5 Local Save Slots', 'IDR Simulation'],
    primary: 'Open 3D Studio →',
    secondary: 'Explore Catalog ↗',
    disclaimer:
      'Digital reference demo • simulated IDR estimate, not a checkout transaction',
  },
};

const BACKGROUND_DOTS = [
  { top: '6%', left: '18%', size: 2.5, color: '#FFFFFF', delay: '0s', duration: '4.2s' },
  { top: '10%', left: '72%', size: 3, color: '#83E7F2', delay: '0.7s', duration: '5.1s' },
  { top: '15%', left: '88%', size: 2, color: '#FFFFFF', delay: '1.3s', duration: '3.8s' },
  { top: '22%', left: '8%', size: 3.5, color: '#BDA9FF', delay: '0.2s', duration: '5.6s' },
  { top: '31%', left: '4%', size: 2, color: '#FFFFFF', delay: '1.8s', duration: '4.7s' },
  { top: '43%', left: '96%', size: 2.5, color: '#FF72B6', delay: '0.9s', duration: '3.9s' },
  { top: '55%', left: '2%', size: 3, color: '#83E7F2', delay: '2.2s', duration: '5.8s' },
  { top: '63%', left: '94%', size: 2, color: '#FFFFFF', delay: '0.4s', duration: '4.4s' },
  { top: '74%', left: '6%', size: 2.5, color: '#BDA9FF', delay: '1.5s', duration: '5.3s' },
  { top: '82%', left: '90%', size: 3, color: '#83E7F2', delay: '0.1s', duration: '4.9s' },
  { top: '90%', left: '22%', size: 2, color: '#FFFFFF', delay: '2.6s', duration: '3.6s' },
  { top: '94%', left: '78%', size: 2.5, color: '#FF72B6', delay: '1.1s', duration: '5.4s' },
  { top: '4%', left: '42%', size: 2, color: '#BDA9FF', delay: '2s', duration: '4.1s' },
  { top: '88%', left: '48%', size: 2, color: '#83E7F2', delay: '0.6s', duration: '5.7s' },
  { top: '12%', left: '58%', size: 2.5, color: '#FFFFFF', delay: '1.7s', duration: '4.6s' },
  { top: '86%', left: '64%', size: 2, color: '#BDA9FF', delay: '2.4s', duration: '3.9s' },
] as const;

const BACKGROUND_SPARKLES = [
  { top: '12%', left: '10%', size: 14, color: '#83E7F2', delay: '0s', duration: '5.2s' },
  { top: '18%', left: '82%', size: 12, color: '#BDA9FF', delay: '0.8s', duration: '4.4s' },
  { top: '70%', left: '6%', size: 15, color: '#FF72B6', delay: '1.4s', duration: '5.8s' },
  { top: '76%', left: '92%', size: 13, color: '#83E7F2', delay: '0.3s', duration: '4.9s' },
  { top: '8%', left: '58%', size: 11, color: '#FFFFFF', delay: '2.1s', duration: '3.7s' },
  { top: '88%', left: '36%', size: 12, color: '#BDA9FF', delay: '1.1s', duration: '5.5s' },
] as const;

function HeartIcon() {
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
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function TargetRingIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3.5" />
    </svg>
  );
}

/**
 * Section 7 — Final CTA banner with liquid-chrome frame and floating charms.
 */
export default function CtaBannerSection({ catalog }: { readonly catalog: CatalogProjection }) {
  const { locale } = useLocale();
  const content = CTA_CONTENT[locale];
  const count = String(catalog.selectableCards.length);
  const leftCharmSrc = `${import.meta.env.BASE_URL}image/cta-charm-left.webp`;
  const rightCharmSrc = `${import.meta.env.BASE_URL}image/cta-charm-right.webp`;

  return (
    <section className="cta-final-section">
      <div className="cta-final-bg" aria-hidden="true">
        <div className="cta-final-bg-grid" />
        <div className="cta-final-bg-glows" />
        <div className="cta-final-bg-stars">
          {BACKGROUND_DOTS.map((dot, index) => {
            const style: CSSProperties = {
              top: dot.top,
              left: dot.left,
              width: dot.size,
              height: dot.size,
              color: dot.color,
              animationDelay: dot.delay,
              animationDuration: dot.duration,
            };
            return (
              <span
                key={`dot-${index}`}
                className="cta-final-bg-dot"
                style={style}
              />
            );
          })}
          {BACKGROUND_SPARKLES.map((sparkle, index) => {
            const style: CSSProperties = {
              top: sparkle.top,
              left: sparkle.left,
              width: sparkle.size,
              height: sparkle.size,
              color: sparkle.color,
              animationDelay: sparkle.delay,
              animationDuration: sparkle.duration,
            };
            return (
              <Sparkle
                key={`sparkle-${index}`}
                className="cta-final-bg-sparkle"
                style={style}
              />
            );
          })}
        </div>
      </div>

      <div data-aos="up" className="cta-final-shell">
        <div className="cta-final-frame">
          <div className="cta-final-surface">
            <div className="cta-final-aurora" aria-hidden="true" />
            <div className="cta-final-dots" aria-hidden="true" />
            <div className="cta-final-vignette" aria-hidden="true" />

            <div className="cta-final-content">
              <h2 className="cta-final-title">
                <span className="cta-final-title-line">
                  {content.titleLead}
                </span>
                <span className="cta-final-title-line cta-final-title-accent">
                  {content.titleAccent}
                </span>
              </h2>

              <p className="cta-final-subtitle">{content.subtitle.replace('{count}', count)}</p>

              <div className="cta-final-pills">
                <span className="cta-final-pill">
                  <HeartIcon />
                  {content.pills[0]}
                </span>
                <span className="cta-final-pill">
                  <Sparkle className="cta-final-pill-sparkle" />
                  {content.pills[1]}
                </span>
                <span className="cta-final-pill">
                  <TargetRingIcon />
                  {content.pills[2]}
                </span>
              </div>

              <div className="cta-final-actions">
                <CapsuleButton
                  to={ROUTE_PATHS.studio}
                  variant="secondary"
                  className="cta-final-primary"
                >
                  {content.primary}
                </CapsuleButton>
                <CapsuleButton
                  to={ROUTE_PATHS.catalog}
                  variant="secondary"
                  className="cta-final-secondary"
                >
                  {content.secondary}
                </CapsuleButton>
              </div>

              <p className="cta-final-disclaimer">{content.disclaimer}</p>
            </div>
          </div>
        </div>

        <div className="cta-final-tab">
          <span className="cta-final-tab-bezel">
            <span className="cta-final-tab-inner">
              <Sparkle className="cta-final-tab-sparkle" />
              <span>{content.tab}</span>
              <Sparkle className="cta-final-tab-sparkle" />
            </span>
          </span>
        </div>

        <img
          src={leftCharmSrc}
          alt=""
          aria-hidden="true"
          draggable={false}
          decoding="async"
          loading="lazy"
          className="cta-final-charm cta-final-charm--left"
        />
        <img
          src={rightCharmSrc}
          alt=""
          aria-hidden="true"
          draggable={false}
          decoding="async"
          loading="lazy"
          className="cta-final-charm cta-final-charm--right"
        />
      </div>
    </section>
  );
}
