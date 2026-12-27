import {
  BackSide, BufferGeometry, Float32BufferAttribute, ClampToEdgeWrapping, Color, DoubleSide, FrontSide, Group,
  IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, MirroredRepeatWrapping, NoColorSpace, Object3D,
  RepeatWrapping, SRGBColorSpace, Texture, Uint16BufferAttribute, Vector3, type Material,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AllowedColor } from '../domain/controlledData';
import {
  inclusionPath, letterCavity, letterForProduct, letterRenderOrder, maxInclusionPoints, texturePath, type LicheraRecipe,
} from '../data/licheraHybridData';

const toUv = (x: number, y: number) => [.5 + x / .05, .5 - y / .05] as const;
const TAU = 6.2831853;
const BOTTOM_SHARE = 0.37;
const BOTTOM_WAVE_AMPLITUDE = 0.045;
const inclusionBatchCapacity = Math.max(maxInclusionPoints * 12, 720);

export async function webpTexture(bytes: ArrayBuffer, wrapping: string, metalness: boolean) {
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }), {
    colorSpaceConversion: 'none', premultiplyAlpha: 'none',
  });
  const texture = new Texture(bitmap);
  const wrap = wrapping === 'repeat' ? RepeatWrapping
    : wrapping === 'mirrored-repeat' ? MirroredRepeatWrapping : ClampToEdgeWrapping;
  texture.wrapS = texture.wrapT = wrap;
  texture.flipY = false;
  texture.colorSpace = metalness ? NoColorSpace : SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  texture.addEventListener('dispose', () => bitmap.close?.());
  return texture;
}

export function hybridTextures(recipe: LicheraRecipe, colorId: string) {
  void colorId;
  const { letterBack: back, letterMid: mid } = recipe;
  const references = [
    { layer: 'back', path: back.map, wrapping: back.wrapping },
    { layer: 'mid', path: mid.map, wrapping: mid.wrapping },
    { layer: 'metalness', path: mid.metalnessMap, wrapping: mid.wrapping },
  ] as const;
  const maps = references.flatMap(({ layer, path, wrapping }) => path ? [{
    layer, path: texturePath(path), wrapping: wrapping ?? 'clamp-to-edge',
    key: JSON.stringify([path, wrapping, layer === 'metalness']),
  }] : []);
  return { maps };
}

export function letterMeshes(root: Group) {
  const entries = Object.keys(letterRenderOrder).filter(name => name !== 'inclusions').map(name => {
    const mesh = root.getObjectByName(name);
    if (!(mesh instanceof Mesh)) throw new Error('Missing LICHÉRA mesh: ' + name);
    if ((name === 'letter_back' || name === 'letter_mid') && !mesh.geometry.getAttribute('uv')) {
      throw new Error('Missing LICHÉRA UVs: ' + name);
    }
    return [name, mesh] as const;
  });
  return Object.fromEntries(entries) as Record<Exclude<keyof typeof letterRenderOrder, 'inclusions'>, Mesh>;
}

/** The provider owns this freshly decoded template and releases its buffers with the last lease. */
export function prepareLetterShell(root: Group) {
  const { letter_front_shell: shell } = letterMeshes(root);
  const geometry = shell.geometry;
  const positions = geometry.getAttribute('position');
  const uv = new Float32Array(positions.count * 2);
  for (let i = 0; i < positions.count; i++) {
    uv.set(toUv(positions.getX(i), positions.getY(i)), i * 2);
  }
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.computeBoundingBox();
}

interface ShellRecipe extends LicheraRecipeShell {
  readonly ior: number;
  readonly reflectivity: number;
  readonly envMapIntensity: number;
  readonly specularIntensity: number;
  readonly edgeColor: string;
  readonly edgeAlpha: number;
  readonly wrap?: 'veil-smoke' | 'pastel-smoke' | 'flowers-and-foil'
    | 'crystal-epoxy' | 'pearl-ivory' | 'rose-split' | 'galaxy-obsidian'
    | 'dreamy-cloud' | 'violet-allure' | 'frozen' | 'broken-crystal';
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
}
type LicheraRecipeShell = LicheraRecipe['letterFrontShell'];
type InlayKind = 'crystal-epoxy' | 'pearl-ivory' | 'rose-split';
type InlayVariant = 'main' | 'slice';
const defaultFoilPalette = ['#4E2802', '#8F5105', '#D9930C', '#FFD64F'] as const;
const defaultFloralPalette = ['#C8AD7E', '#E4D1A9'] as const;
const defaultMilkyPalette = ['#C7BEB0', '#DDD5C6', '#EAE4D7'] as const;

function resolveFoilPalette(palette: readonly string[] | undefined) {
  if (palette?.length === 3) {
    return [palette[0], palette[1], palette[2], palette[2]] as const;
  }
  const foil = palette ?? defaultFoilPalette;
  return [
    foil[0] ?? defaultFoilPalette[0],
    foil[1] ?? defaultFoilPalette[1],
    foil[2] ?? defaultFoilPalette[2],
    foil[3] ?? defaultFoilPalette[3],
  ] as const;
}

const resinNoiseGlsl = `float resinHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float resinValueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = resinHash(i);
  float b = resinHash(i + vec2(1.0, 0.0));
  float c = resinHash(i + vec2(0.0, 1.0));
  float d = resinHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float resinFbm(vec2 p) {
  mat2 rotA = mat2(0.80, -0.60, 0.60, 0.80);
  mat2 rotB = mat2(0.60, -0.80, 0.80, 0.60);
  float n1 = resinValueNoise(p);
  float n2 = resinValueNoise(rotA * p * 2.03 + vec2(13.7, 4.9));
  float n3 = resinValueNoise(rotB * p * 2.11 + vec2(5.2, 17.4));
  return (0.5 * n1 + 0.25 * n2 + 0.125 * n3) / 0.875;
}`;

const resinMilkyMaskGlsl = `#ifdef USE_MAP
float resinMilkyTap(vec2 uv) {
  vec2 uvFold = vec2(1.0 - abs(mod(abs(uv.x), 2.0) - 1.0), clamp(uv.y, 0.002, 0.998));
  float texAlpha = clamp(texture2D(map, uvFold).a, 0.0, 1.0);
  float metalSample = clamp(texture2D(resinShellMetalnessMap, uvFold).b, 0.0, 1.0);
  return texAlpha * (1.0 - smoothstep(0.25, 0.65, metalSample));
}
float resinMilkyRaw(vec2 uv) {
  vec2 uvFold = vec2(1.0 - abs(mod(abs(uv.x), 2.0) - 1.0), clamp(uv.y, 0.002, 0.998));
  float texAlpha = clamp(texture2D(map, uvFold).a, 0.0, 1.0);
  float metalSample = clamp(texture2D(resinShellMetalnessMap, uvFold).b, 0.0, 1.0);
  return texAlpha * (1.0 - smoothstep(0.25, 0.65, metalSample));
}
float resinMilkyMask(vec2 uv, float radius) {
  float milky = 0.25 * resinMilkyTap(uv);
  milky += 0.125 * (
    resinMilkyTap(uv + vec2(radius, 0.0))
    + resinMilkyTap(uv - vec2(radius, 0.0))
    + resinMilkyTap(uv + vec2(0.0, radius))
    + resinMilkyTap(uv - vec2(0.0, radius))
  );
  float diagonal = radius * 0.7071068;
  milky += 0.0625 * (
    resinMilkyTap(uv + vec2(diagonal, diagonal))
    + resinMilkyTap(uv + vec2(diagonal, -diagonal))
    + resinMilkyTap(uv - vec2(diagonal, diagonal))
    + resinMilkyTap(uv - vec2(diagonal, -diagonal))
  );
  return milky;
}
float resinSideMilkyMask(vec2 uv) {
  float milky = 0.22 * resinMilkyTap(uv);
  for (int tap = 0; tap < 6; tap++) {
    float angle = float(tap) * 1.0471975512;
    vec2 inner = vec2(cos(angle), sin(angle)) * 0.018;
    float rotated = angle + 0.5235987756;
    vec2 outer = vec2(cos(rotated), sin(rotated)) * 0.038;
    milky += 0.08 * resinMilkyTap(uv + inner) + 0.05 * resinMilkyTap(uv + outer);
  }
  return milky;
}
#endif`;

const resinMilkySampleGlsl = `vec2 sampleUv = vMapUv;
      vec2 uvFold = vec2(1.0 - abs(mod(abs(sampleUv.x), 2.0) - 1.0), clamp(sampleUv.y, 0.002, 0.998));
      float seamX = 0.0040 + 0.72 * vLocalPos.y;
      float seamDist = vLocalPos.x - seamX;
      float frontMilkyMask = resinMilkyMask(sampleUv, 0.014);
      float sideMilkyMask = resinSideMilkyMask(sampleUv);
      sideMilkyMask *= 1.0 - smoothstep(-0.0025, 0.0055, seamDist);
      float effectiveMilkyMask = mix(sideMilkyMask, frontMilkyMask, faceWeight);
      float rawMilky = resinMilkyRaw(vMapUv);`;

const goldFoilRampGlsl = `uniform vec3 resinFoilShadow, resinFoilAmber, resinFoilGold, resinFoilGlint;
vec3 resinFoilRamp(float foilLum) {
  vec3 color = mix(resinFoilShadow, resinFoilAmber, smoothstep(0.0, 0.35, foilLum));
  color = mix(color, resinFoilGold, smoothstep(0.35, 0.75, foilLum));
  color = mix(color, resinFoilGlint, smoothstep(0.75, 1.0, foilLum));
  return color;
}`;

const goldFoilSparkleGlsl = `${goldFoilRampGlsl}
vec3 resinGoldFoil(vec3 texRgb, vec3 perturbNormal, vec3 viewDir) {
  vec3 safeTex = clamp(texRgb, 0.0, 1.0);
  float foilLum = clamp(dot(safeTex, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);
  vec3 foilColor = resinFoilRamp(foilLum);
  vec3 safeViewDir = normalize(viewDir);
  vec3 safeNormal = normalize(perturbNormal);
  float foilSparkle = pow(clamp(abs(dot(safeViewDir, safeNormal)), 0.0, 1.0), 10.0);
  float foilGlint = clamp(0.30 * foilSparkle, 0.0, 0.55);
  return foilColor + resinFoilGlint * foilGlint;
}`;

function createMilkySolidMaterial(
  shell: ShellRecipe, colorId: string, map: Texture | null, metalnessMap: Texture | null,
) {
  const marble = shell.marblePalette ?? defaultMilkyPalette;
  const [foilShadow, foilAmber, foilGold, foilGlint] = resolveFoilPalette(shell.foilPalette);
  const material = new MeshPhysicalMaterial({
    color: marble[1] ?? defaultMilkyPalette[1], roughness: 0.08, clearcoat: 1.0,
    clearcoatRoughness: 0.02, ior: 1.54, envMapIntensity: 1.4, metalness: 0,
    side: FrontSide, transparent: false, depthWrite: true, map,
  });
  material.customProgramCacheKey = () => 'lichera-milky-solid-v5:' + colorId;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vLocalPos;\nvarying vec3 vLocalNormal;\n' + shader.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvLocalNormal = normal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocalPos = position;');
    shader.uniforms.resinMarbleShadow = { value: new Color(marble[0] ?? defaultMilkyPalette[0]) };
    shader.uniforms.resinMarbleMid = { value: new Color(marble[1] ?? defaultMilkyPalette[1]) };
    shader.uniforms.resinMarbleLight = { value: new Color(marble[2] ?? defaultMilkyPalette[2]) };
    shader.uniforms.resinFoilShadow = { value: new Color(foilShadow) };
    shader.uniforms.resinFoilAmber = { value: new Color(foilAmber) };
    shader.uniforms.resinFoilGold = { value: new Color(foilGold) };
    shader.uniforms.resinFoilGlint = { value: new Color(foilGlint) };
    shader.uniforms.resinShellMetalnessMap = { value: metalnessMap };
    shader.fragmentShader = `
      varying vec3 vLocalPos;
      varying vec3 vLocalNormal;
      uniform vec3 resinMarbleShadow, resinMarbleMid, resinMarbleLight;
      uniform sampler2D resinShellMetalnessMap;
      ${resinNoiseGlsl}
      ${goldFoilRampGlsl}
    ` + shader.fragmentShader
      .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + resinMilkyMaskGlsl)
      .replace('#include <map_fragment>', `
      float resinGoldWeight = 0.0;
      #ifdef USE_MAP
        float faceWeight = smoothstep(0.35, 0.72, abs(vLocalNormal.z));
        float sideWeight = 1.0 - faceWeight;
        ${resinMilkySampleGlsl}
        if (effectiveMilkyMask < 0.52) discard;
        float swirl = resinFbm(vLocalPos.xy * 28.0 + vMapUv * 4.0);
        float marbleLift = clamp(0.24 + 0.56 * effectiveMilkyMask + 0.20 * (swirl - 0.5), 0.0, 1.0);
        vec3 ivory = mix(resinMarbleShadow, resinMarbleMid, smoothstep(0.0, 0.55, marbleLift));
        ivory = mix(ivory, resinMarbleLight, smoothstep(0.55, 1.0, marbleLift));
        ivory = mix(ivory, resinMarbleMid, sideWeight);
        vec2 goldUv = uvFold;
        vec4 goldSample = texture2D(map, goldUv);
        float goldAlpha = clamp(goldSample.a, 0.0, 1.0);
        float goldMetal = clamp(texture2D(resinShellMetalnessMap, goldUv).b, 0.0, 1.0);
        resinGoldWeight = smoothstep(0.24, 0.58, goldMetal) * smoothstep(0.15, 0.50, goldAlpha);
        resinGoldWeight *= faceWeight;
        float goldLuma = clamp(dot(clamp(goldSample.rgb, 0.0, 1.0), vec3(0.299, 0.587, 0.114)), 0.0, 1.0);
        vec3 goldFoil = resinFoilRamp(goldLuma);
        diffuseColor.rgb = mix(ivory, goldFoil, resinGoldWeight);
        diffuseColor.a = 1.0;
      #else
        discard;
      #endif
      `)
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.20, resinGoldWeight);
      `)
      .replace('#include <metalnessmap_fragment>', `
        #include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.92, resinGoldWeight);
      `)
      .replace('#include <opaque_fragment>', `
        float goldGlint = pow(clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 10.0);
        outgoingLight += resinFoilGlint * (clamp(0.30 * goldGlint, 0.0, 0.45) * resinGoldWeight);
        #include <opaque_fragment>
      `);
  };
  return material;
}

const veilRampGlsl = `
  uniform vec3 resinVeilCharcoal, resinVeilSlate, resinVeilHaze, resinVeilMist, resinVeilFrost, resinVeilWhite;
  vec3 resinVeilRamp(float s) {
    vec3 color = mix(resinVeilCharcoal, resinVeilSlate, smoothstep(0.0, 0.28, s));
    color = mix(color, resinVeilHaze, smoothstep(0.28, 0.45, s));
    color = mix(color, resinVeilMist, smoothstep(0.45, 0.62, s));
    color = mix(color, resinVeilFrost, smoothstep(0.62, 0.85, s));
    return mix(color, resinVeilWhite, smoothstep(0.85, 1.0, s));
  }
`;

function bindVeilRamp(uniforms: Record<string, { value: unknown }>, palette: readonly string[] = []) {
  const [charcoal, slate, haze, mist, frost, white] = palette;
  uniforms.resinVeilCharcoal = { value: new Color(charcoal ?? '#111B22') };
  uniforms.resinVeilSlate = { value: new Color(slate ?? '#263844') };
  uniforms.resinVeilHaze = { value: new Color(haze ?? '#637C8A') };
  uniforms.resinVeilMist = { value: new Color(mist ?? '#A8BECB') };
  uniforms.resinVeilFrost = { value: new Color(frost ?? '#DCE9F0') };
  uniforms.resinVeilWhite = { value: new Color(white ?? '#F6FAFD') };
}

const roseSplitMaskGlsl = `
  float resinRoseSplitMask(vec2 localXY) {
    vec2 planarUv = clamp(vec2(0.5 + localXY.x / 0.05, 0.5 - localXY.y / 0.05), vec2(0.0), vec2(1.0));
    float splitVal = planarUv.y - planarUv.x;
    return smoothstep(-0.14, 0.14, splitVal);
  }
