/**
 * Browser byte provider (WP-1): fetches exact file bytes over HTTP.
 * - JSON fixtures: bundled via Vite `?url` (raw bytes, no lossy re-serialization)
 * - GLBs: `${import.meta.env.BASE_URL}<assets/glb/...>` from public/ (verbatim copy)
 * Never uses text()/json() before hashing.
 */
import type { ByteProvider } from './controlledDataLoader';

import inventoryUrl from '../fixtures/real-assets-v1/detached-checksums-wp1.json?url';
import manifestUrl from '../fixtures/real-assets-v1/real-assets-v1_manifest.json?url';
import starterUrl from '../fixtures/real-assets-v1/real-assets-v1_starter_v3.json?url';

import cavityUrl from '../fixtures/real-assets-v1/lichera_cavity_points.json?url';
import recipesUrl from '../fixtures/real-assets-v1/lichera_design_recipes.json?url';

const JSON_URLS: Readonly<Record<string, string>> = {
  'src/data/fixtures/real-assets-v1/lichera_cavity_points.json': cavityUrl,
  'src/data/fixtures/real-assets-v1/lichera_design_recipes.json': recipesUrl,
  'src/data/fixtures/real-assets-v1/detached-checksums-wp1.json': inventoryUrl,
  'src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json': manifestUrl,
  'src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json': starterUrl,
};

async function fetchExactBytes(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

export function createBrowserByteProvider(): ByteProvider {
  return {
    async fetchBytes(repoTargetPath: string): Promise<Uint8Array> {
      const jsonUrl = JSON_URLS[repoTargetPath];
      if (jsonUrl) {
        return fetchExactBytes(jsonUrl);
      }
      if (repoTargetPath.startsWith('public/')) {
        // repoTargetPath "public/assets/glb/X.glb" -> BASE_URL + "assets/glb/X.glb"
        const assetPath = repoTargetPath.slice('public/'.length);
        return fetchExactBytes(`${import.meta.env.BASE_URL}${assetPath}`);
      }
      throw new Error(`No byte route for ${repoTargetPath}`);
    },
  };
}
