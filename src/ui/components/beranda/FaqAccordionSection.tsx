import ChromeProp from './ChromeProp';
import type { CatalogProjection } from '../../../domain/controlledData';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ROUTE_PATHS } from '../../config/routes';
import { useLocale } from '../../i18n/localeContext';
import { useAccountHandle } from '../../studio/accountContext';
import { CapsuleButton, Sparkle } from '../shared/primitives';

const SAVE_QUESTION = 1;

const BACKGROUND_SPARKLES = [
  { top: '17%', left: '34%', size: 14, color: '#BDA9FF', delay: '0s' },
  { top: '21%', left: '35.6%', size: 9, color: '#CBD5E1', delay: '1.4s' },
  { top: '80%', left: '9%', size: 15, color: '#FF72B6', delay: '0.8s' },
  { top: '84%', left: '11%', size: 10, color: '#A5B4FC', delay: '2.1s' },
  { top: '13%', left: '87%', size: 16, color: '#FF72B6', delay: '0.4s' },
  { top: '17%', left: '90%', size: 11, color: '#83E7F2', delay: '1.8s' },
] as const;

interface ChamferedFrameProps {
  readonly children: ReactNode;
  readonly className?: string;
  readonly radius?: number;
  readonly cut?: number;
  readonly strokeWidth?: number;
  readonly fillFrom?: string;
  readonly fillTo?: string;
}

function buildChamferedPath(
  width: number,
  height: number,
  radius: number,
  cut: number,
  strokeWidth: number,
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

function ChamferedFrame({
  children,
  className = '',
  radius = 14,
  cut = 18,
  strokeWidth = 1.25,
  fillFrom = '#FFFFFF',
  fillTo = '#FFFFFF',
}: ChamferedFrameProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const reactId = useId();
  const gradientId = `faq-frame-gradient-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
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

  const path = buildChamferedPath(
    size.width,
    size.height,
    radius,
    cut,
    strokeWidth,
  );

  return (
    <div ref={frameRef} className={`faq-chamfered-frame ${className}`.trim()}>
      {path ? (
        <svg
          className="faq-chamfered-svg"
          width={size.width}
          height={size.height}
          viewBox={`0 0 ${size.width} ${size.height}`}
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={fillFrom} />
              <stop offset="100%" stopColor={fillTo} />
            </linearGradient>
          </defs>
          <path
            className="faq-chamfered-path"
            d={path}
            fill={`url(#${gradientId})`}
            strokeWidth={strokeWidth}
            strokeLinejoin="miter"
          />
        </svg>
      ) : null}
      <div className="faq-chamfered-content">{children}</div>
    </div>
  );
}

/**
 * Section 6 — FAQ accordion with Y2K Studio Pass and chamfered tickets.
 */
