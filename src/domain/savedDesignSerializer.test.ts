import { chainAssemblyFixture } from '../test/chainAssemblyFixture';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { CatalogProjection, Manifest } from './controlledData';
import { buildCatalogProjection } from './catalogProjection';
import { serializeSavedDesignV3, serializeSavedDesignV3Json } from './savedDesignSerializer';
import type { SemanticDesignState } from './semanticState';

interface MutableInstance {
  id: string;
  productId: string;
  colorId: string;
}

interface MutableAttachment {
  parentInstance: string;
  parentAnchor: string;
  childInstance: string;
  childAnchor: string;
  rotationOffset: number[];
}

interface MutableState {
  designSchemaVersion: number;
  starterId: string;
  fixtureVersion: string;
  catalogId: string;
  catalogVersion: string;
  instances: MutableInstance[];
  attachments: MutableAttachment[];
}

const TOP_LEVEL_KEYS = [
  'designSchemaVersion',
  'starterId',
  'fixtureVersion',
  'catalogId',
  'catalogVersion',
  'instances',
  'attachments',
];
const INSTANCE_KEYS = ['id', 'productId', 'colorId'];
const ATTACHMENT_KEYS = ['parentInstance', 'parentAnchor', 'childInstance', 'childAnchor', 'rotationOffset'];
const VIEW_ONLY_KEYS = ['camera', 'orbit', 'zoom', 'viewport', 'hover', 'selection', 'activeTab', 'locale'];
const EXCLUDED_METADATA_KEYS = [
  'componentDefinitionId',
  'role',
  'visualKind',
  'connectorRuleId',
  'glbPath',
  'productRevision',
  'assetRevision',
  'fixtureId',
  'designId',
  'unitPriceIdr',
  'totalIdr',
  'stock',
  'order',
  'payment',
  'account',
  'cloudSync',
  'slotId',
  'displayName',
  'thumbnail',
  'lastSavedAt',
  'revisionToken',
];

const readJson = (rel: string): unknown =>
  JSON.parse(readFileSync(resolve(process.cwd(), rel), 'utf8')) as unknown;

const manifest = readJson('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json') as Manifest;
const catalog = buildCatalogProjection(manifest);

const starterState = (): MutableState =>
  chainAssemblyFixture() as MutableState;

const asDesign = (state: MutableState): SemanticDesignState => state as unknown as SemanticDesignState;

const findInstance = (state: MutableState, instanceId: string): MutableInstance => {
  const found = state.instances.find((instance) => instance.id === instanceId);
  if (!found) throw new Error(`starter fixture is missing ${instanceId}`);
  return found;
};

/** Starter plus swapped Base/Chain, a recoloured structural connector and 3 charms. */
const customizedState = (): MutableState => {
  const state = starterState();
  const base = findInstance(state, 'instance-base');
  const connector = findInstance(state, 'instance-connector-top');
  const chain = findInstance(state, 'instance-chain');
  base.productId = 'base-01-star-ring';
  base.colorId = 'hitam';
  connector.colorId = 'gold';
  chain.productId = 'chain-01-metal-extender-50mm';
  chain.colorId = 'silver';
  state.instances.push(
    { id: 'instance-charm-crescent', productId: 'charm-02-crescent-moon-star', colorId: 'silver' },
    { id: 'instance-charm-starburst', productId: 'charm-01-double-starburst', colorId: 'silver' },
    { id: 'instance-charm-mini', productId: 'charm-03-mini-star', colorId: 'silver' },
  );
  const joints = [
    ['link-03', 'instance-charm-crescent', [0.1, -2, 3.5, 0.25]],
    ['link-01', 'instance-charm-starburst', [0, 0, 0, 1]],
    ['link-02', 'instance-charm-mini', [0.5, 0.5, 0.5, 0.5]],
  ] as const;
  for (const [port, charm, rotationOffset] of joints) {
    const bridge = 'bridge-' + charm;
    state.instances.push({ id: bridge, productId: 'connector-01-jump-ring-10mm', colorId: 'silver' });
    state.attachments.push(
      { parentInstance: 'instance-chain', parentAnchor: port, childInstance: bridge, childAnchor: 'inner', rotationOffset: [0, 0, 0, 1] },
      { parentInstance: bridge, parentAnchor: 'outer', childInstance: charm, childAnchor: 'top-bail', rotationOffset: [...rotationOffset] },
    );
  }
  return state;
};

const collectKeys = (value: unknown, keys: Set<string>): void => {
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, keys);
    return;
  }
  if (value !== null && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      keys.add(key);
      collectKeys(nested, keys);
    }
  }
};

