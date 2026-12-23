import { STAR_PATH } from './icons';

const CRESCENT =
  'M58.93 26.12A36 36 0 1 0 88.39 77.7A30 30 0 1 1 58.93 26.12Z';
const ORBIT_BACK = 'M6 60A54 15 0 0 1 114 60';
const ORBIT_FRONT = 'M6 60A54 15 0 0 0 114 60';
const ORBIT_TILT = 'rotate(-20 60 60)';

/** Emblem bulan sabit iridescent + orbit krom. Dekoratif; dirender sekali per halaman. */
export default function MoonOrbitEmblem({ className = '' }: { readonly className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true" focusable="false" fill="none">
      <defs>
        <linearGradient id="saved-moon-fill" x1="30" y1="28" x2="78" y2="98" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#E8EEFF" />
          <stop offset="0.24" stopColor="#C4B5FD" />
          <stop offset="0.44" stopColor="#CFF3FA" />
          <stop offset="0.62" stopColor="#F9A8D4" />
          <stop offset="0.82" stopColor="#A5A4FB" />
          <stop offset="1" stopColor="#818CF8" />
        </linearGradient>
        <linearGradient id="saved-moon-edge" x1="24" y1="30" x2="86" y2="92" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#9C95D8" />
          <stop offset="0.5" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#6D70CF" />
        </linearGradient>
        <radialGradient id="saved-moon-shade" cx="70" cy="54" r="40" gradientUnits="userSpaceOnUse">
          <stop offset="0.74" stopColor="#5B55B8" stopOpacity="0.5" />
          <stop offset="0.86" stopColor="#8B7FE0" stopOpacity="0.12" />
          <stop offset="1" stopColor="#8B7FE0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="saved-pearl" cx="70" cy="44" r="19" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.3" stopColor="#D5F1FA" />
          <stop offset="0.58" stopColor="#C4B5FD" />
          <stop offset="0.82" stopColor="#F9A8D4" />
          <stop offset="1" stopColor="#818CF8" />
        </radialGradient>
        <linearGradient id="saved-orbit" x1="6" y1="60" x2="114" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8E8BC4" />
          <stop offset="0.2" stopColor="#F1F3FF" />
          <stop offset="0.42" stopColor="#A79BE6" />
          <stop offset="0.62" stopColor="#E8EEFF" />
          <stop offset="0.82" stopColor="#F3B6DA" />
          <stop offset="1" stopColor="#7F83CE" />
        </linearGradient>
      </defs>

      {/* Separuh orbit di belakang bulan */}
      <g transform={ORBIT_TILT} strokeLinecap="round">
        <path d={ORBIT_BACK} stroke="#8582BD" strokeWidth="3.4" />
        <path d={ORBIT_BACK} stroke="url(#saved-orbit)" strokeWidth="2.2" />
      </g>

      {/* Bulan sabit: isi iridescent, bayangan sisi dalam, tepi krom, kilau */}
      <path d={CRESCENT} fill="url(#saved-moon-fill)" />
      <path d={CRESCENT} fill="url(#saved-moon-shade)" />
      <path d={CRESCENT} stroke="url(#saved-moon-edge)" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M27.5 50C24.5 60 26 71 32 79" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" opacity="0.85" />
      <path d="M37 84.5C39.5 86.6 42 88.2 44.8 89.4" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
      <path d="M36.5 45C33 54 33.6 65 39 73.5" stroke="#CFF3FA" strokeWidth="1.6" strokeLinecap="round" opacity="0.75" />

      {/* Bola mutiara */}
      <circle cx="75" cy="50" r="13" fill="url(#saved-pearl)" stroke="#8D86D3" strokeWidth="0.9" />
      <ellipse cx="70" cy="44" rx="4" ry="2.5" fill="#FFFFFF" transform="rotate(-35 70 44)" />
      <path d="M69 59.5C74 62 80 60.6 83.4 56.6" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />

      {/* Separuh orbit di depan bulan */}
      <g transform={ORBIT_TILT} strokeLinecap="round">
        <path d={ORBIT_FRONT} stroke="#7E7BB8" strokeWidth="4.2" />
        <path d={ORBIT_FRONT} stroke="url(#saved-orbit)" strokeWidth="2.9" />
        <path d="M24 71.2C34 73.6 45 74.8 56 75" stroke="#FFFFFF" strokeWidth="1.1" />
        <circle cx="93" cy="71.7" r="1.9" fill="#FFFFFF" />
      </g>

      <g stroke="#8E86CC" strokeWidth="1.2" strokeLinejoin="round">
        <path d={STAR_PATH} fill="#E9D5FF" transform="translate(85 9) scale(0.82)" />
        <path d={STAR_PATH} fill="#E8EEFF" transform="translate(6 38) scale(0.44)" />
        <path d={STAR_PATH} fill="#FBCFE8" transform="translate(99 84) scale(0.5)" />
      </g>
    </svg>
  );
}
