import { pinCutoffUniform, pinDiscard, pinLocalVarying } from './licheraHybrid';
import { isJumpRing, isLicheraResin, SMALL_RING } from '../domain/semanticGraph';
import {
  BackSide, Box3, Group, ShaderMaterial, Vector2, Mesh, MeshBasicMaterial, PerspectiveCamera, SphereGeometry, Vector3,
  type Object3D, type Scene, type WebGLRenderer,
} from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { SemanticDesignState } from '../domain/semanticState';
import { silhouetteTargetNodes } from '../data/licheraHybridData';
import type { AssetLease, AssetProvider, PinFinish } from './assetProvider';
import type { WorldTransform } from './resolveTransforms';

export function pickInstance(hits: readonly { object: Object3D }[]): string | undefined {
  let fallback: string | undefined;
  for (const { object } of hits) {
    if (object.userData.isHighlight || object.userData.isSnapDot) continue;
    let owner: Object3D | null = object;
    while (owner && !owner.userData.instanceId) owner = owner.parent;
    if (!owner) continue;
    if (!object.userData.isPickProxy) return owner.userData.instanceId;
    fallback ??= owner.userData.instanceId;
  }
  return fallback;
}

export function assemblyBounds(root: Group) {
  const box = new Box3();
  root.updateWorldMatrix(true, true);
  root.traverseVisible(mesh => {
    if (!(mesh instanceof Mesh) || mesh.userData.isLicheraInclusion || mesh.userData.isPickProxy || mesh.userData.isHighlight || mesh.userData.isSnapDot) return;
    const geometry = mesh.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    box.union(geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
  });
  return box;
}

export function frameAssembly(root: Group, camera: PerspectiveCamera, controls: OrbitControls) {
  const box = assemblyBounds(root);
  if (box.isEmpty()) return;
  box.getCenter(controls.target);
  const halfHeight = Math.tan(camera.fov * Math.PI / 360);
  const angle = Math.atan(halfHeight * Math.min(camera.aspect, 1));
  const distance = 1.2 * box.getSize(new Vector3()).length() / (2 * Math.sin(angle));
  camera.position.set(0.18, 0.07, 1).setLength(distance).add(controls.target);
  controls.update();
}

export function captureFrame(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): string | null {
  const hidden: Object3D[] = [];
  try {
    scene.traverse(object => {
      if (object.visible && (object.userData.isHighlight || object.userData.isSnapDot)) {
        hidden.push(object);
        object.visible = false;
      }
    });
    if (gl.getContext().isContextLost() || !gl.domElement.width || !gl.domElement.height) return null;
    gl.render(scene, camera);
    const png = gl.domElement.toDataURL('image/png');
    return png.startsWith('data:image/png;base64,') ? png : null;
  } catch {
    return null;
  } finally {
    for (const object of hidden) object.visible = true;
  }
}

function connectorProxy(productId: string) {
  const proxy = new Mesh(new SphereGeometry(productId === SMALL_RING ? 0.03 : 0.05), new MeshBasicMaterial({
    transparent: true, opacity: 0, depthWrite: false, colorWrite: false,
  }));
  proxy.visible = true;
  proxy.userData.isPickProxy = true;
  return proxy;
}

function outline(root: Group) {
  const viewport = new Vector2();
  const material = new ShaderMaterial({
    side: BackSide, depthWrite: false, toneMapped: false,
    uniforms: { viewport: { value: viewport } },
    vertexShader: `uniform vec2 viewport;
      void main() {
        vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vec2 n = (normalMatrix * normal).xy;
        clip.xy += n / max(length(n), 0.0001) * 4.0 * clip.w / viewport;
        gl_Position = clip;
      }`,
    fragmentShader: `void main() { gl_FragColor = vec4(0.03, 0.56, 1.0, 1.0); }`,
  });
  let pinMaterial: ShaderMaterial | undefined;
  const hulls = new Map<Mesh, Mesh>();
  root.traverse(mesh => {
    if (!(mesh instanceof Mesh)) return;
    if (root.userData.licheraHybrid && !silhouetteTargetNodes.includes(mesh.name)) return;
    const cutoff = root.userData.licheraHybrid && mesh.name === 'top_eye_pin' ? mesh.userData.resinPinCutoffY : undefined;
    if (cutoff && !pinMaterial) {
      pinMaterial = new ShaderMaterial({
        side: material.side, depthWrite: false, toneMapped: false,
        uniforms: { viewport: { value: viewport }, [pinCutoffUniform]: cutoff },
        vertexShader: pinLocalVarying + '\n' + material.vertexShader.replace('void main() {',
          'void main() { resinPinLocalY = position.y;'),
        fragmentShader: pinLocalVarying + '\nuniform float resinPinCutoffY;\n' +
          material.fragmentShader.replace('void main() {', 'void main() { ' + pinDiscard),
      });
    }
    const hull = new Mesh(mesh.geometry, cutoff ? pinMaterial : material);
    hull.userData.isHighlight = true;
    hull.raycast = () => {};
    hull.onBeforeRender = renderer => { renderer.getDrawingBufferSize(viewport); };
    hulls.set(mesh, hull);
  });
  for (const [source, hull] of hulls) source.add(hull);
  return () => {
    for (const hull of hulls.values()) hull.removeFromParent();
    material.dispose();
    pinMaterial?.dispose();
  };
}

export function pickAnchor(hits: readonly { object: Object3D }[]) {
  const dot = hits.find(hit => hit.object.userData.isSnapDot)?.object;
  if (dot) return { instanceId: String(dot.userData.instanceId), anchorId: String(dot.userData.anchorId) };
}

type Entry = {
  clearOutline?: () => void;
  group: Group;
  productId: string;
  colorId: string;
  pinFinish?: PinFinish;
  lease: AssetLease;
  proxy?: ReturnType<typeof connectorProxy>;
};

export function eyePinFinish(state: SemanticDesignState, id: string, productId: string) {
  if (!isLicheraResin(productId)) return undefined;
  const parentId = state.attachments.find(edge => edge.childInstance === id)?.parentInstance;
  const parent = state.instances.find(instance => instance.id === parentId);
  return parent && isJumpRing(parent.productId) ? { productId: parent.productId, colorId: parent.colorId } : undefined;
}

export function createAssembly(root: Group, provider: AssetProvider) {
  const entries = new Map<string, Entry>();
  function remove(id: string) {
    const entry = entries.get(id);
    if (!entry) return;
    entry.clearOutline?.();
    root.remove(entry.group);
    entry.lease.release();
    entry.proxy?.geometry.dispose();
    entry.proxy?.material.dispose();
    entries.delete(id);
  }
  return {
    dispose() {
      for (const id of entries.keys()) remove(id);
    },
    /** The groups physics may move. It must put them back before the next update. */
    parts() {
      return [...entries].map(([id, { group, lease }]) => ({ id, group, linksById: lease.linksById }));
    },
    update(state: SemanticDesignState, poses: ReadonlyMap<string, WorldTransform>, selected: string | null) {
      for (const id of entries.keys()) if (!poses.has(id)) remove(id);
      for (const { id, productId, colorId } of state.instances) {
        const pose = poses.get(id);
        if (!pose) throw new Error('Missing pose for ' + id);
        const pinFinish = eyePinFinish(state, id, productId);
        let entry = entries.get(id);
        if (!entry || entry.productId !== productId || entry.colorId !== colorId || entry.pinFinish?.productId !== pinFinish?.productId ||
            entry.pinFinish?.colorId !== pinFinish?.colorId) {
          const lease = provider.acquire(productId, colorId, pinFinish);
          const group = entry?.group ?? new Group();
          if (entry) {
            entry.clearOutline?.();
            group.remove(entry.lease.object);
            entry.lease.release();
          } else {
            group.userData.instanceId = id;
            root.add(group);
          }
          group.add(lease.object);
          const proxy = entry?.proxy ?? (isJumpRing(productId) ? connectorProxy(productId) : undefined);
          if (proxy && !proxy.parent) group.add(proxy);
          entry = { group, lease, productId, colorId, pinFinish, proxy };
          entries.set(id, entry);
        }
        entry.group.position.fromArray(pose.position);
        entry.group.quaternion.fromArray(pose.rotation);
        if (selected === id) entry.clearOutline ??= outline(entry.lease.object);
        else if (entry.clearOutline) {
          entry.clearOutline();
          entry.clearOutline = undefined;
        }
      }
    },
  };
}