describe('WP3-SD-01 valid v3 serialization', () => {
  it('emits the exact 7/3/5 envelope with the 5 active identity/version values', () => {
    const result = serializeSavedDesignV3(asDesign(starterState()), catalog);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected serialization to succeed');

    expect(Object.keys(result.design)).toEqual(TOP_LEVEL_KEYS);
    expect(result.design.designSchemaVersion).toBe(catalog.identities.designSchemaVersion);
    expect(result.design.starterId).toBe(catalog.identities.starterId);
    expect(result.design.fixtureVersion).toBe(catalog.identities.fixtureVersion);
    expect(result.design.catalogId).toBe(catalog.identities.catalogId);
    expect(result.design.catalogVersion).toBe(catalog.identities.catalogVersion);
    expect(result.design.instances).toHaveLength(4);
    expect(result.design.attachments).toHaveLength(3);
    for (const instance of result.design.instances) {
      expect(Object.keys(instance)).toEqual(INSTANCE_KEYS);
    }
    for (const attachment of result.design.attachments) {
      expect(Object.keys(attachment)).toEqual(ATTACHMENT_KEYS);
    }
  });

  it('keeps every semantic value identical to the input state in a detached graph', () => {
    const state = customizedState();
    const result = serializeSavedDesignV3(asDesign(state), catalog);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected serialization to succeed');

    expect(result.design).toEqual(state);
    expect(result.design).not.toBe(state);
    expect(result.design.instances).not.toBe(state.instances);
    expect(result.design.attachments[0]).not.toBe(state.attachments[0]);
    expect(result.design.attachments[0].rotationOffset).not.toBe(state.attachments[0].rotationOffset);
  });

  it('returns a deeply frozen design while leaving the caller state mutable', () => {
    const state = customizedState();
    const result = serializeSavedDesignV3(asDesign(state), catalog);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected serialization to succeed');

    expect(Object.isFrozen(state)).toBe(false);
    expect(Object.isFrozen(state.instances[0])).toBe(false);
    expect(Object.isFrozen(result.design)).toBe(true);
    expect(Object.isFrozen(result.design.instances)).toBe(true);
    expect(Object.isFrozen(result.design.instances[0])).toBe(true);
    expect(Object.isFrozen(result.design.attachments)).toBe(true);
    expect(Object.isFrozen(result.design.attachments[0])).toBe(true);
    expect(Object.isFrozen(result.design.attachments[0].rotationOffset)).toBe(true);
    expect(() => {
      (result.design.instances as MutableInstance[]).push({ id: 'x', productId: 'y', colorId: 'z' });
    }).toThrow();
  });

  const invalidCases: ReadonlyArray<readonly [string, (state: MutableState) => void, string]> = [
    [
      'missing structural base instance',
      (state) => {
        state.instances = state.instances.filter((instance) => instance.id !== 'instance-base');
      },
      'WP2-STRUCTURAL-INTEGRITY',
    ],
    [
      'duplicate instance id',
      (state) => {
        state.instances.push({ id: 'instance-connector-top', productId: 'connector-01-jump-ring-6mm', colorId: 'silver' });
      },
      'WP2-DUPLICATE-INSTANCE-ID',
    ],
    [
      'disallowed color for the structural connector',
      (state) => {
        findInstance(state, 'instance-connector-top').colorId = 'oren';
      },
      'WP2-COLOR-NOT-ALLOWED',
    ],
    [
      'excluded pricing metadata on an attachment',
      (state) => {
        (state.attachments[0] as unknown as Record<string, unknown>).unitPriceIdr = 350;
      },
      'WP3-SCHEMA-INVALID',
    ],
  ];

  it.each(invalidCases)('refuses to serialize an invalid state: %s', (_label, mutate, expectedCode) => {
    const state = customizedState();
    mutate(state);
    const result = serializeSavedDesignV3(asDesign(state), catalog);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error('expected serialization to fail');
    expect('design' in result).toBe(false);
    expect(result.reasonCode).toBe(expectedCode);
    expect(result.issues.some((issue) => issue.code === expectedCode)).toBe(true);
  });

  it('never relabels a state identity value and never serializes one', () => {
    const state = customizedState();
    (state as unknown as Record<string, unknown>).catalogId = 'reference-a';
    const result = serializeSavedDesignV3(asDesign(state), catalog);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error('expected serialization to fail');
    expect(result.reasonCode).toBe('WP3-IDENTITY-MISMATCH');
    expect(result.issues.some((issue) => issue.path === '$.catalogId')).toBe(true);
    expect('design' in result).toBe(false);
  });

  it('rejects when the active projection identities differ from the state values', () => {
    const alienCatalog: CatalogProjection = {
      ...catalog,
      identities: { ...catalog.identities, catalogVersion: '9.9.9' },
    };
    const result = serializeSavedDesignV3(asDesign(customizedState()), alienCatalog);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error('expected serialization to fail');
    expect(result.reasonCode).toBe('WP3-IDENTITY-MISMATCH');
    expect(result.issues.some((issue) => issue.path === '$.catalogVersion')).toBe(true);
  });

  it('classifies a wrong-typed identity value as a schema problem, not an identity mismatch', () => {
    const state = customizedState();
    (state as unknown as Record<string, unknown>).designSchemaVersion = '3';
    const result = serializeSavedDesignV3(asDesign(state), catalog);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error('expected serialization to fail');
    expect(result.reasonCode).toBe('WP3-SCHEMA-INVALID');
    expect(result.issues.some((issue) => issue.path === '$.designSchemaVersion')).toBe(true);
  });
});

