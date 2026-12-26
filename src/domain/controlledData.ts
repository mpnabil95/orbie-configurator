/**
 * WP-1 controlled-data contracts (CR-ASSET-03 / ASSET-STAGE-01).
 * Pure TypeScript types only: no React, Three.js, browser, crypto,
 * storage, or network imports (ADR-05).
 */

export const CONTROLLED_IDENTITIES = {
  catalogId: 'real-assets-v1',
  catalogVersion: '1.5.0',
  starterId: 'bag-charm-real-asset-starter',
  fixtureVersion: '2.5.0',
  designSchemaVersion: 3,
} as const;

export const LICHERA_SERIES = 'lichera-artisan' as const;
export const LICHERA_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const LICHERA_PRODUCT_PREFIX = 'charm-lichera-letter-';
export const LICHERA_DESIGN_IDS = [
  'lichera-dreamy-cloud',
  'lichera-violet-allure',
  'lichera-frozen',
  'lichera-broken-crystal',
  'lichera-mystic-veil',
  'lichera-mystic-smoke',
  'lichera-black-forest',
  'lichera-golden-flower',
  'lichera-jasmine-lumire',
  'lichera-golden-crystal',
  'lichera-dark-galaxy',
] as const;
export type LicheraDesignId = typeof LICHERA_DESIGN_IDS[number];

export interface ControlledIdentities {
  readonly catalogId: string;
  readonly catalogVersion: string;
  readonly starterId: string;
  readonly fixtureVersion: string;
  readonly designSchemaVersion: number;
}

export const PENDING_PLACEHOLDER = 'PENDING_COMPUTE_AT_WP1_STAGING' as const;

export type ProductRole = 'base' | 'connector' | 'chain' | 'charm';

export type AnchorRole = 'structural' | 'decorative-slot' | 'decorative';

export interface AllowedColor {
  readonly colorId: string;
  readonly labelId: string;
  readonly labelEn: string;
  readonly hex: string;
  readonly metalness: number;
  readonly roughness: number;
}

export interface Anchor {
  readonly id: string;
  readonly anchorRole: string;
  readonly connectorType: string;
  readonly position: readonly number[];
  readonly rotation: readonly number[];
  readonly optionalGlbNodeName: string;
}

export interface ChainLinks {
  readonly pitch: number;
  readonly evenLinkYawDegrees: number;
  readonly links: readonly {
    readonly id: string;
    readonly slotAnchorIds: readonly string[];
  }[];
}

export interface Product {
  readonly allowedRoles?: readonly ProductRole[];
  readonly series?: typeof LICHERA_SERIES;
  readonly chainLinks?: ChainLinks;
  readonly id: string;
  readonly nameEn: string;
  readonly nameId: string;
  readonly role: ProductRole;
  readonly selectable: boolean;
  readonly glbPath: string;
  /** Heterogeneous per-product dimension shapes (verified in source JSON). */
  readonly dimensionsMm: Readonly<Record<string, number>>;
  readonly material: string;
  readonly unitPriceIdr: number;
  readonly defaultColorId: string;
  readonly priceBasisNote?: string;
  readonly allowedColors: readonly AllowedColor[];
  readonly anchors: readonly Anchor[];
}

export interface FixtureIdentity {
  readonly artifactId: string;
  readonly starterId: string;
  readonly fixtureVersion: string;
  readonly designSchemaVersion: number;
  readonly catalogId: string;
  readonly catalogVersion: string;
  readonly catalogDisplayName: string;
  readonly referenceOnlyNotice: boolean;
  readonly pricingSimulationOnly: boolean;
}

export interface CoordinateSystem {
  readonly sourceUnit: string;
  readonly sceneUnit: string;
  readonly mmToSceneScale: number;
  readonly upAxis: string;
  readonly quaternionOrder: readonly string[];
  readonly anchorStrategy: string;
  readonly anchorCalibrationStatus: string;
}

export interface GlbIntegrityEntry {
  readonly productId: string;
  readonly glbPath: string;
  readonly sha256: string;
  readonly optimizationGateRequired: boolean;
  readonly optimizationNote?: string;
}

