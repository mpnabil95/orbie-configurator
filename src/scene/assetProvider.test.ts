import { chainAssemblyFixture } from '../test/chainAssemblyFixture';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { BackSide, Box3, BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, FrontSide, Quaternion, ShaderLib, SRGBColorSpace, NoColorSpace, ClampToEdgeWrapping, RepeatWrapping, MirroredRepeatWrapping, LinearFilter, LinearMipmapLinearFilter, Material, Object3D, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildCatalogProjection } from '../domain/catalogProjection';
import { attachComponent, setInstanceColor } from '../domain/semanticCommands';
import { restoreSavedDesignV3 } from '../domain/savedDesignRestore';
import { createAssembly } from './sceneView';
import { letterCavity, licheraRecipe } from '../data/licheraHybridData';
import {
  createCottonCloudGeometry, createHybridBatches, inclusionPlacements,
  isPointInsideMidMesh, sampleInteriorPointsFromMidMesh,
} from './licheraHybrid';
import { resolveTransforms } from './resolveTransforms';
import type { SemanticDesignState } from '../domain/semanticState';
import { createAssetProvider } from './assetProvider';

// Node has no image decoder. Read the embedded PNG header for loader tests.
beforeAll(() => {
  vi.stubGlobal('self',globalThis);
  vi.stubGlobal('createImageBitmap',async (blob: Blob) => {
    const header = new DataView(await blob.arrayBuffer());
    if (header.getUint32(0) === 0x52494646) return { width: 512, height: 512, close() {} };
    return { width: header.getUint32(16), height: header.getUint32(20), close() {} };
  });
  vi.stubGlobal('document', {
    createElement: () => ({ getContext: () => ({
      createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }),
      putImageData() {},
    }) }),
  });
});
afterAll(() => vi.unstubAllGlobals());

const catalog = buildCatalogProjection(JSON.parse(readFileSync('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json','utf8')));
const hardware = catalog.products.filter(product => !product.series);
const requested = hardware.map(({ id: productId, defaultColorId: colorId }) => ({ productId, colorId }));
function readMedia(path: string) {
  return Promise.resolve(new Uint8Array(readFileSync('public/' + path)).buffer);
}

const declaredUniformNames = (source: string) => [...source.matchAll(
  /uniform\s+(?:lowp |mediump |highp )?(?:float|int|bool|vec[234]|mat[234]|sampler2D|samplerCube)\s+([^;]+);/g,
)].flatMap(match => match[1].split(',')
  .map(decl => decl.trim().split(/\s+/).pop() ?? '')
  .filter(Boolean));

function compileMaterialHook(material: Material, template: 'physical' | 'basic' | 'standard') {
  const source = ShaderLib[template];
  const shader = {
    vertexShader: source.vertexShader,
    fragmentShader: source.fragmentShader,
    uniforms: { ...source.uniforms } as Record<string, { value: unknown }>,
  };
  const baseNames = new Set([
    ...declaredUniformNames(source.vertexShader), ...declaredUniformNames(source.fragmentShader),
  ]);
  material.onBeforeCompile(shader as Parameters<Material['onBeforeCompile']>[0], undefined as never);
  const names = new Set([
    ...declaredUniformNames(shader.vertexShader), ...declaredUniformNames(shader.fragmentShader),
  ]);
  for (const name of names) {
    if (baseNames.has(name)) continue;
    expect(shader.uniforms[name], `declared uniform ${name} registered`).toBeDefined();
    expect(shader.uniforms[name]?.value, `declared uniform ${name} defined`).not.toBeUndefined();
  }
  const customUniforms = Object.keys(shader.uniforms).filter(name => name.startsWith('resin'));
  expect(customUniforms.length).toBeGreaterThan(0);
  for (const name of customUniforms) {
    expect(names.has(name), `custom uniform ${name} declared`).toBe(true);
  }
  return shader;
}

function assertShaderVarying(shader: { vertexShader: string; fragmentShader: string }, name: string) {
  expect(shader.vertexShader.match(new RegExp(`varying vec3 ${name};`, 'g')) ?? []).toHaveLength(1);
  expect(shader.fragmentShader.match(new RegExp(`varying vec3 ${name};`, 'g')) ?? []).toHaveLength(1);
}

const uniformColor = (shader: ReturnType<typeof compileMaterialHook>, name: string) =>
  (shader.uniforms[name]!.value as Color).getHexString();
