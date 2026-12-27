import { DefaultLoadingManager, Group, Mesh, MeshStandardMaterial, Quaternion, Texture, Vector3,
  type BufferGeometry } from 'three';
import { LARGE_RING } from '../domain/semanticGraph';
import { assembleChain } from './chainAssembly';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CatalogProjection, Product } from '../domain/controlledData';
import { inclusionPath, licheraRecipe, readVerifiedMedia } from '../data/licheraHybridData';
import { createHybridBatches, decorateHybrid, hybridTextures, inclusionGeometry, isProceduralCotton, prepareLetterShell, webpTexture } from './licheraHybrid';

export type AssetDiagnostic = Readonly<{
  productId: string;
  anchorId: string;
  code: 'OPTIONAL_NODE_MISSING' | 'OPTIONAL_NODE_MISMATCH';
}>;
export type AssetRequest = Readonly<{ productId: string; colorId: string }>;
export type PinFinish = Readonly<{ productId: string; colorId: string }>;
export type AssetLease = Readonly<{ object: Group; linksById?: ReadonlyMap<string, Group>; release(): void }>;
export type AssetReservation = Readonly<{ diagnostics: readonly AssetDiagnostic[]; release(): void }>;
export interface AssetProvider {
  prepare(requests: readonly AssetRequest[]): Promise<AssetReservation>;
  acquire(productId: string, colorId: string, pinFinish?: PinFinish): AssetLease;
  dispose(): void;
}

export function releaseTemplate(root: Group) {
  const resources = new Set<{ dispose(): void }>();
  const images = new Set<ImageBitmap>();
  root.traverse(mesh => {
    if (!(mesh instanceof Mesh)) return;
    resources.add(mesh.geometry);
    for (const material of [mesh.material].flat()) {
      resources.add(material);
      for (const value of Object.values(material)) {
        if (!(value instanceof Texture)) continue;
        resources.add(value);
        if (typeof value.image?.close === 'function') images.add(value.image as ImageBitmap);
      }
    }
  });
  resources.forEach(resource => resource.dispose());
  images.forEach(bitmap => bitmap.close());
}

