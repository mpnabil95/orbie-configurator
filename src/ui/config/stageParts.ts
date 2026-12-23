export const STAGE_RENDERER = 'glb';

export const DEFAULT_CAMERA = {
  yaw: 0.42,
  pitch: 0.08,
} as const;

export const CAMERA_LIMITS = {
  pitchMin: -0.3,
  pitchMax: 0.52,
} as const;

export const GLB_CAMERA = {
  fov: 32,
  distance: 11.0,
  target: [0, -0.3, 0] as const,
  explodedDistance: 14.2,
  explodedTarget: [0, -0.35, 0] as const,
} as const;

export type StagePartId = 'base' | 'chain' | 'connector' | 'charm';

export interface StagePart {
  readonly id: StagePartId;
  readonly kind: StagePartId;
  readonly assembled: readonly [number, number, number];
  readonly exploded: readonly [number, number, number];
  readonly anchor: readonly [number, number, number];
  readonly callout: {
    readonly side: 'left' | 'right';
    readonly dx: number;
    readonly dy: number;
  };
}

export const STAGE_PARTS: readonly StagePart[] = [
  {
    id: 'base',
    kind: 'base',
    assembled: [0, 1.48, 0],
    exploded: [0, 0.55, 0],
    anchor: [0.44, 0.38, 0.12],
    callout: { side: 'right', dx: 14, dy: -24 },
  },
  {
    id: 'chain',
    kind: 'chain',
    assembled: [0, 0.2, 0],
    exploded: [0, 0.25, 0],
    anchor: [-0.17, 0.28, 0.12],
    callout: { side: 'left', dx: -12, dy: -8 },
  },
  {
    id: 'connector',
    kind: 'connector',
    assembled: [0, -0.78, 0],
    exploded: [0, -0.25, 0],
    anchor: [0.2, 0.06, 0.16],
    callout: { side: 'right', dx: 14, dy: 12 },
  },
  {
    id: 'charm',
    kind: 'charm',
    assembled: [0, -1.85, 0],
    exploded: [0, -0.65, 0],
    anchor: [-0.36, 0.34, 0.16],
    callout: { side: 'left', dx: -12, dy: 8 },
  },
];
