import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// Q2 hardening: the detached inventory itself is hash-pinned so same-commit
// tampering of assets + inventory fails closed.
const INVENTORY_PIN = 'd909b032fdedb89a352e3f2f505ff13fc33b38bb3943a2f30b1c5c075e361556';
const JSON_PINS = {
  'manifest': '553c5e302ffd6025c9f306877259ab2623f1911270dd109eea7af6b94c66bddf',
  'starter-v3': '742aa653b906315d30ee55e2f65856c172ffd0b3b4cad76d5548865050a51c5a',
  'cavity-points': 'c486e6cd505c7cfa6d639368d82d6ffd50987e133215d2a4f1bcff60a508bd1c',
  'design-recipes': 'c3041010a8586688f3488df00770eaf6ce1c74ff16164e88e07c382c970ea935',
};
const INVENTORY_BYTES = 19110;
const FO01_PIN = '5e67be37077735517a7d3f25f7492bbd2d4fa1ef596c1b91bc03d757eaa0315a';

const read = (rel) => readFileSync(resolve(root, rel));

test('WP1-01 detached inventory file is pinned (size + SHA-256)', () => {
  const rel = 'src/data/fixtures/real-assets-v1/detached-checksums-wp1.json';
  const buf = read(rel);
  assert.equal(buf.length, INVENTORY_BYTES, 'detached inventory byte size');
  assert.equal(sha256(buf), INVENTORY_PIN, 'detached inventory SHA-256 pin');
});

test('WP1-01 all 59 staged files match detached sizes and SHA-256', () => {
  const inventory = JSON.parse(read('src/data/fixtures/real-assets-v1/detached-checksums-wp1.json').toString('utf8'));
  assert.equal(inventory.decisionId, 'CR-LICHERA-AZ');
  assert.equal(inventory.files.length, 59);
  const manifest = JSON.parse(read('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json'));
  const paths = new Set(manifest.products.flatMap(p => [p.glbPath]).map(path => 'public/' + path));
  assert.equal(manifest.products.length, 41);
  assert.equal(manifest.assetIntegrity.glbFiles.length, 41);
  assert.equal(paths.size, 39);
  const recipes = JSON.parse(read('src/data/fixtures/real-assets-v1/lichera_design_recipes.json'));
  const designs = Object.values(recipes.designs);
  const modelFiles = inventory.files.filter(f => f.role === 'glb').map(f => f.repoTargetPath);
  const textureFiles = inventory.files.filter(f => f.role === 'webp').map(f => f.repoTargetPath);
  const inclusionPaths = new Set(designs.flatMap(d => d.inclusions?.models ?? []).map(p => 'public/assets/glb/lichera/' + p.split('/').at(-2) + '/' + p.split('/').at(-1)));
  const texturePaths = new Set(designs.flatMap(d => [d.letterBack.map, d.letterMid.map, d.letterMid.metalnessMap])
    .filter(Boolean).map(p => 'public/assets/textures/lichera/' + p.split('/').at(-1)));
  assert.deepEqual(new Set(modelFiles), new Set([...paths, ...inclusionPaths]));
  assert.deepEqual(new Set(textureFiles), texturePaths);
  assert.deepEqual(new Set(modelFiles), new Set(readdirSync(resolve(root, 'public/assets/glb'), { recursive: true })
    .filter(name => name.endsWith('.glb')).map(name => 'public/assets/glb/' + name.replaceAll('\\', '/'))));
  assert.deepEqual(new Set(textureFiles), new Set(readdirSync(resolve(root, 'public/assets/textures/lichera'))
    .map(name => 'public/assets/textures/lichera/' + name)));
  let glbTotal = 0;
  let webpTotal = 0;
  for (const entry of inventory.files) {
    const path = resolve(root, entry.repoTargetPath);
    assert.ok(existsSync(path), `Missing staged file: ${entry.repoTargetPath}`);
    const buf = readFileSync(path);
    assert.equal(buf.length, entry.bytes, `Byte size mismatch: ${entry.repoTargetPath}`);
    assert.equal(sha256(buf), entry.sha256, `SHA-256 mismatch: ${entry.repoTargetPath}`);
    if (entry.role === 'glb') glbTotal += buf.length;
    else if (entry.role === 'webp') webpTotal += buf.length;
    else assert.equal(entry.sha256, JSON_PINS[entry.role]);
  }
  assert.equal(glbTotal, 5615944, 'Total GLB bytes');
  assert.equal(webpTotal, 1394258);
  assert.equal(glbTotal, inventory.totalGlbBytes, 'Inventory GLB total agrees');
});

test('WP1-08 FO-01 ZIP preserved untouched as historical provenance', () => {
  const buf = read('src/data/fixtures/source/FO-01_Controlled_Reference_Fixture_v1.0.0.zip');
  assert.equal(buf.length, 29780);
  assert.equal(sha256(buf), FO01_PIN);
});

test('WP1-08 historical heavy Chain_01 backups are NOT staged into the repo', () => {
  const inventory = JSON.parse(read('src/data/fixtures/real-assets-v1/detached-checksums-wp1.json'));
  const sizes = inventory.files.filter(file => file.role === 'glb').map(file => read(file.repoTargetPath).length);
  assert.equal(sizes.length, 44, 'exactly 44 GLBs staged');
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
