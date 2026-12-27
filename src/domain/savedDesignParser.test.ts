import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseSavedDesignV3 } from './savedDesignParser';

const TOP_LEVEL_KEYS = [
  'designSchemaVersion',
  'starterId',
  'fixtureVersion',
  'catalogId',
  'catalogVersion',
  'instances',
  'attachments',
];

const EXCLUDED_KEYS = [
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
  'camera',
  'orbit',
  'zoom',
  'viewport',
  'hover',
  'selection',
  'activeTab',
  'locale',
];

const rawStarter = (): Record<string, unknown> =>
  JSON.parse(
    readFileSync(resolve(process.cwd(), 'src/data/fixtures/real-assets-v1/real-assets-v1_starter_v3.json'), 'utf8'),
  ) as Record<string, unknown>;

const instancesOf = (payload: Record<string, unknown>): Record<string, unknown>[] =>
  payload.instances as Record<string, unknown>[];

const attachmentsOf = (payload: Record<string, unknown>): Record<string, unknown>[] =>
  payload.attachments as Record<string, unknown>[];

const expectFailure = (result: ReturnType<typeof parseSavedDesignV3>) => {
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error('expected parsing to fail');
  expect('design' in result).toBe(false);
  return result;
};

describe('WP3-SD-04 missing top-level fields', () => {
  it.each(TOP_LEVEL_KEYS)('rejects a payload without %s', (field) => {
    const payload = rawStarter();
    delete payload[field];
    const result = expectFailure(parseSavedDesignV3(payload));
    expect(result.reasonCode).toBe('WP3-SCHEMA-INVALID');
    expect(result.issues.some((issue) => issue.path === '$' && issue.message.includes(field))).toBe(true);
  });
});

describe('WP3-SD-05 extra top-level fields', () => {
  it.each(EXCLUDED_KEYS)('rejects extra top-level key %s without stripping it', (key) => {
    const payload = rawStarter();
    payload[key] = key === 'unitPriceIdr' || key === 'totalIdr' ? 2920 : 'excluded';
    const result = expectFailure(parseSavedDesignV3(payload));
    expect(result.reasonCode).toBe('WP3-SCHEMA-INVALID');
    expect(result.issues.some((issue) => issue.message.includes('Unexpected field') && issue.message.includes(key))).toBe(
      true,
    );
  });
});

describe('WP3-SD-06 nested record fields', () => {
  const nestedCases: ReadonlyArray<readonly [string, (payload: Record<string, unknown>) => void, string]> = [
    [
      'instance missing colorId',
      (payload) => {
        delete instancesOf(payload)[0].colorId;
      },
      '$.instances[0].colorId',
    ],
    [
      'instance missing id',
      (payload) => {
        delete instancesOf(payload)[0].id;
      },
      '$.instances[0].id',
    ],
    [
      'instance with an extra role key',
      (payload) => {
        instancesOf(payload)[0].role = 'base';
      },
      '$.instances[0]',
    ],
    [
      'instance with an extra unitPriceIdr key',
      (payload) => {
        instancesOf(payload)[0].unitPriceIdr = 2500;
      },
      '$.instances[0]',
    ],
    [
      'instance with a non-string colorId',
      (payload) => {
        instancesOf(payload)[0].colorId = 42;
      },
      '$.instances[0].colorId',
    ],
    [
      'attachment missing rotationOffset',
      (payload) => {
        delete attachmentsOf(payload)[0].rotationOffset;
      },
      '$.attachments[0].rotationOffset',
    ],
    [
      'attachment with an extra connectorRuleId key',
      (payload) => {
        attachmentsOf(payload)[0].connectorRuleId = 'RING_TO_RING';
      },
      '$.attachments[0]',
    ],
    [
      'attachment with an extra componentDefinitionId key',
      (payload) => {
        attachmentsOf(payload)[0].componentDefinitionId = 'def-1';
      },
      '$.attachments[0]',
    ],
    [
      'attachment with an empty parentAnchor',
      (payload) => {
        attachmentsOf(payload)[0].parentAnchor = '';
      },
      '$.attachments[0].parentAnchor',
    ],
    [
      'attachments not an array',
      (payload) => {
        payload.attachments = {};
      },
      '$.attachments',
    ],
    [
      'instance record that is not an object',
      (payload) => {
        (payload.instances as unknown[]).push('instance');
      },
      '$.instances[6]',
    ],
  ];

  it.each(nestedCases)('rejects %s', (_label, mutate, expectedPath) => {
    const payload = rawStarter();
    mutate(payload);
    const result = expectFailure(parseSavedDesignV3(payload));
    expect(result.reasonCode).toBe('WP3-SCHEMA-INVALID');
    expect(result.issues.some((issue) => issue.path === expectedPath)).toBe(true);
  });

  it('rejects excluded metadata nested on a decorative attachment', () => {
    const payload = rawStarter();
    payload.instances = [
      ...instancesOf(payload),
      { id: 'instance-charm-1', productId: 'charm-01-double-starburst', colorId: 'silver' },
    ];
    payload.attachments = [
      ...attachmentsOf(payload),
      {
        parentInstance: 'instance-chain',
        parentAnchor: 'link-01',
        childInstance: 'instance-charm-1',
        childAnchor: 'top-bail',
        rotationOffset: [0, 0, 0, 1],
        displayName: 'Star',
      },
    ];
    const result = expectFailure(parseSavedDesignV3(payload));
    expect(result.reasonCode).toBe('WP3-SCHEMA-INVALID');
    expect(result.issues.some((issue) => issue.path === '$.attachments[5]')).toBe(true);
  });
});

