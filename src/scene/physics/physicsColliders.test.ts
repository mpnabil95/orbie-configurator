import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { Box3, BoxGeometry, Group, Mesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildCatalogProjection } from '../../domain/catalogProjection';
import { assembleChain } from '../chainAssembly';
import { buildColliders, collectPoints, type ColliderSpec } from './physicsColliders';

// Node has no image decoder. Read the embedded PNG header for loader tests.
beforeAll(() => {
  vi.stubGlobal('self', globalThis);
  vi.stubGlobal('createImageBitmap', async (blob: Blob) => {
    const header = new DataView(await blob.arrayBuffer());
    return { width: header.getUint32(16), height: header.getUint32(20) };
  });
});
afterAll(() => vi.unstubAllGlobals());

const catalog = buildCatalogProjection(JSON.parse(
  readFileSync('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json', 'utf8')));

function expectValid(spec: ColliderSpec) {
  if (spec.shape === 'hull') {
    expect(spec.points.length / 3).toBeGreaterThanOrEqual(4);
    expect(spec.points.length / 3).toBeLessThanOrEqual(26);
    expect([...spec.points].every(Number.isFinite)).toBe(true);
    return;
  }
  expect(spec.position.every(Number.isFinite)).toBe(true);
  expect(spec.radius).toBeGreaterThan(0);
  if (spec.shape === 'capsule') expect(spec.halfHeight).toBeGreaterThan(0);
  else expect(spec.halfExtents.every(value => value > 0)).toBe(true);
}

it('derives finite primitive colliders for every catalog product', async () => {
  const loader = new GLTFLoader();
  for (const product of catalog.products) {
    const { scene } = await loader.parseAsync(new Uint8Array(readFileSync('public/' + product.glbPath)).buffer, '');
    scene.scale.setScalar(10);
    const template = new Group().add(scene);
    const body = product.chainLinks
      ? assembleChain(template, product.chainLinks).linksById.get(product.chainLinks.links[0].id)!
      : template;
    const colliders = buildColliders(product, collectPoints(body));
    expect(colliders.length, product.id).toBeGreaterThan(0);
    colliders.forEach(expectValid);
    template.traverse(part => {
      if (!(part instanceof Mesh)) return;
      part.geometry.dispose();
      [part.material].flat().forEach(material => material.dispose());
    });
  }
});

it('leaves ring holes open and matches the wire centreline', () => {
  const colliders = buildColliders(catalog.productById['connector-01-jump-ring-10mm'], []);
  expect(colliders).toHaveLength(10);
  for (const spec of colliders) {
    if (spec.shape !== 'capsule') throw Error('Expected capsule');
    // Segment midpoints sit just inside the 4.55 mm centreline radius.
    expect(Math.hypot(spec.position[0], spec.position[1])).toBeCloseTo(.455 * Math.cos(Math.PI / 10), 6);
    expect(spec.radius).toBeCloseTo(.045, 6);
  }
});

it('collects points in the group frame and skips pins and pick proxies', () => {
  const group = new Group();
  group.position.set(5, 5, 5);
  const mesh = new Mesh(new BoxGeometry(1, 1, 1));
  const pin = new Mesh(new BoxGeometry(9, 9, 9));
  pin.name = 'top_eye_pin';
  const proxy = new Mesh(new BoxGeometry(9, 9, 9));
  proxy.userData.isPickProxy = true;
  group.add(mesh, pin, proxy);
  const size = new Box3().setFromPoints(collectPoints(group));
  expect(size.min.distanceTo(new Vector3(-.5, -.5, -.5))).toBeLessThan(1e-6);
  expect(size.max.distanceTo(new Vector3(.5, .5, .5))).toBeLessThan(1e-6);
});