`;

function createShell(
  shell: ShellRecipe, colorId: string, map: Texture | null, metalnessMap: Texture | null,
  sideWall: LicheraRecipe['sideWall'], mirroredSideWrap: boolean, bodyHalfHeight: number,
) {
  if (shell.wrap && !sideWall) throw new Error('Missing LICHÉRA side-wall configuration: ' + colorId);
  const material = new MeshPhysicalMaterial({
    color: shell.color, opacity: shell.opaque ? 1 : shell.opacity,
    roughness: shell.roughness, clearcoat: shell.clearcoat, clearcoatRoughness: shell.clearcoatRoughness,
    ior: shell.ior, envMapIntensity: shell.envMapIntensity, specularIntensity: shell.specularIntensity,
    side: FrontSide, transparent: !shell.opaque, depthWrite: !!shell.opaque,
    metalness: shell.metalness ?? 0, map, metalnessMap,
  });
  const veilSmoke = shell.wrap === 'veil-smoke';
  const roseSplit = shell.wrap === 'rose-split';
  material.customProgramCacheKey = () => (shell.wrap === 'pearl-ivory' ? 'lichera-epoxy-v12:' : veilSmoke || roseSplit ? 'lichera-epoxy-v11:' : 'lichera-epoxy-v10:') + colorId;
  material.onBeforeCompile = shader => {
    const faceGlow = shell.wrap === 'dreamy-cloud' || shell.wrap === 'frozen';
    const sideGlow = shell.wrap === 'dreamy-cloud' || shell.wrap === 'violet-allure' || shell.wrap === 'frozen';
    const hasBodyHalfHeight = shell.wrap === 'broken-crystal';
    if (shell.wrap) {
      shader.vertexShader = 'varying vec3 vLocalPos;\nvarying vec3 vLocalNormal;\n' + shader.vertexShader
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvLocalNormal = normal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocalPos = position;');
      const palette = shell.palette ?? [];
      shader.uniforms.resinDeep = { value: new Color(palette[0] ?? '#ffffff') };
      shader.uniforms.resinJade = { value: new Color(palette[1] ?? '#ffffff') };
      shader.uniforms.resinMint = { value: new Color(palette[2] ?? '#ffffff') };
      shader.uniforms.resinPigmentTint = { value: new Color(shell.pigmentTint ?? '#ffffff') };
      shader.uniforms.resinPigmentOpacity = { value: shell.pigmentOpacity ?? 0 };
      shader.uniforms.resinSideWallMotifStrength = { value: sideWall!.motifStrength };
      shader.uniforms.resinSideWallOpacity = { value: sideWall!.opacity };
      shader.uniforms.resinSideWallBase = { value: new Color(sideWall!.baseColor) };
      shader.uniforms.resinSideWallMetalnessScale = { value: sideWall!.metalnessScale };
      shader.uniforms.resinSideWallFresnelBoost = { value: sideWall!.fresnelBoost };
      shader.uniforms.resinSideWallMirrored = { value: mirroredSideWrap ? 1 : 0 };
      shader.uniforms.resinPearl = { value: new Color(shell.pearlColor ?? '#ffffff') };
      shader.uniforms.resinPearlHighlight = { value: new Color(shell.pearlHighlight ?? '#ffffff') };
      const wave2 = shell.wrap === 'crystal-epoxy' || shell.wrap === 'pearl-ivory'
        || shell.wrap === 'rose-split' || shell.wrap === 'galaxy-obsidian';
      if (wave2) {
        shader.uniforms.resinGoldBase = { value: new Color(palette[0] ?? '#ffffff') };
        shader.uniforms.resinGoldHighlight = { value: new Color(palette[1] ?? '#ffffff') };
      }
      if (shell.wrap === 'crystal-epoxy' || shell.wrap === 'pearl-ivory') {
        shader.uniforms.resinShellMetalnessMap = { value: metalnessMap };
      }
      if (shell.wrap === 'crystal-epoxy') {
        shader.uniforms.resinCrystalGlow = { value: new Color(shell.crystalGlowColor ?? '#D9A234') };
        shader.uniforms.resinCrystalSideGlow = { value: new Color(shell.crystalSideGlowColor ?? '#DFAA3D') };
      }
      if (shell.wrap === 'pearl-ivory') {
            const [shadow, amber, gold, glint] = resolveFoilPalette(shell.foilPalette);
        shader.uniforms.resinFoilShadow = { value: new Color(shadow) };
        shader.uniforms.resinFoilAmber = { value: new Color(amber) };
        shader.uniforms.resinFoilGold = { value: new Color(gold) };
        shader.uniforms.resinFoilGlint = { value: new Color(glint) };
        const marble = shell.marblePalette ?? defaultMilkyPalette;
        shader.uniforms.resinMarbleShadow = { value: new Color(marble[0] ?? defaultMilkyPalette[0]) };
        shader.uniforms.resinMarbleMid = { value: new Color(marble[1] ?? defaultMilkyPalette[1]) };
        shader.uniforms.resinMarbleLight = { value: new Color(marble[2] ?? defaultMilkyPalette[2]) };
      }
      if (veilSmoke) bindVeilRamp(shader.uniforms, palette);
      if (roseSplit) {
        shader.uniforms.resinEdgeClear = { value: new Color(shell.clearRim ?? '#FFF6E5') };
        shader.uniforms.resinRoseGlowRim = { value: new Color(shell.roseGlowRimColor ?? '#F29BC2') };
      }
      if (shell.wrap === 'galaxy-obsidian') {
        shader.uniforms.resinGalaxyObsidian = { value: new Color(palette[0] ?? '#04070B') };
        shader.uniforms.resinGalaxyDeep = { value: new Color(palette[1] ?? '#062538') };
        shader.uniforms.resinGalaxyOcean = { value: new Color(palette[2] ?? '#005A7E') };
        shader.uniforms.resinGalaxyCyan = { value: new Color(palette[3] ?? '#058AB3') };
        shader.uniforms.resinGalaxyBright = { value: new Color(palette[4] ?? '#18A4C8') };
        shader.uniforms.resinGalaxyGlow = { value: new Color(palette[2] ?? '#005A7E') };
      }
      if (faceGlow) {
        shader.uniforms.resinShellGlow = { value: new Color(shell.glowColor ?? '#ffffff') };
        shader.uniforms.resinShellGlowStrength = { value: shell.glowStrength ?? 0 };
      }
      if (sideGlow) {
        shader.uniforms.resinShellSideGlow = { value: new Color(shell.sideGlowColor ?? '#ffffff') };
        shader.uniforms.resinShellSideGlowStrength = { value: shell.sideGlowStrength ?? 0 };
      }
      if (hasBodyHalfHeight) {
        shader.uniforms.resinBodyHalfHeight = { value: bodyHalfHeight };
      }
      if (shell.wrap === 'broken-crystal') {
        shader.uniforms.resinUpperColor = { value: new Color(shell.upperColor ?? '#E6DAC6') };
        shader.uniforms.resinLowerColor = { value: new Color(shell.lowerColor ?? shell.color) };
        shader.uniforms.resinUpperOpacity = { value: shell.upperOpacity ?? shell.opacity };
        shader.uniforms.resinLowerOpacity = { value: shell.lowerOpacity ?? shell.opacity };
        shader.uniforms.resinLowerSideOpacity = { value: shell.lowerSideOpacity ?? sideWall!.opacity };
        shader.uniforms.resinLiftColor = { value: new Color(shell.liftColor ?? '#D4C6AE') };
        shader.uniforms.resinLiftStrength = { value: shell.liftStrength ?? 0.28 };
        shader.uniforms.resinSideLiftColor = { value: new Color(shell.sideLiftColor ?? '#C4B196') };
        shader.uniforms.resinSideLiftStrength = { value: shell.sideLiftStrength ?? 0.16 };
      }
      const extraUniforms = [
        wave2 ? 'uniform vec3 resinGoldBase, resinGoldHighlight;' : '',
        shell.wrap === 'crystal-epoxy' ? 'uniform vec3 resinCrystalGlow, resinCrystalSideGlow;' : '',
        shell.wrap === 'crystal-epoxy' || shell.wrap === 'pearl-ivory'
          ? 'uniform sampler2D resinShellMetalnessMap;' : '',
        shell.wrap === 'pearl-ivory'
          ? 'uniform vec3 resinMarbleShadow, resinMarbleMid, resinMarbleLight;\n' + goldFoilRampGlsl : '',
        roseSplit ? 'uniform vec3 resinEdgeClear, resinRoseGlowRim;\n' + roseSplitMaskGlsl : '',
        shell.wrap === 'galaxy-obsidian'
          ? 'uniform vec3 resinGalaxyObsidian, resinGalaxyDeep, resinGalaxyOcean, resinGalaxyCyan, resinGalaxyBright, resinGalaxyGlow;'
          : '',
        faceGlow ? 'uniform vec3 resinShellGlow;\nuniform float resinShellGlowStrength;' : '',
        sideGlow ? 'uniform vec3 resinShellSideGlow;\nuniform float resinShellSideGlowStrength;' : '',
        hasBodyHalfHeight ? 'uniform float resinBodyHalfHeight;' : '',
        shell.wrap === 'broken-crystal'
          ? 'uniform vec3 resinUpperColor, resinLowerColor, resinLiftColor, resinSideLiftColor;\nuniform float resinUpperOpacity, resinLowerOpacity, resinLowerSideOpacity, resinLiftStrength, resinSideLiftStrength;'
          : '',
      ].filter(Boolean).join('\n');
      const compositeTable: Partial<Record<NonNullable<ShellRecipe['wrap']>, string>> = {
        'veil-smoke': `
          float sideTexAlpha = sideSample.a;
          float sideDensity = clamp(sideTexAlpha, 0.0, 1.0);
          float sw = smoothstep(0.06, 0.90, pow(clamp(sideDensity, 0.0, 1.0), 0.86));
          vec3 sideSmoke = resinVeilRamp(sw);
          float sideCoverage = smoothstep(0.05, 0.42, sideArtifact.a) * sideBlend;
          diffuseColor.rgb = mix(diffuseColor.rgb, sideSmoke, sideCoverage);
          diffuseColor.a = mix(opacity, resinSideWallOpacity, sideWeight);
        `,
        'pastel-smoke': `
          vec3 sideSmoke = clamp(sideArtifact.rgb, 0.0, 1.0);
          float sideLuma = dot(sideSmoke, vec3(0.2126, 0.7152, 0.0722));
          sideSmoke = clamp(mix(vec3(sideLuma), sideSmoke, 1.45), 0.0, 1.0);
          float sideCool = smoothstep(-0.04, 0.06, sideSmoke.b - sideSmoke.r);
          vec3 sidePastel = mix(resinJade, resinDeep, sideCool);
          sideSmoke = mix(sideSmoke, sidePastel, 0.55);
          sideSmoke = mix(sideSmoke, resinPigmentTint, 0.18);
          float sideCoverage = smoothstep(0.05, 0.42, sideArtifact.a) * sideBlend;
          diffuseColor.rgb = mix(diffuseColor.rgb, sideSmoke, sideCoverage);
          diffuseColor.a = mix(max(diffuseColor.a, 0.06), resinPigmentOpacity, sideCoverage);
        `,
        'flowers-and-foil': `
          diffuseColor.rgb = mix(diffuseColor.rgb, frontSample.rgb, frontSample.a * faceWeight);
          diffuseColor.rgb = mix(diffuseColor.rgb, sideArtifact.rgb, sideArtifact.a * sideBlend);
        `,
        'crystal-epoxy': `
          vec2 planarUv = clamp(vMapUv, vec2(0.0), vec2(1.0));
          vec4 crystalSample = texture2D(map, planarUv);
          float crystalMetal = smoothstep(0.25, 0.75, clamp(texture2D(resinShellMetalnessMap, planarUv).b, 0.0, 1.0));
          float goldDepth = clamp(crystalSample.a, 0.0, 1.0) * crystalMetal * sideWeight * resinSideWallMotifStrength;
          vec3 warmGold = mix(resinGoldBase, resinGoldHighlight, 0.35);
          vec3 sideCrystal = mix(resinSideWallBase, warmGold, clamp(goldDepth * 0.85, 0.0, 1.0));
          diffuseColor.rgb = mix(diffuse, sideCrystal, sideWeight);
          diffuseColor.a = mix(opacity, resinSideWallOpacity, sideWeight);
        `,
        'pearl-ivory': `
          if (effectiveMilkyMask >= 0.52) discard;
          vec2 planarUv = uvFold;
          vec4 pearlSample = texture2D(map, planarUv);
          float centerMetal = clamp(texture2D(resinShellMetalnessMap, planarUv).b, 0.0, 1.0);
          float centerAlpha = clamp(pearlSample.a, 0.0, 1.0);
          float centerLuma = clamp(dot(clamp(pearlSample.rgb, 0.0, 1.0), vec3(0.299, 0.587, 0.114)), 0.0, 1.0);
          vec3 outerGold = resinFoilRamp(centerLuma);
          float goldOuterMask = smoothstep(0.32, 0.65, centerMetal) * smoothstep(0.20, 0.55, centerAlpha);
          float featherAlpha = smoothstep(0.14, 0.52, rawMilky) * 0.82;
          goldOuterMask *= faceWeight;
          featherAlpha *= faceWeight;
          float goldFaceAlpha = mix(0.92, 0.96, goldOuterMask);
          float faceGoldAlpha = mix(0.55, goldFaceAlpha, faceWeight);
          float featherLift = clamp(0.30 + 0.52 * rawMilky + 0.18 * (resinFbm(vLocalPos.xy * 28.0 + vMapUv * 4.0) - 0.5), 0.0, 1.0);
          vec3 featherColor = mix(resinMarbleShadow, resinMarbleMid, smoothstep(0.0, 0.55, featherLift));
          featherColor = mix(featherColor, resinMarbleLight, smoothstep(0.55, 1.0, featherLift));
          vec3 baseColor = mix(resinEdge, resinSideWallBase, sideWeight);
          float baseAlpha = mix(opacity, resinSideWallOpacity, sideWeight);
          vec3 bridgeColor = mix(baseColor, featherColor, featherAlpha);
          float bridgeAlpha = max(baseAlpha, featherAlpha);
          diffuseColor.rgb = mix(bridgeColor, outerGold, goldOuterMask);
          diffuseColor.a = mix(bridgeAlpha, max(bridgeAlpha, faceGoldAlpha), goldOuterMask);
        `,
        'rose-split': `
          float roseMask = resinRoseSplitMask(vLocalPos.xy);
          vec3 faceColor = mix(diffuse, resinPigmentTint, roseMask);
          float faceAlpha = mix(opacity, resinPigmentOpacity, roseMask);
          vec3 sideColor = mix(diffuse, resinSideWallBase, roseMask);
          float sideAlpha = mix(0.18, resinSideWallOpacity, roseMask);
          diffuseColor.rgb = mix(faceColor, sideColor, sideWeight);
          diffuseColor.a = mix(faceAlpha, sideAlpha, sideWeight);
        `,
        'galaxy-obsidian': `
          vec2 galaxyUv = clamp(vMapUv + sideWeight * vec2(vLocalPos.z * 2.2, -vLocalPos.z * 1.8), vec2(0.005), vec2(0.995));
          vec4 galaxySample = texture2D(map, galaxyUv);
          vec3 galaxyTex = galaxySample.rgb;
          float galaxyLuma = dot(galaxyTex, vec3(0.2126, 0.7152, 0.0722));
          float galaxyChroma = max(max(galaxyTex.r, galaxyTex.g), galaxyTex.b) - min(min(galaxyTex.r, galaxyTex.g), galaxyTex.b);
          float blueRich = clamp((galaxyTex.b - galaxyTex.r) * 3.0 + galaxyTex.g * 0.25, 0.0, 1.0)
            * smoothstep(0.02, 0.15, galaxyChroma);
          float resinGalaxyBlue = smoothstep(0.03, 0.28, blueRich) * smoothstep(0.012, 0.24, galaxyLuma);
          vec3 galaxyGraded = resinGalaxyObsidian;
          galaxyGraded = mix(galaxyGraded, resinGalaxyDeep, smoothstep(0.0, 0.20, resinGalaxyBlue));
          galaxyGraded = mix(galaxyGraded, resinGalaxyOcean, smoothstep(0.20, 0.46, resinGalaxyBlue));
          galaxyGraded = mix(galaxyGraded, resinGalaxyCyan, smoothstep(0.46, 0.74, resinGalaxyBlue));
          galaxyGraded = mix(galaxyGraded, resinGalaxyBright, smoothstep(0.74, 1.0, resinGalaxyBlue));
          diffuseColor.rgb = galaxyGraded;
          diffuseColor.a = 1.0;
        `,
      };
      const composite = compositeTable[shell.wrap] ?? '';
      const wave3CompositeTable: Partial<Record<NonNullable<ShellRecipe['wrap']>, string>> = {
        'dreamy-cloud': `
          diffuseColor.rgb = mix(diffuseColor.rgb, resinSideWallBase, sideWeight);
          diffuseColor.a = mix(opacity, resinSideWallOpacity, sideWeight);
        `,
        'violet-allure': `
          diffuseColor.rgb = mix(diffuseColor.rgb, resinSideWallBase, sideWeight);
          diffuseColor.a = mix(opacity, resinSideWallOpacity, sideWeight);
        `,
        'frozen': `
          diffuseColor.rgb = mix(diffuseColor.rgb, resinSideWallBase, sideWeight);
          diffuseColor.a = mix(opacity, resinSideWallOpacity, sideWeight);
        `,
        'broken-crystal': `
          float brokenY = clamp(vLocalPos.y / (2.0 * resinBodyHalfHeight) + 0.5, 0.0, 1.0);
          float brokenWave = 0.6 * sin((vLocalPos.x / 0.04) * 6.2831853 * 1.1 + 0.7)
            + 0.4 * sin((vLocalPos.x / 0.04) * 6.2831853 * 2.3 + 2.1);
          float lowerMask = smoothstep(0.39, 0.31, brokenY + brokenWave * 0.045);
          float upperMask = 1.0 - lowerMask;
          vec3 brokenFaceColor = mix(resinLowerColor, resinUpperColor, upperMask);
          float brokenFaceAlpha = mix(resinLowerOpacity, resinUpperOpacity, upperMask);
          vec3 brokenSideColor = mix(resinLowerColor, resinSideWallBase, upperMask);
          float brokenSideAlpha = mix(resinLowerSideOpacity, resinSideWallOpacity, upperMask);
          diffuseColor.rgb = mix(brokenFaceColor, brokenSideColor, sideWeight);
          diffuseColor.a = mix(brokenFaceAlpha, brokenSideAlpha, sideWeight);
        `,
      };
      const wave3Composite = wave3CompositeTable[shell.wrap] ?? '';
      shader.fragmentShader = `
        varying vec3 vLocalPos;
        varying vec3 vLocalNormal;
        uniform vec3 resinDeep, resinJade, resinMint, resinPigmentTint, resinPearl, resinPearlHighlight, resinSideWallBase;
        uniform float resinPigmentOpacity, resinSideWallMotifStrength, resinSideWallOpacity,
          resinSideWallMetalnessScale, resinSideWallFresnelBoost, resinSideWallMirrored;${extraUniforms ? '\n        ' + extraUniforms : ''}
        vec2 resinWrapSideUv(vec2 uv) {
          vec2 repeated = fract(uv);
          vec2 mirrored = 1.0 - abs(mod(uv, 2.0) - 1.0);
          return mix(repeated, mirrored, resinSideWallMirrored);
        }
        ${shell.wrap === 'pearl-ivory' ? resinNoiseGlsl : ''}
        ${veilSmoke ? veilRampGlsl : ''}
      ` + shader.fragmentShader
        .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + (shell.wrap === 'pearl-ivory' ? resinMilkyMaskGlsl : ''))
        .replace('#include <map_fragment>', `
        float faceWeight = smoothstep(${shell.wrap === 'pearl-ivory' ? '0.35, 0.72' : '0.25, 0.60'}, abs(vLocalNormal.z));
        float resinFace = faceWeight;
        float sideWeight = 1.0 - faceWeight;
        diffuseColor.rgb = mix(diffuseColor.rgb, resinSideWallBase, sideWeight);
        #ifdef USE_MAP
          ${shell.wrap === 'pearl-ivory' ? resinMilkySampleGlsl : ''}
          vec4 frontSample = texture2D(map, ${shell.wrap === 'pearl-ivory' ? 'uvFold' : 'vMapUv'});
          ${shell.wrap === 'pearl-ivory' ? '' : `
          vec2 sideUv = abs(vLocalNormal.x) >= abs(vLocalNormal.y)
            ? vec2(vLocalPos.z / 0.05 + 0.35, vLocalPos.y / 0.05 + 0.5)
            : vec2(vLocalPos.x / 0.05 + 0.5, vLocalPos.z / 0.05 + 0.35);
          sideUv = resinWrapSideUv(sideUv);
          vec4 sideSample = texture2D(map, sideUv);
          vec4 sideArtifact = vec4(sideSample.rgb, sideSample.a * resinSideWallOpacity);
          float sideBlend = sideWeight * resinSideWallMotifStrength;
          `}
          ${roseSplit ? '' : composite}
        #endif${roseSplit ? composite : ''}
        ${wave3Composite}
      `).replace('#include <metalnessmap_fragment>', `
        #include <metalnessmap_fragment>
        metalnessFactor *= mix(resinSideWallMetalnessScale, 1.0, faceWeight);
      `);
    }
    shader.uniforms.resinEdge = { value: new Color(shell.edgeColor) };
    shader.uniforms.resinEdgeAlpha = { value: shell.edgeAlpha };
    // Three links material.reflectivity to IOR. Use the independent rim weight here.
    shader.uniforms.resinReflectivity = { value: shell.reflectivity };
    shader.fragmentShader = `
      uniform vec3 resinEdge;
      uniform float resinEdgeAlpha, resinReflectivity;
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float resinFresnel = ${veilSmoke || roseSplit || shell.wrap === 'pearl-ivory'
        ? 'pow(clamp(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.4)'
        : 'pow(clamp(1.0 - abs(dot(normalize(normal), normalize(geometryViewDir))), 0.0, 1.0), 2.4)'};
      ${shell.opaque ? '' : shell.wrap === 'pearl-ivory'
        ? 'diffuseColor.a = mix(diffuseColor.a, max(diffuseColor.a, resinEdgeAlpha), resinFresnel);'
        : 'diffuseColor.a = mix(diffuseColor.a, max(diffuseColor.a, resinEdgeAlpha), resinFresnel);'}
      outgoingLight += ${roseSplit
        ? 'mix(resinEdgeClear, resinEdge, roseMask) * (0.16 * resinReflectivity * resinFresnel + mix(0.48, resinSideWallFresnelBoost, roseMask) * resinFresnel * sideWeight)'
        : shell.wrap
          ? 'resinEdge * (0.16 * resinReflectivity * resinFresnel + resinSideWallFresnelBoost * resinFresnel * sideWeight)'
          : 'resinEdge * (0.16 * resinReflectivity * resinFresnel)'};${shell.wrap === 'crystal-epoxy'
        ? `\n      outgoingLight += resinCrystalGlow * (0.12 * faceWeight);
      outgoingLight += resinCrystalSideGlow * (0.22 * sideWeight);` : ''}${shell.wrap === 'galaxy-obsidian'
        ? '\n      outgoingLight += resinGalaxyGlow * (0.08 * resinGalaxyBlue);' : ''}${roseSplit
        ? `\n      outgoingLight += resinPigmentTint * (0.04 * roseMask * faceWeight);
      outgoingLight += resinRoseGlowRim * (roseMask * resinFresnel * (0.05 + 0.18 * resinFresnel));` : ''}${shell.wrap === 'dreamy-cloud'
        ? '\n      outgoingLight += resinShellGlow * (resinShellGlowStrength * faceWeight);' : ''}${shell.wrap === 'frozen'
        ? '\n      outgoingLight += resinShellGlow * (resinShellGlowStrength * faceWeight);' : ''}${shell.wrap === 'broken-crystal'
        ? `\n      outgoingLight += resinLiftColor * (resinLiftStrength * upperMask);
      outgoingLight += resinSideLiftColor * (resinSideLiftStrength * lowerMask * sideWeight);` : ''}${sideGlow
        ? '\n      outgoingLight += resinShellSideGlow * (resinShellSideGlowStrength * sideWeight);' : ''}
      vec3 resinSpecular = totalSpecular;
      #ifdef USE_CLEARCOAT
        resinSpecular += (clearcoatSpecularDirect + clearcoatSpecularIndirect) * material.clearcoat;
      #endif
      #include <opaque_fragment>
      ${shell.opaque ? '' : shell.wrap === 'pearl-ivory'
        ? `float specLum = dot(resinSpecular, vec3(0.2126, 0.7152, 0.0722));
      gl_FragColor.a = max(gl_FragColor.a, clamp(specLum * 0.95, 0.0, 0.50));`
        : veilSmoke || roseSplit
          ? `float specLum = dot(resinSpecular, vec3(0.2126, 0.7152, 0.0722));
      gl_FragColor.a = max(gl_FragColor.a, resinFresnel * clamp(specLum * 0.95, 0.0, 0.48));`
        : `float specLum = dot(resinSpecular, vec3(0.2126, 0.7152, 0.0722));
      gl_FragColor.a = max(gl_FragColor.a, clamp(specLum * 0.95, 0.0, 0.92));`}
      gl_FragColor.a = clamp(gl_FragColor.a, 0.0, 1.0);
    `);
  };
  return material;
}

function createRoseInnerGlassMaterial(shell: ShellRecipe) {
  const material = new MeshPhysicalMaterial({
    opacity: 0.03, roughness: shell.roughness, clearcoat: shell.clearcoat,
    clearcoatRoughness: shell.clearcoatRoughness, ior: shell.ior, envMapIntensity: shell.envMapIntensity,
    side: BackSide, transparent: true, depthWrite: false,
  });
  material.customProgramCacheKey = () => 'lichera-rose-inner-glass-v1';
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vLocalPos;\nvarying vec3 vLocalNormal;\n' + shader.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvLocalNormal = normal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocalPos = position;');
    shader.uniforms.resinInnerRose = { value: new Color('#F5B8D2') };
    shader.uniforms.resinInnerClear = { value: new Color('#FFF6E8') };
    shader.uniforms.resinInnerGlow = { value: new Color('#F2A6C8') };
    shader.fragmentShader = `
      varying vec3 vLocalPos;
      varying vec3 vLocalNormal;
      uniform vec3 resinInnerRose, resinInnerClear, resinInnerGlow;
      ${roseSplitMaskGlsl}
    ` + shader.fragmentShader
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        float roseMask = resinRoseSplitMask(vLocalPos.xy);
        float faceWeight = smoothstep(0.25, 0.60, abs(vLocalNormal.z));
        float sideWeight = 1.0 - faceWeight;
        float faceAlpha = mix(0.02, 0.03, roseMask);
        float sideAlpha = mix(0.10, 0.16, roseMask);
        diffuseColor.rgb = mix(resinInnerClear, resinInnerRose, roseMask);
        diffuseColor.a = mix(faceAlpha, sideAlpha, sideWeight);
      `)
      .replace('#include <opaque_fragment>', `
        vec3 viewDir = normalize(vViewPosition);
        float fresnel = pow(clamp(1.0 - abs(dot(viewDir, normalize(normal))), 0.0, 1.0), 2.4);
        outgoingLight += resinInnerGlow * (roseMask * sideWeight * (0.05 + 0.12 * fresnel));
        #include <opaque_fragment>
      `);
  };
  return material;
}

