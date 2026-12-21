import { Quaternion, Vector3 } from 'three';
import type { CatalogProjection } from '../domain/controlledData';
import type { SemanticDesignState } from '../domain/semanticState';
import { snapshot, type WorldTransform } from './resolveTransforms';

type Seat = readonly [bearing: number, yaw: number, height: number, outward: number];
const seats: Record<string, readonly Seat[]> = {
  'chain-02-plastic-oval': [
    [45,90,0,.014], [135,90,0,.018], [45,90,0,.018], [135,90,0,.018],
  ],
  'chain-01-metal-extender-50mm': [
    [-45,135,.008,-.002], [135,135,-.012,-.002], [-45,135,0,-.002],
    [135,90,-.016,-.016], [-45,112.5,-.008,.002], [135,90,.004,.006],
  ],
  'chain-01-metal-extender-70mm': [
    [-45,90,-.008,.006], [135,90,.008,.006], [-45,90,-.008,.006], [135,135,.004,-.002],
    [-45,135,-.012,-.002], [135,135,.004,-.002], [-45,112.5,-.012,.002], [135,90,.004,.006],
  ],
};
// Direct bails use the link rim. Each row gives outward shift and yaw from the bearing.
type Rim = readonly [shift: number, yaw: number];
const directSeats: Record<string, readonly (readonly [starburst: Rim, crescent: Rim, mini: Rim])[]> = {
  'chain-01-metal-extender-50mm': [
    [[.019,60],[.021,75],[.021,75]], [[.025,75],[.025,90],[.025,75]],
    [[.023,75],[.023,90],[.023,75]], [[.021,60],[.021,60],[.021,60]],
    [[.025,75],[.025,90],[.025,75]], [[.023,90],[.021,90],[.023,90]],
  ],
  'chain-01-metal-extender-70mm': [
    [[.025,75],[.025,90],[.025,75]], [[.019,60],[.021,75],[.019,60]],
    [[.025,75],[.025,90],[.025,75]], [[.019,60],[.019,60],[.019,60]],
    [[.025,75],[.025,90],[.025,75]], [[.021,75],[.021,90],[.021,75]],
    [[.025,75],[.025,90],[.025,75]], [[.021,90],[.021,90],[.021,90]],
  ],
  'chain-02-plastic-oval': [
    [[.04,120],[.04,105],[.04,120]], [[.04,60],[.04,75],[.04,60]],
    [[.04,120],[.04,105],[.04,120]], [[.04,60],[.04,75],[.04,60]],
  ],
};

// Bail seating relative to a side ring: extra yaw, drop along the ring and tangent shift.
type BailSeat = readonly [yaw: number, drop: number, slide: number];
function bailSeat(chain: string, link: string, charm: string): BailSeat {
  const crescent = charm === 'charm-02-crescent-moon-star';
  const mini = charm === 'charm-03-mini-star';
  const index = Number(link.slice(5));
  const twist = seats[chain][index - 1][1];
  if (twist === 135 && crescent) return [0,.012,.004];
  if (chain === 'chain-01-metal-extender-50mm' && index === 4) {
    if (crescent) return [35,.008,-.004];
    if (mini) return [20,.008,-.012];
    return [20,.012,-.004];
  }
  if (chain === 'chain-01-metal-extender-70mm' && index <= 3 && !mini) return [20,.012,0];
  if (chain === 'chain-02-plastic-oval') {
    if (index === 1) return crescent || mini ? [0,.010,.012] : [20,.012,-.004];
    if (index === 2) {
      if (crescent) return [0,.010,-.012];
      return [0,.012,mini ? -.008 : -.004];
    }
  }
  return [0,.012,0];
}

const vertical = new Vector3(0,1,0);
const radians = Math.PI / 180;
const yaw = (degrees: number) => new Quaternion().setFromAxisAngle(vertical, degrees * radians);
const lean = (direction: Vector3, degrees: number) =>
  new Quaternion().setFromAxisAngle(direction.clone().cross(vertical), degrees * radians);
