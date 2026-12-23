/**
 * Pure cross-reference/schema validators for WP-1 controlled data.
 * Operates only on already-parsed plain data; performs no I/O or hashing.
 */
import {
  CONTROLLED_IDENTITIES,
  PENDING_PLACEHOLDER,
  type Anchor,
  type AssetIntegrity,
  type CoordinateSystem,
  type Diagnostic,
  type ExpectedInitialCounts,
  type FixtureIdentity,
  type Product,
  type SavedDesignV3,
} from './controlledData';

const ROTATION_IDENTITY: readonly number[] = [0, 0, 0, 1];
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const approvedPaths: Readonly<Record<string, string>> = {
  'base-01-star-ring': 'assets/glb/Base_01.glb',
  'base-02-round-spring-ring': 'assets/glb/Base_02.glb',
  'base-03-heart-carabiner': 'assets/glb/Base_03.glb',
  'connector-01-jump-ring-10mm': 'assets/glb/Connector_01_10mm.glb',
  'connector-01-jump-ring-6mm': 'assets/glb/Connector_01_6mm.glb',
  'base-04-lobster-clasp': 'assets/glb/Base_04_LobsterClasp.glb',
  'connector-02-figure-8': 'assets/glb/Connector_02_Figure8.glb',
  'connector-03-split-ring': 'assets/glb/Connector_03_SplitRing.glb',
  'charm-lichera-letter-k': 'assets/glb/Charm_04_Lichera_K_MysticVeil.glb',
  'charm-lichera-letter-o': 'assets/glb/Charm_04_Lichera_O_DreamyCloud.glb',
  'charm-lichera-letter-f': 'assets/glb/Charm_04_Lichera_F_DarkGalaxy.glb',
  'chain-01-metal-extender-50mm': 'assets/glb/Chain_01_Link.glb',
  'chain-01-metal-extender-70mm': 'assets/glb/Chain_01_Link.glb',
  'chain-01-metal-extender-4link': 'assets/glb/Chain_01_Link.glb',
  'chain-02-plastic-oval': 'assets/glb/Chain_02_Link.glb',
  'charm-01-double-starburst': 'assets/glb/Charm_01.glb',
  'charm-02-crescent-moon-star': 'assets/glb/Charm_02.glb',
  'charm-03-mini-star': 'assets/glb/Charm_03.glb',
};

const resinPaths: Readonly<Record<string, Record<string, string>>> = {
  'charm-lichera-letter-k': {
    'lichera-mystic-veil': 'assets/glb/Charm_04_Lichera_K_MysticVeil.glb',
    'lichera-violet-allure': 'assets/glb/Charm_04_Lichera_K_VioletAllure.glb',
  },
  'charm-lichera-letter-o': { 'lichera-dreamy-cloud': 'assets/glb/Charm_04_Lichera_O_DreamyCloud.glb' },
  'charm-lichera-letter-f': { 'lichera-dark-galaxy': 'assets/glb/Charm_04_Lichera_F_DarkGalaxy.glb' },
};

const GLB_PATH_RE = /^assets\/glb\/[A-Za-z0-9_]+\.glb$/;

function diag(code: string, stage: Diagnostic['stage'], path: string, message: string): Diagnostic {
  return { code, stage, path, message };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function exactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[],
  path: string,
  errors: Diagnostic[],
  code: string,
): boolean {
  const keys = Object.keys(value);
  const allowed = new Set<string>([...required, ...optional]);
  const missing = required.filter((k) => !keys.includes(k));
  const extra = keys.filter((k) => !allowed.has(k));
  if (missing.length > 0) {
    errors.push(diag(code, 'SCHEMA', path, `Missing required field(s): ${missing.join(', ')} at ${path}`));
  }
  if (extra.length > 0) {
    errors.push(diag(code, 'SCHEMA', path, `Unexpected field(s): ${extra.join(', ')} at ${path}`));
  }
  return missing.length === 0 && extra.length === 0;
}

function sameNumberArray(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((v, i) => deepEqual(v, b[i]));
  }
  if (isRecord(a) && isRecord(b)) {
    const ka = Object.keys(a).sort();
    const kb = Object.keys(b).sort();
    if (ka.length !== kb.length || ka.some((k, i) => k !== kb[i])) return false;
    return ka.every((k) => deepEqual(a[k], b[k]));
  }
  return false;
}

/** Validate the 5 controlled identities against an identity-bearing record. */
export function validateIdentities(
  value: Record<string, unknown>,
  path: string,
  errors: Diagnostic[],
): void {
  const checks: ReadonlyArray<readonly [string, unknown]> = [
    ['catalogId', CONTROLLED_IDENTITIES.catalogId],
    ['catalogVersion', CONTROLLED_IDENTITIES.catalogVersion],
    ['starterId', CONTROLLED_IDENTITIES.starterId],
    ['fixtureVersion', CONTROLLED_IDENTITIES.fixtureVersion],
    ['designSchemaVersion', CONTROLLED_IDENTITIES.designSchemaVersion],
  ];
  for (const [field, expected] of checks) {
    if (value[field] !== expected) {
      errors.push(
        diag(
          'WP1-IDENTITY-MISMATCH',
          'IDENTITY',
          `${path}.${field}`,
          `Expected ${field}=${JSON.stringify(expected)}, got ${JSON.stringify(value[field] ?? null)}`,
        ),
      );
    }
  }
}