function createRearVolumeMaterial(shell: ShellRecipe, colorId: string) {
  const material = new MeshPhysicalMaterial({
    color: shell.rearVolumeColor ?? '#00455E',
    opacity: shell.rearOpacity ?? 0.86,
    roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.015, ior: 1.54,
    envMapIntensity: 1.4, specularIntensity: 1,
    side: BackSide, transparent: true, depthWrite: false,
  });
  material.customProgramCacheKey = () => 'lichera-rear-volume-v2:' + colorId;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vLocalPos;\nvarying vec3 vLocalNormal;\n' + shader.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvLocalNormal = normal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocalPos = position;');
    shader.uniforms.resinRearGlow = { value: new Color(shell.rearGlowColor ?? '#006B8C') };
    shader.uniforms.resinRearGlowStrength = { value: shell.rearGlowStrength ?? 0.12 };
    shader.uniforms.resinRearShimmer = {
      value: shell.rearShimmerStrength ?? shell.rearGrainStrength ?? 0.04,
    };
    shader.fragmentShader = `
      varying vec3 vLocalPos;
      varying vec3 vLocalNormal;
      uniform vec3 resinRearGlow;
      uniform float resinRearGlowStrength, resinRearShimmer;
      ${resinNoiseGlsl}
    ` + shader.fragmentShader
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        float rearGrain = resinFbm(vLocalPos.xy * 420.0 + vec2(vLocalPos.z * 140.0, 7.1)) - 0.5;
        vec3 rearPearl = vec3(0.58, 0.78, 0.86);
        diffuseColor.rgb = clamp(diffuseColor.rgb + rearPearl * (rearGrain * resinRearShimmer), 0.0, 1.0);
        diffuseColor.a = clamp(diffuseColor.a, 0.0, 1.0);
      `)
      .replace('#include <opaque_fragment>', `
        float rearFacing = clamp(abs(dot(normalize(normal), normalize(geometryViewDir))), 0.0, 1.0);
        outgoingLight += resinRearGlow * (resinRearGlowStrength * (0.55 + 0.45 * rearFacing));
        #include <opaque_fragment>
      `);
  };
  return material;
}

function applyStarryBackShader(material: MeshPhysicalMaterial, back: LicheraRecipe['letterBack'], colorId: string) {
  const [starBase, starSapphire, starOcean, starSpark] = back.starryColors
    ?? ['#031229', '#072E5E', '#0E4C80', '#A6F2FF'];
  material.customProgramCacheKey = () => 'lichera-back-starry-v3:' + colorId;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vLocalPos;\nvarying vec3 vLocalNormal;\n' + shader.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvLocalNormal = normal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocalPos = position;');
    shader.uniforms.resinStarBase = { value: new Color(starBase) };
    shader.uniforms.resinStarSapphire = { value: new Color(starSapphire) };
    shader.uniforms.resinStarOcean = { value: new Color(starOcean) };
    shader.uniforms.resinStarSpark = { value: new Color(starSpark) };
    shader.fragmentShader = `
      varying vec3 vLocalPos;
      varying vec3 vLocalNormal;
      uniform vec3 resinStarBase, resinStarSapphire, resinStarOcean, resinStarSpark;
      ${resinNoiseGlsl}

      vec3 resinStardust(vec2 point, float angle, float scale, vec2 salt) {
        float turn = radians(angle);
        vec2 grid = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * point * scale;
        vec2 cell = floor(grid);
        vec2 local = fract(grid);
        vec2 neighbor = step(vec2(0.5), local) * 2.0 - 1.0;
        vec3 dust = vec3(0.0);

        // Specks can cross a cell edge. Only the nearest cell on each axis can overlap.
        for (int y = 0; y < 2; y++) {
          for (int x = 0; x < 2; x++) {
            vec2 offset = neighbor * vec2(float(x), float(y));
            vec2 sampleCell = cell + offset + salt;
            float cellRand = resinHash(sampleCell + vec2(23.9, 61.1));
            if (cellRand > 0.76) {
              vec2 jitter = vec2(resinHash(sampleCell + vec2(11.3, 27.1)),
                resinHash(sampleCell + vec2(53.7, 7.9)));
              vec2 center = offset + vec2(0.08) + 0.84 * jitter;
              float d = length(local - center);
              float speck = 1.0 - smoothstep(0.06, 0.28, d);
              float tone = resinHash(sampleCell + vec2(37.1, 13.5));
              vec3 band = vec3(1.0 - step(0.60, tone),
                step(0.60, tone) - step(0.88, tone), step(0.88, tone));
              dust = max(dust, speck * band);
            }
          }
        }
        return dust;
      }
    ` + shader.fragmentShader
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        float isFrontFace = smoothstep(0.55, 0.85, vLocalNormal.z);
        float starSparkMask = 0.0;
        if (isFrontFace > 0.0) {
          vec3 dust = max(resinStardust(vLocalPos.xy, 0.0, 2700.0, vec2(7.3, 18.1)),
            resinStardust(vLocalPos.xy, 31.0, 4100.0, vec2(47.1, 8.3)));
          dust = max(dust, resinStardust(vLocalPos.xy, 67.0, 6300.0, vec2(12.1, 63.9)));
          vec3 starColor = mix(resinStarBase, resinStarSapphire, dust.x);
          starColor = mix(starColor, resinStarOcean, dust.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, starColor, isFrontFace);
          starSparkMask = dust.z * isFrontFace;
        }
      `)
      .replace('#include <opaque_fragment>', `
        vec3 starView = normalize(vViewPosition);
        vec3 starHalf = normalize(starView + normalize(vec3(0.58, 0.62, 0.52)));
        vec3 starFacet = normalize(vec3(-0.22, -0.24, 1.0));
        float starFlash = pow(clamp(dot(starFacet, starHalf), 0.0, 1.0), 52.0);
        outgoingLight += resinStarSpark * clamp(starSparkMask * (0.05 + 0.50 * starFlash), 0.0, 0.55);
        #include <opaque_fragment>
      `);
  };
}

function createSwirlMaterial(shell: ShellRecipe, map: Texture | null, opacity: number) {
  const material = new MeshBasicMaterial({
    map, opacity, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
  });
  const palette = shell.palette ?? [];
  material.customProgramCacheKey = () => 'lichera-swirl-v2';
  material.onBeforeCompile = shader => {
    shader.uniforms.resinSwirlBlue = { value: new Color(palette[0] ?? '#45B3E6') };
    shader.uniforms.resinSwirlPeach = { value: new Color(palette[1] ?? '#F29A8B') };
    shader.fragmentShader = `
      uniform vec3 resinSwirlBlue, resinSwirlPeach;
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec3 swirlColor = clamp(diffuseColor.rgb, 0.0, 1.0);
      float swirlLuma = dot(swirlColor, vec3(0.2126, 0.7152, 0.0722));
      swirlColor = clamp(mix(vec3(swirlLuma), swirlColor, 1.65), 0.0, 1.0);
      swirlColor = pow(clamp(swirlColor, 0.0, 1.0), vec3(1.18));
      swirlColor = clamp((swirlColor - 0.5) * 1.38 + 0.5, 0.0, 1.0);
      float swirlCool = smoothstep(-0.04, 0.06, swirlColor.b - swirlColor.r);
      vec3 swirlPastel = mix(resinSwirlPeach, resinSwirlBlue, swirlCool);
      swirlColor = mix(swirlColor, swirlPastel, 0.55);
      diffuseColor.rgb = swirlColor * 0.94;
    `);
  };
  return material;
}

