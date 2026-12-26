import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadControlledData, type ByteProvider, type HashProvider } from './controlledDataLoader';

const ROOT = process.cwd();
const sha256 = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex');
const nodeHashProvider: HashProvider = {
  async sha256Hex(bytes: Uint8Array): Promise<string> {
    return sha256(bytes);
  },
};

const INVENTORY_PATH = 'src/data/fixtures/real-assets-v1/detached-checksums-wp1.json';
const MANIFEST_PATH = 'src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json';
const STARTER_PATH = 'src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json';

function realByteProvider(overrides: Record<string, Uint8Array | Error> = {}): ByteProvider {
  return {
    async fetchBytes(repoTargetPath: string): Promise<Uint8Array> {
      const override = overrides[repoTargetPath];
      if (override instanceof Error) throw override;
      if (override) return override;
      return new Uint8Array(readFileSync(resolve(ROOT, repoTargetPath)));
    },
  };
}

describe('WP1-01/WP1-07 loader integrity + fail-closed gate', () => {
  it('returns READY with the real staged bytes', async () => {
    const result = await loadControlledData(realByteProvider(), nodeHashProvider);
    expect(result.status).toBe('READY');
    if (result.status === 'READY') {
      expect(result.context.catalog.products).toHaveLength(41);
      expect(result.context.catalog.selectableCards).toHaveLength(41);
      expect(result.context.starterSimulatedPriceIdr).toBe(8180);
      expect(result.context.integrity.verifiedFiles).toBe(59);
      expect(Object.isFrozen(result.context)).toBe(true);
    }
  });

  it('BLOCKED on a 1-byte GLB tamper (hash mismatch)', async () => {
    const glb = new Uint8Array(readFileSync(resolve(ROOT, 'public/assets/glb/Base_01.glb')));
    glb[100] = (glb[100] ?? 0) ^ 0xff;
    const result = await loadControlledData(realByteProvider({ 'public/assets/glb/Base_01.glb': glb }), nodeHashProvider);
    expect(result.status).toBe('BLOCKED');
    if (result.status === 'BLOCKED') {
      expect(result.diagnostics[0]?.code).toBe('WP1-INTEGRITY-HASH-MISMATCH');
      expect(result.diagnostics[0]?.path).toBe('public/assets/glb/Base_01.glb');
    }
  });

  it('BLOCKED on a truncated manifest (size mismatch)', async () => {
    const manifestBytes = new Uint8Array(readFileSync(resolve(ROOT, MANIFEST_PATH)));
    const result = await loadControlledData(
      realByteProvider({ [MANIFEST_PATH]: manifestBytes.slice(0, 1000) }),
      nodeHashProvider,
    );
    expect(result.status).toBe('BLOCKED');
    if (result.status === 'BLOCKED') expect(result.diagnostics[0]?.code).toBe('WP1-INTEGRITY-SIZE-MISMATCH');
  });

  it('BLOCKED on an unreadable staged file', async () => {
    const result = await loadControlledData(
      realByteProvider({ 'public/assets/glb/Charm_03.glb': new Error('404') }),
      nodeHashProvider,
    );
    expect(result.status).toBe('BLOCKED');
    if (result.status === 'BLOCKED') expect(result.diagnostics[0]?.code).toBe('WP1-INGEST-UNREADABLE');
  });

  it('BLOCKED with WP1-INTEGRITY-SUBTLE-UNAVAILABLE when hashing is unavailable (Q6)', async () => {
    const failingHasher: HashProvider = {
      async sha256Hex(): Promise<string> {
        throw new Error('WP1-INTEGRITY-SUBTLE-UNAVAILABLE');
      },
    };
    const result = await loadControlledData(realByteProvider(), failingHasher);
    expect(result.status).toBe('BLOCKED');
    if (result.status === 'BLOCKED') expect(result.diagnostics[0]?.code).toBe('WP1-INTEGRITY-SUBTLE-UNAVAILABLE');
  });

  it('BLOCKED on tampered starter even when inventory agrees with its bytes', async () => {
    // Forge an inventory whose starter hash matches tampered bytes: loader must
    // still fail the controlled JSON pin before using the payload.
    const starterObj = JSON.parse(readFileSync(resolve(ROOT, STARTER_PATH), 'utf8')) as Record<string, unknown>;
    starterObj.designSchemaVersion = 2;
    const tamperedStarter = new TextEncoder().encode(JSON.stringify(starterObj));
    const inventory = JSON.parse(readFileSync(resolve(ROOT, INVENTORY_PATH), 'utf8')) as {
      files: Array<{ repoTargetPath: string; bytes: number; sha256: string }>;
    };
    for (const entry of inventory.files) {
      if (entry.repoTargetPath === STARTER_PATH) {
        entry.bytes = tamperedStarter.byteLength;
        entry.sha256 = sha256(tamperedStarter);
      }
    }
    const forgedInventory = new TextEncoder().encode(JSON.stringify(inventory));
    const result = await loadControlledData(
      realByteProvider({ [INVENTORY_PATH]: forgedInventory, [STARTER_PATH]: tamperedStarter }),
      nodeHashProvider,
    );
    expect(result.status).toBe('BLOCKED');
    if (result.status === 'BLOCKED') {
      expect(result.diagnostics.map((d) => d.code)).toContain('WP1-INTEGRITY-MISMATCH');
    }
  });
});

it.each(['absent','altered','mismapped'])('blocks %s single-link assets', async kind => {
  const path = 'public/assets/glb/Chain_01_Link.glb';
  const bytes = new Uint8Array(readFileSync(path));
  bytes[100] ^= 1;
  const inventory = JSON.parse(readFileSync(INVENTORY_PATH,'utf8'));
  inventory.files.find((entry: {repoTargetPath:string}) => entry.repoTargetPath === path).repoTargetPath =
    'public/assets/glb/Chain_01_50mm.glb';
  const overrides: Record<string, Uint8Array | Error> = kind === 'mismapped'
    ? { [INVENTORY_PATH]: new TextEncoder().encode(JSON.stringify(inventory)) }
    : { [path]: kind === 'absent' ? new Error('404') : bytes };
  const result = await loadControlledData(realByteProvider(overrides),nodeHashProvider);
  expect(result.status).toBe('BLOCKED');
});


it.each([
  'public/assets/textures/lichera/Tex_Lichera_DarkGalaxy.webp',
  'src/data/fixtures/real-assets-v1/lichera_design_recipes.json',
  'src/data/fixtures/real-assets-v1/lichera_cavity_points.json',
])('fails closed when staged hybrid bytes change in %s', async path => {
  const bytes = new Uint8Array(readFileSync(resolve(ROOT, path)));
  bytes[bytes.length - 1] ^= 1;
  const result = await loadControlledData(realByteProvider({ [path]: bytes }), nodeHashProvider);
  expect(result).toMatchObject({ status: 'BLOCKED', diagnostics: [{
    code: 'WP1-INTEGRITY-HASH-MISMATCH', path,
  }] });
});
