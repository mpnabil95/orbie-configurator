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
  'manifest': '553c5e302ffd6025c9f306877259ab2623f1911270dd109eea7af6b94c66bddf',
  'starter-v3': '742aa653b906315d30ee55e2f65856c172ffd0b3b4cad76d5548865050a51c5a',
  'cavity-points': 'c486e6cd505c7cfa6d639368d82d6ffd50987e133215d2a4f1bcff60a508bd1c',
  'design-recipes': 'fd1c61536f57cef23274396bd7b2e753a382b68800d14043d11e1a5b678abd1b',
} as const;

const jsonPaths = {
  manifest: 'real-assets-v1_manifest.json',
  'starter-v3': 'real-assets-v1_starter_v3.json',
  'design-recipes': 'lichera_design_recipes.json',
  'cavity-points': 'lichera_cavity_points.json',
} as const;

const glbPath = /^public\/assets\/glb\/(?:Base_0[123]|Base_04_LobsterClasp|Connector_01_(?:10|6)mm|Connector_02_Figure8|Connector_03_SplitRing|Charm_0[123]|Chain_0[12]_Link|lichera\/letters\/Charm_04_Lichera_[A-Z]|lichera\/inclusions\/Inclusion_(?:Cloud_0[123]|CrystalShard|HexGlitter))\.glb$/;
const texturePath = /^public\/assets\/textures\/lichera\/Tex_Lichera_[A-Za-z]+(?:_metalness)?\.webp$/;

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
    ['decisionId', 'CR-LICHERA-AZ'],
    ['catalogId', 'real-assets-v1'],
    ['catalogVersion', '1.5.0'],
    ['starterId', 'bag-charm-real-asset-starter'],
    ['fixtureVersion', '2.5.0'],
    ['designSchemaVersion', 3],
    ['status', 'REVIEW_ONLY_WP1_STAGING'],
    ['totalStagedFiles', 59],
    ['totalGlbBytes', 5615944],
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
  if (raw.files.length !== 59) {
    errors.push(diag('$.files', `Expected exactly 59 detached entries, got ${raw.files.length}`));
  }
  const roles = { manifest: 0, 'starter-v3': 0, 'cavity-points': 0, 'design-recipes': 0, glb: 0, webp: 0 } as Record<string, number>;
  const seenPaths = new Set<string>();
  let glbBytes = 0;
  let webpBytes = 0;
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
    const role = entry.role;
    const target = entry.repoTargetPath;
    const isJson = typeof role === 'string' && Object.hasOwn(jsonPins, role);
    if (isJson && entry.sha256 !== jsonPins[role as keyof typeof jsonPins]) {
      errors.push({ code: 'WP1-INTEGRITY-MISMATCH', stage: 'INTEGRITY', path: p, message: 'Controlled JSON pin mismatch' });
    }
    const validPath = typeof target === 'string' && (isJson
      ? target === 'src/data/fixtures/real-assets-v1/' + jsonPaths[role as keyof typeof jsonPaths]
      : role === 'glb' ? glbPath.test(target) : role === 'webp' && texturePath.test(target));
    if (!validPath) errors.push(diag(p, 'Unexpected inventory path for role'));
    if (typeof entry.repoTargetPath === 'string') {
      if (seenPaths.has(entry.repoTargetPath)) {
        errors.push(diag(p, `Duplicate repoTargetPath "${entry.repoTargetPath}"`));
      }
      seenPaths.add(entry.repoTargetPath);
    }
    if (typeof entry.role === 'string' && Object.hasOwn(roles, entry.role)) {
      roles[entry.role] += 1;
      if (entry.role === 'glb' && typeof entry.bytes === 'number') glbBytes += entry.bytes;
      if (entry.role === 'webp' && typeof entry.bytes === 'number') webpBytes += entry.bytes;
    } else {
      errors.push(diag(`${p}.role`, `Unknown role ${JSON.stringify(entry.role)}`));
    }
  });
  if (Object.keys(jsonPins).some(role => roles[role] !== 1) || roles.glb !== 44 || roles.webp !== 11 || webpBytes !== 1394258) {
    errors.push(diag('$.files', 'Expected 4 controlled JSONs, 44 GLBs and 11 WebPs with pinned totals'));
  }
  if (typeof raw.totalStagedFiles === 'number' && glbBytes !== raw.totalGlbBytes) {
    errors.push(diag('$.totalGlbBytes', `GLB byte entries sum to ${glbBytes}, totalGlbBytes=${String(raw.totalGlbBytes)}`));
  }
  return errors;
}