describe('WP3-SD-07 malformed payload text and non-object roots', () => {
  const payloadCases: ReadonlyArray<readonly [string, unknown, string]> = [
    ['unparseable text', '{', 'WP3-JSON-INVALID'],
    ['empty text', '', 'WP3-JSON-INVALID'],
    ['whitespace-only text', '   ', 'WP3-JSON-INVALID'],
    ['JSON null text', 'null', 'WP3-SCHEMA-INVALID'],
    ['JSON array text', '[]', 'WP3-SCHEMA-INVALID'],
    ['JSON number text', '42', 'WP3-SCHEMA-INVALID'],
    ['JSON string text', '"x"', 'WP3-SCHEMA-INVALID'],
    ['JSON boolean text', 'true', 'WP3-SCHEMA-INVALID'],
    ['null value', null, 'WP3-SCHEMA-INVALID'],
    ['array value', [], 'WP3-SCHEMA-INVALID'],
    ['number value', 42, 'WP3-SCHEMA-INVALID'],
    ['boolean value', true, 'WP3-SCHEMA-INVALID'],
    ['undefined value', undefined, 'WP3-SCHEMA-INVALID'],
  ];

  it.each(payloadCases)('rejects %s', (_label, payload, expectedCode) => {
    const result = expectFailure(parseSavedDesignV3(payload));
    expect(result.reasonCode).toBe(expectedCode);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].path).toBe('$');
  });
});

const versionPairs = [0, 1, 2, 3, 4, 5].flatMap(fixture =>
  [0, 1, 2, 3, 4, 5].filter(catalog => fixture !== 5 || catalog !== 5)
    .map(catalog => [`2.${fixture}.0`, `1.${catalog}.0`] as const),
);

it.each(versionPairs)('rejects obsolete fixture %s and catalog %s', (fixtureVersion,catalogVersion) => {
  const result = expectFailure(parseSavedDesignV3({ ...rawStarter(), fixtureVersion, catalogVersion }));
  expect(result.reasonCode).toBe('WP3-IDENTITY-MISMATCH');
});