describe('WP3-SD-02 v3 round-trip supports customized designs', () => {
  it.each([
    ['initial starter', starterState],
    ['customized design', customizedState],
  ] as const)('emits an envelope deep-equal to the %s', (_label, build) => {
    const state = build();
    const result = serializeSavedDesignV3(asDesign(state), catalog);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected serialization to succeed');
    expect(result.design).toEqual(state);
    expect(JSON.parse(JSON.stringify(result.design))).toEqual(state);
  });

  it('carries a customised jump-ring colour and multiple decorative charms', () => {
    const result = serializeSavedDesignV3(asDesign(customizedState()), catalog);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected serialization to succeed');
    expect(result.design.instances.find((instance) => instance.id === 'instance-connector-top')?.colorId).toBe('gold');
    expect(result.design.instances.filter((instance) => instance.id.startsWith('instance-charm-'))).toHaveLength(3);
    expect(result.design.attachments.filter((attachment) => attachment.childAnchor === 'top-bail')).toHaveLength(3);
  });
});

describe('WP3-SD-10 quaternion preservation on emission', () => {
  it('preserves identity and non-identity non-normalised tuples verbatim', () => {
    const result = serializeSavedDesignV3(asDesign(customizedState()), catalog);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected serialization to succeed');

    const crescent = result.design.attachments.find(
      (attachment) => attachment.childInstance === 'instance-charm-crescent',
    );
    const mini = result.design.attachments.find((attachment) => attachment.childInstance === 'instance-charm-mini');
    const structural = result.design.attachments.filter((attachment) => attachment.childAnchor !== 'top-bail');

    expect(crescent?.rotationOffset).toEqual([0.1, -2, 3.5, 0.25]);
    expect(crescent?.rotationOffset).toHaveLength(4);
    expect(mini?.rotationOffset).toEqual([0.5, 0.5, 0.5, 0.5]);
    expect(Math.hypot(0.1, -2, 3.5, 0.25)).not.toBeCloseTo(1, 5);
    expect(Math.hypot(...(crescent?.rotationOffset ?? []))).not.toBeCloseTo(1, 5);
    for (const attachment of structural) {
      expect(attachment.rotationOffset).toEqual([0, 0, 0, 1]);
    }
  });
});

describe('WP3-SD-12 semantic and view-state separation', () => {
  it('emits no view-only state and is insensitive to external view state', () => {
    const state = customizedState();
    const viewState = {
      camera: { position: [0, 0.2, 0.6] },
      orbit: 1.2,
      zoom: 2,
      viewport: 'wide',
      hover: 'instance-base',
      selection: ['instance-base'],
      activeTab: 'catalog',
      locale: 'id',
    };

    const first = serializeSavedDesignV3(asDesign(state), catalog);
    viewState.zoom = 9;
    viewState.selection = [];
    const second = serializeSavedDesignV3(asDesign(state), catalog);

    expect(second).toEqual(first);
    expect(first.ok).toBe(true);
    if (!first.ok) throw new Error('expected serialization to succeed');
    for (const key of VIEW_ONLY_KEYS) {
      expect(Object.keys(first.design)).not.toContain(key);
      expect(JSON.stringify(first.design)).not.toContain(`"${key}"`);
    }
  });

  it('rejects a semantic state that carries view-only keys instead of stripping them', () => {
    const state = customizedState();
    (state as unknown as Record<string, unknown>).camera = { position: [0, 0, 0] };
    const result = serializeSavedDesignV3(asDesign(state), catalog);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error('expected serialization to fail');
    expect(result.reasonCode).toBe('WP3-SCHEMA-INVALID');
    expect(result.issues.some((issue) => issue.message.includes('camera'))).toBe(true);
  });
});

