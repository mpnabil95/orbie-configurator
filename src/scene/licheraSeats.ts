import { Quaternion, Vector3 } from 'three';
import type { Product } from '../domain/controlledData';
import { LARGE_RING } from '../domain/semanticGraph';

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const radians = Math.PI / 180;
export type LetterSeat = readonly [angle: number, pitch: number, yaw: number, roll: number];

// These seats keep the aperture on the wire while clearing the adjacent links.
// Finish selection never participates in a seat because all designs use the same mould.
export function chainLetterSeat(host: string, port: string, ringId: string, product: Product): LetterSeat | undefined {
  const shortBody = product.dimensionsMm.height < 43;
  const wide = product.dimensionsMm.width > 50;
  const pinX = product.anchors[0].position[0];
  if (host === 'chain-02-plastic-oval') {
    const left = port.endsWith('-left');
    const profile = Number(port.slice(5, 7));
    if (profile === 1) return left ? [0,-8,pinX > 0 ? 30 : -30,-8] : [0,8,-15,0];
    if (profile === 2) return left ? [0,0,-30,-8] : [0,8,0,0];
    if (profile === 3) {
      if (!left) return shortBody || pinX < -.15 && !wide ? [10,8,-30,8] : [0,0,15,8];
      if (shortBody || pinX < -.15 && !wide) return [0,-8,shortBody ? -30 : -33,-8];
      return [0,0,wide ? 15 : 0,-8];
    }
    if (ringId !== LARGE_RING) {
      if (!left) return [30,8,-15,-8];
      return pinX > .08 || pinX < -.12 && pinX > -.15 ? [0,-8,-36,8] : [0,-12,-30,0];
    }
    return left ? [0,0,-30,shortBody ? 8 : 0] : [0,0,-30,-8];
  }
  const slot = Number(port.slice(5));
  const long = host.endsWith('70mm');
  const short = host.endsWith('4link');
  if (long && slot === 19 && ringId !== LARGE_RING) return pinX === -.125
    ? [20,8,33,8] : [30,8,30,8];
  if (!long && !short && slot === 14 && ringId !== LARGE_RING) return [0,-8,-15,8];
  if (!slot || ringId !== LARGE_RING || slot === (long ? 19 : short ? 4 : 14)) return undefined;
  if (long && slot === 2 && shortBody) return [-20,-8,30,0];
  if (long && slot === 2 && pinX < -.15 && !wide) return [10,-8,-33,8];
  if (long && slot === 2) return [0,-12,-30,0];
  if (slot % 2 === 0) return [0,-8,0,0];
  if (short && slot === 3 || !long && !short && slot === 13) return shortBody ? [0,8,36,0] : [0,0,36,-8];
  return [0,8,30,!short && (!long || slot === 17) ? -8 : 0];
}

export function chainBridgeAdjustment(host: string, port: string, ringId: string, letter: Product) {
  if (host === 'chain-01-metal-extender-50mm' && port === 'link-14' && ringId !== LARGE_RING) {
    return { spin: 0, y: -.006, z: 0 };
  }
  if (host !== 'chain-01-metal-extender-70mm') return;
  if (port === 'link-19' && ringId !== LARGE_RING) return { spin: 30, y: 0, z: -.006 };
  if (port === 'link-02' && ringId === LARGE_RING && letter.dimensionsMm.height < 43) {
    return { spin: -30, y: -.006, z: 0 };
  }
}

export function siblingLetterSeat(product: Product, ringId: string, direction: number): LetterSeat {
  const shortBody = product.dimensionsMm.height < 43;
  const wide = product.dimensionsMm.width > 50;
  const pinX = product.anchors[0].position[0];
  if (ringId === LARGE_RING) {
    if (direction > 0 && wide) return [20,-12,0,0];
    if (direction > 0 && pinX === -.125) return [0,-8,15,8];
    return [0,0,30,0];
  }
  if (direction > 0 && wide) return [30,-8,0,0];
  if (shortBody || direction > 0 && pinX < -.12 && !wide) return [10 * direction,-8 * direction,15,0];
  return [0, direction < 0 && pinX < -.15 && !wide ? 12 : -8 * direction,30,0];
}

/** The short chain has two 6 mm rings threaded through the final link. */
export function seatShortChainOutlet(position: Vector3, rotation: Quaternion) {
  position.y += .015;
  rotation.premultiply(new Quaternion().setFromAxisAngle(Y, -30 * radians))
    .premultiply(new Quaternion().setFromAxisAngle(X, 55 * radians));
}

/** Use the connector wire centreline and keep the letter's open eye transverse to the wire. */
export function seatLicheraBail(
  ringId: string, frame: Quaternion, position: Vector3, orientation: Quaternion, ringCenter: Vector3,
  angleDegrees: number, calibrated?: LetterSeat,
) {
  const radius = ringId === LARGE_RING ? .0455 : .026;
  const bearing = (calibrated?.[0] ?? angleDegrees) * radians;
  position.copy(new Vector3(Math.sin(bearing) * radius, -Math.cos(bearing) * radius, 0)
    .applyQuaternion(frame).add(ringCenter));
  const normal = Z.clone().applyQuaternion(frame);
  const projected = Math.atan2(-normal.z, normal.x);
  const yaw = ((projected + 2.5 * Math.PI) % Math.PI) - .5 * Math.PI;
  const angle = calibrated ? calibrated[2] * radians : Math.max(-.62, Math.min(.62, yaw));
  orientation.setFromAxisAngle(X, (calibrated?.[1] ?? 0) * radians)
    .multiply(new Quaternion().setFromAxisAngle(Z, (calibrated?.[3] ?? 0) * radians))
    .multiply(new Quaternion().setFromAxisAngle(Y, angle));
}
