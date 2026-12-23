import type {
  ButtonHTMLAttributes,
  ElementType,
  MouseEventHandler,
  ReactNode,
  SVGProps,
} from 'react';
import { Link } from 'react-router-dom';

const BUTTON_BASE = 'orbie-btn';

const BUTTON_VARIANTS = {
  'primary-add': 'orbie-btn--pink',
  'primary-save': 'orbie-btn--blue',
  secondary:
    'border border-chrome-silver bg-paper-white text-deep-ink hover:bg-frost-white',
  'on-dark':
    'border border-chrome-silver/70 bg-transparent text-paper-white hover:bg-paper-white/10',
  light: 'bg-paper-white text-deep-ink hover:bg-frost-white',
} as const;

type ButtonVariant = keyof typeof BUTTON_VARIANTS;

const BUTTON_SIZES = {
  md: 'px-5 py-3 text-sm',
  sm: 'px-4 py-2 text-sm',
  xs: 'px-4 py-2 text-xs',
} as const;

type ButtonSize = keyof typeof BUTTON_SIZES;

type ButtonRest = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'className' | 'children' | 'type'
>;

export interface CapsuleButtonProps extends ButtonRest {
  readonly to?: string;
  readonly href?: string;
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly className?: string;
  readonly children: ReactNode;
}

export function CapsuleButton({
  to,
  href,
  variant = 'primary-add',
  size = 'md',
  className = '',
  children,
  ...rest
}: CapsuleButtonProps) {
  const classes = `${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`;
  if (to) {
    const { onClick, title, 'aria-label': ariaLabel } = rest;
    return (
      <Link
        to={to}
        className={classes}
        onClick={onClick as MouseEventHandler<HTMLAnchorElement> | undefined}
        title={title}
        aria-label={ariaLabel}
      >
        {children}
      </Link>
    );
  }
  if (href) {
    const { onClick, title, 'aria-label': ariaLabel } = rest;
    return (
      <a
        href={href}
        className={classes}
        onClick={onClick as MouseEventHandler<HTMLAnchorElement> | undefined}
        title={title}
        aria-label={ariaLabel}
      >
        {children}
      </a>
    );
  }
  return (
    <button type="button" className={classes} {...rest}>
      {children}
    </button>
  );
}

const PILL_TONES = {
  soft: 'border border-chrome-silver bg-frost-white text-deep-ink',
  lilac: 'border border-lilac bg-paper-white text-deep-ink',
  'lilac-solid': 'bg-lilac text-deep-ink',
  'co-brand': 'border border-lilac bg-frost-white text-deep-ink',
  'badge-blue': 'border border-[#93A8FF] bg-[#EEF2FF] text-[#3E52D9]',
  'badge-lilac': 'border border-lilac bg-[#F3EEFF] text-deep-ink',
  'badge-pink': 'border border-[#FF9BC9] bg-soft-pink text-[#C83B7D]',
  'eyebrow-gloss':
    'border border-[#BDA9FF]/55 bg-white/95 font-display text-[12px] font-semibold tracking-[0.04em] text-[#25243A] shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_4px_14px_rgba(189,169,255,0.22)]',
  'info-gloss':
    'border border-[#E4C77B]/75 bg-gradient-to-b from-[#FFF8E3] to-[#FFF0CC] font-sans font-medium text-[#25243A] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_8px_rgba(196,158,64,0.12)]',
  pink: 'bg-bubblegum-pink text-deep-ink',
  warning: 'bg-status-warning text-deep-ink',
  'cyan-outline': 'border border-ice-cyan bg-transparent text-paper-white',
  'on-dark': 'border border-chrome-silver/40 bg-paper-white/5 text-paper-white',
} as const;

type PillTone = keyof typeof PILL_TONES;

export interface PillProps {
  readonly tone?: PillTone;
  readonly className?: string;
  readonly children: ReactNode;
}

export function Pill({ tone = 'soft', className = '', children }: PillProps) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-pill px-3 py-1 text-[11px] font-semibold leading-snug ${PILL_TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

const GRADIENT_VARIANTS = {
  hero: 'from-electric-blue via-bubblegum-pink to-ice-cyan',
  soft: 'from-electric-blue via-lilac to-bubblegum-pink',
  ice: 'from-ice-cyan to-lilac',
} as const;

type GradientVariant = keyof typeof GRADIENT_VARIANTS;

export interface AccentTextProps {
  readonly variant?: GradientVariant;
  readonly as?: ElementType;
  readonly className?: string;
  readonly children: ReactNode;
}

export function AccentText({
  variant = 'hero',
  as: Tag = 'span',
  className = '',
  children,
}: AccentTextProps) {
  return (
    <Tag
      className={`bg-linear-to-r bg-clip-text text-transparent ${GRADIENT_VARIANTS[variant]} ${className}`}
    >
      {children}
    </Tag>
  );
}

export interface SectionTitleProps {
  readonly as?: ElementType;
  readonly lead: ReactNode;
  readonly accent?: ReactNode;
  readonly accentVariant?: GradientVariant | 'flat-pink';
  readonly tone?: 'light' | 'dark';
  readonly className?: string;
}

export function SectionTitle({
  as: Tag = 'h2',
  lead,
  accent,
  accentVariant = 'hero',
  tone = 'light',
  className = '',
}: SectionTitleProps) {
  const accentNode =
    accentVariant === 'flat-pink' ? (
      <span className="text-bubblegum-pink">{accent}</span>
    ) : (
      <AccentText variant={accentVariant}>{accent}</AccentText>
    );
  return (
    <Tag
      className={`font-display text-[28px] font-bold leading-[1.1] tracking-[-0.02em] sm:text-[32px] lg:text-[36px] ${
        tone === 'dark' ? 'text-paper-white' : 'text-deep-ink'
      } ${className}`}
    >
      {lead}
      {accent ? accentNode : null}
    </Tag>
  );
}

export interface SectionShellProps {
  readonly id?: string;
  readonly tone?: 'light' | 'dark';
  readonly from?: 'light' | 'dark' | null;
  readonly padding?: string;
  readonly className?: string;
  readonly children: ReactNode;
}

export function SectionShell({
  id,
  tone = 'light',
  from = null,
  padding = 'pt-16 pb-20 md:pt-24 md:pb-28',
  className = '',
  children,
}: SectionShellProps) {
  const dark = tone === 'dark';
  const bandClass = dark
    ? 'bg-linear-to-b from-frost-white to-deep-ink'
    : 'bg-linear-to-b from-deep-ink to-frost-white';

  return (
    <section
      id={id}
      className={`relative ${dark ? 'bg-orbie-dark text-paper-white' : 'bg-orbie-light text-deep-ink'} ${className}`}
    >
      {from && (
        <div
          aria-hidden="true"
          className={`absolute inset-x-0 top-0 h-16 w-full md:h-24 ${bandClass}`}
        />
      )}
      <div className={`mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8 ${padding}`}>
        {children}
      </div>
    </section>
  );
}

export type SparkleProps = SVGProps<SVGSVGElement>;

export function Sparkle({ className = 'h-4 w-4', ...rest }: SparkleProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <path
        d="M12 2 L14.4 9.6 L22 12 L14.4 14.4 L12 22 L9.6 14.4 L2 12 L9.6 9.6 Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function SrOnly({ children }: { readonly children: ReactNode }) {
  return <span className="sr-only">{children}</span>;
}
