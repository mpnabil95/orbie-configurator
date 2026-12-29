import type { SVGProps } from 'react';

/**
 * Crisp minimal 16px line icons for the Studio 3D workspace.
 * Every glyph inherits `currentColor`, stays decorative for assistive tech,
 * and scales with the surrounding font/box size.
 */
export type StudioIconProps = SVGProps<SVGSVGElement>;

const BASE = {
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: 'false',
} as const;

function Icon({ className = 'h-4 w-4', children, ...rest }: StudioIconProps) {
  return <svg {...BASE} className={className} {...rest}>{children}</svg>;
}

export function UndoIcon(props: StudioIconProps) {
  return <Icon {...props}>
    <path d="M5.5 3.5 2.5 6.5l3 3" />
    <path d="M2.5 6.5h7a4 4 0 0 1 0 8H7.5" />
  </Icon>;
}

export function RedoIcon(props: StudioIconProps) {
  return <Icon {...props}>
    <path d="M10.5 3.5l3 3-3 3" />
    <path d="M13.5 6.5h-7a4 4 0 0 0 0 8h2" />
  </Icon>;
}

/** Half-filled disc: the canvas background / contrast control. */
export function BackgroundIcon(props: StudioIconProps) {
  return <Icon {...props}>
    <circle cx="8" cy="8" r="5.5" />
    <path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" stroke="none" />
  </Icon>;
}

export function CaptureIcon(props: StudioIconProps) {
  return <Icon {...props}>
    <path d="M2 5.5h2.5l1-1.5h5l1 1.5H14v7H2z" />
    <circle cx="8" cy="9" r="2" />
  </Icon>;
}

export function FullscreenIcon(props: StudioIconProps) {
  return <Icon {...props}>
    <path d="M2.5 6V2.5H6" />
    <path d="M10 2.5h3.5V6" />
    <path d="M13.5 10v3.5H10" />
    <path d="M6 13.5H2.5V10" />
  </Icon>;
}

export function OrbitIcon(props: StudioIconProps) {
  return <Icon {...props}>
    <circle cx="8" cy="8" r="1.8" />
    <ellipse cx="8" cy="8" rx="6" ry="2.6" transform="rotate(-25 8 8)" />
  </Icon>;
}

export function PanIcon(props: StudioIconProps) {
  return <Icon {...props}>
    <path d="M8 2v12M2 8h12" />
    <path d="M6 4l2-2 2 2M6 12l2 2 2-2M4 6 2 8l2 2M12 6l2 2-2 2" />
  </Icon>;
}

export function ResetViewIcon(props: StudioIconProps) {
  return <Icon {...props}>
    <path d="M13 8a5 5 0 1 1-1.6-3.7" />
    <path d="M13.2 2.5v2.8h-2.8" />
  </Icon>;
}

/** Atom-like orbit mark for the view-only Physics Mode toggle. */
export function PhysicsIcon(props: StudioIconProps) {
  return <Icon {...props}>
    <circle cx="8" cy="8" r="1.6" />
    <ellipse cx="8" cy="8" rx="6.2" ry="2.6" transform="rotate(35 8 8)" />
    <ellipse cx="8" cy="8" rx="6.2" ry="2.6" transform="rotate(-35 8 8)" />
  </Icon>;
}

/** Solid snap dot inside a dashed ring, echoing the 3D attachment points. */
export function SnapDotsIcon(props: StudioIconProps) {
  return <Icon {...props}>
    <circle cx="8" cy="8" r="5.5" strokeDasharray="2 2" />
    <circle cx="8" cy="8" r="2.2" fill="currentColor" stroke="none" />
  </Icon>;
}

export function TrashIcon(props: StudioIconProps) {
  return <Icon {...props}>
    <path d="M3 4.5h10" />
    <path d="M6.5 4.5V3h3v1.5" />
    <path d="M4.5 4.5l.7 8h5.6l.7-8" />
    <path d="M6.8 7v3.5M9.2 7v3.5" />
  </Icon>;
}

export function PencilIcon(props: StudioIconProps) {
  return <Icon {...props}>
    <path d="M11.5 2.5l2 2-8 8L3 13l.5-2.5z" />
    <path d="M10 4l2 2" />
  </Icon>;
}

/** Receipt with lines: the order / copy-summary action. */
export function OrderIcon(props: StudioIconProps) {
  return <Icon {...props}>
    <path d="M4 2.5h8v11l-2-1.2-2 1.2-2-1.2-2 1.2z" />
    <path d="M6 6h4M6 8.5h4" />
  </Icon>;
}
