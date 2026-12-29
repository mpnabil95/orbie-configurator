import type { ReactNode } from 'react';

/** Bintang 4-sudut berlekuk pada viewBox 24 × 24. */
export const STAR_PATH =
  'M12 0C12.7 7.6 16.4 11.3 24 12C16.4 12.7 12.7 16.4 12 24C11.3 16.4 7.6 12.7 0 12C7.6 11.3 11.3 7.6 12 0Z';

interface IconProps {
  readonly className?: string;
}

export function LineIcon({
  className = 'h-4 w-4',
  strokeWidth = 1.8,
  children,
}: IconProps & { readonly strokeWidth?: number; readonly children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** Bintang krom dekoratif: isi perak, garis ink tipis, satu sisi lebih gelap. */
export function ChromeStar({ className = '' }: IconProps) {
  return (
    <svg
      viewBox="-1 -1 26 26"
      className={`pointer-events-none absolute z-20 ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      <path d={STAR_PATH} fill="#E4E6F0" />
      <path d="M12 0C12.7 7.6 16.4 11.3 24 12H12ZM12 24C11.3 16.4 7.6 12.7 0 12H12Z" fill="#A3A6BA" />
      <path d={STAR_PATH} fill="none" stroke="#6F7189" strokeWidth="0.9" strokeLinejoin="round" />
    </svg>
  );
}

export function PreviewSparkleIcon({ className }: IconProps) {
  return (
    <LineIcon className={className} strokeWidth={1.5}>
      <path d="M12 4C12.7 9 15 11.3 20 12C15 12.7 12.7 15 12 20C11.3 15 9 12.7 4 12C9 11.3 11.3 9 12 4Z" />
      <path d="M20 2.5V6.5M18 4.5H22M4 18V21M2.5 19.5H5.5" />
    </LineIcon>
  );
}

export function OpenIcon({ className }: IconProps) {
  return (
    <LineIcon className={className}>
      <path d="M14 4H20V10M20 4L11 13M18 14V18A2 2 0 0 1 16 20H6A2 2 0 0 1 4 18V8A2 2 0 0 1 6 6H10" />
    </LineIcon>
  );
}

export function TrashIcon({ className }: IconProps) {
  return (
    <LineIcon className={className}>
      <path d="M4 7H20M9 7V4H15V7M6 7L7 20H17L18 7M10 11V16M14 11V16" />
    </LineIcon>
  );
}

export function SlotFlowIcon({ className }: IconProps) {
  return (
    <LineIcon className={className}>
      <path d="M4 8H19M15.5 4.5L19 8L15.5 11.5M20 16H5M8.5 12.5L5 16L8.5 19.5" />
    </LineIcon>
  );
}

export function ShieldIcon({ className }: IconProps) {
  return (
    <LineIcon className={className}>
      <path d="M12 3L19 6V11.5C19 16 16 19.4 12 21C8 19.4 5 16 5 11.5V6Z" />
    </LineIcon>
  );
}

export function LockIcon({ className }: IconProps) {
  return (
    <LineIcon className={className}>
      <path d="M6 11H18A1 1 0 0 1 19 12V19A1 1 0 0 1 18 20H6A1 1 0 0 1 5 19V12A1 1 0 0 1 6 11ZM8 11V8A4 4 0 0 1 16 8V11" />
    </LineIcon>
  );
}

export function ReceiptIcon({ className }: IconProps) {
  return (
    <LineIcon className={className}>
      <path d="M6 3L8 5L10 3L12 5L14 3L16 5L18 3V21L16 19L14 21L12 19L10 21L8 19L6 21ZM9 9H15M9 13H15" />
    </LineIcon>
  );
}
