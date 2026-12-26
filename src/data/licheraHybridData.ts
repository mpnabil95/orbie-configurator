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
  readonly proceduralSplit?: string;
  readonly solidSideColor?: string;
  readonly solidSideOpacity?: number;
  readonly clearSideColor?: string;
  readonly clearSideOpacity?: number;
  readonly roughness: number;
  readonly metalness: number;
}

export interface LicheraSideWall {
  readonly motifStrength: number;
  readonly opacity: number;
  readonly baseColor: string;
  readonly metalnessScale: number;
  readonly fresnelBoost: number;
}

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
    readonly wrap?: 'emerald-smoke' | 'pastel-smoke' | 'flowers-and-foil'
      | 'crystal-epoxy' | 'pearl-ivory' | 'rose-split' | 'galaxy-obsidian';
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
    readonly roseGlowColor?: string;
    readonly roseGlowRimColor?: string;
    readonly crystalGlowColor?: string;
    readonly crystalSideGlowColor?: string;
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
    readonly diagonalFilter?: string;
    readonly seedOffset: number;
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
  }
}