function createVeilSmokeMaterial(shell: ShellRecipe, map: Texture | null, lowOpacity: number, highOpacity: number) {
  const material = new MeshBasicMaterial({
    map, opacity: highOpacity, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
  });
  material.customProgramCacheKey = () => 'lichera-veil-smoke-v2';
  material.onBeforeCompile = shader => {
    bindVeilRamp(shader.uniforms, shell.palette);
    shader.uniforms.resinVeilOpacityLow = { value: lowOpacity };
    shader.uniforms.resinVeilOpacityHigh = { value: highOpacity };
    shader.fragmentShader = veilRampGlsl + `
      uniform float resinVeilOpacityLow, resinVeilOpacityHigh;
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      float density = 0.0;
      #ifdef USE_MAP
        density = clamp(texture2D(map, vMapUv).a, 0.0, 1.0);
      #endif
      float s = smoothstep(0.06, 0.90, pow(clamp(density, 0.0, 1.0), 0.86));
      diffuseColor.rgb = resinVeilRamp(s);
      diffuseColor.a = mix(resinVeilOpacityLow, resinVeilOpacityHigh, s);
    `);
  };
  return material;
}

function createInlayMaterial(
  kind: InlayKind, variant: InlayVariant, shell: ShellRecipe, map: Texture | null, metalnessMap: Texture | null,
  opacityLow: number, opacityHigh: number,
) {
  const material = new MeshBasicMaterial({
    map, opacity: opacityHigh, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
  });
  const foil = resolveFoilPalette(shell.foilPalette);
  const floral = shell.floralPalette ?? defaultFloralPalette;
  material.customProgramCacheKey = () => `lichera-inlay-v${kind === 'rose-split' ? 6 : kind === 'pearl-ivory' ? 6 : 4}:${kind}:${variant}`;
  const viewVarying = kind === 'crystal-epoxy' ? 'vViewDir' : 'vViewPosition';
  material.onBeforeCompile = shader => {
    shader.uniforms.resinFoilShadow = { value: new Color(foil[0]) };
    shader.uniforms.resinFoilAmber = { value: new Color(foil[1]) };
    shader.uniforms.resinFoilGold = { value: new Color(foil[2]) };
    shader.uniforms.resinFoilGlint = { value: new Color(foil[3]) };
    shader.uniforms.resinFloralColor = { value: new Color(floral[0] ?? defaultFloralPalette[0]) };
    shader.uniforms.resinFloralHighlight = { value: new Color(floral[1] ?? defaultFloralPalette[1]) };
    shader.uniforms.resinInlayOpacityLow = { value: opacityLow };
    shader.uniforms.resinInlayOpacityHigh = { value: opacityHigh };
    shader.uniforms.resinMetalnessMap = { value: metalnessMap };
    shader.vertexShader = `varying vec3 resinInlayNormal;\nvarying vec3 ${viewVarying};\nvarying vec3 vLocalPos;\n`
      + shader.vertexShader
        .replace('#include <begin_vertex>',
          '#include <begin_vertex>\nresinInlayNormal = normalMatrix * normal;\nvLocalPos = position;')
        .replace('#include <project_vertex>', `#include <project_vertex>\n${viewVarying} = -mvPosition.xyz;`);
    const inlayUv = kind === 'crystal-epoxy' && variant === 'main'
      ? 'clamp((vMapUv - 0.5) * 0.74 + 0.5, vec2(0.005), vec2(0.995))'
      : 'clamp(vMapUv, vec2(0.005), vec2(0.995))';
    const composite = {
      'crystal-epoxy': `
        float metalMask = smoothstep(0.25, 0.75, rawMetal);
        vec3 goldColor = resinGoldFoil(inlaySample.rgb, perturbNormal, viewDir);
        float floralLift = clamp(0.28 + 0.58 * smoothstep(0.03, 0.55, texLuma) + 0.14 * inlaySheen, 0.0, 1.0);
        vec3 floralColor = mix(resinFloralColor, resinFloralHighlight, floralLift);
        diffuseColor.rgb = mix(floralColor, goldColor, metalMask);
        float inlayOpacity = mix(resinInlayOpacityLow, resinInlayOpacityHigh, metalMask);
        float baseAlpha = step(0.08, texAlpha) * smoothstep(0.06, 0.35, texAlpha) * inlayOpacity;
        ${variant === 'main' ? `
        float fbmVal = resinFbm(vLocalPos.xy * 55.0);
        float floralMask = smoothstep(0.53, 0.65, fbmVal);
        float fbmGold = resinFbm(vLocalPos.xy * 41.0 + vec2(9.2, 13.7));
        float goldDustMask = smoothstep(0.28, 0.46, fbmGold);
        float boldGold = step(0.45, rawMetal);
        float nonGoldMask = 1.0 - step(0.30, rawMetal);
        float floralAlpha = min(baseAlpha * floralMask, 0.88);
        float goldAlpha = mix(baseAlpha * goldDustMask, baseAlpha, boldGold);
        diffuseColor.a = mix(goldAlpha, floralAlpha, nonGoldMask);
        ` : `
        diffuseColor.rgb = goldColor;
        float flakeNoise = 0.5 + 0.5 * sin(vLocalPos.x * 260.0 + vLocalPos.y * 190.0)
          * cos(vLocalPos.y * 230.0 - vLocalPos.x * 170.0);
        float sparseVariation = 0.42 + 0.58 * flakeNoise;
        float sliceAlpha = baseAlpha;
        sliceAlpha *= step(0.45, rawMetal);
        sliceAlpha *= sparseVariation;
        diffuseColor.a = sliceAlpha;
        `}
      `,
      'pearl-ivory': `
        diffuseColor.rgb = resinGoldFoil(inlaySample.rgb, perturbNormal, viewDir);
        float metalMask = smoothstep(0.28, 0.58, rawMetal);
        float planeFade = smoothstep(0.42, 0.82, inlayFacing);
        diffuseColor.a = metalMask * smoothstep(0.25, 0.55, texAlpha)
          * resinInlayOpacityHigh * 0.46 * planeFade;
      `,
      'rose-split': `
        vec3 goldColor = resinGoldFoil(inlaySample.rgb, perturbNormal, viewDir);
        diffuseColor.rgb = goldColor;
        float metalMask = smoothstep(0.14, 0.52, rawMetal);
        float inlayOpacity = mix(resinInlayOpacityLow, resinInlayOpacityHigh, metalMask);
        diffuseColor.a = smoothstep(0.14, 0.52, texAlpha) * inlayOpacity;
        float viewFacing = clamp(abs(dot(viewDir, inlayN)), 0.0, 1.0);
        float planeFade = smoothstep(0.42, 0.82, viewFacing);
        diffuseColor.a *= 0.46 * planeFade;
      `,
    }[kind];
    shader.fragmentShader = `
      uniform vec3 resinFloralColor, resinFloralHighlight;
      uniform float resinInlayOpacityLow, resinInlayOpacityHigh;
      uniform sampler2D resinMetalnessMap;
      varying vec3 resinInlayNormal;
      varying vec3 ${viewVarying};
      varying vec3 vLocalPos;
      ${goldFoilSparkleGlsl}
      ${kind === 'rose-split' ? '' : resinNoiseGlsl}
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      vec4 inlaySample = vec4(1.0);
      float texAlpha = 0.0;
      float rawMetal = 0.0;
      vec2 inlayUv = vec2(0.5);
      #ifdef USE_MAP
        ${kind !== 'crystal-epoxy' ? `vec2 sampleUv = vMapUv;
        vec2 uvFold = vec2(1.0 - abs(mod(abs(sampleUv.x), 2.0) - 1.0), clamp(sampleUv.y, 0.002, 0.998));
        inlayUv = uvFold;` : `inlayUv = ${inlayUv};`}
        inlaySample = texture2D(map, inlayUv);
        texAlpha = clamp(inlaySample.a, 0.0, 1.0);
        rawMetal = clamp(texture2D(resinMetalnessMap, inlayUv).b, 0.0, 1.0);
      #endif
      float texLuma = dot(inlaySample.rgb, vec3(0.2126, 0.7152, 0.0722));
      vec3 viewDir = normalize(${viewVarying});
      vec3 inlayN = normalize(resinInlayNormal);
      vec3 inlayView = viewDir;
      float inlayFacing = clamp(abs(dot(inlayN, inlayView)), 0.0, 1.0);
      float inlaySheen = pow(clamp(1.0 - inlayFacing, 0.0, 1.0), 2.0);
      float foilCrinkleX = sin(inlayUv.x * 173.0 + texLuma * 17.0) * cos(inlayUv.y * 139.0 - rawMetal * 13.0);
      float foilCrinkleY = cos(inlayUv.x * 151.0 - texLuma * 11.0) * sin(inlayUv.y * 181.0 + rawMetal * 9.0);
      vec3 perturbNormal = normalize(inlayN + vec3(foilCrinkleX, foilCrinkleY, 0.0) * 0.42);
      ${composite}
    `);
  };
  return material;
}

export function isProceduralCotton(recipe: LicheraRecipe) {
  return recipe.inclusions?.placementMode === 'sculpted-clouds';
}

function cottonHash3(x: number, y: number, z: number) {
  const value = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return value - Math.floor(value);
}

function cottonValueNoise3(x: number, y: number, z: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const corner = (dx: number, dy: number, dz: number) => cottonHash3(ix + dx, iy + dy, iz + dz);
  return mix(
    mix(mix(corner(0, 0, 0), corner(1, 0, 0), ux), mix(corner(0, 1, 0), corner(1, 1, 0), ux), uy),
    mix(mix(corner(0, 0, 1), corner(1, 0, 1), ux), mix(corner(0, 1, 1), corner(1, 1, 1), ux), uy),
    uz,
  );
}

function cottonFbm3(x: number, y: number, z: number) {
  let amplitude = 0.5;
  let frequency = 1;
  let sum = 0;
  let norm = 0;
  for (let octave = 0; octave < 4; octave++) {
    sum += amplitude * cottonValueNoise3(
      x * frequency + 13.1 * octave, y * frequency + 7.3 * octave, z * frequency + 5.7 * octave,
    );
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.03;
  }
  return sum / norm;
}

// Each lobe specifies its center and the three radii of an overlapping ellipsoid.
const cottonProfiles = [
  [ // Wide billowing bar with three upper crests and a scalloped base.
    [-0.78, 0.04, 0.02, 0.43, 0.23, 0.28], [-0.47, 0.22, -0.04, 0.38, 0.32, 0.32],
    [-0.34, -0.21, 0.04, 0.32, 0.24, 0.31], [0.02, 0.02, -0.01, 0.39, 0.20, 0.35],
    [0.26, 0.23, 0.04, 0.29, 0.32, 0.33], [0.50, -0.17, -0.05, 0.34, 0.25, 0.32],
    [0.89, 0.24, -0.02, 0.26, 0.23, 0.25],
  ],
  [ // Fuller left body, pinched waist and a lower trailing crest.
    [-0.87, -0.02, 0.07, 0.32, 0.15, 0.21], [-0.50, 0.21, 0.02, 0.40, 0.34, 0.39],
    [-0.48, -0.20, -0.06, 0.35, 0.29, 0.32], [-0.02, -0.03, 0.07, 0.40, 0.20, 0.28],
    [0.42, 0.11, -0.03, 0.37, 0.28, 0.32], [0.80, -0.10, 0.03, 0.34, 0.18, 0.24],
  ],
  [ // Two separated crests over an uneven lower shelf.
    [-0.81, -0.04, -0.05, 0.36, 0.25, 0.27], [-0.52, 0.22, 0.05, 0.37, 0.33, 0.35],
    [-0.34, -0.18, -0.04, 0.32, 0.24, 0.31], [0.02, 0.03, 0.03, 0.36, 0.23, 0.34],
    [0.36, -0.16, 0.05, 0.34, 0.25, 0.28], [0.48, 0.20, -0.06, 0.38, 0.35, 0.38],
    [0.82, -0.05, 0.02, 0.35, 0.21, 0.25],
  ],
  [ // Taller, asymmetric tuft with a full middle and torn sides.
    [-0.77, -0.11, 0.02, 0.36, 0.23, 0.31], [-0.50, 0.24, -0.06, 0.32, 0.33, 0.36],
    [-0.08, -0.19, 0.05, 0.39, 0.34, 0.34], [0.15, 0.32, 0.04, 0.29, 0.37, 0.41],
    [0.55, 0.06, -0.08, 0.39, 0.32, 0.30], [0.79, -0.17, 0.05, 0.31, 0.22, 0.27],
  ],
] as const;

type CottonLobe = { x: number; y: number; z: number; invX: number; invY: number; invZ: number; minRadius: number };

function cottonSdf(lobes: readonly CottonLobe[], x: number, y: number, z: number) {
  const blend = 0.28;
  let distance = Infinity;
  for (const lobe of lobes) {
    const dx = (x - lobe.x) * lobe.invX;
    const dy = (y - lobe.y) * lobe.invY;
    const dz = (z - lobe.z) * lobe.invZ;
    const radius = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const gx = dx * lobe.invX;
    const gy = dy * lobe.invY;
    const gz = dz * lobe.invZ;
    // Ellipsoid distance approximation with the exact zero level set.
    const lobeDistance = radius > 1e-8
      ? radius * (radius - 1) / Math.sqrt(gx * gx + gy * gy + gz * gz)
      : -lobe.minRadius;
    const overlap = Math.max(blend - Math.abs(distance - lobeDistance), 0) / blend;
    distance = Math.min(distance, lobeDistance) - overlap * overlap * blend * 0.25;
  }
  return distance;
}

function cottonCellularPore(x: number, y: number, z: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const dx = x - ix - 0.32 - 0.36 * cottonHash3(ix + 13, iy, iz);
  const dy = y - iy - 0.32 - 0.36 * cottonHash3(ix, iy + 29, iz);
  const dz = z - iz - 0.32 - 0.36 * cottonHash3(ix, iy, iz + 47);
  const pore = Math.max(0, 1 - (dx * dx + dy * dy + dz * dz) / (0.32 * 0.32));
  return pore * pore * (3 - 2 * pore);
}

// Reuse only CPU samples. Every lease still owns its geometry and GPU buffers.
const cottonSamples = new Map<number, {
  displacement: number;
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint16Array;
}>();

export function createCottonCloudGeometry(prototype: number, displacement = 0.16) {
  const cached = cottonSamples.get(prototype);
  if (cached?.displacement === displacement) {
    const geometry = new BufferGeometry();
    geometry.setIndex(new Uint16BufferAttribute(cached.indices, 1));
    geometry.setAttribute('position', new Float32BufferAttribute(cached.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(cached.normals, 3));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
  const lobes = cottonProfiles[prototype]!.map(([x, y, z, rx, ry, rz]) => ({
    x, y, z, invX: 1 / rx, invY: 1 / ry, invZ: 1 / rz, minRadius: Math.min(rx, ry, rz),
  }));
  // Three r187 uses detail + 1 subdivisions per edge. Detail 15 welds to 2,562 vertices.
  const seed = new IcosahedronGeometry(1.0, 15);
  seed.deleteAttribute('uv');
  seed.deleteAttribute('normal');
  const geometry = mergeVertices(seed, 1e-5);
  seed.dispose();
  const position = geometry.getAttribute('position');
  const originDistance = cottonSdf(lobes, 0, 0, 0);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    let low = 0;
    let high = 1.65;
    let inside = originDistance;
    let outside = cottonSdf(lobes, x * high, y * high, z * high);
    for (let step = 0; step < 8; step++) {
      const radius = (low + high) * 0.5;
      const distance = cottonSdf(lobes, x * radius, y * radius, z * radius);
      if (distance < 0) {
        low = radius;
        inside = distance;
      } else {
        high = radius;
        outside = distance;
      }
    }
    const radius = low + (high - low) * -inside / (outside - inside);
    position.setXYZ(i, x * radius, y * radius, z * radius);
  }
  geometry.computeVertexNormals();
  const normal = geometry.getAttribute('normal');
  const phase = prototype * 19.3;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const tuft = 2 * cottonFbm3(x * 4.2 + phase, y * 4.2, z * 4.2) - 1;
    const fiber = 2 * cottonFbm3(x * 14.6, y * 14.6 + phase, z * 14.6) - 1;
    const pore = cottonCellularPore(x * 15.3 + phase, y * 15.3, z * 15.3);
    const offset = 0.36 * (tuft * displacement + (fiber * 0.55 - pore * 0.45) * 0.08);
    position.setXYZ(i, x + normal.getX(i) * offset, y + normal.getY(i) * offset, z + normal.getZ(i) * offset);
  }
  geometry.center();
  const size = geometry.boundingBox!.getSize(new Vector3());
  geometry.scale(2 / size.x, 1 / size.y, 0.8 / size.z);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  cottonSamples.set(prototype, {
    displacement,
    positions: new Float32Array(position.array),
    normals: new Float32Array(geometry.getAttribute('normal').array),
    indices: new Uint16Array(geometry.getIndex()!.array),
  });
  return geometry;
}

