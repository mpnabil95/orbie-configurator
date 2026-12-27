import { deepFreeze } from '../domain/catalogProjection';
import {
  LICHERA_DESIGN_IDS, LICHERA_LETTERS, LICHERA_PRODUCT_PREFIX, type LicheraDesignId, type Product,
} from '../domain/controlledData';
import cavityFile from './fixtures/real-assets-v1/lichera_cavity_points.json';
import recipeFile from './fixtures/real-assets-v1/lichera_design_recipes.json';
import inventory from './fixtures/real-assets-v1/detached-checksums-wp1.json';

export interface CavityPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly clearanceMm: number;
}

interface BackLayer {
  readonly color?: string;
  readonly map?: string;
  readonly wrapping?: string;
  readonly opacity?: number;
  readonly roughness: number;
  readonly metalness: number;
  readonly clearcoat?: number;
  readonly clearcoatRoughness?: number;
  readonly ior?: number;
  readonly envMapIntensity?: number;
  readonly emissive?: string;
  readonly emissiveIntensity?: number;
  readonly opaque?: boolean;
  readonly starryMicroGlitter?: boolean;
  readonly starryColors?: readonly string[];
}

export interface LicheraSideWall {
  readonly motifStrength: number;
  readonly opacity: number;
  readonly baseColor: string;
  readonly metalnessScale: number;
  readonly fresnelBoost: number;
}

export type ShellWrap = 'veil-smoke' | 'pastel-smoke' | 'flowers-and-foil'
  | 'crystal-epoxy' | 'pearl-ivory' | 'rose-split' | 'galaxy-obsidian'
  | 'dreamy-cloud' | 'violet-allure' | 'frozen' | 'broken-crystal';

export interface LicheraRecipe {
  readonly multiColorNote: boolean;
  readonly letterBack: BackLayer;
  readonly letterMid: {
    readonly visible: boolean;
    readonly map?: string;
    readonly metalnessMap?: string;
    readonly wrapping?: string;
    readonly roughness?: number;
    readonly metalness?: number;
    readonly opacity?: number;
  };
  readonly letterFrontShell: {
    readonly color: string;
    readonly opacity: number;
    readonly roughness: number;
    readonly clearcoat: number;
    readonly clearcoatRoughness: number;
    readonly ior?: number;
    readonly reflectivity?: number;
    readonly envMapIntensity?: number;
    readonly specularIntensity?: number;
    readonly edgeColor?: string;
    readonly edgeAlpha?: number;
    readonly wrap?: ShellWrap;
    readonly opaque?: boolean;
    readonly palette?: readonly string[];
    readonly pigmentOpacity?: number;
    readonly pigmentTint?: string;
    readonly metalness?: number;
    readonly pearlColor?: string;
    readonly pearlHighlight?: string;
    readonly clearRim?: string;
    readonly foilPalette?: readonly string[];
    readonly floralPalette?: readonly string[];
    readonly marblePalette?: readonly string[];
    readonly roseGlowRimColor?: string;
    readonly crystalGlowColor?: string;
    readonly crystalSideGlowColor?: string;
    readonly glowColor?: string;
    readonly glowStrength?: number;
    readonly sideGlowColor?: string;
    readonly sideGlowStrength?: number;
    readonly topSheenColor?: string;
    readonly topSheenStrength?: number;
    readonly rearVolumeColor?: string;
    readonly rearOpacity?: number;
    readonly rearGlowColor?: string;
    readonly rearGlowStrength?: number;
    readonly rearGrainStrength?: number;
    readonly rearShimmerStrength?: number;
    readonly upperColor?: string;
    readonly lowerColor?: string;
    readonly upperOpacity?: number;
    readonly lowerOpacity?: number;
    readonly upperSideOpacity?: number;
    readonly lowerSideOpacity?: number;
    readonly liftColor?: string;
    readonly liftStrength?: number;
    readonly sideLiftColor?: string;
    readonly sideLiftStrength?: number;
    readonly veilColor?: string;
    readonly veilOpacity?: number;
  };
  readonly sideWall?: LicheraSideWall;
  readonly inclusions?: {
    readonly source: 'clouds' | 'glitter';
    readonly models: readonly string[];
    readonly palette: readonly string[];
    readonly metalness: number;
    readonly roughness: number;
    readonly maxRadiusToClearanceRatio?: number;
    readonly scaleRange?: readonly number[];
    readonly seedOffset: number;
    readonly placementMode?: 'sculpted-clouds' | 'diagonal-clusters' | 'full-letter-stars' | 'bottom-shards';
    readonly paletteWeights?: readonly number[];
    readonly glintColor?: string;
    readonly mirrorGoldColor?: string;
    readonly flatShading?: boolean;
    readonly facetMode?: 'cone' | 'random' | 'mirror';
    readonly facetConeDegrees?: number;
    readonly instanceCountRange?: readonly number[];
    readonly cloudWidthMmRange?: readonly number[];
    readonly cloudHeightMmRange?: readonly number[];
    readonly cloudDepthMmRange?: readonly number[];
    readonly scaleXRange?: readonly number[];
    readonly scaleYRange?: readonly number[];
    readonly scaleZRange?: readonly number[];
    readonly zoneCountRange?: readonly number[];
    readonly tiltDegrees?: number;
    readonly cleanSpaceFraction?: number;
    readonly tiers?: readonly {
      readonly min: number;
      readonly max: number;
      readonly share: number;
      readonly zScale?: number;
    }[];
    readonly depthRange?: readonly number[];
    readonly glintPower?: number;
    readonly envMapIntensity?: number;
    readonly bottomShare?: number;
    readonly bottomWaveAmplitude?: number;
    readonly fleckCount?: number;
    readonly fleckBandWidth?: number;
    readonly interiorMarginMeters?: number;
    readonly displacementRatio?: number;
  };
}

