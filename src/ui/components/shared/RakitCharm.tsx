import { useId, useState, type CSSProperties } from 'react';
import './rakitCharm.css';

/** Must match the duration in rakitCharm.css. */
const CYCLE_MS = 2400;

const STAR = 'M0 -7L2.2 -2.2L7 0L2.2 2.2L0 7L-2.2 2.2L-7 0L-2.2 -2.2Z';
const MOON = 'M5 -13A17 17 0 1 0 17 9A12.6 12.6 0 0 1 5 -13Z';

/**
 * Loading animation: heart clasp, ring, chain and moon charm are put together one by one.
 * Decorative only. The caller always shows its own text with role="status".
 */
export default function RakitCharm({ mini = false, className = '' }: {
  /** Small version for buttons: only the charm, swinging. */
  readonly mini?: boolean;
  readonly className?: string;
}) {
  const id = `rakit-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  // Every copy follows the page clock, so replacing one loader by another does not restart the motion.
  const [style] = useState(() => ({ '--rakit-delay': `${-Math.round(performance.now() % CYCLE_MS)}ms` }) as CSSProperties);

  if (mini) {
    return (
      <svg viewBox="0 0 48 48" overflow="visible" className={`shrink-0 ${className}`} style={style} aria-hidden="true" focusable="false">
        <g className="rakit-mini">
          <path d="M24 2V9" stroke="#25243A" strokeWidth="3" strokeLinecap="round" />
          <g transform="translate(23 28)">
            <path d={MOON} fill="#BDA9FF" stroke="#25243A" strokeWidth="2.4" strokeLinejoin="round" />
            <path d={STAR} transform="translate(12 -5)" fill="#FFFFFF" stroke="#25243A" strokeWidth="1.6" strokeLinejoin="round" />
          </g>
        </g>
      </svg>
    );
  }

  const chrome = `url(#${id}-chrome)`;
  return (
    <svg viewBox="0 -4 120 128" overflow="visible" className={className} style={style} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-chrome`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" /><stop offset=".45" stopColor="#B8C3D5" />
          <stop offset=".6" stopColor="#6F7C99" /><stop offset="1" stopColor="#FFFFFF" />
        </linearGradient>
        <linearGradient id={`${id}-pink`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFD3E8" /><stop offset=".45" stopColor="#FF72B6" />
          <stop offset=".6" stopColor="#D94A92" /><stop offset="1" stopColor="#FFD3E8" />
        </linearGradient>
        <linearGradient id={`${id}-lilac`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F3EEFF" /><stop offset=".45" stopColor="#BDA9FF" />
          <stop offset=".6" stopColor="#8C78DB" /><stop offset="1" stopColor="#F3EEFF" />
        </linearGradient>
      </defs>
      <g className="rakit-swing">
        <g fill="none">
          <path d="M60 40C44 29 38 22 38 15A10.5 10.5 0 0 1 60 12A10.5 10.5 0 0 1 82 15C82 22 76 29 60 40Z"
            stroke={`url(#${id}-pink)`} strokeWidth="6" strokeLinejoin="round" />
          <path d="M44 13C45 10 48 8.5 51 9" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </g>
        <circle className="rakit-part rakit-ring" cx="60" cy="46" r="6.5" fill="none" stroke={chrome} strokeWidth="3.4" />
        <g className="rakit-part rakit-chain" fill="none">
          <rect x="56" y="51" width="8" height="15" rx="4" stroke={chrome} strokeWidth="3" />
          <path d="M60 63V75" stroke="#A3AEC6" strokeWidth="3.6" strokeLinecap="round" />
          <rect x="56" y="72" width="8" height="13" rx="4" stroke={chrome} strokeWidth="3" />
        </g>
        <g className="rakit-part rakit-charm">
          <g transform="translate(60 102)">
            <circle cy="-17" r="4" fill="none" stroke={chrome} strokeWidth="3" />
            <path d={MOON} fill={`url(#${id}-lilac)`} stroke="#7F6FC4" strokeWidth=".8" />
            <path d={STAR} transform="translate(11 -4)" fill="#FFFFFF" stroke="#7F6FC4" strokeWidth=".8" />
          </g>
        </g>
      </g>
    </svg>
  );
}
