import { useState, type CSSProperties, type ReactNode } from 'react';
import RakitCharm from '../shared/RakitCharm';
import { PreviewSparkleIcon } from './icons';

export interface FolderCardProps {
  /** Lebar bagian datar tab (nilai CSS), sebelum bahu melengkung turun. */
  readonly tabWidth: string;
  readonly variant: 'hero' | 'slot';
  readonly className?: string;
  readonly children: ReactNode;
}

/**
 * Siluet folder-tab Y2K dengan garis tepi 1 px yang menyatu.
 *
 * Bahu tab memakai SVG berukuran tetap, bukan SVG yang diregangkan, sehingga
 * lengkungannya tidak gepeng saat lebar kartu berubah. Tab dan bahu menimpa
 * border atas bodi sebesar 1 px agar tidak ada garis pemisah di bawah tab.
 */
export default function FolderCard({
  tabWidth,
  variant,
  className = '',
  children,
}: FolderCardProps) {
  return (
    <div
      className={`folder-card folder-card--${variant} ${className}`}
      style={{ '--folder-tab': tabWidth } as CSSProperties}
    >
      <span aria-hidden="true" className="folder-card__back" />
      <span aria-hidden="true" className="folder-card__body" />
      <span aria-hidden="true" className="folder-card__tab" />
      <svg
        aria-hidden="true"
        focusable="false"
        className="folder-card__shoulder"
        width="30"
        height="19"
        viewBox="0 0 30 19"
        fill="none"
      >
        <path
          d="M0 0.5H3C8 0.5 10.5 2.5 13 6L18 13C20.5 16.5 23 18.5 28 18.5H30V19H0Z"
          fill="#FFFFFF"
        />
        <path
          d="M0 0.5H3C8 0.5 10.5 2.5 13 6L18 13C20.5 16.5 23 18.5 28 18.5H30"
          stroke="var(--folder-line)"
        />
      </svg>
      <div className="folder-card__content">{children}</div>
    </div>
  );
}

export function SlotPreview({ thumbnail, label, alt, loading = false }: {
  readonly loading?: boolean;
  readonly thumbnail: string | null;
  readonly label: string;
  readonly alt: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-dashed border-chrome-silver bg-frost-white p-2">
      {thumbnail && thumbnail !== failed
        ? <img src={thumbnail} alt={alt} className="max-h-full max-w-full object-contain" onError={() => setFailed(thumbnail)} />
        : loading ? <div className="rakit-tunda"><RakitCharm className="h-20 w-20" /></div>
        : <div className="grid place-items-center gap-2 text-center text-xs">
          <PreviewSparkleIcon className="h-8 w-8" />{label}
        </div>}
    </div>
  );
}