const expectNoHexLiteral = (shader: { vertexShader: string; fragmentShader: string }) => {
  expect(shader.vertexShader).not.toMatch(/#[0-9a-fA-F]{6}\b/);
  expect(shader.fragmentShader).not.toMatch(/#[0-9a-fA-F]{6}\b/);
};

const wave3Designs = [
  'lichera-dreamy-cloud', 'lichera-violet-allure', 'lichera-frozen', 'lichera-broken-crystal',
] as const;
type Wave3DesignId = (typeof wave3Designs)[number];
const sourceBottomWave = (x: number) =>
  0.6 * Math.sin((x / 0.04) * 6.2831853 * 1.1 + 0.7)
  + 0.4 * Math.sin((x / 0.04) * 6.2831853 * 2.3 + 2.1);
const scaleFromMatrix = (matrix: ArrayLike<number>, index: number) => {
  const offset = index * 16;
  return {
    x: Math.hypot(matrix[offset], matrix[offset + 1], matrix[offset + 2]),
    y: Math.hypot(matrix[offset + 4], matrix[offset + 5], matrix[offset + 6]),
    z: Math.hypot(matrix[offset + 8], matrix[offset + 9], matrix[offset + 10]),
  };
};

interface Wave3Instance {
  readonly mesh: InstancedMesh;
  readonly geometry: BufferGeometry;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly scaleZ: number;
  readonly angle: number;
  readonly quaternionX: number;
  readonly quaternionY: number;
  readonly quaternionZ: number;
  readonly quaternionW: number;
  readonly facetDir?: readonly [number, number, number];
  readonly red: number;
  readonly green: number;
  readonly blue: number;
  readonly extentXy: number;
  readonly extentZ: number;
  readonly sphere: number;
}

function wave3Instances(object: Group) {
  const result: Wave3Instance[] = [];
  const matrix4 = new Matrix4();
  const position = new Vector3();
  const quaternion = new Quaternion();
  const scale = new Vector3();
  object.traverse(child => {
    if (!(child instanceof InstancedMesh)) return;
    expect(child.userData.isLicheraInclusion).toBe(true);
    expect(child.instanceColor).not.toBeNull();
    child.geometry.computeBoundingBox();
    child.geometry.computeBoundingSphere();
    const box = child.geometry.boundingBox!;
    const extentXy = Math.hypot(Math.max(-box.min.x, box.max.x), Math.max(-box.min.y, box.max.y));
    const extentZ = Math.max(-box.min.z, box.max.z);
    const sphere = child.geometry.boundingSphere!.radius + child.geometry.boundingSphere!.center.length();
    const matrix = child.instanceMatrix.array;
    const colors = child.instanceColor!.array;
    const facet = child.geometry.getAttribute('aFacetDir');
    for (let index = 0; index < child.count; index++) {
      const offset = index * 16;
      const scaleColumns = scaleFromMatrix(matrix, index);
      matrix4.fromArray(matrix, offset);
      matrix4.decompose(position, quaternion, scale);
      const facetDir = facet
        ? [facet.getX(index), facet.getY(index), facet.getZ(index)] as const
        : undefined;
      result.push({
        mesh: child, geometry: child.geometry,
        x: matrix[offset + 12], y: matrix[offset + 13], z: matrix[offset + 14],
        scaleX: scaleColumns.x, scaleY: scaleColumns.y, scaleZ: scaleColumns.z,
        angle: Math.atan2(matrix[offset + 1], matrix[offset]),
        quaternionX: quaternion.x, quaternionY: quaternion.y,
        quaternionZ: quaternion.z, quaternionW: quaternion.w,
        facetDir,
        red: colors[index * 3]!, green: colors[index * 3 + 1]!, blue: colors[index * 3 + 2]!,
        extentXy, extentZ, sphere,
      });
    }
  });
  return result;
}

function paletteIndex(instance: Wave3Instance, palette: readonly string[]) {
  const expected = palette.map(hex => new Color(hex));
  const found = expected.findIndex(color =>
    Math.abs(color.r - instance.red) < 1e-4
      && Math.abs(color.g - instance.green) < 1e-4
      && Math.abs(color.b - instance.blue) < 1e-4);
  expect(found, 'instance color is in the recipe palette').toBeGreaterThanOrEqual(0);
  return found;
}

function expectPaletteColor(instance: Wave3Instance, palette: readonly string[]) {
  paletteIndex(instance, palette);
}

function allocateShares(total: number, shares: readonly number[]) {
  if (!shares.length) return [];
  const raw = shares.map(share => share * total);
  const result = raw.map(value => Math.floor(value));
  const remainder = total - result.reduce((sum, value) => sum + value, 0);
  const order = raw.map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (let index = 0; index < remainder; index++) result[order[index % result.length]!.index]!++;
  return result;
}

function tierIndexForScale(scale: number, tiers: readonly { min: number; max: number }[]) {
  const index = tiers.findIndex(tier => scale >= tier.min - 1e-6 && scale <= tier.max + 1e-6);
  expect(index, `scale ${scale} falls inside a tier range`).toBeGreaterThanOrEqual(0);
  return index;
}

function assertPaletteQuotas(
  instances: readonly Wave3Instance[],
  spec: NonNullable<NonNullable<ReturnType<typeof licheraRecipe>>['inclusions']>,
) {
  const weights = spec.paletteWeights ?? spec.palette.map(() => 1 / spec.palette.length);
  const expected = allocateShares(instances.length, weights);
  const counts = spec.palette.map(() => 0);
  for (const instance of instances) counts[paletteIndex(instance, spec.palette)]!++;
  expect(counts).toEqual(expected);
}

function assertFacetDir(instance: Wave3Instance, coneDegrees?: number) {
  expect(instance.facetDir, 'instance exposes a facet direction').toBeDefined();
  const [fx, fy, fz] = instance.facetDir!;
  expect(Math.hypot(fx, fy, fz)).toBeCloseTo(1, 5);
  if (coneDegrees !== undefined) {
    const cone = coneDegrees * Math.PI / 180;
    expect(Math.acos(Math.min(1, Math.max(-1, fz)))).toBeLessThanOrEqual(cone + 1e-5);
  }
}

function assertCottonLayers(instances: readonly Wave3Instance[]) {
  const cores = instances.filter(({ mesh }) => mesh.renderOrder === 2);
  const halos = instances.filter(({ mesh }) => mesh.renderOrder === 3);
  expect(cores.length).toBe(halos.length);
  expect(new Set(cores.map(({ geometry }) => geometry)).size).toBe(4);
  expect(new Set(halos.map(({ geometry }) => geometry))).toEqual(new Set(cores.map(({ geometry }) => geometry)));
  for (const halo of halos) {
    const core = cores.find(other => halo.x === other.x && halo.y === other.y);
    expect(core).toBeDefined();
    expect(halo.geometry).toBe(core!.geometry);
    expect(halo.angle).toBeCloseTo(core!.angle, 6);
    expect(halo.z - core!.z).toBeCloseTo(.00015, 9);
    expect(halo.scaleX / core!.scaleX).toBeCloseTo(1.08 / .84, 6);
    expect(halo.scaleY / core!.scaleY).toBeCloseTo(1.08 / .84, 6);
    expect(halo.scaleZ / core!.scaleZ).toBeCloseTo(1.08 / .84, 6);
    expect(core!.mesh.material).toMatchObject({
      roughness: .96, metalness: 0, envMapIntensity: .18, transparent: false, depthWrite: true,
    });
    expect(halo.mesh.material).toMatchObject({
      roughness: .98, metalness: 0, envMapIntensity: .15, transparent: true, depthWrite: false, side: FrontSide,
    });
  }
  return halos;
}

function assertCottonClearance(halos: readonly Wave3Instance[], mid: ResinMesh) {
  const perimeter = [
    [0, 0], [-.92, 0], [.92, 0], [0, -.92], [0, .92],
    [-.65, -.65], [-.65, .65], [.65, -.65], [.65, .65],
  ];
  const outer = halos.map(cloud => {
    const halfW = cloud.scaleX;
    const halfH = cloud.scaleY * .5;
    const halfD = cloud.scaleZ * .4;
    expect(halfW * 2000 / 1.08).toBeGreaterThanOrEqual(7.4 * .78 - 1e-5);
    expect(halfW * 2000 / 1.08).toBeLessThanOrEqual(10.6 + 1e-5);
    expect(halfH * 2000 / 1.08).toBeGreaterThanOrEqual(3.2 * .78 - 1e-5);
    expect(halfH * 2000 / 1.08).toBeLessThanOrEqual(4.5 + 1e-5);
    expect(halfD * 2000 / 1.08).toBeGreaterThanOrEqual(2.2 - 1e-5);
    expect(halfD * 2000 / 1.08).toBeLessThanOrEqual(2.9 + 1e-5);
    expect(Math.abs(cloud.z) + halfD).toBeLessThanOrEqual(.002);
    expect(Math.abs(cloud.angle)).toBeLessThanOrEqual(Math.PI / 18 + 1e-8);
    const cos = Math.cos(cloud.angle);
    const sin = Math.sin(cloud.angle);
    const inside = (x: number, y: number) =>
      isPointInsideMidMesh(mid, cloud.x + x * cos - y * sin, cloud.y + x * sin + y * cos);
    for (const [x, y] of perimeter) expect(inside(x * halfW, y * halfH)).toBe(true);
    const vertices = cloud.geometry.getAttribute('position');
    const outside = vertices.array.some((value, offset) => offset % 3 === 0 &&
      !inside(value * cloud.scaleX, vertices.array[offset + 1]! * cloud.scaleY));
    expect(outside, 'the complete rotated halo fits inside the letter outline').toBe(false);
    return {
      x: cloud.x, y: cloud.y,
      halfX: halfW * cos + halfH * Math.abs(sin),
      halfY: halfW * Math.abs(sin) + halfH * cos,
    };
  });
  for (const [index, cloud] of outer.entries()) {
    for (const other of outer.slice(index + 1)) {
      const dx = Math.abs(cloud.x - other.x);
      const dy = Math.abs(cloud.y - other.y);
      expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(.0102 - 1e-8);
      if (dy < cloud.halfY + other.halfY + .0024) {
        expect(dx).toBeGreaterThanOrEqual(cloud.halfX + other.halfX + .0042 - 1e-8);
      }
    }
  }
}

function assertWave3Lease(
  productId: string, colorId: string, lease: { object: Group },
  shell: ResinMesh, back: ResinMesh, mid: ResinMesh,
) {
  const recipe = licheraRecipe(colorId)!;
  const spec = recipe.inclusions!;
  const cavity = letterCavity(productId);
  back.geometry.computeBoundingBox();
  const instances = wave3Instances(lease.object);
  expect(instances.length).toBeGreaterThan(0);
  const meshes = new Set(instances.map(({ mesh }) => mesh));
  const cotton = colorId === 'lichera-dreamy-cloud';
  if (cotton) expect(meshes.size).toBe(8);
  else expect(meshes.size).toBe(1);
  const mesh = [...meshes][0]!;
  expect(mid.visible).toBe(false);
  expect(mid.material.map).toBeNull();
  expect(back.material.map).toBeNull();
  expect(shell.material.map).toBeNull();
  expect(shell.material.metalnessMap).toBeNull();
  for (const inclusion of meshes) {
    if (!cotton) expect(inclusion.renderOrder).toBe(2);
    expect(inclusion.material).toBeInstanceOf(MeshStandardMaterial);
    expect((inclusion.material as MeshStandardMaterial).map).toBeNull();
  }
  if (!cotton) {
    for (const instance of instances) expectPaletteColor(instance, spec.palette);
    assertPaletteQuotas(instances, spec);
  }
  const tiltLimit = (spec.tiltDegrees ?? 0) * Math.PI / 180;

  if (cotton) {
    expect(back.visible).toBe(false);
    expect(shell.renderOrder).toBe(4);
    const halos = assertCottonLayers(instances);
    expect(halos.length, productId).toBeGreaterThanOrEqual(4);
    expect(halos.length, productId).toBeLessThanOrEqual(7);
    for (const inclusion of meshes) {
      expect(inclusion.geometry.getAttribute('position').count).toBe(2562);
      expect(inclusion.geometry.getAttribute('aFacetDir')).toBeUndefined();
    }
    assertCottonClearance(halos, mid);
  } else if (colorId === 'lichera-violet-allure' || colorId === 'lichera-frozen') {
    expect(back.visible).toBe(true);
    const frozen = colorId === 'lichera-frozen';
    expect(mesh.material).toMatchObject({
      roughness: frozen ? .36 : .35, metalness: .44,
      transparent: true, depthWrite: true, envMapIntensity: frozen ? .25 : .48, flatShading: false,
    });
    if (spec.instanceCountRange) {
      expect(instances.length).toBeGreaterThanOrEqual(spec.instanceCountRange[0]!);
      expect(instances.length).toBeLessThanOrEqual(spec.instanceCountRange[1]!);
    }
    const tiers = spec.tiers!;
    const tierCounts = new Array<number>(tiers.length).fill(0);
    const facetKeys = new Set<string>();
    for (const instance of instances) {
      expect(instance.z).toBeGreaterThanOrEqual(spec.depthRange![0]! - 1e-9);
      expect(instance.z).toBeLessThanOrEqual(spec.depthRange![1]! + 1e-9);
      expect(instance.scaleX).toBeCloseTo(instance.scaleY, 6);
      expect(instance.scaleX).toBeCloseTo(instance.scaleZ, 6);
      expect(Math.abs(instance.angle)).toBeLessThanOrEqual(tiltLimit + 1e-5);
      assertFacetDir(instance, spec.facetConeDegrees);
      facetKeys.add(instance.facetDir!.map(value => Math.round(value * 100)).join(','));
      const tierIndex = tierIndexForScale(instance.scaleX, tiers);
      expect(instance.scaleX).toBeGreaterThanOrEqual(tiers[tierIndex]!.min - 1e-6);
      expect(instance.scaleX).toBeLessThanOrEqual(tiers[tierIndex]!.max + 1e-6);
      tierCounts[tierIndex]!++;
    }
    expect(facetKeys.size).toBeGreaterThan(20);
    expect(tierCounts).toEqual(allocateShares(instances.length, tiers.map(tier => tier.share)));
  } else if (colorId === 'lichera-broken-crystal') {
    expect(back.visible).toBe(true);
    expect(mesh.material).toMatchObject({
      roughness: .28, metalness: .50, transparent: true, depthWrite: true,
      envMapIntensity: .65, flatShading: true,
    });
    const placements = inclusionPlacements(productId, colorId, spec, [mesh.geometry], mid)[0]!;
    expect(placements.length).toBe(instances.length);
    const tiers = spec.tiers!;
    const halfHeight = cavity.bodyHeightMm / 2000;
    const yNorm = (y: number) => (y + halfHeight) / (2 * halfHeight);
    const boundaryAt = (x: number) =>
      (spec.bottomShare ?? .37) + sourceBottomWave(x) * (spec.bottomWaveAmplitude ?? .045);
    const bandWidth = spec.fleckBandWidth ?? .05;
    const scaleXRange = spec.scaleXRange!;
    const scaleYRange = spec.scaleYRange!;
    const scaleZRange = spec.scaleZRange!;
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox!;
    const extentX = Math.max(-box.min.x, box.max.x);
    const extentY = Math.max(-box.min.y, box.max.y);
    const tierCounts = new Array<number>(tiers.length).fill(0);
    let flecks = 0;
    let shards = 0;
    const rotationKeys = new Set<string>();
    const facetKeys = new Set<string>();
    let tiltedX = 0;
    let tiltedY = 0;
    const posed = new Matrix4();
    const vertex = new Vector3();
    const vertices = mesh.geometry.getAttribute('position');
    let nearestShard = Infinity;
    for (let index = 0; index < placements.length; index++) {
      const placement = placements[index]!;
      const instance = instances[index]!;
      expect(instance.x).toBeCloseTo(placement.x, 6);
      expect(instance.y).toBeCloseTo(placement.y, 6);
      expect(instance.z).toBeCloseTo(placement.z, 6);
      expect(instance.z).toBeGreaterThanOrEqual(spec.depthRange![0]! - 1e-9);
      expect(instance.z).toBeLessThanOrEqual(spec.depthRange![1]! + 1e-9);
      expect(instance.scaleX).toBeCloseTo(placement.scaleX!, 5);
      expect(instance.scaleY).toBeCloseTo(placement.scaleY!, 5);
      expect(instance.scaleZ).toBeCloseTo(placement.scaleZ!, 5);
      expect(placement.rotationX).toBeDefined();
      expect(placement.rotationY).toBeDefined();
      expect(Math.abs(placement.rotationX!)).toBeLessThanOrEqual(tiltLimit + 1e-9);
      expect(Math.abs(placement.rotationY!)).toBeLessThanOrEqual(tiltLimit + 1e-9);
      const expectedQuaternion = new Quaternion().setFromEuler(
        new Euler(placement.rotationX!, placement.rotationY!, placement.angle, 'XYZ'),
      );
      const alignment = instance.quaternionX * expectedQuaternion.x
        + instance.quaternionY * expectedQuaternion.y
        + instance.quaternionZ * expectedQuaternion.z
        + instance.quaternionW * expectedQuaternion.w;
      expect(Math.abs(alignment)).toBeCloseTo(1, 5);
      const base = placement.scale;
      const tierIndex = tierIndexForScale(base, tiers);
      expect(placement.tier).toBe(tierIndex);
      expect(base).toBeGreaterThanOrEqual(tiers[tierIndex]!.min - 1e-6);
      expect(base).toBeLessThanOrEqual(tiers[tierIndex]!.max + 1e-6);
      expect(placement.scaleX! / base).toBeGreaterThanOrEqual(scaleXRange[0]! - 1e-6);
      expect(placement.scaleX! / base).toBeLessThanOrEqual(scaleXRange[1]! + 1e-6);
      expect(placement.scaleY! / base).toBeGreaterThanOrEqual(scaleYRange[0]! - 1e-6);
      expect(placement.scaleY! / base).toBeLessThanOrEqual(scaleYRange[1]! + 1e-6);
      expect(placement.scaleZ! / base).toBeGreaterThanOrEqual(scaleZRange[0]! - 1e-6);
      expect(placement.scaleZ! / base).toBeLessThanOrEqual(scaleZRange[1]! + 1e-6);
      expect(Math.abs(instance.scaleX - instance.scaleY)).toBeGreaterThan(1e-7);
      expect(isPointInsideMidMesh(
        mid, placement.x, placement.y,
        Math.max(extentX * placement.scaleX!, extentY * placement.scaleY!) * .95 - 1e-9,
      )).toBe(true);
      mesh.getMatrixAt(index, posed);
      let fits = true;
      for (let vertexIndex = 0; vertexIndex < vertices.count; vertexIndex++) {
        vertex.fromBufferAttribute(vertices, vertexIndex).applyMatrix4(posed);
        nearestShard = Math.min(nearestShard, vertex.z);
        fits &&= isPointInsideMidMesh(mid, vertex.x, vertex.y)
          && vertex.z > back.geometry.boundingBox!.max.z && vertex.z <= .0034 + 1e-8;
      }
      expect(fits, 'rotated shard stays in the letter cavity and in front of the backing').toBe(true);
      assertFacetDir(instance, spec.facetConeDegrees ?? 45);
      facetKeys.add(instance.facetDir!.map(value => Math.round(value * 100)).join(','));
      rotationKeys.add([instance.quaternionX, instance.quaternionY, instance.quaternionZ, instance.quaternionW]
        .map(value => Math.round(value * 1e4)).join(','));
      if (Math.abs(placement.rotationX!) > .05) tiltedX++;
      if (Math.abs(placement.rotationY!) > .05) tiltedY++;
      tierCounts[tierIndex]!++;
      const normalized = yNorm(instance.y);
      const boundary = boundaryAt(instance.x);
      if (normalized > boundary + 1e-9) {
        flecks++;
        expect(normalized).toBeLessThanOrEqual(boundary + bandWidth + 1e-9);
        expect(tierIndex).toBe(tiers.length - 1);
      } else {
        shards++;
        expect(normalized).toBeLessThanOrEqual(boundary + 1e-9);
      }
    }
    expect(nearestShard).toBeGreaterThanOrEqual(.0006 - 1e-8);
    expect(nearestShard).toBeLessThan(.0008);
    expect(flecks).toBe(spec.fleckCount ?? 15);
    expect(shards).toBeGreaterThanOrEqual(spec.instanceCountRange![0]!);
    expect(shards).toBeLessThanOrEqual(spec.instanceCountRange![1]!);
    expect(tierCounts).toEqual((() => {
      const expected = allocateShares(shards, tiers.map(tier => tier.share));
      expected[tiers.length - 1]! += flecks;
      return expected;
    })());
    expect(rotationKeys.size).toBeGreaterThan(50);
    expect(tiltedX).toBeGreaterThan(20);
    expect(tiltedY).toBeGreaterThan(20);
    expect(facetKeys.size).toBeGreaterThan(50);
    for (const instance of instances) {
      expect(instance.facetDir![2]).toBeGreaterThanOrEqual(Math.cos(45 * Math.PI / 180) - 1e-5);
    }
  }
}

function setup(withNodes = false) {
  const loader = new GLTFLoader();
  const load = vi.spyOn(GLTFLoader.prototype,'loadAsync').mockImplementation(async url => {
    const bytes = readFileSync(url.replace('/test/', 'public/'));
    const gltf = await loader.parseAsync(new Uint8Array(bytes).buffer,'');
    if (withNodes && url.endsWith('Connector_01_10mm.glb')) {
      for (const anchor of catalog.products[3].anchors) {
        const node = new Object3D();
        node.name = anchor.optionalGlbNodeName;
        if (anchor.id === 'inner') node.position.fromArray(anchor.position).divideScalar(10);
        gltf.scene.add(node);
      }
    }
    return gltf;
  });
  return { provider: createAssetProvider(catalog, '/test/', readMedia), load };
}

it('WP4-SC-01/02 deduplicates requested GLBs, preserves pivots and applies approved calibration', async () => {
  const { provider,load } = setup();
  const [first, second] = await Promise.all([provider.prepare(requested), provider.prepare(requested)]);
  expect(first.diagnostics).toHaveLength(71);
  expect(first.diagnostics.every(i => i.code === 'OPTIONAL_NODE_MISSING')).toBe(true);
  expect(load.mock.calls.map(args => args[0])).toEqual([...new Set(hardware.map(p => '/test/' + p.glbPath))]);
  first.release();
  for (const p of hardware) {
    const lease = provider.acquire(p.id,p.defaultColorId);
    const root = lease.object;
    if (p.chainLinks) {
      expect(lease.linksById).not.toHaveProperty('set');
      expect([...lease.linksById!.keys()]).toEqual(p.chainLinks.links.map(l => l.id));
      expect(root.scale.toArray()).toEqual([1,1,1]);
      expect(new Box3().setFromObject(root,true).getSize(new Vector3()).y).toBeCloseTo(p.dimensionsMm.length * .01,8);
      const meshes = root.children.map(link => link.getObjectByProperty('isMesh',true) as Mesh);
      expect(new Set(meshes.map(mesh => mesh.material)).size).toBe(1);
      expect(new Set(meshes.map(mesh => mesh.geometry)).size).toBe(1);
    } else expect(root.scale.toArray()).toEqual([10,10,10]);
    if (p.glbPath.endsWith('Charm_01.glb')) {
      root.updateMatrixWorld(true);
      const center = new Vector3(-.0034,.018,0).applyMatrix4(root.matrixWorld);
      expect(center.x).toBeCloseTo(0, 9);
      expect(center.y).toBeCloseTo(.18, 9);
    } else {
      expect(root.position.x).toBe(0);
      expect(root.position.y).toBe(0);
    }
    const box = new Box3().setFromObject(root,true);
    const center = box.getCenter(new Vector3());
    if (p.glbPath.endsWith('Charm_02.glb')) {
      expect(root.position.z).toBe(.014149593521946913);
      expect(center.z).toBeCloseTo(0,10);
      expect(box.getSize(new Vector3()).y).toBeCloseTo(.198300834,7);
      expect(root.getObjectByName('Charm_MoonStar_02')?.quaternion.toArray())
        .toEqual([.7071068286895752,0,0,.7071068286895752]);
    } else expect(root.position.z).toBe(0);
    if (p.glbPath.endsWith('Base_01.glb')) expect(center.y).toBeCloseTo(.0130851613,8);

    lease.release();
  }
  second.release();
  provider.dispose();
});

it('WP4-SC-02 compares available optional nodes in normalized space', async () => {
  const { provider } = setup(true);
  const { diagnostics } = await provider.prepare(requested);
  expect(diagnostics.filter(i => i.productId === catalog.products[3].id)).toEqual([
    { productId: catalog.products[3].id, anchorId:'outer', code:'OPTIONAL_NODE_MISMATCH' },
    { productId: catalog.products[3].id, anchorId:'outer-2', code:'OPTIONAL_NODE_MISMATCH' },
  ]);
  provider.dispose();
});

it('WP4-SC-03/07 isolates 54 PBR overrides and releases shared geometry after final lease', async () => {
  const { provider } = setup();
  await provider.prepare(requested);
  let count = 0;
  const tinted = hardware;
  for (const product of tinted) {
    const first = provider.acquire(product.id,product.defaultColorId);
    const mesh = first.object.getObjectByProperty('isMesh',true) as Mesh;
    const dispose = vi.spyOn(mesh.geometry,'dispose');
    for (const color of product.allowedColors) {
      const lease = provider.acquire(product.id,color.colorId);
      const other = lease.object.getObjectByProperty('isMesh',true) as Mesh;
      expect(other.geometry).toBe(mesh.geometry);
      expect(other.material).not.toBe(mesh.material);
      lease.object.traverse(child => {
        if (!(child instanceof Mesh)) return;
        expect('#' + child.material.color.getHexString()).toBe(color.hex.toLowerCase());
        expect(child.material.metalness).toBe(color.metalness);
        expect(child.material.roughness).toBe(color.roughness);
        if (color.colorId === 'putih' && color.roughness === .55) expect(child.material.clearcoat).toBe(0);
      });
      const release = vi.spyOn(other.material as Material,'dispose');
      lease.release();
      lease.release();
      expect(release).toHaveBeenCalledTimes(1);
      count++;
    }
    expect(dispose).not.toHaveBeenCalled();
    if (product === tinted.at(-1)) {
      provider.dispose();
      expect(dispose).not.toHaveBeenCalled();
      first.release();
      expect(dispose).toHaveBeenCalledTimes(1);
    } else first.release();
  }
  expect(count).toBe(54);
});

it('WP4-SC-07 closes on load failure or teardown during preparation', async () => {
  const { provider,load } = setup();
  load.mockRejectedValueOnce(Error('failed'));
  await expect(provider.prepare(requested)).rejects.toThrow('failed');
  expect(() => provider.acquire('unknown','unknown')).toThrow();
  load.mockRestore();
  const late = setup().provider;
  const pending = late.prepare(requested);
  late.dispose();
  await expect(pending).rejects.toThrow('closed');
});

it('shares the metal template across lengths until the final lease releases it', async () => {
  const { provider } = setup();
  await provider.prepare(requested);
  const leases = catalog.products.slice(4,6).map(product => provider.acquire(product.id,product.defaultColorId));
  const [short,long] = leases.map(lease => lease.object.getObjectByProperty('isMesh',true) as Mesh);
  expect(short.geometry).toBe(long.geometry);
  expect(short.material).not.toBe(long.material);
  const dispose = vi.spyOn(short.geometry,'dispose');
  provider.dispose();
  leases[0].release();
  expect(dispose).not.toHaveBeenCalled();
  leases[1].release();
  expect(dispose).toHaveBeenCalledOnce();
});

type ResinMesh = Mesh<BufferGeometry, MeshStandardMaterial>;

it('keeps resin maps shared, isolates pin paint and releases textures after the last lease', async () => {
  const { provider } = setup();
  const id = 'charm-lichera-letter-k';
  const ring = 'connector-01-jump-ring-10mm';
  const color = 'lichera-mystic-veil';
  const prepared = await provider.prepare([{ productId: id, colorId: color }]);
  const first = provider.acquire(id, color, { productId: ring, colorId: 'gold' });
  const second = provider.acquire(id, color, { productId: ring, colorId: 'putih' });
  prepared.release();
  const marble = first.object.getObjectByName('letter_front_shell') as ResinMesh;
  const map = marble.material.map!;
  expect(map).toMatchObject({flipY:false,colorSpace:SRGBColorSpace,image:{width:512,height:512},
    minFilter:LinearMipmapLinearFilter,magFilter:LinearFilter,generateMipmaps:true});
  expect((second.object.getObjectByName('letter_front_shell') as ResinMesh).material.map).toBe(map);
  const gold = (first.object.getObjectByName('top_eye_pin') as ResinMesh).material;
  const white = (second.object.getObjectByName('top_eye_pin') as ResinMesh).material;
  expect(gold.color.getHexString()).toBe('d4af37');
  expect(white).toMatchObject({metalness:0,roughness:.55,clearcoat:0});
  expect(white.color.getHexString()).toBe('ffffff');
  const dispose = vi.spyOn(map,'dispose');
  provider.dispose();
  first.release();
  expect(dispose).not.toHaveBeenCalled();
  second.release();
  expect(dispose).toHaveBeenCalledOnce();
});

it('refreshes pin finish on parent edits and restore, outlining only shells and pins', async () => {
  const { provider } = setup();
  await provider.prepare(requested);
  const root = new Group();
  const assembly = createAssembly(root,provider);
  const initial = chainAssemblyFixture();
  async function show(state: SemanticDesignState) {
    const frames = resolveTransforms(state,catalog);
    if (!frames.ok) throw Error('Invalid assembly');
    const reservation = await provider.prepare(state.instances);
    try {
      assembly.update(state,frames.byInstanceId,'letter');
    } finally {
      reservation.release();
    }
  }
  for (const [letter,colorId,inside] of [
    ['k','lichera-violet-allure','lichera-inclusions'],['o','lichera-dreamy-cloud','lichera-inclusions'],
    ['k','lichera-mystic-veil','letter_mid'],['f','lichera-dark-galaxy','letter_back'],
  ]) {
    const added = attachComponent(initial,catalog,{parentInstanceId:'instance-connector-bottom',
      parentAnchorId:'outer',productId:'charm-lichera-letter-'+letter,colorId,createInstanceId:()=>'letter'});
    if (!added.ok) throw Error(added.message);
    await show(added.nextState);
    const pin = () => root.getObjectByName('top_eye_pin') as ResinMesh;
    expect(pin().children[0].userData.isHighlight).toBe(true);
    expect(root.getObjectByName('letter_front_shell')?.children[0].userData.isHighlight).toBe(true);
    expect(root.getObjectByName(inside)?.children).toHaveLength(0);
    const changed = setInstanceColor(added.nextState,catalog,{instanceId:'instance-connector-bottom',targetColorId:'gold'});
    if (!changed.ok) throw Error(changed.message);
    await show(changed.nextState);
    expect(pin().material.color.getHexString()).toBe('d4af37');
    const restored = restoreSavedDesignV3(changed.nextState,JSON.stringify(added.nextState),catalog);
    if (!restored.ok) throw Error(restored.message);
    await show(restored.design);
    expect(pin().material.color.getHexString()).toBe('d8dde6');
  }
  assembly.dispose();
  provider.dispose();
});


it('Pass 23 hooks Wave-3 shell/back/rear/cotton/facet shaders to real WebGL2 templates', async () => {
  const { provider } = setup();
  const requests = wave3Designs.map((colorId, index) => ({
    productId: 'charm-lichera-letter-' + ['a', 'k', 'n', 'r'][index],
    colorId,
  }));
  const prepared = await provider.prepare(requests);
  const assertConeGlint = (
    material: Material, color: string, power: number, frozen = false,
  ) => {
    const glint = compileMaterialHook(material, 'standard');
    expect(glint.vertexShader).toContain('attribute vec3 aFacetDir;');
    expect(glint.vertexShader).toContain('vFacetDir = normalize(normalMatrix * aFacetDir);');
    assertShaderVarying(glint, 'vFacetDir');
    if (frozen) {
      expect(glint.vertexShader).not.toContain('vViewDir');
      assertShaderVarying(glint, 'vViewPosition');
    } else {
      expect(glint.vertexShader).toContain('vViewDir = -mvPosition.xyz;');
      assertShaderVarying(glint, 'vViewDir');
    }
    expect(glint.fragmentShader).toContain('uniform vec3 resinGlintColor;');
    expect(uniformColor(glint, 'resinGlintColor')).toBe(color);
    expect(glint.fragmentShader).toContain(frozen
      ? 'vec3 viewDir = normalize(vViewPosition);' : 'vec3 viewDir = normalize(vViewDir);');
    expect(glint.fragmentShader).toContain('vec3 facetN = normalize(vFacetDir);');
    expect(glint.fragmentShader).toContain(
      `float flashA = pow(clamp(abs(dot(facetN, halfA)), 0.0, 1.0), ${power.toFixed(1)});`,
    );
    expect(glint.fragmentShader).toContain(
      `float flashB = pow(clamp(abs(dot(facetN, halfB)), 0.0, 1.0), ${power.toFixed(1)});`,
    );
    expect(glint.fragmentShader).toContain(
      'float sparkle = clamp(max(flashA, flashB * 0.85), 0.0, 1.0);',
    );
    if (frozen) {
      expect(uniformColor(glint, 'resinDiamondColor')).toBe('e8faff');
      expect(glint.fragmentShader).toContain('outgoingLight += iceFlash * clamp(0.55 * sparkle, 0.0, 0.55);');
    } else {
      expect(glint.fragmentShader).toContain('outgoingLight += resinGlintColor * (0.90 * sparkle);');
    }
    expect(glint.fragmentShader).not.toContain('resinGlintFacing');
    expect(glint.fragmentShader).not.toContain('dot(normalize(normal), normalize(geometryViewDir))');
    expect(glint.fragmentShader).not.toContain('resinMirrorGoldColor');
    const glintIndex = glint.fragmentShader.indexOf('float flashA');
    expect(glintIndex).toBeGreaterThanOrEqual(0);
    expect(glintIndex).toBeLessThan(glint.fragmentShader.indexOf('#include <opaque_fragment>'));
    expectNoHexLiteral(glint);
  };
  const assertMirrorGlint = (
    material: Material, color: string, power: number,
  ) => {
    const glint = compileMaterialHook(material, 'standard');
    expect(glint.vertexShader).toContain('attribute vec3 aFacetDir;');
    expect(glint.vertexShader).toContain('vFacetDir = normalize(normalMatrix * aFacetDir);');
    expect(glint.vertexShader).toContain('vViewDir = -mvPosition.xyz;');
    assertShaderVarying(glint, 'vFacetDir');
    assertShaderVarying(glint, 'vViewDir');
    expect(glint.fragmentShader).toContain('uniform vec3 resinGlintColor;');
    expect(uniformColor(glint, 'resinGlintColor')).toBe(color);
    expect(glint.fragmentShader).toContain('vec3 viewDir = normalize(vViewDir);');
    expect(glint.fragmentShader).toContain('vec3 facetN = normalize(vFacetDir);');
    for (const channel of ['A', 'B', 'C']) {
      expect(glint.fragmentShader).toContain(
        `float mirror${channel} = pow(clamp(abs(dot(facetN, half${channel})), 0.0, 1.0), ${power.toFixed(1)});`,
      );
    }
    expect(glint.fragmentShader).toContain(
      'float mirrorFlash = max(max(mirrorA, mirrorB), mirrorC);',
    );
    expect(glint.fragmentShader).toContain(
      'float mirrorGlint = clamp(0.36 * mirrorFlash, 0.0, 0.36);',
    );
    expect(glint.fragmentShader).toContain('outgoingLight += resinGlintColor * mirrorGlint;');
    expect(glint.fragmentShader).not.toContain('resinMirrorGoldColor');
    expect(glint.fragmentShader).not.toContain('faceN');
    expect(glint.fragmentShader).not.toContain('rimGleam');
    expect(glint.fragmentShader).not.toContain('resinGlintFacing');
    expect(glint.fragmentShader).not.toContain('dot(normalize(normal), normalize(geometryViewDir))');
    const mirrorIndex = glint.fragmentShader.indexOf('float mirrorA');
    expect(mirrorIndex).toBeGreaterThanOrEqual(0);
    expect(mirrorIndex).toBeLessThan(glint.fragmentShader.indexOf('#include <opaque_fragment>'));
    expectNoHexLiteral(glint);
  };
  try {
    for (const { productId, colorId } of requests) {
      const lease = provider.acquire(productId, colorId);
      try {
        const shell = lease.object.getObjectByName('letter_front_shell') as ResinMesh;
        const back = lease.object.getObjectByName('letter_back') as ResinMesh;
        const mid = lease.object.getObjectByName('letter_mid') as ResinMesh;
        const shellMaterial = shell.material as MeshPhysicalMaterial;
        const backMaterial = back.material as MeshPhysicalMaterial;
        const shellShader = compileMaterialHook(shell.material, 'physical');
        const recipe = licheraRecipe(colorId)!;
        const spec = recipe.inclusions!;
        const cavity = letterCavity(productId);
        const instances = wave3Instances(lease.object);
        const sideWall = recipe.sideWall!;
        expect(mid.visible).toBe(false);
        expect(mid.material.map).toBeNull();
        expect(shellMaterial.map).toBeNull();
        expect(shellMaterial.metalnessMap).toBeNull();
        expect(shellShader.vertexShader).toContain('vLocalPos = position;');
        expect(shellShader.vertexShader).toContain('vLocalNormal = normal;');
        assertShaderVarying(shellShader, 'vLocalPos');
        assertShaderVarying(shellShader, 'vLocalNormal');
        expect(shellShader.fragmentShader).not.toContain('#include <map_fragment>');
        expect(shellShader.fragmentShader).toContain('#include <map_pars_fragment>');
        expect(shellShader.fragmentShader).toContain('#include <metalnessmap_fragment>');
        expect(shellShader.fragmentShader).toContain('#include <opaque_fragment>');
        expect(shellShader.fragmentShader).toContain(
          'float faceWeight = smoothstep(0.25, 0.60, abs(vLocalNormal.z));',
        );
        expect(shellShader.fragmentShader).toContain(
          'float resinFresnel = pow(clamp(1.0 - abs(dot(normalize(normal), normalize(geometryViewDir))), 0.0, 1.0), 2.4);',
        );
        const mapParsIndex = shellShader.fragmentShader.indexOf('#include <map_pars_fragment>');
        const faceIndex = shellShader.fragmentShader.indexOf('float faceWeight');
        const metalnessIndex = shellShader.fragmentShader.indexOf('#include <metalnessmap_fragment>');
        const fresnelIndex = shellShader.fragmentShader.indexOf('float resinFresnel');
        const opaqueIndex = shellShader.fragmentShader.indexOf('#include <opaque_fragment>');
        expect(mapParsIndex).toBeGreaterThanOrEqual(0);
        expect(mapParsIndex).toBeLessThan(faceIndex);
        expect(faceIndex).toBeLessThan(metalnessIndex);
        expect(metalnessIndex).toBeLessThan(fresnelIndex);
        expect(fresnelIndex).toBeLessThan(opaqueIndex);
        expectNoHexLiteral(shellShader);
        expect(shellShader.uniforms.resinSideWallOpacity.value).toBe(sideWall.opacity);
        expect(uniformColor(shellShader, 'resinSideWallBase')).toBe(sideWall.baseColor.slice(1).toLowerCase());
        expect(shellShader.uniforms.resinSideWallMotifStrength.value).toBe(sideWall.motifStrength);
        expect(shellShader.uniforms.resinSideWallMetalnessScale.value).toBe(sideWall.metalnessScale);
        expect(shellShader.uniforms.resinSideWallFresnelBoost.value).toBe(sideWall.fresnelBoost);
        expect(shellShader.uniforms.resinSideWallMirrored.value)
          .toBe(recipe.letterMid.wrapping === 'mirrored-repeat' ? 1 : 0);
        expect(uniformColor(shellShader, 'resinEdge')).toBe(
          recipe.letterFrontShell.edgeColor!.slice(1).toLowerCase(),
        );
        expect(shellShader.uniforms.resinEdgeAlpha.value).toBe(recipe.letterFrontShell.edgeAlpha);
        expect(shellMaterial).toMatchObject({
          opacity: recipe.letterFrontShell.opacity,
          roughness: recipe.letterFrontShell.roughness,
          clearcoat: recipe.letterFrontShell.clearcoat,
          clearcoatRoughness: recipe.letterFrontShell.clearcoatRoughness,
          ior: recipe.letterFrontShell.ior,
          envMapIntensity: recipe.letterFrontShell.envMapIntensity,
          specularIntensity: recipe.letterFrontShell.specularIntensity,
          transparent: true, depthWrite: false, side: FrontSide,
        });
        expect(shellMaterial.color.getHexString()).toBe(recipe.letterFrontShell.color.slice(1).toLowerCase());
        if (colorId !== 'lichera-broken-crystal') {
          expect(shellShader.fragmentShader).toContain(
            'diffuseColor.a = mix(opacity, resinSideWallOpacity, sideWeight);',
          );
        }

        if (colorId === 'lichera-dreamy-cloud') {
          expect(back.visible).toBe(false);
          expect(backMaterial).toMatchObject({
            transparent: true, opacity: .3, roughness: .03, metalness: 0,
          });
          expect(backMaterial.color.getHexString()).toBe('0086b3');
          expect(backMaterial.map).toBeNull();
          expect(shellMaterial).toMatchObject({ opacity: .14, roughness: .015 });
          expect(shellMaterial.color.getHexString()).toBe('005a78');
          expect(shellShader.uniforms.resinSideWallOpacity.value).toBe(.62);
          expect(shellShader.uniforms.resinSideWallFresnelBoost.value).toBe(.40);
          expect(uniformColor(shellShader, 'resinSideWallBase')).toBe('2ca6c8');
          expect(uniformColor(shellShader, 'resinEdge')).toBe('2ca6c8');
          expect(shellShader.uniforms.resinEdgeAlpha.value).toBe(.55);
          expect(uniformColor(shellShader, 'resinShellGlow')).toBe('006e8e');
          expect(shellShader.uniforms.resinShellGlowStrength.value).toBe(.03);
          expect(uniformColor(shellShader, 'resinShellSideGlow')).toBe('005c7a');
          expect(shellShader.uniforms.resinShellSideGlowStrength.value).toBe(.10);
          expect(shellShader.uniforms.resinTopSheen).toBeUndefined();
          expect(shellShader.uniforms.resinBodyHalfHeight).toBeUndefined();
          expect(shellShader.fragmentShader).not.toContain('resinTopSheen');
          expect(shellShader.fragmentShader).not.toContain('dreamyTop');
          expect(shellShader.fragmentShader).not.toContain('resinShimmerColor');
          expect(shellShader.fragmentShader).not.toContain('dreamyShimmer');
          expect(shellShader.fragmentShader).toContain(
            'outgoingLight += resinShellGlow * (resinShellGlowStrength * faceWeight);',
          );
          expect(shellShader.fragmentShader).toContain(
            'outgoingLight += resinShellSideGlow * (resinShellSideGlowStrength * sideWeight);',
          );

          const rear = lease.object.getObjectByName('letter_rear_volume') as Mesh<BufferGeometry, MeshPhysicalMaterial>;
          expect(rear).toBeInstanceOf(Mesh);
          expect(rear.parent).toBe(shell.parent);
          expect(rear.geometry).toBe(shell.geometry);
          expect(rear.position.toArray()).toEqual(shell.position.toArray());
          expect(rear.quaternion.toArray()).toEqual(shell.quaternion.toArray());
          expect(rear.scale.toArray()).toEqual(shell.scale.toArray());
          expect(rear.visible).toBe(true);
          expect(rear.renderOrder).toBe(1);
          const rearMaterial = rear.material;
          expect(rearMaterial).toBeInstanceOf(MeshPhysicalMaterial);
          expect(rearMaterial).toMatchObject({
            transparent: true, depthWrite: false, side: BackSide, opacity: .86, roughness: .18,
            metalness: 0, clearcoat: 1, clearcoatRoughness: .015, ior: 1.54, envMapIntensity: 1.4,
            specularIntensity: 1,
          });
          expect(rearMaterial.color.getHexString()).toBe('00455e');
          expect(rearMaterial.map).toBeNull();
          expect(rearMaterial.metalnessMap).toBeNull();
          const rearShader = compileMaterialHook(rearMaterial, 'physical');
          expect(rearShader.vertexShader).toContain('vLocalPos = position;');
          expect(rearShader.vertexShader).toContain('vLocalNormal = normal;');
          assertShaderVarying(rearShader, 'vLocalPos');
          assertShaderVarying(rearShader, 'vLocalNormal');
          expect(uniformColor(rearShader, 'resinRearGlow')).toBe('006b8c');
          expect(rearShader.uniforms.resinRearGlowStrength.value).toBe(.12);
          expect(rearShader.uniforms.resinRearShimmer.value).toBe(.04);
          expect(rearShader.uniforms.resinRearGrain).toBeUndefined();
          expect(rearShader.fragmentShader).toContain(
            'uniform float resinRearGlowStrength, resinRearShimmer;',
          );
          expect(rearShader.fragmentShader).toContain(
            'float rearGrain = resinFbm(vLocalPos.xy * 420.0 + vec2(vLocalPos.z * 140.0, 7.1)) - 0.5;',
          );
          expect(rearShader.fragmentShader).toContain(
            'vec3 rearPearl = vec3(0.58, 0.78, 0.86);',
          );
          expect(rearShader.fragmentShader).toContain(
            'diffuseColor.rgb = clamp(diffuseColor.rgb + rearPearl * (rearGrain * resinRearShimmer), 0.0, 1.0);',
          );
          expect(rearShader.fragmentShader).toContain(
            'float rearFacing = clamp(abs(dot(normalize(normal), normalize(geometryViewDir))), 0.0, 1.0);',
          );
          expect(rearShader.fragmentShader).toContain(
            'outgoingLight += resinRearGlow * (resinRearGlowStrength * (0.55 + 0.45 * rearFacing));',
          );
          expect(rearShader.fragmentShader).toContain('#include <color_fragment>');
          expect(rearShader.fragmentShader).toContain('#include <opaque_fragment>');
          expectNoHexLiteral(rearShader);

          expect(shell.renderOrder).toBe(4);
          const core = instances.find(({ mesh }) => mesh.renderOrder === 2)!;
          const halo = instances.find(({ mesh }) => mesh.renderOrder === 3)!;
          const coreShader = compileMaterialHook(core.mesh.material as Material, 'standard');
          const haloShader = compileMaterialHook(halo.mesh.material as Material, 'standard');
          for (const shader of [coreShader, haloShader]) {
            assertShaderVarying(shader, 'vCottonPosition');
            expect(shader.vertexShader).toContain('#include <begin_vertex>');
            expect(shader.vertexShader).toContain('length(instanceMatrix[0].xyz)');
            expect(shader.fragmentShader).toContain('#include <color_fragment>');
            expect(shader.fragmentShader).toContain('vec3 viewDir = normalize(vViewPosition);');
            expect(shader.fragmentShader).not.toMatch(/pow\((?!clamp)/);
            expect(shader.fragmentShader.indexOf('vec3 viewDir')).toBeLessThan(shader.fragmentShader.indexOf('#include <opaque_fragment>'));
            expectNoHexLiteral(shader);
          }
          expect(uniformColor(coreShader, 'resinCottonRidge')).toBe('f0f6f8');
          expect(uniformColor(coreShader, 'resinCottonWool')).toBe('b8ccd4');
          expect(uniformColor(coreShader, 'resinCottonPocket')).toBe('5a7582');
          expect(coreShader.fragmentShader).toContain('float fiberFbm = resinCottonFbm(');
          expect(coreShader.fragmentShader).toContain('float poreVal = resinCottonPore(');
          expect(coreShader.fragmentShader).toContain('pow(clamp(dot(normalize(normal), bubbleHalf), 0.0, 1.0), 28.0)');
          expect(coreShader.fragmentShader).toContain('clamp(bubbleFlash * bubbleRim * 0.17, 0.0, 0.17)');
          expect(uniformColor(haloShader, 'resinCottonHaloThin')).toBe('7c9fa9');
          expect(uniformColor(haloShader, 'resinCottonHaloDense')).toBe('e6f1f5');
          expect(haloShader.fragmentShader).toContain('float ndotv = clamp(abs(dot(viewDir, normal)), 0.0, 1.0);');
          expect(haloShader.fragmentShader).toContain('pow(clamp(ndotv, 0.0, 1.0), 1.25)');
          expect(haloShader.fragmentShader).toContain('smoothstep(0.28, 0.78, edgeSoft * 0.68 + wispNoise * 0.82 - 0.18) * 0.82;');
          expect(haloShader.fragmentShader).toContain('diffuseColor.a = haloAlpha;');
        } else if (colorId === 'lichera-violet-allure') {
          expect(back.visible).toBe(true);
          expect(backMaterial).toMatchObject({
            transparent: false, depthWrite: true, opacity: 1, roughness: .08, metalness: 0,
            clearcoat: 1, clearcoatRoughness: .02, ior: 1.54, envMapIntensity: 1.15,
            emissiveIntensity: .2,
          });
          expect(backMaterial.color.getHexString()).toBe('d4d0dc');
          expect(backMaterial.emissive.getHexString()).toBe('0d0c12');
          expect(backMaterial.map).toBeNull();
          expect(shellMaterial.opacity).toBe(.04);
          expect(shellMaterial.color.getHexString()).toBe('ffffff');
          expect(shellShader.uniforms.resinSideWallOpacity.value).toBe(.24);
          expect(shellShader.uniforms.resinSideWallFresnelBoost.value).toBe(.44);
          expect(uniformColor(shellShader, 'resinSideWallBase')).toBe('e8e4f0');
          expect(uniformColor(shellShader, 'resinEdge')).toBe('f8f5fd');
          expect(shellShader.uniforms.resinEdgeAlpha.value).toBe(.45);
          expect(uniformColor(shellShader, 'resinShellSideGlow')).toBe('dcd7e8');
          expect(shellShader.uniforms.resinShellSideGlowStrength.value).toBe(.12);
          expect(shellShader.fragmentShader).not.toContain('resinShellGlow');
          expect(shellShader.fragmentShader).not.toContain('resinShimmerColor');
          expect(shellShader.fragmentShader).toContain(
            'outgoingLight += resinShellSideGlow * (resinShellSideGlowStrength * sideWeight);',
          );
          const mesh = instances[0]!.mesh;
          expect(mesh.material).toMatchObject({
            roughness: .35, metalness: .44, transparent: true, depthWrite: true,
            envMapIntensity: .48, flatShading: false,
          });
          expect(instances.length).toBeGreaterThanOrEqual(240);
          expect(instances.length).toBeLessThanOrEqual(300);
          assertConeGlint(mesh.material as Material, 'f2d4ff', 38);
        } else if (colorId === 'lichera-frozen') {
          expect(back.visible).toBe(true);
          expect(backMaterial).toMatchObject({
            transparent: false, depthWrite: true, opacity: 1, roughness: .04, metalness: 0,
            clearcoat: 1, clearcoatRoughness: .015, ior: 1.54, envMapIntensity: 1.8,
            emissiveIntensity: 0,
          });
          expect(backMaterial.color.getHexString()).toBe('05070b');
          expect(backMaterial.emissive.getHexString()).toBe('000000');
          expect(backMaterial.map).toBeNull();
          const starryShader = compileMaterialHook(back.material, 'physical');
          expect(starryShader.vertexShader).toContain('vLocalPos = position;');
          expect(starryShader.vertexShader).toContain('vLocalNormal = normal;');
          assertShaderVarying(starryShader, 'vLocalPos');
          assertShaderVarying(starryShader, 'vLocalNormal');
          expect(uniformColor(starryShader, 'resinStarBase')).toBe('031229');
          expect(uniformColor(starryShader, 'resinStarSapphire')).toBe('072e5e');
          expect(uniformColor(starryShader, 'resinStarOcean')).toBe('0e4c80');
          expect(uniformColor(starryShader, 'resinStarSpark')).toBe('a6f2ff');
          const fragment = starryShader.fragmentShader;
          expect(fragment).toContain('#include <color_fragment>');
          expect(fragment).toContain('#include <opaque_fragment>');
          expect(fragment).toContain('float isFrontFace = smoothstep(0.55, 0.85, vLocalNormal.z);');
          expect(fragment).toContain('if (isFrontFace > 0.0)');
          expect(fragment).toContain('resinStardust(vLocalPos.xy, 0.0, 2700.0,');
          expect(fragment).toContain('resinStardust(vLocalPos.xy, 31.0, 4100.0,');
          expect(fragment).toContain('resinStardust(vLocalPos.xy, 67.0, 6300.0,');
          expect(fragment).toContain('if (cellRand > 0.76)');
          expect(fragment).toContain('vec2(0.08) + 0.84 * jitter');
          expect(fragment).toContain('1.0 - smoothstep(0.06, 0.28, d)');
          expect(fragment).toContain('step(0.60, tone) - step(0.88, tone)');
          expect(fragment).toContain('starSparkMask = dust.z * isFrontFace;');
          expect(fragment).toContain('normalize(vViewPosition)');
          expect(fragment).toContain('pow(clamp(dot(starFacet, starHalf), 0.0, 1.0), 52.0)');
          expect(fragment).toContain('clamp(starSparkMask * (0.05 + 0.50 * starFlash), 0.0, 0.55)');
          expectNoHexLiteral(starryShader);
          expect(shellMaterial.opacity).toBe(.30);
          expect(shellMaterial.color.getHexString()).toBe('083566');
          expect(shellShader.uniforms.resinSideWallOpacity.value).toBe(.56);
          expect(shellShader.uniforms.resinSideWallFresnelBoost.value).toBe(.26);
          expect(uniformColor(shellShader, 'resinSideWallBase')).toBe('083566');
          expect(uniformColor(shellShader, 'resinEdge')).toBe('1e6ca8');
          expect(shellShader.uniforms.resinEdgeAlpha.value).toBe(.55);
          expect(uniformColor(shellShader, 'resinShellGlow')).toBe('ffffff');
          expect(shellShader.uniforms.resinShellGlowStrength.value).toBe(0);
          expect(uniformColor(shellShader, 'resinShellSideGlow')).toBe('ffffff');
          expect(shellShader.uniforms.resinShellSideGlowStrength.value).toBe(0);
          expect(shellShader.fragmentShader).not.toContain('resinShimmerColor');
          expect(shellShader.fragmentShader).toContain(
            'outgoingLight += resinShellGlow * (resinShellGlowStrength * faceWeight);',
          );
          expect(shellShader.fragmentShader).toContain(
            'outgoingLight += resinShellSideGlow * (resinShellSideGlowStrength * sideWeight);',
          );
          const mesh = instances[0]!.mesh;
          expect(mesh.material).toMatchObject({
            roughness: .36, metalness: .44, transparent: true, depthWrite: true,
            envMapIntensity: .25, flatShading: false,
          });
          expect(spec.palette).toEqual(['#031636', '#062752', '#0A3C70', '#105282']);
          expect(spec.paletteWeights).toEqual([.50, .32, .15, .03]);
          for (const instance of instances) expectPaletteColor(instance, spec.palette);
          expect(instances.length).toBeGreaterThanOrEqual(450);
          expect(instances.length).toBeGreaterThanOrEqual(550);
          expect(instances.length).toBeLessThanOrEqual(650);
          assertConeGlint(mesh.material as Material, '9ceeff', 52, true);
          for (const instance of instances) assertFacetDir(instance, 48);
        } else if (colorId === 'lichera-broken-crystal') {
          expect(back.visible).toBe(true);
          expect(backMaterial).toMatchObject({
            transparent: false, depthWrite: true, opacity: 1, roughness: .08, metalness: 0,
            clearcoat: 1, clearcoatRoughness: .02, ior: 1.54, envMapIntensity: 1.15,
            emissiveIntensity: .2,
          });
          expect(backMaterial.color.getHexString()).toBe('d4cdc2');
          expect(backMaterial.emissive.getHexString()).toBe('0a0908');
          expect(backMaterial.map).toBeNull();
          expect(backMaterial.onBeforeCompile).toBe(Material.prototype.onBeforeCompile);

          expect(shellMaterial).toMatchObject({
            opacity: .14, roughness: .015, clearcoat: 1, clearcoatRoughness: .015,
            ior: 1.54, envMapIntensity: 2, specularIntensity: 1,
          });
          expect(shellMaterial.color.getHexString()).toBe('d9c8af');
          expect(shellShader.uniforms.resinSideWallOpacity.value).toBe(.82);
          expect(shellShader.uniforms.resinSideWallFresnelBoost.value).toBe(.48);
          expect(uniformColor(shellShader, 'resinSideWallBase')).toBe('e6dac6');
          expect(uniformColor(shellShader, 'resinEdge')).toBe('f5ecdc');
          expect(shellShader.uniforms.resinEdgeAlpha.value).toBe(.5);
          expect(uniformColor(shellShader, 'resinUpperColor')).toBe('e6dac6');
          expect(uniformColor(shellShader, 'resinLowerColor')).toBe('d9c8af');
          expect(shellShader.uniforms.resinUpperOpacity.value).toBe(.26);
          expect(shellShader.uniforms.resinLowerOpacity.value).toBe(.14);
          expect(shellShader.uniforms.resinLowerSideOpacity.value).toBe(.48);
          expect(uniformColor(shellShader, 'resinLiftColor')).toBe('d4c6ae');
          expect(shellShader.uniforms.resinLiftStrength.value).toBe(.28);
          expect(uniformColor(shellShader, 'resinSideLiftColor')).toBe('c4b196');
          expect(shellShader.uniforms.resinSideLiftStrength.value).toBe(.16);
          expect(recipe.letterFrontShell.upperSideOpacity).toBe(.82);
          expect(shellShader.uniforms.resinBodyHalfHeight.value)
            .toBeCloseTo(cavity.bodyHeightMm / 2000, 12);
          expect(shellShader.uniforms.resinShellGlow).toBeUndefined();
          expect(shellShader.uniforms.resinShellSideGlow).toBeUndefined();
          for (const forbidden of ['splitVal', 'roseMask', 'proceduralSplit', 'diagonal',
            'resinShellGlow', 'resinShellSideGlow', 'cbb99e']) {
            expect(shellShader.fragmentShader).not.toContain(forbidden);
          }
          expect(shellShader.fragmentShader).toContain(
            'float brokenY = clamp(vLocalPos.y / (2.0 * resinBodyHalfHeight) + 0.5, 0.0, 1.0);',
          );
          expect(shellShader.fragmentShader).toContain(
            'float brokenWave = 0.6 * sin((vLocalPos.x / 0.04) * 6.2831853 * 1.1 + 0.7)',
          );
          expect(shellShader.fragmentShader).toContain(
            'float lowerMask = smoothstep(0.39, 0.31, brokenY + brokenWave * 0.045);',
          );
          expect(shellShader.fragmentShader).toContain('float upperMask = 1.0 - lowerMask;');
          expect(shellShader.fragmentShader).not.toContain('smoothstep(0.34, 0.46');
          expect(shellShader.fragmentShader).toContain(
            'vec3 brokenFaceColor = mix(resinLowerColor, resinUpperColor, upperMask);',
          );
          expect(shellShader.fragmentShader).toContain(
            'float brokenFaceAlpha = mix(resinLowerOpacity, resinUpperOpacity, upperMask);',
          );
          expect(shellShader.fragmentShader).toContain(
            'vec3 brokenSideColor = mix(resinLowerColor, resinSideWallBase, upperMask);',
          );
          expect(shellShader.fragmentShader).toContain(
            'float brokenSideAlpha = mix(resinLowerSideOpacity, resinSideWallOpacity, upperMask);',
          );
          expect(shellShader.fragmentShader).toContain(
            'diffuseColor.rgb = mix(brokenFaceColor, brokenSideColor, sideWeight);',
          );
          expect(shellShader.fragmentShader).toContain(
            'diffuseColor.a = mix(brokenFaceAlpha, brokenSideAlpha, sideWeight);',
          );
          expect(shellShader.fragmentShader).toContain(
            'outgoingLight += resinLiftColor * (resinLiftStrength * upperMask);',
          );
          expect(shellShader.fragmentShader).toContain(
            'outgoingLight += resinSideLiftColor * (resinSideLiftStrength * lowerMask * sideWeight);',
          );
          expect(shellShader.fragmentShader).not.toContain('resinShellGlow * (resinShellGlowStrength * lowerMask');
          const brokenIndex = shellShader.fragmentShader.indexOf('float brokenY');
          expect(brokenIndex).toBeGreaterThan(mapParsIndex);
          expect(brokenIndex).toBeLessThan(metalnessIndex);
          const mesh = instances[0]!.mesh;
          expect(mesh.material).toMatchObject({
            roughness: .28, metalness: .50, transparent: true, depthWrite: true,
            envMapIntensity: .65, flatShading: true,
          });
          expect(instances.length).toBeGreaterThanOrEqual(
            spec.instanceCountRange![0]! + (spec.fleckCount ?? 15),
          );
          expect(instances.length).toBeLessThanOrEqual(
            spec.instanceCountRange![1]! + (spec.fleckCount ?? 15),
          );
          expect(instances.length).toBeGreaterThanOrEqual(400);
          assertMirrorGlint(mesh.material as Material, 'fdebd2', 44);
        }
      } finally {
        lease.release();
      }
    }
  } finally {
    prepared.release();
    provider.dispose();
  }
});

it('Pass 23 disposes active procedural resources at provider teardown and keeps cached GLBs leased', async () => {
  const provider = createAssetProvider(catalog, '/subdirectory/', readMedia);
  const productId = 'charm-lichera-letter-a';
  const colors = ['lichera-dreamy-cloud', 'lichera-frozen', 'lichera-broken-crystal'];
  const prepared = await provider.prepare(colors.map(colorId => ({ productId, colorId })));
  const leases = colors.map(colorId => provider.acquire(productId, colorId));
  try {
    const shell = leases[0]!.object.getObjectByName('letter_front_shell') as ResinMesh;
    const rear = leases[0]!.object.getObjectByName('letter_rear_volume') as ResinMesh;
    expect(rear.geometry).toBe(shell.geometry);
    const releaseShell = vi.spyOn(shell.geometry, 'dispose');
    const releaseRear = vi.spyOn(rear.material, 'dispose');
    const included = leases.flatMap(lease => [...new Set(wave3Instances(lease.object).map(({ mesh }) => mesh))]);
    expect(included).toHaveLength(10);
    const geometries = new Set(included.map(({ geometry }) => geometry));
    expect(geometries.size).toBe(6);
    const releases = included.flatMap(mesh => [
      vi.spyOn(mesh, 'dispose'),
      vi.spyOn(mesh.material as Material, 'dispose'),
      ...(mesh.geometry.hasAttribute('aFacetDir')
        ? [vi.spyOn(mesh.geometry.getAttribute('aFacetDir') as InstancedBufferAttribute, 'dispose')] : []),
    ]);
    for (const geometry of geometries) releases.push(vi.spyOn(geometry, 'dispose'));
    provider.dispose();
    expect(releaseShell).not.toHaveBeenCalled();
    expect(releaseRear).toHaveBeenCalledOnce();
    for (const release of releases) expect(release).toHaveBeenCalledOnce();
    for (const lease of leases) {
      expect(lease.object.getObjectByName('lichera-inclusions')).toBeUndefined();
      lease.release();
    }
    expect(releaseShell).toHaveBeenCalledOnce();
    expect(releaseRear).toHaveBeenCalledOnce();
    for (const release of releases) expect(release).toHaveBeenCalledOnce();
  } finally {
    leases.forEach(lease => lease.release());
    prepared.release();
    provider.dispose();
  }
});

it('Pass 19 samples interior points from letter_mid triangles across indexed, non-indexed and fallback paths', async () => {
  const loader = new GLTFLoader();
  const loadLetterScene = async (letter: string) => {
    const bytes = readFileSync(`public/assets/glb/lichera/letters/Charm_04_Lichera_${letter}.glb`);
    const { scene } = await loader.parseAsync(new Uint8Array(bytes).buffer, '');
    const mid = scene.getObjectByName('letter_mid') as Mesh<BufferGeometry, MeshBasicMaterial> | undefined;
    if (!mid) throw new Error('Missing letter_mid');
    const geometry = mid.geometry;
    geometry.computeBoundingBox();
    const index = geometry.getIndex();
    const position = geometry.getAttribute('position');
    const triangleCount = index ? Math.floor(index.count / 3) : Math.floor(position.count / 3);
    const triangles: { ax: number; ay: number; bx: number; by: number; cx: number; cy: number }[] = [];
    for (let triangle = 0; triangle < triangleCount; triangle++) {
      const i0 = index ? index.getX(triangle * 3) : triangle * 3;
      const i1 = index ? index.getX(triangle * 3 + 1) : triangle * 3 + 1;
      const i2 = index ? index.getX(triangle * 3 + 2) : triangle * 3 + 2;
      triangles.push({
        ax: position.getX(i0), ay: position.getY(i0),
        bx: position.getX(i1), by: position.getY(i1),
        cx: position.getX(i2), cy: position.getY(i2),
      });
    }
    return {
      scene, mid, geometry, triangles,
      dispose() {
        scene.traverse(child => {
          if (!(child instanceof Mesh)) return;
          child.geometry.dispose();
          for (const material of [child.material].flat()) material.dispose();
        });
      },
    };
  };
  const insideTriangles = (
    point: { x: number; y: number },
    triangles: readonly { ax: number; ay: number; bx: number; by: number; cx: number; cy: number }[],
  ) => {
    const sign = (ax: number, ay: number, bx: number, by: number, px: number, py: number) =>
      (px - bx) * (ay - by) - (ax - bx) * (py - by);
    for (const triangle of triangles) {
      const d1 = sign(triangle.ax, triangle.ay, triangle.bx, triangle.by, point.x, point.y);
      const d2 = sign(triangle.bx, triangle.by, triangle.cx, triangle.cy, point.x, point.y);
      const d3 = sign(triangle.cx, triangle.cy, triangle.ax, triangle.ay, point.x, point.y);
      const hasNegative = d1 < -1e-10 || d2 < -1e-10 || d3 < -1e-10;
      const hasPositive = d1 > 1e-10 || d2 > 1e-10 || d3 > 1e-10;
      if (!(hasNegative && hasPositive)) return true;
    }
    return false;
  };
  const letterA = await loadLetterScene('A');
  try {
    const options = { marginMeters: .00012, minSpacingMeters: .0005 };
    const first = sampleInteriorPointsFromMidMesh(letterA.mid, 'A', 120, 19019, options);
    const second = sampleInteriorPointsFromMidMesh(letterA.mid.geometry, 'A', 120, 19019, options);
    expect(first).toHaveLength(120);
    expect(second).toEqual(first);
    for (const point of first) {
      expect(Number.isFinite(point.x)).toBe(true);
      expect(Number.isFinite(point.y)).toBe(true);
      expect(point.clearanceMeters).toBeGreaterThanOrEqual(options.marginMeters - 1e-12);
      expect(point.clearanceMm).toBeCloseTo(point.clearanceMeters * 1000, 9);
      expect(insideTriangles(point, letterA.triangles)).toBe(true);
    }
    for (let i = 0; i < first.length; i++) {
      for (let j = i + 1; j < first.length; j++) {
        expect(Math.hypot(first[i]!.x - first[j]!.x, first[i]!.y - first[j]!.y))
          .toBeGreaterThanOrEqual(options.minSpacingMeters - 1e-12);
      }
    }
    const nonIndexedGeometry = letterA.geometry.index
      ? letterA.geometry.toNonIndexed() : letterA.geometry.clone();
    try {
      const nonIndexed = sampleInteriorPointsFromMidMesh(nonIndexedGeometry, 'A', 60, 19019, {
        marginMeters: .00012, minSpacingMeters: .0005,
      });
      expect(nonIndexed).toHaveLength(60);
      for (const point of nonIndexed) {
        expect(point.clearanceMeters).toBeGreaterThanOrEqual(.00012 - 1e-12);
        expect(insideTriangles(point, letterA.triangles)).toBe(true);
      }
    } finally {
      nonIndexedGeometry.dispose();
    }
    const emptyGeometry = new BufferGeometry();
    const fallback = sampleInteriorPointsFromMidMesh(emptyGeometry, 'A', 15, 77, { source: 'glitter' });
    expect(fallback).toHaveLength(15);
    expect(sampleInteriorPointsFromMidMesh(emptyGeometry, 'A', 0, 77)).toEqual([]);
    expect(sampleInteriorPointsFromMidMesh(emptyGeometry, 'A', 15, 77, { source: 'glitter' }))
      .toEqual(fallback);
    emptyGeometry.dispose();
  } finally {
    letterA.dispose();
  }
  const letterO = await loadLetterScene('O');
  try {
    const points = sampleInteriorPointsFromMidMesh(letterO.mid, 'O', 80, 2026, {
      marginMeters: .00012, minSpacingMeters: .0004,
    });
    expect(points).toHaveLength(80);
    for (const point of points) expect(insideTriangles(point, letterO.triangles)).toBe(true);
  } finally {
    letterO.dispose();
  }
});

it('Pass 20 tests midpoint containment with margins, holes and invalid geometry', () => {
  const addQuad = (positions: number[], x0: number, y0: number, x1: number, y1: number) => {
    positions.push(
      x0, y0, 0, x1, y0, 0, x1, y1, 0,
      x0, y0, 0, x1, y1, 0, x0, y1, 0,
    );
  };
  const squarePositions: number[] = [];
  addQuad(squarePositions, -1, -1, 1, 1);
  const square = new BufferGeometry();
  square.setAttribute('position', new Float32BufferAttribute(squarePositions, 3));
  const squareMesh = new Mesh(square, new MeshBasicMaterial());
  expect(isPointInsideMidMesh(squareMesh, 0, 0)).toBe(true);
  expect(isPointInsideMidMesh(square, 0, 0)).toBe(true);
  expect(isPointInsideMidMesh(squareMesh, 0, 0, .9)).toBe(true);
  expect(isPointInsideMidMesh(squareMesh, 0, 0, 1.1)).toBe(false);
  expect(isPointInsideMidMesh(squareMesh, .8, 0, 0)).toBe(true);
  expect(isPointInsideMidMesh(squareMesh, .8, 0, .1)).toBe(true);
  expect(isPointInsideMidMesh(squareMesh, .8, 0, .3)).toBe(false);
  expect(isPointInsideMidMesh(squareMesh, 1.05, 0)).toBe(false);
  square.dispose();

  const framedPositions: number[] = [];
  addQuad(framedPositions, -2, -2, 2, -.5);
  addQuad(framedPositions, -2, .5, 2, 2);
  addQuad(framedPositions, -2, -.5, -.5, .5);
  addQuad(framedPositions, .5, -.5, 2, .5);
  const framed = new BufferGeometry();
  framed.setAttribute('position', new Float32BufferAttribute(framedPositions, 3));
  expect(isPointInsideMidMesh(framed, 0, 0)).toBe(false);
  expect(isPointInsideMidMesh(framed, 1, 1)).toBe(true);
  expect(isPointInsideMidMesh(framed, 0, 0, .2)).toBe(false);
  framed.dispose();

  const empty = new BufferGeometry();
  expect(isPointInsideMidMesh(empty, 0, 0)).toBe(false);
  expect(isPointInsideMidMesh(undefined, 0, 0)).toBe(false);
  const positionsLess = new BufferGeometry();
  positionsLess.setAttribute('normal', new Float32BufferAttribute(new Float32Array(9), 3));
  expect(isPointInsideMidMesh(positionsLess, 0, 0)).toBe(false);
  empty.dispose();
  positionsLess.dispose();
  (squareMesh.material as Material).dispose();
});

it('Pass 23 projects four distinct closed, nondegenerate SDF cotton prototypes', () => {
  const profiles = Array.from({ length: 4 }, (_, index) => createCottonCloudGeometry(index));
  const repeated = createCottonCloudGeometry(2);
  try {
    const silhouettes = new Set<string>();
    for (const [prototype, geometry] of profiles.entries()) {
      const indices = geometry.getIndex()!.array;
      const positions = geometry.getAttribute('position');
      const normals = geometry.getAttribute('normal');
      expect(indices.length / 3).toBe(5120);
      expect(positions.count).toBe(2562);
      const { min, max } = geometry.boundingBox!;
      for (const [dimension, extent] of [['x', 1], ['y', .5], ['z', .4]] as const) {
        expect(min[dimension]).toBeCloseTo(-extent, 6);
        expect(max[dimension]).toBeCloseTo(extent, 6);
      }
      const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
      silhouettes.add(createHash('sha256').update(new Uint8Array(positions.array.buffer)).digest('hex'));
      const edges = new Map<string, number>();
      const adjacent = new Map<number, number[]>();
      for (let index = 0; index < indices.length; index += 3) {
        const face = [indices[index]!, indices[index + 1]!, indices[index + 2]!];
        a.fromBufferAttribute(positions, face[0]!);
        b.fromBufferAttribute(positions, face[1]!).sub(a);
        c.fromBufferAttribute(positions, face[2]!).sub(a);
        expect(b.cross(c).lengthSq()).toBeGreaterThan(1e-13);
        for (let corner = 0; corner < 3; corner++) {
          const a = face[corner]!;
          const b = face[(corner + 1) % 3]!;
          const key = a < b ? `${a}:${b}` : `${b}:${a}`;
          edges.set(key, (edges.get(key) ?? 0) + 1);
          const neighbors = adjacent.get(a) ?? [];
          neighbors.push(b);
          adjacent.set(a, neighbors);
        }
      }
      expect(new Set(edges.values())).toEqual(new Set([2]));
      const reached = new Set([0]);
      for (const index of reached) for (const neighbor of adjacent.get(index)!) reached.add(neighbor);
      expect(reached.size).toBe(positions.count);
      const top = new Array<number>(21).fill(-1);
      const bottom = new Array<number>(21).fill(1);
      for (let index = 0; index < normals.count; index++) {
        expect(Math.hypot(normals.getX(index), normals.getY(index), normals.getZ(index))).toBeCloseTo(1, 5);
        const bin = Math.min(20, Math.floor((positions.getX(index) + 1) * 10.5));
        top[bin] = Math.max(top[bin]!, positions.getY(index));
        bottom[bin] = Math.min(bottom[bin]!, positions.getY(index));
      }
      if (prototype === 0) {
        expect(Math.min(top[6]!, top[12]!) - top[9]!).toBeGreaterThan(.06);
        expect(top[18]! - top[16]!).toBeGreaterThan(.05);
        expect(bottom[11]! - Math.max(bottom[8]!, bottom[15]!)).toBeGreaterThan(.07);
      }
      if (prototype === 2) {
        expect(Math.min(top[5]!, top[14]!) - top[9]!).toBeGreaterThan(.12);
      }
    }
    expect(silhouettes.size).toBe(4);
    const original = profiles[2]!.getAttribute('position');
    const clone = repeated.getAttribute('position');
    expect(clone.array).toEqual(original.array);
    expect(clone.array).not.toBe(original.array);
  } finally {
    profiles.forEach(geometry => geometry.dispose());
    repeated.dispose();
  }
});

it.each([['B', 6, 7], ['F', 4, 5]] as const)('Pass 23 keeps %s cotton halos separate and inside the cavity', async (
  letter, minimum, maximum,
) => {
  const provider = createAssetProvider(catalog, '/subdirectory/', readMedia);
  const productId = `charm-lichera-letter-${letter.toLowerCase()}`;
  const colorId = 'lichera-dreamy-cloud';
  const prepared = await provider.prepare([{ productId, colorId }]);
  const lease = provider.acquire(productId, colorId);
  try {
    const mid = lease.object.getObjectByName('letter_mid') as ResinMesh;
    const clouds = assertCottonLayers(wave3Instances(lease.object));
    expect(clouds.length).toBeGreaterThanOrEqual(minimum);
    expect(clouds.length).toBeLessThanOrEqual(maximum);
    assertCottonClearance(clouds, mid);
  } finally {
    lease.release();
    prepared.release();
    provider.dispose();
  }
});

it('Pass 21 releases per-lease facet wrappers without mutating cached inclusion geometry', () => {
  const spyDispose = (input: unknown) => {
    const target = input as { dispose?: () => void };
    const original = target.dispose?.bind(target);
    const spy = vi.fn(() => original?.());
    target.dispose = spy;
    return spy;
  };
  const cached = new BufferGeometry();
  const sourcePosition = new Float32BufferAttribute(new Float32Array([
    0, 0, 0, .001, 0, 0, .001, .001, 0, 0, .001, 0,
  ]), 3);
  const sourceNormal = new Float32BufferAttribute(new Float32Array([
    0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1,
  ]), 3);
  const sourceUv = new Float32BufferAttribute(new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
  ]), 2);
  const sourceIndex = new BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
  cached.setAttribute('position', sourcePosition);
  cached.setAttribute('normal', sourceNormal);
  cached.setAttribute('uv', sourceUv);
  cached.setIndex(sourceIndex);
  const cachedGeometryDispose = vi.spyOn(cached, 'dispose');
  const cachedAttributeSpies = [sourcePosition, sourceNormal, sourceUv, sourceIndex]
    .map(attribute => spyDispose(attribute));
  const batches = createHybridBatches();
  const group = new Group();
  const cachedMaterial = new MeshStandardMaterial();
  const plainMaterial = new MeshStandardMaterial();
  const material = new MeshStandardMaterial();
  const placements = [
    { x: 0, y: 0, z: .001, scale: 1, angle: 0, color: '#ffffff', facetDir: [0, 0, 1] as const },
    { x: .001, y: 0, z: .001, scale: 1, angle: 0, color: '#ffffff', facetDir: [1, 0, 0] as const },
  ];
  try {
    const mesh = batches.acquire('facet', cached, material, placements);
    const plain = batches.acquire('plain', cached, plainMaterial, [
      { x: 0, y: 0, z: .001, scale: 1, angle: 0, color: '#ffffff' },
    ]);
    group.add(mesh, plain);
    expect(mesh.geometry).not.toBe(cached);
    expect(plain.geometry).toBe(cached);
    expect(mesh.userData.ownedGeometry).toBe(mesh.geometry);
    const wrapped = mesh.geometry;
    expect(wrapped.getAttribute('position')).not.toBe(sourcePosition);
    expect(wrapped.getAttribute('position').array).not.toBe(sourcePosition.array);
    expect(wrapped.getAttribute('normal')).not.toBe(sourceNormal);
    expect(wrapped.getAttribute('normal').array).not.toBe(sourceNormal.array);
    expect(wrapped.getAttribute('uv')).not.toBe(sourceUv);
    expect(wrapped.getAttribute('uv').array).not.toBe(sourceUv.array);
    expect(wrapped.getIndex()).not.toBe(sourceIndex);
    expect(wrapped.getIndex()!.array).not.toBe(sourceIndex.array);
    expect(wrapped.getAttribute('aFacetDir')).toBeInstanceOf(InstancedBufferAttribute);
    expect(wrapped.getAttribute('aFacetDir').getX(0)).toBeCloseTo(0, 6);
    expect(wrapped.getAttribute('aFacetDir').getZ(0)).toBeCloseTo(1, 6);
    expect(wrapped.getAttribute('aFacetDir').getX(1)).toBeCloseTo(1, 6);
    const wrappedGeometryDispose = vi.spyOn(wrapped, 'dispose');
    const wrappedAttributeSpies = Object.values(wrapped.attributes)
      .map(attribute => spyDispose(attribute));
    const wrappedIndexDispose = spyDispose(wrapped.getIndex()!);

    batches.release('facet', mesh);
    expect(group.children).not.toContain(mesh);
    expect(group.children).toContain(plain);
    expect(wrappedGeometryDispose).toHaveBeenCalledTimes(1);
    expect(wrappedIndexDispose).toHaveBeenCalledTimes(1);
    for (const spy of wrappedAttributeSpies) expect(spy).toHaveBeenCalledTimes(1);
    expect(mesh.userData.ownedGeometry).toBeUndefined();
    expect(mesh.count).toBe(0);
    expect(cachedGeometryDispose).not.toHaveBeenCalled();
    for (const spy of cachedAttributeSpies) expect(spy).not.toHaveBeenCalled();

    batches.release('plain', plain);
    expect(group.children).not.toContain(plain);
    expect(cachedGeometryDispose).not.toHaveBeenCalled();
    for (const spy of cachedAttributeSpies) expect(spy).not.toHaveBeenCalled();
  } finally {
    batches.dispose();
    cached.dispose();
    cachedMaterial.dispose();
    plainMaterial.dispose();
    material.dispose();
  }
});

function assertGoldLeafVolume(object: Group, mid: Mesh, jasmine = false) {
  const leaves = wave3Instances(object);
  expect(leaves.length).toBeGreaterThanOrEqual(jasmine ? 95 : 220);
  expect(leaves.length).toBeLessThanOrEqual(jasmine ? 130 : 280);
  expect(new Set(leaves.map(({ geometry }) => geometry)).size).toBe(3);
  const minZ = Math.min(...leaves.map(({ z }) => z));
  const maxZ = Math.max(...leaves.map(({ z }) => z));
  expect(minZ).toBeLessThan(0);
  expect(maxZ).toBeGreaterThan(0);
  expect(maxZ - minZ).toBeGreaterThanOrEqual(jasmine ? .0042 : .0045);
  const matrix = new Matrix4();
  const vertex = new Vector3();
  let roseCount = 0;
  let seamCount = 0;
  const seamDistance = (x: number, y: number) => x - (.004 + .72 * y + Math.sin(y * 145) * .0016);
  for (const batch of new Set(leaves.map(({ mesh }) => mesh))) {
    expect(batch.name).toBe('letter_gold_leaf');
    expect(batch.renderOrder).toBe(2);
    expect(batch.material).toMatchObject({ side: DoubleSide, depthWrite: true, transparent: false,
      flatShading: true, metalness: .56, roughness: .28, envMapIntensity: .75 });
    expect(batch.geometry.getIndex()!.count / 3).toBe(48);
    const vertices = batch.geometry.getAttribute('position');
    for (let i = 0; i < batch.count; i++) {
      batch.getMatrixAt(i, matrix);
      const x = matrix.elements[12];
      const y = matrix.elements[13];
      const clamp = (u: number) => Math.max(0, Math.min(1, u));
      const t = clamp((clamp(.5 - y / .05) - clamp(.5 + x / .05) + .14) / .28);
      if (jasmine) {
        const distance = seamDistance(x, y);
        expect(distance).toBeGreaterThanOrEqual(-.0025 - 1e-8);
        expect(distance).toBeLessThanOrEqual(.0068 + 1e-8);
        if (distance <= .0045) seamCount++;
      } else if (t * t * (3 - 2 * t) >= .45) roseCount++;
      for (let j = 0; j < vertices.count; j++) {
        vertex.fromBufferAttribute(vertices, j).applyMatrix4(matrix);
        if (jasmine) {
          const distance = seamDistance(vertex.x, vertex.y);
          if (distance < -.003 - 1e-8 || distance > .0072 + 1e-8) {
            throw new Error('A Jasmine gold-leaf vertex crossed the border ribbon');
          }
        }
        if (Math.abs(vertex.z) > (jasmine ? .0034 : .0036) || !isPointInsideMidMesh(mid, vertex.x, vertex.y)) {
          throw new Error('A transformed gold-leaf vertex crossed the cavity boundary');
        }
      }
    }
  }
  if (jasmine) expect(seamCount / leaves.length).toBeGreaterThanOrEqual(.81);
  else expect(roseCount / leaves.length).toBeCloseTo(.19, 2);
  const palette = ['#7A4505', '#CC8A0C', '#EBB124', '#FFD454'];
  const counts = palette.map(() => 0);
  for (const leaf of leaves) {
    assertFacetDir(leaf, 42);
    counts[paletteIndex(leaf, palette)]!++;
  }
  expect(counts).toEqual(allocateShares(leaves.length, [.22, .38, .28, .12]));
}

it('Pass 25 preserves wide W UV folding and releases the inner glass and foil volume', async () => {
  const provider = createAssetProvider(catalog, '/subdirectory/', readMedia);
  const productId = 'charm-lichera-letter-w';
  const colorId = 'lichera-golden-crystal';
  const prepared = await provider.prepare([{ productId, colorId }]);
  const lease = provider.acquire(productId, colorId);
  try {
    const outer = lease.object.getObjectByName('letter_front_shell') as Mesh<BufferGeometry, MeshPhysicalMaterial>;
    const inner = lease.object.getObjectByName('letter_inner_glass') as Mesh<BufferGeometry, MeshPhysicalMaterial>;
    expect(inner.geometry).toBe(outer.geometry);
    expect(inner.parent).toBe(outer.parent);
    expect(inner.position.toArray()).toEqual(outer.position.toArray());
    expect(inner.quaternion.toArray()).toEqual(outer.quaternion.toArray());
    expect(inner.scale.toArray()).toEqual(outer.scale.toArray());
    expect(inner.material).not.toBe(outer.material);
    expect(inner.material).toMatchObject({ side: BackSide, transparent: true, depthWrite: false, opacity: .03 });
    expect(inner.renderOrder).toBe(1);
    expect(outer.renderOrder).toBe(3);
    const innerShader = compileMaterialHook(inner.material, 'physical');
    const outerShader = compileMaterialHook(outer.material, 'physical');
    const splitMask = (fragment: string) => fragment.match(/float resinRoseSplitMask\(vec2 localXY\) \{[^}]+\}/)?.[0];
    expect(splitMask(innerShader.fragmentShader)).toBeDefined();
    expect(splitMask(innerShader.fragmentShader)).toBe(splitMask(outerShader.fragmentShader));
    expect(uniformColor(innerShader, 'resinInnerRose')).toBe('f5b8d2');
    expect(uniformColor(innerShader, 'resinInnerClear')).toBe('fff6e8');
    expect(uniformColor(innerShader, 'resinInnerGlow')).toBe('f2a6c8');
    expect(innerShader.fragmentShader).toContain('mix(0.02, 0.03, roseMask)');
    expect(innerShader.fragmentShader).toContain('mix(0.10, 0.16, roseMask)');
    expect(innerShader.fragmentShader).toContain('vec3 viewDir = normalize(vViewPosition);');
    expect(innerShader.fragmentShader).toContain('pow(clamp(1.0 - abs(dot(viewDir, normalize(normal))), 0.0, 1.0), 2.4)');
    expect(innerShader.fragmentShader).toContain('roseMask * sideWeight * (0.05 + 0.12 * fresnel)');
    expect(outerShader.fragmentShader).toContain('normalize(vViewPosition)');
    expectNoHexLiteral(innerShader);
    expectNoHexLiteral(outerShader);

    expect(lease.object.getObjectByName('letter_mid_depth_1')).toBeUndefined();
    expect(lease.object.getObjectByName('letter_mid_depth_2')).toBeUndefined();
    {
      const foil = lease.object.getObjectByName('letter_mid') as Mesh<BufferGeometry, MeshBasicMaterial>;
      expect(foil.renderOrder).toBe(2);
      const uv = foil.geometry.getAttribute('uv');
      const horizontal = Array.from({ length: uv.count }, (_, index) => uv.getX(index));
      expect(Math.min(...horizontal)).toBeLessThan(0);
      expect(Math.max(...horizontal)).toBeGreaterThan(1);
      const hook = compileMaterialHook(foil.material, 'basic');
      expect(hook.fragmentShader).toContain(
        'vec2 uvFold = vec2(1.0 - abs(mod(abs(sampleUv.x), 2.0) - 1.0), clamp(sampleUv.y, 0.002, 0.998));',
      );
      expect(hook.fragmentShader).toContain('vec3 viewDir = normalize(vViewPosition);');
      expect(hook.fragmentShader).toContain('float planeFade = smoothstep(0.42, 0.82, viewFacing);');
      expect(hook.fragmentShader).toContain('diffuseColor.a *= 0.46 * planeFade;');
      expect(hook.fragmentShader).not.toMatch(/pow\((?!clamp)/);
      expect(hook.fragmentShader).toContain('inlayUv = uvFold;');
      expect(hook.fragmentShader).toContain('texture2D(map, inlayUv)');
      expect(hook.fragmentShader).toContain('texture2D(resinMetalnessMap, inlayUv)');
      expect(hook.uniforms.resinMetalnessMap.value).toBe(outer.material.metalnessMap);
      for (const texture of [foil.material.map, outer.material.metalnessMap]) {
        expect(texture).toMatchObject({ wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping });
      }
    }

    const batches = new Set(wave3Instances(lease.object).map(({ mesh }) => mesh));
    expect(batches.size).toBe(3);
    const disposed = [...batches].flatMap(mesh => {
      const material = mesh.material as MeshStandardMaterial;
      const shader = compileMaterialHook(material, 'standard');
      expect(uniformColor(shader, 'resinGoldLeafGlint')).toBe('ffe885');
      expect(shader.fragmentShader).toContain('vec3 viewDir = normalize(vViewPosition);');
      expect(shader.fragmentShader).toContain('pow(clamp(abs(dot(facet, halfA)), 0.0, 1.0), 32.0)');
      expect(shader.fragmentShader).toContain('clamp(0.44 * max(flashA, flashB), 0.0, 0.44)');
      expectNoHexLiteral(shader);
      return [
        vi.spyOn(mesh.geometry, 'dispose'), vi.spyOn(material, 'dispose'),
        vi.spyOn(mesh.geometry.getAttribute('aFacetDir') as InstancedBufferAttribute, 'dispose'),
        vi.spyOn(mesh.instanceMatrix, 'dispose'), vi.spyOn(mesh.instanceColor!, 'dispose'),
      ];
    });
    const disposeInner = vi.spyOn(inner.material, 'dispose');
    const disposeSharedGeometry = vi.spyOn(outer.geometry, 'dispose');
    provider.dispose();
    expect(inner.parent).toBeNull();
    expect(disposeInner).toHaveBeenCalledOnce();
    expect(disposeSharedGeometry).not.toHaveBeenCalled();
    lease.release();
    expect(disposeInner).toHaveBeenCalledOnce();
    for (const dispose of disposed) expect(dispose).toHaveBeenCalledOnce();
    expect(disposeSharedGeometry).toHaveBeenCalledOnce();
  } finally {
    lease.release();
    prepared.release();
    provider.dispose();
  }
});

it('Pass 27 keeps all ten locked recipe objects unchanged', () => {
  const recipes = JSON.parse(
    readFileSync('src/data/fixtures/real-assets-v1/lichera_design_recipes.json', 'utf8'),
  ).designs as Record<string, unknown>;
  const pins = {
    'lichera-black-forest': '610c9554c0596773d8905d3f3072c75905644c077c1097efe346e29fb039b070',
    'lichera-mystic-veil': '07c7a46cd9ef1ce11e7d9f46556659604c8847cff59c1fd04c683a707d0ae9fc',
    'lichera-mystic-smoke': '504e31e4425f3f776ae9fe61d0e4454c3df4c75954726239e7601aabafa19329',
    'lichera-dark-galaxy': 'f1275060a9bbbbe05eccbcbbc89d3d1bb4b67b811937e9e254ae887105b1b8ea',
    'lichera-golden-flower': '8396bf4063c12d890a197dcf054ff27d709f9ae48d33558e57c20380597b52b8',
    'lichera-golden-crystal': '5b45473e125ade998e78fce436f14d97b31508710c84f64fdf5e5915e5d9a435',
    'lichera-violet-allure': '36c8486bafb5c5cd93fb10656b096f58e23032aa75e1991c6c7060bb114836cf',
    'lichera-frozen': '9251c09af28cfb94065a03bbe49375d33c0a6f16166771762184c5925dfdb3d8',
    'lichera-broken-crystal': '0501bfc49990801ab9d5724d4824bf91c880e8ad2efa781aec6dd0ada40a9ae0',
    'lichera-dreamy-cloud': '74abf4c60c2a0c5099052e993ce16d59a17aa44032dd0439d359f6b0019631bc',
  } as const;
  for (const [colorId, digest] of Object.entries(pins)) {
    expect(createHash('sha256').update(new TextEncoder().encode(JSON.stringify(recipes[colorId])))
      .digest('hex')).toBe(digest);
  }
  for (const colorId of wave3Designs) expect(recipes[colorId]).toBeDefined();
});


it('Pass 14 normalizes view vectors and clamps every pow/glint for zoom-out safety', () => {
  const source = readFileSync('src/scene/licheraHybrid.ts', 'utf8');
  expect(source).not.toMatch(/dot\(\s*vViewDir\s*,/);
  expect(source).not.toMatch(/dot\(\s*-?vViewPosition/);
  expect(source).not.toMatch(/pow\(\s*abs\(\s*dot\(\s*vViewDir/);
  expect(source).not.toMatch(/pow\((?!clamp)/);
  expect(source).toContain('vec3 viewDir = normalize(vViewDir);');
  expect(source).toContain('pow(clamp(abs(dot(safeViewDir, safeNormal)), 0.0, 1.0), 10.0)');
  expect(source).toContain('float foilGlint = clamp(0.30 * foilSparkle, 0.0, 0.55);');
  expect(source).toContain('pow(clamp(1.0 - abs(dot(normalize(normal), normalize(geometryViewDir))), 0.0, 1.0), 2.4)');
  expect(source).toContain('pow(clamp(1.0 - inlayFacing, 0.0, 1.0), 2.0)');
  expect(source).toContain('pow(clamp(swirlColor, 0.0, 1.0), vec3(1.18))');
  expect(source).toContain('gl_FragColor.a = clamp(gl_FragColor.a, 0.0, 1.0);');
  expect(source).toContain('texture.minFilter = LinearMipmapLinearFilter;');
  expect(source).toContain('texture.magFilter = LinearFilter;');
  expect(source).toContain('texture.generateMipmaps = true;');
});

it('Pass 27 hooks wide-W Jasmine Pass A/B/interior and preserves Golden Flower shell', async () => {
  const { provider } = setup();
  const productId = 'charm-lichera-letter-w';
  const prepared = await provider.prepare([
    { productId, colorId: 'lichera-jasmine-lumire' },
    { productId, colorId: 'lichera-golden-flower' },
  ]);
  const uniformNames = (source: string) => [...source.matchAll(
    /uniform\s+(?:lowp |mediump |highp )?(?:float|int|bool|vec[234]|mat[234]|sampler2D|samplerCube)\s+([^;]+);/g,
  )].flatMap(match => match[1].split(',')
    .map(decl => decl.trim().split(/\s+/).pop() ?? '')
    .filter(Boolean));
  const compileHook = (material: Material, template: 'physical' | 'basic') => {
    const source = ShaderLib[template];
    const shader = {
      vertexShader: source.vertexShader,
      fragmentShader: source.fragmentShader,
      uniforms: { ...source.uniforms } as Record<string, { value: unknown }>,
    };
    material.onBeforeCompile(shader as Parameters<Material['onBeforeCompile']>[0], undefined as never);
    const declaredUniforms = new Set([
      ...uniformNames(shader.vertexShader), ...uniformNames(shader.fragmentShader),
    ]);
    for (const name of declaredUniforms) {
      const uniform = shader.uniforms[name];
      expect(uniform, `declared uniform ${name} registered`).toBeDefined();
      expect(uniform?.value, `declared uniform ${name} defined`).not.toBeUndefined();
    }
    const customUniforms = Object.keys(shader.uniforms).filter(name => name.startsWith('resin'));
    expect(customUniforms.length).toBeGreaterThan(0);
    for (const name of customUniforms) {
      expect(declaredUniforms.has(name), `custom uniform ${name} declared`).toBe(true);
    }
    return shader;
  };
  const assertVarying = (shader: { vertexShader: string; fragmentShader: string }, name: string) => {
    expect(shader.vertexShader.match(new RegExp(`varying vec3 ${name};`, 'g')) ?? []).toHaveLength(1);
    expect(shader.fragmentShader.match(new RegExp(`varying vec3 ${name};`, 'g')) ?? []).toHaveLength(1);
  };
  try {
    const jasmine = provider.acquire(productId, 'lichera-jasmine-lumire');
    try {
      const shell = jasmine.object.getObjectByName('letter_front_shell') as ResinMesh;
      const passA = jasmine.object.getObjectByName('letter_front_shell_solid') as Mesh<BufferGeometry, MeshPhysicalMaterial>;
      const mid = jasmine.object.getObjectByName('letter_mid') as Mesh<BufferGeometry, MeshBasicMaterial>;
      expect(shell.visible).toBe(true);
      expect(shell.renderOrder).toBe(3);
      expect(shell.material).toMatchObject({ transparent: true, depthWrite: false, side: FrontSide,
        opacity: .04, roughness: .03, clearcoat: 1, clearcoatRoughness: .015, ior: 1.54 });
      expect(passA).toBeInstanceOf(Mesh);
      expect(passA.visible).toBe(true);
      expect(passA.renderOrder).toBe(1);
      expect(passA.parent).toBe(shell.parent);
      expect(passA.geometry).toBe(shell.geometry);
      expect(passA.material).toMatchObject({ transparent: false, depthWrite: true, side: FrontSide,
        opacity: 1, roughness: .08, clearcoat: 1, clearcoatRoughness: .02, ior: 1.54,
        envMapIntensity: 1.4, metalness: 0 });
      expect(passA.material.emissive.getHexString()).toBe('000000');
      expect(passA.material.map).toBe(shell.material.map);
      expect(passA.material.map).toMatchObject({ flipY: false, colorSpace: SRGBColorSpace });
      const passAShader = compileHook(passA.material, 'physical');
      expect(passAShader.uniforms.resinShellMetalnessMap.value).toMatchObject({
        flipY: false, colorSpace: NoColorSpace,
      });
      expect(passAShader.vertexShader).toContain('vLocalPos = position;');
      expect(passAShader.vertexShader).toContain('vLocalNormal = normal;');
      for (const name of ['vLocalPos', 'vLocalNormal']) assertVarying(passAShader, name);
      expect(passAShader.fragmentShader).not.toContain('#include <map_fragment>');
      expect(passAShader.fragmentShader).toContain(`#include <map_pars_fragment>\n#ifdef USE_MAP
float resinMilkyTap(vec2 uv) {`);
      expect(passAShader.fragmentShader).toContain(
        'float faceWeight = smoothstep(0.35, 0.72, abs(vLocalNormal.z));',
      );
      expect(passAShader.fragmentShader).toContain(
        'float frontMilkyMask = resinMilkyMask(sampleUv, 0.014);',
      );
      expect(passAShader.fragmentShader).toContain(
        'float sideMilkyMask = resinSideMilkyMask(sampleUv);',
      );
      expect(passAShader.fragmentShader).toContain(
        'float effectiveMilkyMask = mix(sideMilkyMask, frontMilkyMask, faceWeight);',
      );
      expect(passAShader.fragmentShader).toContain('if (effectiveMilkyMask < 0.52) discard;');
      expect(passAShader.fragmentShader).toContain(
        'resinGoldWeight = smoothstep(0.24, 0.58, goldMetal) * smoothstep(0.15, 0.50, goldAlpha);',
      );
      expect(passAShader.fragmentShader).toContain('resinGoldWeight *= faceWeight;');
      expect(passAShader.fragmentShader).toContain('ivory = mix(ivory, resinMarbleMid, sideWeight);');
      expect(passAShader.fragmentShader).not.toContain('steepSide');
      expect(passAShader.fragmentShader).not.toContain('cutMilky');
      expect(passAShader.fragmentShader).toContain(
        'diffuseColor.rgb = mix(ivory, goldFoil, resinGoldWeight);',
      );
      expect(passAShader.fragmentShader).toContain('diffuseColor.a = 1.0;');
      expect(passAShader.fragmentShader).toContain(
        'roughnessFactor = mix(roughnessFactor, 0.20, resinGoldWeight);',
      );
      expect(passAShader.fragmentShader).toContain(
        'metalnessFactor = mix(metalnessFactor, 0.92, resinGoldWeight);',
      );
      expect(passAShader.fragmentShader).toContain(
        'float goldGlint = pow(clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 10.0);',
      );
      expect(passAShader.fragmentShader).toContain(
        'outgoingLight += resinFoilGlint * (clamp(0.30 * goldGlint, 0.0, 0.45) * resinGoldWeight);',
      );
      expect(passAShader.fragmentShader).toContain('resinFoilRamp(goldLuma)');
      for (const name of [
        'resinMarbleShadow', 'resinMarbleMid', 'resinMarbleLight',
        'resinFoilShadow', 'resinFoilAmber', 'resinFoilGold', 'resinFoilGlint',
      ]) {
        expect(passAShader.uniforms[name].value).toBeInstanceOf(Color);
      }
      expect((passAShader.uniforms.resinMarbleShadow.value as Color).getHexString()).toBe('c7beb0');
      expect((passAShader.uniforms.resinMarbleMid.value as Color).getHexString()).toBe('ddd5c6');
      expect((passAShader.uniforms.resinMarbleLight.value as Color).getHexString()).toBe('eae4d7');
      expect((passAShader.uniforms.resinFoilShadow.value as Color).getHexString()).toBe('6e3e05');
      expect((passAShader.uniforms.resinFoilAmber.value as Color).getHexString()).toBe('e09f10');
      expect((passAShader.uniforms.resinFoilGold.value as Color).getHexString()).toBe('ffe060');
      expect((passAShader.uniforms.resinFoilGlint.value as Color).getHexString()).toBe('ffe060');
      expect(passAShader.uniforms.resinShellMetalnessMap.value).toBe(shell.material.metalnessMap);

      const passBShader = compileHook(shell.material, 'physical');
      expect(passBShader.vertexShader).toContain('vLocalPos = position;');
      expect(passBShader.vertexShader).toContain('vLocalNormal = normal;');
      for (const name of ['vLocalPos', 'vLocalNormal']) assertVarying(passBShader, name);
      expect(passBShader.fragmentShader).not.toContain('#include <map_fragment>');
      expect(passBShader.fragmentShader).toContain(`#include <map_pars_fragment>\n#ifdef USE_MAP
float resinMilkyTap(vec2 uv) {`);
      expect(passBShader.fragmentShader).toContain(
        'float faceWeight = smoothstep(0.35, 0.72, abs(vLocalNormal.z));',
      );
      expect(passBShader.fragmentShader).toContain(
        'float frontMilkyMask = resinMilkyMask(sampleUv, 0.014);',
      );
      expect(passBShader.fragmentShader).toContain(
        'float sideMilkyMask = resinSideMilkyMask(sampleUv);',
      );
      expect(passBShader.fragmentShader).toContain(
        'float effectiveMilkyMask = mix(sideMilkyMask, frontMilkyMask, faceWeight);',
      );
      expect(passBShader.fragmentShader).toContain('if (effectiveMilkyMask >= 0.52) discard;');
      expect(passBShader.fragmentShader).not.toContain('steepSide');
      expect(passBShader.fragmentShader).not.toContain('cutMilky');
      expect(passBShader.fragmentShader).toContain(
        'float goldOuterMask = smoothstep(0.32, 0.65, centerMetal) * smoothstep(0.20, 0.55, centerAlpha);',
      );
      expect(passBShader.fragmentShader).toContain('goldOuterMask *= faceWeight;');
      expect(passBShader.fragmentShader).toContain('featherAlpha *= faceWeight;');
      expect(passBShader.fragmentShader).toContain('float goldFaceAlpha = mix(0.92, 0.96, goldOuterMask);');
      expect(passBShader.fragmentShader).toContain('float faceGoldAlpha = mix(0.55, goldFaceAlpha, faceWeight);');
      expect(passBShader.fragmentShader).toContain(
        'float featherAlpha = smoothstep(0.14, 0.52, rawMilky) * 0.82;',
      );
      expect(passBShader.fragmentShader).toContain(
        'vec3 baseColor = mix(resinEdge, resinSideWallBase, sideWeight);',
      );
      expect(passBShader.fragmentShader).toContain(
        'float baseAlpha = mix(opacity, resinSideWallOpacity, sideWeight);',
      );
      expect(passBShader.fragmentShader).toContain('diffuseColor.rgb = mix(bridgeColor, outerGold, goldOuterMask);');
      expect(passBShader.fragmentShader).toContain(
        'diffuseColor.a = mix(bridgeAlpha, max(bridgeAlpha, faceGoldAlpha), goldOuterMask);',
      );
      expect(passBShader.fragmentShader).toContain(
        'gl_FragColor.a = max(gl_FragColor.a, clamp(specLum * 0.95, 0.0, 0.50));',
      );
      for (const name of [
        'resinFoilShadow', 'resinFoilAmber', 'resinFoilGold', 'resinFoilGlint',
        'resinMarbleShadow', 'resinMarbleMid', 'resinMarbleLight',
        'resinSideWallBase', 'resinEdge',
      ]) expect(passBShader.uniforms[name].value).toBeInstanceOf(Color);
      expect((passBShader.uniforms.resinFoilShadow.value as Color).getHexString()).toBe('6e3e05');
      expect((passBShader.uniforms.resinFoilAmber.value as Color).getHexString()).toBe('e09f10');
      expect((passBShader.uniforms.resinFoilGold.value as Color).getHexString()).toBe('ffe060');
      expect((passBShader.uniforms.resinFoilGlint.value as Color).getHexString()).toBe('ffe060');
      expect((passBShader.uniforms.resinMarbleShadow.value as Color).getHexString()).toBe('c7beb0');
      expect((passBShader.uniforms.resinMarbleMid.value as Color).getHexString()).toBe('ddd5c6');
      expect((passBShader.uniforms.resinMarbleLight.value as Color).getHexString()).toBe('eae4d7');
      expect((passBShader.uniforms.resinSideWallBase.value as Color).getHexString()).toBe('f5efe2');
      expect((passBShader.uniforms.resinEdge.value as Color).getHexString()).toBe('f5efe2');
      expect(passBShader.uniforms.resinSideWallOpacity.value).toBe(.17);
      expect(passBShader.uniforms.resinSideWallFresnelBoost.value).toBe(.46);
      expect(passBShader.uniforms.resinShellMetalnessMap.value).toBe(shell.material.metalnessMap);

      expect(mid.renderOrder).toBe(2);
      expect(mid.material).toMatchObject({ transparent: true, depthWrite: false, side: DoubleSide, opacity: .96 });
      expect(mid.material.map).toMatchObject({ flipY: false, colorSpace: SRGBColorSpace });
      const midShader = compileHook(mid.material, 'basic');
      expect(midShader.uniforms.resinMetalnessMap.value).toMatchObject({
        flipY: false, colorSpace: NoColorSpace,
      });
      expect(midShader.vertexShader).toContain('resinInlayNormal = normalMatrix * normal;');
      expect(midShader.vertexShader).toContain('vLocalPos = position;');
      expect(midShader.vertexShader).toContain('vViewPosition = -mvPosition.xyz;');
      for (const name of ['vLocalPos', 'resinInlayNormal', 'vViewPosition']) assertVarying(midShader, name);
      expect(midShader.fragmentShader).not.toContain('#include <map_fragment>');
      expect(midShader.fragmentShader).toContain('vec4 inlaySample = vec4(1.0);');
      expect(midShader.fragmentShader).toContain('vec3 viewDir = normalize(vViewPosition);');
      for (const name of [
        'resinFoilShadow', 'resinFoilAmber', 'resinFoilGold', 'resinFoilGlint',
        'resinFloralColor', 'resinFloralHighlight',
      ]) expect(midShader.uniforms[name].value).toBeInstanceOf(Color);
      expect(midShader.uniforms.resinInlayOpacityLow.value).toBe(.96);
      expect(midShader.uniforms.resinInlayOpacityHigh.value).toBe(.96);
      expect(midShader.uniforms.resinMetalnessMap.value).toBe(shell.material.metalnessMap);
      expect(midShader.fragmentShader).toContain('0.46 * planeFade');
      expect(midShader.fragmentShader).toContain('clamp(sampleUv.y, 0.002, 0.998)');
      expect(midShader.fragmentShader).toContain('smoothstep(0.25, 0.55, texAlpha)');
      expect(jasmine.object.getObjectByName('letter_mid_depth_1')).toBeUndefined();
      expect(jasmine.object.getObjectByName('letter_mid_depth_2')).toBeUndefined();
      for (const shader of [passAShader, passBShader]) {
        expect(shader.fragmentShader).not.toContain('resinBoundsMin');
        expect(shader.fragmentShader).not.toContain('sideSplitCoord');
        expect(shader.fragmentShader).toContain('0.22 * resinMilkyTap(uv)');
        expect(shader.fragmentShader).toContain('tap < 6');
        expect(shader.fragmentShader).toContain('vec2(cos(angle), sin(angle)) * 0.018');
        expect(shader.fragmentShader).toContain('vec2(cos(rotated), sin(rotated)) * 0.038');
        expect(shader.fragmentShader).toContain('angle + 0.5235987756');
        expect(shader.fragmentShader).toContain('0.08 * resinMilkyTap(uv + inner) + 0.05 * resinMilkyTap(uv + outer)');
        expect(shader.fragmentShader).toContain('float seamX = 0.0040 + 0.72 * vLocalPos.y;');
        expect(shader.fragmentShader).toContain('float seamDist = vLocalPos.x - seamX;');
        expect(shader.fragmentShader).toContain('sideMilkyMask *= 1.0 - smoothstep(-0.0025, 0.0055, seamDist);');
        expect(shader.fragmentShader).toContain('abs(mod(abs(sampleUv.x), 2.0) - 1.0)');
        expect(shader.fragmentShader).toContain('texture2D(map, uvFold)');
      }
      for (const texture of [passA.material.map, shell.material.map, shell.material.metalnessMap, mid.material.map]) {
        expect(texture).toMatchObject({ wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, flipY: false });
      }
      assertGoldLeafVolume(jasmine.object, mid, true);
      for (const mesh of [shell, mid]) {
        const uv = mesh.geometry.getAttribute('uv');
        const position = mesh.geometry.getAttribute('position');
        expect(Math.max(...Array.from({ length: uv.count }, (_, index) => uv.getX(index)))).toBeGreaterThan(1);
        expect(uv.count).toBe(position.count);
        const step = Math.max(1, Math.floor(uv.count / 41));
        for (let i = 0; i < uv.count; i += step) {
          expect(uv.getX(i)).toBeCloseTo(.5 + position.getX(i) / .05, 5);
          expect(uv.getY(i)).toBeCloseTo(.5 - position.getY(i) / .05, 5);
        }
      }
    } finally {
      jasmine.release();
    }

    const golden = provider.acquire(productId, 'lichera-golden-flower');
    try {
      const shell = golden.object.getObjectByName('letter_front_shell') as ResinMesh;
      const mid = golden.object.getObjectByName('letter_mid') as Mesh<BufferGeometry, MeshBasicMaterial>;
      expect(shell.visible).toBe(true);
      expect(shell.renderOrder).toBe(3);
      expect(shell.material).toMatchObject({ transparent: true, depthWrite: false, side: FrontSide,
        opacity: .14, roughness: .03, clearcoat: 1, clearcoatRoughness: .015, ior: 1.54 });
      expect(shell.material.color.getHexString()).toBe('e8bd5b');
      expect(shell.material.map).toMatchObject({ flipY: false, colorSpace: SRGBColorSpace });
      expect(shell.material.metalnessMap).toMatchObject({ flipY: false, colorSpace: NoColorSpace });
      const shellShader = compileHook(shell.material, 'physical');
      expect(shellShader.vertexShader).toContain('vLocalPos = position;');
      expect(shellShader.vertexShader).toContain('vLocalNormal = normal;');
      for (const name of ['vLocalPos', 'vLocalNormal']) assertVarying(shellShader, name);
      expect(shellShader.fragmentShader).not.toContain('#include <map_fragment>');
      expect(shellShader.fragmentShader).toContain('float faceWeight = smoothstep(0.25, 0.60, abs(vLocalNormal.z));');
      expect(shellShader.fragmentShader).toContain('outgoingLight += resinCrystalGlow * (0.12 * faceWeight);');
      expect(shellShader.fragmentShader).toContain('outgoingLight += resinCrystalSideGlow * (0.22 * sideWeight);');
      expect(shellShader.fragmentShader.indexOf('outgoingLight += resinCrystalGlow'))
        .toBeLessThan(shellShader.fragmentShader.indexOf('#include <opaque_fragment>'));
      expect(shellShader.fragmentShader.indexOf('#include <metalnessmap_fragment>'))
        .toBeLessThan(shellShader.fragmentShader.indexOf(
          'metalnessFactor *= mix(resinSideWallMetalnessScale, 1.0, faceWeight);',
        ));
      for (const name of [
        'resinGoldBase', 'resinGoldHighlight', 'resinCrystalGlow', 'resinCrystalSideGlow',
        'resinSideWallBase', 'resinEdge',
      ]) expect(shellShader.uniforms[name].value).toBeInstanceOf(Color);
      expect((shellShader.uniforms.resinCrystalGlow.value as Color).getHexString()).toBe('d9a234');
      expect((shellShader.uniforms.resinCrystalSideGlow.value as Color).getHexString()).toBe('dfaa3d');
      expect((shellShader.uniforms.resinSideWallBase.value as Color).getHexString()).toBe('ffe094');
      expect((shellShader.uniforms.resinEdge.value as Color).getHexString()).toBe('ffe094');
      expect(shellShader.uniforms.resinSideWallOpacity.value).toBe(.34);
      expect(shellShader.uniforms.resinSideWallFresnelBoost.value).toBe(.54);
      expect(shellShader.uniforms.resinShellMetalnessMap.value).toBe(shell.material.metalnessMap);
      expect(mid.material.opacity).toBe(.96);
      expect(mid.material.map).toMatchObject({ flipY: false, colorSpace: SRGBColorSpace });
      const midShader = compileHook(mid.material, 'basic');
      expect(midShader.uniforms.resinMetalnessMap.value).toMatchObject({
        flipY: false, colorSpace: NoColorSpace,
      });
      expect(midShader.fragmentShader).toContain('float floralMask = smoothstep(0.53, 0.65, fbmVal);');
      expect(midShader.fragmentShader).toContain('float goldDustMask = smoothstep(0.28, 0.46, fbmGold);');
      for (const name of [
        'resinFloralColor', 'resinFloralHighlight', 'resinFoilShadow', 'resinFoilAmber',
        'resinFoilGold', 'resinFoilGlint',
      ]) expect(midShader.uniforms[name].value).toBeInstanceOf(Color);
    } finally {
      golden.release();
    }
  } finally {
    prepared.release();
    provider.dispose();
  }
});

it('renders 286 letter/design pairs on shared meshes with ordered, disposable layers', async () => {
  const verify = { count: 0 };
  const read = vi.fn(readMedia);
  const provider = createAssetProvider(catalog, '/subdirectory/', read);
  try {
    for (const product of catalog.products.filter(product => product.series)) {
      const prepared = await provider.prepare(product.allowedColors.map(({ colorId }) => ({ productId: product.id, colorId })));
      let shellGeometry: BufferGeometry | undefined;
      let disposeShell: ReturnType<typeof vi.fn> | undefined;
      const inclusionGeometrySpies = new Map<BufferGeometry, ReturnType<typeof vi.spyOn>>();
      for (const { colorId } of product.allowedColors) {
        const lease = provider.acquire(product.id, colorId);
        const disposeSpies: ReturnType<typeof vi.fn>[] = [];
        const sliceGeometrySpies: ReturnType<typeof vi.fn>[] = [];
        const wave3GeometrySpies: ReturnType<typeof vi.fn>[] = [];
        const cottonGeometrySpies = new Map<BufferGeometry, ReturnType<typeof vi.spyOn>>();
        try {
          const shell = lease.object.getObjectByName('letter_front_shell') as ResinMesh;
          const solid = lease.object.getObjectByName('letter_front_shell_solid') as ResinMesh | undefined;
          const innerGlass = lease.object.getObjectByName('letter_inner_glass') as ResinMesh | undefined;
          if (colorId === 'lichera-golden-crystal') {
            expect(innerGlass).toBeInstanceOf(Mesh);
            expect(innerGlass!.geometry).toBe(shell.geometry);
            expect(innerGlass!.renderOrder).toBe(1);
            expect(innerGlass!.material).toMatchObject({ side: BackSide, transparent: true, depthWrite: false });
          } else {
            expect(innerGlass).toBeUndefined();
          }
          const back = lease.object.getObjectByName('letter_back') as ResinMesh;
          const mid = lease.object.getObjectByName('letter_mid') as ResinMesh;
          expect(shell.geometry).toBe(shellGeometry ?? shell.geometry);
          if (colorId === 'lichera-dreamy-cloud') {
            const rear = lease.object.getObjectByName('letter_rear_volume') as Mesh<BufferGeometry, MeshPhysicalMaterial>;
            expect(rear).toBeInstanceOf(Mesh);
            expect(rear.geometry).toBe(shell.geometry);
            expect(rear.parent).toBe(shell.parent);
            expect(rear.renderOrder).toBe(1);
            expect(rear.material).not.toBe(shell.material);
            expect(rear.material).toMatchObject({ side: BackSide, transparent: true, depthWrite: false, opacity: .86 });
            expect(rear.material.color.getHexString()).toBe('00455e');
          } else {
            expect(lease.object.getObjectByName('letter_rear_volume')).toBeUndefined();
          }
          if (colorId === 'lichera-jasmine-lumire') {
            expect(solid).toBeInstanceOf(Mesh);
            expect(solid!.geometry).toBe(shell.geometry);
            expect(solid!.parent).toBe(shell.parent);
            expect(solid!.position.toArray()).toEqual(shell.position.toArray());
            expect(solid!.quaternion.toArray()).toEqual(shell.quaternion.toArray());
            expect(solid!.scale.toArray()).toEqual(shell.scale.toArray());
            expect(solid!.visible).toBe(true);
            expect(solid!.renderOrder).toBe(1);
            expect(solid!.material).toMatchObject({ side: FrontSide, roughness: .08, clearcoat: 1,
              clearcoatRoughness: .02, ior: 1.54, envMapIntensity: 1.4, transparent: false,
              depthWrite: true, opacity: 1, metalness: 0 });
            expect(solid!.material.color.getHexString()).toBe('ddd5c6');
            expect(solid!.material.emissive.getHexString()).toBe('000000');
            expect(solid!.material.map).toBe(shell.material.map);
            expect(solid!.material.map).toMatchObject({ flipY: false, colorSpace: SRGBColorSpace });
            expect(shell.visible).toBe(true);
          } else {
            expect(solid).toBeUndefined();
          }
          if (!shellGeometry) {
            shellGeometry = shell.geometry;
            disposeShell = vi.spyOn(shellGeometry, 'dispose');
            for (const mesh of [shell, mid]) {
              const position = mesh.geometry.getAttribute('position');
              const uv = mesh.geometry.getAttribute('uv');
              expect(uv.count).toBe(position.count);
              for (let i = 0; i < uv.count; i++) {
                expect(uv.getX(i)).toBeCloseTo(.5 + position.getX(i) / .05, 5);
                expect(uv.getY(i)).toBeCloseTo(.5 - position.getY(i) / .05, 5);
              }
            }
          }
          const suspendedInlay = colorId === 'lichera-golden-flower' || colorId === 'lichera-jasmine-lumire'
            || colorId === 'lichera-golden-crystal';
          const wave2 = suspendedInlay || colorId === 'lichera-dark-galaxy';
          const opaque = colorId === 'lichera-black-forest' || colorId === 'lichera-dark-galaxy';
          const wave3 = wave3Designs.includes(colorId as (typeof wave3Designs)[number]);
          const wave3BackVisible = wave3 && colorId !== 'lichera-dreamy-cloud';
          const wrapped = opaque || colorId === 'lichera-mystic-veil' || colorId === 'lichera-mystic-smoke'
            || suspendedInlay || wave3;
          expect(shell.renderOrder).toBe(colorId === 'lichera-dreamy-cloud' ? 4 : 3);
          expect(shell.visible).toBe(true);
          expect(shell.material).toMatchObject({ side: FrontSide, clearcoat: 1,
            clearcoatRoughness: colorId === 'lichera-golden-crystal' ? .012
              : ['lichera-mystic-smoke', 'lichera-mystic-veil', 'lichera-golden-flower',
              'lichera-jasmine-lumire', 'lichera-dark-galaxy',
              ...wave3Designs].includes(colorId) ? .015 : .02,
            ior: 1.54, transparent: !opaque, depthWrite: opaque });
          if (wrapped) {
            expect(back.visible).toBe(wave3BackVisible);
            const suspendedSmoke = colorId === 'lichera-mystic-smoke' || colorId === 'lichera-mystic-veil';
            expect(mid.visible).toBe(suspendedSmoke || suspendedInlay);
            if (colorId === 'lichera-mystic-smoke') {
              expect(mid.material).toBeInstanceOf(MeshBasicMaterial);
              expect(mid.material.map).not.toBeNull();
              expect(mid.material).toMatchObject({ opacity: .92, transparent: true, depthWrite: false, side: DoubleSide });
              const midMaterial = mid.material as unknown as MeshBasicMaterial;
              const midShader = { ...ShaderLib.basic, uniforms: {} as Record<string, { value: unknown }> };
              midMaterial.onBeforeCompile(
                midShader as Parameters<Material["onBeforeCompile"]>[0], undefined as never,
              );
              const uniform = (name: string) => (midShader.uniforms[name].value as { getHexString(): string }).getHexString();
              expect(uniform('resinSwirlBlue')).toBe('45b3e6');
              expect(uniform('resinSwirlPeach')).toBe('f29a8b');
              expect(midShader.fragmentShader).toContain('clamp(mix(vec3(swirlLuma), swirlColor, 1.65), 0.0, 1.0)');
              expect(midShader.fragmentShader).toContain('swirlColor = pow(clamp(swirlColor, 0.0, 1.0), vec3(1.18));');
              expect(midShader.fragmentShader).toContain('clamp((swirlColor - 0.5) * 1.38 + 0.5, 0.0, 1.0)');
              expect(midShader.fragmentShader).toContain('vec3 swirlPastel = mix(resinSwirlPeach, resinSwirlBlue, swirlCool);');
              expect(midShader.fragmentShader).toContain('diffuseColor.rgb = swirlColor * 0.94;');
              expect(midShader.fragmentShader).not.toContain('totalEmissiveRadiance');
              expect(midShader.fragmentShader).not.toContain('resinPigmentTint');
              for (const [index, z] of [-0.0015, 0.0015].entries()) {
                const slice = lease.object.getObjectByName(`letter_mid_depth_${index + 1}`) as Mesh<BufferGeometry, MeshBasicMaterial>;
                expect(slice).toBeInstanceOf(Mesh);
                expect(slice.geometry).toBe(mid.geometry);
                expect(slice.position.z - mid.position.z).toBeCloseTo(z, 10);
                expect(slice.material).not.toBe(midMaterial);
                expect(slice.material).toBeInstanceOf(MeshBasicMaterial);
                expect(slice.material).toMatchObject({ opacity: .35, transparent: true, depthWrite: false, side: DoubleSide });
                expect(slice.material.map).toBe(mid.material.map);
                expect(slice.renderOrder).toBe(mid.renderOrder);
              }
            } else if (colorId === 'lichera-mystic-veil') {
              expect(mid.material).toBeInstanceOf(MeshBasicMaterial);
              expect(mid.material.map).not.toBeNull();
              expect(mid.material).toMatchObject({ opacity: .96, transparent: true, depthWrite: false, side: DoubleSide });
              const midMaterial = mid.material as unknown as MeshBasicMaterial;
              const midShader = compileMaterialHook(midMaterial, 'basic');
              expect(uniformColor(midShader, 'resinVeilCharcoal')).toBe('111b22');
              expect(uniformColor(midShader, 'resinVeilSlate')).toBe('263844');
              expect(uniformColor(midShader, 'resinVeilHaze')).toBe('637c8a');
              expect(uniformColor(midShader, 'resinVeilMist')).toBe('a8becb');
              expect(uniformColor(midShader, 'resinVeilFrost')).toBe('dce9f0');
              expect(uniformColor(midShader, 'resinVeilWhite')).toBe('f6fafd');
              expect(midShader.uniforms.resinVeilOpacityLow.value).toBe(.32);
              expect(midShader.uniforms.resinVeilOpacityHigh.value).toBe(.96);
              expect(midShader.fragmentShader).toContain(
                'float s = smoothstep(0.06, 0.90, pow(clamp(density, 0.0, 1.0), 0.86));',
              );
              expect(midShader.fragmentShader).toContain('mix(resinVeilCharcoal, resinVeilSlate, smoothstep(0.0, 0.28, s))');
              expect(midShader.fragmentShader).toContain('mix(color, resinVeilMist, smoothstep(0.45, 0.62, s))');
              expect(midShader.fragmentShader).toContain('mix(color, resinVeilWhite, smoothstep(0.85, 1.0, s))');
              expect(midShader.fragmentShader).toContain('diffuseColor.rgb = resinVeilRamp(s);');
              expect(midShader.fragmentShader).toContain(
                'diffuseColor.a = mix(resinVeilOpacityLow, resinVeilOpacityHigh, s);',
              );
              expectNoHexLiteral(midShader);
              expect(midShader.fragmentShader).not.toContain('totalEmissiveRadiance');
              expect(midShader.fragmentShader).not.toContain('resinSwirlBlue');
              const depths = [
                [0.0022, .06, -.05],
                [-0.0022, -.05, .06],
              ] as const;
              const sliceGeometries = new Set<BufferGeometry>();
              for (const [index, [z, du, dv]] of depths.entries()) {
                const slice = lease.object.getObjectByName(`letter_mid_depth_${index + 1}`) as Mesh<BufferGeometry, MeshBasicMaterial>;
                expect(slice).toBeInstanceOf(Mesh);
                expect(slice.geometry).not.toBe(mid.geometry);
                expect(sliceGeometries.has(slice.geometry)).toBe(false);
                sliceGeometries.add(slice.geometry);
                sliceGeometrySpies.push(vi.spyOn(slice.geometry, 'dispose'));
                expect(slice.position.z - mid.position.z).toBeCloseTo(z, 10);
                expect(slice.scale.x).toBeCloseTo(.97, 10);
                expect(slice.scale.y).toBeCloseTo(.97, 10);
                const uv = slice.geometry.getAttribute('uv');
                const baseUv = mid.geometry.getAttribute('uv');
                expect(uv.count).toBe(baseUv.count);
                const step = Math.max(1, Math.floor(uv.count / 17));
                for (let i = 0; i < uv.count; i += step) {
                  expect(uv.getX(i)).toBeCloseTo(baseUv.getX(i) + du, 5);
                  expect(uv.getY(i)).toBeCloseTo(baseUv.getY(i) + dv, 5);
                }
                expect(slice.material).not.toBe(midMaterial);
                expect(slice.material).toBeInstanceOf(MeshBasicMaterial);
                expect(slice.material).toMatchObject({ opacity: .34, transparent: true, depthWrite: false, side: DoubleSide });
                expect(slice.material.map).toBe(mid.material.map);
                expect(slice.renderOrder).toBe(mid.renderOrder);
                const sliceShader = { ...ShaderLib.basic, uniforms: {} as Record<string, { value: unknown }> };
                slice.material.onBeforeCompile(
                  sliceShader as Parameters<Material["onBeforeCompile"]>[0], undefined as never,
                );
                expect(sliceShader.uniforms.resinVeilOpacityLow.value).toBe(.10);
                expect(sliceShader.uniforms.resinVeilOpacityHigh.value).toBe(.34);
              }
            } else if (suspendedInlay) {
              expect(mid.material).toBeInstanceOf(MeshBasicMaterial);
              expect(mid.material.map).not.toBeNull();
              expect(mid.material.map).toBe(shell.material.map);
              const midMaterial = mid.material as unknown as MeshBasicMaterial;
              const inlayShader = { ...ShaderLib.basic, uniforms: {} as Record<string, { value: unknown }> };
              midMaterial.onBeforeCompile(
                inlayShader as Parameters<Material["onBeforeCompile"]>[0], undefined as never,
              );
              expect(inlayShader.vertexShader).toContain('varying vec3 resinInlayNormal;');
              expect(inlayShader.vertexShader).toContain(colorId !== 'lichera-golden-flower'
                ? 'varying vec3 vViewPosition;' : 'varying vec3 vViewDir;');
              expect(inlayShader.vertexShader).toContain('varying vec3 vLocalPos;');
              expect(inlayShader.vertexShader).toContain('resinInlayNormal = normalMatrix * normal;');
              expect(inlayShader.vertexShader).toContain('vLocalPos = position;');
              expect(inlayShader.vertexShader).toContain(colorId !== 'lichera-golden-flower'
                ? 'vViewPosition = -mvPosition.xyz;' : 'vViewDir = -mvPosition.xyz;');
              expect(inlayShader.uniforms.resinMetalnessMap.value).toBe(shell.material.metalnessMap);
              for (const name of [
                'resinFoilShadow', 'resinFoilAmber', 'resinFoilGold', 'resinFoilGlint',
                'resinFloralColor', 'resinFloralHighlight',
              ]) expect(inlayShader.uniforms[name].value).toBeInstanceOf(Color);
              const inlayUniform = (name: string) =>
                (inlayShader.uniforms[name].value as { getHexString(): string }).getHexString();
              const inlayFoil = colorId === 'lichera-golden-crystal'
                ? ['4e2802', '8f5105', 'd9930c', 'ffd64f'] as const
                : colorId === 'lichera-jasmine-lumire'
                  ? ['6e3e05', 'e09f10', 'ffe060', 'ffe060'] as const
                  : ['7a4606', 'e5a412', 'ffe46b', 'ffe46b'] as const;
              expect(inlayUniform('resinFoilShadow')).toBe(inlayFoil[0]);
              expect(inlayUniform('resinFoilAmber')).toBe(inlayFoil[1]);
              expect(inlayUniform('resinFoilGold')).toBe(inlayFoil[2]);
              expect(inlayUniform('resinFoilGlint')).toBe(inlayFoil[3]);
              expect(inlayShader.fragmentShader).toContain(colorId !== 'lichera-golden-flower'
                ? 'vec3 viewDir = normalize(vViewPosition);' : 'vec3 viewDir = normalize(vViewDir);');
              expect(inlayShader.fragmentShader).toContain(
                'float foilLum = clamp(dot(safeTex, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);',
              );
              expect(inlayShader.fragmentShader).toContain(
                'vec3 color = mix(resinFoilShadow, resinFoilAmber, smoothstep(0.0, 0.35, foilLum));',
              );
              expect(inlayShader.fragmentShader).toContain(
                'color = mix(color, resinFoilGold, smoothstep(0.35, 0.75, foilLum));',
              );
              expect(inlayShader.fragmentShader).toContain(
                'color = mix(color, resinFoilGlint, smoothstep(0.75, 1.0, foilLum));',
              );
              expect(inlayShader.fragmentShader).toContain('vec3 safeViewDir = normalize(viewDir);');
              expect(inlayShader.fragmentShader).toContain('vec3 safeNormal = normalize(perturbNormal);');
              expect(inlayShader.fragmentShader).toContain(
                'float foilSparkle = pow(clamp(abs(dot(safeViewDir, safeNormal)), 0.0, 1.0), 10.0);',
              );
              expect(inlayShader.fragmentShader).toContain(
                'float foilGlint = clamp(0.30 * foilSparkle, 0.0, 0.55);',
              );
              expect(inlayShader.fragmentShader).toContain('vec3 resinGoldFoil(vec3 texRgb, vec3 perturbNormal, vec3 viewDir)');
              expect(inlayShader.fragmentShader).not.toContain('pow(abs(dot(vViewDir');
              expect(inlayShader.fragmentShader).toContain('vec3 perturbNormal = normalize(inlayN + vec3(foilCrinkleX, foilCrinkleY, 0.0) * 0.42);');
              expect(inlayShader.fragmentShader).toContain(
                'float inlayFacing = clamp(abs(dot(inlayN, inlayView)), 0.0, 1.0);',
              );
              expect(inlayShader.fragmentShader).toContain(
                'float inlaySheen = pow(clamp(1.0 - inlayFacing, 0.0, 1.0), 2.0);',
              );
              for (const hex of ['#4E2802', '#8F5105', '#D9930C', '#FFD64F',
                '#7A4606', '#E5A412', '#FFE46B']) {
                expect(inlayShader.fragmentShader).not.toContain(hex);
              }
              if (colorId === 'lichera-golden-flower') {
                expect(mid.material).toMatchObject({ opacity: .96, transparent: true, depthWrite: false, side: DoubleSide });
                expect(inlayUniform('resinFloralColor')).toBe('d2b47d');
                expect(inlayUniform('resinFloralHighlight')).toBe('ead8ac');
                expect(inlayShader.uniforms.resinInlayOpacityLow.value).toBe(.96);
                expect(inlayShader.uniforms.resinInlayOpacityHigh.value).toBe(.96);
                expect(inlayShader.fragmentShader).toContain(
                  'inlayUv = clamp((vMapUv - 0.5) * 0.74 + 0.5, vec2(0.005), vec2(0.995));',
                );
                expect(inlayShader.fragmentShader).toContain('float metalMask = smoothstep(0.25, 0.75, rawMetal);');
                expect(inlayShader.fragmentShader).toContain('vec3 floralColor = mix(resinFloralColor, resinFloralHighlight, floralLift);');
                expect(inlayShader.fragmentShader).toContain('vec2 i = floor(p);');
                expect(inlayShader.fragmentShader).toContain('float resinValueNoise(vec2 p)');
                expect(inlayShader.fragmentShader).toContain('float resinFbm(vec2 p)');
                expect(inlayShader.fragmentShader).toContain('mat2 rotA = mat2(0.80, -0.60, 0.60, 0.80);');
                expect(inlayShader.fragmentShader).toContain('mat2 rotB = mat2(0.60, -0.80, 0.80, 0.60);');
                expect(inlayShader.fragmentShader).toContain(
                  'float fbmVal = resinFbm(vLocalPos.xy * 55.0);',
                );
                expect(inlayShader.fragmentShader).toContain(
                  'float floralMask = smoothstep(0.53, 0.65, fbmVal);',
                );
                expect(inlayShader.fragmentShader).toContain(
                  'float fbmGold = resinFbm(vLocalPos.xy * 41.0 + vec2(9.2, 13.7));',
                );
                expect(inlayShader.fragmentShader).toContain(
                  'float goldDustMask = smoothstep(0.28, 0.46, fbmGold);',
                );
                expect(inlayShader.fragmentShader).toContain('float boldGold = step(0.45, rawMetal);');
                expect(inlayShader.fragmentShader).toContain('float nonGoldMask = 1.0 - step(0.30, rawMetal);');
                expect(inlayShader.fragmentShader).toContain('float floralAlpha = min(baseAlpha * floralMask, 0.88);');
                expect(inlayShader.fragmentShader).toContain(
                  'float goldAlpha = mix(baseAlpha * goldDustMask, baseAlpha, boldGold);',
                );
                expect(inlayShader.fragmentShader).toContain(
                  'diffuseColor.a = mix(goldAlpha, floralAlpha, nonGoldMask);',
                );
                expect(inlayShader.fragmentShader).not.toContain('pocketField');
                expect(inlayShader.fragmentShader).not.toContain('pocketMask');
                expect(inlayShader.fragmentShader).not.toContain('sin(vLocalPos.x * 180.0');
                expect(inlayShader.fragmentShader).not.toContain('goldPreserve');
                expect(inlayShader.fragmentShader).not.toContain('#D2B47D');
                expect(inlayShader.fragmentShader).not.toContain('#EAD8AC');
              } else if (colorId === 'lichera-jasmine-lumire') {
                expect(mid.material).toMatchObject({ opacity: .96, transparent: true, depthWrite: false, side: DoubleSide });
                expect(inlayShader.uniforms.resinInlayOpacityLow.value).toBe(.96);
                expect(inlayShader.uniforms.resinInlayOpacityHigh.value).toBe(.96);
                expect(inlayShader.fragmentShader).toContain('float metalMask = smoothstep(0.28, 0.58, rawMetal);');
                expect(inlayShader.fragmentShader).toContain('resinInlayOpacityHigh * 0.46 * planeFade;');
              } else {
                expect(mid.material).toMatchObject({ opacity: .96, transparent: true, depthWrite: false, side: DoubleSide });
                expect(inlayShader.uniforms.resinInlayOpacityLow.value).toBe(.96);
                expect(inlayShader.uniforms.resinInlayOpacityHigh.value).toBe(.96);
                expect(inlayShader.fragmentShader).toContain(
                  'diffuseColor.a = smoothstep(0.14, 0.52, texAlpha) * inlayOpacity;',
                );
                expect(inlayShader.fragmentShader).not.toContain('step(0.06, texAlpha)');
              }
              if (colorId !== 'lichera-golden-flower') {
                expect(lease.object.getObjectByName('letter_mid_depth_1')).toBeUndefined();
                expect(lease.object.getObjectByName('letter_mid_depth_2')).toBeUndefined();
              } else {
                const depths = [[0.0020, .035, -.025], [-0.0020, -.03, .03]] as const;
                const sliceLow = .42;
                const sliceHigh = .58;
                const sliceGeometries = new Set<BufferGeometry>();
                for (const [index, [z, du, dv]] of depths.entries()) {
                  const slice = lease.object.getObjectByName(`letter_mid_depth_${index + 1}`) as Mesh<BufferGeometry, MeshBasicMaterial>;
                  expect(slice).toBeInstanceOf(Mesh);
                  expect(slice.geometry).not.toBe(mid.geometry);
                  expect(sliceGeometries.has(slice.geometry)).toBe(false);
                  sliceGeometries.add(slice.geometry);
                  sliceGeometrySpies.push(vi.spyOn(slice.geometry, 'dispose'));
                  expect(slice.position.z - mid.position.z).toBeCloseTo(z, 10);
                  expect(slice.scale.x).toBeCloseTo(.97, 10);
                  expect(slice.scale.y).toBeCloseTo(.97, 10);
                  const uv = slice.geometry.getAttribute('uv');
                  const baseUv = mid.geometry.getAttribute('uv');
                  expect(uv.count).toBe(baseUv.count);
                  const step = Math.max(1, Math.floor(uv.count / 17));
                  for (let i = 0; i < uv.count; i += step) {
                    expect(uv.getX(i)).toBeCloseTo(baseUv.getX(i) + du, 5);
                    expect(uv.getY(i)).toBeCloseTo(baseUv.getY(i) + dv, 5);
                  }
                  expect(slice.material).not.toBe(midMaterial);
                  expect(slice.material).toBeInstanceOf(MeshBasicMaterial);
                  expect(slice.material).toMatchObject({ opacity: sliceHigh, transparent: true, depthWrite: false, side: DoubleSide });
                  expect(slice.material.map).toBe(mid.material.map);
                  expect(slice.renderOrder).toBe(mid.renderOrder);
                  const sliceShader = { ...ShaderLib.basic, uniforms: {} as Record<string, { value: unknown }> };
                  slice.material.onBeforeCompile(
                    sliceShader as Parameters<Material["onBeforeCompile"]>[0], undefined as never,
                  );
                  expect(sliceShader.uniforms.resinInlayOpacityLow.value).toBe(sliceLow);
                  expect(sliceShader.uniforms.resinInlayOpacityHigh.value).toBe(sliceHigh);
                  for (const name of ['resinFoilShadow', 'resinFoilAmber', 'resinFoilGold', 'resinFoilGlint']) {
                    expect(sliceShader.uniforms[name].value).toBeInstanceOf(Color);
                  }
                  expect(sliceShader.fragmentShader).not.toContain('pocketField');
                  expect(sliceShader.fragmentShader).toContain('sliceAlpha *= step(0.45, rawMetal);');
                  expect(sliceShader.fragmentShader).toContain('float sparseVariation = 0.42 + 0.58 * flakeNoise;');
                  expect(sliceShader.fragmentShader).toContain('diffuseColor.rgb = goldColor;');
                }
              }
              expect(mid.material.map?.wrapT).toBe(ClampToEdgeWrapping);
            } else {
              expect(mid.material.map).toBeNull();
            }
            if (wave3) {
              expect(shell.material.map).toBeNull();
              expect(shell.material.metalnessMap).toBeNull();
            } else {
              expect(shell.material.map).toMatchObject({ flipY: false, colorSpace: SRGBColorSpace,
                wrapS: colorId === 'lichera-mystic-smoke' ? MirroredRepeatWrapping
                  : wave2 ? ClampToEdgeWrapping : RepeatWrapping });
              if (wave2) expect(shell.material.map?.wrapT).toBe(ClampToEdgeWrapping);
              if (colorId === 'lichera-black-forest') {
                expect(shell.material.metalness).toBe(.95);
                expect(shell.material.metalnessMap?.colorSpace).toBe(NoColorSpace);
                expect(shell.material.color.getHexString()).toBe('0b0c10');
              } else if (colorId === 'lichera-mystic-veil') {
                expect(shell.material.color.getHexString()).toBe('e6f0f6');
              } else if (wave2) {
                expect(shell.material.color.getHexString()).toBe(
                  colorId === 'lichera-golden-flower' ? 'e8bd5b' : 'ffffff',
                );
                expect(shell.material.metalness).toBe(0);
              }
            }
          }
          const shader = { ...ShaderLib.physical, uniforms: {} as Record<string, { value: unknown }> };
          shell.material.onBeforeCompile(shader as Parameters<Material["onBeforeCompile"]>[0], undefined as never);
          if (colorId === 'lichera-jasmine-lumire') {
            const solidShader = { ...ShaderLib.physical, uniforms: {} as Record<string, { value: unknown }> };
            solid!.material.onBeforeCompile(solidShader as Parameters<Material["onBeforeCompile"]>[0], undefined as never);
            expect(solidShader.vertexShader).toContain('varying vec3 vLocalPos;');
            expect(solidShader.vertexShader).toContain('varying vec3 vLocalNormal;');
            expect(solidShader.vertexShader).toContain('vLocalPos = position;');
            expect(solidShader.vertexShader).toContain('vLocalNormal = normal;');
            expect(solidShader.fragmentShader).toContain('varying vec3 vLocalPos;');
            expect(solidShader.fragmentShader).toContain('varying vec3 vLocalNormal;');
            for (const name of [
              'resinMarbleShadow', 'resinMarbleMid', 'resinMarbleLight',
              'resinFoilShadow', 'resinFoilAmber', 'resinFoilGold', 'resinFoilGlint',
            ]) expect(solidShader.uniforms[name].value).toBeInstanceOf(Color);
            const solidUniform = (name: string) =>
              (solidShader.uniforms[name].value as { getHexString(): string }).getHexString();
            expect(solidUniform('resinMarbleShadow')).toBe('c7beb0');
            expect(solidUniform('resinMarbleMid')).toBe('ddd5c6');
            expect(solidUniform('resinMarbleLight')).toBe('eae4d7');
            expect(solidUniform('resinFoilShadow')).toBe('6e3e05');
            expect(solidUniform('resinFoilAmber')).toBe('e09f10');
            expect(solidUniform('resinFoilGold')).toBe('ffe060');
            expect(solidUniform('resinFoilGlint')).toBe('ffe060');
            expect(solidShader.uniforms.resinShellMetalnessMap.value).toBe(shell.material.metalnessMap);
            expect(solidShader.fragmentShader).toContain('float resinMilkyTap(vec2 uv)');
            expect(solidShader.fragmentShader).toContain('float resinMilkyRaw(vec2 uv)');
            expect(solidShader.fragmentShader).toContain(
              'float resinMilkyMask(vec2 uv, float radius)',
            );
            expect(solidShader.fragmentShader).toContain(
              'float texAlpha = clamp(texture2D(map, uvFold).a, 0.0, 1.0);',
            );
            expect(solidShader.fragmentShader).toContain(
              'return texAlpha * (1.0 - smoothstep(0.25, 0.65, metalSample));',
            );
            expect(solidShader.fragmentShader).toContain(
              'resinMilkyTap(uv + vec2(radius, 0.0))',
            );
            expect(solidShader.fragmentShader).toContain(
              'resinMilkyTap(uv - vec2(radius, 0.0))',
            );
            expect(solidShader.fragmentShader).toContain(
              'resinMilkyTap(uv + vec2(0.0, radius))',
            );
            expect(solidShader.fragmentShader).toContain(
              'resinMilkyTap(uv - vec2(0.0, radius))',
            );
            expect(solidShader.fragmentShader).toContain('float diagonal = radius * 0.7071068;');
            expect(solidShader.fragmentShader).toContain('vec2(diagonal, diagonal)');
            expect(solidShader.fragmentShader).toContain('vec2(diagonal, -diagonal)');
            expect((solidShader.fragmentShader.split('float resinSideMilkyMask')[0]!.match(/resinMilkyTap\(uv/g) ?? []).length).toBe(9);
            expect(solidShader.fragmentShader).toContain(
              'float faceWeight = smoothstep(0.35, 0.72, abs(vLocalNormal.z));',
            );
            expect(solidShader.fragmentShader).toContain(
              'float frontMilkyMask = resinMilkyMask(sampleUv, 0.014);',
            );
            expect(solidShader.fragmentShader).toContain(
              'float sideMilkyMask = resinSideMilkyMask(sampleUv);',
            );
            expect(solidShader.fragmentShader).toContain(
              'float effectiveMilkyMask = mix(sideMilkyMask, frontMilkyMask, faceWeight);',
            );
            expect(solidShader.fragmentShader).toContain('if (effectiveMilkyMask < 0.52) discard;');
            expect(solidShader.fragmentShader).not.toContain('steepSide');
            expect(solidShader.fragmentShader).not.toContain('cutMilky');
            expect(solidShader.fragmentShader).toContain(
              'float swirl = resinFbm(vLocalPos.xy * 28.0 + vMapUv * 4.0);',
            );
            expect(solidShader.fragmentShader).toContain(
              'resinGoldWeight = smoothstep(0.24, 0.58, goldMetal) * smoothstep(0.15, 0.50, goldAlpha);',
            );
            expect(solidShader.fragmentShader).toContain('resinGoldWeight *= faceWeight;');
            expect(solidShader.fragmentShader).toContain('ivory = mix(ivory, resinMarbleMid, sideWeight);');
            expect(solidShader.fragmentShader).toContain('diffuseColor.rgb = mix(ivory, goldFoil, resinGoldWeight);');
            expect(solidShader.fragmentShader).toContain('diffuseColor.a = 1.0;');
            expect(solidShader.fragmentShader).toContain(
              'roughnessFactor = mix(roughnessFactor, 0.20, resinGoldWeight);',
            );
            expect(solidShader.fragmentShader).toContain(
              'metalnessFactor = mix(metalnessFactor, 0.92, resinGoldWeight);',
            );
            expect(solidShader.uniforms.emissive).toBeUndefined();
            expect(solidShader.fragmentShader).not.toContain('RESIN_MILKY_TAP');
            expect(solidShader.fragmentShader).not.toContain('milkHalf');
            for (const hex of ['#C7BEB0', '#DDD5C6', '#EAE4D7', '#C8BFB0', '#DFD8C8', '#ECE6DA',
              '#6E3E05', '#E09F10', '#FFE060']) {
              expect(solidShader.fragmentShader).not.toContain(hex);
            }
          }
          if (wrapped) {
            const recipe = licheraRecipe(colorId)!;
            const shellRecipe = recipe.letterFrontShell;
            const sideWall = recipe.sideWall!;
            expect(sideWall).toBeDefined();
            if (!suspendedInlay) {
              expect(shellRecipe).not.toHaveProperty('foilPalette');
              expect(shellRecipe).not.toHaveProperty('floralPalette');
              expect(shellRecipe).not.toHaveProperty('marblePalette');
              expect(shader.fragmentShader).not.toContain('resinGoldFoil');
              expect(shader.fragmentShader).not.toContain('resinFoilRamp');
              expect(shader.uniforms.resinFoilShadow).toBeUndefined();
            }
            expect(shellRecipe).not.toHaveProperty('sideWallMotifStrength');
            expect(shader.uniforms.resinSideWallMotifStrength.value).toBe(sideWall.motifStrength);
            expect(shader.uniforms.resinSideWallOpacity.value).toBe(sideWall.opacity);
            expect((shader.uniforms.resinSideWallBase.value as { getHexString(): string }).getHexString())
              .toBe(sideWall.baseColor.slice(1).toLowerCase());
            expect(shader.uniforms.resinSideWallMetalnessScale.value).toBe(sideWall.metalnessScale);
            expect(shader.uniforms.resinSideWallFresnelBoost.value).toBe(sideWall.fresnelBoost);
            expect(shader.uniforms.resinSideWallMirrored.value).toBe(
              recipe.letterMid.wrapping === 'mirrored-repeat' ? 1 : 0,
            );
            expect(shader.vertexShader).toContain('vLocalPos = position;');
            expect(shader.vertexShader).toContain('vLocalNormal = normal;');
            expect(shader.fragmentShader).toContain(colorId === 'lichera-jasmine-lumire'
              ? 'smoothstep(0.35, 0.72, abs(vLocalNormal.z))'
              : 'smoothstep(0.25, 0.60, abs(vLocalNormal.z))');
            expect(shader.fragmentShader).toContain('float sideWeight = 1.0 - faceWeight;');
            expect(shader.fragmentShader).toContain('diffuseColor.rgb = mix(diffuseColor.rgb, resinSideWallBase, sideWeight);');
            expect(shader.fragmentShader).toContain('vec2 repeated = fract(uv);');
            expect(shader.fragmentShader).toContain('vec2 mirrored = 1.0 - abs(mod(uv, 2.0) - 1.0);');
            expect(shader.fragmentShader).not.toContain('sideSample.rgb * 0.62');
            if (colorId === 'lichera-jasmine-lumire') {
              expect(shader.fragmentShader).not.toContain('sideUv');
              expect(shader.fragmentShader).not.toContain('sideSample');
              expect(shader.fragmentShader).not.toContain('sideArtifact');
              expect(shader.fragmentShader).not.toContain('sideBlend');
              expect(shader.fragmentShader).not.toContain('vec2(vLocalPos.z / 0.05 + 0.35, vLocalPos.y / 0.05 + 0.5)');
              expect(shader.fragmentShader).not.toContain('vec2(vLocalPos.x / 0.05 + 0.5, vLocalPos.z / 0.05 + 0.35)');
            } else {
              expect(shader.fragmentShader).toContain('vec2(vLocalPos.z / 0.05 + 0.35, vLocalPos.y / 0.05 + 0.5)');
              expect(shader.fragmentShader).toContain('vec2(vLocalPos.x / 0.05 + 0.5, vLocalPos.z / 0.05 + 0.35)');
              expect(shader.fragmentShader).toContain('vec4 sideArtifact = vec4(sideSample.rgb, sideSample.a * resinSideWallOpacity);');
              expect(shader.fragmentShader).toContain('float sideBlend = sideWeight * resinSideWallMotifStrength;');
            }
            expect(shader.fragmentShader).not.toContain('/ 0.01');
            expect(shader.fragmentShader).not.toContain('/ 0.018');
            expect(shader.fragmentShader).toContain('metalnessFactor *= mix(resinSideWallMetalnessScale, 1.0, faceWeight);');
            expect(shader.fragmentShader).toContain('resinSideWallFresnelBoost');
            if (colorId !== 'lichera-golden-crystal') {
              expect(shader.fragmentShader).toContain('resinSideWallFresnelBoost * resinFresnel * sideWeight');
            }
            const uniformColor = (name: string) => (shader.uniforms[name].value as { getHexString(): string }).getHexString();
            if (colorId === 'lichera-mystic-veil') {
              expect(sideWall).toEqual({ motifStrength: .22, opacity: .24, baseColor: '#8EA6B4',
                metalnessScale: 0, fresnelBoost: .5 });
              expect(shellRecipe).toMatchObject({ color: '#E6F0F6', opacity: .06, roughness: .03,
                clearcoat: 1, clearcoatRoughness: .015, ior: 1.54, envMapIntensity: 2,
                specularIntensity: 1, edgeColor: '#EEF6FB', wrap: 'veil-smoke', opaque: false });
              expect(shellRecipe.palette).toEqual(['#111B22', '#263844', '#637C8A', '#A8BECB', '#DCE9F0', '#F6FAFD']);
              expect(shell.material).toMatchObject({ opacity: .06, roughness: .03,
                clearcoat: 1, clearcoatRoughness: .015, ior: 1.54, envMapIntensity: 2,
                specularIntensity: 1, transparent: true, depthWrite: false, side: FrontSide });
              for (const [uniform, value] of [
                ['resinVeilCharcoal', '111b22'], ['resinVeilSlate', '263844'], ['resinVeilHaze', '637c8a'],
                ['resinVeilMist', 'a8becb'], ['resinVeilFrost', 'dce9f0'], ['resinVeilWhite', 'f6fafd'],
                ['resinSideWallBase', '8ea6b4'], ['resinEdge', 'eef6fb'],
              ]) {
                expect(shader.uniforms[uniform!].value).toBeInstanceOf(Color);
                expect(uniformColor(uniform!)).toBe(value);
              }
              expect(shader.fragmentShader).toContain('float sw = smoothstep(0.06, 0.90, pow(clamp(sideDensity, 0.0, 1.0), 0.86));');
              expect(shader.fragmentShader).toContain('vec3 sideSmoke = resinVeilRamp(sw);');
              expect(shader.fragmentShader).toContain('float sideCoverage = smoothstep(0.05, 0.42, sideArtifact.a) * sideBlend;');
              expect(shader.fragmentShader).toContain('diffuseColor.a = mix(opacity, resinSideWallOpacity, sideWeight);');
              expect(shader.fragmentShader).toContain('normalize(vViewPosition)');
              expectNoHexLiteral(shader);
            }
            if (colorId === 'lichera-mystic-smoke') {
              expect(sideWall).toEqual({ motifStrength: .22, opacity: .26, baseColor: '#D6EEFA',
                metalnessScale: 0, fresnelBoost: .48 });
              expect(shell.material.opacity).toBe(.06);
              expect(shader.uniforms.resinPigmentOpacity.value).toBe(.92);
              expect(shader.fragmentShader).toContain('max(diffuseColor.a, 0.06)');
              expect(shader.fragmentShader).toContain('resinPigmentOpacity');
              expect(shader.fragmentShader).toContain('float sideCoverage = smoothstep(0.05, 0.42, sideArtifact.a) * sideBlend;');
              expect(shader.fragmentShader).not.toContain('smoothstep(0.05, 0.42, frontSample.a)');
              expect(shader.fragmentShader).not.toContain('sideCoverage * 0.75');
              expect(shell.material).toMatchObject({ clearcoat: 1, clearcoatRoughness: .015, ior: 1.54 });
              expect(shader.fragmentShader).not.toContain('resinVeilRamp');
            }
            if (colorId === 'lichera-black-forest') {
              expect(sideWall).toEqual({ motifStrength: .9, opacity: 1, baseColor: '#0B0C10',
                metalnessScale: .85, fresnelBoost: .35 });
              expect(shell.material).toMatchObject({ clearcoat: 1, clearcoatRoughness: .02, metalness: .95, color: expect.anything() });
              expect(shell.material.color.getHexString()).toBe('0b0c10');
              expect(shader.fragmentShader).toContain('frontSample.a * faceWeight');
              expect(shader.fragmentShader).toContain('sideArtifact.a * sideBlend');
              expect(shader.fragmentShader).not.toContain('resinVeilRamp');
            }
            if (colorId === 'lichera-golden-flower') {
              expect(sideWall).toEqual({ motifStrength: .16, opacity: .34, baseColor: '#FFE094',
                metalnessScale: 0, fresnelBoost: .54 });
              expect(shellRecipe).toMatchObject({ color: '#E8BD5B', opacity: .14, roughness: .03,
                clearcoat: 1, clearcoatRoughness: .015, ior: 1.54, envMapIntensity: 2,
                specularIntensity: 1, edgeColor: '#FFE094', wrap: 'crystal-epoxy', opaque: false,
                crystalGlowColor: '#D9A234', crystalSideGlowColor: '#DFAA3D' });
              expect(shellRecipe.palette).toEqual(['#D9930C', '#FFD64F']);
              expect(shellRecipe.foilPalette).toEqual(['#7A4606', '#E5A412', '#FFE46B']);
              expect(shellRecipe.floralPalette).toEqual(['#D2B47D', '#EAD8AC']);
              expect(shell.material).toMatchObject({ opacity: .14, roughness: .03,
                clearcoat: 1, clearcoatRoughness: .015, ior: 1.54, envMapIntensity: 2,
                specularIntensity: 1, transparent: true, depthWrite: false, side: FrontSide });
              expect(shell.material.color.getHexString()).toBe('e8bd5b');
              for (const name of [
                'resinGoldBase', 'resinGoldHighlight', 'resinSideWallBase', 'resinEdge',
                'resinCrystalGlow', 'resinCrystalSideGlow',
              ]) expect(shader.uniforms[name].value).toBeInstanceOf(Color);
              expect(uniformColor('resinGoldBase')).toBe('d9930c');
              expect(uniformColor('resinGoldHighlight')).toBe('ffd64f');
              expect(uniformColor('resinSideWallBase')).toBe('ffe094');
              expect(uniformColor('resinEdge')).toBe('ffe094');
              expect(uniformColor('resinCrystalGlow')).toBe('d9a234');
              expect(uniformColor('resinCrystalSideGlow')).toBe('dfaa3d');
              expect(shader.uniforms.resinSideWallOpacity.value).toBe(.34);
              expect(shader.uniforms.resinSideWallFresnelBoost.value).toBe(.54);
              expect(shader.uniforms.resinShellMetalnessMap.value).toBe(shell.material.metalnessMap);
              expect(shader.fragmentShader).toContain(
                'float crystalMetal = smoothstep(0.25, 0.75, clamp(texture2D(resinShellMetalnessMap, planarUv).b, 0.0, 1.0));',
              );
              expect(shader.fragmentShader).toContain(
                'float goldDepth = clamp(crystalSample.a, 0.0, 1.0) * crystalMetal * sideWeight * resinSideWallMotifStrength;',
              );
              expect(shader.fragmentShader).toContain('diffuseColor.rgb = mix(diffuse, sideCrystal, sideWeight);');
              expect(shader.fragmentShader).toContain('diffuseColor.a = mix(opacity, resinSideWallOpacity, sideWeight);');
              expect(shader.fragmentShader).toContain(
                'outgoingLight += resinCrystalGlow * (0.12 * faceWeight);',
              );
              expect(shader.fragmentShader).toContain(
                'outgoingLight += resinCrystalSideGlow * (0.22 * sideWeight);',
              );
              expect(shader.fragmentShader).not.toContain('#E8BD5B');
              expect(shader.fragmentShader).not.toContain('#FFE094');
              expect(shader.fragmentShader).not.toContain('#D9A234');
              expect(shader.fragmentShader).not.toContain('#DFAA3D');
              expect(shader.fragmentShader).not.toContain('#D9930C');
              expect(shader.fragmentShader).not.toContain('#FFD64F');
              expect(shader.fragmentShader).not.toContain('#FFF8E8');
            }
            if (colorId === 'lichera-jasmine-lumire') {
              expect(sideWall).toEqual({ motifStrength: 1, opacity: .17, baseColor: '#F5EFE2',
                metalnessScale: 0, fresnelBoost: .46 });
              expect(shellRecipe).toMatchObject({ color: '#FFFFFF', opacity: .04, roughness: .03,
                clearcoat: 1, clearcoatRoughness: .015, ior: 1.54, envMapIntensity: 2,
                specularIntensity: 1, edgeColor: '#F5EFE2', wrap: 'pearl-ivory', opaque: false,
                pigmentOpacity: .02, pearlColor: '#DFD8C8', pearlHighlight: '#ECE6DA' });
              expect(shellRecipe.palette).toEqual(['#D9930C', '#FFD64F']);
              expect(shellRecipe.foilPalette).toEqual(['#6E3E05', '#E09F10', '#FFE060']);
              expect(shellRecipe.marblePalette).toEqual(['#C7BEB0', '#DDD5C6', '#EAE4D7']);
              expect(shell.material).toMatchObject({ opacity: .04, roughness: .03,
                clearcoat: 1, clearcoatRoughness: .015, ior: 1.54, envMapIntensity: 2,
                specularIntensity: 1, transparent: true, depthWrite: false, side: FrontSide });
              for (const name of [
                'resinGoldBase', 'resinGoldHighlight', 'resinPearl', 'resinPearlHighlight',
                'resinFoilShadow', 'resinFoilAmber', 'resinFoilGold', 'resinFoilGlint',
                'resinMarbleShadow', 'resinMarbleMid', 'resinMarbleLight',
                'resinSideWallBase', 'resinEdge',
              ]) expect(shader.uniforms[name].value).toBeInstanceOf(Color);
              expect(uniformColor('resinGoldBase')).toBe('d9930c');
              expect(uniformColor('resinGoldHighlight')).toBe('ffd64f');
              expect(uniformColor('resinPearl')).toBe('dfd8c8');
              expect(uniformColor('resinPearlHighlight')).toBe('ece6da');
              expect(uniformColor('resinFoilShadow')).toBe('6e3e05');
              expect(uniformColor('resinFoilAmber')).toBe('e09f10');
              expect(uniformColor('resinFoilGold')).toBe('ffe060');
              expect(uniformColor('resinFoilGlint')).toBe('ffe060');
              expect(uniformColor('resinMarbleShadow')).toBe('c7beb0');
              expect(uniformColor('resinMarbleMid')).toBe('ddd5c6');
              expect(uniformColor('resinMarbleLight')).toBe('eae4d7');
              expect(uniformColor('resinSideWallBase')).toBe('f5efe2');
              expect(uniformColor('resinEdge')).toBe('f5efe2');
              expect(shader.uniforms.resinSideWallOpacity.value).toBe(.17);
              expect(shader.uniforms.resinPigmentOpacity.value).toBe(.02);
              expect(shader.uniforms.resinSideWallFresnelBoost.value).toBe(.46);
              expect(shader.uniforms.resinShellMetalnessMap.value).toBe(shell.material.metalnessMap);
              expect(shader.fragmentShader).toContain('float resinMilkyTap(vec2 uv)');
              expect(shader.fragmentShader).toContain('float resinMilkyRaw(vec2 uv)');
              expect(shader.fragmentShader).toContain(
                'float resinMilkyMask(vec2 uv, float radius)',
              );
              expect(shader.fragmentShader).toContain(
                'float texAlpha = clamp(texture2D(map, uvFold).a, 0.0, 1.0);',
              );
              expect(shader.fragmentShader).toContain(
                'return texAlpha * (1.0 - smoothstep(0.25, 0.65, metalSample));',
              );
              expect(shader.fragmentShader).toContain(
                'resinMilkyTap(uv + vec2(radius, 0.0))',
              );
              expect(shader.fragmentShader).toContain(
                'resinMilkyTap(uv - vec2(radius, 0.0))',
              );
              expect(shader.fragmentShader).toContain(
                'resinMilkyTap(uv + vec2(0.0, radius))',
              );
              expect(shader.fragmentShader).toContain(
                'resinMilkyTap(uv - vec2(0.0, radius))',
              );
              expect(shader.fragmentShader).toContain('float diagonal = radius * 0.7071068;');
              expect(shader.fragmentShader).toContain('vec2(diagonal, diagonal)');
              expect(shader.fragmentShader).toContain('vec2(diagonal, -diagonal)');
              expect((shader.fragmentShader.split('float resinSideMilkyMask')[0]!.match(/resinMilkyTap\(uv/g) ?? []).length).toBe(9);
              expect(shader.fragmentShader).toContain(
                'float faceWeight = smoothstep(0.35, 0.72, abs(vLocalNormal.z));',
              );
              expect(shader.fragmentShader).toContain(
                'float frontMilkyMask = resinMilkyMask(sampleUv, 0.014);',
              );
              expect(shader.fragmentShader).toContain(
                'float sideMilkyMask = resinSideMilkyMask(sampleUv);',
              );
              expect(shader.fragmentShader).toContain(
                'float effectiveMilkyMask = mix(sideMilkyMask, frontMilkyMask, faceWeight);',
              );
              expect(shader.fragmentShader).toContain('if (effectiveMilkyMask >= 0.52) discard;');
              expect(shader.fragmentShader).not.toContain('steepSide');
              expect(shader.fragmentShader).not.toContain('cutMilky');
              expect(shader.fragmentShader).toContain(
                'float goldOuterMask = smoothstep(0.32, 0.65, centerMetal) * smoothstep(0.20, 0.55, centerAlpha);',
              );
              expect(shader.fragmentShader).toContain('goldOuterMask *= faceWeight;');
              expect(shader.fragmentShader).toContain('featherAlpha *= faceWeight;');
              expect(shader.fragmentShader).toContain('float goldFaceAlpha = mix(0.92, 0.96, goldOuterMask);');
              expect(shader.fragmentShader).toContain('float faceGoldAlpha = mix(0.55, goldFaceAlpha, faceWeight);');
              expect(shader.fragmentShader).toContain(
                'float featherAlpha = smoothstep(0.14, 0.52, rawMilky) * 0.82;',
              );
              expect(shader.fragmentShader).toContain(
                'vec3 baseColor = mix(resinEdge, resinSideWallBase, sideWeight);',
              );
              expect(shader.fragmentShader).toContain(
                'float baseAlpha = mix(opacity, resinSideWallOpacity, sideWeight);',
              );
              expect(shader.fragmentShader).toContain(
                'diffuseColor.rgb = mix(bridgeColor, outerGold, goldOuterMask);',
              );
              expect(shader.fragmentShader).toContain(
                'diffuseColor.a = mix(bridgeAlpha, max(bridgeAlpha, faceGoldAlpha), goldOuterMask);',
              );
              expect(shader.fragmentShader).toContain(
                'diffuseColor.a = mix(diffuseColor.a, max(diffuseColor.a, resinEdgeAlpha), resinFresnel);',
              );
              expect(shader.fragmentShader).toContain(
                'gl_FragColor.a = max(gl_FragColor.a, clamp(specLum * 0.95, 0.0, 0.50));',
              );
              expect(shader.fragmentShader).toContain(
                'float featherLift = clamp(0.30 + 0.52 * rawMilky + 0.18 * (resinFbm(vLocalPos.xy * 28.0 + vMapUv * 4.0) - 0.5), 0.0, 1.0);',
              );
              expect(shader.fragmentShader).not.toContain('RESIN_MILKY_TAP');
              expect(shader.fragmentShader).not.toContain('resinMilkyBlur');
              expect(shader.fragmentShader).not.toContain('milkHalf');
              expect(shader.fragmentShader).not.toContain('surfaceGold');
              expect(shader.fragmentShader).not.toContain('centerUv');
              expect(shader.fragmentShader).not.toContain('uvRight');
              expect(shader.fragmentShader).not.toContain('avgWhiteMask');
              expect(shader.fragmentShader).not.toContain('ivoryMask');
              expect(shader.fragmentShader).not.toContain('resinFoilGlint * 0');
              expect(shader.fragmentShader).not.toContain('#D9930C');
              expect(shader.fragmentShader).not.toContain('#6E3E05');
              expect(shader.fragmentShader).not.toContain('#E09F10');
              expect(shader.fragmentShader).not.toContain('#FFE060');
              expect(shader.fragmentShader).not.toContain('#C7BEB0');
              expect(shader.fragmentShader).not.toContain('#DDD5C6');
              expect(shader.fragmentShader).not.toContain('#EAE4D7');
              expect(shader.fragmentShader).not.toContain('#C8BFB0');
              expect(shader.fragmentShader).not.toContain('#DFD8C8');
              expect(shader.fragmentShader).not.toContain('#ECE6DA');
              expect(shader.fragmentShader).not.toContain('#EFE8DC');
              expect(shader.fragmentShader).not.toContain('#FAF6EE');
              expect(shader.fragmentShader).not.toContain('#FAF5EA');
              expect(shader.fragmentShader).not.toContain('#F4EFE4');
              expect(shader.fragmentShader).not.toContain('#F5EFE2');
            }
            if (colorId === 'lichera-golden-crystal') {
              expect(sideWall).toEqual({ motifStrength: .3, opacity: .24, baseColor: '#F7B5D1',
                metalnessScale: 0, fresnelBoost: .58 });
              expect(shellRecipe).toMatchObject({ color: '#FFFFFF', opacity: .04, roughness: .03,
                clearcoat: 1, clearcoatRoughness: .012, ior: 1.54, envMapIntensity: 2.2,
                specularIntensity: 1, edgeColor: '#FFDCEB', wrap: 'rose-split', opaque: false,
                pigmentTint: '#F7B5D1', pigmentOpacity: .09, clearRim: '#FFF6E5', roseGlowRimColor: '#F29BC2' });
              expect(shellRecipe.palette).toEqual(['#D9930C', '#FFD64F']);
              expect(shellRecipe.foilPalette).toEqual(['#4E2802', '#8F5105', '#D9930C', '#FFD64F']);
              expect(shell.material).toMatchObject({ opacity: .04, roughness: .03,
                clearcoat: 1, clearcoatRoughness: .012, ior: 1.54, envMapIntensity: 2.2,
                specularIntensity: 1, transparent: true, depthWrite: false, side: FrontSide });
              for (const [uniform, value] of [
                ['resinGoldBase', 'd9930c'], ['resinGoldHighlight', 'ffd64f'], ['resinPigmentTint', 'f7b5d1'],
                ['resinSideWallBase', 'f7b5d1'], ['resinEdge', 'ffdceb'], ['resinEdgeClear', 'fff6e5'],
                ['resinRoseGlowRim', 'f29bc2'],
              ]) {
                expect(shader.uniforms[uniform!].value).toBeInstanceOf(Color);
                expect(uniformColor(uniform!)).toBe(value);
              }
              expect(shader.uniforms.resinPigmentOpacity.value).toBe(.09);
              expect(shader.uniforms.resinSideWallOpacity.value).toBe(.24);
              expect(shader.uniforms.resinSideWallFresnelBoost.value).toBe(.58);
              expect(shader.fragmentShader).toContain('return smoothstep(-0.14, 0.14, splitVal);');
              expect(shader.fragmentShader).toContain('float faceAlpha = mix(opacity, resinPigmentOpacity, roseMask);');
              expect(shader.fragmentShader).toContain('float sideAlpha = mix(0.18, resinSideWallOpacity, roseMask);');
              expect(shader.fragmentShader).toContain('mix(0.48, resinSideWallFresnelBoost, roseMask) * resinFresnel * sideWeight');
              expect(shader.fragmentShader).toContain('resinPigmentTint * (0.04 * roseMask * faceWeight)');
              expect(shader.fragmentShader).toContain('resinRoseGlowRim * (roseMask * resinFresnel * (0.05 + 0.18 * resinFresnel))');
              expect(shader.fragmentShader).toContain('resinFresnel * clamp(specLum * 0.95, 0.0, 0.48)');
              expectNoHexLiteral(shader);
            }
            if (colorId === 'lichera-dark-galaxy') {
              expect(sideWall).toEqual({ motifStrength: 1, opacity: 1, baseColor: '#04070B',
                metalnessScale: 0, fresnelBoost: .5 });
              expect(shellRecipe).toMatchObject({ color: '#FFFFFF', opacity: 1, roughness: .04,
                clearcoat: 1, clearcoatRoughness: .015, ior: 1.54, envMapIntensity: 1.9,
                specularIntensity: 1, edgeColor: '#18A4C8', wrap: 'galaxy-obsidian', opaque: true });
              expect(shellRecipe.palette).toEqual(['#04070B', '#062538', '#005A7E', '#058AB3', '#18A4C8']);
              expect(shell.material).toMatchObject({ opacity: 1, roughness: .04,
                clearcoat: 1, clearcoatRoughness: .015, ior: 1.54, envMapIntensity: 1.9,
                specularIntensity: 1, metalness: 0, transparent: false, depthWrite: true, side: FrontSide });
              for (const name of [
                'resinGalaxyObsidian', 'resinGalaxyDeep', 'resinGalaxyOcean', 'resinGalaxyCyan',
                'resinGalaxyBright', 'resinGalaxyGlow', 'resinGoldBase', 'resinGoldHighlight',
                'resinSideWallBase', 'resinEdge',
              ]) expect(shader.uniforms[name].value).toBeInstanceOf(Color);
              expect(uniformColor('resinGalaxyObsidian')).toBe('04070b');
              expect(uniformColor('resinGalaxyDeep')).toBe('062538');
              expect(uniformColor('resinGalaxyOcean')).toBe('005a7e');
              expect(uniformColor('resinGalaxyCyan')).toBe('058ab3');
              expect(uniformColor('resinGalaxyBright')).toBe('18a4c8');
              expect(uniformColor('resinGalaxyGlow')).toBe('005a7e');
              expect(uniformColor('resinSideWallBase')).toBe('04070b');
              expect(uniformColor('resinEdge')).toBe('18a4c8');
              expect(shader.fragmentShader).toContain(
                'vec2 galaxyUv = clamp(vMapUv + sideWeight * vec2(vLocalPos.z * 2.2, -vLocalPos.z * 1.8), vec2(0.005), vec2(0.995));',
              );
              expect(shader.fragmentShader).toContain(
                'float galaxyChroma = max(max(galaxyTex.r, galaxyTex.g), galaxyTex.b) - min(min(galaxyTex.r, galaxyTex.g), galaxyTex.b);',
              );
              expect(shader.fragmentShader).toContain('smoothstep(0.02, 0.15, galaxyChroma)');
              expect(shader.fragmentShader).toContain('smoothstep(0.03, 0.28, blueRich)');
              expect(shader.fragmentShader).toContain('smoothstep(0.012, 0.24, galaxyLuma)');
              expect(shader.fragmentShader).toContain(
                'outgoingLight += resinGalaxyGlow * (0.08 * resinGalaxyBlue);',
              );
              expect(shader.fragmentShader).toContain('diffuseColor.a = 1.0;');
              expect(shader.fragmentShader).not.toContain('#04070B');
              expect(shader.fragmentShader).not.toContain('#18A4C8');
            }
          }
          if (!opaque) {
            expect(shader.fragmentShader).toContain('specLum * 0.95');
            expect(shader.fragmentShader).toContain('2.4');
          }
          const pin = lease.object.getObjectByName('top_eye_pin') as ResinMesh;
          const pinShader = { ...ShaderLib.physical, uniforms: {} as Record<string, { value: number }> };
          pin.material.onBeforeCompile(pinShader as Parameters<Material["onBeforeCompile"]>[0], undefined as never);
          expect(pinShader.uniforms.resinPinCutoffY.value).toBeCloseTo(shell.geometry.boundingBox!.max.y - .0001, 10);
          expect(pinShader.fragmentShader).toContain('resinPinLocalY < resinPinCutoffY');
          if (product.id.endsWith('-a')) expect(pinShader.uniforms.resinPinCutoffY.value).toBeCloseTo(.0187, 4);
          if (product.id.endsWith('-b')) expect(pinShader.uniforms.resinPinCutoffY.value).toBeCloseTo(.0199, 4);
          expect(back.renderOrder).toBe(1);
          expect(mid.renderOrder).toBe(2);
          expect(mid.material.depthWrite).toBe(false);
          expect(lease.object.getObjectByName('top_eye_pin')?.renderOrder).toBe(0);
          if (mid.material.map) {
            expect(mid.material.map.flipY).toBe(false);
            expect(mid.material.map.colorSpace).toBe(SRGBColorSpace);
            expect(mid.material.map.wrapS).toBe(
              colorId === 'lichera-mystic-smoke' ? MirroredRepeatWrapping
                : colorId === 'lichera-mystic-veil' ? RepeatWrapping
                  : ClampToEdgeWrapping,
            );
          }
          if (mid.material.metalnessMap) expect(mid.material.metalnessMap.colorSpace).toBe(NoColorSpace);
          if (shell.material.metalnessMap) expect(shell.material.metalnessMap.colorSpace).toBe(NoColorSpace);
          if (colorId === 'lichera-dark-galaxy') {
            expect(back.material.map).toBeNull();
            expect(shell.material.map?.wrapS).toBe(ClampToEdgeWrapping);
            expect(shell.material.metalnessMap).toBeNull();
          }
          if (colorId === 'lichera-golden-crystal') {
            expect(back.material.map).toBeNull();
            assertGoldLeafVolume(lease.object, mid);
          } else if (colorId === 'lichera-jasmine-lumire') {
            assertGoldLeafVolume(lease.object, mid, true);
          }
          const spec = licheraRecipe(colorId)?.inclusions;
          if (spec) expect(lease.object.getObjectByName('lichera-inclusions')).toBeInstanceOf(InstancedMesh);
          lease.object.traverse(child => {
            if (!(child instanceof InstancedMesh)) return;
            expect(child.count).toBeGreaterThan(0);
            const halo = colorId === 'lichera-dreamy-cloud' && child.renderOrder === 3;
            expect(child.renderOrder).toBe(halo ? 3 : 2);
            expect(child.material).toMatchObject({ depthWrite: !halo });
            if (child.name === 'letter_gold_leaf') {
              wave3GeometrySpies.push(vi.spyOn(child.geometry, 'dispose'));
              wave3GeometrySpies.push(vi.spyOn(child.geometry.getAttribute('aFacetDir') as InstancedBufferAttribute, 'dispose'));
              wave3GeometrySpies.push(vi.spyOn(child.instanceMatrix, 'dispose'));
              wave3GeometrySpies.push(vi.spyOn(child.instanceColor!, 'dispose'));
            }
            if (wave3) {
              if (colorId === 'lichera-dreamy-cloud') {
                expect(child.geometry).not.toBe(shell.geometry);
                expect(child.geometry).not.toBe(back.geometry);
                expect(child.geometry).not.toBe(mid.geometry);
                if (!cottonGeometrySpies.has(child.geometry)) {
                  cottonGeometrySpies.set(child.geometry, vi.spyOn(child.geometry, 'dispose'));
                }
              } else {
                expect(child.geometry.getAttribute('aFacetDir')).toBeInstanceOf(InstancedBufferAttribute);
                expect(child.userData.ownedGeometry).toBe(child.geometry);
                wave3GeometrySpies.push(vi.spyOn(child.geometry, 'dispose'));
              }
              return;
            }
            if (spec?.source !== 'clouds') return;
            for (let i = 0; i < child.count; i++) {
              const values = Array.from(child.instanceMatrix.array.slice(i * 16, i * 16 + 16));
              const point = letterCavity(product.id).clouds.find(p =>
                Math.hypot(p.x - values[12], p.y - values[13], p.z - values[14]) < 1e-8)!;
              expect(point).toBeDefined();
              expect(child.geometry.boundingSphere!.radius * Math.hypot(...values.slice(0, 3)) * 1000)
                .toBeLessThanOrEqual(point.clearanceMm * .85 + 1e-6);
            }
          });
          if (wave3) assertWave3Lease(product.id, colorId, lease, shell, back, mid);
          const leaseMaterials = new Set<Material>();
          lease.object.traverse(child => {
            if (!(child instanceof Mesh)) return;
            for (const material of [child.material].flat()) leaseMaterials.add(material);
          });
          for (const material of leaseMaterials) disposeSpies.push(vi.spyOn(material, 'dispose'));
          verify.count++;
        } finally {
          lease.release();
        }
        for (const spy of disposeSpies) expect(spy).toHaveBeenCalledTimes(1);
        for (const spy of sliceGeometrySpies) expect(spy).toHaveBeenCalledTimes(1);
        for (const spy of cottonGeometrySpies.values()) expect(spy).toHaveBeenCalledOnce();
        for (const spy of wave3GeometrySpies) expect(spy).toHaveBeenCalledTimes(1);
        for (const spy of inclusionGeometrySpies.values()) expect(spy).not.toHaveBeenCalled();
        expect(lease.object.getObjectByName('letter_rear_volume')).toBeUndefined();
        expect(lease.object.getObjectByName('letter_inner_glass')).toBeUndefined();
        expect(lease.object.getObjectByName('letter_front_shell_solid')).toBeUndefined();
        expect(lease.object.getObjectByName('letter_mid_depth_1')).toBeUndefined();
        expect(lease.object.getObjectByName('letter_mid_depth_2')).toBeUndefined();
        if (wave3Designs.includes(colorId as Wave3DesignId)) {
          expect(lease.object.getObjectByName('lichera-inclusions')).toBeUndefined();
        }
      }
      expect(disposeShell).not.toHaveBeenCalled();
      prepared.release();
      expect(disposeShell).toHaveBeenCalledOnce();
      for (const spy of inclusionGeometrySpies.values()) expect(spy).toHaveBeenCalledOnce();
      expect(read.mock.calls.filter(([path]) => path === product.glbPath)).toHaveLength(1);
    }
    expect(verify.count).toBe(286);
    console.info('LICHÉRA render combinations', verify.count);
  } finally {
    provider.dispose();
  }
}, 60_000);
