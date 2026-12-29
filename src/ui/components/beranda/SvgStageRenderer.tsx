import { STAGE_SPIN_SPEED, stageDragDelta } from './stageCamera';
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import type { StagePartId } from '../../config/stageParts';
import { DEFAULT_CAMERA, STAGE_PARTS } from '../../config/stageParts';
import PartGlyph from '../shared/PartGlyph';
import type { StageCameraRef } from './useStageController';

const SVG_ORIGIN: Record<StagePartId, readonly [number, number]> = {
  base: [140, 56],
  chain: [140, 132],
  connector: [140, 198],
  charm: [140, 280],
};

const SVG_EXPLODE: Record<StagePartId, number> = {
  base: -24,
  chain: -8,
  connector: 14,
  charm: 36,
};

const SVG_PARALLAX: Record<StagePartId, number> = {
  base: 1.4,
  chain: 2.2,
  connector: 2.8,
  charm: 3.4,
};

interface SvgCalloutGeometry {
  readonly ax: number;
  readonly ay: number;
  readonly side: 'left' | 'right';
  readonly dx: number;
  readonly dy: number;
  readonly width: number;
}

const SVG_CALLOUTS: Record<StagePartId, SvgCalloutGeometry> = {
  base: { ax: 98, ay: 30, side: 'right', dx: 14, dy: -18, width: 140 },
  chain: { ax: 42, ay: 30, side: 'left', dx: -12, dy: -10, width: 74 },
  connector: { ax: 86, ay: 42, side: 'right', dx: 14, dy: 14, width: 104 },
  charm: { ax: 44, ay: 44, side: 'left', dx: -12, dy: 8, width: 150 },
};

function SvgCallout({
  label,
  geometry,
}: {
  readonly label: string;
  readonly geometry: SvgCalloutGeometry;
}) {
  const { ax, ay, side, dx, dy, width } = geometry;
  const pillX = side === 'right' ? ax + dx : ax + dx - width;
  const pillY = ay + dy - 11;
  const lineEndX = side === 'right' ? ax + dx - 3 : ax + dx + 3;

  return (
    <g>
      <line
        x1={ax}
        y1={ay}
        x2={lineEndX}
        y2={ay + dy}
        stroke="#B8C3D5"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      <circle cx={ax} cy={ay} r="3" fill="#25243A" stroke="#FFFFFF" strokeWidth="1.5" />
      <rect
        x={pillX}
        y={pillY}
        width={width}
        height="22"
        rx="11"
        fill="#FFFFFF"
        stroke="#B8C3D5"
      />
      <text
        x={pillX + width / 2}
        y={ay + dy + 3.5}
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="600"
        fill="#25243A"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {label}
      </text>
    </g>
  );
}

export interface SvgStageRendererProps {
  readonly callouts: Partial<Record<StagePartId, string>>;
  readonly exploded: boolean;
  readonly autoRotate: boolean;
  readonly reducedMotion: boolean;
  readonly cameraRef: StageCameraRef;
  readonly nudgeCamera: (deltaYaw: number, deltaPitch: number) => void;
  readonly spinCamera: (deltaYaw: number) => void;
}

/**
 * Fallback ilustrasi 2.5D panggung Beranda — tanpa dependensi.
 * Dipakai saat WebGL tidak tersedia / chunk three.js gagal dimuat, atau bila
 * `STAGE_RENDERER = 'svg'`.
 */