const cottonNoiseGlsl = `
      float resinCottonHash3(vec3 p) {
        return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123);
      }
      float resinCottonNoise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        float n000 = resinCottonHash3(i);
        float n100 = resinCottonHash3(i + vec3(1.0, 0.0, 0.0));
        float n010 = resinCottonHash3(i + vec3(0.0, 1.0, 0.0));
        float n110 = resinCottonHash3(i + vec3(1.0, 1.0, 0.0));
        float n001 = resinCottonHash3(i + vec3(0.0, 0.0, 1.0));
        float n101 = resinCottonHash3(i + vec3(1.0, 0.0, 1.0));
        float n011 = resinCottonHash3(i + vec3(0.0, 1.0, 1.0));
        float n111 = resinCottonHash3(i + vec3(1.0, 1.0, 1.0));
        float nx00 = mix(n000, n100, u.x);
        float nx10 = mix(n010, n110, u.x);
        float nx01 = mix(n001, n101, u.x);
        float nx11 = mix(n011, n111, u.x);
        return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
      }
      float resinCottonFbm(vec3 p) {
        return 0.55 * resinCottonNoise3(p)
          + 0.29 * resinCottonNoise3(p * 2.07 + vec3(7.1, 3.2, 1.8))
          + 0.16 * resinCottonNoise3(p * 4.21 + vec3(3.4, 5.7, 8.9));
      }
`;

