import { chainAssemblyFixture } from '../test/chainAssemblyFixture';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { CatalogProjection, Manifest } from './controlledData';
import { buildCatalogProjection } from './catalogProjection';
import { restoreSavedDesignV3 } from './savedDesignRestore';
import { serializeSavedDesignV3 } from './savedDesignSerializer';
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

const VIEW_ONLY_KEYS = ['camera', 'orbit', 'zoom', 'viewport', 'hover', 'selection', 'activeTab', 'locale'];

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

const addCharm = (state: MutableState, instanceId: string, anchorId: string, rotationOffset: number[]): void => {
  state.instances.push({ id: instanceId, productId: 'charm-03-mini-star', colorId: 'silver' });
  state.attachments.push({
    parentInstance: 'instance-chain',
    parentAnchor: anchorId,
    childInstance: instanceId,
    childAnchor: 'top-bail',
    rotationOffset,
  });
};

/** Starter plus swapped Base/Chain, a recoloured jump ring and 3 charms. */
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

const serializeToText = (state: MutableState): string => {
  const serialized = serializeSavedDesignV3(asDesign(state), catalog);
  if (!serialized.ok) throw new Error(`expected serialization to succeed: ${serialized.message}`);
  return JSON.stringify(serialized.design);
};

const expectRestoreFailure = (result: ReturnType<typeof restoreSavedDesignV3>) => {
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error('expected restore to fail');
  expect('design' in result).toBe(false);
  expect(result.stateUnchanged).toBe(true);
  return result;
};

