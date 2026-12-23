import { Matrix4, Quaternion, Vector3 } from 'three';
import { isJumpRing, LARGE_RING, SMALL_RING } from '../domain/semanticGraph';
import type { CatalogProjection } from '../domain/controlledData';
import type { SemanticDesignState } from '../domain/semanticState';
import { snapshot, type WorldTransform } from './resolveTransforms';
import { calibratedBridgeSeat } from './bridgeSeats';

// Calibrated centerline seats in scene units, relative to the base frame.
const lowerEyeDepth: Readonly<Record<string, number>> = {
  'base-01-star-ring': .082,
  'base-02-round-spring-ring': .081,
  'base-03-heart-carabiner': .158,
  'base-04-lobster-clasp': .157,
};

const figureEight = 'connector-02-figure-8';
const splitRing = 'connector-03-split-ring';
const dreamyCloud = 'charm-lichera-letter-o';
const longMetal = 'chain-01-metal-extender-70mm';
const plasticOval = 'chain-02-plastic-oval';
interface BridgeSeat {
  readonly ringYaw: number;
  readonly ringShift: readonly number[];
  readonly charmYaw: number;
  readonly charmTilt: number;
  readonly charmShift: readonly number[];
}

const plasticFirst: BridgeSeat = {
  ringYaw:80, ringShift:[-.008,0,-.008], charmYaw:-20, charmTilt:8, charmShift:[-.008,0,0],
};
const plasticSecond: BridgeSeat = {
  ringYaw:100, ringShift:[0,0,.008], charmYaw:30, charmTilt:8, charmShift:[.008,0,0],
};
const dreamySeats: Readonly<Record<string, BridgeSeat>> = {
  [longMetal+'/link-01']: {ringYaw:80,ringShift:[0,-.004,0],charmYaw:-20,charmTilt:10,charmShift:[0,-.004,0]},
  [longMetal+'/link-02']: {ringYaw:90,ringShift:[0,-.004,0],charmYaw:30,charmTilt:8,charmShift:[.008,0,0]},
  [plasticOval+'/link-01-left']:plasticFirst,
  [plasticOval+'/link-01-right']:plasticFirst,
  [plasticOval+'/link-02-left']:plasticSecond,
  [plasticOval+'/link-02-right']:plasticSecond,
};

// Bail offsets are relative to the bridge's lower port. The last angles
// control outward lean, front-facing yaw and the lean axis bearing.
type ResinBridgeBail = readonly [x: number, y: number, z: number, lean: number, yaw: number, bearing: number];

const resinColors = ['lichera-mystic-veil', 'lichera-violet-allure', 'lichera-dreamy-cloud', 'lichera-dark-galaxy'];
const largeLeftBails: readonly ResinBridgeBail[] = [
  [.011,-.008,.001,10,3,-20],
  [.007,-.005,-.004,10,30,-20],
  [.004,-.008,-.004,8,21,10],
  [.012,-.004,-.005,8,12,5],
  [-.011,-.008,.001,12,27,0],
];
// Rows are the direct resin visual and columns are the bridged visual.
const largeLeftBailIndices = [
  [0,0,1,2],
  [0,0,1,3],
  [3,3,1,3],
  [2,4,1,3],
] as const;

function resinBridgeBail(bridgeId: string, port: string, siblingColor: string, charmColor: string): ResinBridgeBail {
  const sibling = resinColors.indexOf(siblingColor);
  const charm = resinColors.indexOf(charmColor);
  if (port === 'outer-2') {
    if (bridgeId === LARGE_RING) {
      return charm === 3 && sibling >= 2 ? [-.011,-.006,0,10,0,-30] : [-.007,-.009,.001,8,21,-10];
    }
    return charm === 3 && sibling >= 2 ? [-.008,-.004,-.003,10,3,-15] : [-.011,-.003,-.001,10,3,25];
  }
  if (bridgeId === LARGE_RING) return largeLeftBails[largeLeftBailIndices[sibling]?.[charm] ?? 0];
  return charm === 2 || (sibling === 3 && charm < 2) ? [.005,-.006,.002,12,12,-10] : [.007,-.002,.002,12,0,5];
}