function createCottonMaterial(spec: NonNullable<LicheraRecipe['inclusions']>, halo: boolean) {
  const material = new MeshStandardMaterial({
    roughness: halo ? 0.98 : spec.roughness, metalness: spec.metalness,
    envMapIntensity: halo ? 0.15 : spec.envMapIntensity ?? 0.18,
    transparent: halo, depthWrite: !halo, side: FrontSide,
  });
  material.customProgramCacheKey = () => halo ? 'lichera-cotton-halo-v1' : 'lichera-cotton-core-v1';
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vCottonPosition;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vCottonPosition = position;
        #ifdef USE_INSTANCING
          vCottonPosition *= vec3(length(instanceMatrix[0].xyz),
            length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        #endif
      `);
    const prefix = 'varying vec3 vCottonPosition;\n' + cottonNoiseGlsl;
    if (halo) {
      shader.uniforms.resinCottonHaloThin = { value: new Color('#7C9FA9') };
      shader.uniforms.resinCottonHaloDense = { value: new Color('#E6F1F5') };
      shader.fragmentShader = prefix + `
        uniform vec3 resinCottonHaloThin, resinCottonHaloDense;
      ` + shader.fragmentShader
        .replace('#include <color_fragment>', `
          #include <color_fragment>
          float wispNoise = resinCottonFbm(vCottonPosition * vec3(3900.0, 7300.0, 6500.0));
          diffuseColor.rgb = mix(resinCottonHaloThin, resinCottonHaloDense, smoothstep(0.28, 0.77, wispNoise));
        `)
        .replace('#include <opaque_fragment>', `
          vec3 viewDir = normalize(vViewPosition);
          float ndotv = clamp(abs(dot(viewDir, normal)), 0.0, 1.0);
          float edgeSoft = pow(clamp(ndotv, 0.0, 1.0), 1.25);
          float haloAlpha = smoothstep(0.28, 0.78, edgeSoft * 0.68 + wispNoise * 0.82 - 0.18) * 0.82;
          diffuseColor.a = haloAlpha;
          #include <opaque_fragment>
        `);
    } else {
      const [ridge, wool, pocket] = spec.palette;
      shader.uniforms.resinCottonRidge = { value: new Color(ridge ?? '#F0F6F8') };
      shader.uniforms.resinCottonWool = { value: new Color(wool ?? '#B8CCD4') };
      shader.uniforms.resinCottonPocket = { value: new Color(pocket ?? '#5A7582') };
      shader.fragmentShader = prefix + `
        uniform vec3 resinCottonRidge, resinCottonWool, resinCottonPocket;
        float resinCottonPore(vec3 p) {
          vec3 cell = floor(p);
          vec3 jitter = vec3(resinCottonHash3(cell + vec3(13.0, 0.0, 0.0)),
            resinCottonHash3(cell + vec3(0.0, 29.0, 0.0)),
            resinCottonHash3(cell + vec3(0.0, 0.0, 47.0)));
          vec3 offset = fract(p) - (0.34 + 0.32 * jitter);
          return 1.0 - smoothstep(0.10, 0.34, length(offset));
        }
      ` + shader.fragmentShader
        .replace('#include <color_fragment>', `
          #include <color_fragment>
          float fiberFbm = resinCottonFbm(vCottonPosition * vec3(1700.0, 2700.0, 2200.0));
          float poreVal = resinCottonPore(vCottonPosition * 1550.0);
          float density = smoothstep(0.24, 0.74, fiberFbm - 0.33 * poreVal);
          vec3 wool = mix(resinCottonPocket, resinCottonWool, smoothstep(0.0, 0.50, density));
          diffuseColor.rgb = mix(wool, resinCottonRidge, smoothstep(0.45, 0.95, density));
        `)
        .replace('#include <opaque_fragment>', `
          vec3 viewDir = normalize(vViewPosition);
          vec3 bubbleHalf = normalize(viewDir + normalize(vec3(-0.52, 0.61, 0.60)));
          float bubbleFlash = pow(clamp(dot(normalize(normal), bubbleHalf), 0.0, 1.0), 28.0);
          float bubbleRim = smoothstep(0.10, 0.42, poreVal) * (1.0 - smoothstep(0.45, 0.72, poreVal));
          outgoingLight += resinCottonRidge * clamp(bubbleFlash * bubbleRim * 0.17, 0.0, 0.17);
          #include <opaque_fragment>
        `);
    }
  };
  return material;
}

function createGlintMaterial(spec: NonNullable<LicheraRecipe['inclusions']>, colorId: string) {
  const glintColor = spec.glintColor ?? spec.palette[spec.palette.length - 1] ?? '#ffffff';
  const frozen = colorId === 'lichera-frozen';
  const mirrorMode = spec.facetMode === 'mirror';
  const glintPower = (spec.glintPower ?? (mirrorMode ? 44.0 : 38.0)).toFixed(1);
  const material = new MeshStandardMaterial({
    color: '#ffffff', roughness: spec.roughness, metalness: spec.metalness,
    transparent: true, depthWrite: true, envMapIntensity: spec.envMapIntensity ?? 1,
    flatShading: spec.flatShading ?? false,
  });
  material.customProgramCacheKey = () => `lichera-inclusion-facet-v3:${mirrorMode ? 'mirror' : 'cone'}:${colorId}`;
  material.onBeforeCompile = shader => {
    shader.uniforms.resinGlintColor = { value: new Color(glintColor) };
    if (frozen) shader.uniforms.resinDiamondColor = { value: new Color('#E8FAFF') };
    shader.vertexShader = `attribute vec3 aFacetDir;
      varying vec3 vFacetDir;${frozen ? '' : '\n      varying vec3 vViewDir;'}
    ` + shader.vertexShader
      .replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvFacetDir = normalize(normalMatrix * aFacetDir);');
    if (!frozen) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>', '#include <project_vertex>\nvViewDir = -mvPosition.xyz;',
      );
    }
    if (mirrorMode) {
      shader.fragmentShader = `
        uniform vec3 resinGlintColor;
        varying vec3 vFacetDir;
        varying vec3 vViewDir;
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 viewDir = normalize(vViewDir);
        vec3 facetN = normalize(vFacetDir);
        vec3 lightDirA = normalize(vec3(0.58, 0.62, 0.52));
        vec3 lightDirB = normalize(vec3(-0.62, -0.34, 0.70));
        vec3 lightDirC = normalize(vec3(0.12, -0.68, 0.72));
        vec3 halfA = normalize(lightDirA + viewDir);
        vec3 halfB = normalize(lightDirB + viewDir);
        vec3 halfC = normalize(lightDirC + viewDir);
        float mirrorA = pow(clamp(abs(dot(facetN, halfA)), 0.0, 1.0), ${glintPower});
        float mirrorB = pow(clamp(abs(dot(facetN, halfB)), 0.0, 1.0), ${glintPower});
        float mirrorC = pow(clamp(abs(dot(facetN, halfC)), 0.0, 1.0), ${glintPower});
        float mirrorFlash = max(max(mirrorA, mirrorB), mirrorC);
        float mirrorGlint = clamp(0.36 * mirrorFlash, 0.0, 0.36);
        outgoingLight += resinGlintColor * mirrorGlint;
        #include <opaque_fragment>
      `);
    } else {
      const sparkleOutput = frozen
        ? `vec3 iceFlash = mix(resinGlintColor, resinDiamondColor, smoothstep(0.48, 0.94, sparkle));
        outgoingLight += iceFlash * clamp(0.55 * sparkle, 0.0, 0.55);`
        : 'outgoingLight += resinGlintColor * (0.90 * sparkle);';
      shader.fragmentShader = `
        uniform vec3 resinGlintColor;${frozen ? '\n        uniform vec3 resinDiamondColor;' : ''}
        varying vec3 vFacetDir;${frozen ? '' : '\n        varying vec3 vViewDir;'}
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 viewDir = normalize(${frozen ? 'vViewPosition' : 'vViewDir'});
        vec3 facetN = normalize(vFacetDir);
        vec3 lightDirA = normalize(vec3(0.58, 0.62, 0.52));
        vec3 lightDirB = normalize(vec3(-0.62, -0.34, 0.70));
        vec3 halfA = normalize(lightDirA + viewDir);
        vec3 halfB = normalize(lightDirB + viewDir);
        float flashA = pow(clamp(abs(dot(facetN, halfA)), 0.0, 1.0), ${glintPower});
        float flashB = pow(clamp(abs(dot(facetN, halfB)), 0.0, 1.0), ${glintPower});
        float sparkle = clamp(max(flashA, flashB * 0.85), 0.0, 1.0);
        ${sparkleOutput}
        #include <opaque_fragment>
      `);
    }
  };
  return material;
}

export const pinCutoffUniform = 'resinPinCutoffY';
export const pinLocalVarying = 'varying float resinPinLocalY;';
export const pinDiscard = 'if (resinPinLocalY < resinPinCutoffY) discard;';

function clipPin(material: MeshPhysicalMaterial, cutoff: { value: number }) {
  material.customProgramCacheKey = () => 'lichera-pin-local-y-v1';
  material.onBeforeCompile = shader => {
    shader.uniforms[pinCutoffUniform] = cutoff;
    shader.vertexShader = pinLocalVarying + '\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nresinPinLocalY = position.y;',
    );
    shader.fragmentShader = pinLocalVarying + '\nuniform float resinPinCutoffY;\n' +
      shader.fragmentShader.replace('#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\n' + pinDiscard);
  };
}

function seededRandom(letter: string, colorId: string, offset: number) {
  let seed = offset >>> 0;
  for (const char of letter + colorId) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function pointRandom(letterCode: string, seed: number) {
  let state = (seed ^ 0x9e3779b9) >>> 0;
  for (const char of letterCode) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

interface MidTriangle {
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
  readonly cx: number;
  readonly cy: number;
  readonly cumulativeArea: number;
}

interface MidBoundaryEdge {
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
}

interface MidMeshData {
  readonly triangles: readonly MidTriangle[];
  readonly boundaries: readonly MidBoundaryEdge[];
  readonly totalArea: number;
}

const midMeshCache = new WeakMap<BufferGeometry, MidMeshData>();

function midVertexKey(x: number, y: number) {
  return `${Math.round(x * 1e8)},${Math.round(y * 1e8)}`;
}

function readMidMeshData(geometry: BufferGeometry): MidMeshData {
  const cached = midMeshCache.get(geometry);
  if (cached) return cached;
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  if (!position) {
    const empty: MidMeshData = { triangles: [], boundaries: [], totalArea: 0 };
    midMeshCache.set(geometry, empty);
    return empty;
  }
  const triangleCount = index ? Math.floor(index.count / 3) : Math.floor(position.count / 3);
  const triangles: MidTriangle[] = [];
  const edges = new Map<string, { count: number; edge: MidBoundaryEdge }>();
  const addEdge = (ax: number, ay: number, bx: number, by: number) => {
    const first = midVertexKey(ax, ay);
    const second = midVertexKey(bx, by);
    const key = first < second ? first + '|' + second : second + '|' + first;
    const existing = edges.get(key);
    if (existing) existing.count++;
    else edges.set(key, { count: 1, edge: { ax, ay, bx, by } });
  };
  let totalArea = 0;
  for (let triangle = 0; triangle < triangleCount; triangle++) {
    const i0 = index ? index.getX(triangle * 3) : triangle * 3;
    const i1 = index ? index.getX(triangle * 3 + 1) : triangle * 3 + 1;
    const i2 = index ? index.getX(triangle * 3 + 2) : triangle * 3 + 2;
    const ax = position.getX(i0);
    const ay = position.getY(i0);
    const bx = position.getX(i1);
    const by = position.getY(i1);
    const cx = position.getX(i2);
    const cy = position.getY(i2);
    const area = Math.abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)) * 0.5;
    if (!Number.isFinite(area) || area <= 1e-14) continue;
    addEdge(ax, ay, bx, by);
    addEdge(bx, by, cx, cy);
    addEdge(cx, cy, ax, ay);
    totalArea += area;
    triangles.push({ ax, ay, bx, by, cx, cy, cumulativeArea: totalArea });
  }
  let boundaries = [...edges.values()].filter(entry => entry.count === 1).map(entry => entry.edge);
  if (!boundaries.length) {
    boundaries = triangles.flatMap(triangle => [
      { ax: triangle.ax, ay: triangle.ay, bx: triangle.bx, by: triangle.by },
      { ax: triangle.bx, ay: triangle.by, bx: triangle.cx, by: triangle.cy },
      { ax: triangle.cx, ay: triangle.cy, bx: triangle.ax, by: triangle.ay },
    ]);
  }
  const data: MidMeshData = { triangles, boundaries, totalArea };
  midMeshCache.set(geometry, data);
  return data;
}

function distanceToSegment(px: number, py: number, edge: MidBoundaryEdge) {
  const dx = edge.bx - edge.ax;
  const dy = edge.by - edge.ay;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq <= 1e-18) return Math.hypot(px - edge.ax, py - edge.ay);
  const t = Math.min(1, Math.max(0, ((px - edge.ax) * dx + (py - edge.ay) * dy) / lengthSq));
  return Math.hypot(px - (edge.ax + dx * t), py - (edge.ay + dy * t));
}

function boundaryClearance(data: MidMeshData, x: number, y: number) {
  let clearance = Infinity;
  for (const edge of data.boundaries) {
    const distance = distanceToSegment(x, y, edge);
    if (distance < clearance) clearance = distance;
  }
  return clearancesOrZero(clearance);
}

function clearancesOrZero(value: number) {
  return Number.isFinite(value) ? value : 0;
}

export interface InteriorSamplePoint {
  readonly x: number;
  readonly y: number;
  readonly clearanceMeters: number;
  readonly clearanceMm: number;
}

export interface InteriorSampleOptions {
  readonly marginMeters?: number;
  readonly minSpacingMeters?: number;
  readonly maxAttempts?: number;
  readonly source?: 'clouds' | 'glitter';
}

function pointInsideMidTriangles(data: MidMeshData, x: number, y: number) {
  for (const triangle of data.triangles) {
    const d1 = (x - triangle.bx) * (triangle.ay - triangle.by)
      - (triangle.ax - triangle.bx) * (y - triangle.by);
    const d2 = (x - triangle.cx) * (triangle.by - triangle.cy)
      - (triangle.bx - triangle.cx) * (y - triangle.cy);
    const d3 = (x - triangle.ax) * (triangle.cy - triangle.ay)
      - (triangle.cx - triangle.ax) * (y - triangle.ay);
    const hasNegative = d1 < -1e-10 || d2 < -1e-10 || d3 < -1e-10;
    const hasPositive = d1 > 1e-10 || d2 > 1e-10 || d3 > 1e-10;
    if (!(hasNegative && hasPositive)) return true;
  }
  return false;
}

export function isPointInsideMidMesh(
  letterMidMesh: Mesh | BufferGeometry | undefined, x: number, y: number, margin = 0,
) {
  const geometry = letterMidMesh instanceof Mesh ? letterMidMesh.geometry : letterMidMesh;
  if (!geometry) return false;
  const data = readMidMeshData(geometry);
  if (!data.triangles.length) return false;
  if (!pointInsideMidTriangles(data, x, y)) return false;
  if (margin > 0) {
    return pointInsideMidTriangles(data, x + margin, y)
      && pointInsideMidTriangles(data, x - margin, y)
      && pointInsideMidTriangles(data, x, y + margin)
      && pointInsideMidTriangles(data, x, y - margin);
  }
  return true;
}

function cavityFallbackPoints(
  letterCode: string, count: number, seed: number, options: InteriorSampleOptions = {},
): InteriorSamplePoint[] {
  const cavity = letterCavity(`charm-lichera-letter-${letterCode.toLowerCase()}`);
  const source = options.source ?? 'glitter';
  const points = cavity[source];
  if (!points.length || count <= 0) return [];
  const random = pointRandom(letterCode, seed);
  const margin = options.marginMeters ?? 0.00012;
  const spacing = options.minSpacingMeters ?? 0;
  const result: InteriorSamplePoint[] = [];
  const maxAttempts = options.maxAttempts ?? Math.max(count * 80, 8000);
  for (let attempt = 0; attempt < maxAttempts && result.length < count; attempt++) {
    const first = points[Math.floor(random() * points.length)]!;
    const second = points[Math.floor(random() * points.length)]!;
    const t = random();
    const x = first.x + (second.x - first.x) * t + (random() - 0.5) * 0.00012;
    const y = first.y + (second.y - first.y) * t + (random() - 0.5) * 0.00012;
    const clearanceMeters = Math.max(margin, (first.clearanceMm + (second.clearanceMm - first.clearanceMm) * t) / 1000);
    if (spacing > 0 && result.some(point => Math.hypot(point.x - x, point.y - y) < spacing)) continue;
    result.push({ x, y, clearanceMeters, clearanceMm: clearanceMeters * 1000 });
  }
  return result;
}

export function sampleInteriorPointsFromMidMesh(
  letterMidMesh: Mesh | BufferGeometry | undefined, letterCode: string, count: number,
  seed: number, options: InteriorSampleOptions = {},
): InteriorSamplePoint[] {
  if (count <= 0) return [];
  const geometry = letterMidMesh instanceof Mesh ? letterMidMesh.geometry : letterMidMesh;
  if (!geometry) return cavityFallbackPoints(letterCode, count, seed, options);
  const data = readMidMeshData(geometry);
  if (!data.triangles.length || data.totalArea <= 0) {
    return cavityFallbackPoints(letterCode, count, seed, options);
  }
  const random = pointRandom(letterCode, seed);
  const margin = options.marginMeters ?? 0.00012;
  const spacing = options.minSpacingMeters ?? 0;
  const spacingSq = spacing * spacing;
  const maxAttempts = options.maxAttempts ?? Math.max(count * 80, 8000);
  const result: InteriorSamplePoint[] = [];
  for (let attempt = 0; attempt < maxAttempts && result.length < count; attempt++) {
    const targetArea = random() * data.totalArea;
    let low = 0;
    let high = data.triangles.length - 1;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (data.triangles[mid]!.cumulativeArea < targetArea) low = mid + 1;
      else high = mid;
    }
    const triangle = data.triangles[low]!;
    const r1 = random();
    const r2 = random();
    const root = Math.sqrt(r1);
    const weightA = 1 - root;
    const weightB = root * (1 - r2);
    const weightC = root * r2;
    const x = triangle.ax * weightA + triangle.bx * weightB + triangle.cx * weightC;
    const y = triangle.ay * weightA + triangle.by * weightB + triangle.cy * weightC;
    const clearanceMeters = boundaryClearance(data, x, y);
    if (clearanceMeters < margin) continue;
    if (spacing > 0 && result.some(point => {
      const dx = point.x - x;
      const dy = point.y - y;
      return dx * dx + dy * dy < spacingSq;
    })) continue;
    result.push({ x, y, clearanceMeters, clearanceMm: clearanceMeters * 1000 });
  }
  return result;
}

interface Placement {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly scale: number;
  readonly angle: number;
  color: string;
  readonly scaleX?: number;
  readonly scaleY?: number;
  readonly scaleZ?: number;
  readonly rotationX?: number;
  readonly rotationY?: number;
  readonly cluster?: number;
  readonly clusterX?: number;
  readonly clusterY?: number;
  readonly tier?: number;
  readonly facetDir?: readonly [number, number, number];
}

const bottomWave = (x: number) =>
  0.6 * Math.sin((x / 0.04) * TAU * 1.1 + 0.7) + 0.4 * Math.sin((x / 0.04) * TAU * 2.3 + 2.1);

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

function shuffleInPlace<T>(items: T[], random: () => number) {
  for (let index = items.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    const value = items[index]!;
    items[index] = items[swap]!;
    items[swap] = value;
  }
  return items;
}

function weightedPalette(
  spec: NonNullable<LicheraRecipe['inclusions']>, count: number, random: () => number,
) {
  if (!spec.palette.length || count <= 0) return [];
  const weights = spec.paletteWeights ?? spec.palette.map(() => 1 / spec.palette.length);
  const quotas = allocateShares(count, weights);
  const colors = spec.palette.flatMap((color, index) => Array<string>(quotas[index] ?? 0).fill(color));
  return shuffleInPlace(colors, random);
}

function paintPlacements(
  placements: Placement[], spec: NonNullable<LicheraRecipe['inclusions']>, random: () => number,
) {
  const colors = weightedPalette(spec, placements.length, random);
  for (let index = 0; index < placements.length; index++) {
    const placement = placements[index]!;
    placement.color = colors[index] ?? spec.palette[0]!;
  }
}

const cottonCoreScale = 0.84;
const cottonHaloScale = 1.08;
const cottonHaloOffset = 0.00015;
const cloudPerimeter = [
  [0, 0], [-0.92, 0], [0.92, 0], [0, -0.92], [0, 0.92],
  [-0.65, -0.65], [-0.65, 0.65], [0.65, -0.65], [0.65, 0.65],
] as const;

function placeCottonClouds(
  letter: string, spec: NonNullable<LicheraRecipe['inclusions']>, geometries: readonly BufferGeometry[],
  mid: Mesh | BufferGeometry | undefined, random: () => number,
) {
  const groups: Placement[][] = geometries.map(() => []);
  if (!mid || !geometries.length) return groups;
  const margin = spec.interiorMarginMeters ?? 0.00012;
  const candidates = sampleInteriorPointsFromMidMesh(mid, letter, 1200, spec.seedOffset, { marginMeters: margin });
  const [minimum, maximum] = spec.instanceCountRange ?? [4, 7];
  const [minWidth, maxWidth] = spec.cloudWidthMmRange ?? [7.4, 10.6];
  const [minHeight, maxHeight] = spec.cloudHeightMmRange ?? [3.2, 4.5];
  const [minDepth, maxDepth] = spec.cloudDepthMmRange ?? [2.2, 2.9];
  const halfExtent = (min: number, max: number) => (min + random() * (max - min)) / 2000;
  const maxAngle = (spec.tiltDegrees ?? 10) * Math.PI / 180;
  const pool = candidates.map(point => ({
    ...point,
    halfW: halfExtent(minWidth, maxWidth), halfH: halfExtent(minHeight, maxHeight),
    halfD: halfExtent(minDepth, maxDepth), z: (random() - 0.5) * 0.0005,
    angle: (random() * 2 - 1) * maxAngle,
  }));
  const midGeometry = mid instanceof Mesh ? mid.geometry : mid;
  const area = readMidMeshData(midGeometry).totalArea;
  const desired = Math.min(maximum, Math.max(minimum, Math.round(area / 0.000145)));
  type Cloud = { placement: Placement; halfX: number; halfY: number };
  const crowded = (a: Cloud, b: Cloud) => {
    const dx = Math.abs(a.placement.x - b.placement.x);
    const dy = Math.abs(a.placement.y - b.placement.y);
    return Math.hypot(dx, dy) < 0.0102
      || (dy < a.halfY + b.halfY + 0.0024 && dx < a.halfX + b.halfX + 0.0042);
  };
  let best: Cloud[] = [];
  // Retry seeded orders when the first placement blocks a narrow stem or a crossbar.
  for (let attempt = 0; attempt < 24 && best.length < desired; attempt++) {
    const ordered = attempt === 0 ? pool : shuffleInPlace([...pool], random);
    const placed: Cloud[] = [];
    for (const point of ordered) {
      const prototype = geometries[placed.length % geometries.length]!;
      const vertices = prototype.getAttribute('position');
      const cos = Math.cos(point.angle);
      const sin = Math.sin(point.angle);
      const zScale = point.halfD / 0.4;
      if (Math.abs(point.z + cottonHaloOffset) + point.halfD * cottonHaloScale > 0.002) continue;
      for (const fit of [1, 0.89, 0.78]) {
        const halfW = point.halfW * fit;
        const halfH = point.halfH * fit;
        const outerW = halfW * cottonHaloScale;
        const outerH = halfH * cottonHaloScale;
        const cloud: Cloud = {
          placement: {
            x: point.x, y: point.y, z: point.z, angle: point.angle, scale: 1,
            scaleX: halfW, scaleY: halfH / 0.5, scaleZ: zScale, color: '#FFFFFF',
          },
          halfX: outerW * cos + outerH * Math.abs(sin),
          halfY: outerW * Math.abs(sin) + outerH * cos,
        };
        if (placed.some(other => crowded(cloud, other))) continue;
        const inside = (x: number, y: number) => isPointInsideMidMesh(mid,
          point.x + x * cos - y * sin, point.y + x * sin + y * cos, margin);
        if (!cloudPerimeter.every(([x, y]) => inside(x * outerW, y * outerH))) continue;
        if (point.clearanceMeters < Math.hypot(outerW, outerH) + margin) {
          let fits = true;
          for (let i = 0; i < vertices.count && fits; i++) {
            fits = inside(vertices.getX(i) * outerW, vertices.getY(i) * outerH / 0.5);
          }
          if (!fits) continue;
        }
        placed.push(cloud);
        break;
      }
      if (placed.length === desired) break;
    }
    if (placed.length > best.length) best = placed;
  }
  best.forEach(({ placement }, index) => groups[index % groups.length]!.push(placement));
  return groups;
}

export function inclusionPlacements(
  productId: string, colorId: string, spec: NonNullable<LicheraRecipe['inclusions']>,
  geometries: readonly BufferGeometry[], letterMidMesh?: Mesh | BufferGeometry,
) {
  const cavity = letterCavity(productId);
  const letter = letterForProduct(productId);
  const random = seededRandom(letter, colorId, spec.seedOffset);
  if (spec.placementMode === 'sculpted-clouds') return placeCottonClouds(letter, spec, geometries, letterMidMesh, random);
  const groups: Placement[][] = geometries.length ? geometries.map(() => []) : [[]];
  const radius = geometries.map(geometry => {
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    return {
      x: Math.max(-box.min.x, box.max.x),
      y: Math.max(-box.min.y, box.max.y),
      xy: Math.hypot(Math.max(-box.min.x, box.max.x), Math.max(-box.min.y, box.max.y)),
      z: Math.max(-box.min.z, box.max.z),
      sphere: geometry.boundingSphere!.radius + geometry.boundingSphere!.center.length(),
    };
  });
  const clampValue = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
  const sampleRange = (range: readonly number[] | undefined, fallbackMin: number, fallbackMax: number) => {
    const min = range?.[0] ?? fallbackMin;
    const max = range?.[1] ?? fallbackMax;
    return min + random() * (max - min);
  };
  const facetConeDegrees = spec.facetConeDegrees ?? (spec.facetMode === 'mirror' ? 45 : 48);
  const facetConeRadians = facetConeDegrees * Math.PI / 180;
  const randomFacetDir = (): readonly [number, number, number] => {
    if (spec.facetMode === 'random') {
      const z = random() * 2 - 1;
      const azimuth = random() * TAU;
      const radial = Math.sqrt(Math.max(0, 1 - z * z));
      return [radial * Math.cos(azimuth), radial * Math.sin(azimuth), z];
    }
    const zMin = Math.cos(facetConeRadians);
    const z = zMin + random() * (1 - zMin);
    const azimuth = random() * TAU;
    const radial = Math.sqrt(Math.max(0, 1 - z * z));
    return [radial * Math.cos(azimuth), radial * Math.sin(azimuth), z];
  };
  const ratio = spec.maxRadiusToClearanceRatio ?? .9;
  const depthRange = spec.depthRange ?? [0.001, 0.0038];
  const depthMin = depthRange[0] ?? 0.001;
  const depthMax = depthRange[1] ?? 0.0038;

  if (spec.placementMode === 'diagonal-clusters' || spec.placementMode === 'full-letter-stars') {
    const tilt = (spec.tiltDegrees ?? 18) * Math.PI / 180;
    const countMin = spec.instanceCountRange?.[0] ?? 220;
    const countMax = spec.instanceCountRange?.[1] ?? 300;
    const totalCount = Math.floor(countMin + random() * (countMax - countMin + 1));
    const tiers = spec.tiers ?? [];
    const tierCounts = allocateShares(totalCount, tiers.map(tier => tier.share));
    const poolCount = Math.max(totalCount * 2, 800);
    const pool = sampleInteriorPointsFromMidMesh(
      letterMidMesh, letter, poolCount, spec.seedOffset + 47,
      { marginMeters: spec.interiorMarginMeters ?? 0.00012, maxAttempts: Math.max(poolCount * 20, 16000) },
    );
    let activePool = pool;
    const zones: InteriorSamplePoint[] = [];
    if (spec.placementMode === 'diagonal-clusters') {
      const zoneMin = Math.round(spec.zoneCountRange?.[0] ?? 2);
      const zoneMax = Math.round(spec.zoneCountRange?.[1] ?? 3);
      const zoneCount = Math.max(1, Math.floor(zoneMin + random() * (zoneMax - zoneMin + 1)));
      const shuffledZones = shuffleInPlace([...pool], random);
      let firstZone: InteriorSamplePoint | undefined;
      if (letter === 'K' && pool.length) {
        const targetX = -0.013;
        const targetY = 0.0105;
        let bestDistance = Infinity;
        for (const point of pool) {
          const distance = Math.hypot(point.x - targetX, point.y - targetY);
          if (distance < bestDistance) {
            bestDistance = distance;
            firstZone = point;
          }
        }
      }
      if (!firstZone) firstZone = shuffledZones[0];
      if (firstZone) {
        zones.push(firstZone);
        while (zones.length < zoneCount) {
          let best: InteriorSamplePoint | undefined;
          let bestDistance = -Infinity;
          for (const point of pool) {
            if (zones.includes(point)) continue;
            const nearest = Math.min(...zones.map(zone => Math.hypot(point.x - zone.x, point.y - zone.y)));
            if (nearest > bestDistance) {
              bestDistance = nearest;
              best = point;
            }
          }
          if (!best) break;
          zones.push(best);
        }
      }
      const clean = clampValue(spec.cleanSpaceFraction ?? 0.30, 0, 0.9);
      const phaseA = random() * TAU;
      const phaseB = random() * TAU;
      const scored = pool.map((point, index) => {
        const distance = zones.length
          ? Math.min(...zones.map(zone => Math.hypot(point.x - zone.x, point.y - zone.y)))
          : 0;
        const diagonal = 0.5 * Math.sin((point.x + point.y) * 100 + phaseA)
          + 0.5 * Math.cos((point.x - point.y) * 80 + phaseB);
        return {
          point, index, score: distance * 80 - 0.35 * diagonal - 0.12 * point.clearanceMeters,
        };
      }).sort((a, b) => a.score - b.score || a.index - b.index);
      const keepCount = Math.max(1, Math.floor(pool.length * (1 - clean)));
      activePool = shuffleInPlace(scored.slice(0, keepCount).map(entry => entry.point), random);
    } else {
      activePool = shuffleInPlace(activePool, random);
    }
    const placements = groups[0]!;
    let cursor = 0;
    const pickPointForTier = (tierMin: number, tierMax: number, extent: { xy: number }) => {
      const minClearance = tierMin * extent.xy / ratio;
      const limit = Math.max(activePool.length * 4, 48);
      let bestFallback: InteriorSamplePoint | undefined;
      let bestClearance = -Infinity;
      for (let attempt = 0; attempt < limit && activePool.length; attempt++) {
        const candidate = activePool[cursor % activePool.length]!;
        cursor++;
        if (candidate.clearanceMeters > bestClearance) {
          bestClearance = candidate.clearanceMeters;
          bestFallback = candidate;
        }
        if (candidate.clearanceMeters < minClearance - 1e-12) continue;
        const maxFit = candidate.clearanceMeters * ratio / extent.xy;
        const scale = clampValue(
          sampleRange([tierMin, tierMax], tierMin, tierMax), tierMin, Math.min(tierMax, maxFit),
        );
        if (scale < tierMin - 1e-12) continue;
        if (!isPointInsideMidMesh(letterMidMesh, candidate.x, candidate.y, extent.xy * scale * 0.95)) continue;
        return { point: candidate, scale };
      }
      if (!bestFallback) return undefined;
      const maxFit = bestFallback.clearanceMeters * ratio / extent.xy;
      const scale = clampValue(
        sampleRange([tierMin, tierMax], tierMin, tierMax), tierMin, Math.min(tierMax, Math.max(tierMin, maxFit)),
      );
      if (!isPointInsideMidMesh(letterMidMesh, bestFallback.x, bestFallback.y, extent.xy * scale * 0.95)) {
        return undefined;
      }
      return { point: bestFallback, scale };
    };
    for (let tierIndex = 0; tierIndex < tiers.length; tierIndex++) {
      const tier = tiers[tierIndex]!;
      const count = tierCounts[tierIndex] ?? 0;
      for (let copy = 0; copy < count; copy++) {
        const model = geometries.length ? Math.floor(random() * geometries.length) : 0;
        const extent = radius[model] ?? { xy: 0.0012, z: 0.0001, sphere: 0.0012 };
        const picked = pickPointForTier(tier.min, tier.max, extent);
        if (!picked) continue;
        const { point, scale } = picked;
        const z = depthMin + random() * (depthMax - depthMin);
        let cluster: number | undefined;
        let clusterX: number | undefined;
        let clusterY: number | undefined;
        if (zones.length) {
          let nearest = 0;
          let bestDistance = Infinity;
          zones.forEach((zone, index) => {
            const distance = Math.hypot(point.x - zone.x, point.y - zone.y);
            if (distance < bestDistance) { bestDistance = distance; nearest = index; }
          });
          cluster = nearest;
          clusterX = zones[nearest]!.x;
          clusterY = zones[nearest]!.y;
        }
        placements.push({
          x: point.x, y: point.y, z, scale,
          angle: (random() * 2 - 1) * tilt,
          color: spec.palette[0]!,
          scaleX: scale, scaleY: scale, scaleZ: scale, cluster, clusterX, clusterY, tier: tierIndex,
          facetDir: randomFacetDir(),
        });
      }
    }
    paintPlacements(placements, spec, random);
    return groups;
  }

  if (spec.placementMode === 'bottom-shards') {
    const halfHeight = cavity.bodyHeightMm / 2000;
    const yNorm = (y: number) => (y + halfHeight) / (2 * halfHeight);
    const boundaryAt = (x: number) =>
      (spec.bottomShare ?? BOTTOM_SHARE) + bottomWave(x) * (spec.bottomWaveAmplitude ?? BOTTOM_WAVE_AMPLITUDE);
    const countMin = spec.instanceCountRange?.[0] ?? 430;
    const countMax = spec.instanceCountRange?.[1] ?? 480;
    const totalShards = Math.floor(countMin + random() * (countMax - countMin + 1));
    const fleckCount = spec.fleckCount ?? 0;
    const tiers = spec.tiers ?? [];
    const tierCounts = allocateShares(totalShards, tiers.map(tier => tier.share));
    const poolCount = Math.max(totalShards * 20, 8000);
    const pool = sampleInteriorPointsFromMidMesh(
      letterMidMesh, letter, poolCount, spec.seedOffset + 59,
      { marginMeters: spec.interiorMarginMeters ?? 0.00012, maxAttempts: Math.max(poolCount * 20, 16000) },
    );
    const bottomPool = shuffleInPlace(
      pool.filter(point => yNorm(point.y) <= boundaryAt(point.x) + 1e-9), random,
    );
    const fleckBandWidth = spec.fleckBandWidth ?? 0.05;
    const fleckPool = shuffleInPlace(pool.filter(point => {
      const normalized = yNorm(point.y);
      const boundary = boundaryAt(point.x);
      return normalized > boundary && normalized <= boundary + fleckBandWidth;
    }), random);
    const placements = groups[0]!;
    const extent = radius[0] ?? { x: 0.001325, y: 0.001075, z: 0.00015, xy: 0.0017, sphere: 0.0014 };
    const scaleXRange = spec.scaleXRange ?? [0.55, 1.25];
    const scaleYRange = spec.scaleYRange ?? [0.48, 1.15];
    const scaleZRange = spec.scaleZRange ?? [0.45, 0.65];
    const tilt = (spec.tiltDegrees ?? 28) * Math.PI / 180;
    const sortedBottom = [...bottomPool].sort((a, b) => b.clearanceMeters - a.clearanceMeters);
    const sortedFlecks = [...fleckPool].sort((a, b) => b.clearanceMeters - a.clearanceMeters);
    const pickShard = (
      candidates: readonly InteriorSamplePoint[], sorted: readonly InteriorSamplePoint[],
      tierMin: number, tierMax: number,
    ): { point: InteriorSamplePoint; base: number; scaleX: number; scaleY: number; scaleZ: number } | undefined => {
      const attemptAt = (candidate: InteriorSamplePoint, tries: number) => {
        for (let triesIndex = 0; triesIndex < tries; triesIndex++) {
          const base = tierMin + random() * Math.max(0, tierMax - tierMin);
          const mulX = sampleRange(scaleXRange, 0.55, 1.25);
          const mulY = sampleRange(scaleYRange, 0.48, 1.15);
          const mulZ = sampleRange(scaleZRange, 0.45, 0.65);
          const scaleX = base * mulX;
          const scaleY = base * mulY;
          const scaleZ = base * mulZ;
          const margin = Math.max(extent.x * scaleX, extent.y * scaleY) * 0.95;
          if (isPointInsideMidMesh(letterMidMesh, candidate.x, candidate.y, margin)) {
            return { point: candidate, base, scaleX, scaleY, scaleZ };
          }
        }
        return undefined;
      };
      if (!candidates.length) return undefined;
      const limit = Math.min(Math.max(candidates.length, 80) * 2, 360);
      for (let attempt = 0; attempt < limit; attempt++) {
        const candidate = candidates[Math.floor(random() * candidates.length)]!;
        const picked = attemptAt(candidate, 1);
        if (picked) return picked;
      }
      for (const candidate of sorted) {
        const picked = attemptAt(candidate, 6);
        if (picked) return picked;
      }
      if (sorted.length) {
        const candidate = sorted[0]!;
        const base = tierMin;
        const scaleX = base * scaleXRange[0]!;
        const scaleY = base * scaleYRange[0]!;
        const scaleZ = base * scaleZRange[0]!;
        const margin = Math.max(extent.x * scaleX, extent.y * scaleY) * 0.95;
        if (isPointInsideMidMesh(letterMidMesh, candidate.x, candidate.y, margin)) {
          return { point: candidate, base, scaleX, scaleY, scaleZ };
        }
      }
      return undefined;
    };
    const vertices = geometries[0]?.getAttribute('position');
    const posed = new Object3D();
    const vertex = new Vector3();
    const appendShard = (
      picked: { point: InteriorSamplePoint; base: number; scaleX: number; scaleY: number; scaleZ: number },
      tierIndex: number,
    ) => {
      const depth = depthMin + random() * (depthMax - depthMin);
      const angle = random() * TAU;
      const rotationX = (random() * 2 - 1) * tilt;
      const rotationY = (random() * 2 - 1) * tilt;
      posed.rotation.set(rotationX, rotationY, angle);
      posed.scale.set(picked.scaleX, picked.scaleY, picked.scaleZ);
      posed.updateMatrix();
      let lowZ = 0;
      let highZ = 0;
      if (!vertices) return false;
      const clearanceSq = picked.point.clearanceMeters ** 2;
      for (let index = 0; index < vertices.count; index++) {
        vertex.fromBufferAttribute(vertices, index).applyMatrix4(posed.matrix);
        // A disk within the outline keeps even the edges between vertices inside.
        if (vertex.x * vertex.x + vertex.y * vertex.y > clearanceSq) return false;
        lowZ = Math.min(lowZ, vertex.z);
        highZ = Math.max(highZ, vertex.z);
      }
      // Bound the rotated shard itself in depth, including its tips at maximum tilt.
      const lowestCenter = depthMin - lowZ + 1e-7;
      const highestCenter = depthMax - highZ - 1e-7;
      if (lowestCenter > highestCenter) return false;
      const z = clampValue(depth, lowestCenter, highestCenter);
      placements.push({
        x: picked.point.x, y: picked.point.y, z, scale: picked.base,
        angle, rotationX, rotationY,
        color: spec.palette[0]!,
        scaleX: picked.scaleX, scaleY: picked.scaleY, scaleZ: picked.scaleZ, tier: tierIndex,
        facetDir: randomFacetDir(),
      });
      return true;
    };
    const fillShards = (
      count: number, tier: { min: number; max: number }, tierIndex: number,
      candidates: readonly InteriorSamplePoint[], sorted: readonly InteriorSamplePoint[],
    ) => {
      for (let added = 0, attempt = 0; added < count && attempt < count * 12; attempt++) {
        const picked = pickShard(candidates, sorted, tier.min, tier.max);
        if (!picked) break;
        if (appendShard(picked, tierIndex)) added++;
      }
    };
    tiers.forEach((tier, index) => fillShards(tierCounts[index]!, tier, index, bottomPool, sortedBottom));
    const fleckTier = tiers[tiers.length - 1] ?? { min: 0.18, max: 0.34 };
    fillShards(fleckCount, fleckTier, Math.max(0, tiers.length - 1), fleckPool, sortedFlecks);
    paintPlacements(placements, spec, random);
    return groups;
  }

  const placements = groups[0]!;
  for (const point of cavity[spec.source]) {
    const model = geometries.length ? Math.floor(random() * geometries.length) : 0;
    const extent = radius[model] ?? { xy: 0.001, z: 0.001, sphere: 0.0012 };
    const [min, max] = spec.scaleRange ?? [.8, 1];
    const desired = min + random() * (max - min);
    const depth = Math.min(point.z - cavity.backZMaxMeters, .0045 - point.z);
    const cap = point.clearanceMm / 1000 * ratio;
    const scale = Math.min(desired, cap / (spec.source === 'clouds' ? extent.sphere : extent.xy), depth / extent.z);
    if (scale <= 0) continue;
    placements.push({
      ...point, scale, angle: random() * Math.PI * 2,
      color: spec.palette[Math.floor(random() * spec.palette.length)]!,
    });
  }
  return groups;
}

// Two irregular radial rings give each thin sheet 48 independently lit facets.
function createGoldLeafGeometry(prototype: number) {
  const random = pointRandom('gold-leaf', 617 + prototype);
  const segments = 16;
  const vertices = [0, 0, (random() - 0.5) * 0.42];
  const indices: number[] = [];
  const phase = prototype * 1.37;
  for (let ring = 0; ring < 2; ring++) {
    for (let segment = 0; segment < segments; segment++) {
      const angle = (segment + (random() - 0.5) * 0.57) * TAU / segments;
      const radius = ring === 0 ? 0.38 + 0.14 * random()
        : 0.81 + 0.12 * Math.sin(angle * (7 + prototype) + phase) + 0.07 * random();
      const x = radius * Math.cos(angle);
      const y = radius * Math.sin(angle);
      const z = 0.19 * Math.sin(x * 9 + y * 4 + phase) + 0.09 * Math.cos(y * 13 - x * 3)
        + (random() - 0.5) * 0.08;
      vertices.push(x, y, z);
    }
  }
  for (let segment = 0; segment < segments; segment++) {
    const a = segment + 1;
    const b = (segment + 1) % segments + 1;
    indices.push(0, a, b, a, a + segments, b, b, a + segments, b + segments);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createGoldLeafMaterial() {
  const material = new MeshStandardMaterial({
    flatShading: true, metalness: 0.56, roughness: 0.28, envMapIntensity: 0.75,
    side: DoubleSide, transparent: false, depthWrite: true,
  });
  material.customProgramCacheKey = () => 'lichera-volumetric-gold-leaf-v1';
  material.onBeforeCompile = shader => {
    shader.uniforms.resinGoldLeafGlint = { value: new Color('#FFE885') };
    shader.vertexShader = 'attribute vec3 aFacetDir;\nvarying vec3 vLeafFacet;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec3 leafFacet = aFacetDir;
        #ifdef USE_INSTANCING
          mat3 leafFrame = mat3(instanceMatrix);
          leafFacet = normalize(leafFrame[0]) * aFacetDir.x
            + normalize(leafFrame[1]) * aFacetDir.y + normalize(leafFrame[2]) * aFacetDir.z;
        #endif
        vLeafFacet = normalize(normalMatrix * leafFacet);
      `);
    shader.fragmentShader = 'varying vec3 vLeafFacet;\nuniform vec3 resinGoldLeafGlint;\n' + shader.fragmentShader
      .replace('#include <opaque_fragment>', `
        vec3 viewDir = normalize(vViewPosition);
        vec3 facet = normalize(vLeafFacet);
        vec3 halfA = normalize(viewDir + normalize(vec3(0.74, 0.51, 0.43)));
        vec3 halfB = normalize(viewDir + normalize(vec3(-0.67, -0.54, 0.51)));
        float flashA = pow(clamp(abs(dot(facet, halfA)), 0.0, 1.0), 32.0);
        float flashB = pow(clamp(abs(dot(facet, halfB)), 0.0, 1.0), 32.0);
        outgoingLight += resinGoldLeafGlint * clamp(0.44 * max(flashA, flashB), 0.0, 0.44);
        #include <opaque_fragment>
      `);
  };
  return material;
}