export interface AssetIntegrity {
  readonly hashAlgorithm: string;
  readonly manifestSha256: string;
  readonly starterPayloadSha256: string;
  readonly glbFiles: readonly GlbIntegrityEntry[];
}

export interface CompatibilityRule {
  readonly id: string;
  readonly parentConnectorType: string;
  readonly childConnectorType: string;
  readonly allowed: boolean;
}

export interface DecorativePlacementPolicy {
  readonly slotCapacitySource: string;
  readonly decorativeProductIds: readonly string[];
  readonly decorativeSideAnchorId: string;
  readonly connectorRuleId: string;
  readonly selectionPolicy: string;
  readonly maxActiveDecorativeAttachmentsPerAnchor: number;
  readonly defaultAttachmentRotationOffset: readonly number[];
  readonly physicalCapacityClaim: boolean;
}

export interface ExpectedInitialCounts {
  readonly structuralInstances: number;
  readonly structuralAttachments: number;
  readonly decorativeInstances: number;
  readonly totalCatalogProducts: number;
}

export interface SavedDesignV3Instance {
  readonly id: string;
  readonly productId: string;
  readonly colorId: string;
}

export interface SavedDesignV3Attachment {
  readonly parentInstance: string;
  readonly parentAnchor: string;
  readonly childInstance: string;
  readonly childAnchor: string;
  readonly rotationOffset: readonly number[];
}

/** Exact 7-key Saved-Design v3 envelope (CR-ASSET-02 §2.5). */
export interface SavedDesignV3 {
  readonly designSchemaVersion: number;
  readonly starterId: string;
  readonly fixtureVersion: string;
  readonly catalogId: string;
  readonly catalogVersion: string;
  readonly instances: readonly SavedDesignV3Instance[];
  readonly attachments: readonly SavedDesignV3Attachment[];
}

export interface Manifest {
  readonly fixtureIdentity: FixtureIdentity;
  readonly coordinateSystem: CoordinateSystem;
  readonly assetIntegrity: AssetIntegrity;
  readonly digitalCompatibilityRules: readonly CompatibilityRule[];
  readonly digitalDecorativePlacementPolicy: DecorativePlacementPolicy;
  readonly expectedInitialCounts: ExpectedInitialCounts;
  readonly products: readonly Product[];
  readonly initialSavedDesignV3: SavedDesignV3;
}

export type DiagnosticStage =
  | 'INGEST'
  | 'INTEGRITY'
  | 'PARSE'
  | 'IDENTITY'
  | 'SCHEMA'
  | 'CROSSREF'
  | 'PROJECTION';

export interface Diagnostic {
  readonly code: string;
  readonly stage: DiagnosticStage;
  readonly path?: string;
  readonly message: string;
}

/** Immutable read-only catalog projection: 41 runtime products and selectable products. */
export interface CatalogProjection {
  readonly identities: ControlledIdentities;
  readonly products: readonly Product[];
  readonly selectableCards: readonly Product[];
  readonly productById: Readonly<Record<string, Product>>;
  readonly uniqueColorIds: readonly string[];
  readonly totalColorCombinations: number;
  readonly totalAnchors: number;
  readonly rules: readonly CompatibilityRule[];
  readonly decorativePlacementPolicy: DecorativePlacementPolicy;
  readonly coordinateSystem: CoordinateSystem;
}

/** Deeply immutable validated reference-data context. Published only on full pass. */
export interface ValidatedReferenceContext {
  readonly identities: ControlledIdentities;
  readonly catalog: CatalogProjection;
  readonly starter: SavedDesignV3;
  readonly starterSimulatedPriceIdr: number;
  readonly integrity: {
    readonly verifiedFiles: number;
    readonly totalBytes: number;
  };
}

export type BootstrapResult =
  | { readonly status: 'READY'; readonly context: ValidatedReferenceContext }
  | { readonly status: 'BLOCKED'; readonly diagnostics: readonly Diagnostic[] };