type Letter = typeof cavityFile.letters.A;
const letters: Readonly<Record<string, Letter>> = deepFreeze(cavityFile.letters);
export const maxInclusionPoints = Math.max(...Object.values(letters).flatMap(letter => [letter.clouds.length, letter.glitter.length]));
const recipes = deepFreeze(recipeFile.designs) as Readonly<Record<LicheraDesignId, LicheraRecipe>>;
export const letterRenderOrder = Object.freeze(recipeFile.renderOrder);
export const silhouetteTargetNodes: readonly string[] = Object.freeze(recipeFile.silhouetteTargetNodes);

export const letterForProduct = (id: string) => id.slice(LICHERA_PRODUCT_PREFIX.length).toUpperCase();

export function letterCavity(id: string) {
  const letter = letters[letterForProduct(id)];
  if (!letter) throw new Error('Unknown LICHÉRA letter: ' + id);
  return letter;
}

export function licheraRecipe(colorId: string): LicheraRecipe | undefined {
  return Object.hasOwn(recipes, colorId) ? recipes[colorId as LicheraDesignId] : undefined;
}

export const inclusionPath = (path: string) => path.replace('glb/inclusions/', 'assets/glb/lichera/inclusions/');
export const texturePath = (path: string) => path.replace('textures/', 'assets/textures/lichera/');

const stagedMedia = new Map(inventory.files.filter(entry => entry.role === 'glb' || entry.role === 'webp')
  .map(entry => [entry.repoTargetPath.slice('public/'.length), entry]));

export async function readVerifiedMedia(baseUrl: string, path: string, send: typeof fetch = fetch): Promise<ArrayBuffer> {
  const entry = stagedMedia.get(path);
  if (!entry) throw new Error('Unknown staged media: ' + path);
  const response = await send(baseUrl + path);
  if (!response.ok) throw new Error('Staged media unavailable: ' + path);
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength !== entry.bytes) throw new Error('Staged media size mismatch: ' + path);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hash = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
  if (hash !== entry.sha256) throw new Error('Staged media hash mismatch: ' + path);
  return bytes;
}

export function hybridMediaPaths() {
  return Object.values(recipes).flatMap(recipe => [
    ...(recipe.inclusions?.models ?? []).map(inclusionPath),
    ...[recipe.letterBack.map, recipe.letterMid.map, recipe.letterMid.metalnessMap]
      .filter((path): path is string => path !== undefined).map(texturePath),
  ]);
}

export function checkLetterCalibration(products: readonly Product[]) {
  for (const product of products) {
    if (product.series !== 'lichera-artisan') continue;
    const cavity = letterCavity(product.id);
    const [x, , z] = cavity.topEyePin.centerMeters;
    const eye = [x * 10, (cavity.topEyePin.topYMeters - .0024) * 10, z * 10];
    if (product.anchors[0].position.some((value, i) => Math.abs(value - eye[i]) > 1e-7)) {
      throw new Error('Unexpected LICHÉRA bail: ' + product.id);
    }
  }
}

