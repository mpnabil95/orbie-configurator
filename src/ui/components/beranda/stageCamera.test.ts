import { describe, expect, it } from 'vitest';
import { CAMERA_LIMITS, DEFAULT_CAMERA } from '../../config/stageParts';
import { nudgeStageCamera, stageDragDelta } from './stageCamera';

describe.each([
  { renderer: 'glb', yawRate: 0.009, pitchRate: 0.006 },
  { renderer: 'svg', yawRate: 0.01, pitchRate: 0.007 },
] as const)('Hero $renderer drag', ({ renderer, yawRate, pitchRate }) => {
  it('lowers the orbit camera on upward drag and raises it on downward drag', () => {
    const dragUp = stageDragDelta(renderer, 0, -20);
    const dragDown = stageDragDelta(renderer, 0, 20);
    expect(dragUp.pitch).toBeCloseTo(-20 * pitchRate);
    expect(dragDown.pitch).toBeCloseTo(20 * pitchRate);

    const camera = { yaw: DEFAULT_CAMERA.yaw, pitch: DEFAULT_CAMERA.pitch };
    nudgeStageCamera(camera, dragUp.yaw, dragUp.pitch);
    expect(Math.sin(camera.pitch)).toBeLessThan(Math.sin(DEFAULT_CAMERA.pitch));
    nudgeStageCamera(camera, dragDown.yaw, dragDown.pitch * 2);
    expect(Math.sin(camera.pitch)).toBeGreaterThan(Math.sin(DEFAULT_CAMERA.pitch));
  });

  it('preserves yaw direction and clamps pitch at both drag extremes', () => {
    const camera = { yaw: DEFAULT_CAMERA.yaw, pitch: DEFAULT_CAMERA.pitch };
    const dragUpRight = stageDragDelta(renderer, 10, -1000);
    nudgeStageCamera(camera, dragUpRight.yaw, dragUpRight.pitch);
    expect(camera.yaw).toBeCloseTo(DEFAULT_CAMERA.yaw - 10 * yawRate);
    expect(camera.pitch).toBe(CAMERA_LIMITS.pitchMin);

    const dragDownLeft = stageDragDelta(renderer, -10, 1000);
    nudgeStageCamera(camera, dragDownLeft.yaw, dragDownLeft.pitch);
    expect(camera.yaw).toBeCloseTo(DEFAULT_CAMERA.yaw);
    expect(camera.pitch).toBe(CAMERA_LIMITS.pitchMax);
  });
});
