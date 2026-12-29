import { Vector3, type Camera } from 'three';

// CR-PHYS-01: keeps a falling assembly on screen by translating the camera, never turning or zooming it.
const FOLLOW_SECONDS = 1.2;
const SETTLE_SECONDS = 5;
const REDUCED_DELAY_SECONDS = 2;
const CLOSE_ENOUGH = 0.002;

type Controls = { readonly target: Vector3 };

export function createCameraFollow() {
  const total = new Vector3();
  let elapsed: number | undefined;
  let reduced = false;

  function move(shift: Vector3, camera: Camera, controls: Controls) {
    camera.position.add(shift);
    controls.target.add(shift);
  }

  return {
    get active() {
      return elapsed !== undefined;
    },
    begin(reducedMotion: boolean) {
      total.set(0, 0, 0);
      elapsed = undefined;
      reduced = reducedMotion;
    },
    start() {
      elapsed = 0;
    },
    cancel() {
      elapsed = undefined;
    },
    step(delta: number, centre: Vector3, camera: Camera, controls: Controls) {
      if (elapsed === undefined) return;
      const seconds = Math.min(Math.max(delta, 0), 0.1);
      elapsed += seconds;
      const shift = centre.clone().sub(controls.target);
      if (reduced) {
        if (elapsed < REDUCED_DELAY_SECONDS) return;
        elapsed = undefined;
      } else {
        // Covers about 95% of a still target in FOLLOW_SECONDS, then keeps up with a swinging one.
        shift.multiplyScalar(1 - Math.exp(-3 * seconds / FOLLOW_SECONDS));
        const arrived = controls.target.distanceTo(centre) < CLOSE_ENOUGH;
        if (elapsed > SETTLE_SECONDS || arrived && elapsed > FOLLOW_SECONDS) elapsed = undefined;
      }
      move(shift, camera, controls);
      total.add(shift);
    },
    /** Takes back everything this moved. Safe to repeat, and after the controls are gone. */
    restore(camera: Camera, controls: Controls | null) {
      elapsed = undefined;
      camera.position.sub(total);
      controls?.target.sub(total);
      total.set(0, 0, 0);
    },
  };
}