export function checkHybridInventory() {
  if (recipeFile.schemaVersion !== 1 || cavityFile.schemaVersion !== 1 || cavityFile.units !== 'meters_glb_local' ||
      Object.keys(letters).join('') !== LICHERA_LETTERS || Object.keys(recipes).join() !== LICHERA_DESIGN_IDS.join()) {
    throw new Error('Unexpected hybrid data contract');
  }
  for (const letter of Object.values(letters)) {
    const entry = stagedMedia.get('assets/glb/lichera/letters/' + letter.file);
    if (entry?.sha256 !== letter.sha256 || entry.bytes !== letter.bytes) throw new Error('Letter inventory mismatch');
  }
  for (const [colorId, recipe] of Object.entries(recipes)) {
    if (!recipe.letterFrontShell.wrap) continue;
    const sideWall = recipe.sideWall;
    if (!sideWall ||
        ![sideWall.motifStrength, sideWall.opacity, sideWall.metalnessScale, sideWall.fresnelBoost]
          .every(value => typeof value === 'number' && Number.isFinite(value)) ||
        !/^#[0-9A-Fa-f]{6}$/.test(sideWall.baseColor)) {
      throw new Error('Invalid LICHÉRA side-wall configuration: ' + colorId);
    }
    const shell = recipe.letterFrontShell;
    const shellColors = [
      shell.color, shell.edgeColor, shell.glowColor, shell.sideGlowColor, shell.topSheenColor,
      shell.rearVolumeColor, shell.rearGlowColor, shell.upperColor, shell.lowerColor, shell.liftColor,
      shell.sideLiftColor, shell.veilColor,
    ];
    if (shellColors.some(color => color !== undefined && !/^#[0-9A-Fa-f]{6}$/.test(color))) {
      throw new Error('Invalid LICHÉRA shell color: ' + colorId);
    }
    const shellScalars = [
      shell.glowStrength, shell.sideGlowStrength, shell.topSheenStrength, shell.rearOpacity,
      shell.rearGlowStrength, shell.rearGrainStrength, shell.rearShimmerStrength, shell.upperOpacity,
      shell.lowerOpacity, shell.upperSideOpacity, shell.lowerSideOpacity, shell.liftStrength,
      shell.sideLiftStrength, shell.veilOpacity,
    ];
    if (shellScalars.some(value => value !== undefined && (typeof value !== 'number' || !Number.isFinite(value)))) {
      throw new Error('Invalid LICHÉRA shell scalar: ' + colorId);
    }
    const back = recipe.letterBack;
    if (back.color !== undefined && !/^#[0-9A-Fa-f]{6}$/.test(back.color)) {
      throw new Error('Invalid LICHÉRA back color: ' + colorId);
    }
    if (back.starryMicroGlitter && (!back.starryColors || back.starryColors.length !== 4
      || back.starryColors.some(color => !/^#[0-9A-Fa-f]{6}$/.test(color)))) {
      throw new Error('Invalid LICHÉRA starry back configuration: ' + colorId);
    }
  }
  for (const [colorId, recipe] of Object.entries(recipes)) {
    const spec = recipe.inclusions;
    if (!spec?.placementMode) continue;
    const ranges = [
      spec.scaleRange, spec.instanceCountRange, spec.cloudWidthMmRange, spec.cloudHeightMmRange,
      spec.cloudDepthMmRange, spec.scaleXRange, spec.scaleYRange, spec.scaleZRange, spec.zoneCountRange, spec.depthRange,
    ];
    if (ranges.some(range => range && (range.length !== 2 || !range.every(value => typeof value === 'number' && Number.isFinite(value)) || range[0] > range[1]))) {
      throw new Error('Invalid LICHÉRA placement range: ' + colorId);
    }
    if (!spec.palette.length || spec.palette.some(color => !/^#[0-9A-Fa-f]{6}$/.test(color))) {
      throw new Error('Invalid LICHÉRA inclusion palette: ' + colorId);
    }
    if (spec.paletteWeights && (spec.paletteWeights.length !== spec.palette.length ||
      spec.paletteWeights.some(weight => !Number.isFinite(weight) || weight < 0) ||
      Math.abs(spec.paletteWeights.reduce((sum, weight) => sum + weight, 0) - 1) > 1e-6)) {
      throw new Error('Invalid LICHÉRA inclusion palette weights: ' + colorId);
    }
    for (const color of [
      spec.glintColor, spec.mirrorGoldColor,
    ]) {
      if (color && !/^#[0-9A-Fa-f]{6}$/.test(color)) throw new Error('Invalid LICHÉRA inclusion color: ' + colorId);
    }
    if (spec.facetMode !== undefined
      && spec.facetMode !== 'cone' && spec.facetMode !== 'random' && spec.facetMode !== 'mirror') {
      throw new Error('Invalid LICHÉRA facet mode: ' + colorId);
    }
    const scalars = [
      spec.cleanSpaceFraction, spec.tiltDegrees, spec.glintPower, spec.envMapIntensity,
      spec.bottomShare, spec.bottomWaveAmplitude, spec.fleckBandWidth, spec.interiorMarginMeters,
      spec.displacementRatio, spec.maxRadiusToClearanceRatio, spec.facetConeDegrees,
    ];
    if (scalars.some(value => value !== undefined && (typeof value !== 'number' || !Number.isFinite(value)))) {
      throw new Error('Invalid LICHÉRA inclusion scalar: ' + colorId);
    }
    if (spec.facetConeDegrees !== undefined && (spec.facetConeDegrees <= 0 || spec.facetConeDegrees > 90)) {
      throw new Error('Invalid LICHÉRA facet cone: ' + colorId);
    }
    if (spec.tiers && (spec.tiers.length !== 4 || spec.tiers.some(tier =>
      !Number.isFinite(tier.min) || !Number.isFinite(tier.max) || !Number.isFinite(tier.share) ||
      tier.min <= 0 || tier.max < tier.min || tier.share <= 0 ||
      (tier.zScale !== undefined && (!Number.isFinite(tier.zScale) || tier.zScale <= 0))) ||
      Math.abs(spec.tiers.reduce((sum, tier) => sum + tier.share, 0) - 1) > 1e-6)) {
      throw new Error('Invalid LICHÉRA inclusion tiers: ' + colorId);
    }
    if (spec.fleckCount !== undefined && (!Number.isInteger(spec.fleckCount) || spec.fleckCount < 0)) {
      throw new Error('Invalid LICHÉRA inclusion fleck count: ' + colorId);
    }
  }
}