function jasmineSeamDistance(x: number, y: number) {
  return x - (0.0040 + 0.72 * y + Math.sin(y * 145) * 0.0016);
}

function placeGoldLeaves(mid: Mesh, letter: string, prototypes: readonly BufferGeometry[], jasmine = false) {
  const random = pointRandom(letter, 2507);
  const total = jasmine ? 95 + Math.floor(random() * 36) : 240 + Math.floor(random() * 31);
  const [goldCount, roseCount] = allocateShares(total, [0.81, 0.19]);
  const goldTiers = allocateShares(goldCount!, [0.22, 0.42, 0.36]);
  const points = sampleInteriorPointsFromMidMesh(mid, letter, 2200, 2509, { marginMeters: 0.00015 });
  const gold: InteriorSamplePoint[] = [];
  const seam: InteriorSamplePoint[] = [];
  const rose: InteriorSamplePoint[] = [];
  for (const point of points) {
    if (jasmine) {
      const distance = jasmineSeamDistance(point.x, point.y);
      if (distance >= -0.0025 && distance <= 0.0068) {
        (distance <= 0.0045 ? seam : gold).push(point);
      }
      continue;
    }
    // The shell uses the same clamped planar projection and smoothstep.
    const [u, v] = toUv(point.x, point.y);
    const t = Math.min(1, Math.max(0, (Math.min(1, Math.max(0, v)) - Math.min(1, Math.max(0, u)) + 0.14) / 0.28));
    const roseMask = t * t * (3 - 2 * t);
    (roseMask < 0.45 ? gold : roseMask <= 0.65 ? seam : rose).push(point);
  }
  const palette = ['#7A4505', '#CC8A0C', '#EBB124', '#FFD454'];
  const colors = shuffleInPlace(allocateShares(total, [0.22, 0.38, 0.28, 0.12])
    .flatMap((count, index) => Array<string>(count).fill(palette[index]!)), random);
  const volumes = prototypes.map((): Placement[] => []);
  const pose = new Object3D();
  const vertex = new Vector3();
  const tilt = Math.PI / 5;
  const facetMin = Math.cos(42 * Math.PI / 180);
  let placed = 0;
  function fill(pool: InteriorSamplePoint[], count: number, lo: number, hi: number, depth: number) {
    let added = 0;
    for (let attempt = 0; added < count && attempt < count * 48 && pool.length; attempt++) {
      const point = pool[Math.floor(random() * pool.length)]!;
      const radius = (lo + (hi - lo) * random()) / 2000;
      const scaleY = radius * (0.65 + 0.70 * random());
      const index = placed % prototypes.length;
      const vertices = prototypes[index]!.getAttribute('position');
      if (!isPointInsideMidMesh(mid, point.x, point.y, radius * 0.92)) continue;
      const angle = random() * TAU;
      const rotationX = (2 * random() - 1) * tilt;
      const rotationY = (2 * random() - 1) * tilt;
      pose.rotation.set(rotationX, rotationY, angle);
      pose.scale.set(radius, scaleY, radius);
      pose.updateMatrix();
      let xy = 0;
      let zExtent = 0;
      let fitsBorder = true;
      for (let i = 0; i < vertices.count; i++) {
        vertex.fromBufferAttribute(vertices, i).applyMatrix4(pose.matrix);
        if (jasmine) {
          const distance = jasmineSeamDistance(point.x + vertex.x, point.y + vertex.y);
          if (distance < -0.0030 || distance > 0.0072) {
            fitsBorder = false;
            break;
          }
        }
        xy = Math.max(xy, Math.hypot(vertex.x, vertex.y));
        zExtent = Math.max(zExtent, Math.abs(vertex.z));
      }
      if (!fitsBorder || point.clearanceMeters < xy + 0.0001) continue;
      const zLimit = Math.min(depth, (jasmine ? 0.0034 : 0.0036) - zExtent - 0.00001);
      // Jittered depth strata keep the two ends populated on every letter.
      const z = ((added + random()) / count * 2 - 1) * zLimit;
      const nz = facetMin + random() * (1 - facetMin);
      const phi = random() * TAU;
      const radial = Math.sqrt(1 - nz * nz);
      volumes[index]!.push({
        x: point.x, y: point.y, z, angle, rotationX, rotationY, scale: radius,
        scaleY, color: colors[placed]!, facetDir: [radial * Math.cos(phi), radial * Math.sin(phi), nz],
      });
      added++;
      placed++;
    }
    return added;
  }
  if (jasmine) {
    const [sheets, fine, taper] = allocateShares(total, [0.56, 0.26, 0.18]);
    const largeCount = fill(seam, sheets!, 1.0, 3.2, 0.0034);
    const fineCount = fill(seam, fine! + sheets! - largeCount, 0.45, 1.05, 0.0034);
    const taperCount = fill(gold, taper!, 0.40, 1.25, 0.0034);
    // Some silhouettes miss the outer taper. Keep their small flakes in the border.
    fill(seam, total - largeCount - fineCount - taperCount, 0.40, 1.0, 0.0034);
    return volumes;
  }
  fill(gold, goldTiers[0]!, 2.4, 4.0, 0.0035);
  fill(gold, goldTiers[1]!, 1.2, 2.2, 0.0035);
  fill(gold, goldTiers[2]!, 0.45, 1.05, 0.0035);
  const seamCount = seam.length ? Math.round(roseCount! * 0.72) : 0;
  fill(seam, seamCount, 0.35, 0.95, 0.0032);
  fill(rose.length ? rose : seam, roseCount! - seamCount, 0.35, 0.95, 0.0032);
  return volumes;
}

