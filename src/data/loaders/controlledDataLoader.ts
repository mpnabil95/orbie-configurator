/**
 * WP-1 fail-closed controlled-data loader (adapter layer; not domain).
 * Orchestrates: detached inventory -> exact-byte fetch -> SHA-256 verify ->
 * parse -> pure domain validation -> frozen READY context / BLOCKED.
 * GLB buffers are hashed and discarded (rendering is WP-4).
 */
import type { BootstrapResult, Diagnostic, Manifest } from '../../domain/controlledData';
import { assetPaths, buildValidatedContext } from '../../domain/catalogProjection';
import { validateManifestAndStarter } from '../../domain/validateControlledData';
import { checkHybridInventory, checkLetterCalibration, hybridMediaPaths } from '../licheraHybridData';
import { validateDetachedChecksums, type DetachedChecksums } from '../integrity/detachedChecksums';

export interface ByteProvider {
  /** Fetch exact raw bytes for a detached-inventory repoTargetPath. */
  fetchBytes(repoTargetPath: string): Promise<Uint8Array>;
}

export interface HashProvider {
  /** Lowercase hex SHA-256 of exact bytes. */
  sha256Hex(bytes: Uint8Array): Promise<string>;
}

function blocked(code: string, stage: Diagnostic['stage'], path: string, message: string): BootstrapResult {
  return { status: 'BLOCKED', diagnostics: [{ code, stage, path, message }] };
}

function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256HexSubtle(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return bytesToHex(new Uint8Array(digest));
}

/** Browser/Node-subtle hash provider; fails closed when unavailable (Q6). */
export const subtleSha256Provider: HashProvider = {
  async sha256Hex(bytes: Uint8Array): Promise<string> {
    if (typeof crypto === 'undefined' || !crypto.subtle?.digest) {
      throw new Error('WP1-INTEGRITY-SUBTLE-UNAVAILABLE');
    }
    return sha256HexSubtle(bytes);
  },
};

function parseJsonBytes(bytes: Uint8Array, label: string): unknown {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error(`WP1-PARSE-UTF8:${label}`);
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error(`WP1-PARSE-JSON:${label}`);
  }
}

export async function loadControlledData(
  byteProvider: ByteProvider,
  hashProvider: HashProvider = subtleSha256Provider,
): Promise<BootstrapResult> {
  let inventoryBytes: Uint8Array;
  try {
    inventoryBytes = await byteProvider.fetchBytes(
      'src/data/fixtures/real-assets-v1/detached-checksums-wp1.json',
    );
  } catch {
    return blocked('WP1-INGEST-UNREADABLE', 'INGEST', 'detached-checksums-wp1.json', 'Detached checksum inventory is unreadable');
  }

  let inventoryRaw: unknown;
  try {
    inventoryRaw = parseJsonBytes(inventoryBytes, 'detached-checksums-wp1.json');
  } catch (err) {
    const code = err instanceof Error ? err.message.split(':')[0] : 'WP1-PARSE-JSON';
    return blocked(code, 'PARSE', 'detached-checksums-wp1.json', 'Detached checksum inventory failed to parse');
  }
  const inventoryErrors = validateDetachedChecksums(inventoryRaw);
  if (inventoryErrors.length > 0) {
    return { status: 'BLOCKED', diagnostics: inventoryErrors };
  }
  const inventory = inventoryRaw as DetachedChecksums;

  // Verify exact bytes of all 59 staged files; hash and discard media (Q1/Q8).
  const texts = new Map<string, Uint8Array>();
  let totalBytes = 0;
  for (const entry of inventory.files) {
    let bytes: Uint8Array;
    try {
      bytes = await byteProvider.fetchBytes(entry.repoTargetPath);
    } catch {
      return blocked('WP1-INGEST-UNREADABLE', 'INGEST', entry.repoTargetPath, `Staged file unreadable: ${entry.repoTargetPath}`);
    }
    if (bytes.byteLength !== entry.bytes) {
      return blocked(
        'WP1-INTEGRITY-SIZE-MISMATCH',
        'INTEGRITY',
        entry.repoTargetPath,
        `Size mismatch for ${entry.repoTargetPath}: expected ${entry.bytes}, got ${bytes.byteLength}`,
      );
    }
    let actualHash: string;
    try {
      actualHash = await hashProvider.sha256Hex(bytes);
    } catch (err) {
      const code = err instanceof Error && err.message.startsWith('WP1-INTEGRITY-') ? err.message : 'WP1-INTEGRITY-HASH-FAILED';
      return blocked(code, 'INTEGRITY', entry.repoTargetPath, `SHA-256 computation failed for ${entry.repoTargetPath}`);
    }
    if (actualHash !== entry.sha256) {
      return blocked(
        'WP1-INTEGRITY-HASH-MISMATCH',
        'INTEGRITY',
        entry.repoTargetPath,
        `SHA-256 mismatch for ${entry.repoTargetPath}`,
      );
    }
    totalBytes += bytes.byteLength;
    if (entry.role !== 'glb' && entry.role !== 'webp') {
      texts.set(entry.repoTargetPath, bytes);
    }
  }

  let manifestRaw: unknown;
  let starterRaw: unknown;
  try {
    manifestRaw = parseJsonBytes(
      texts.get('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json') as Uint8Array,
      'real-assets-v1_manifest.json',
    );
    starterRaw = parseJsonBytes(
      texts.get('src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json') as Uint8Array,
      'real-assets-v1_starter_v3.json',
    );
  } catch (err) {
    const code = err instanceof Error ? err.message.split(':')[0] : 'WP1-PARSE-JSON';
    return blocked(code, 'PARSE', 'controlled-data', 'Manifest or starter JSON failed to parse');
  }

  const validationErrors = validateManifestAndStarter(manifestRaw, starterRaw);
  if (validationErrors.length > 0) {
    return { status: 'BLOCKED', diagnostics: validationErrors };
  }

  // Detached starter hash must match the manifest's embedded starterPayloadSha256.
  const manifest = manifestRaw as Manifest;
  try {
    checkHybridInventory();
    checkLetterCalibration(manifest.products);
  } catch (error) {
    return blocked('WP1-INTEGRITY-MISMATCH', 'INTEGRITY', 'lichera', String(error));
  }
  const paths = new Set([...manifest.products.flatMap(assetPaths), ...hybridMediaPaths()].map(path => 'public/' + path));
  const assets = inventory.files.filter(entry => entry.role === 'glb' || entry.role === 'webp');
  if (paths.size !== assets.length || assets.some(entry => !paths.has(entry.repoTargetPath))) {
    return blocked('WP1-INTEGRITY-MISMATCH', 'INTEGRITY', 'assetIntegrity.glbFiles', 'Media inventory mismatch');
  }
  const starterEntry = inventory.files.find((f) => f.role === 'starter-v3');
  if (!starterEntry || manifest.assetIntegrity.starterPayloadSha256 !== starterEntry.sha256) {
    return blocked('WP1-INTEGRITY-MISMATCH', 'INTEGRITY', 'assetIntegrity.starterPayloadSha256', 'Embedded starter hash differs from detached inventory');
  }

  try {
    const context = buildValidatedContext(manifest, { verifiedFiles: inventory.files.length, totalBytes });
    return { status: 'READY', context };
  } catch {
    return blocked('WP1-PROJECTION-FAILED', 'PROJECTION', 'catalog', 'Failed to build validated reference-data context');
  }
}
