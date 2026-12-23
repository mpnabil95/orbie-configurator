import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// Q2 hardening: the detached inventory itself is hash-pinned so same-commit
// tampering of assets + inventory fails closed.
const INVENTORY_PIN = 'f85b26a21c7111dc88a1dda7927beca8e27da45ed6899709a2d354d0bb13aaaf';
const JSON_PINS = {
  manifest: '2e752889d4cf84817d8768bf1673907dc7f491c9d276ac2f33fcd5eebcf009fe',
  'starter-v3': '6b4d026f56a717b2bb40d4c69c374c5691467aa5f33fd02dba2f3f2c1a65acbe',
};
const INVENTORY_BYTES = 6119;
const FO01_PIN = '5e67be37077735517a7d3f25f7492bbd2d4fa1ef596c1b91bc03d757eaa0315a';

const read = (rel) => readFileSync(resolve(root, rel));

test('WP1-01 detached inventory file is pinned (size + SHA-256)', () => {
  const rel = 'src/data/fixtures/real-assets-v1/detached-checksums-wp1.json';
  const buf = read(rel);
  assert.equal(statSync(resolve(root, rel)).mode & 0o777, 0o444);
  assert.equal(buf.length, INVENTORY_BYTES, 'detached inventory byte size');
  assert.equal(sha256(buf), INVENTORY_PIN, 'detached inventory SHA-256 pin');
});

test('WP1-01 all 19 staged files match detached sizes and SHA-256', () => {
  const inventory = JSON.parse(read('src/data/fixtures/real-assets-v1/detached-checksums-wp1.json').toString('utf8'));
  assert.equal(inventory.decisionId, 'ASSET-STAGE-01');
  assert.equal(inventory.files.length, 19);
  const manifest = JSON.parse(read('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json'));
  const paths = new Set(manifest.products.flatMap(p => Object.values(p.variantPaths ?? [p.glbPath])).map(path => 'public/' + path));
  assert.equal(manifest.products.length, 18);
  assert.equal(manifest.assetIntegrity.glbFiles.length, 19);
  assert.equal(paths.size, 17);
  assert.deepEqual(paths, new Set(inventory.files.filter(f => f.role === 'glb').map(f => f.repoTargetPath)));
  assert.deepEqual(paths, new Set(readdirSync(resolve(root,'public/assets/glb')).map(name => 'public/assets/glb/' + name)));
  let glbTotal = 0;
  for (const entry of inventory.files) {
    const path = resolve(root, entry.repoTargetPath);
    assert.ok(existsSync(path), `Missing staged file: ${entry.repoTargetPath}`);
    const buf = readFileSync(path);
    assert.equal(buf.length, entry.bytes, `Byte size mismatch: ${entry.repoTargetPath}`);
    assert.equal(sha256(buf), entry.sha256, `SHA-256 mismatch: ${entry.repoTargetPath}`);
    if (entry.role === 'glb') glbTotal += buf.length;
    else assert.equal(entry.sha256, JSON_PINS[entry.role]);
  }
  assert.equal(glbTotal, 3750948, 'Total GLB bytes');
  assert.equal(glbTotal, inventory.totalGlbBytes, 'Inventory GLB total agrees');
});

test('WP1-08 FO-01 ZIP preserved untouched as historical provenance', () => {
  const buf = read('src/data/fixtures/source/FO-01_Controlled_Reference_Fixture_v1.0.0.zip');
  assert.equal(buf.length, 29780);
  assert.equal(sha256(buf), FO01_PIN);
});

test('WP1-08 historical heavy Chain_01 backups are NOT staged into the repo', () => {
  const glbDir = resolve(root, 'public/assets/glb');
  const sizes = readdirSync(glbDir).map((f) => statSync(join(glbDir, f)).size);
  assert.equal(sizes.length, 17, 'exactly 17 GLBs staged');
  for (const size of sizes) assert.ok(size < 1_000_000, `GLB must be <1MB, got ${size}`);
});

test('WP1-08 src/domain stays pure: zero forbidden imports (ADR-05)', () => {
  const forbidden = [
    'react', '@react-three', 'three', 'fetch(', 'localStorage', 'sessionStorage',
    'indexedDB', 'document.', 'window.', 'crypto.', 'node:', "'fs'", '"fs"',
  ];
  const domainDir = resolve(root, 'src/domain');
  const files = readdirSync(domainDir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
  assert.equal(files.length, 13);
  for (const file of files) {
    const source = readFileSync(join(domainDir, file), 'utf8');
    for (const token of forbidden) {
      assert.ok(!source.includes(token), `${file} must not contain forbidden token: ${token}`);
    }
    // No import statements at all except relative domain-internal ones.
    const froms = source.match(/from\s+'[^']+'/g) ?? [];
    for (const clause of froms) {
      assert.ok(/from\s+'\.\//.test(clause), `${file} may only import relative domain modules: ${clause}`);
    }
    const bareImports = source.match(/^import\s+'[^']+';$/gm) ?? [];
    assert.equal(bareImports.length, 0, `${file} must not use bare side-effect imports`);
  }
});