const vertical = new Vector3(0,1,0);
const radians = Math.PI / 180;
const yaw = (degrees: number) => new Quaternion().setFromAxisAngle(vertical, degrees * radians);
const roll = (degrees: number) => new Quaternion().setFromAxisAngle(new Vector3(0,0,1), degrees * radians);
function frontYaw(orientation: Quaternion) {
  const normal = new Vector3(0,0,1).applyQuaternion(orientation);
  const heading = Math.atan2(normal.x,normal.z) / radians;
  // Project the orthogonal plane into the approved forward-facing arc.
  const orthogonal = ((heading + 360) % 180) - 90;
  return Math.max(-36,Math.min(36,orthogonal));
}

const sideTilt = [45, 25, 14, 7, 3] as const;
const front = new Vector3(0,0,1);

interface SideDrape {
  readonly step: number;
  readonly outward: Vector3;
  readonly tilt: number;
}

function directionFor(drape: SideDrape) {
  const angle = drape.tilt * radians;
  return vertical.clone().multiplyScalar(Math.cos(angle))
    .addScaledVector(drape.outward,-Math.sin(angle));
}

function orientToDrape(orientation: Quaternion, drape: SideDrape, perpendicularTo?: Vector3) {
  const up = directionFor(drape);
  const normal = front.clone().applyQuaternion(orientation).projectOnPlane(up).normalize();
  if (perpendicularTo) {
    const perpendicular = up.clone().cross(perpendicularTo);
    if (perpendicular.lengthSq() > 1e-10) {
      perpendicular.normalize();
      normal.copy(perpendicular.multiplyScalar(perpendicular.dot(normal) < 0 ? -1 : 1));
    }
  }
  orientation.setFromRotationMatrix(new Matrix4().makeBasis(up.clone().cross(normal),up,normal)).normalize();
}

const vector = (values: readonly number[]) => new Vector3().fromArray(values);
const rotation = (pose: WorldTransform) => new Quaternion().fromArray(pose.rotation);

export function anchorPosition(frame: WorldTransform, local: readonly number[]) {
  return vector(local).applyQuaternion(rotation(frame)).add(vector(frame.position));
}

