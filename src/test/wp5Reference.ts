import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildValidatedContext } from '../domain/catalogProjection';
import type { Manifest } from '../domain/controlledData';

const manifest = JSON.parse(readFileSync(
  resolve(process.cwd(), 'src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json'), 'utf8',
)) as Manifest;

export const wp5Context = buildValidatedContext(manifest, { verifiedFiles: 19, totalBytes: 3814171 });
