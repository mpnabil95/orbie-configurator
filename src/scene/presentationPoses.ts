import { Quaternion, Vector3 } from 'three';
import type { CatalogProjection } from '../domain/controlledData';
import type { SemanticDesignState } from '../domain/semanticState';
import { snapshot, type WorldTransform } from './resolveTransforms';

const vertical = new Vector3(0,1,0);
const radians = Math.PI / 180;
const yaw = (degrees: number) => new Quaternion().setFromAxisAngle(vertical, degrees * radians);
const roll = (degrees: number) => new Quaternion().setFromAxisAngle(new Vector3(0,0,1), degrees * radians);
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
  const sideRings = new Map<string, number>();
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
    if (source.anchorRole === 'decorative-slot') {
      const spec = parent.chainLinks!;
      const index = spec.links.findIndex(link => link.slotAnchorIds.includes(source.id));
      if (index < 0) throw Error('Missing link for ' + source.id);
      const plastic = spec.links[index].slotAnchorIds.length === 2;
      const left = plastic ? spec.links[index].slotAnchorIds[0] === source.id : index % 2 === 1;
      const bearing = (index % 2 ? spec.evenLinkYawDegrees : 0) + (left ? 180 : 0);
      orientation.multiply(yaw(bearing));
      // Rotate the opening around the wire, then move the bail or ring out along its hanging axis.
      if (child.role === 'connector') {
        const tilt = plastic ? 35 : 55;
        sideRings.set(id, tilt);
        point.add(vector([0, plastic ? -.006 : -.003, 0]).applyQuaternion(orientation));
        orientation.multiply(roll(tilt)).multiply(yaw(90));
        point.add(vector([0, .028 - (plastic ? .015 : .026), 0]).applyQuaternion(orientation));
      } else if (child.role === 'charm') {
        const shift = plastic || child.id === 'charm-02-crescent-moon-star' ? .002 : .004;
        point.add(vector([0, plastic ? 0 : -.006, 0]).applyQuaternion(orientation));
        orientation.multiply(roll(plastic ? 90 : 55)).multiply(yaw(90));
        point.add(vector([0,-shift,0]).applyQuaternion(orientation));
      } else {
        orientation.multiply(roll(45)).multiply(yaw(90));
      }
    } else if (parent.role === 'connector' && child.role === 'charm') {
      const tilt = sideRings.get(edge.parentInstance);
      point.add(vector([0, tilt ? -.013 : -.012, 0]).applyQuaternion(orientation));
      orientation.multiply(yaw(tilt ? 120 : 90));
      if (tilt) orientation.multiply(roll(tilt === 35 ? 15 : tilt));
    }
    orientation.multiply(relative).normalize();
    const position = point.sub(vector(input.position).applyQuaternion(orientation));
    displayed.set(id, Object.freeze({
      position: Object.freeze(position.toArray()), rotation: Object.freeze(orientation.toArray()),
    }));
  }
  return snapshot(displayed);
}
