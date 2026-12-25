import type { ModelAsset, ModelPreparer } from '../application/catalogPorts';
import inventory from './fixtures/real-assets-v1/detached-checksums-wp1.json';
import { subtleSha256Provider } from './loaders/controlledDataLoader';

const RETRY_MS = 120_000;
/** Long enough for a 3D view that started just before the change to finish loading. */
const RELEASE_MS = 60_000;
const DOWNLOAD_TIMEOUT_MS = 30_000;

const bundledHashes: Readonly<Record<string, string>> = Object.fromEntries(inventory.files
  .filter(file => file.role === 'glb').map(file => [file.repoTargetPath.replace(/^public\//, ''), file.sha256]));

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
  /** Verified files by SHA-256. */
  const files = new Map<string, string>();
  const failedAt = new Map<string, number>();
  let active: ReadonlyMap<string, string> = new Map();
  let installed = false;

  async function load(path: string, { url, sha256, byteSize }: ModelAsset): Promise<boolean> {
    if (files.has(sha256)) return true;
    const attempt = `${sha256} ${url}`;
    const last = failedAt.get(attempt);
    if (last !== undefined && Date.now() - last < RETRY_MS) return false;
    try {
      if (!url) throw new Error('the server has no file');
      const response = await send(url, { credentials: 'omit', signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.byteLength !== byteSize) throw new Error('unexpected size');
      if (await subtleSha256Provider.sha256Hex(bytes) !== sha256) throw new Error('unexpected SHA-256');
      if (!files.has(sha256)) files.set(sha256, URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' })));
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
      const changed = Object.entries(assets).filter(([path, asset]) => bundledHashes[path] !== asset.sha256);
      const loaded = await Promise.all(changed.map(([path, asset]) => load(path, asset)));
      let next = new Map(changed.filter((_, index) => loaded[index]).map(([path, asset]) => [path, asset.sha256]));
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
