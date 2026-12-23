import { Group, Mesh, MeshStandardMaterial, Quaternion, Texture, Vector3 } from 'three';
import { LARGE_RING } from '../domain/semanticGraph';
import { assetPaths } from '../domain/catalogProjection';
import { assembleChain } from './chainAssembly';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CatalogProjection, Product } from '../domain/controlledData';

export type AssetDiagnostic = Readonly<{
  productId: string;
  anchorId: string;
  code: 'OPTIONAL_NODE_MISSING' | 'OPTIONAL_NODE_MISMATCH';
}>;
export type AssetLease = Readonly<{ object: Group; linksById?: ReadonlyMap<string, Group>; release(): void }>;
export interface AssetProvider {
  preload(): Promise<readonly AssetDiagnostic[]>;
  acquire(productId: string, colorId: string, pinFinish?: string): AssetLease;
  dispose(): void;
}

function releaseTemplate(root: Group) {
  const resources = new Set<{ dispose(): void }>();
  root.traverse(mesh => {
    if (!(mesh instanceof Mesh)) return;
    resources.add(mesh.geometry);
    for (const material of [mesh.material].flat()) {
      resources.add(material);
      for (const value of Object.values(material)) if (value instanceof Texture) resources.add(value);
    }
  });
  resources.forEach(resource => resource.dispose());
}

function checkNodes(product: Product, root: Group): AssetDiagnostic[] {
  root.updateMatrixWorld(true);
  const issues: AssetDiagnostic[] = [];
  for (const anchor of product.anchors) {
    const node = root.getObjectByName(anchor.optionalGlbNodeName);
    if (node) {
      const distance = node.getWorldPosition(new Vector3()).distanceTo(new Vector3().fromArray(anchor.position));
      const angle = node.getWorldQuaternion(new Quaternion()).angleTo(new Quaternion().fromArray(anchor.rotation));
      if (distance <= 1e-6 && angle <= 1e-6) continue;
    }
    issues.push({ productId: product.id, anchorId: anchor.id,
      code: node ? 'OPTIONAL_NODE_MISMATCH' : 'OPTIONAL_NODE_MISSING' });
  }
  return issues;
}

export function createAssetProvider(catalog: CatalogProjection, baseUrl: string): AssetProvider {
  const loader = new GLTFLoader();
  const cache = new Map<string, { root: Group; references: number }>();
  let pending: Promise<readonly AssetDiagnostic[]> | undefined;
  let closed = false;
  let ready = false;

  function collect(id: string) {
    const entry = cache.get(id);
    if (closed && entry && entry.references === 0) {
      cache.delete(id);
      releaseTemplate(entry.root);
    }
  }

  function dispose() {
    closed = true;
    for (const id of cache.keys()) collect(id);
  }

  async function load(product: Product, path: string) {
    const { scene } = await loader.loadAsync(baseUrl + path);
    const root = new Group();
    root.add(scene);
    root.scale.setScalar(1000 * catalog.coordinateSystem.mmToSceneScale);
    if (path === 'assets/glb/Charm_01.glb') {
      const bail = new Vector3(-0.034, 0.180, 0);
      root.rotation.z = -12.262979 * Math.PI / 180;
      root.position.set(0, 0.180, 0).sub(bail.applyQuaternion(root.quaternion));
    }
    // Authored node already rotates the crescent upright. Align only its depth midplane.
    if (path === 'assets/glb/Charm_02.glb') root.position.z = 0.014149593521946913;
    if (closed) {
      releaseTemplate(root);
      throw new Error('Asset provider closed');
    }
    cache.set(path, { root, references: 0 });
    let meshes = 0;
    root.traverse(mesh => {
      if (!(mesh instanceof Mesh)) return;
      meshes++;
      if (![mesh.material].flat().every(m => m instanceof MeshStandardMaterial)) {
        throw new Error('Unsupported material on ' + product.id);
      }
    });
    if (!meshes) throw new Error('Empty asset ' + product.id);
    return root;
  }

  return {
    dispose,
    preload() {
      if (closed) return Promise.reject(new Error('Asset provider closed'));
      if (pending) return pending;
      const templates = new Map<string, Promise<Group>>();
      pending = Promise.all(catalog.products.flatMap(product => assetPaths(product).map(async path => {
        const template = templates.get(path) ?? load(product,path);
        templates.set(path, template);
        return checkNodes(product, await template);
      }))).then(issues => {
        ready = true;
        return issues.flat();
      }).catch(error => {
        dispose();
        throw error;
      });
      return pending;
    },
    acquire(productId, colorId, pinFinish) {
      const product = catalog.productById[productId];
      const path = product?.variantPaths ? product.variantPaths[colorId] : product?.glbPath;
      const entry = cache.get(path);
      const color = catalog.productById[productId]?.allowedColors.find(c => c.colorId === colorId);
      if (!ready || closed || !entry || !color) throw new Error('Unavailable asset or color: ' + productId);
      const pin = pinFinish && catalog.productById[LARGE_RING].allowedColors.find(c => c.colorId === pinFinish);
      const finish = product.variantPaths && pin ? pin : color;
      const { hex, metalness, roughness } = finish;
      const chain = product.chainLinks && assembleChain(entry.root, product.chainLinks);
      const object = chain?.object ?? entry.root.clone(true);
      const materials = new Map<MeshStandardMaterial, MeshStandardMaterial>();
      function tint(source: MeshStandardMaterial) {
        let material = materials.get(source);
        if (!material) {
          material = source.clone();
          material.color.set(hex);
          material.metalness = metalness;
          material.roughness = roughness;
          if (finish.colorId === 'putih' && 'clearcoat' in material) material.clearcoat = 0;
          materials.set(source, material);
        }
        return material;
      }
      object.traverse(mesh => {
        if (mesh instanceof Mesh) {
          if (product.variantPaths && (!pin || !mesh.name.endsWith('_Top_EyePin'))) return;
          mesh.material = Array.isArray(mesh.material) ? mesh.material.map(tint) : tint(mesh.material);
        }
      });
      entry.references++;
      let released = false;
      return { object, linksById: chain?.linksById, release() {
        if (released) return;
        released = true;
        materials.forEach(material => material.dispose());
        entry.references--;
        collect(path);
      } };
    },
  };
}
