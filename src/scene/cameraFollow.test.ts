import { expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { createCameraFollow } from './cameraFollow';

function setup(reducedMotion = false) {
  const camera = new PerspectiveCamera();
  camera.position.set(.2, .1, 4);
  const controls = { target: new Vector3(0, 0, 0) };
  const follow = createCameraFollow();
  follow.begin(reducedMotion);
  const run = (seconds: number, centre: Vector3) => {
    for (let frame = 0; frame < seconds * 60; frame++) follow.step(1 / 60, centre, camera, controls);
  };
  return { camera, controls, follow, run, view: () => camera.position.clone().sub(controls.target) };
}
const fallen = new Vector3(.1, -1.5, 0);

it('glides to the assembly without turning or zooming, then gives it all back', () => {
  const { camera, controls, follow, run, view } = setup();
  const before = view();
  follow.start();
  run(.2, fallen);
  expect(controls.target.y).toBeLessThan(0);
  expect(controls.target.y).toBeGreaterThan(fallen.y);
  run(5, fallen);
  expect(follow.active).toBe(false);
  expect(controls.target.distanceTo(fallen)).toBeLessThan(.003);
  expect(view().distanceTo(before)).toBeLessThan(1e-9);
  follow.restore(camera, controls);
  follow.restore(camera, controls);
  expect(controls.target.length()).toBeLessThan(1e-9);
  expect(camera.position.distanceTo(new Vector3(.2, .1, 4))).toBeLessThan(1e-9);
});

it('stops where it is when cancelled', () => {
  const { controls, follow, run } = setup();
  follow.start();
  run(.2, fallen);
  follow.cancel();
  const at = controls.target.clone();
  run(1, fallen);
  expect(controls.target.equals(at)).toBe(true);
});

it('moves once, after the fall, when motion is reduced', () => {
  const { controls, follow, run } = setup(true);
  follow.start();
  run(1.9, fallen);
  expect(controls.target.length()).toBe(0);
  run(.2, fallen);
  expect(controls.target.distanceTo(fallen)).toBeLessThan(1e-9);
  expect(follow.active).toBe(false);
});

it('still restores the camera after the controls are gone', () => {
  const { camera, follow, run } = setup();
  follow.start();
  run(.5, fallen);
  follow.restore(camera, null);
  expect(camera.position.distanceTo(new Vector3(.2, .1, 4))).toBeLessThan(1e-9);
});