export default function FaqAccordionSection({ catalog }: { readonly catalog: CatalogProjection }) {
  const { copy } = useLocale();
  const hasCloud = useAccountHandle() !== null;
  const content = copy.home.faq;
  const items = content.items;
  const facts = (text: string) => text.replace('{count}', String(catalog.selectableCards.length));
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggle = (index: number) => {
    setOpenIndex((current) => (current === index ? null : index));
  };

  return (
    <section
      id="faq"
      className="faq-section scroll-mt-60 sm:scroll-mt-40 lg:scroll-mt-24"
    >
      <div className="faq-bg" aria-hidden="true">
        <div className="faq-bg-grid" />
        <div className="faq-bg-washes" />
        {BACKGROUND_SPARKLES.map((sparkle) => (
          <Sparkle
            key={`${sparkle.left}-${sparkle.top}`}
            className="faq-bg-sparkle"
            style={{
              top: sparkle.top,
              left: sparkle.left,
              width: sparkle.size,
              height: sparkle.size,
              color: sparkle.color,
              animationDelay: sparkle.delay,
            }}
          />
        ))}
      </div>

      <ChromeProp asset="heart" className="chrome-float chrome-float--faq" />
      <div className="faq-shell">
        <div className="faq-grid">
          <div data-aos="up" className="faq-left">
            <ChamferedFrame
              className="faq-eyebrow-frame"
              radius={8}
              cut={10}
              strokeWidth={1.25}
              fillFrom="#FFFFFF"
              fillTo="#F4F6FC"
            >
              <span className="faq-eyebrow">
                <Sparkle className="faq-eyebrow-icon" />
                {content.eyebrow}
              </span>
            </ChamferedFrame>

            <h2 className="faq-title">
              <span className="faq-title-line">{content.titleLead}</span>
              <span className="faq-title-line faq-title-accent">
                {content.titleAccent}
              </span>
            </h2>
            <p className="faq-subtitle">{content.subtitle}</p>

            <div className="faq-pass">
              <ChromeProp asset="corner" className="chrome-corner chrome-corner--pass" />
              <div className="faq-pass-surface">
                <div className="faq-pass-dotgrid" />
                <div className="faq-pass-glow" />
                <div className="faq-grommet">
                  <span className="faq-grommet-hole" />
                </div>

                <div className="faq-pass-content">
                  <p className="faq-pass-label">{content.pass.label}</p>
                  <h3 className="faq-pass-title">
                    <span className="faq-pass-title-line">
                      {content.pass.titleLead}
                    </span>
                    <span className="faq-pass-title-line faq-pass-title-accent">
                      {content.pass.titleAccent}
                    </span>
                  </h3>
                  <p className="faq-pass-desc">{facts(content.pass.description)}</p>

                  <div className="faq-pass-pills">
                    <span className="faq-pass-pill">{content.pass.pills[0]}</span>
                    <span className="faq-pass-pill">{content.pass.pills[1]}</span>
                  </div>

                  <div className="faq-pass-bottom">
                    <CapsuleButton
                      to={ROUTE_PATHS.studio}
                      variant="secondary"
                      size="sm"
                      className="faq-pass-cta"
                    >
                      {content.pass.cta}
                    </CapsuleButton>

                    <div className="faq-pass-barcode">
                      <svg
                        className="faq-barcode-svg"
                        viewBox="0 0 58 20"
                        aria-hidden="true"
                        focusable="false"
                      >
                        <rect x="0" y="0" width="2" height="20" />
                        <rect x="4" y="0" width="1" height="20" />
                        <rect x="7" y="0" width="3" height="20" />
                        <rect x="12" y="0" width="1" height="20" />
                        <rect x="15" y="0" width="2" height="20" />
                        <rect x="19" y="0" width="1" height="20" />
                        <rect x="22" y="0" width="3" height="20" />
                        <rect x="27" y="0" width="1" height="20" />
                        <rect x="30" y="0" width="2" height="20" />
                        <rect x="34" y="0" width="1" height="20" />
                        <rect x="37" y="0" width="3" height="20" />
                        <rect x="43" y="0" width="2" height="20" />
                        <rect x="47" y="0" width="1" height="20" />
                        <rect x="50" y="0" width="3" height="20" />
                        <rect x="55" y="0" width="2" height="20" />
                      </svg>
                      <span className="faq-barcode-label">
                        {content.pass.barcodeLabel}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="faq-right">
            <ul className="faq-list">
              {items.map((item, index) => {
                const open = openIndex === index;
                const triggerId = `faq-trigger-${index}`;
                const panelId = `faq-panel-${index}`;

                return (
                  <li data-aos="up" key={item.q}>
                    <ChamferedFrame
                      className={`faq-ticket${open ? ' is-open' : ''}`}
                      radius={14}
                      cut={18}
                      strokeWidth={open ? 2 : 1.25}
                      fillFrom={open ? '#FFF0F7' : '#FFFFFF'}
                      fillTo="#FFFFFF"
                    >
                      <h3 className="faq-ticket-heading">
                        <button
                          type="button"
                          id={triggerId}
                          aria-expanded={open}
                          aria-controls={panelId}
                          onClick={() => toggle(index)}
                          className="faq-ticket-trigger"
                        >
                          <span className="faq-ticket-number">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <span className="faq-ticket-question">{item.q}</span>
                          <span className="faq-ticket-toggle" aria-hidden="true">
                            {open ? (
                              <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                              >
                                <path d="M6 12h12" />
                              </svg>
                            ) : (
                              <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                              >
                                <path d="M12 6v12M6 12h12" />
                              </svg>
                            )}
                          </span>
                        </button>
                      </h3>

                      <div
                        id={panelId}
                        role="region"
                        aria-labelledby={triggerId}
                        aria-hidden={!open}
                        inert={!open}
                        className={`faq-answer-grid${open ? ' is-open' : ''}`}
                      >
                        <div className="faq-answer-clip">
                          <div className="faq-answer-divider" />
                          <div className="faq-answer-copy">
                            <p>{facts(item.a)}{index === SAVE_QUESTION && hasCloud ? ' ' + content.cloud : ''}</p>
                          </div>
                        </div>
                      </div>
                    </ChamferedFrame>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