export function validateSavedDesignV3Structure(value: unknown, path: string, errors: Diagnostic[]): void {
  if (!isRecord(value)) {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', path, `Expected object at ${path}`));
    return;
  }
  exactKeys(
    value,
    ['designSchemaVersion', 'starterId', 'fixtureVersion', 'catalogId', 'catalogVersion', 'instances', 'attachments'],
    [],
    path,
    errors,
    'WP1-SCHEMA-INVALID',
  );
  validateIdentities(value, path, errors);

  if (Array.isArray(value.instances)) {
    value.instances.forEach((inst, i) => {
      const p = `${path}.instances[${i}]`;
      if (!isRecord(inst)) {
        errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', p, `Expected object at ${p}`));
        return;
      }
      exactKeys(inst, ['id', 'productId', 'colorId'], [], p, errors, 'WP1-SCHEMA-INVALID');
      for (const f of ['id', 'productId', 'colorId']) {
        if (typeof inst[f] !== 'string' || inst[f].length === 0) {
          errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${p}.${f}`, `Expected non-empty string at ${p}.${f}`));
        }
      }
    });
  } else {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${path}.instances`, 'instances must be an array'));
  }

  if (Array.isArray(value.attachments)) {
    value.attachments.forEach((att, i) => {
      const p = `${path}.attachments[${i}]`;
      if (!isRecord(att)) {
        errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', p, `Expected object at ${p}`));
        return;
      }
      exactKeys(
        att,
        ['parentInstance', 'parentAnchor', 'childInstance', 'childAnchor', 'rotationOffset'],
        [],
        p,
        errors,
        'WP1-SCHEMA-INVALID',
      );
      for (const f of ['parentInstance', 'parentAnchor', 'childInstance', 'childAnchor']) {
        if (typeof att[f] !== 'string' || att[f].length === 0) {
          errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${p}.${f}`, `Expected non-empty string at ${p}.${f}`));
        }
      }
      const rot = att.rotationOffset;
      if (!Array.isArray(rot) || rot.length !== 4 || !rot.every((n) => typeof n === 'number' && Number.isFinite(n))) {
        errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${p}.rotationOffset`, 'rotationOffset must be 4 finite numbers'));
      }
    });
  } else {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${path}.attachments`, 'attachments must be an array'));
  }
}

function validateLinks(product: Record<string, unknown>, path: string, errors: Diagnostic[]) {
  const spec = product.chainLinks;
  const invalid = (message: string) => errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', path + '.chainLinks', message));
  if (!isRecord(spec)) return invalid('Missing chain metadata');
  exactKeys(spec, ['pitch', 'evenLinkYawDegrees', 'links'], [], path + '.chainLinks', errors, 'WP1-SCHEMA-INVALID');
  if (typeof spec.pitch !== 'number' || !Number.isFinite(spec.pitch) || spec.pitch <= 0 ||
      !Number.isFinite(spec.evenLinkYawDegrees)) invalid('Invalid link pitch or yaw');
  if (!Array.isArray(spec.links) || !spec.links.length || spec.links.length > 99) return invalid('Invalid link list');
  const expectedCount = ({
    'chain-01-metal-extender-50mm': 14,
    'chain-01-metal-extender-70mm': 19,
    'chain-01-metal-extender-4link': 4,
    'chain-02-plastic-oval': 4,
  } as Readonly<Record<string, number>>)[String(product.id)];
  const pitch = product.id === 'chain-01-metal-extender-4link' ? 0.035833349389 : undefined;
  if (pitch !== undefined && (spec.pitch !== pitch || spec.evenLinkYawDegrees !== 34)) {
    invalid('Unexpected 4-link metal pitch or yaw');
  }
  if (spec.links.length !== expectedCount) invalid('Unexpected link count');
  if (!Array.isArray(product.anchors)) return invalid('Missing anchors');
  const slots = product.anchors.filter(a => isRecord(a) && a.anchorRole === 'decorative-slot').map(a => a.id);
  const assigned: string[] = [];
  spec.links.forEach((link, index) => {
    const id = 'link-' + String(index + 1).padStart(2, '0');
    if (!isRecord(link) || link.id !== id || !Array.isArray(link.slotAnchorIds)) return invalid('Expected ' + id);
    exactKeys(link, ['id', 'slotAnchorIds'], [], path + '.chainLinks.links[' + index + ']', errors, 'WP1-SCHEMA-INVALID');
    const expected = product.id === 'chain-02-plastic-oval' ? [id + '-left', id + '-right'] : [id];
    if (link.slotAnchorIds.length !== expected.length ||
        link.slotAnchorIds.some((slot,i) => slot !== expected[i])) return invalid('Invalid slots for ' + id);
    assigned.push(...link.slotAnchorIds);
  });
  if (assigned.length !== slots.length || assigned.some((id,i) => id !== slots[i])) invalid('Link and slot order mismatch');
}

function validateProduct(product: unknown, index: number, errors: Diagnostic[]): void {
  const path = `products[${index}]`;
  if (!isRecord(product)) {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', path, `Expected object at ${path}`));
    return;
  }
  exactKeys(
    product,
    ['id', 'nameEn', 'nameId', 'role', 'selectable', 'glbPath', 'dimensionsMm', 'material', 'unitPriceIdr', 'defaultColorId', 'allowedColors', 'anchors'],
    product.role === 'chain' ? ['priceBasisNote', 'chainLinks'] : ['priceBasisNote', 'allowedRoles', 'variantPaths'],
    path,
    errors,
    'WP1-SCHEMA-INVALID',
  );
  const idLabel = typeof product.id === 'string' ? product.id : path;
  for (const f of ['id', 'nameEn', 'nameId', 'material', 'glbPath', 'defaultColorId']) {
    if (typeof product[f] !== 'string' || (product[f] as string).length === 0) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${path}.${f}`, `Expected non-empty string at ${path}.${f} (${idLabel})`));
    }
  }
  if (!['base', 'connector', 'chain', 'charm'].includes(product.role as string)) {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${path}.role`, `Invalid role ${JSON.stringify(product.role)} for ${idLabel}`));
  }
  if (typeof product.selectable !== 'boolean') {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${path}.selectable`, `selectable must be boolean for ${idLabel}`));
  }
  if (typeof product.unitPriceIdr !== 'number' || !Number.isFinite(product.unitPriceIdr) || product.unitPriceIdr < 0) {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${path}.unitPriceIdr`, `Invalid unitPriceIdr for ${idLabel}`));
  }
  if (typeof product.glbPath === 'string' && !GLB_PATH_RE.test(product.glbPath)) {
    errors.push(diag('WP1-CROSSREF-GLBPATH', 'CROSSREF', `${path}.glbPath`, `Invalid glbPath format "${product.glbPath}" for ${idLabel}`));
  }

  // dimensionsMm: heterogeneous shape, finite positive numbers only (Q7).
  if (isRecord(product.dimensionsMm)) {
    const dims = Object.entries(product.dimensionsMm);
    if (dims.length === 0) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${path}.dimensionsMm`, `dimensionsMm must not be empty for ${idLabel}`));
    }
    for (const [k, v] of dims) {
      if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) {
        errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${path}.dimensionsMm.${k}`, `Dimension ${k} must be a finite positive number for ${idLabel}`));
      }
    }
  } else {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${path}.dimensionsMm`, `dimensionsMm must be an object for ${idLabel}`));
  }

  // allowedColors
  if (Array.isArray(product.allowedColors)) {
    if (product.allowedColors.length === 0) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${path}.allowedColors`, `allowedColors must not be empty for ${idLabel}`));
    }
    const seenColors = new Set<string>();
    product.allowedColors.forEach((color, ci) => {
      const cp = `${path}.allowedColors[${ci}]`;
      if (!isRecord(color)) {
        errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', cp, `Expected object at ${cp}`));
        return;
      }
      exactKeys(color, ['colorId', 'labelId', 'labelEn', 'hex', 'metalness', 'roughness'], [], cp, errors, 'WP1-SCHEMA-INVALID');
      if (typeof color.colorId === 'string') {
        if (seenColors.has(color.colorId)) {
          errors.push(diag('WP1-CROSSREF-DUPLICATE', 'CROSSREF', cp, `Duplicate colorId "${color.colorId}" for ${idLabel}`));
        }
        seenColors.add(color.colorId);
      } else {
        errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${cp}.colorId`, `colorId must be a string at ${cp}`));
      }
      if (typeof color.hex !== 'string' || !HEX_COLOR_RE.test(color.hex)) {
        errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${cp}.hex`, `Invalid hex color at ${cp}.hex`));
      }
      for (const f of ['metalness', 'roughness'] as const) {
        const v = color[f];
        if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1) {
          errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${cp}.${f}`, `${f} must be within [0,1] at ${cp}.${f}`));
        }
      }
    });
    if (typeof product.defaultColorId === 'string' && !seenColors.has(product.defaultColorId)) {
      errors.push(
        diag('WP1-CROSSREF-COLOR', 'CROSSREF', `${path}.defaultColorId`, `defaultColorId "${product.defaultColorId}" is not an allowed color for ${idLabel}`),
      );
    }
  } else {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${path}.allowedColors`, `allowedColors must be an array for ${idLabel}`));
  }

  if (product.role === 'chain') validateLinks(product, path, errors);

  // anchors
  if (Array.isArray(product.anchors)) {
    if (product.anchors.length === 0) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${path}.anchors`, `anchors must not be empty for ${idLabel}`));
    }
    const seenAnchors = new Set<string>();
    product.anchors.forEach((anchor, ai) => {
      const ap = `${path}.anchors[${ai}]`;
      if (!isRecord(anchor)) {
        errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', ap, `Expected object at ${ap}`));
        return;
      }
      exactKeys(anchor, ['id', 'anchorRole', 'connectorType', 'position', 'rotation', 'optionalGlbNodeName'], [], ap, errors, 'WP1-SCHEMA-INVALID');
      if (typeof anchor.id === 'string') {
        if (seenAnchors.has(anchor.id)) {
          errors.push(diag('WP1-CROSSREF-DUPLICATE', 'CROSSREF', ap, `Duplicate anchorId "${anchor.id}" for ${idLabel}`));
        }
        seenAnchors.add(anchor.id);
      }
      if (!['structural', 'decorative-slot', 'decorative'].includes(anchor.anchorRole as string)) {
        errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${ap}.anchorRole`, `Invalid anchorRole for ${idLabel}`));
      }
      if (!['ring', 'bail'].includes(anchor.connectorType as string)) {
        errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${ap}.connectorType`, `Invalid connectorType for ${idLabel}`));
      }
      if (!Array.isArray(anchor.position) || anchor.position.length !== 3 || !anchor.position.every((n) => typeof n === 'number' && Number.isFinite(n))) {
        errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${ap}.position`, `position must be 3 finite numbers at ${ap}`));
      }
      if (!Array.isArray(anchor.rotation) || anchor.rotation.length !== 4 || !anchor.rotation.every((n) => typeof n === 'number' && Number.isFinite(n))) {
        errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${ap}.rotation`, `rotation must be 4 finite numbers at ${ap}`));
      }
    });
  } else {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${path}.anchors`, `anchors must be an array for ${idLabel}`));
  }
}

function findAnchor(product: Product, anchorId: string): Anchor | undefined {
  return product.anchors.find((a) => a.id === anchorId);
}

/**
 * Validate the full manifest + external starter against CR-ASSET-03.
 * Returns all diagnostics; empty array means valid.
 */
export function validateManifestAndStarter(manifestRaw: unknown, starterRaw: unknown): Diagnostic[] {
  const errors: Diagnostic[] = [];
  if (!isRecord(manifestRaw)) {
    return [diag('WP1-SCHEMA-INVALID', 'SCHEMA', '$', 'Manifest root must be an object')];
  }
  exactKeys(
    manifestRaw,
    ['fixtureIdentity', 'coordinateSystem', 'assetIntegrity', 'digitalCompatibilityRules', 'digitalDecorativePlacementPolicy', 'expectedInitialCounts', 'products', 'initialSavedDesignV3'],
    [],
    '$',
    errors,
    'WP1-SCHEMA-INVALID',
  );

  // fixtureIdentity + identities
  const identity = manifestRaw.fixtureIdentity;
  if (isRecord(identity)) {
    exactKeys(
      identity,
      ['artifactId', 'starterId', 'fixtureVersion', 'designSchemaVersion', 'catalogId', 'catalogVersion', 'catalogDisplayName', 'referenceOnlyNotice', 'pricingSimulationOnly'],
      [],
      'fixtureIdentity',
      errors,
      'WP1-SCHEMA-INVALID',
    );
    validateIdentities(identity, 'fixtureIdentity', errors);
    if (identity.referenceOnlyNotice !== true) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'fixtureIdentity.referenceOnlyNotice', 'referenceOnlyNotice must be true'));
    }
    if (identity.pricingSimulationOnly !== true) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'fixtureIdentity.pricingSimulationOnly', 'pricingSimulationOnly must be true'));
    }
  } else {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'fixtureIdentity', 'fixtureIdentity must be an object'));
  }

  // coordinateSystem (exact field: upAxis)
  const coord = manifestRaw.coordinateSystem;
  if (isRecord(coord)) {
    exactKeys(coord, ['sourceUnit', 'sceneUnit', 'mmToSceneScale', 'upAxis', 'quaternionOrder', 'anchorStrategy', 'anchorCalibrationStatus'], [], 'coordinateSystem', errors, 'WP1-SCHEMA-INVALID');
    if (coord.sourceUnit !== 'mm' || coord.sceneUnit !== 'scene-units' || coord.mmToSceneScale !== 0.01 || coord.upAxis !== 'Y') {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'coordinateSystem', 'coordinateSystem values do not match CR-ASSET-03 (mm/scene-units/0.01/Y)'));
    }
    if (!Array.isArray(coord.quaternionOrder) || JSON.stringify(coord.quaternionOrder) !== JSON.stringify(['x', 'y', 'z', 'w'])) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'coordinateSystem.quaternionOrder', 'quaternionOrder must be ["x","y","z","w"]'));
    }
    if (coord.anchorStrategy !== 'manifest-first-with-optional-glb-node-validation') {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'coordinateSystem.anchorStrategy', 'Unexpected anchorStrategy'));
    }
    if (coord.anchorCalibrationStatus !== 'DIGITAL_MESH_CALIBRATED') {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'coordinateSystem.anchorCalibrationStatus', 'Unexpected anchorCalibrationStatus'));
    }
  } else {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'coordinateSystem', 'coordinateSystem must be an object'));
  }

  // products: schema first, then catalog-wide structure (only if array-shaped)
  const productsRaw = manifestRaw.products;
  if (Array.isArray(productsRaw)) {
    productsRaw.forEach((p, i) => validateProduct(p, i, errors));
  } else {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'products', 'products must be an array'));
  }
  const products: Product[] = Array.isArray(productsRaw) ? (productsRaw as unknown as Product[]) : [];
  const productsWellFormed = products.every((p) => isRecord(p) && typeof p.id === 'string' && Array.isArray(p.anchors) && p.anchors.every(isRecord));

  if (productsWellFormed) {
    const ids = products.map((p) => p.id);
    if (new Set(ids).size !== ids.length) {
      errors.push(diag('WP1-CROSSREF-DUPLICATE', 'CROSSREF', 'products', 'Duplicate productId in catalog'));
    }
    if (products.length !== 18) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'products', `Expected exactly 18 runtime products, got ${products.length}`));
    }
    const byRole = (role: string): number => products.filter((p) => p.role === role).length;
    if (byRole('base') !== 4 || byRole('connector') !== 4 || byRole('chain') !== 4 || byRole('charm') !== 6) {
      errors.push(
        diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'products', `Expected 4 base / 4 connector / 4 chain / 6 charm, got ${byRole('base')}/${byRole('connector')}/${byRole('chain')}/${byRole('charm')}`),
      );
    }
    const selectable = products.filter((p) => p.selectable === true);
    if (selectable.length !== 18) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'products', `Expected exactly 18 selectable cards, got ${selectable.length}`));
    }
    for (const product of products) {
      const split = product.id === 'connector-03-split-ring';
      const expected = resinPaths[product.id];
      const colors = Array.isArray(product.allowedColors) ? product.allowedColors.map(c => c?.colorId) : [];
      if (!deepEqual(product.allowedRoles, split ? ['connector','base'] : undefined) ||
          product.role !== product.id.split('-')[0]) {
        errors.push(diag('WP1-SCHEMA-INVALID','SCHEMA',product.id,'Invalid role or hub ports'));
      }
      const ports = split ? ['inner','lower-eye','left-eye','right-eye'] :
        product.id === 'connector-01-jump-ring-10mm' ? ['inner','outer','outer-2'] : ['inner','outer'];
      if (product.role === 'base' || product.role === 'connector') {
        const ids = product.role === 'base' ? ['lower-eye'] : ports;
        if (!deepEqual(product.anchors.map(a => a.id),ids) ||
            product.anchors.some(a => a.anchorRole !== 'structural' || a.connectorType !== 'ring')) {
          errors.push(diag('WP1-CROSSREF-ANCHOR','CROSSREF',product.id,'Invalid hardware ports'));
        }
      }
      if (!deepEqual(product.variantPaths, expected) || (expected &&
          (!deepEqual(colors,Object.keys(expected)) || expected[product.defaultColorId] !== product.glbPath))) {
        errors.push(diag('WP1-CROSSREF-GLB','CROSSREF',product.id,'Invalid variant mapping'));
      }
      if (product.role === 'connector' || product.id === 'base-04-lobster-clasp') {
        const paint = product.allowedColors?.[2];
        if (!deepEqual(colors,['silver','gold','putih']) || product.defaultColorId !== 'silver' ||
            paint?.metalness !== 0 || paint.roughness !== 0.55 || paint.hex !== '#FFFFFF') {
          errors.push(diag('WP1-SCHEMA-INVALID','SCHEMA',product.id,'Invalid hardware finish'));
        }
      }
    }
    for (const product of products.filter(p => p.role === 'chain')) {
      for (const id of ['top-end', 'bottom-end']) {
        const anchor = findAnchor(product, id);
        if (anchor?.anchorRole !== 'structural' || anchor.connectorType !== 'ring') {
          errors.push(diag('WP1-CROSSREF-ANCHOR', 'CROSSREF', product.id, 'Missing structural ring ' + id));
        }
      }
    }
    for (const product of products) {
      if (approvedPaths[product.id] !== product.glbPath) {
        errors.push(diag('WP1-CROSSREF-GLB', 'CROSSREF', product.id, 'Unexpected asset mapping'));
      }
    }
    const combos = products.reduce((n, p) => n + (Array.isArray(p.allowedColors) ? p.allowedColors.length : 0), 0);
    const uniqueColors = new Set(products.flatMap((p) => (Array.isArray(p.allowedColors) ? p.allowedColors.map((c) => c?.colorId) : [])));
    if (combos !== 58) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'products', `Expected 58 color combinations, got ${combos}`));
    }
    if (uniqueColors.size !== 17) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'products', `Expected 17 unique colorIds, got ${uniqueColors.size}`));
    }
    const totalAnchors = products.reduce((n, p) => n + (Array.isArray(p.anchors) ? p.anchors.length : 0), 0);
    if (totalAnchors !== 74) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'products', `Expected 74 anchor declarations, got ${totalAnchors}`));
    }
    const structural = products.flatMap((p) => p.anchors.filter((a) => a.anchorRole === 'structural')).length;
    const decoSlots = products.flatMap((p) => p.anchors.filter((a) => a.anchorRole === 'decorative-slot')).length;
    const decorative = products.flatMap((p) => p.anchors.filter((a) => a.anchorRole === 'decorative')).length;
    if (structural !== 23 || decoSlots !== 45 || decorative !== 6) {
      errors.push(
        diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'products', `Expected 23 structural + 45 decorative-slot + 6 decorative anchors, got ${structural}/${decoSlots}/${decorative}`),
      );
    }
  }

  // assetIntegrity (asymmetric placeholders per Q7)
  const integrity = manifestRaw.assetIntegrity;
  if (isRecord(integrity)) {
    exactKeys(integrity, ['hashAlgorithm', 'manifestSha256', 'starterPayloadSha256', 'glbFiles'], [], 'assetIntegrity', errors, 'WP1-SCHEMA-INVALID');
    if (integrity.hashAlgorithm !== 'SHA-256') {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'assetIntegrity.hashAlgorithm', 'hashAlgorithm must be SHA-256'));
    }
    if (integrity.manifestSha256 !== PENDING_PLACEHOLDER) {
      errors.push(diag('WP1-INTEGRITY-PLACEHOLDER', 'INTEGRITY', 'assetIntegrity.manifestSha256', 'manifestSha256 must be the pending placeholder (detached inventory is authoritative)'));
    }
    if (integrity.starterPayloadSha256 !== '6b4d026f56a717b2bb40d4c69c374c5691467aa5f33fd02dba2f3f2c1a65acbe') {
      errors.push(diag('WP1-INTEGRITY-MISMATCH', 'INTEGRITY', 'assetIntegrity.starterPayloadSha256', 'starterPayloadSha256 does not equal the detached starter hash'));
    }
    if (Array.isArray(integrity.glbFiles)) {
      if (integrity.glbFiles.length !== 19) {
        errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'assetIntegrity.glbFiles', `Expected 19 glb integrity entries, got ${integrity.glbFiles.length}`));
      }
      integrity.glbFiles.forEach((entry, i) => {
        const p = `assetIntegrity.glbFiles[${i}]`;
        if (!isRecord(entry)) {
          errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', p, `Expected object at ${p}`));
          return;
        }
        exactKeys(entry, ['productId', 'glbPath', 'sha256', 'optimizationGateRequired'], ['optimizationNote'], p, errors, 'WP1-SCHEMA-INVALID');
        if (entry.sha256 !== PENDING_PLACEHOLDER) {
          errors.push(diag('WP1-INTEGRITY-PLACEHOLDER', 'INTEGRITY', `${p}.sha256`, 'glb sha256 must be the pending placeholder (detached inventory is authoritative)'));
        }
        if (typeof entry.optimizationGateRequired !== 'boolean') {
          errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', `${p}.optimizationGateRequired`, 'optimizationGateRequired must be boolean'));
        }
      });
      if (productsWellFormed) {
        const expected = products.flatMap(product =>
          Object.values(resinPaths[product.id] ?? { default: product.glbPath })
            .map(path => [product.id,path]));
        const actual = integrity.glbFiles.filter(isRecord).map(entry => [entry.productId,entry.glbPath]);
        if (!deepEqual(expected.sort(),actual.sort())) {
          errors.push(diag('WP1-CROSSREF-GLB','CROSSREF','assetIntegrity.glbFiles','Asset references differ'));
        }
      }
    } else {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'assetIntegrity.glbFiles', 'glbFiles must be an array'));
    }
  } else {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'assetIntegrity', 'assetIntegrity must be an object'));
  }

  // compatibility rules: exactly RING_TO_RING + RING_TO_BAIL
  const rulesRaw = manifestRaw.digitalCompatibilityRules;
  const rules: Array<Record<string, unknown>> = [];
  if (Array.isArray(rulesRaw)) {
    rulesRaw.forEach((rule, i) => {
      const p = `digitalCompatibilityRules[${i}]`;
      if (!isRecord(rule)) {
        errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', p, `Expected object at ${p}`));
        return;
      }
      exactKeys(rule, ['id', 'parentConnectorType', 'childConnectorType', 'allowed'], [], p, errors, 'WP1-SCHEMA-INVALID');
      rules.push(rule);
    });
    const ruleIds = rules.map((r) => r.id).sort();
    if (JSON.stringify(ruleIds) !== JSON.stringify(['RING_TO_BAIL', 'RING_TO_RING'])) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'digitalCompatibilityRules', `Expected rules RING_TO_RING + RING_TO_BAIL, got ${ruleIds.join(', ')}`));
    }
    for (const rule of rules) {
      if (rule.parentConnectorType !== 'ring' ||
          rule.childConnectorType !== (rule.id === 'RING_TO_BAIL' ? 'bail' : 'ring') || rule.allowed !== true) {
        errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'digitalCompatibilityRules', `Rule ${String(rule.id)} must be allowed=true`));
      }
    }
  } else {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'digitalCompatibilityRules', 'digitalCompatibilityRules must be an array'));
  }
  const ruleById = new Map(rules.map((r) => [r.id as string, r]));

  // decorative placement policy (exact key: slotCapacitySource, per Refinement 1)
  const policy = manifestRaw.digitalDecorativePlacementPolicy;
  if (isRecord(policy)) {
    exactKeys(
      policy,
      ['slotCapacitySource', 'decorativeProductIds', 'decorativeSideAnchorId', 'connectorRuleId', 'selectionPolicy', 'maxActiveDecorativeAttachmentsPerAnchor', 'defaultAttachmentRotationOffset', 'physicalCapacityClaim'],
      [],
      'digitalDecorativePlacementPolicy',
      errors,
      'WP1-SCHEMA-INVALID',
    );

    if (policy.slotCapacitySource !== 'active-chain-manifest-anchors') {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'digitalDecorativePlacementPolicy.slotCapacitySource', 'slotCapacitySource must be active-chain-manifest-anchors'));
    }
    if (policy.decorativeSideAnchorId !== 'top-bail') {
      errors.push(diag('WP1-CROSSREF-POLICY', 'CROSSREF', 'digitalDecorativePlacementPolicy.decorativeSideAnchorId', 'decorativeSideAnchorId must be top-bail'));
    }
    if (policy.connectorRuleId !== 'RING_TO_BAIL') {
      errors.push(diag('WP1-CROSSREF-POLICY', 'CROSSREF', 'digitalDecorativePlacementPolicy.connectorRuleId', 'connectorRuleId must be RING_TO_BAIL'));
    }
    if (policy.selectionPolicy !== 'first-available-ascending' || policy.maxActiveDecorativeAttachmentsPerAnchor !== 1 || policy.physicalCapacityClaim !== false) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'digitalDecorativePlacementPolicy', 'selectionPolicy/maxActiveDecorativeAttachmentsPerAnchor/physicalCapacityClaim mismatch'));
    }
    if (!Array.isArray(policy.defaultAttachmentRotationOffset) || !sameNumberArray(policy.defaultAttachmentRotationOffset as number[], ROTATION_IDENTITY)) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'digitalDecorativePlacementPolicy.defaultAttachmentRotationOffset', 'defaultAttachmentRotationOffset must be [0,0,0,1]'));
    }
    if (Array.isArray(policy.decorativeProductIds)) {
      const expectedCharms = ['charm-01-double-starburst', 'charm-02-crescent-moon-star', 'charm-03-mini-star', ...Object.keys(resinPaths)];
      if (JSON.stringify(policy.decorativeProductIds) !== JSON.stringify(expectedCharms)) {
        errors.push(diag('WP1-CROSSREF-POLICY', 'CROSSREF', 'digitalDecorativePlacementPolicy.decorativeProductIds', 'decorativeProductIds must be the 6 charm products in order'));
      }
      if (productsWellFormed) {
        const byId = new Map(products.map((p) => [p.id, p]));
        for (const charmId of policy.decorativeProductIds as string[]) {
          const charm = byId.get(charmId);
          if (!charm || charm.role !== 'charm' || !findAnchor(charm, 'top-bail')) {
            errors.push(diag('WP1-CROSSREF-POLICY', 'CROSSREF', 'digitalDecorativePlacementPolicy.decorativeProductIds', `Decorative product ${charmId} missing, not a charm, or lacks top-bail anchor`));
          }
        }
      }
    } else {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'digitalDecorativePlacementPolicy.decorativeProductIds', 'decorativeProductIds must be an array'));
    }
  } else {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'digitalDecorativePlacementPolicy', 'digitalDecorativePlacementPolicy must be an object'));
  }

  // expectedInitialCounts
  const counts = manifestRaw.expectedInitialCounts;
  if (isRecord(counts)) {
    exactKeys(counts, ['structuralInstances', 'structuralAttachments', 'decorativeInstances', 'totalCatalogProducts'], [], 'expectedInitialCounts', errors, 'WP1-SCHEMA-INVALID');
    if (counts.structuralInstances !== 5 || counts.structuralAttachments !== 4 || counts.decorativeInstances !== 1 || counts.totalCatalogProducts !== 18) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'expectedInitialCounts', 'expectedInitialCounts must be 5/4/1/18'));
    }
  } else {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'expectedInitialCounts', 'expectedInitialCounts must be an object'));
  }

  // starter (external) + embedded reconciliation
  validateSavedDesignV3Structure(starterRaw, 'starter', errors);
  validateSavedDesignV3Structure(manifestRaw.initialSavedDesignV3, 'initialSavedDesignV3', errors);
  if (!deepEqual(starterRaw, manifestRaw.initialSavedDesignV3)) {
    errors.push(diag('WP1-CROSSREF-STARTER', 'CROSSREF', 'starter', 'External starter v3 does not reconcile with manifest initialSavedDesignV3'));
  }

  if (productsWellFormed && isRecord(starterRaw) && Array.isArray(starterRaw.instances) && Array.isArray(starterRaw.attachments)) {
    validateStarterComposition(starterRaw as unknown as SavedDesignV3, products, ruleById, errors);
  }

  return errors;
}

function validateStarterComposition(
  starter: SavedDesignV3,
  products: readonly Product[],
  ruleById: ReadonlyMap<string, Record<string, unknown>>,
  errors: Diagnostic[],
): void {
  const byId = new Map(products.map((p) => [p.id, p]));
  const instancesById = new Map<string, SavedDesignV3['instances'][number]>();

  // Exact controlled starter IDs, roles, and finishes.
  if (starter.instances.length !== 6) {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'starter.instances', `Expected exactly 6 instances, got ${starter.instances.length}`));
  }
  const expectedInstances = [
    ['instance-base', 'base', 'base-04-lobster-clasp', 'gold'],
    ['instance-connector-top', 'connector', 'connector-01-jump-ring-10mm', 'gold'],
    ['instance-split-ring', 'connector', 'connector-03-split-ring', 'gold'],
    ['instance-figure-8', 'connector', 'connector-02-figure-8', 'gold'],
    ['instance-connector-charm', 'connector', 'connector-01-jump-ring-6mm', 'gold'],
    ['instance-charm-starter', 'charm', 'charm-lichera-letter-f', 'lichera-dark-galaxy'],
  ] as const;
  for (const [index, [instanceId, role, productId, colorId]] of expectedInstances.entries()) {
    const inst = starter.instances.find((i) => i.id === instanceId);
    if (!inst) {
      errors.push(diag('WP1-CROSSREF-STARTER', 'CROSSREF', 'starter.instances', `Missing structural instance ${instanceId}`));
      continue;
    }
    instancesById.set(instanceId, inst);
    const product = byId.get(inst.productId);
    if (!product) {
      errors.push(diag('WP1-CROSSREF-PRODUCT', 'CROSSREF', 'starter.instances', `Unknown productId "${inst.productId}" for ${instanceId}`));
      continue;
    }
    if (starter.instances[index]?.id !== instanceId || inst.productId !== productId || inst.colorId !== colorId) {
      errors.push(diag('WP1-CROSSREF-STARTER', 'CROSSREF', 'starter.instances', 'Unexpected starter entry ' + instanceId));
    }
    if (product.role !== role) {
      errors.push(diag('WP1-CROSSREF-STARTER', 'CROSSREF', 'starter.instances', `${instanceId} must reference a ${role} product, got ${product.id} (${product.role})`));
    }
    if (!Array.isArray(product.allowedColors) || !product.allowedColors.some((c) => c?.colorId === inst.colorId)) {
      errors.push(diag('WP1-CROSSREF-COLOR', 'CROSSREF', 'starter.instances', `colorId "${inst.colorId}" is not allowed for ${product.id}`));
    }
  }
  for (const inst of starter.instances) {
    if (instancesById.has(inst.id) === false && expectedInstances.some(([id]) => id === inst.id) === false) {
      // decorative or unknown instance in the controlled starter
      errors.push(diag('WP1-CROSSREF-STARTER', 'CROSSREF', 'starter.instances', `Unexpected instance "${inst.id}"`));
    }
  }
  if (new Set(starter.instances.map((i) => i.id)).size !== starter.instances.length) {
    errors.push(diag('WP1-CROSSREF-DUPLICATE', 'CROSSREF', 'starter.instances', 'Duplicate instance id in starter'));
  }

  if (starter.attachments.length !== 5) {
    errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'starter.attachments', `Expected exactly 5 attachments, got ${starter.attachments.length}`));
  }
  const expectedLinks: ReadonlyArray<
    readonly [string, string, string, string]
  > = [
    ['instance-base', 'lower-eye', 'instance-connector-top', 'inner'],
    ['instance-connector-top', 'outer', 'instance-split-ring', 'inner'],
    ['instance-connector-top', 'outer-2', 'instance-figure-8', 'inner'],
    ['instance-split-ring', 'lower-eye', 'instance-connector-charm', 'inner'],
    ['instance-connector-charm', 'outer', 'instance-charm-starter', 'top-bail'],
  ];
  for (const [parentInstance, parentAnchor, childInstance, childAnchor] of expectedLinks) {
    const att = starter.attachments.find(
      (a) => a.parentInstance === parentInstance && a.parentAnchor === parentAnchor && a.childInstance === childInstance && a.childAnchor === childAnchor,
    );
    if (!att) {
      errors.push(
        diag('WP1-CROSSREF-STARTER', 'CROSSREF', 'starter.attachments', `Missing structural attachment ${parentInstance}/${parentAnchor} -> ${childInstance}/${childAnchor}`),
      );
      continue;
    }
    if (!sameNumberArray(att.rotationOffset, ROTATION_IDENTITY)) {
      errors.push(diag('WP1-SCHEMA-INVALID', 'SCHEMA', 'starter.attachments', `rotationOffset must be [0,0,0,1] for ${parentInstance} -> ${childInstance}`));
    }
    const parentProduct = byId.get(instancesById.get(parentInstance)?.productId ?? '');
    const childProduct = byId.get(instancesById.get(childInstance)?.productId ?? '');
    const parentAnchorObj = parentProduct ? findAnchor(parentProduct, parentAnchor) : undefined;
    const childAnchorObj = childProduct ? findAnchor(childProduct, childAnchor) : undefined;
    if (!parentAnchorObj) {
      errors.push(diag('WP1-CROSSREF-ANCHOR', 'CROSSREF', 'starter.attachments', `Unknown anchor ${parentInstance}/${parentAnchor}`));
      continue;
    }
    if (!childAnchorObj) {
      errors.push(diag('WP1-CROSSREF-ANCHOR', 'CROSSREF', 'starter.attachments', `Unknown anchor ${childInstance}/${childAnchor}`));
      continue;
    }
    const ruleId = childAnchorObj.connectorType === 'bail' ? 'RING_TO_BAIL' : 'RING_TO_RING';
    const rule = ruleById.get(ruleId);
    if (!rule || rule.parentConnectorType !== parentAnchorObj.connectorType || rule.childConnectorType !== childAnchorObj.connectorType) {
      errors.push(
        diag('WP1-CROSSREF-RULE', 'CROSSREF', 'starter.attachments', `No ${ruleId} rule permits ${parentAnchorObj.connectorType} -> ${childAnchorObj.connectorType}`),
      );
    }
  }
}

/** Derived simulated starter price (validation-only; never stored in v3). */
export function deriveStarterSimulatedPriceIdr(
  starter: SavedDesignV3,
  products: readonly Product[],
): number | undefined {
  const byId = new Map(products.map((p) => [p.id, p]));
  let total = 0;
  for (const inst of starter.instances) {
    const product = byId.get(inst.productId);
    if (!product) return undefined;
    total += product.unitPriceIdr;
  }
  return total;
}

export type { AssetIntegrity, CoordinateSystem, ExpectedInitialCounts, FixtureIdentity };
