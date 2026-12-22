import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BootstrapView } from './App';
import { buildValidatedContext } from '../domain/catalogProjection';
import type { Manifest } from '../domain/controlledData';

const manifest = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json'), 'utf8'),
) as Manifest;

describe('WP1-07 App bootstrap render states (renderToStaticMarkup, refinement 3)', () => {
  it('renders the minimal internal READY view (identities/counts only)', () => {
    const context = buildValidatedContext(manifest, { verifiedFiles: 11, totalBytes: 2834832 });
    const html = renderToStaticMarkup(<BootstrapView state={{ kind: 'READY', context }} />);
    expect(html).toContain('Controlled data READY');
    expect(html).toContain('real-assets-v1@1.2.0');
    expect(html).toContain('10 runtime products');
    expect(html).toContain('10 selectable');
    expect(html).toContain('bag-charm-real-asset-starter@2.2.0');
    expect(html).toContain('11 files verified (2834832 bytes)');
    expect(html).toContain('simulated starter Rp 2990');
  });

  it('renders a safe BLOCKED view with the stable diagnostic and no design data', () => {
    const html = renderToStaticMarkup(
      <BootstrapView
        state={{
          kind: 'BLOCKED',
          result: {
            status: 'BLOCKED',
            diagnostics: [
              { code: 'WP1-INTEGRITY-HASH-MISMATCH', stage: 'INTEGRITY', path: 'public/assets/glb/Base_01.glb', message: 'SHA-256 mismatch' },
            ],
          },
        }}
      />,
    );
    expect(html).toContain('Initialization blocked');
    expect(html).toContain('WP1-INTEGRITY-HASH-MISMATCH');
    expect(html).toContain('No design was loaded');
    expect(html).not.toContain('runtime products');
  });

  it('renders a pending state without claiming READY', () => {
    const html = renderToStaticMarkup(<BootstrapView state={{ kind: 'pending' }} />);
    expect(html).toContain('Verifying controlled data');
    expect(html).not.toContain('READY');
  });
});
