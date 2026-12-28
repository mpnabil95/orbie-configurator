import { Quaternion, Vector3 } from 'three';
import type { CatalogProjection, Product } from '../../domain/controlledData';
import type { SemanticDesignState } from '../../domain/semanticState';
import { LARGE_RING, SMALL_RING } from '../../domain/semanticGraph';
import type { WorldTransform } from '../resolveTransforms';
import { PHYSICS_CONFIG, PHYSICS_SCALE } from './physicsConfig';

type Vec3 = readonly [number, number, number];
type Quat = readonly [number, number, number, number];

/** One rigid body: a whole instance, or a single link of a chain. Physics units. */
export interface BodySpec {
  readonly key: string;
  readonly instanceId: string;
  readonly linkId?: string;
  readonly productId: string;
  readonly kinematic: boolean;
  readonly position: Vec3;
  readonly rotation: Quat;
  readonly mass: number;
  readonly angularDamping: number;
}

/** A spherical joint. Anchors are in each body's local frame, in physics units. */
export interface JointSpec {
  readonly parentKey: string;
  readonly childKey: string;
  readonly parentAnchor: Vec3;
  readonly childAnchor: Vec3;
  /** Child rotation relative to the parent in the edit pose. */
  readonly restRotation: Quat;
}

export interface Topology {
  readonly bodies: readonly BodySpec[];
  readonly joints: readonly JointSpec[];
  /** Pairs within two joints of each other never collide. */
  readonly ignoredPairs: ReadonlySet<string>;
}

export function pairKey(a: string, b: string) {
  return a < b ? a + '|' + b : b + '|' + a;
}

function massAndDamping(product: Product) {
  const { mass, angularDamping } = PHYSICS_CONFIG;
  if (product.role === 'base') return { mass: mass.base, angularDamping: angularDamping.base };
  if (product.role === 'chain') {
    return { mass: product.id === 'chain-02-plastic-oval' ? mass.plasticLink : mass.metalLink, angularDamping: angularDamping.link };
  }
  if (product.role === 'connector') {
    const value = product.id === SMALL_RING ? mass.smallRing : product.id === LARGE_RING ? mass.largeRing
      : product.id === 'connector-03-split-ring' ? mass.splitRing : mass.figureEight;
    return { mass: value, angularDamping: angularDamping.connector };
  }
  const height = product.dimensionsMm.height;
  const value = product.series ? mass.resin : height >= 30 ? mass.largeCharm : height >= 18 ? mass.mediumCharm : mass.smallCharm;
  return { mass: value, angularDamping: angularDamping.charm };
}

type Frame = { key: string; position: Vector3; rotation: Quaternion };

export function buildTopology(state: SemanticDesignState, catalog: CatalogProjection,
  poses: ReadonlyMap<string, WorldTransform>): Topology {
  const bodies: BodySpec[] = [];
  const joints: JointSpec[] = [];
  const frames = new Map<string, Frame[]>();
  const products = new Map(state.instances.map(i => [i.id, catalog.productById[i.productId]]));
  const pose = (id: string) => {
    const value = poses.get(id);
    if (!value) throw new Error('Missing pose for ' + id);
    return { position: new Vector3().fromArray(value.position), rotation: new Quaternion().fromArray(value.rotation) };
  };
  const toLocal = (frame: Frame, point: Vector3): Vec3 => point.clone().sub(frame.position)
    .applyQuaternion(frame.rotation.clone().invert()).multiplyScalar(PHYSICS_SCALE).toArray();
  function join(parent: Frame, child: Frame, pivot: Vector3) {
    joints.push({
      parentKey: parent.key, childKey: child.key,
      parentAnchor: toLocal(parent, pivot), childAnchor: toLocal(child, pivot),
      restRotation: parent.rotation.clone().invert().multiply(child.rotation).normalize().toArray(),
    });
  }

  for (const { id, productId } of state.instances) {
    const product = products.get(id)!;
    const { position, rotation } = pose(id);
    const chain = product.chainLinks;
    const count = chain?.links.length ?? 1;
    const list = Array.from({ length: count }, (_, index): Frame => {
      if (!chain) return { key: id, position, rotation };
      // Mirrors assembleChain: links are centred, spaced by pitch, every second one turned.
      const offset = new Vector3(0, ((count - 1) / 2 - index) * chain.pitch, 0);
      const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0),
        index % 2 ? chain.evenLinkYawDegrees * Math.PI / 180 : 0);
      return {
        key: id + '/' + chain.links[index].id,
        position: offset.applyQuaternion(rotation).add(position),
        rotation: rotation.clone().multiply(turn),
      };
    });
    frames.set(id, list);
    list.forEach((frame, index) => bodies.push({
      key: frame.key, instanceId: id, linkId: chain?.links[index].id, productId,
      kinematic: id === 'instance-base',
      position: frame.position.clone().multiplyScalar(PHYSICS_SCALE).toArray(),
      rotation: frame.rotation.toArray(),
      ...massAndDamping(product),
    }));
    for (let index = 1; index < list.length; index++) {
      join(list[index - 1], list[index], list[index - 1].position.clone().add(list[index].position).multiplyScalar(.5));
    }
  }

  for (const edge of state.attachments) {
    const parent = products.get(edge.parentInstance)!;
    const parentFrames = frames.get(edge.parentInstance)!;
    let index = 0;
    if (parent.chainLinks) {
      index = edge.parentAnchor === 'bottom-end' ? parentFrames.length - 1
        : parent.chainLinks.links.findIndex(link => link.slotAnchorIds.includes(edge.parentAnchor));
      if (index < 0) throw new Error('Missing link for ' + edge.parentAnchor);
    }
    const input = products.get(edge.childInstance)!.anchors.find(a => a.id === edge.childAnchor)!;
    const child = pose(edge.childInstance);
    // The presentation pose seats the child's input anchor on the contact point.
    const pivot = new Vector3().fromArray(input.position).applyQuaternion(child.rotation).add(child.position);
    join(parentFrames[index], frames.get(edge.childInstance)![0], pivot);
  }

  const neighbours = new Map<string, string[]>(bodies.map(body => [body.key, []]));
  for (const { parentKey, childKey } of joints) {
    neighbours.get(parentKey)!.push(childKey);
    neighbours.get(childKey)!.push(parentKey);
  }
  const ignoredPairs = new Set<string>();
  for (const [key, near] of neighbours) {
    for (const first of near) {
      ignoredPairs.add(pairKey(key, first));
      for (const second of neighbours.get(first)!) if (second !== key) ignoredPairs.add(pairKey(key, second));
    }
  }
  return { bodies, joints, ignoredPairs };
}
