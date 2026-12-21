import { CONTROLLED_IDENTITIES, type CatalogProjection, type ControlledIdentities } from '../domain/controlledData';
import type { SemanticDesignState } from '../domain/semanticState';
import { validateSemanticDesign } from '../domain/semanticGraph';

type Vec3 = readonly [number, number, number];
type Quat = readonly [number, number, number, number];
export type WorldTransform = Readonly<{ position: Vec3; rotation: Quat }>;
type Diagnostic = Readonly<{ code: string; path: string; message: string }>;
export type TransformResult =
  | { readonly ok: true; readonly byInstanceId: ReadonlyMap<string, WorldTransform> }
  | { readonly ok: false; readonly diagnostics: readonly Diagnostic[] };

function unit(q: readonly number[]): Quat | undefined {
  if (!Array.isArray(q) || q.length !== 4 || !q.every(Number.isFinite)) return;
  const n = Math.hypot(...q);
  if (!Number.isFinite(n) || Math.abs(n - 1) > 1e-6) return;
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}

function multiply([x,y,z,w]: Quat, [a,b,c,d]: Quat): Quat {
  return [
    w*a + x*d + y*c - z*b,
    w*b - x*c + y*d + z*a,
    w*c + x*b - y*a + z*d,
    w*d - x*a - y*b - z*c,
  ];
}

function inverse([x,y,z,w]: Quat): Quat {
  return [-x,-y,-z,w];
}

function rotate(q: Quat, [x,y,z]: readonly number[]): Vec3 {
  const [a,b,c] = multiply(multiply(q, [x,y,z,0]), inverse(q));
  return [a,b,c];
}

function pose(position: Vec3, rotation: Quat): WorldTransform {
  return Object.freeze({ position: Object.freeze(position), rotation: Object.freeze(rotation) });
}

// A frozen Map still exposes set/delete. Publish only its read operations.
export function snapshot(data: Map<string, WorldTransform>): ReadonlyMap<string, WorldTransform> {
  const view: ReadonlyMap<string, WorldTransform> = {
    size: data.size,
    get: data.get.bind(data),
    has: data.has.bind(data),
    keys: data.keys.bind(data),
    values: data.values.bind(data),
    entries: data.entries.bind(data),
    [Symbol.iterator]: data[Symbol.iterator].bind(data),
    forEach(callback, receiver) {
      data.forEach((value, key) => callback.call(receiver, value, key, view));
    },
  };
  return Object.freeze(view);
}

function fail(code: string, path: string, message: string): TransformResult {
  return { ok: false, diagnostics: [{ code, path, message }] };
}

export function resolveTransforms(state: SemanticDesignState, catalog: CatalogProjection): TransformResult {
  const validation = validateSemanticDesign(state, catalog);
  if (!validation.ok) {
    return { ok: false, diagnostics: validation.errors.map(e => ({ ...e, path: e.path ?? 'state' })) };
  }
  for (const key of Object.keys(CONTROLLED_IDENTITIES) as (keyof ControlledIdentities)[]) {
    if (state[key] !== catalog.identities[key]) return fail('IDENTITY_MISMATCH', key, 'Catalog mismatch');
  }

  const products = new Map(state.instances.map(i => [i.id, catalog.productById[i.productId]]));
  const poses = new Map<string, WorldTransform>();
  poses.set('instance-base', pose([0,0,0], [0,0,0,1]));
  // Map iteration visits appended children after their parents.
  for (const [id, parent] of poses) {
    const children = state.attachments.filter(a => a.parentInstance === id)
      .sort((a,b) => a.childInstance < b.childInstance ? -1 : 1);
    for (const edge of children) {
      const child = edge.childInstance;
      const a = products.get(id)?.anchors.find(anchor => anchor.id === edge.parentAnchor);
      const b = products.get(child)?.anchors.find(anchor => anchor.id === edge.childAnchor);
      if (!a || !b || poses.has(child)) return fail('INVALID_EDGE', child, 'Unresolved or repeated endpoint');
      if (![a.position,b.position].every(v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite))) {
        return fail('INVALID_POSITION', child, 'Expected finite XYZ coordinates');
      }
      const qa = unit(a.rotation);
      const qb = unit(b.rotation);
      const offset = unit(edge.rotationOffset);
      if (!qa || !qb || !offset) return fail('INVALID_QUATERNION', child, 'Expected unit quaternion');
      const rotation = unit(multiply(multiply(multiply(parent.rotation, qa), inverse(qb)), offset));
      if (!rotation) return fail('INVALID_QUATERNION', child, 'Invalid composition');
      const p = rotate(parent.rotation, a.position);
      const c = rotate(rotation, b.position);
      const [x,y,z] = parent.position;
      const position: Vec3 = [x+p[0]-c[0], y+p[1]-c[1], z+p[2]-c[2]];
      if (!position.every(Number.isFinite)) return fail('INVALID_POSITION', child, 'Invalid world position');
      poses.set(child, pose(position, rotation));
    }
  }
  if (poses.size !== state.instances.length) return fail('INCOMPLETE_GRAPH', 'instances', 'Unreachable instance');
  return { ok: true, byInstanceId: snapshot(poses) };
}
