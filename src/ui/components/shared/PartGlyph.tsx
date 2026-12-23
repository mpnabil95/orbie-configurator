import { useId, type JSX } from 'react';
import type { ProductRole } from '../../../domain/controlledData';

interface ShapeProps {
  readonly chrome: string;
}

function BaseShape({ chrome }: ShapeProps) {
  const heart =
    'M60 100 C 34 80, 18 60, 18 42 C 18 27, 30 17, 43 17 C 51 17, 57 23, 60 31 C 63 23, 69 17, 77 17 C 90 17, 102 27, 102 42 C 102 60, 86 80, 60 100 Z';
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={heart} stroke={`url(#${chrome})`} strokeWidth="11" />
      <path
        d={heart}
        stroke="#FFFFFF"
        strokeOpacity="0.6"
        strokeWidth="2.5"
        transform="translate(60 58) scale(0.86) translate(-60 -58)"
      />
      <circle cx="18" cy="44" r="5" fill="#FFFFFF" stroke="#5263FF" strokeWidth="2" />
      <circle cx="102" cy="44" r="5" fill="#FFFFFF" stroke="#5263FF" strokeWidth="2" />
    </g>
  );
}

function ChainShape({ chrome }: ShapeProps) {
  const ys = [20, 40, 60, 80, 100];
  return (
    <g fill="none" strokeLinecap="round">
      {ys.map((y, index) =>
        index % 2 === 0 ? (
          <ellipse
            key={y}
            cx="60"
            cy={y}
            rx="12"
            ry="19"
            stroke={`url(#${chrome})`}
            strokeWidth="6.5"
          />
        ) : (
          <g key={y} transform={`rotate(72 60 ${y})`}>
            <ellipse
              cx="60"
              cy={y}
              rx="19"
              ry="9.5"
              stroke={`url(#${chrome})`}
              strokeWidth="6"
            />
          </g>
        ),
      )}
    </g>
  );
}

function ConnectorShape({ chrome }: ShapeProps) {
  return (
    <g fill="none" strokeLinecap="round">
      <path d="M80 37 A30 30 0 1 1 54 30.6" stroke={`url(#${chrome})`} strokeWidth="10" />
      <path
        d="M74 46 A20 20 0 1 1 56 43"
        stroke="#FFFFFF"
        strokeOpacity="0.65"
        strokeWidth="2"
      />
    </g>
  );
}

function CharmShape({ chrome }: ShapeProps) {
  return (
    <g>
      <path
        d="M76 16 C 42 22, 24 54, 38 84 C 50 104, 80 110, 98 88 C 74 94, 52 78, 52 54 C 53 38, 62 25, 76 16 Z"
        fill={`url(#${chrome})`}
        stroke="#5263FF"
        strokeOpacity="0.35"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M70 24 C 48 33, 37 54, 42 74"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.75"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path d="M94 18 L97 26 L105 29 L97 32 L94 40 L91 32 L83 29 L91 26 Z" fill="#FF72B6" />
      <path
        d="M32 30 L33.6 34.4 L38 36 L33.6 37.6 L32 42 L30.4 37.6 L26 36 L30.4 34.4 Z"
        fill="#83E7F2"
      />
    </g>
  );
}

const SHAPES: Record<ProductRole, (props: ShapeProps) => JSX.Element> = {
  base: BaseShape,
  chain: ChainShape,
  connector: ConnectorShape,
  charm: CharmShape,
};

export interface PartGlyphProps {
  readonly kind?: ProductRole;
  readonly className?: string;
  readonly x?: number | string;
  readonly y?: number | string;
  readonly width?: number | string;
  readonly height?: number | string;
}

export default function PartGlyph({
  kind = 'charm',
  className = '',
  x,
  y,
  width,
  height,
}: PartGlyphProps) {
  const uid = useId().replace(/:/g, '');
  const chrome = `orbie-chrome-${uid}`;
  const Shape = SHAPES[kind];

  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      x={x}
      y={y}
      width={width}
      height={height}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={chrome} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.25" stopColor="#B8C3D5" />
          <stop offset="0.5" stopColor="#F6F7FC" />
          <stop offset="0.7" stopColor="#5263FF" />
          <stop offset="0.86" stopColor="#BDA9FF" />
          <stop offset="1" stopColor="#FFFFFF" />
        </linearGradient>
      </defs>
      <Shape chrome={chrome} />
    </svg>
  );
}
