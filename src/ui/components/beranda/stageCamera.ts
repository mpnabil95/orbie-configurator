import { CAMERA_LIMITS } from '../../config/stageParts';

export const STAGE_SPIN_SPEED = 0.35;

export interface StageCamera {
  yaw: number;
  pitch: number;
}

const DRAG_RATES = {
  glb: { yaw: 0.009, pitch: 0.006 },
  svg: { yaw: 0.01, pitch: 0.007 },
} as const;

export function stageDragDelta(renderer: keyof typeof DRAG_RATES, deltaX: number, deltaY: number) {
  const rates = DRAG_RATES[renderer];
  // Screen Y grows downward. A drag up lowers the orbit camera so the
  // model tilts upward, matching the grab direction in OrbitControls.
  return { yaw: -deltaX * rates.yaw, pitch: deltaY * rates.pitch };
}

export function nudgeStageCamera(camera: StageCamera, deltaYaw: number, deltaPitch: number) {
  camera.yaw += deltaYaw;
  camera.pitch = Math.min(
    CAMERA_LIMITS.pitchMax,
    Math.max(CAMERA_LIMITS.pitchMin, camera.pitch + deltaPitch),
  );
}
