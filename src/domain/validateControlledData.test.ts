import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateManifestAndStarter } from './validateControlledData';
import { deriveStarterSimulatedPriceIdr } from './validateControlledData';
import type { Manifest, SavedDesignV3 } from './controlledData';

const loadJson = (rel: string): unknown =>
  JSON.parse(readFileSync(resolve(process.cwd(), rel), 'utf8')) as unknown;

const manifest = (): Record<string, unknown> =>
  structuredClone(loadJson('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json')) as Record<string, unknown>;
const starter = (): Record<string, unknown> =>
  structuredClone(loadJson('src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json')) as Record<string, unknown>;

const codes = (errors: ReturnType<typeof validateManifestAndStarter>): string[] =>
  errors.map((e) => e.code);

describe('WP1-02 controlled identities', () => {
  it('accepts the real manifest + starter', () => {
    expect(validateManifestAndStarter(manifest(), starter())).toEqual([]);
  });

  it.each([
    ['catalogId', 'wrong'],
    ['catalogVersion', '9.9.9'],
    ['starterId', 'wrong'],
    ['fixtureVersion', '1.0.0'],
    ['designSchemaVersion', 2],
  ])('rejects tampered %s', (field, value) => {
    const m = manifest();
    (m.fixtureIdentity as Record<string, unknown>)[field] = value;
    const errors = validateManifestAndStarter(m, starter());
    expect(codes(errors)).toContain('WP1-IDENTITY-MISMATCH');
  });
});