describe('WP3-SD-13 deterministic, argument-only emission', () => {
  it('produces identical frozen output for identical arguments', () => {
    const state = customizedState();
    const first = serializeSavedDesignV3(asDesign(state), catalog);
    const second = serializeSavedDesignV3(asDesign(state), catalog);
    expect(second).toEqual(first);
    expect(first.ok).toBe(true);
    if (!first.ok) throw new Error('expected serialization to succeed');
    expect(Object.isFrozen(first.design)).toBe(true);

    const jsonFirst = serializeSavedDesignV3Json(asDesign(state), catalog);
    const jsonSecond = serializeSavedDesignV3Json(asDesign(state), catalog);
    expect(jsonSecond).toEqual(jsonFirst);
  });

  it('exposes plain JSON text without any canonical or hash format claim', () => {
    const state = customizedState();
    const serialized = serializeSavedDesignV3(asDesign(state), catalog);
    const json = serializeSavedDesignV3Json(asDesign(state), catalog);
    expect(serialized.ok).toBe(true);
    expect(json.ok).toBe(true);
    if (!serialized.ok || !json.ok) throw new Error('expected serialization to succeed');
    expect(typeof json.json).toBe('string');
    expect(JSON.parse(json.json)).toEqual(serialized.design);
    expect(json.json).toBe(JSON.stringify(serialized.design));
  });

  it('propagates serializer failures through the JSON text wrapper', () => {
    const state = starterState();
    state.instances = state.instances.filter((instance) => instance.id !== 'instance-base');
    const json = serializeSavedDesignV3Json(asDesign(state), catalog);
    expect(json.ok).toBe(false);
    if (json.ok) throw new Error('expected JSON emission to fail');
    expect(json.reasonCode).toBe('WP2-STRUCTURAL-INTEGRITY');
  });
});

describe('WP3-SD-14 exact field allowlist', () => {
  it('emits only allowlisted keys at every depth', () => {
    const result = serializeSavedDesignV3(asDesign(customizedState()), catalog);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected serialization to succeed');

    const seen = new Set<string>();
    collectKeys(result.design, seen);
    expect([...seen].sort()).toEqual(
      [...TOP_LEVEL_KEYS, ...INSTANCE_KEYS, ...ATTACHMENT_KEYS].sort(),
    );
    for (const key of EXCLUDED_METADATA_KEYS) {
      expect(seen.has(key)).toBe(false);
    }
    for (const key of VIEW_ONLY_KEYS) {
      expect(seen.has(key)).toBe(false);
    }
    expect(seen.has('schemaVersion')).toBe(false);
  });

  it('preserves instances[] and attachments[] order verbatim', () => {
    const state = starterState();
    const byId = new Map(state.instances.map((instance) => [instance.id, instance]));
    const pick = (instanceId: string): MutableInstance => {
      const found = byId.get(instanceId);
      if (!found) throw new Error(`missing ${instanceId}`);
      return found;
    };
    state.instances = [pick('instance-chain'), pick('instance-base'), pick('instance-connector-top'), pick('instance-connector-bottom')];
    state.attachments.reverse();

    const result = serializeSavedDesignV3(asDesign(state), catalog);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected serialization to succeed');
    expect(result.design.instances.map((instance) => instance.id)).toEqual([
      'instance-chain',
      'instance-base',
      'instance-connector-top',
      'instance-connector-bottom',
    ]);
    expect(result.design.attachments.map((attachment) => `${attachment.parentInstance}/${attachment.parentAnchor}`)).toEqual([
      'instance-chain/bottom-end',
      'instance-connector-top/outer',
      'instance-base/lower-eye',
    ]);
  });
});

it('round-trips the controlled Gold starter and preserves both 10 mm output IDs', () => {
  const starter = manifest.initialSavedDesignV3;
  const result = serializeSavedDesignV3(starter, catalog);
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(result.message);
  expect(result.design).toEqual(starter);
  expect(result.design.instances).toHaveLength(6);
  expect(result.design.attachments).toHaveLength(5);
  expect(result.design.attachments.filter(edge => edge.parentInstance === 'instance-connector-top')
    .map(edge => edge.parentAnchor)).toEqual(['outer','outer-2']);
});
