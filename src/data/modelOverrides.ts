import type { ModelAsset, ModelPreparer } from '../application/catalogPorts';
import { readVerifiedMedia } from './licheraHybridData';
import inventory from './fixtures/real-assets-v1/detached-checksums-wp1.json';
import { subtleSha256Provider } from './loaders/controlledDataLoader';

const RETRY_MS = 120_000;
/** Long enough for a 3D view that started just before the change to finish loading. */
const RELEASE_MS = 60_000;
const DOWNLOAD_TIMEOUT_MS = 30_000;

const bundledModels = Object.fromEntries(inventory.files
  .filter(file => file.role === 'glb').map(file => [file.repoTargetPath.replace(/^public\//, ''), file]));

async function verifyLetterOverride(bytes: ArrayBuffer, baseline: ArrayBuffer) {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const { Mesh } = await import('three');
  const loader = new GLTFLoader();
  async function decode(buffer: ArrayBuffer) {
    const raw = new DataView(buffer);
    if (raw.getUint32(0, true) !== 0x46546c67 || raw.getUint32(16, true) !== 0x4e4f534a) throw new Error('Invalid letter GLB');
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, raw.getUint32(12, true))));
    if (json.images?.length || json.buffers?.some((item: { uri?: unknown }) => item.uri !== undefined) ||
        json.animations?.length || json.skins?.length || json.extensionsRequired?.length) throw new Error('Unsupported letter resources');
    const { scene } = await loader.parseAsync(buffer, '');
    const signature: unknown[] = [];
    try {
      scene.updateMatrixWorld(true);
      scene.traverse(obj => {
        if (!(obj instanceof Mesh)) return;
        const attributes = ['position', 'normal', 'uv'].map(name => {
          const values = obj.geometry.getAttribute(name);
          return values ? Array.from({ length: values.count }, (_, i) =>
            Array.from({ length: values.itemSize }, (_, axis) => values.getComponent(i, axis))) : null;
        });
        const index = obj.geometry.index;
        signature.push([obj.name, obj.matrixWorld.toArray(), attributes, index && Array.from(index.array)]);
      });
      return JSON.stringify(signature.sort((a, b) => String(a).localeCompare(String(b))));
    } finally {
      const resources = new Set<{ dispose(): void }>();
      scene.traverse(obj => {
        if (!(obj instanceof Mesh)) return;
        resources.add(obj.geometry);
        [obj.material].flat().forEach(material => resources.add(material));
      });
      resources.forEach(resource => resource.dispose());
    }
  }
  const [candidate, control] = await Promise.all([decode(bytes), decode(baseline)]);
  if (candidate !== control) throw new Error('Letter geometry, transforms or UVs changed');
}

function modelKey(path: string, { sha256, byteSize }: ModelAsset) {
  return JSON.stringify([path, sha256, byteSize]);
}

type UrlModifier = (url: string) => string;

export interface ModelOverrideOptions {
  readonly baseUrl?: string;
  readonly fetch?: typeof fetch;
  /** Installs the function every 3D loader asks for the real address of a file. */
  readonly install?: (modifier: UrlModifier) => Promise<void>;
}

/**
 * Serves changed models under their old path. Unchanged ones keep coming from this site,
 * so 3D works without the model storage.
 */
export function createModelOverrides({
  baseUrl = import.meta.env.BASE_URL,
  fetch: send = (...args) => globalThis.fetch(...args),
  install = async modifier => { (await import('three')).DefaultLoadingManager.setURLModifier(modifier); },
}: ModelOverrideOptions = {}): ModelPreparer {
  /** Verified files by path, hash and byte size. */
  const files = new Map<string, string>();
  const failedAt = new Map<string, number>();
  let active: ReadonlyMap<string, string> = new Map();
  let installed = false;

  async function load(path: string, { url, sha256, byteSize }: ModelAsset): Promise<boolean> {
    const key = modelKey(path, { url, sha256, byteSize });
    if (files.has(key)) return true;
    const attempt = `${key} ${url}`;
    const last = failedAt.get(attempt);
    if (last !== undefined && Date.now() - last < RETRY_MS) return false;
    try {
      if (!url) throw new Error('the server has no file');
      const response = await send(url, { credentials: 'omit', signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.byteLength !== byteSize) throw new Error('unexpected size');
      if (await subtleSha256Provider.sha256Hex(bytes) !== sha256) throw new Error('unexpected SHA-256');
      if (path.startsWith('assets/glb/lichera/letters/')) {
        await verifyLetterOverride(bytes.buffer, await readVerifiedMedia(baseUrl, path, send));
      }
      if (!files.has(key)) files.set(key, URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' })));
      failedAt.delete(attempt);
      return true;
    } catch (error) {
      if (last === undefined) {
        console.warn(`Using the bundled 3D model for ${path}:`, error instanceof Error ? error.message : error);
      }
      failedAt.set(attempt, Date.now());
      return false;
    }
  }

  function releaseUnused() {
    const candidates = [...files.keys()].filter(sha256 => ![...active.values()].includes(sha256));
    if (!candidates.length) return;
    setTimeout(() => {
      const used = new Set(active.values());
      for (const sha256 of candidates) {
        const file = files.get(sha256);
        if (!file || used.has(sha256)) continue;
        files.delete(sha256);
        URL.revokeObjectURL(file);
      }
    }, RELEASE_MS);
  }

  function resolve(url: string): string {
    const sha256 = url.startsWith(baseUrl) ? active.get(url.slice(baseUrl.length)) : undefined;
    return (sha256 && files.get(sha256)) ?? url;
  }

  return {
    async prepare(assets) {
      const changed = Object.entries(assets).filter(([path, asset]) => bundledModels[path]?.sha256 !== asset.sha256 || bundledModels[path]?.bytes !== asset.byteSize);
      const loaded = await Promise.all(changed.map(([path, asset]) => load(path, asset)));
      let next = new Map(changed.filter((_, index) => loaded[index]).map(([path, asset]) => [path, modelKey(path, asset)]));
      if (next.size && !installed) {
        try {
          await install(resolve);
          installed = true;
        } catch (error) {
          console.warn('Changed 3D models cannot be shown:', error);
          next = new Map();
        }
      }
      return {
        key: next.size ? JSON.stringify([...next].sort(([left], [right]) => left < right ? -1 : 1)) : '',
        activate() {
          active = next;
          releaseUnused();
        },
      };
    },
  };
}