const vector = (values: readonly number[]) => new Vector3().fromArray(values);
const rotation = (pose: WorldTransform) => new Quaternion().fromArray(pose.rotation);

export function anchorPosition(frame: WorldTransform, local: readonly number[]) {
  return vector(local).applyQuaternion(rotation(frame)).add(vector(frame.position));
}

// Rest poses are parent-first. Carry calibrated parent frames through every joint.
export function presentationPoses(state: SemanticDesignState, catalog: CatalogProjection,
  rest: ReadonlyMap<string, WorldTransform>): ReadonlyMap<string, WorldTransform> {
  const products = new Map(state.instances.map(i => [i.id, catalog.productById[i.productId]]));
  const incoming = new Map(state.attachments.map(e => [e.childInstance, e]));
  const displayed = new Map<string, WorldTransform>();
  const bearings = new Map<string, Vector3>();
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
    const point = anchorPosition(frame, source.position);
    const relative = rotation(rest.get(edge.parentInstance)!).invert().multiply(rotation(pose));
    const orientation = rotation(frame);
    let direction = bearings.get(edge.parentInstance);
    if (source.anchorRole === 'decorative-slot') {
      const index = Number(source.id.slice(5)) - 1;
      const [bearing, twist, height, outward] = seats[parent.id][index];
      direction = new Vector3(1,0,0).applyQuaternion(yaw(bearing)).applyQuaternion(orientation);
      if (child.role === 'connector') {
        point.addScaledVector(direction, outward).addScaledVector(vertical, height);
        orientation.multiply(yaw(bearing + twist)).premultiply(lean(direction, 45));
      } else if (child.role === 'charm') {
        const charm = catalog.decorativePlacementPolicy.decorativeProductIds.indexOf(child.id);
        const [shift, turn] = directSeats[parent.id][index][charm];
        point.addScaledVector(direction, shift);
        orientation.multiply(yaw(bearing + turn));
      } else {
        const rim = parent.id === 'chain-02-plastic-oval' ? .035 : .0175;
        const clearance = child.id === 'chain-02-plastic-oval' ? .022 : .012;
        point.addScaledVector(direction, rim + clearance);
        orientation.multiply(yaw(bearing + 90));
      }
    } else if (parent.role === 'connector') {
      const joint = incoming.get(edge.parentInstance)!;
      if (child.role === 'charm') {
        const [turn, drop, slide] = joint.parentAnchor.startsWith('link-')
          ? bailSeat(products.get(joint.parentInstance)!.id, joint.parentAnchor, child.id)
          : [0,.012,0];
        point.add(new Vector3(slide,-drop,0).applyQuaternion(orientation));
        orientation.multiply(yaw(90 + turn));
      } else {
        orientation.multiply(yaw(child.role === 'chain' ? -45 : 90));
      }
    } else if (source.id === 'bottom-end') {
      direction = undefined;
      orientation.multiply(yaw(parent.id === 'chain-02-plastic-oval' ? 62 : 25));
    } else if (child.role === 'connector') {
      orientation.multiply(yaw(45));
    }

    // Restore vertical hang independent of the upstream ring's lean.
    if (child.role !== 'connector') {
      const up = vertical.clone().applyQuaternion(orientation);
      orientation.premultiply(new Quaternion().setFromUnitVectors(up, vertical));
      if (child.role === 'charm' && direction) orientation.premultiply(lean(direction, 12));
      if (child.id === 'chain-02-plastic-oval') orientation.multiply(yaw(-73));
    } else if (direction) {
      bearings.set(id, direction);
    }
    orientation.multiply(relative).normalize();
    const position = point.sub(vector(input.position).applyQuaternion(orientation));
    displayed.set(id, Object.freeze({
      position: Object.freeze(position.toArray()), rotation: Object.freeze(orientation.toArray()),
    }));
  }
  return snapshot(displayed);
}
