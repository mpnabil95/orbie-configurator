import { Plane, Raycaster, Vector2, Vector3, type Camera, type Object3D } from 'three';
import type { PhysicsSession, ScenePart } from './physicsSession';

export interface DragOptions {
  readonly canvas: HTMLElement;
  readonly root: Object3D;
  readonly camera: Camera;
  readonly controls: { enabled: boolean };
  readonly session: Pick<PhysicsSession, 'grab' | 'dragTo' | 'release'>;
  readonly parts: readonly ScenePart[];
}

/** The instance, and chain link if any, behind a ray hit. Real geometry beats pick proxies. */
export function grabTarget(hits: readonly { object: Object3D; point: Vector3 }[], parts: readonly ScenePart[]) {
  const usable = hits.filter(({ object }) => !object.userData.isHighlight && !object.userData.isSnapDot);
  const ordered = [...usable.filter(hit => !hit.object.userData.isPickProxy),
    ...usable.filter(hit => hit.object.userData.isPickProxy)];
  for (const { object, point } of ordered) {
    for (let node: Object3D | null = object, linkId: string | undefined; node; node = node.parent) {
      if (/^link-\d+$/.test(node.name)) linkId = node.name;
      const instanceId = node.userData.instanceId as string | undefined;
      if (!instanceId) continue;
      const part = parts.find(value => value.id === instanceId);
      if (part) return { instanceId, linkId: part.linksById ? linkId : undefined, point };
    }
  }
  return undefined;
}

export function attachDrag({ canvas, root, camera, controls, session, parts }: DragOptions): () => void {
  // Listening on the parent in the capture phase runs before OrbitControls on the canvas.
  const host = canvas.parentElement ?? canvas;
  const raycaster = new Raycaster();
  const pointer = new Vector2();
  const plane = new Plane();
  const point = new Vector3();
  let active: number | undefined;

  function aim(event: PointerEvent) {
    const bounds = canvas.getBoundingClientRect();
    pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1,
      -(event.clientY - bounds.top) / bounds.height * 2 + 1);
    camera.updateMatrixWorld();
    raycaster.setFromCamera(pointer, camera);
  }
  function down(event: PointerEvent) {
    if (active !== undefined || event.button !== 0 || event.target !== canvas) return;
    aim(event);
    root.updateMatrixWorld(true);
    const hit = grabTarget(raycaster.intersectObject(root, true), parts);
    if (!hit) return;
    active = event.pointerId;
    controls.enabled = false;
    canvas.setPointerCapture(event.pointerId);
    plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new Vector3()), hit.point);
    session.grab(hit.instanceId, hit.linkId, root.worldToLocal(hit.point.clone()));
  }
  function move(event: PointerEvent) {
    if (event.pointerId !== active) return;
    aim(event);
    if (raycaster.ray.intersectPlane(plane, point)) session.dragTo(root.worldToLocal(point));
  }
  function end(event?: Event) {
    if (active === undefined || (event && 'pointerId' in event && event.pointerId !== active)) return;
    active = undefined;
    controls.enabled = true;
    session.release();
  }

  const releases = ['pointerup', 'pointercancel', 'lostpointercapture'] as const;
  host.addEventListener('pointerdown', down, { capture: true });
  canvas.addEventListener('pointermove', move);
  for (const type of releases) canvas.addEventListener(type, end);
  window.addEventListener('blur', end);
  return () => {
    end();
    host.removeEventListener('pointerdown', down, { capture: true });
    canvas.removeEventListener('pointermove', move);
    for (const type of releases) canvas.removeEventListener(type, end);
    window.removeEventListener('blur', end);
  };
}