describe('WP1-03 starter composition (5/4/1)', () => {
  it('rejects a unexpected extra starter instance', () => {
    const s = starter();
    (s.instances as unknown[]).push({ id: 'instance-deco', productId: 'charm-01-double-starburst', colorId: 'silver' });
    const errors = validateManifestAndStarter(manifest(), s);
    expect(errors.length).toBeGreaterThan(0);
    expect(codes(errors).join(' ')).toMatch(/WP1-(SCHEMA|CROSSREF)/);
  });

  it('rejects a broken structural anchor link', () => {
    const s = starter();
    ((s.attachments as Record<string, unknown>[])[0] as Record<string, unknown>).childAnchor = 'outer';
    const errors = validateManifestAndStarter(manifest(), s);
    expect(codes(errors)).toContain('WP1-CROSSREF-STARTER');
  });

  it('rejects a disallowed starter color', () => {
    const s = starter();
    ((s.instances as Record<string, unknown>[])[0] as Record<string, unknown>).colorId = 'invalid-color';
    const errors = validateManifestAndStarter(manifest(), s);
    expect(codes(errors)).toContain('WP1-CROSSREF-COLOR');
  });

  it('rejects a non-identity rotationOffset', () => {
    const s = starter();
    ((s.attachments as Record<string, unknown>[])[0] as Record<string, unknown>).rotationOffset = [0, 0, 0, 0];
    const errors = validateManifestAndStarter(manifest(), s);
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe('WP1-04 catalog projection structure (18 runtime / 18 selectable)', () => {
  it('rejects hiding connector-01-jump-ring-6mm', () => {
    const m = manifest();
    const products = m.products as Record<string, unknown>[];
    const connector = products.find((p) => p.id === 'connector-01-jump-ring-6mm');
    expect(connector).toBeDefined();
    connector!.selectable = false;
    const errors = validateManifestAndStarter(m, starter());
    expect(codes(errors)).toContain('WP1-SCHEMA-INVALID');
  });

  it('rejects unselecting a selectable card (selectable cards would be 9)', () => {
    const m = manifest();
    const products = m.products as Record<string, unknown>[];
    const selectableCard = products.find((p) => p.selectable === true);
    expect(selectableCard).toBeDefined();
    selectableCard!.selectable = false;
    const errors = validateManifestAndStarter(m, starter());
    expect(codes(errors)).toContain('WP1-SCHEMA-INVALID');
  });
});

describe('WP1-06 exact v3 starter schema + reconciliation', () => {
  it('rejects an extra top-level key', () => {
    const s = starter();
    s.unitPriceIdr = 8180;
    expect(codes(validateManifestAndStarter(manifest(), s))).toContain('WP1-SCHEMA-INVALID');
  });

  it('rejects a v2-shaped starter (missing colorId, schema 2)', () => {
    const s = starter();
    s.designSchemaVersion = 2;
    for (const inst of s.instances as Record<string, unknown>[]) delete inst.colorId;
    const errors = validateManifestAndStarter(manifest(), s);
    expect(codes(errors)).toContain('WP1-IDENTITY-MISMATCH');
    expect(codes(errors)).toContain('WP1-SCHEMA-INVALID');
  });

  it('rejects starter diverging from embedded initialSavedDesignV3', () => {
    const s = starter();
    ((s.instances as Record<string, unknown>[])[2] as Record<string, unknown>).colorId = 'silver';
    const errors = validateManifestAndStarter(manifest(), s);
    expect(codes(errors)).toContain('WP1-CROSSREF-STARTER');
  });
});

describe('WP1-05 cross-reference integrity', () => {
  it('rejects a dangling glb integrity entry', () => {
    const m = manifest();
    const glbFiles = (m.assetIntegrity as Record<string, unknown>).glbFiles as Record<string, unknown>[];
    glbFiles[0] = { ...glbFiles[0], glbPath: 'assets/glb/Ghost.glb' };
    expect(codes(validateManifestAndStarter(m, starter()))).toContain('WP1-CROSSREF-GLB');
  });

  it('rejects slotCapacitySource tampering (exact field check)', () => {
    const m = manifest();
    (m.digitalDecorativePlacementPolicy as Record<string, unknown>).slotCapacitySource = 'hardcoded-6';
    expect(codes(validateManifestAndStarter(m, starter()))).toContain('WP1-SCHEMA-INVALID');
  });

  it('rejects an unknown rule id', () => {
    const m = manifest();
    ((m.digitalCompatibilityRules as Record<string, unknown>[])[0] as Record<string, unknown>).id = 'RING_TO_CHAIN';
    expect(codes(validateManifestAndStarter(m, starter()))).toContain('WP1-SCHEMA-INVALID');
  });

  it('rejects a broken assetIntegrity placeholder contract', () => {
    const m = manifest();
    (m.assetIntegrity as Record<string, unknown>).manifestSha256 = 'deadbeef';
    expect(codes(validateManifestAndStarter(m, starter()))).toContain('WP1-INTEGRITY-PLACEHOLDER');
  });

  it('derives starter price 8180 from validated products', () => {
    const m = manifest() as unknown as Manifest;
    const s = starter() as unknown as SavedDesignV3;
    expect(deriveStarterSimulatedPriceIdr(s, m.products)).toBe(8180);
  });
});

describe('CR-ASSET-03 link declarations', () => {
  it.each(['missing','non-chain','empty','zero','infinite','yaw','duplicate','sequence',
    'duplicate slot','unknown slot','missing slot','extra field','swapped path'])('rejects %s', kind => {
    const data = manifest();
    const products = data.products as Manifest['products'];
    const chain = products[6];
    const spec = chain.chainLinks!;
    const first = spec.links[0];
    switch (kind) {
      case 'missing': Reflect.deleteProperty(chain,'chainLinks'); break;
      case 'non-chain': Object.assign(products[0],{chainLinks:spec}); break;
      case 'empty': Object.assign(spec,{links:[]}); break;
      case 'zero': Object.assign(spec,{pitch:0}); break;
      case 'infinite': Object.assign(spec,{pitch:Infinity}); break;
      case 'yaw': Object.assign(spec,{evenLinkYawDegrees:NaN}); break;
      case 'duplicate': Object.assign(first,{id:'link-02'}); break;
      case 'sequence': Object.assign(first,{id:'link-1'}); break;
      case 'duplicate slot': Object.assign(first,{slotAnchorIds:['link-01-left','link-01-left']}); break;
      case 'unknown slot': Object.assign(first,{slotAnchorIds:['link-01-left','unknown']}); break;
      case 'missing slot': Object.assign(first,{slotAnchorIds:['link-01-left']}); break;
      case 'extra field': Object.assign(first,{extra:true}); break;
      case 'swapped path': Object.assign(chain,{glbPath:products[4].glbPath}); break;
    }
    expect(validateManifestAndStarter(data,starter()).length).toBeGreaterThan(0);
  });
});

it.each(['missing','extra','duplicate','wrong role'])('rejects %s resin or role metadata', change => {
  const data = manifest();
  const products = data.products as Record<string,unknown>[];
  const k = products.find(p => p.id === 'charm-lichera-letter-k')!;
  const paths = k.variantPaths as Record<string,string>;
  if (change === 'missing') delete paths['lichera-violet-allure'];
  if (change === 'extra') paths.extra = paths['lichera-mystic-veil'];
  if (change === 'duplicate') paths['lichera-violet-allure'] = paths['lichera-mystic-veil'];
  if (change === 'wrong role') products[3].allowedRoles = ['connector','base'];
  expect(validateManifestAndStarter(data,starter()).length).toBeGreaterThan(0);
});

it('validates the 4-link metal chain independently of plastic link counts', () => {
  const data = manifest() as unknown as Manifest;
  const chain = data.products.find(p => p.id === 'chain-01-metal-extender-4link')!;
  expect(chain.chainLinks?.links.map(link => link.slotAnchorIds)).toEqual([
    ['link-01'],['link-02'],['link-03'],['link-04'],
  ]);
  expect(chain.anchors).toHaveLength(6);
  expect(chain.allowedColors.map(color => color.colorId)).toEqual(['silver','gold','rose-gold']);
  expect(chain.glbPath).toBe('assets/glb/Chain_01_Link.glb');
  expect(validateManifestAndStarter(data,starter())).toEqual([]);
  Object.assign(chain.chainLinks!,{ evenLinkYawDegrees: 90 });
  expect(codes(validateManifestAndStarter(data,starter()))).toContain('WP1-SCHEMA-INVALID');
});