describe('WP3-SD-02 matching v3 round-trip through the restore guard', () => {
  it.each([
    ['initial starter', starterState],
    ['customized design', customizedState],
  ] as const)('restores the %s exactly', (_label, build) => {
    const source = build();
    const text = serializeToText(source);
    const committed = starterState() as unknown as SemanticDesignState;
    const snapshot = JSON.parse(JSON.stringify(committed)) as unknown;

    const result = restoreSavedDesignV3(committed, text, catalog);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(`expected restore to succeed: ${result.message}`);

    expect(result.design).toEqual(source);
    expect(result.design.designSchemaVersion).toBe(catalog.identities.designSchemaVersion);
    expect(result.design.starterId).toBe(catalog.identities.starterId);
    expect(result.design.fixtureVersion).toBe(catalog.identities.fixtureVersion);
    expect(result.design.catalogId).toBe(catalog.identities.catalogId);
    expect(result.design.catalogVersion).toBe(catalog.identities.catalogVersion);
    expect(committed).toEqual(snapshot);
    expect(Object.isFrozen(result.design)).toBe(true);
    expect(Object.isFrozen(result.design.instances[0])).toBe(true);
    expect(Object.isFrozen(result.design.attachments[0].rotationOffset)).toBe(true);
  });

  it('accepts an already-parsed plain object payload', () => {
    const source = customizedState();
    const committed = starterState() as unknown as SemanticDesignState;
    const result = restoreSavedDesignV3(committed, source, catalog);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(`expected restore to succeed: ${result.message}`);
    expect(result.design).toEqual(source);
  });

  it('preserves instances[] and attachments[] order verbatim through serialize -> restore', () => {
    const state = starterState();
    const byId = new Map(state.instances.map((instance) => [instance.id, instance]));
    const pick = (instanceId: string): MutableInstance => {
      const found = byId.get(instanceId);
      if (!found) throw new Error(`missing ${instanceId}`);
      return found;
    };
    state.instances = [pick('instance-chain'), pick('instance-base'), pick('instance-connector-top'), pick('instance-connector-bottom')];
    state.attachments.reverse();
    const text = serializeToText(state);
    const committed = starterState() as unknown as SemanticDesignState;

    const result = restoreSavedDesignV3(committed, text, catalog);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(`expected restore to succeed: ${result.message}`);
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

describe('WP3-SD-03 isolated identity and version mismatches through the guard', () => {
  const identityCases: ReadonlyArray<readonly [string, unknown]> = [
    ['designSchemaVersion', 4],
    ['starterId', 'bag-charm-starter-v1'],
    ['fixtureVersion', '1.0.0'],
    ['catalogId', 'reference-a'],
    ['catalogVersion', '9.9.9'],
  ];

  it.each(identityCases)('rejects an incoming %s mismatch', (field, value) => {
    const payload = customizedState();
    (payload as unknown as Record<string, unknown>)[field] = value;
    const committed = customizedState() as unknown as SemanticDesignState;
    const snapshot = JSON.parse(JSON.stringify(committed)) as unknown;

    const result = expectRestoreFailure(restoreSavedDesignV3(committed, JSON.stringify(payload), catalog));
    expect(result.reasonCode).toBe('WP3-IDENTITY-MISMATCH');
    expect(result.issues.some((issue) => issue.path === `$.${field}`)).toBe(true);
    expect(result.lastValidState).toBe(committed);
    expect(committed).toEqual(snapshot);
  });

  it('rejects when the active projection identities differ from the incoming payload', () => {
    const alienCatalog: CatalogProjection = {
      ...catalog,
      identities: { ...catalog.identities, catalogVersion: '9.9.9' },
    };
    const committed = customizedState() as unknown as SemanticDesignState;
    const snapshot = JSON.parse(JSON.stringify(committed)) as unknown;
    const payload = serializeToText(customizedState());

    const result = expectRestoreFailure(restoreSavedDesignV3(committed, payload, alienCatalog));
    expect(result.reasonCode).toBe('WP3-IDENTITY-MISMATCH');
    expect(result.issues.some((issue) => issue.path === '$.catalogVersion')).toBe(true);
    expect(result.lastValidState).toBe(committed);
    expect(committed).toEqual(snapshot);
  });
});

describe('WP3-SD-08 corrupt or incomplete semantic arrays', () => {
  const semanticCases: ReadonlyArray<readonly [string, (state: MutableState) => void, string]> = [
    [
      'unknown productId',
      (state) => {
        state.instances[0].productId = 'base-99-ghost';
      },
      'WP2-PRODUCT-NOT-FOUND',
    ],
    [
      'disallowed colorId for the product',
      (state) => {
        state.instances[0].colorId = 'silver';
      },
      'WP2-COLOR-NOT-ALLOWED',
    ],
    [
      'duplicate instance id',
      (state) => {
        state.instances.push({ id: 'instance-connector-top', productId: 'connector-01-jump-ring-6mm', colorId: 'silver' });
      },
      'WP2-DUPLICATE-INSTANCE-ID',
    ],
    [
      'unresolved child instance reference',
      (state) => {
        state.attachments[1].childInstance = 'instance-ghost';
      },
      'WP2-INSTANCE-NOT-FOUND',
    ],
    [
      'unknown parent anchor',
      (state) => {
        state.attachments[0].parentAnchor = 'ghost-anchor';
      },
      'WP2-ANCHOR-NOT-FOUND',
    ],
    [
      'reversed bail to ring link',
      (state) => {
        state.instances.push({ id: 'instance-charm-parent', productId: 'charm-01-double-starburst', colorId: 'silver' });
        state.attachments.push({
          parentInstance: 'instance-charm-parent',
          parentAnchor: 'top-bail',
          childInstance: 'instance-chain',
          childAnchor: 'top-end',
          rotationOffset: [0, 0, 0, 1],
        });
      },
      'WP2-RULE-NOT-ALLOWED',
    ],
    [
      'double decorative occupancy on one anchor',
      (state) => {
        addCharm(state, 'instance-charm-a', 'link-01', [0, 0, 0, 1]);
        addCharm(state, 'instance-charm-b', 'link-01', [0, 0, 0, 1]);
      },
      'WP2-ANCHOR-OCCUPIED',
    ],
    [
      'decorative overflow beyond plastic-chain capacity',
      (state) => {
        const chain = findInstance(state, 'instance-chain');
        chain.productId = 'chain-02-plastic-oval';
        chain.colorId = 'putih';
        for (const anchorId of ['link-01', 'link-02', 'link-03', 'link-04', 'link-05']) {
          addCharm(state, `instance-charm-${anchorId}`, anchorId, [0, 0, 0, 1]);
        }
      },
      'WP2-ANCHOR-NOT-FOUND',
    ],
  ];

  it.each(semanticCases)('rejects %s through the WP-2 layer', (_label, mutate, expectedCode) => {
    const state = customizedState();
    mutate(state);
    const committed = customizedState() as unknown as SemanticDesignState;
    const snapshot = JSON.parse(JSON.stringify(committed)) as unknown;

    const result = expectRestoreFailure(restoreSavedDesignV3(committed, JSON.stringify(state), catalog));
    expect(result.reasonCode).toMatch(/^WP2-/);
    expect(result.issues.map((issue) => issue.code)).toContain(expectedCode);
    expect(result.lastValidState).toBe(committed);
    expect(committed).toEqual(snapshot);
  });

  it('rejects a state with a structurally invalid attachment count', () => {
    const state = customizedState();
    state.attachments = state.attachments.filter((attachment) => attachment.parentAnchor !== 'lower-eye');
    const committed = customizedState() as unknown as SemanticDesignState;
    const result = expectRestoreFailure(restoreSavedDesignV3(committed, JSON.stringify(state), catalog));
    expect(result.issues.map((issue) => issue.code)).toContain('WP2-ORPHAN-OR-CYCLE');
  });

  it('rejects a state with an orphan decorative instance', () => {
    const state = customizedState();
    state.instances.push({ id: 'instance-charm-orphan', productId: 'charm-02-crescent-moon-star', colorId: 'silver' });
    const committed = customizedState() as unknown as SemanticDesignState;
    const result = expectRestoreFailure(restoreSavedDesignV3(committed, JSON.stringify(state), catalog));
    expect(result.issues.map((issue) => issue.code)).toContain('WP2-ORPHAN-OR-CYCLE');
  });
});

describe('WP3-SD-10 quaternion preservation and structural identity through the guard', () => {
  it('preserves decorative tuples verbatim without normalisation or reordering', () => {
    const source = customizedState();
    const committed = starterState() as unknown as SemanticDesignState;
    const result = restoreSavedDesignV3(committed, serializeToText(source), catalog);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(`expected restore to succeed: ${result.message}`);

    const crescent = result.design.attachments.find((attachment) => attachment.childInstance === 'instance-charm-crescent');
    const mini = result.design.attachments.find((attachment) => attachment.childInstance === 'instance-charm-mini');
    expect(crescent?.rotationOffset).toEqual([0.1, -2, 3.5, 0.25]);
    expect(mini?.rotationOffset).toEqual([0.5, 0.5, 0.5, 0.5]);
    expect(Object.isFrozen(crescent?.rotationOffset)).toBe(true);
  });

  it('rejects a non-identity tuple on a structural attachment via WP-2 rules', () => {
    const state = customizedState();
    state.attachments[0].rotationOffset = [0.1, -2, 3.5, 0.25];
    const committed = customizedState() as unknown as SemanticDesignState;
    const snapshot = JSON.parse(JSON.stringify(committed)) as unknown;
    const result = expectRestoreFailure(restoreSavedDesignV3(committed, JSON.stringify(state), catalog));
    expect(result.issues.map((issue) => issue.code)).toContain('WP2-STRUCTURAL-INTEGRITY');
    expect(committed).toEqual(snapshot);
  });
});

describe('WP3-SD-11 last-valid-state preservation on every failure category', () => {
  const failurePayloads: ReadonlyArray<readonly [string, () => unknown]> = [
    ['unparseable JSON text', () => '{'],
    ['empty JSON text', () => '   '],
    ['non-object root', () => 42],
    [
      'legacy v2 payload',
      () => {
        const payload = customizedState();
        payload.designSchemaVersion = 2;
        return JSON.stringify(payload);
      },
    ],
    [
      'missing top-level field',
      () => {
        const payload = customizedState() as unknown as Record<string, unknown>;
        delete payload.attachments;
        return payload;
      },
    ],
    [
      'extra top-level field',
      () => {
        const payload = customizedState() as unknown as Record<string, unknown>;
        payload.thumbnail = 'thumb.png';
        return payload;
      },
    ],
    [
      'nested schema problem',
      () => {
        const payload = customizedState();
        delete (payload.instances[0] as unknown as Record<string, unknown>).colorId;
        return payload;
      },
    ],
    [
      'identity mismatch',
      () => {
        const payload = customizedState() as unknown as Record<string, unknown>;
        payload.catalogId = 'reference-a';
        return payload;
      },
    ],
    [
      'semantic product failure',
      () => {
        const payload = customizedState();
        payload.instances[0].productId = 'base-99-ghost';
        return payload;
      },
    ],
    [
      'semantic occupancy failure',
      () => {
        const payload = customizedState();
        addCharm(payload, 'instance-charm-a', 'link-01', [0, 0, 0, 1]);
        addCharm(payload, 'instance-charm-b', 'link-01', [0, 0, 0, 1]);
        return payload;
      },
    ],
  ];

  it.each(failurePayloads)('preserves the last valid state on %s', (_label, buildPayload) => {
    const committed = customizedState() as unknown as SemanticDesignState;
    const snapshot = JSON.parse(JSON.stringify(committed)) as unknown;
    const result = expectRestoreFailure(restoreSavedDesignV3(committed, buildPayload(), catalog));

    expect(result.lastValidState).toBe(committed);
    expect(result.stateUnchanged).toBe(true);
    expect(result.issues.length).toBeGreaterThan(0);
    expect(typeof result.reasonCode).toBe('string');
    expect(typeof result.message).toBe('string');
    expect(committed).toEqual(snapshot);
    expect(Object.isFrozen(committed)).toBe(false);
    expect(committed.instances).toHaveLength(10);
  });
});

describe('WP3-SD-12 view-only state never reaches the restored design', () => {
  it.each(VIEW_ONLY_KEYS)('rejects a payload carrying %s', (key) => {
    const payload = customizedState() as unknown as Record<string, unknown>;
    payload[key] = 'view-only';
    const committed = customizedState() as unknown as SemanticDesignState;
    const result = expectRestoreFailure(restoreSavedDesignV3(committed, payload, catalog));
    expect(result.reasonCode).toBe('WP3-SCHEMA-INVALID');
    expect(result.issues.some((issue) => issue.message.includes(key))).toBe(true);
  });

  it('restores a design that contains no view-only keys', () => {
    const committed = starterState() as unknown as SemanticDesignState;
    const result = restoreSavedDesignV3(committed, serializeToText(customizedState()), catalog);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(`expected restore to succeed: ${result.message}`);
    const text = JSON.stringify(result.design);
    for (const key of VIEW_ONLY_KEYS) {
      expect(text).not.toContain(`"${key}"`);
    }
  });
});

describe('WP3-SD-13 guard determinism and input safety', () => {
  it('returns identical frozen output for identical arguments', () => {
    const committed = starterState() as unknown as SemanticDesignState;
    const text = serializeToText(customizedState());
    const first = restoreSavedDesignV3(committed, text, catalog);
    const second = restoreSavedDesignV3(committed, text, catalog);
    expect(second).toEqual(first);
    expect(first.ok).toBe(true);
    if (!first.ok) throw new Error(`expected restore to succeed: ${first.message}`);
    expect(Object.isFrozen(first.design)).toBe(true);
  });

  it('never mutates or freezes the caller-owned incoming object', () => {
    const committed = starterState() as unknown as SemanticDesignState;
    const payload = customizedState();
    const snapshot = JSON.parse(JSON.stringify(payload)) as unknown;
    const result = restoreSavedDesignV3(committed, payload, catalog);
    expect(result.ok).toBe(true);
    expect(Object.isFrozen(payload)).toBe(false);
    expect(Object.isFrozen(payload.instances[0])).toBe(false);
    expect(Object.isFrozen(payload.attachments[3].rotationOffset)).toBe(false);
    expect(payload).toEqual(snapshot);
  });

  it('keeps the restored design detached from the caller payload', () => {
    const committed = starterState() as unknown as SemanticDesignState;
    const payload = customizedState();
    const result = restoreSavedDesignV3(committed, payload, catalog);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(`expected restore to succeed: ${result.message}`);
    expect(result.design).not.toBe(payload);
    expect(result.design.instances[0]).not.toBe(payload.instances[0]);
    payload.instances[0].colorId = 'birel';
    expect(result.design.instances[0].colorId).toBe('hitam');
  });
});

const versionPairs = [0, 1, 2, 3, 4, 5].flatMap(fixture =>
  [0, 1, 2, 3, 4, 5].filter(catalog => fixture !== 5 || catalog !== 5)
    .map(catalog => [`2.${fixture}.0`, `1.${catalog}.0`] as const),
);

it.each(versionPairs)('rejects %s / %s without replacing the last valid reference', (fixtureVersion,catalogVersion) => {
  const active = starterState();
  const old = { ...active, fixtureVersion, catalogVersion };
  const result = expectRestoreFailure(restoreSavedDesignV3(active, old, catalog));
  expect(result.reasonCode).toBe('WP3-IDENTITY-MISMATCH');
  expect(result.lastValidState).toBe(active);
});

it('rejects the former 2.0.0 / 1.0.0 v3 starter by identity before graph validation', () => {
  const active = starterState();
  const old = { ...active, fixtureVersion: '2.0.0', catalogVersion: '1.0.0',
    instances: active.instances.slice(0,3), attachments: active.attachments.slice(0,2) };
  old.instances[1] = { ...old.instances[1], id: 'instance-connector' };
  old.attachments[0] = { ...old.attachments[0], childInstance: 'instance-connector' };
  old.attachments[1] = { ...old.attachments[1], parentInstance: 'instance-connector' };
  const result = expectRestoreFailure(restoreSavedDesignV3(active, JSON.stringify(old), catalog));
  expect(result.reasonCode).toBe('WP3-IDENTITY-MISMATCH');
  expect(result.lastValidState).toBe(active);
});

it('rejects direct LICHÉRA siblings on one 10 mm ring without replacing the last valid state', () => {
  const committed = manifest.initialSavedDesignV3;
  const top = 'instance-connector-top';
  const instances = committed.instances.slice(0,2);
  const attachments = committed.attachments.slice(0,1);
  const invalid = { ...committed, instances: [...instances,
    { id: 'k', productId: 'charm-lichera-letter-k', colorId: 'lichera-violet-allure' },
    { id: 'f', productId: 'charm-lichera-letter-f', colorId: 'lichera-dark-galaxy' },
  ], attachments: [...attachments,
    { parentInstance: top, parentAnchor: 'outer', childInstance: 'k', childAnchor: 'top-bail', rotationOffset: [0,0,0,1] },
    { parentInstance: top, parentAnchor: 'outer-2', childInstance: 'f', childAnchor: 'top-bail', rotationOffset: [0,0,0,1] },
  ] };
  const result = restoreSavedDesignV3(committed, invalid, catalog);
  expect(result).toMatchObject({ ok: false, reasonCode: 'WP2-RULE-NOT-ALLOWED', stateUnchanged: true });
  if (result.ok) throw Error('Expected the direct sibling rule to reject this design');
  expect(result.lastValidState).toBe(committed);
  expect(restoreSavedDesignV3(committed, {...invalid, instances: invalid.instances.slice(0,-1),
    attachments: invalid.attachments.slice(0,-1) }, catalog).ok).toBe(true);
});