function checkNodes(product: Product, root: Group): AssetDiagnostic[] {
  if (product.series) return [];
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

type Resource<T> = {
  references: number;
  value?: T;
  pending: Promise<T>;
};

function resourceCache<T>(dispose: (value: T) => void) {
  const entries = new Map<string, Resource<T>>();
  function collect(key: string, entry: Resource<T>) {
    if (entry.references || entry.value === undefined) return;
    entries.delete(key);
    dispose(entry.value);
    entry.value = undefined;
  }
  function retain(key: string, entry: Resource<T>) {
    entry.references++;
    let released = false;
    return {
      ready: entry.pending,
      release() {
        if (released) return;
        released = true;
        entry.references--;
        collect(key, entry);
      },
    };
  }
  return {
    prepare(key: string, load: () => Promise<T>) {
      let entry = entries.get(key);
      if (!entry) {
        const fresh: Resource<T> = {
          references: 0,
          pending: load().then(value => {
            fresh.value = value;
            collect(key, fresh);
            return value;
          }, error => {
            entries.delete(key);
            throw error;
          }),
        };
        entries.set(key, fresh);
        entry = fresh;
      }
      return retain(key, entry);
    },
    acquire(key: string) {
      const entry = entries.get(key);
      if (entry?.value === undefined) throw new Error('Unprepared 3D resource: ' + key);
      return { value: entry.value, release: retain(key, entry).release };
    },
  };
}

export function createAssetProvider(
  catalog: CatalogProjection, baseUrl: string, readMedia = (path: string) => readVerifiedMedia(baseUrl, path),
): AssetProvider {
  const loader = new GLTFLoader();
  const models = resourceCache<Group>(releaseTemplate);
  const textures = resourceCache<Texture>(texture => texture.dispose());
  const particles = resourceCache<BufferGeometry>(geometry => geometry.dispose());
  const batches = createHybridBatches();
  const reservations = new Set<() => void>();
  const proceduralReleases = new Set<() => void>();
  let closed = false;

  async function load(product: Product, path: string) {
    const url = baseUrl + path;
    const overridden = DefaultLoadingManager.resolveURL(url) !== url;
    const { scene } = await (product.series && !overridden ? loader.parseAsync(await readMedia(path), '') : loader.loadAsync(url));
    const root = new Group();
    root.add(scene);
    root.scale.setScalar(1000 * catalog.coordinateSystem.mmToSceneScale);
    try {
      if (path === 'assets/glb/Charm_01.glb') {
        const bail = new Vector3(-0.034, 0.180, 0);
        root.rotation.z = -12.262979 * Math.PI / 180;
        root.position.set(0, 0.180, 0).sub(bail.applyQuaternion(root.quaternion));
      }
      if (path === 'assets/glb/Charm_02.glb') root.position.z = 0.014149593521946913;
      if (product.series) prepareLetterShell(root);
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
    } catch (error) {
      releaseTemplate(root);
      throw error;
    }
  }

  async function loadParticle(path: string) {
    const { scene } = await loader.parseAsync(await readMedia(path), '');
    try {
      return inclusionGeometry(scene);
    } finally {
      releaseTemplate(scene);
    }
  }

  function selection(productId: string, colorId: string) {
    const product = catalog.productById[productId];
    const color = product?.allowedColors.find(color => color.colorId === colorId);
    if (closed || !product || !color) throw new Error('Unavailable asset or color: ' + productId);
    const recipe = product.series && licheraRecipe(colorId);
    if (product.series && !recipe) throw new Error('Missing LICHÉRA recipe: ' + colorId);
    return { product, color, recipe };
  }

  return {
    async prepare(requests) {
      const held: (() => void)[] = [];
      function hold<T>({ ready, release }: { ready: Promise<T>; release(): void }) {
        held.push(release);
        return ready;
      }
      function release() {
        reservations.delete(release);
        held.splice(0).forEach(done => done());
      }
      if (closed) throw new Error('Asset provider closed');
      reservations.add(release);
      try {
        const distinct = new Map(requests.map(request => [JSON.stringify([request.productId, request.colorId]), request]));
        const diagnostics = await Promise.all([...distinct.values()].map(async ({ productId, colorId }) => {
          const { product, recipe } = selection(productId, colorId);
          const model = hold(models.prepare(product.glbPath, () => load(product, product.glbPath)));
          if (recipe) {
            const { maps } = hybridTextures(recipe, colorId);
            const mapsReady = maps.map(({ key, path, wrapping, layer }) => hold(textures.prepare(key,
              async () => webpTexture(await readMedia(path), wrapping, layer === 'metalness'))));
            await Promise.all([...mapsReady, model, ...(isProceduralCotton(recipe) ? [] : (recipe.inclusions?.models ?? []).map(ref => {
              const path = inclusionPath(ref);
              return hold(particles.prepare(path, () => loadParticle(path)));
            }))]);
          }
          const root = await model;
          return closed ? [] : checkNodes(product, root);
        }));
        if (closed) throw new Error('Asset provider closed');
        return { diagnostics: diagnostics.flat(), release };
      } catch (error) {
        release();
        throw error;
      }
    },
    acquire(productId, colorId, pinFinish) {
      const { product, color, recipe } = selection(productId, colorId);
      const held: (() => void)[] = [];
      function hold<T>({ value, release }: { value: T; release(): void }) {
        held.push(release);
        return value;
      }
      const materialClones = new Map<MeshStandardMaterial, MeshStandardMaterial>();
      let hybridRelease: (() => void) | undefined;
      function releaseHybrid() {
        proceduralReleases.delete(releaseHybrid);
        hybridRelease?.();
        hybridRelease = undefined;
      }
      function release() {
        releaseHybrid();
        materialClones.forEach(material => material.dispose());
        materialClones.clear();
        held.splice(0).forEach(done => done());
      }
      try {
        const root = hold(models.acquire(product.glbPath));
        const chain = product.chainLinks && assembleChain(root, product.chainLinks);
        const object = chain?.object ?? root.clone(true);
        if (recipe) {
          const parent = catalog.productById[pinFinish?.productId ?? LARGE_RING];
          const pin = parent.allowedColors.find(finish => finish.colorId === (pinFinish?.colorId ?? 'silver'));
          if (!pin) throw new Error('Unavailable jump-ring finish');
          const { maps } = hybridTextures(recipe, colorId);
          const layers = new Map(maps.map(map => map.key).map(key => [key, hold(textures.acquire(key))]));
          const inclusions = isProceduralCotton(recipe)
            ? []
            : (recipe.inclusions?.models ?? []).map(path => hold(particles.acquire(inclusionPath(path))));
          hybridRelease = decorateHybrid(object, productId, colorId, recipe, pin, layers, inclusions, batches);
          if (isProceduralCotton(recipe) || recipe.inclusions?.placementMode === 'full-letter-stars'
            || recipe.inclusions?.placementMode === 'bottom-shards' || recipe.letterFrontShell.wrap === 'rose-split' || recipe.letterFrontShell.wrap === 'pearl-ivory') {
            proceduralReleases.add(releaseHybrid);
          }
        } else {
          function tint(source: MeshStandardMaterial) {
            let material = materialClones.get(source);
            if (!material) {
              material = source.clone();
              material.color.set(color.hex);
              material.metalness = color.metalness;
              material.roughness = color.roughness;
              if (color.colorId === 'putih' && 'clearcoat' in material) material.clearcoat = 0;
              materialClones.set(source, material);
            }
            return material;
          }
          object.traverse(mesh => {
            if (mesh instanceof Mesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(tint) : tint(mesh.material);
          });
        }
        return { object, linksById: chain?.linksById, release };
      } catch (error) {
        release();
        throw error;
      }
    },
    dispose() {
      if (closed) return;
      closed = true;
      proceduralReleases.forEach(release => release());
      reservations.forEach(release => release());
      batches.dispose();
    },
  };
}
