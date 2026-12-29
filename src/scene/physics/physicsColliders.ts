import { Box3, Matrix4, Mesh, Quaternion, Vector3, type Object3D } from 'three';
import type { Product } from '../../domain/controlledData';
import { isJumpRing } from '../../domain/semanticGraph';
import { PHYSICS_SCALE } from './physicsConfig';

type Vec3 = readonly [number, number, number];

/** Primitive shapes in the body's local frame, in physics units. */
export type ColliderSpec =
  | { readonly shape: 'capsule'; readonly halfHeight: number; readonly radius: number;
      readonly position: Vec3; readonly rotation: readonly [number, number, number, number] }
  | { readonly shape: 'roundCuboid'; readonly halfExtents: Vec3; readonly radius: number; readonly position: Vec3 }
  | { readonly shape: 'hull'; readonly points: Float32Array };

const MILLIMETRE = PHYSICS_SCALE * .01;

/** Mesh vertices in the group's own frame. Pins, particles, outlines and pick proxies are skipped. */
export function collectPoints(group: Object3D): Vector3[] {
  group.updateWorldMatrix(true, true);
  const inverse = new Matrix4().copy(group.matrixWorld).invert();
  const local = new Matrix4();
  const points: Vector3[] = [];
  group.traverse(mesh => {
    if (!(mesh instanceof Mesh) || mesh.name === 'top_eye_pin' || mesh.userData.isLicheraInclusion ||
        mesh.userData.isPickProxy || mesh.userData.isHighlight) return;
    local.multiplyMatrices(inverse, mesh.matrixWorld);
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) points.push(new Vector3().fromBufferAttribute(position, i).applyMatrix4(local));
  });
  return points;
}

// The six axes, twelve edge diagonals and eight corner diagonals of a cube.
const directions = [-1, 0, 1].flatMap(x => [-1, 0, 1].flatMap(y => [-1, 0, 1].map(z => new Vector3(x, y, z))))
  .filter(direction => direction.lengthSq() > 0).map(direction => direction.normalize());

function extremePoints(points: readonly Vector3[]) {
  const found = new Set<Vector3>();
  for (const direction of directions) {
    let best = points[0];
    for (const point of points) if (point.dot(direction) > best.dot(direction)) best = point;
    found.add(best);
  }
  return [...found];
}

/** Capsules around the wire, so the hole stays open for whatever hangs through it. */
function ringColliders(product: Product): ColliderSpec[] {
  const { outerDiameter, innerDiameter, wireThickness, thickness } = product.dimensionsMm;
  const radius = (wireThickness ?? thickness ?? (outerDiameter - innerDiameter) / 2) / 2 * MILLIMETRE;
  const centre = outerDiameter / 2 * MILLIMETRE - radius;
  const segments = outerDiameter >= 30 ? 12 : outerDiameter >= 10 ? 10 : 8;
  const point = (index: number) => {
    const angle = index / segments * 2 * Math.PI;
    return new Vector3(Math.cos(angle) * centre, Math.sin(angle) * centre, 0);
  };
  return Array.from({ length: segments }, (_, index) => {
    const start = point(index);
    const edge = point(index + 1).sub(start);
    return {
      shape: 'capsule' as const, halfHeight: edge.length() / 2, radius,
      rotation: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), edge.clone().normalize()).toArray(),
      position: start.addScaledVector(edge, .5).toArray(),
    };
  });
}

export function buildColliders(product: Product, points: readonly Vector3[]): ColliderSpec[] {
  if (isJumpRing(product.id) || product.id === 'connector-03-split-ring') return ringColliders(product);
  if (!points.length) throw new Error('No geometry for ' + product.id);
  const scaled = points.map(point => point.clone().multiplyScalar(PHYSICS_SCALE));
  if (product.role === 'charm') {
    const hull = extremePoints(scaled);
    if (hull.length >= 4) return [{ shape: 'hull', points: new Float32Array(hull.flatMap(point => point.toArray())) }];
  }
  const box = new Box3().setFromPoints(scaled);
  const half = box.getSize(new Vector3()).multiplyScalar(.5);
  const radius = Math.min(half.x, half.y, half.z) * .5;
  return [{
    shape: 'roundCuboid', radius,
    halfExtents: [half.x - radius, half.y - radius, half.z - radius],
    position: box.getCenter(new Vector3()).toArray(),
  }];
}
