import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  fitAnatomyCamera,
  normalizeAnatomyScene,
} from './anatomyPreviewMath';

function makeBoxModel(width: number, height: number, depth: number) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const material = new THREE.MeshStandardMaterial();
  const mesh = new THREE.Mesh(geometry, material);
  const source = new THREE.Group();
  source.add(mesh);
  return { source, geometry, material, mesh };
}

describe('anatomyPreviewMath', () => {
  it('centers and uniformly normalizes a model by its largest dimension', () => {
    const { source, geometry, material } = makeBoxModel(2, 1, 0.5);
    const { object, size } = normalizeAnatomyScene(source);

    expect(size.x).toBeCloseTo(1, 5);
    expect(size.y).toBeCloseTo(0.5, 5);
    expect(size.z).toBeCloseTo(0.25, 5);

    const box = new THREE.Box3().setFromObject(object);
    const center = box.getCenter(new THREE.Vector3());
    expect(center.length()).toBeLessThan(0.001);

    geometry.dispose();
    material.dispose();
  });

  it('keeps an already upright Charm_02 framing without an extra X rotation', () => {
    const { source, geometry, material } = makeBoxModel(1, 2, 0.1);
    const { object, size } = normalizeAnatomyScene(source);

    expect(size.y).toBeGreaterThan(size.z);
    expect(size.y).toBeCloseTo(1, 5);
    expect(size.z).toBeCloseTo(0.05, 5);
    expect(object.children[0]?.rotation.x ?? 0).toBeCloseTo(0, 5);

    geometry.dispose();
    material.dispose();
  });

  it('fits the camera so a tall model fills about 64% of vertical view height', () => {
    const camera = new THREE.PerspectiveCamera(32, 800 / 600, 0.1, 100);
    const size = new THREE.Vector3(0.5, 0.64, 0.1);

    const distance = fitAnatomyCamera(camera, size, 800, 600);
    const visibleHeight =
      2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fillRatio = size.y / visibleHeight;

    expect(fillRatio).toBeGreaterThan(0.6);
    expect(fillRatio).toBeLessThan(0.68);
    expect(camera.position.z).toBeGreaterThan(0);
  });

  it('normalizes a complete chain and leaves leased authored materials untouched', () => {
    const { source, geometry, material, mesh } = makeBoxModel(1, 1, 1);
    const link = mesh.clone();
    link.position.y = 3;
    source.add(link);
    const { object, size } = normalizeAnatomyScene(source);
    expect(object.children[0].children).toHaveLength(2);
    expect(size.y).toBeCloseTo(1);
    expect(size.x).toBeCloseTo(0.25);
    expect(object.children[0].children[0]).toMatchObject({ material });
    expect(link.position.y).toBe(3);
    geometry.dispose();
    material.dispose();
  });
});
