import type { ColliderDesc, RigidBody } from '@dimforge/rapier3d-compat';
import { Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import type { CatalogProjection } from '../../domain/controlledData';
import type { SemanticDesignState } from '../../domain/semanticState';
import type { WorldTransform } from '../resolveTransforms';
import { buildColliders, collectPoints, type ColliderSpec } from './physicsColliders';
import { PHYSICS_CONFIG, PHYSICS_SCALE } from './physicsConfig';
import { buildTopology, pairKey } from './physicsTopology';
import type { Rapier } from './rapierLoader';

export interface ScenePart {
  readonly id: string;
  readonly group: Object3D;
  readonly linksById?: ReadonlyMap<string, Object3D>;
}

export interface PhysicsSessionInput {
  readonly state: SemanticDesignState;
  readonly catalog: CatalogProjection;
  readonly poses: ReadonlyMap<string, WorldTransform>;
  readonly parts: readonly ScenePart[];
  readonly reducedMotion?: boolean;
  /** The instance that holds still. Unknown or empty means the base. */
  readonly anchorId?: string | null;
  /** Called whenever the held instance is not where the design hangs from. */
  readonly onAnchorMove?: () => void;
}

/** Points are in the assembly root's frame, in scene units. */
export interface PhysicsSession {
  /** Advances the world and writes the poses. False means the session stopped itself. */
  step(delta: number): boolean;
  shake(): void;
  /** Holds another instance where it is now; the previous one falls. */
  setAnchor(instanceId: string | null): void;
  grab(instanceId: string, linkId: string | undefined, point: Vector3): void;
  dragTo(point: Vector3): void;
  release(): void;
  /** Idempotent: restores the edit pose and frees the world. */
  stop(): void;
  measure(): Readonly<{ maxGapMm: number; maxSpeedMmPerSecond: number }>;
  /** Pairs of instances whose colliders touch right now. */
  touching(): ReadonlySet<string>;
}

type Binding = {
  key: string;
  target: Object3D;
  body: RigidBody;
  parentPosition: Vector3;
  parentInverse: Quaternion;
  position: Vector3;
  rotation: Quaternion;
  previousPosition: Vector3;
  previousRotation: Quaternion;
};

const UNIT = new Vector3(1, 1, 1);
const BASE_ID = 'instance-base';

function colliderDesc(rapier: Rapier, spec: ColliderSpec): ColliderDesc | null {
  if (spec.shape === 'hull') return rapier.ColliderDesc.convexHull(spec.points);
  const [x, y, z] = spec.position;
  if (spec.shape === 'roundCuboid') {
    const [hx, hy, hz] = spec.halfExtents;
    return rapier.ColliderDesc.roundCuboid(hx, hy, hz, spec.radius).setTranslation(x, y, z);
  }
  const [qx, qy, qz, w] = spec.rotation;
  return rapier.ColliderDesc.capsule(spec.halfHeight, spec.radius).setTranslation(x, y, z)
    .setRotation({ x: qx, y: qy, z: qz, w });
}

export function createPhysicsSession(rapier: Rapier, input: PhysicsSessionInput): PhysicsSession {
  const { state, catalog, poses, parts, reducedMotion = false, onAnchorMove } = input;
  const config = PHYSICS_CONFIG;
  const topology = buildTopology(state, catalog, poses);
  const partById = new Map(parts.map(part => [part.id, part]));
  const targets = topology.bodies.map(spec => {
    const part = partById.get(spec.instanceId);
    const target = spec.linkId ? part?.linksById?.get(spec.linkId) : part?.group;
    if (!target) throw new Error('Missing scene part ' + spec.key);
    return target;
  });
  // Exact local transforms of everything physics may move.
  const saved = targets.map(target => ({ target, position: target.position.clone(), rotation: target.quaternion.clone() }));

  const world = new rapier.World({ x: 0, y: config.gravity, z: 0 });
  const bindings: Binding[] = [];
  const joints: {
    parent: Binding; child: Binding; a: Vector3; b: Vector3;
    rest: Quaternion; spring: (on: boolean) => void; sprung: boolean;
  }[] = [];
  const ignored = new Set<string>();
  const byKey = new Map<string, Binding>();
  try {
    world.timestep = config.timestep;
    world.numSolverIterations = config.solverIterations;
    const damping = reducedMotion ? 4 : 1;
    const colliders: { body: number; collider: ReturnType<typeof world.createCollider> }[] = [];
    const rootInverse = new Matrix4();
    const root = parts[0]?.group.parent;
    if (root) {
      root.updateWorldMatrix(true, false);
      rootInverse.copy(root.matrixWorld).invert();
    }

    topology.bodies.forEach((spec, index) => {
      const target = targets[index];
      const [x, y, z] = spec.position;
      const [qx, qy, qz, w] = spec.rotation;
      const body = world.createRigidBody(rapier.RigidBodyDesc.dynamic()
        .setTranslation(x, y, z).setRotation({ x: qx, y: qy, z: qz, w })
        .setLinearDamping(config.linearDamping * damping)
        .setAngularDamping(spec.angularDamping * damping)
        .setCanSleep(false));
      const specs = buildColliders(catalog.productById[spec.productId], collectPoints(target));
      for (const shape of specs) {
        const desc = colliderDesc(rapier, shape);
        if (!desc) throw new Error('Invalid collider for ' + spec.productId);
        const collider = world.createCollider(desc.setMass(spec.mass / specs.length).setFriction(.2)
          .setActiveHooks(rapier.ActiveHooks.FILTER_CONTACT_PAIRS), body);
        colliders.push({ body: body.handle, collider });
      }
      const parentPosition = new Vector3();
      const parentRotation = new Quaternion();
      if (target.parent) {
        target.parent.updateWorldMatrix(true, false);
        new Matrix4().multiplyMatrices(rootInverse, target.parent.matrixWorld)
          .decompose(parentPosition, parentRotation, new Vector3());
      }
      const position = new Vector3().fromArray(spec.position);
      const rotation = new Quaternion().fromArray(spec.rotation);
      const binding: Binding = {
        key: spec.key, target, body, parentPosition, parentInverse: parentRotation.invert(),
        position, rotation, previousPosition: position.clone(), previousRotation: rotation.clone(),
      };
      bindings.push(binding);
      byKey.set(spec.key, binding);
    });

    for (const spec of topology.joints) {
      const parent = byKey.get(spec.parentKey)!;
      const child = byKey.get(spec.childKey)!;
      const a = new Vector3().fromArray(spec.parentAnchor);
      const b = new Vector3().fromArray(spec.childAnchor);
      const joint = world.createImpulseJoint(rapier.JointData.spherical(a, b), parent.body, child.body, true);
      joint.setContactsEnabled(false);
      const [x, y, z, w] = spec.restRotation;
      joint.setLocalFrame1(a, { x, y, z, w });
      joint.setLocalFrame2(b, { x: 0, y: 0, z: 0, w: 1 });
      // A weak spring about the hanging axis lets letters drift back to face forward.
      // Rapier builds spherical data as a generic joint, so wrap the handle to reach the motor.
      const motor = new rapier.SphericalImpulseJoint(world.impulseJoints.raw, world.bodies, joint.handle);
      const spring = (on: boolean) => motor.configureMotorPosition(rapier.JointAxis.AngY, 0,
        on ? config.twistStiffness : 0, on ? config.twistDamping : 0);
      spring(true);
      joints.push({ parent, child, a, b, rest: new Quaternion(x, y, z, w), spring, sprung: true });
    }

    // Nothing may start in penetration: ignore near relatives and pairs already touching.
    const keyByHandle = new Map(bindings.map(binding => [binding.body.handle, binding.key]));
    for (const pair of topology.ignoredPairs) {
      const [a, b] = pair.split('|');
      ignored.add(pairKey(String(byKey.get(a)!.body.handle), String(byKey.get(b)!.body.handle)));
    }
    for (let i = 0; i < colliders.length; i++) {
      for (let j = i + 1; j < colliders.length; j++) {
        const first = colliders[i];
        const second = colliders[j];
        if (first.body === second.body || topology.ignoredPairs.has(
          pairKey(keyByHandle.get(first.body)!, keyByHandle.get(second.body)!))) continue;
        const contact = first.collider.contactCollider(second.collider, config.contactMargin);
        if (contact) ignored.add(pairKey(String(first.body), String(second.body)));
      }
    }
  } catch (error) {
    world.free();
    throw error;
  }

  const hooks = {
    filterContactPair: (_a: number, _b: number, first: number, second: number) =>
      ignored.has(pairKey(String(first), String(second))) ? null : rapier.SolverFlags.COMPUTE_IMPULSE,
    filterIntersectionPair: () => true,
  };
  type Held = { binding: Binding; position: Vector3; rotation: Quaternion };
  let anchorId: string | undefined;
  // One body, or every link of a held chain.
  let anchors: Held[] = [];
  const held = (binding: Binding) => anchors.find(anchor => anchor.binding === binding);
  const instanceBindings = (id: string) => bindings.filter((_, index) => topology.bodies[index].instanceId === id);
  const offset = new Vector3();
  let accumulator = 0;
  let stopped = false;
  let shaking: number | undefined;
  let drag: { binding: Binding; local: Vector3; target: Vector3 } | undefined;

  function driveAnchor() {
    const goal = new Vector3();
    const grabbed = drag && held(drag.binding);
    if (drag && grabbed) {
      goal.copy(drag.target).sub(drag.local).sub(grabbed.position).clampLength(0, config.base.reach);
    }
    offset.add(goal.sub(offset).clampLength(0, config.base.speed * config.timestep));
    let sway = 0;
    if (shaking !== undefined) {
      const { amplitude, frequency, decay, duration } = config.shake;
      sway = amplitude * (reducedMotion ? .25 : 1) * Math.exp(-shaking / decay) *
        Math.sin(2 * Math.PI * frequency * shaking);
      shaking = shaking + config.timestep > duration ? undefined : shaking + config.timestep;
    }
    for (const { binding, position, rotation } of anchors) {
      const next = position.clone().add(offset);
      next.x += sway;
      binding.body.setNextKinematicTranslation(next);
      binding.body.setNextKinematicRotation(rotation);
    }
  }

  function hold(instanceId: string | null | undefined, initial: boolean) {
    if (stopped) return;
    const id = instanceId && instanceBindings(instanceId).length ? instanceId : BASE_ID;
    if (id === anchorId) return;
    const still = { x: 0, y: 0, z: 0 };
    for (const { binding } of anchors) {
      binding.body.setBodyType(rapier.RigidBodyType.Dynamic, true);
      binding.body.setLinvel(still, true);
      binding.body.setAngvel(still, true);
    }
    anchorId = id;
    // The simulated pose, not the scene group: an assembly update may just have rewritten that.
    anchors = instanceBindings(id).map(binding => {
      binding.body.setBodyType(rapier.RigidBodyType.KinematicPositionBased, true);
      binding.previousPosition.copy(binding.position);
      binding.previousRotation.copy(binding.rotation);
      return { binding, position: binding.position.clone(), rotation: binding.rotation.clone() };
    });
    offset.set(0, 0, 0);
    shaking = undefined;
    drag = undefined;
    // The design already hangs from the base, so starting there stays exactly at rest.
    if (initial && id === BASE_ID) return;
    const { nudge } = config.anchor;
    for (const binding of bindings) {
      if (held(binding)) continue;
      const velocity = binding.body.linvel();
      binding.body.setLinvel({ x: velocity.x + nudge, y: velocity.y, z: velocity.z + nudge * .3 }, true);
    }
    onAnchorMove?.();
  }

  const swingLimit = Math.cos(config.twistMaxSwing);
  const swing = new Quaternion();
  function gateTwist() {
    for (const joint of joints) {
      swing.multiplyQuaternions(joint.parent.rotation, joint.rest).invert().multiply(joint.child.rotation);
      // The cosine of the angle between the joint's hanging axis on either side.
      const on = 1 - 2 * (swing.x * swing.x + swing.z * swing.z) > swingLimit;
      if (on === joint.sprung) continue;
      joint.sprung = on;
      joint.spring(on);
    }
  }

  // A clamped spring at the grabbed point: a hard joint to the cursor could tear a chain.
  function pull() {
    if (!drag || held(drag.binding)) return;
    const { body } = drag.binding;
    const centre = new Vector3().copy(body.worldCom() as Vector3);
    const point = drag.local.clone().applyQuaternion(new Quaternion().copy(body.rotation() as Quaternion))
      .add(body.translation() as Vector3);
    const velocity = new Vector3().copy(body.angvel() as Vector3).cross(point.clone().sub(centre))
      .add(body.linvel() as Vector3);
    const { stiffness, damping, maxForce } = config.drag;
    const force = drag.target.clone().sub(point).multiplyScalar(stiffness * body.mass())
      .addScaledVector(velocity, -damping * body.mass()).clampLength(0, maxForce);
    body.applyImpulseAtPoint(force.multiplyScalar(config.timestep), point, true);
  }

  function write(alpha: number) {
    const position = new Vector3();
    const rotation = new Quaternion();
    for (const binding of bindings) {
      position.lerpVectors(binding.previousPosition, binding.position, alpha).divideScalar(PHYSICS_SCALE);
      rotation.slerpQuaternions(binding.previousRotation, binding.rotation, alpha);
      binding.target.position.copy(position.sub(binding.parentPosition).applyQuaternion(binding.parentInverse));
      binding.target.quaternion.multiplyQuaternions(binding.parentInverse, rotation);
    }
  }

  function stop() {
    if (stopped) return;
    stopped = true;
    drag = undefined;
    for (const { target, position, rotation } of saved) {
      target.position.copy(position);
      target.quaternion.copy(rotation);
    }
    world.free();
  }

  hold(input.anchorId, true);

  return {
    setAnchor(instanceId) {
      hold(instanceId, false);
    },
    step(delta) {
      if (stopped) return false;
      try {
        // Excess time after a background tab is dropped rather than simulated.
        accumulator += Math.min(Math.max(delta, 0), config.maxFrameDelta);
        while (accumulator >= config.timestep - 1e-9) {
          driveAnchor();
          pull();
          gateTwist();
          world.step(undefined, hooks);
          for (const binding of bindings) {
            binding.previousPosition.copy(binding.position);
            binding.previousRotation.copy(binding.rotation);
            binding.position.copy(binding.body.translation() as Vector3);
            binding.rotation.copy(binding.body.rotation() as Quaternion);
            if (!Number.isFinite(binding.position.lengthSq() + binding.rotation.lengthSq())) {
              throw new Error('Non-finite pose for ' + binding.key);
            }
          }
          accumulator -= config.timestep;
        }
        write(Math.max(0, accumulator) / config.timestep);
        return true;
      } catch (error) {
        console.error(error);
        stop();
        return false;
      }
    },
    shake() {
      shaking = 0;
    },
    grab(instanceId, linkId, point) {
      const binding = byKey.get(linkId ? instanceId + '/' + linkId : instanceId);
      if (stopped || !binding) return;
      const target = point.clone().multiplyScalar(PHYSICS_SCALE);
      const local = target.clone().sub(binding.position)
        .applyQuaternion(binding.rotation.clone().invert());
      // A held part only translates, so keep its grab offset in world axes.
      if (held(binding)) local.copy(target).sub(binding.position);
      drag = { binding, local, target };
    },
    dragTo(point) {
      drag?.target.copy(point).multiplyScalar(PHYSICS_SCALE);
    },
    release() {
      drag = undefined;
    },
    stop,
    touching() {
      const pairs = new Set<string>();
      if (stopped) return pairs;
      const instanceOf = new Map(bindings.map((binding, index) =>
        [binding.body.handle, topology.bodies[index].instanceId]));
      world.forEachCollider(first => world.contactPairsWith(first, second => {
        world.contactPair(first, second, manifold => {
          const a = instanceOf.get(first.parent()!.handle)!;
          const b = instanceOf.get(second.parent()!.handle)!;
          if (a !== b && manifold.numContacts() > 0 && manifold.contactDist(0) <= 0) pairs.add(pairKey(a, b));
        });
      }));
      return pairs;
    },
    measure() {
      let gap = 0;
      let speed = 0;
      if (stopped) return { maxGapMm: 0, maxSpeedMmPerSecond: 0 };
      for (const { parent, child, a, b } of joints) {
        const first = a.clone().applyMatrix4(new Matrix4().compose(parent.position, parent.rotation, UNIT));
        const second = b.clone().applyMatrix4(new Matrix4().compose(child.position, child.rotation, UNIT));
        gap = Math.max(gap, first.distanceTo(second));
      }
      for (const { body } of bindings) speed = Math.max(speed, new Vector3().copy(body.linvel() as Vector3).length());
      // One physics unit is 10 mm.
      return { maxGapMm: gap * 100 / PHYSICS_SCALE, maxSpeedMmPerSecond: speed * 100 / PHYSICS_SCALE };
    },
  };
}