export function createHybridBatches() {
  const empty = new BufferGeometry();
  const placeholder = new MeshStandardMaterial();
  const idle = new Map<string, InstancedMesh>();
  let closed = false;
  return {
    acquire(path: string, geometry: BufferGeometry, material: MeshStandardMaterial, placements: readonly Placement[],
      capacity = inclusionBatchCapacity,
    ) {
      const mesh = idle.get(path) ?? new InstancedMesh(empty, placeholder, capacity);
      idle.delete(path);
      mesh.name = 'lichera-inclusions';
      const hasFacet = placements.some(placement => placement.facetDir !== undefined);
      if (hasFacet) {
        const wrapped = new BufferGeometry();
        for (const [name, attribute] of Object.entries(geometry.attributes)) {
          wrapped.setAttribute(name, attribute.clone());
        }
        const index = geometry.getIndex();
        if (index) wrapped.setIndex(index.clone());
        const facets = new Float32Array(placements.length * 3);
        placements.forEach((placement, instance) => {
          const dir = placement.facetDir ?? [0, 0, 1];
          facets[instance * 3] = dir[0];
          facets[instance * 3 + 1] = dir[1];
          facets[instance * 3 + 2] = dir[2];
        });
        wrapped.setAttribute('aFacetDir', new InstancedBufferAttribute(facets, 3));
        wrapped.computeBoundingBox();
        wrapped.computeBoundingSphere();
        mesh.geometry = wrapped;
        mesh.userData.ownedGeometry = wrapped;
      } else {
        delete mesh.userData.ownedGeometry;
        mesh.geometry = geometry;
      }
      mesh.material = material;
      mesh.count = placements.length;
      mesh.renderOrder = letterRenderOrder.inclusions;
      mesh.raycast = () => {};
      mesh.userData.isLicheraInclusion = true;
      const point = new Object3D();
      placements.forEach(({ x, y, z, scale, angle, color,
        scaleX, scaleY, scaleZ, rotationX, rotationY }, index) => {
        point.position.set(x,y,z);
        point.rotation.set(rotationX ?? 0, rotationY ?? 0, angle);
        point.scale.set(scaleX ?? scale, scaleY ?? scale, scaleZ ?? scale);
        point.updateMatrix();
        mesh.setMatrixAt(index, point.matrix);
        mesh.setColorAt(index, new Color(color));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingBox();
      mesh.computeBoundingSphere();
      return mesh;
    },
    release(path: string, mesh: InstancedMesh, recycle = true) {
      mesh.removeFromParent();
      mesh.count = 0;
      mesh.geometry = empty;
      const owned = mesh.userData.ownedGeometry as BufferGeometry | undefined;
      if (owned) {
        for (const attribute of Object.values(owned.attributes)) {
          (attribute as { dispose?: () => void }).dispose?.();
        }
        owned.getIndex()?.dispose();
        owned.dispose();
        delete mesh.userData.ownedGeometry;
      }
      mesh.material = placeholder;
      if (!recycle || closed || idle.has(path)) mesh.dispose();
      else idle.set(path, mesh);
    },
    dispose() {
      closed = true;
      idle.forEach(mesh => mesh.dispose());
      idle.clear();
      empty.dispose();
      placeholder.dispose();
    },
  };
}

export function decorateHybrid(
  object: Group, productId: string, colorId: string, recipe: LicheraRecipe, pin: AllowedColor,
  textures: ReadonlyMap<string, Texture>, inclusions: readonly BufferGeometry[], batches: ReturnType<typeof createHybridBatches>,
) {
  const nodes = letterMeshes(object);
  const paths = hybridTextures(recipe, colorId);
  const ref = (layer: string) => paths.maps.find(map => map.layer === layer)?.key ?? '';
  const back = recipe.letterBack;
  const mid = recipe.letterMid;
  const shell = recipe.letterFrontShell as ShellRecipe;
  const wrapped = !!shell.wrap;
  const showMid = mid.visible;
  const swirl = shell.wrap === 'pastel-smoke';
  const veilSmoke = shell.wrap === 'veil-smoke';
  const crystalEpoxy = shell.wrap === 'crystal-epoxy';
  const pearlIvory = shell.wrap === 'pearl-ivory';
  const roseSplit = shell.wrap === 'rose-split';
  const inlayKind: InlayKind | undefined = crystalEpoxy ? 'crystal-epoxy'
    : pearlIvory ? 'pearl-ivory' : roseSplit ? 'rose-split' : undefined;
  const midMap = showMid ? textures.get(ref('mid')) ?? null : null;
  const midMetalnessMap = showMid ? textures.get(ref('metalness')) ?? null : null;
  const shellMap = wrapped ? textures.get(ref('mid')) ?? null : null;
  const shellMetalnessMap = wrapped ? textures.get(ref('metalness')) ?? null : null;
  const mainInlayOpacity = mid.opacity ?? .96;
  const bodyHalfHeight = letterCavity(productId).bodyHeightMm / 2000;
  const materials = {
    top_eye_pin: new MeshPhysicalMaterial({ color: pin.hex, metalness: pin.metalness, roughness: pin.roughness }),
    letter_back: new MeshPhysicalMaterial({
      color: back.color ?? '#ffffff', opacity: back.opaque ? 1 : back.opacity ?? 1,
      roughness: back.roughness, metalness: back.metalness,
      map: textures.get(ref('back')) ?? null, transparent: !back.opaque,
      depthWrite: !!back.opaque || back.opacity === 1, side: DoubleSide, forceSinglePass: true,
      ...(back.opaque ? {
        clearcoat: back.clearcoat ?? 0, clearcoatRoughness: back.clearcoatRoughness ?? 0,
        ior: back.ior, envMapIntensity: back.envMapIntensity,
        emissive: back.emissive ? new Color(back.emissive) : new Color('#000000'),
        emissiveIntensity: back.emissiveIntensity ?? 0,
      } : {}),
    }),
    letter_mid: swirl && showMid
      ? createSwirlMaterial(shell, midMap, mid.opacity ?? .92)
      : veilSmoke && showMid
        ? createVeilSmokeMaterial(shell, midMap, .32, mid.opacity ?? .96)
        : inlayKind && showMid
          ? createInlayMaterial(inlayKind, 'main', shell, midMap, midMetalnessMap, mainInlayOpacity, mainInlayOpacity)
          : new MeshStandardMaterial({
            map: midMap,
            metalnessMap: midMetalnessMap,
            roughness: mid.roughness ?? .5, metalness: mid.metalness ?? 0, opacity: mid.opacity ?? 1,
            transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
          }),
    letter_front_shell: createShell(shell, colorId, shellMap, shellMetalnessMap, recipe.sideWall,
      recipe.letterMid.wrapping === 'mirrored-repeat', bodyHalfHeight),
  };
  if (back.starryMicroGlitter) applyStarryBackShader(materials.letter_back, back, colorId);
  const cutoff = { value: nodes.letter_front_shell.geometry.boundingBox!.max.y - .0001 };
  nodes.top_eye_pin.userData.resinPinCutoffY = cutoff;
  clipPin(materials.top_eye_pin, cutoff);
  const wave3BackVisible = shell.wrap === 'violet-allure' || shell.wrap === 'frozen'
    || shell.wrap === 'broken-crystal';
  nodes.letter_back.visible = !wrapped || wave3BackVisible;
  nodes.letter_mid.visible = showMid;
  nodes.letter_front_shell.visible = true;
  for (const name of Object.keys(nodes) as (keyof typeof nodes)[]) {
    nodes[name].material = materials[name];
    nodes[name].renderOrder = letterRenderOrder[name];
  }
  const extraMeshes: Mesh[] = [];
  const extraMaterials: Material[] = [];
  const extraGeometries: BufferGeometry[] = [];
  if (shell.wrap === 'dreamy-cloud') nodes.letter_front_shell.renderOrder = 4;
  if (shell.wrap === 'dreamy-cloud' && nodes.letter_front_shell.parent) {
    const rearMaterial = createRearVolumeMaterial(shell, colorId);
    const rearShell = new Mesh(nodes.letter_front_shell.geometry, rearMaterial);
    rearShell.name = 'letter_rear_volume';
    rearShell.position.copy(nodes.letter_front_shell.position);
    rearShell.quaternion.copy(nodes.letter_front_shell.quaternion);
    rearShell.scale.copy(nodes.letter_front_shell.scale);
    rearShell.visible = true;
    rearShell.renderOrder = 1;
    rearShell.raycast = () => {};
    nodes.letter_front_shell.parent.add(rearShell);
    extraMeshes.push(rearShell);
    extraMaterials.push(rearMaterial);
  }
  if (roseSplit && nodes.letter_front_shell.parent) {
    const innerMaterial = createRoseInnerGlassMaterial(shell);
    const innerGlass = nodes.letter_front_shell.clone();
    innerGlass.name = 'letter_inner_glass';
    innerGlass.material = innerMaterial;
    innerGlass.renderOrder = 1;
    innerGlass.raycast = () => {};
    nodes.letter_front_shell.parent.add(innerGlass);
    extraMeshes.push(innerGlass);
    extraMaterials.push(innerMaterial);
  }
  if (pearlIvory && nodes.letter_front_shell.parent) {
    const solidMaterial = createMilkySolidMaterial(shell, colorId, shellMap, shellMetalnessMap);
    const solidShell = new Mesh(nodes.letter_front_shell.geometry, solidMaterial);
    solidShell.name = 'letter_front_shell_solid';
    solidShell.position.copy(nodes.letter_front_shell.position);
    solidShell.quaternion.copy(nodes.letter_front_shell.quaternion);
    solidShell.scale.copy(nodes.letter_front_shell.scale);
    solidShell.visible = true;
    solidShell.renderOrder = 1;
    solidShell.raycast = () => {};
    nodes.letter_front_shell.parent.add(solidShell);
    extraMeshes.push(solidShell);
    extraMaterials.push(solidMaterial);
  }
  if (swirl && showMid && nodes.letter_mid.parent) {
    const sliceMaterial = createSwirlMaterial(shell, midMap, .35);
    extraMaterials.push(sliceMaterial);
    for (const [index, z] of [-0.0015, 0.0015].entries()) {
      const slice = nodes.letter_mid.clone();
      slice.name = `letter_mid_depth_${index + 1}`;
      slice.position.z += z;
      slice.material = sliceMaterial;
      slice.renderOrder = letterRenderOrder.letter_mid;
      slice.raycast = () => {};
      nodes.letter_mid.parent.add(slice);
      extraMeshes.push(slice);
    }
  } else if (veilSmoke && showMid && nodes.letter_mid.parent) {
    const parent = nodes.letter_mid.parent;
    const sliceMaterial = createVeilSmokeMaterial(shell, midMap, .10, .34);
    extraMaterials.push(sliceMaterial);
    const depths = [
      { z: 0.0022, du: 0.06, dv: -0.05 },
      { z: -0.0022, du: -0.05, dv: 0.06 },
    ];
    depths.forEach(({ z, du, dv }, index) => {
      const geometry = nodes.letter_mid.geometry.clone();
      const sourceUv = geometry.getAttribute('uv');
      const uv = new Float32Array(sourceUv.count * 2);
      for (let i = 0; i < sourceUv.count; i++) {
        uv[i * 2] = sourceUv.getX(i) + du;
        uv[i * 2 + 1] = sourceUv.getY(i) + dv;
      }
      geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
      extraGeometries.push(geometry);
      const slice = nodes.letter_mid.clone();
      slice.name = `letter_mid_depth_${index + 1}`;
      slice.geometry = geometry;
      slice.position.z += z;
      slice.scale.x *= .97;
      slice.scale.y *= .97;
      slice.material = sliceMaterial;
      slice.renderOrder = letterRenderOrder.letter_mid;
      slice.raycast = () => {};
      parent.add(slice);
      extraMeshes.push(slice);
    });
  } else if (inlayKind === 'crystal-epoxy' && showMid && nodes.letter_mid.parent) {
    const parent = nodes.letter_mid.parent;
    const sliceMaterial = createInlayMaterial(inlayKind, 'slice', shell, midMap, midMetalnessMap, .42, .58);
    extraMaterials.push(sliceMaterial);
    const depths = [{ z: 0.0020, du: 0.035, dv: -0.025 }, { z: -0.0020, du: -0.03, dv: 0.03 }];
    depths.forEach(({ z, du, dv }, index) => {
      const geometry = nodes.letter_mid.geometry.clone();
      const sourceUv = geometry.getAttribute('uv');
      const uv = new Float32Array(sourceUv.count * 2);
      for (let i = 0; i < sourceUv.count; i++) {
        uv[i * 2] = sourceUv.getX(i) + du;
        uv[i * 2 + 1] = sourceUv.getY(i) + dv;
      }
      geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
      extraGeometries.push(geometry);
      const slice = nodes.letter_mid.clone();
      slice.name = `letter_mid_depth_${index + 1}`;
      slice.geometry = geometry;
      slice.position.z += z;
      slice.scale.x *= .97;
      slice.scale.y *= .97;
      slice.material = sliceMaterial;
      slice.renderOrder = letterRenderOrder.letter_mid;
      slice.raycast = () => {};
      parent.add(slice);
      extraMeshes.push(slice);
    });
  }
  object.userData.licheraHybrid = true;
  const allocated: { path: string; mesh: InstancedMesh; material: MeshStandardMaterial }[] = [];
  if ((roseSplit || pearlIvory) && showMid && nodes.letter_mid.parent) {
    const prototypes = [0, 1, 2].map(createGoldLeafGeometry);
    extraGeometries.push(...prototypes);
    const volumes = placeGoldLeaves(nodes.letter_mid, letterForProduct(productId), prototypes, pearlIvory);
    volumes.forEach((placements, index) => {
      if (!placements.length) return;
      const material = createGoldLeafMaterial();
      const path = `procedural-gold-leaf:${index}`;
      const mesh = batches.acquire(path, prototypes[index]!, material, placements, 94);
      mesh.name = 'letter_gold_leaf';
      nodes.letter_mid.parent!.add(mesh);
      allocated.push({ path, mesh, material });
    });
  }
  const spec = recipe.inclusions;
  if (spec) {
    const group = new Group();
    if (isProceduralCotton(recipe)) {
      const prototypes = cottonProfiles.map((_, index) => createCottonCloudGeometry(index, spec.displacementRatio));
      extraGeometries.push(...prototypes);
      const positions = inclusionPlacements(productId, colorId, spec, prototypes, nodes.letter_mid);
      const capacity = Math.ceil((spec.instanceCountRange?.[1] ?? 7) / prototypes.length);
      positions.forEach((placements, index) => {
        if (!placements.length) return;
        for (const halo of [false, true]) {
          const material = createCottonMaterial(spec, halo);
          const scale = halo ? cottonHaloScale : cottonCoreScale;
          const path = `procedural-cotton:${colorId}:${index}:${halo ? 'halo' : 'core'}`;
          const layer = placements.map(placement => ({
            ...placement,
            z: placement.z + (halo ? cottonHaloOffset : 0),
            scaleX: placement.scaleX! * scale, scaleY: placement.scaleY! * scale, scaleZ: placement.scaleZ! * scale,
          }));
          const mesh = batches.acquire(path, prototypes[index]!, material, layer, capacity);
          if (halo) mesh.renderOrder = 3;
          group.add(mesh);
          allocated.push({ path, mesh, material });
        }
      });
    } else {
      const positions = inclusionPlacements(productId, colorId, spec, inclusions, nodes.letter_mid);
      spec.models.forEach((model, index) => {
        if (!positions[index]?.length) return;
        const material = spec.placementMode
          ? createGlintMaterial(spec, colorId)
          : new MeshStandardMaterial({
            roughness: spec.roughness, metalness: spec.metalness, transparent: true, depthWrite: true,
          });
        const path = inclusionPath(model);
        const mesh = batches.acquire(path, inclusions[index], material, positions[index]);
        group.add(mesh);
        allocated.push({ path, mesh, material });
      });
    }
    // GLB coordinates and inclusion translations share the normalised root.
    object.add(group);
  }
  return () => {
    for (const mesh of extraMeshes) mesh.removeFromParent();
    for (const material of extraMaterials) material.dispose();
    for (const geometry of extraGeometries) geometry.dispose();
    for (const { path, mesh, material } of allocated) {
      batches.release(path, mesh, !(roseSplit || pearlIvory));
      material.dispose();
    }
    for (const material of Object.values(materials)) material.dispose();
  };
}

export function inclusionGeometry(root: Group) {
  root.updateWorldMatrix(true, true);
  const mesh = root.getObjectByProperty('isMesh', true);
  if (!(mesh instanceof Mesh)) throw new Error('Empty LICHÉRA inclusion');
  const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  geometry.computeBoundingBox();
  if (geometry.boundingBox!.getSize(new Vector3()).lengthSq() === 0) {
    geometry.dispose();
    throw new Error('Empty LICHÉRA inclusion geometry');
  }
  return geometry;
}