export default function SvgStageRenderer({
  callouts,
  exploded,
  autoRotate,
  reducedMotion,
  cameraRef,
  nudgeCamera,
  spinCamera,
}: SvgStageRendererProps) {
  const partRefs = useRef<Partial<Record<StagePartId, SVGGElement | null>>>({});
  const ringARef = useRef<SVGEllipseElement>(null);
  const ringBRef = useRef<SVGEllipseElement>(null);
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const paramsRef = useRef({ exploded, autoRotate, reducedMotion });
  const callbacksRef = useRef({ nudgeCamera, spinCamera });

  useEffect(() => {
    paramsRef.current = { exploded, autoRotate, reducedMotion };
  }, [exploded, autoRotate, reducedMotion]);

  useEffect(() => {
    callbacksRef.current = { nudgeCamera, spinCamera };
  }, [nudgeCamera, spinCamera]);

  useEffect(() => {
    const positions: Record<StagePartId, number> = { base: 0, chain: 0, connector: 0, charm: 0 };
    let rafId = 0;
    let lastTime = 0;

    const tick = (time: number) => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) {
        lastTime = time;
        return;
      }
      const dt = lastTime ? Math.min(0.05, (time - lastTime) / 1000) : 0.016;
      lastTime = time;
      const params = paramsRef.current;
      if (params.autoRotate && !params.reducedMotion && !dragRef.current) {
        callbacksRef.current.spinCamera(dt * STAGE_SPIN_SPEED);
      }
      const ease = params.reducedMotion ? 1 : 1 - Math.exp(-dt * 7);
      const { yaw, pitch } = cameraRef.current;
      const tiltOffset = (pitch - DEFAULT_CAMERA.pitch) * 26;

      for (const part of STAGE_PARTS) {
        const goal = params.exploded ? 1 : 0;
        positions[part.id] += (goal - positions[part.id]) * ease;
        const element = partRefs.current[part.id];
        if (!element) continue;
        const [originX, originY] = SVG_ORIGIN[part.id];
        const parallax = Math.sin(yaw) * SVG_PARALLAX[part.id];
        const offsetY = SVG_EXPLODE[part.id] * positions[part.id];
        element.setAttribute(
          'transform',
          `translate(${(originX + parallax).toFixed(2)} ${(originY + offsetY + tiltOffset).toFixed(2)})`,
        );
      }

      const yawDeg = ((yaw - DEFAULT_CAMERA.yaw) * 180) / Math.PI;
      if (ringARef.current) {
        ringARef.current.setAttribute('transform', `rotate(${(-18 + yawDeg * 0.5).toFixed(2)} 200 226)`);
      }
      if (ringBRef.current) {
        ringBRef.current.setAttribute('transform', `rotate(${(34 - yawDeg * 0.35).toFixed(2)} 200 226)`);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [cameraRef]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    const delta = stageDragDelta('svg', dx, dy);
    callbacksRef.current.nudgeCamera(delta.yaw, delta.pitch);
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (
      typeof event.currentTarget.releasePointerCapture === 'function' &&
      typeof event.currentTarget.hasPointerCapture === 'function' &&
      event.currentTarget.hasPointerCapture(event.pointerId)
    ) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div
      className="absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd}
    >
      <div className="hero-capsule-viewport">
        <svg
          viewBox="0 0 400 460"
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full"
          aria-hidden="true"
        >
          <g fill="none">
            <ellipse
              ref={ringARef}
              cx="200"
              cy="226"
              rx="158"
              ry="56"
              transform="rotate(-18 200 226)"
              stroke="#B8C3D5"
              strokeWidth="1.2"
              strokeDasharray="3 7"
              opacity="0.75"
            />
            <ellipse
              ref={ringBRef}
              cx="200"
              cy="226"
              rx="132"
              ry="46"
              transform="rotate(34 200 226)"
              stroke="#BDA9FF"
              strokeWidth="1.2"
              strokeDasharray="3 7"
              opacity="0.7"
            />
          </g>

          {STAGE_PARTS.map((part) => {
            const label = callouts[part.id];
            if (!label) return null;
            const [originX, originY] = SVG_ORIGIN[part.id];
            return (
              <g
                key={part.id}
                ref={(element) => {
                  partRefs.current[part.id] = element;
                }}
                transform={`translate(${originX} ${originY})`}
              >
                <PartGlyph kind={part.kind} x={0} y={0} width={120} height={120} />
                <SvgCallout label={label} geometry={SVG_CALLOUTS[part.id]} />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