// Rest poses are parent-first. Carry calibrated parent frames through every joint.
export function presentationPoses(state: SemanticDesignState, catalog: CatalogProjection,
  rest: ReadonlyMap<string, WorldTransform>): ReadonlyMap<string, WorldTransform> {
  const products = new Map(state.instances.map(i => [i.id, catalog.productById[i.productId]]));
  const sideBranches = new Map<string, SideDrape>();
  const incoming = new Map(state.attachments.map(e => [e.childInstance, e]));
  const instances = new Map(state.instances.map(instance => [instance.id, instance]));
  const ringOutputs = new Map<string, SemanticDesignState['attachments'][number][]>();
  for (const edge of state.attachments) {
    if (!isJumpRing(products.get(edge.parentInstance)!.id)) continue;
    const outputs = ringOutputs.get(edge.parentInstance) ?? [];
    outputs.push(edge);
    ringOutputs.set(edge.parentInstance, outputs);
  }
  const displayed = new Map<string, WorldTransform>();

  for (const [id, pose] of rest) {
    const edge = incoming.get(id);
    if (!edge) {
      displayed.set(id, pose);
      continue;
    }
    const parent = products.get(edge.parentInstance)!;
    const child = products.get(id)!;
    const frame = displayed.get(edge.parentInstance)!;
    const source = parent.anchors.find(a => a.id === edge.parentAnchor)!;
    const input = child.anchors.find(a => a.id === edge.childAnchor)!;
    const dual = parent.id === LARGE_RING && ringOutputs.get(edge.parentInstance)?.length === 2;
    const sourcePosition = parent.id === LARGE_RING && !dual ? [0,-.041,0] : source.position;
    const point = anchorPosition(frame, sourcePosition);
    const hasResin = dual && ringOutputs.get(edge.parentInstance)!.some(output =>
      products.get(output.childInstance)?.variantPaths);
    const spread = (source.id === 'outer' ? -1 : 1) * (hasResin ? 45 : 30);
    if (hasResin) point.copy(anchorPosition(frame, vector([0,-.041,0]).applyQuaternion(roll(spread)).toArray()));
    const relative = rotation(rest.get(edge.parentInstance)!).invert().multiply(rotation(pose));
    const orientation = rotation(frame);
    const splitSide = parent.id === splitRing && (source.id === 'left-eye' || source.id === 'right-eye');
    const chainSide = source.anchorRole === 'decorative-slot';
    const parentDrape = sideBranches.get(edge.parentInstance);
    const underSide = parentDrape !== undefined;
    const parentEdge = incoming.get(edge.parentInstance);
    const grandparent = parentEdge && products.get(parentEdge.parentInstance);
    const underHub = grandparent?.id === splitRing && isJumpRing(parent.id);
    const side = splitSide || chainSide;
    const connectorChain = child.role === 'chain' && (splitSide || parent.id === figureEight);
    const hubPort = underHub ? parentEdge?.parentAnchor : undefined;
    const hubSideBail = child.role === 'charm' && (hubPort === 'left-eye' || hubPort === 'right-eye') &&
      Math.abs(front.clone().applyQuaternion(rotation(frame)).z) > .65;
    const hubBailYaw = hubPort === 'left-eye' ? 30 : -30;

    const outputs = ringOutputs.get(id);
    const ringChild = outputs?.length === 1 ? instances.get(outputs[0].childInstance) : undefined;
    const calibratedRing = isJumpRing(child.id) && ringChild && (chainSide ||
      (parent.id === splitRing && edge.parentInstance !== 'instance-base'))
      ? calibratedBridgeSeat(parent.id, source.id, child.id, ringChild) : undefined;
    const calibratedBail = !dual && child.role === 'charm' && isJumpRing(parent.id) && parentEdge && grandparent &&
      (grandparent.chainLinks || (grandparent.id === splitRing && parentEdge.parentInstance !== 'instance-base'))
      ? calibratedBridgeSeat(grandparent.id, parentEdge.parentAnchor, parent.id, instances.get(id)!) : undefined;

    const ringSeat = child.id === LARGE_RING && ringChild?.productId === dreamyCloud
      ? dreamySeats[parent.id+'/'+source.id] : undefined;
    const charmSeat = parent.id === LARGE_RING && child.id === dreamyCloud && grandparent && parentEdge
      ? dreamySeats[grandparent.id+'/'+parentEdge.parentAnchor] : undefined;
    if (dual) {
      if (child.role === 'charm') {
        const outward = new Vector3(Math.sign(spread),0,0).applyQuaternion(rotation(frame)).setY(0).normalize();
        const axis = vertical.clone().cross(outward);
        const lean = new Quaternion().setFromAxisAngle(axis,-12 * radians);
        orientation.copy(lean.multiply(yaw(frontYaw(rotation(frame)))));
        point.addScaledVector(vertical, -.005);
      } else {
        const leftSideSeat = child.id === SMALL_RING && source.id === 'outer' &&
          grandparent?.id === splitRing && parentEdge?.parentAnchor === 'left-eye';
        orientation.multiply(roll(spread)).multiply(yaw(leftSideSeat ? 45 : isJumpRing(child.id) ? 60 : 90));
        const rise = child.role === 'chain' ? child.id === plasticOval ? .006 : .0045
          : isJumpRing(child.id) ? leftSideSeat ? .005 : 0 : child.id === splitRing ? .0025 : .0002;
        point.addScaledVector(vertical.clone().applyQuaternion(rotation(frame).multiply(roll(spread))), rise);
      }
      relative.identity();
    } else if (splitSide && child.role === 'connector') {
      const turn = source.id === 'left-eye' ? -45 : 45;
      const rim = vector([0,-.1275,0]).applyQuaternion(roll(turn));
      point.copy(anchorPosition(frame,rim.toArray()));
      orientation.multiply(roll(turn)).multiply(yaw(90));
      relative.identity();
    } else if (connectorChain) {
      if (splitSide) {
        const sign = source.id === 'left-eye' ? -1 : 1;
        const bearing = roll(sign * 62);
        const seat = vector([-sign * .008,-.0925,0]).applyQuaternion(bearing);
        point.copy(anchorPosition(frame,seat.toArray()));
        orientation.multiply(bearing).multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-48 * radians))
          .multiply(yaw(sign * 28));
      } else {
        orientation.multiply(yaw(90));
        point.addScaledVector(vertical.clone().applyQuaternion(rotation(frame)), child.id === plasticOval ? .004 : .006);
      }
      relative.identity();
    } else if ((underSide || underHub) && isJumpRing(parent.id) && child.role !== 'charm' && !side) {
      const heading = vector([0,0,1]).applyQuaternion(orientation);
      const parentYaw = Math.atan2(heading.x,heading.z) / radians;
      const plasticChild = child.id === 'chain-02-plastic-oval';
      const plasticSource = grandparent?.id === 'chain-02-plastic-oval';
      const tightPlastic = plasticSource && parent.id === SMALL_RING && plasticChild;
      const hubPort = underHub ? parentEdge?.parentAnchor : undefined;
      const sideways = hubPort ? hubPort === 'right-eye' ? .003 : hubPort === 'left-eye' && plasticChild ? -.003 : 0
        : plasticSource && parent.id === SMALL_RING && isJumpRing(child.id) ? .009
        : child.role === 'chain' && !plasticChild ? .003 : 0;
      const rise = child.role === 'chain' ? .006 : .003;
      point.add(vector([tightPlastic ? .009 : 0,tightPlastic ? .015 : rise,tightPlastic ? .009 : sideways])
        .applyQuaternion(yaw(parentYaw)));
      orientation.copy(yaw(parentYaw + (tightPlastic ? 80 : 90)));
      relative.identity();
    } else if (parent.role === 'connector' && child.role === 'connector') {
      // Allow for the flat rim shoulder (0.23 mm) in addition to 0.02 mm clearance.
      const joint = orientation.multiply(new Quaternion().fromArray(source.rotation));
      const shoulder = parent.id === 'connector-03-split-ring' || child.id === 'connector-03-split-ring' ? .0023 : 0;
      point.addScaledVector(vertical.clone().applyQuaternion(joint), shoulder + .0002);
      joint.multiply(yaw(90)).multiply(new Quaternion().fromArray(input.rotation).invert());
      relative.identity();
    } else if (source.anchorRole === 'decorative-slot') {
      const spec = parent.chainLinks!;
      const index = spec.links.findIndex(link => link.slotAnchorIds.includes(source.id));
      if (index < 0) throw Error('Missing link for ' + source.id);
      const plastic = spec.links[index].slotAnchorIds.length === 2;
      const left = plastic ? spec.links[index].slotAnchorIds[0] === source.id : index % 2 === 1;
      const bearing = (index % 2 ? spec.evenLinkYawDegrees : 0) + (left ? 180 : 0);
      orientation.multiply(yaw(bearing));
      // Rotate the opening around the wire, then move the bail or ring out along its hanging axis.
      if (isJumpRing(child.id)) {
        if (ringSeat) {
          point.add(vector(ringSeat.ringShift).applyQuaternion(orientation));
          orientation.multiply(yaw(30)).multiply(roll(55)).multiply(yaw(ringSeat.ringYaw));
        } else {
          orientation.multiply(roll(45)).multiply(yaw(90));
          if (!plastic) {
            const shortPitch = spec.pitch < .035;
            const drop = index > 0 && (shortPitch || index % 2 === 0) ? .006 : .003;
            point.addScaledVector(vertical.clone().applyQuaternion(rotation(frame)), -drop);
            if (!shortPitch && index % 2 && child.id === LARGE_RING) {
              point.add(vector([0,0,-.003]).applyQuaternion(rotation(frame).multiply(yaw(bearing))));
            }
          }
        }
        point.addScaledVector(vertical.clone().applyQuaternion(orientation), plastic && !ringSeat ? .012 : .008);
      } else if (child.role === 'charm') {
        const resin = !!child.variantPaths;
        const shift = !resin && (plastic || child.id === 'charm-02-crescent-moon-star') ? .002 : .004;
        // Clear the upper ring at the first metal slot and the link above on subsequent slots.
        const tilt = resin && !plastic && index === 0 ? 80 : 90;
        if (!plastic && !resin) point.addScaledVector(vertical.clone().applyQuaternion(orientation), -.006);
        orientation.multiply(roll(plastic || resin ? tilt : 55)).multiply(yaw(90));
        point.add(vector([0,-shift,0]).applyQuaternion(orientation));
      } else {
        orientation.multiply(roll(45)).multiply(yaw(90));
      }
    } else if (parent.role === 'connector' && child.role === 'charm' && !isJumpRing(parent.id)) {
      const port = new Quaternion().fromArray(source.rotation);
      orientation.multiply(port);
      relative.premultiply(port.invert());
      point.add(vector([0, child.variantPaths ? -.010 : -.008, 0]).applyQuaternion(orientation));
      orientation.multiply(yaw(90));
    }
    if (parent.role === 'base' && child.role === 'connector') {
      const depth = lowerEyeDepth[parent.id];
      point.addScaledVector(vertical.clone().applyQuaternion(rotation(frame)), -depth - source.position[1]);
    }
    if (!dual && !connectorChain && !underSide && !underHub && (source.id === 'bottom-end' || input.id === 'top-end')) {
      const metal = parent.id !== 'chain-02-plastic-oval' && child.id !== 'chain-02-plastic-oval';
      if (metal && source.id === 'bottom-end') orientation.multiply(yaw(45));
      point.addScaledVector(vertical.clone().applyQuaternion(rotation(frame)), metal ? .0045 : .006);
    }
    orientation.multiply(relative).normalize();
    if (calibratedRing) {
      const outward = vertical.clone().negate().applyQuaternion(orientation).setY(0);
      const axis = vertical.clone().cross(outward).normalize();
      const lean = axis.lengthSq() ? new Quaternion().setFromAxisAngle(axis,calibratedRing.lean * radians) : new Quaternion();
      point.add(vector(calibratedRing.shift).applyQuaternion(rotation(frame)));
      orientation.premultiply(yaw(calibratedRing.bearing).multiply(lean)).multiply(yaw(calibratedRing.spin)).normalize();
    }
    if (calibratedBail) {
      point.copy(anchorPosition(frame,calibratedBail.bail));
      orientation.fromArray(calibratedBail.charmRotation).normalize();
    } else if (!dual && child.role === 'charm' && isJumpRing(parent.id)) {
      const parentRotation = rotation(frame);
      point.copy(anchorPosition(frame,sourcePosition));
      const aim = frontYaw(parentRotation);
      // The shallow legacy bail needs contact just inside the wire centerline
      // at the lower port when the attached hub turns the ring toward +Z.
      const shallowBail = underHub && parentEdge?.parentAnchor === 'lower-eye' && !child.variantPaths &&
        Math.abs(front.clone().applyQuaternion(parentRotation).z) > .95;
      const wire = parent.id === SMALL_RING ? .004 : .0045;
      const shift = hubSideBail ? (parent.id === SMALL_RING ? [.009,.003-wire,0] : [.015,.004-wire,0]) : shallowBail ? [0,.001-wire,0] : [0,-.005,0];
      point.add(vector(charmSeat?.charmShift ?? shift).applyQuaternion(parentRotation));
      orientation.copy(yaw(shallowBail && Math.abs(aim) === 36 ? 36 : aim));
      if (child.variantPaths && grandparent?.id === LARGE_RING && parentEdge) {
        const sibling = ringOutputs.get(parentEdge.parentInstance)?.find(output =>
          output.childInstance !== edge.parentInstance && products.get(output.childInstance)?.variantPaths);
        if (sibling) {
          const host = rotation(displayed.get(parentEdge.parentInstance)!);
          const port = parentEdge.parentAnchor;
          const [x,y,z,lean,charmYaw,bearing] = resinBridgeBail(parent.id,port,
            instances.get(sibling.childInstance)!.colorId,instances.get(id)!.colorId);
          const sign = port === 'outer' ? -1 : 1;
          const outward = new Vector3(sign,0,0).applyQuaternion(host).setY(0).normalize();
          const axis = vertical.clone().cross(outward).applyAxisAngle(vertical,bearing * radians);
          const lowerArcHeight = parent.anchors.find(anchor => anchor.id === 'outer')!.position[1];
          point.copy(anchorPosition(frame,[x,lowerArcHeight+y,z]));
          const heading = Math.max(-36,Math.min(36,frontYaw(host) + charmYaw));
          orientation.copy(new Quaternion().setFromAxisAngle(axis,-lean * radians).multiply(yaw(heading)));
        }
      }
    }
    if (parent.id === splitRing && child.role === 'charm' && !side && !parentDrape) {
      orientation.copy(yaw(frontYaw(rotation(frame))));
    }
    if (side || parentDrape) {
      const step = (parentDrape?.step ?? 0) + 1;
      // Resolve the radial heading once, at the first side output. Decay in
      // world space so nested joints do not inherit an additional roll.
      const outward = parentDrape?.outward ?? (isJumpRing(child.id)
        ? vertical.clone().negate().applyQuaternion(orientation)
        : vector(source.position).setY(0).applyQuaternion(rotation(frame)));
      if (!parentDrape) {
        outward.setY(0);
        if (outward.lengthSq() < 1e-10) outward.set(1,0,0);
        outward.normalize();
      }
      const calibrated = step === 1 && isJumpRing(child.id) && side;
      const firstTilt = calibrated
        ? Math.acos(Math.max(-1,Math.min(1,vertical.clone().applyQuaternion(orientation).y))) / radians
        : sideTilt[0];
      const target = step === 1 ? firstTilt : sideTilt[step - 1] ?? 0;
      const capped = child.role === 'charm' ? Math.min(target,charmSeat?.charmTilt ?? (hubSideBail ? parent.id === SMALL_RING ? 8 : 4 : 12)) : target;
      const drape = { step, outward, tilt: Math.min(capped, Math.max(0,(parentDrape?.tilt ?? 90)-1)) };
      sideBranches.set(id,drape);
      if (!dual && !connectorChain && !calibrated && !calibratedBail) {
        if (child.role === 'charm') {
          orientation.copy(yaw(charmSeat?.charmYaw ?? (hubSideBail ? hubBailYaw : Math.max(-34,Math.min(34,frontYaw(rotation(frame)))))));
        }
        const ringJoint = underSide && source.connectorType === 'ring' && input.connectorType === 'ring';
        const lastLink = source.id === 'bottom-end' ? parent.chainLinks : undefined;
        const lastYaw = lastLink && lastLink.links.length % 2 === 0 ? lastLink.evenLinkYawDegrees : 0;
        const normal = ringJoint ? front.clone().applyQuaternion(rotation(frame).multiply(yaw(lastYaw))) : undefined;
        if (charmSeat || hubSideBail) {
          orientation.premultiply(new Quaternion().setFromUnitVectors(vertical,directionFor(drape)));
        } else {
          orientToDrape(orientation,drape,normal);
        }
        // Seat the two small-ring joint profiles relative to the outward
        // direction. Their original seats put the next wire through a rim.
        if (step === 2 && parent.id === SMALL_RING && parentEdge && grandparent?.chainLinks) {
          const tangent = vertical.clone().cross(outward);
          if (grandparent.id === plasticOval && child.id === SMALL_RING) {
            point.addScaledVector(vertical,.006);
          } else if (child.id === plasticOval) {
            if (grandparent.id === plasticOval) {
              point.addScaledVector(outward,-.002).addScaledVector(tangent,-.002);
            } else {
              const index = grandparent.chainLinks.links.findIndex(link => link.slotAnchorIds.includes(parentEdge.parentAnchor));
              if (index >= 0 && index % 2 === 0) point.addScaledVector(tangent,-.006);
            }
          }
        }
        // Seats for the short metal-to-plastic branch use the inner lip of
        // each opening as the links turn back toward gravity.
        const shortMetal = 'chain-01-metal-extender-4link';
        const tangent = vertical.clone().cross(outward);
        const lipBearing = 5 * radians;
        const seatAlongRim = (depth: number) => point
          .addScaledVector(outward,-depth*Math.cos(lipBearing))
          .addScaledVector(tangent,-depth*Math.sin(lipBearing));
        if (step === 2 && isJumpRing(parent.id) && child.id === shortMetal) {
          seatAlongRim(.004);
        } else if (step === 3 && parent.id === shortMetal && child.id === plasticOval) {
          seatAlongRim(.004).addScaledVector(vertical,.008);
        } else if (step === 4 && parent.id === plasticOval && isJumpRing(child.id)) {
          seatAlongRim(.002).addScaledVector(vertical,.004);
        }
      }
    }
    const position = point.sub(vector(input.position).applyQuaternion(orientation));
    displayed.set(id, Object.freeze({
      position: Object.freeze(position.toArray()), rotation: Object.freeze(orientation.toArray()),
    }));
  }
  return snapshot(displayed);
}
