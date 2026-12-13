import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const requiredPaths = [
  'AGENTS.md',
  'README.md',
  'package.json',
  'index.html',
  'tsconfig.json',
  'vite.config.ts',
  'vitest.config.ts',
  'eslint.config.js',
  'src/app/App.tsx',
  'src/domain',
  'src/data/fixtures/source/FO-01_Controlled_Reference_Fixture_v1.0.0.zip',
  'src/data/catalogs',
  'src/scene',
  'src/persistence',
  'src/ui',
  'tests/unit',
  'tests/contract',
  'tests/integration',
  'tests/browser',
  'docs/product/MVP_BASELINE_REFERENCE.md',
  'docs/architecture/ARCHITECTURE_BOUNDARIES.md',
  'docs/evidence/WP-0_EXECUTION_LOG.md',
];

test('WP-0 repository contains the required scaffold boundaries', () => {
  for (const path of requiredPaths) {
    assert.ok(existsSync(resolve(root, path)), `Missing required path: ${path}`);
  }
});

test('direct dependencies are exact-pinned', () => {
  const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  for (const [name, version] of Object.entries({
    react: '19.3.1',
    'react-dom': '19.3.1',
    '@react-three/fiber': '9.8.2',
    three: '0.187.0',
    vite: '8.4.2',
    typescript: '6.0.3',
  })) {
    assert.equal(pkg.dependencies?.[name] ?? pkg.devDependencies?.[name], version, `${name} pin`);
  }
});

test('staged FO-01 source artifact matches the controlled release hash', () => {
  const path = resolve(root, 'src/data/fixtures/source/FO-01_Controlled_Reference_Fixture_v1.0.0.zip');
  const hash = createHash('sha256').update(readFileSync(path)).digest('hex');
  assert.equal(hash, '5e67be37077735517a7d3f25f7492bbd2d4fa1ef596c1b91bc03d757eaa0315a');
});