describe('WP3-SD-03 identity and version mismatch', () => {
  const identityCases: ReadonlyArray<readonly [string, unknown]> = [
    ['designSchemaVersion', 4],
    ['starterId', 'bag-charm-starter-v1'],
    ['fixtureVersion', '1.0.0'],
    ['catalogId', 'reference-a'],
    ['catalogVersion', '9.9.9'],
  ];

  it.each(identityCases)('reports a %s mismatch as an identity issue', (field, value) => {
    const payload = rawStarter();
    payload[field] = value;
    const result = expectFailure(parseSavedDesignV3(payload));
    expect(result.reasonCode).toBe('WP3-IDENTITY-MISMATCH');
    expect(result.issues.some((issue) => issue.code === 'WP3-IDENTITY-MISMATCH' && issue.path === `$.${field}`)).toBe(
      true,
    );
  });

  it('maps a wrong-typed identity value to a schema problem', () => {
    const payload = rawStarter();
    payload.designSchemaVersion = '3';
    payload.starterId = 7;
    const result = expectFailure(parseSavedDesignV3(payload));
    expect(result.reasonCode).toBe('WP3-SCHEMA-INVALID');
    expect(result.issues.every((issue) => issue.code === 'WP3-SCHEMA-INVALID')).toBe(true);
  });
});

describe('WP3-SD-09 legacy v1 and v2 rejection without migration', () => {
  const legacyV1WithSchemaVersion = (): Record<string, unknown> => ({
    schemaVersion: 1,
    designId: 'legacy-design',
    instances: [],
    attachments: [],
  });

  const legacyV1WithDesignSchemaVersion = (): Record<string, unknown> => {
    const payload = rawStarter();
    payload.designSchemaVersion = 1;
    return payload;
  };

  const legacyV2 = (): Record<string, unknown> => {
    const payload = rawStarter();
    payload.designSchemaVersion = 2;
    return payload;
  };

  const legacyV2TwoKeyInstances = (): Record<string, unknown> => ({
    designSchemaVersion: 2,
    starterId: 'bag-charm-real-asset-starter',
    fixtureVersion: '2.0.0',
    catalogId: 'real-assets-v1',
    catalogVersion: '1.0.0',
    instances: [{ id: 'instance-base', productId: 'base-03-heart-carabiner' }],
    attachments: [],
  });

  it.each([
    ['v1 schemaVersion payload', legacyV1WithSchemaVersion, 'v1'],
    ['v1 designSchemaVersion payload', legacyV1WithDesignSchemaVersion, 'v1'],
    ['v2 payload', legacyV2, 'v2'],
    ['v2 two-key instance payload', legacyV2TwoKeyInstances, 'v2'],
  ] as const)('rejects a %s', (_label, build, version) => {
    const result = expectFailure(parseSavedDesignV3(build()));
    expect(result.reasonCode).toBe('WP3-LEGACY-SCHEMA');
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].message).toContain(version);
    expect(result.issues[0].message).toContain('migration');
  });
});

describe('WP3-SD-10 quaternion tuple validation in the parser', () => {
  const malformedRotations: ReadonlyArray<readonly [string, unknown]> = [
    ['3 elements', [0, 0, 1]],
    ['5 elements', [0, 0, 0, 1, 0]],
    ['string element', [0, 0, 0, '1']],
    ['boolean element', [0, 0, 0, true]],
    ['null element', [0, 0, 0, null]],
    ['NaN element', [0, 0, 0, Number.NaN]],
    ['infinite element', [0, 0, 0, Number.POSITIVE_INFINITY]],
    ['non-array value', '0,0,0,1'],
  ];

  it.each(malformedRotations)('rejects a rotationOffset with %s', (_label, rotationOffset) => {
    const payload = rawStarter();
    attachmentsOf(payload)[0].rotationOffset = rotationOffset;
    const result = expectFailure(parseSavedDesignV3(payload));
    expect(result.reasonCode).toBe('WP3-SCHEMA-INVALID');
    expect(result.issues.some((issue) => issue.path === '$.attachments[0].rotationOffset')).toBe(true);
  });

  it('accepts and preserves a non-identity non-normalised decorative tuple', () => {
    const payload = rawStarter();
    payload.instances = [
      ...instancesOf(payload),
      { id: 'instance-charm-1', productId: 'charm-01-double-starburst', colorId: 'silver' },
    ];
    payload.attachments = [
      ...attachmentsOf(payload),
      {
        parentInstance: 'instance-chain',
        parentAnchor: 'link-01',
        childInstance: 'instance-charm-1',
        childAnchor: 'top-bail',
        rotationOffset: [0.1, -2, 3.5, 0.25],
      },
    ];
    const result = parseSavedDesignV3(payload);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected parsing to succeed');
    const decorative = result.design.attachments[5];
    expect(decorative.rotationOffset).toHaveLength(4);
    expect(decorative.rotationOffset[0]).toBe(0.1);
    expect(decorative.rotationOffset[1]).toBe(-2);
    expect(decorative.rotationOffset[2]).toBe(3.5);
    expect(decorative.rotationOffset[3]).toBe(0.25);
    expect(result.design.attachments[0].rotationOffset).toEqual([0, 0, 0, 1]);
  });

  it('does not add structural rotation rules beyond the WP-2 semantic layer', () => {
    const payload = rawStarter();
    attachmentsOf(payload)[0].rotationOffset = [0.1, -2, 3.5, 0.25];
    const result = parseSavedDesignV3(payload);
    expect(result.ok).toBe(true);
  });
});

