import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { Box3, Mesh, type Material, Object3D, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildCatalogProjection } from '../domain/catalogProjection';
import { createAssetProvider } from './assetProvider';

const catalog = buildCatalogProjection(JSON.parse(readFileSync('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json','utf8')));
function setup(withNodes = false) {
  const loader = new GLTFLoader();
  const load = vi.spyOn(GLTFLoader.prototype,'loadAsync').mockImplementation(async url => {
    const bytes = readFileSync(url.replace('/test/', 'public/'));
    const gltf = await loader.parseAsync(new Uint8Array(bytes).buffer,'');
    if (withNodes && url.endsWith('Connector_01.glb')) {
      for (const anchor of catalog.products[3].anchors) {
        const node = new Object3D();
        node.name = anchor.optionalGlbNodeName;
        if (anchor.id === 'inner') node.position.fromArray(anchor.position).divideScalar(10);
        gltf.scene.add(node);
      }
    }
    return gltf;
  });
  return { provider: createAssetProvider(catalog,'/test/'), load };
}

it('WP4-SC-01/02 parses ten real GLBs once, preserves pivots and applies approved calibration', async () => {
  const { provider,load } = setup();
  const pending = provider.preload();
  expect(provider.preload()).toBe(pending);
  const issues = await pending;
  expect(issues).toHaveLength(32);
  expect(issues.every(i => i.code === 'OPTIONAL_NODE_MISSING')).toBe(true);
  expect(load.mock.calls.map(args => args[0])).toEqual(catalog.products.map(p => '/test/' + p.glbPath));
  for (const p of catalog.products) {
    const lease = provider.acquire(p.id,p.defaultColorId);
    const root = lease.object;
    expect(root.scale.toArray()).toEqual([10,10,10]);
    if (p.glbPath.endsWith('Charm_01.glb')) {
      root.updateMatrixWorld(true);
      const center = new Vector3(-.0034,.018,0).applyMatrix4(root.matrixWorld);
      expect(center.x).toBeCloseTo(0, 9);
      expect(center.y).toBeCloseTo(.18, 9);
    } else {
      expect(root.position.x).toBe(0);
      expect(root.position.y).toBe(0);
    }
    const box = new Box3().setFromObject(root,true);
    const center = box.getCenter(new Vector3());
    if (p.glbPath.endsWith('Charm_02.glb')) {
      expect(root.position.z).toBe(.014149593521946913);
      expect(center.z).toBeCloseTo(0,10);
      expect(box.getSize(new Vector3()).y).toBeCloseTo(.198300834,7);
      expect(root.getObjectByName('Charm_MoonStar_02')?.quaternion.toArray())
        .toEqual([.7071068286895752,0,0,.7071068286895752]);
    } else expect(root.position.z).toBe(0);
    if (p.glbPath.endsWith('Base_01.glb')) expect(center.y).toBeCloseTo(.0130851613,8);

    lease.release();
  }
  provider.dispose();
});

it('WP4-SC-02 compares available optional nodes in normalized space', async () => {
  const { provider } = setup(true);
  const issues = await provider.preload();
  expect(issues.filter(i => i.productId === catalog.products[3].id)).toEqual([
    { productId: catalog.products[3].id, anchorId:'outer', code:'OPTIONAL_NODE_MISMATCH' },
  ]);
  provider.dispose();
});

it('WP4-SC-03/07 isolates 44 PBR overrides and releases shared geometry after final lease', async () => {
  const { provider } = setup();
  await provider.preload();
  let count = 0;
  for (const product of catalog.products) {
    const first = provider.acquire(product.id,product.defaultColorId);
    const mesh = first.object.getObjectByProperty('isMesh',true) as Mesh;
    const dispose = vi.spyOn(mesh.geometry,'dispose');
    for (const color of product.allowedColors) {
      const lease = provider.acquire(product.id,color.colorId);
      const other = lease.object.getObjectByProperty('isMesh',true) as Mesh;
      expect(other.geometry).toBe(mesh.geometry);
      expect(other.material).not.toBe(mesh.material);
      lease.object.traverse(child => {
        if (!(child instanceof Mesh)) return;
        expect('#' + child.material.color.getHexString()).toBe(color.hex.toLowerCase());
        expect(child.material.metalness).toBe(color.metalness);
        expect(child.material.roughness).toBe(color.roughness);
      });
      const release = vi.spyOn(other.material as Material,'dispose');
      lease.release();
      lease.release();
      expect(release).toHaveBeenCalledTimes(1);
      count++;
    }
    expect(dispose).not.toHaveBeenCalled();
    if (product === catalog.products.at(-1)) {
      provider.dispose();
      expect(dispose).not.toHaveBeenCalled();
      first.release();
      expect(dispose).toHaveBeenCalledTimes(1);
    } else first.release();
  }
  expect(count).toBe(44);
});

it('WP4-SC-07 closes on load failure or teardown during preload', async () => {
  const { provider,load } = setup();
  load.mockRejectedValueOnce(Error('failed'));
  await expect(provider.preload()).rejects.toThrow('failed');
  expect(() => provider.acquire('unknown','unknown')).toThrow();
  load.mockRestore();
  const late = setup().provider;
  const pending = late.preload();
  late.dispose();
  await expect(pending).rejects.toThrow('closed');
});
