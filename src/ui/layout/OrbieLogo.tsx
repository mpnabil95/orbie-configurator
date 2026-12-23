import { useId } from 'react';

export function OrbieLogomark({
  className = '',
  glow = false,
}: {
  readonly className?: string;
  readonly glow?: boolean;
}) {
  const gradientId = `orbie-orb-${useId().replace(/:/g, '')}`;
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      aria-hidden="true"
      focusable="false"
      style={
        glow ? { filter: 'drop-shadow(0 0 6px rgb(131 231 242 / 0.55))' } : undefined
      }
    >
      <defs>
        <radialGradient id={gradientId} cx="35%" cy="28%" r="78%">
          <stop offset="0%" stopColor="#83E7F2" />
          <stop offset="45%" stopColor="#5263FF" />
          <stop offset="100%" stopColor="#25243A" />
        </radialGradient>
      </defs>
      <ellipse
        cx="24"
        cy="24"
        rx="21"
        ry="8"
        transform="rotate(-24 24 24)"
        fill="none"
        stroke="#B8C3D5"
        strokeWidth="1.6"
      />
      <ellipse
        cx="24"
        cy="24"
        rx="21"
        ry="8"
        transform="rotate(30 24 24)"
        fill="none"
        stroke="#BDA9FF"
        strokeWidth="1.4"
      />
      <circle cx="24" cy="24" r="10.5" fill={`url(#${gradientId})`} />
      <path
        d="M37 6.5 L38.3 10.2 L42 11.5 L38.3 12.8 L37 16.5 L35.7 12.8 L32 11.5 L35.7 10.2 Z"
        fill="#FFFFFF"
        stroke="#5263FF"
        strokeWidth="0.6"
      />
      <path
        d="M11.5 34 L12.2 36 L14.2 36.7 L12.2 37.4 L11.5 39.4 L10.8 37.4 L8.8 36.7 L10.8 36 Z"
        fill="#5263FF"
      />
    </svg>
  );
}

export interface OrbieLogoProps {
  readonly src?: string | null;
  readonly tone?: 'light' | 'dark';
  readonly className?: string;
}

export function OrbieLogo({
  src = null,
  tone = 'dark',
  className = '',
}: OrbieLogoProps) {
  if (src) {
    return (
      <img src={src} alt="ORBIÉ" className={`w-auto object-contain ${className}`} />
    );
  }
  const light = tone === 'light';
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <OrbieLogomark className="h-8 w-8 shrink-0" glow={light} />
      <span
        className={`font-display text-xl font-bold leading-none tracking-tight ${
          light ? 'text-paper-white' : 'text-deep-ink'
        }`}
      >
        ORBIÉ
      </span>
    </span>
  );
}