describe('WP3-SD-12 view-only state is rejected, never silently dropped', () => {
  it.each(['camera', 'orbit', 'zoom', 'viewport', 'hover', 'selection', 'activeTab', 'locale'])(
    'rejects %s in JSON text payloads',
    (key) => {
      const payload = rawStarter();
      payload[key] = 'view-only';
      const result = expectFailure(parseSavedDesignV3(JSON.stringify(payload)));
      expect(result.reasonCode).toBe('WP3-SCHEMA-INVALID');
      expect(result.issues.some((issue) => issue.message.includes(key))).toBe(true);
    },
  );
});

describe('WP3-SD-13 parser determinism and caller-input safety', () => {
  it('accepts JSON text and a plain object with identical results', () => {
    const payload = rawStarter();
    const fromValue = parseSavedDesignV3(payload);
    const fromText = parseSavedDesignV3(JSON.stringify(payload));
    expect(fromText).toEqual(fromValue);
    expect(parseSavedDesignV3(payload)).toEqual(fromValue);
  });

  it('never mutates and never freezes a mutable caller-owned payload', () => {
    const payload = rawStarter();
    const snapshot = JSON.parse(JSON.stringify(payload)) as unknown;
    const result = parseSavedDesignV3(payload);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected parsing to succeed');

    expect(Object.isFrozen(payload)).toBe(false);
    expect(Object.isFrozen(instancesOf(payload)[0])).toBe(false);
    expect(Object.isFrozen(attachmentsOf(payload)[0].rotationOffset)).toBe(false);
    expect(payload).toEqual(snapshot);
    expect(result.design).not.toBe(payload);
    expect(result.design.instances[0]).not.toBe(instancesOf(payload)[0]);

    expect(Object.isFrozen(result.design)).toBe(true);
    expect(Object.isFrozen(result.design.instances)).toBe(true);
    expect(Object.isFrozen(result.design.instances[0])).toBe(true);
    expect(Object.isFrozen(result.design.attachments[0])).toBe(true);
    expect(Object.isFrozen(result.design.attachments[0].rotationOffset)).toBe(true);
  });
});

describe('WP3-SD-14 parser field allowlist', () => {
  it('accepts the exact 7/3/5 envelope and reports zero issues', () => {
    const result = parseSavedDesignV3(rawStarter());
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected parsing to succeed');
    expect(Object.keys(result.design)).toEqual(TOP_LEVEL_KEYS);
    for (const instance of result.design.instances) {
      expect(Object.keys(instance)).toEqual(['id', 'productId', 'colorId']);
    }
    for (const attachment of result.design.attachments) {
      expect(Object.keys(attachment)).toEqual([
        'parentInstance',
        'parentAnchor',
        'childInstance',
        'childAnchor',
        'rotationOffset',
      ]);
    }
  });
});
