/**
 * Detached SHA-256 inventory (ASSET-STAGE-01) typed contract + pure
 * structural validation. The inventory file itself is hash-pinned at
 * test level (tests/bootstrap/wp1-integrity.test.mjs, Q2 hardening).
 */
import type { Diagnostic } from '../../domain/controlledData';

export interface DetachedFileEntry {
  readonly stagingPath: string;
  readonly repoTargetPath: string;
  readonly bytes: number;
  readonly revision: string;
  readonly sha256: string;
  readonly role: string;
}

export interface DetachedChecksums {
  readonly schema: string;
  readonly decisionId: string;
  readonly approvedDateWib: string;
  readonly catalogId: string;
  readonly catalogVersion: string;
  readonly starterId: string;
  readonly fixtureVersion: string;
  readonly designSchemaVersion: number;
  readonly status: string;
  readonly sourceImmutabilityNote: string;
  readonly totalStagedFiles: number;
  readonly totalGlbBytes: number;
  readonly files: readonly DetachedFileEntry[];
}

const jsonPins = {
  manifest: '2e752889d4cf84817d8768bf1673907dc7f491c9d276ac2f33fcd5eebcf009fe',
  'starter-v3': '6b4d026f56a717b2bb40d4c69c374c5691467aa5f33fd02dba2f3f2c1a65acbe',
} as const;

const SHA256_HEX_RE = /^[0-9a-f]{64}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function diag(path: string, message: string): Diagnostic {
  return { code: 'WP1-SCHEMA-INVALID', stage: 'SCHEMA', path, message };
}

/** Pure structural validation of the parsed detached inventory. */
export function validateDetachedChecksums(raw: unknown): Diagnostic[] {
  const errors: Diagnostic[] = [];
  if (!isRecord(raw)) {
    return [diag('$', 'Detached checksums root must be an object')];
  }
  const required = [
    'schema', 'decisionId', 'approvedDateWib', 'catalogId', 'catalogVersion',
    'starterId', 'fixtureVersion', 'designSchemaVersion', 'status',
    'sourceImmutabilityNote', 'totalStagedFiles', 'totalGlbBytes', 'files',
  ] as const;
  for (const key of required) {
    if (!(key in raw)) errors.push(diag(`$.${key}`, `Missing field ${key} in detached checksums`));
  }
  const expectedConstants: ReadonlyArray<readonly [string, unknown]> = [
    ['schema', 'orbie-detached-checksums-wp1-v1'],
    ['decisionId', 'ASSET-STAGE-01'],
    ['catalogId', 'real-assets-v1'],
    ['catalogVersion', '1.4.0'],
    ['starterId', 'bag-charm-real-asset-starter'],
    ['fixtureVersion', '2.4.0'],
    ['designSchemaVersion', 3],
    ['status', 'REVIEW_ONLY_WP1_STAGING'],
    ['totalStagedFiles', 19],
    ['totalGlbBytes', 3750948],
  ];
  for (const [field, expected] of expectedConstants) {
    if (raw[field] !== expected) {
      errors.push(
        diag(`$.${field}`, `Expected ${field}=${JSON.stringify(expected)}, got ${JSON.stringify(raw[field] ?? null)}`),
      );
    }
  }
  if (!Array.isArray(raw.files)) {
    errors.push(diag('$.files', 'files must be an array'));
    return errors;
  }
  if (raw.files.length !== 19) {
    errors.push(diag('$.files', `Expected exactly 19 detached entries, got ${raw.files.length}`));
  }
  const roles = { manifest: 0, 'starter-v3': 0, glb: 0 } as Record<string, number>;
  const seenPaths = new Set<string>();
  let glbBytes = 0;
  raw.files.forEach((entry, i) => {
    const p = `files[${i}]`;
    if (!isRecord(entry)) {
      errors.push(diag(p, `Expected object at ${p}`));
      return;
    }
    for (const key of ['stagingPath', 'repoTargetPath', 'bytes', 'revision', 'sha256', 'role'] as const) {
      if (!(key in entry)) errors.push(diag(`${p}.${key}`, `Missing field ${key} at ${p}`));
    }
    if (typeof entry.sha256 !== 'string' || !SHA256_HEX_RE.test(entry.sha256)) {
      errors.push(diag(`${p}.sha256`, `sha256 must be 64 lowercase hex chars at ${p}`));
    }
    if (typeof entry.bytes !== 'number' || !Number.isInteger(entry.bytes) || entry.bytes <= 0) {
      errors.push(diag(`${p}.bytes`, `bytes must be a positive integer at ${p}`));
    }
    if ((entry.role === 'manifest' || entry.role === 'starter-v3') && entry.sha256 !== jsonPins[entry.role]) {
      errors.push({ code: 'WP1-INTEGRITY-MISMATCH', stage: 'INTEGRITY', path: p, message: 'Controlled JSON pin mismatch' });
    }
    const prefix = 'src/data/fixtures/real-assets-v1/';
    const target = entry.repoTargetPath;
    if ((entry.role === 'manifest' && target !== prefix + 'real-assets-v1_manifest.json') ||
        (entry.role === 'starter-v3' && target !== prefix + 'real-assets-v1_starter_v3.json') ||
        (entry.role === 'glb' && (typeof target !== 'string' ||
          !/^public\/assets\/glb\/(Base_0[123]|Base_04_LobsterClasp|Connector_01_(10|6)mm|Connector_02_Figure8|Connector_03_SplitRing|Charm_0[123]|Charm_04_Lichera_(K_MysticVeil|K_VioletAllure|O_DreamyCloud|F_DarkGalaxy)|Chain_0[12]_Link)\.glb$/.test(target)))) {
      errors.push(diag(p, 'Unexpected inventory path for role'));
    }
    if (typeof entry.repoTargetPath === 'string') {
      if (seenPaths.has(entry.repoTargetPath)) {
        errors.push(diag(p, `Duplicate repoTargetPath "${entry.repoTargetPath}"`));
      }
      seenPaths.add(entry.repoTargetPath);
    }
    if (typeof entry.role === 'string' && entry.role in roles) {
      roles[entry.role] += 1;
      if (entry.role === 'glb' && typeof entry.bytes === 'number') glbBytes += entry.bytes;
    } else {
      errors.push(diag(`${p}.role`, `Unknown role ${JSON.stringify(entry.role)}`));
    }
  });
  if (roles.manifest !== 1 || roles['starter-v3'] !== 1 || roles.glb !== 17) {
    errors.push(diag('$.files', `Expected 1 manifest + 1 starter-v3 + 17 glb entries, got ${roles.manifest}/${roles['starter-v3']}/${roles.glb}`));
  }
  if (typeof raw.totalStagedFiles === 'number' && glbBytes !== raw.totalGlbBytes) {
    errors.push(diag('$.totalGlbBytes', `GLB byte entries sum to ${glbBytes}, totalGlbBytes=${String(raw.totalGlbBytes)}`));
  }
  return errors;
}
