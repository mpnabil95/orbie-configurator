import * as THREE from 'three';

export const ANATOMY_PREVIEW_FIT = {
  heightFill: 0.64,
  widthFill: 0.72,
  fov: 32,
} as const;

export interface NormalizedAnatomyModel {
  readonly object: THREE.Group;
  readonly size: THREE.Vector3;
}

/**
 * Pusatkan pivot dan normalisasi ukuran berdasarkan dimensi terbesar.
 * Clone secara default agar template pemuat tetap utuh. Pemegang lease dapat memakai objeknya langsung.
 *
 * Aset Charm_02.glb pada real-assets-v1 sudah memiliki orientasi tegak:
 * bounding box aslinya tipis di sumbu Z dan tinggi di sumbu Y. Rotasi X
 * tambahan justru membuat bulan/sabit tampak rebah seperti cincin datar.
 */
export function normalizeAnatomyScene(source: THREE.Object3D, clone = true): NormalizedAnatomyModel {
  const content = clone ? source.clone(true) : source;

  content.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(content);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDimension = Math.max(size.x, size.y, size.z, 0.0001);
  const scale = 1 / maxDimension;

  // Pindahkan konten sehingga pusat bounding box berada di origin parent.
  content.position.sub(center);

  const object = new THREE.Group();
  object.add(content);
  object.scale.setScalar(scale);
  object.updateMatrixWorld(true);

  return {
    object,
    size: size.multiplyScalar(scale),
  };
}

/**
 * Fit kamera perspektif secara statis. Tidak ada orbit/zoom interaktif.
 * Objek ditargetkan mengisi ~64% tinggi viewport dan tidak melebihi ~72% lebar.
 */
export function fitAnatomyCamera(
  camera: THREE.PerspectiveCamera,
  size: THREE.Vector3,
  viewportWidth: number,
  viewportHeight: number,
): number {
  if (viewportWidth <= 0 || viewportHeight <= 0) {
    return camera.position.z;
  }

  const aspect = viewportWidth / viewportHeight;
  camera.fov = ANATOMY_PREVIEW_FIT.fov;

  const halfFovTan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const verticalDistance = size.y / ANATOMY_PREVIEW_FIT.heightFill / (2 * halfFovTan);
  const horizontalDistance =
    size.x / ANATOMY_PREVIEW_FIT.widthFill / (2 * halfFovTan * aspect);

  const distance =
    Math.max(verticalDistance, horizontalDistance, 0.1) + Math.max(size.z, 0) / 2;

  camera.aspect = aspect;
  camera.position.set(0, 0, distance);
  camera.lookAt(0, 0, 0);
  camera.near = Math.max(0.01, distance / 50);
  camera.far = Math.max(distance * 20, 10);
  camera.updateProjectionMatrix();

  return distance;
}
