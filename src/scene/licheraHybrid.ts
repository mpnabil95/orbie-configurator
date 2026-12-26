import {
  BufferGeometry, Float32BufferAttribute, CanvasTexture, ClampToEdgeWrapping, Color, DoubleSide, FrontSide, Group, InstancedMesh,
  LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  MirroredRepeatWrapping, NoColorSpace, Object3D, RepeatWrapping, SRGBColorSpace, Texture, Vector3, type Material,
} from 'three';
import type { AllowedColor } from '../domain/controlledData';
import {
  inclusionPath, letterCavity, letterForProduct, letterRenderOrder, maxInclusionPoints, texturePath, type LicheraRecipe,
} from '../data/licheraHybridData';

const SIZE = 128;
const SEAM = 2 / SIZE;
const toUv = (x: number, y: number) => [.5 + x / .05, .5 - y / .05] as const;
const onClearSide = (u: number, v: number) => u >= v;

export function splitTexture(back: LicheraRecipe['letterBack']) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('LICHÉRA canvas unavailable');
  const image = context.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const clear = onClearSide(x, y);
      const hex = clear ? back.clearSideColor! : back.solidSideColor!;
      const opacity = clear ? back.clearSideOpacity! : back.solidSideOpacity!;
      const i = (y * SIZE + x) * 4;
      const rgb = Number.parseInt(hex.slice(1), 16);
      image.data.set([rgb >> 16, (rgb >> 8) & 255, rgb & 255, Math.round(opacity * 255)], i);
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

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
  return {
    maps,
    split: back.proceduralSplit === 'diagonal-half' ? 'split:' + colorId : undefined,
  };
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
}
type LicheraRecipeShell = LicheraRecipe['letterFrontShell'];
type InlayKind = 'crystal-epoxy' | 'pearl-ivory' | 'rose-split';
type InlayVariant = 'main' | 'slice';
const defaultFoilPalette = ['#4E2802', '#8F5105', '#D9930C', '#FFD64F'] as const;
const defaultFloralPalette = ['#C8AD7E', '#E4D1A9'] as const;
const defaultMilkyPalette = ['#C7BEB0', '#DDD5C6', '#EAE4D7'] as const;
const defaultRoseGlow = '#E86BA0';
const defaultRoseGlowRim = '#FFA8CE';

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
float resinMilkyTap(vec2 uv, vec2 uvMin, vec2 uvMax) {
  vec2 clampedUv = clamp(uv, uvMin, uvMax);
  float texAlpha = clamp(texture2D(map, clampedUv).a, 0.0, 1.0);
  float metalSample = clamp(texture2D(resinShellMetalnessMap, clampedUv).b, 0.0, 1.0);
  return texAlpha * (1.0 - smoothstep(0.25, 0.65, metalSample));
}
float resinMilkyRaw(vec2 uv, vec2 uvMin, vec2 uvMax) {
  vec2 clampedUv = clamp(uv, uvMin, uvMax);
  float texAlpha = clamp(texture2D(map, clampedUv).a, 0.0, 1.0);
  float metalSample = clamp(texture2D(resinShellMetalnessMap, clampedUv).b, 0.0, 1.0);
  return texAlpha * (1.0 - smoothstep(0.25, 0.65, metalSample));
}
float resinMilkyMask(vec2 uv, vec2 uvMin, vec2 uvMax, float radius) {
  float milky = 0.25 * resinMilkyTap(uv, uvMin, uvMax);
  milky += 0.125 * (
    resinMilkyTap(uv + vec2(radius, 0.0), uvMin, uvMax)
    + resinMilkyTap(uv - vec2(radius, 0.0), uvMin, uvMax)
    + resinMilkyTap(uv + vec2(0.0, radius), uvMin, uvMax)
    + resinMilkyTap(uv - vec2(0.0, radius), uvMin, uvMax)
  );
  float diagonal = radius * 0.7071068;
  milky += 0.0625 * (
    resinMilkyTap(uv + vec2(diagonal, diagonal), uvMin, uvMax)
    + resinMilkyTap(uv + vec2(diagonal, -diagonal), uvMin, uvMax)
    + resinMilkyTap(uv - vec2(diagonal, diagonal), uvMin, uvMax)
    + resinMilkyTap(uv - vec2(diagonal, -diagonal), uvMin, uvMax)
  );
  return milky;
}
#endif`;

const resinMilkySampleGlsl = `vec2 uvMin = mix(vec2(0.10), vec2(0.06), faceWeight);
      vec2 uvMax = mix(vec2(0.90), vec2(0.94), faceWeight);
      float frontMilkyMask = resinMilkyMask(vMapUv, uvMin, uvMax, 0.014);
      float sideMilkyMask = resinMilkyMask(vMapUv, vec2(0.12), vec2(0.88), 0.065);
      float effectiveMilkyMask = mix(sideMilkyMask, frontMilkyMask, faceWeight);
      float rawMilky = resinMilkyRaw(vMapUv, uvMin, uvMax);`;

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
  material.customProgramCacheKey = () => 'lichera-milky-solid-v3:' + colorId;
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
        vec2 goldUv = clamp(vMapUv, uvMin, uvMax);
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
        float goldGlint = pow(clamp(abs(dot(normalize(normal), normalize(geometryViewDir))), 0.0, 1.0), 10.0);
        outgoingLight += resinFoilGlint * (clamp(0.30 * goldGlint, 0.0, 0.55) * resinGoldWeight);
        #include <opaque_fragment>
      `);
  };
  return material;
}

function createShell(
  shell: ShellRecipe, colorId: string, map: Texture | null, metalnessMap: Texture | null,
  sideWall: LicheraRecipe['sideWall'], mirroredSideWrap: boolean,
) {
  if (shell.wrap && !sideWall) throw new Error('Missing LICHÉRA side-wall configuration: ' + colorId);
  const material = new MeshPhysicalMaterial({
    color: shell.color, opacity: shell.opaque ? 1 : shell.opacity,
    roughness: shell.roughness, clearcoat: shell.clearcoat, clearcoatRoughness: shell.clearcoatRoughness,
    ior: shell.ior, envMapIntensity: shell.envMapIntensity, specularIntensity: shell.specularIntensity,
    side: FrontSide, transparent: !shell.opaque, depthWrite: !!shell.opaque,
    metalness: shell.metalness ?? 0, map, metalnessMap,
  });
  material.customProgramCacheKey = () => 'lichera-epoxy-v8:' + colorId;
  material.onBeforeCompile = shader => {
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
      if (shell.wrap === 'rose-split') {
        shader.uniforms.resinEdgeClear = { value: new Color(shell.clearRim ?? '#FFF6E5') };
        shader.uniforms.resinRoseGlow = { value: new Color(shell.roseGlowColor ?? defaultRoseGlow) };
        shader.uniforms.resinRoseGlowRim = { value: new Color(shell.roseGlowRimColor ?? defaultRoseGlowRim) };
      }
      if (shell.wrap === 'galaxy-obsidian') {
        shader.uniforms.resinGalaxyObsidian = { value: new Color(palette[0] ?? '#04070B') };
        shader.uniforms.resinGalaxyDeep = { value: new Color(palette[1] ?? '#062538') };
        shader.uniforms.resinGalaxyOcean = { value: new Color(palette[2] ?? '#005A7E') };
        shader.uniforms.resinGalaxyCyan = { value: new Color(palette[3] ?? '#058AB3') };
        shader.uniforms.resinGalaxyBright = { value: new Color(palette[4] ?? '#18A4C8') };
        shader.uniforms.resinGalaxyGlow = { value: new Color(palette[2] ?? '#005A7E') };
      }
      const extraUniforms = [
        wave2 ? 'uniform vec3 resinGoldBase, resinGoldHighlight;' : '',
        shell.wrap === 'crystal-epoxy' ? 'uniform vec3 resinCrystalGlow, resinCrystalSideGlow;' : '',
        shell.wrap === 'crystal-epoxy' || shell.wrap === 'pearl-ivory'
          ? 'uniform sampler2D resinShellMetalnessMap;' : '',
        shell.wrap === 'pearl-ivory'
          ? 'uniform vec3 resinMarbleShadow, resinMarbleMid, resinMarbleLight;\n' + goldFoilRampGlsl : '',
        shell.wrap === 'rose-split'
          ? 'uniform vec3 resinEdgeClear, resinRoseGlow, resinRoseGlowRim;' : '',
        shell.wrap === 'galaxy-obsidian'
          ? 'uniform vec3 resinGalaxyObsidian, resinGalaxyDeep, resinGalaxyOcean, resinGalaxyCyan, resinGalaxyBright, resinGalaxyGlow;'
          : '',
      ].filter(Boolean).join('\n');
      const composite = {
        'emerald-smoke': `
          float sideTexAlpha = sideSample.a;
          float sideDensity = clamp(sideTexAlpha, 0.0, 1.0);
          float sw = smoothstep(0.05, 0.88, pow(clamp(sideDensity, 0.0, 1.0), 1.08));
          vec3 sideSmoke = resinVeilRamp(sw);
          float sideCoverage = smoothstep(0.05, 0.42, sideArtifact.a) * sideBlend;
          diffuseColor.rgb = mix(diffuseColor.rgb, sideSmoke, sideCoverage);
          diffuseColor.a = mix(max(diffuseColor.a, 0.04), max(diffuseColor.a, resinSideWallOpacity), sideCoverage);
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
          vec2 planarUv = clamp(vMapUv, uvMin, uvMax);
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
          vec2 planarUv = clamp(vMapUv, vec2(0.0), vec2(1.0));
          float splitVal = planarUv.y - planarUv.x;
          float roseMask = smoothstep(-0.14, 0.14, splitVal);
          float resinRoseMask = roseMask;
          vec3 faceColor = mix(diffuse, resinPigmentTint, roseMask);
          float faceAlpha = mix(opacity, resinPigmentOpacity, roseMask);
          vec3 sideColor = mix(diffuse, resinSideWallBase, roseMask);
          float sideAlpha = mix(0.22, resinSideWallOpacity, roseMask);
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
      }[shell.wrap];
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
        ${shell.wrap === 'emerald-smoke' ? `
        vec3 resinVeilRamp(float s) {
          vec3 color = mix(resinDeep, resinJade, smoothstep(0.0, 0.30, s));
          color = mix(color, resinMint, smoothstep(0.30, 0.49, s));
          color = mix(color, resinPigmentTint, smoothstep(0.49, 0.68, s));
          color = mix(color, resinPearl, smoothstep(0.68, 0.88, s));
          color = mix(color, resinPearlHighlight, smoothstep(0.88, 1.0, s));
          return color;
        }` : ''}
      ` + shader.fragmentShader
        .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + (shell.wrap === 'pearl-ivory' ? resinMilkyMaskGlsl : ''))
        .replace('#include <map_fragment>', `
        float faceWeight = smoothstep(${shell.wrap === 'pearl-ivory' ? '0.35, 0.72' : '0.25, 0.60'}, abs(vLocalNormal.z));
        float resinFace = faceWeight;
        float sideWeight = 1.0 - faceWeight;
        diffuseColor.rgb = mix(diffuseColor.rgb, resinSideWallBase, sideWeight);
        #ifdef USE_MAP
          ${shell.wrap === 'pearl-ivory' ? resinMilkySampleGlsl : ''}
          vec4 frontSample = texture2D(map, vMapUv);
          ${shell.wrap === 'pearl-ivory' ? '' : `
          vec2 sideUv = abs(vLocalNormal.x) >= abs(vLocalNormal.y)
            ? vec2(vLocalPos.z / 0.05 + 0.35, vLocalPos.y / 0.05 + 0.5)
            : vec2(vLocalPos.x / 0.05 + 0.5, vLocalPos.z / 0.05 + 0.35);
          sideUv = resinWrapSideUv(sideUv);
          vec4 sideSample = texture2D(map, sideUv);
          vec4 sideArtifact = vec4(sideSample.rgb, sideSample.a * resinSideWallOpacity);
          float sideBlend = sideWeight * resinSideWallMotifStrength;
          `}
          ${composite}
        #endif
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
      float resinFresnel = pow(clamp(1.0 - abs(dot(normalize(normal), normalize(geometryViewDir))), 0.0, 1.0), 2.4);
      ${shell.opaque ? '' : shell.wrap === 'pearl-ivory'
        ? 'diffuseColor.a = mix(diffuseColor.a, max(diffuseColor.a, resinEdgeAlpha), resinFresnel);'
        : 'diffuseColor.a = mix(diffuseColor.a, max(diffuseColor.a, resinEdgeAlpha), resinFresnel);'}
      outgoingLight += ${shell.wrap === 'rose-split'
        ? 'mix(resinEdgeClear, resinEdge, resinRoseMask) * (0.16 * resinReflectivity * resinFresnel + mix(0.50, resinSideWallFresnelBoost, resinRoseMask) * resinFresnel * sideWeight)'
        : shell.wrap
          ? 'resinEdge * (0.16 * resinReflectivity * resinFresnel + resinSideWallFresnelBoost * resinFresnel * sideWeight)'
          : 'resinEdge * (0.16 * resinReflectivity * resinFresnel)'};${shell.wrap === 'crystal-epoxy'
        ? `\n      outgoingLight += resinCrystalGlow * (0.12 * faceWeight);
      outgoingLight += resinCrystalSideGlow * (0.22 * sideWeight);` : ''}${shell.wrap === 'galaxy-obsidian'
        ? '\n      outgoingLight += resinGalaxyGlow * (0.08 * resinGalaxyBlue);' : ''}${shell.wrap === 'rose-split'
        ? `\n      float roseGlowMix = clamp(resinFresnel + 0.85 * sideWeight, 0.0, 1.0);
      outgoingLight += mix(resinRoseGlow * 0.28, resinRoseGlowRim * 0.42, roseGlowMix) * resinRoseMask;` : ''}
      vec3 resinSpecular = totalSpecular;
      #ifdef USE_CLEARCOAT
        resinSpecular += (clearcoatSpecularDirect + clearcoatSpecularIndirect) * material.clearcoat;
      #endif
      #include <opaque_fragment>
      ${shell.opaque ? '' : shell.wrap === 'pearl-ivory'
        ? `float specLum = dot(resinSpecular, vec3(0.2126, 0.7152, 0.0722));
      gl_FragColor.a = max(gl_FragColor.a, clamp(specLum * 0.95, 0.0, 0.50));`
        : `float specLum = dot(resinSpecular, vec3(0.2126, 0.7152, 0.0722));
      gl_FragColor.a = max(gl_FragColor.a, clamp(specLum * 0.95, 0.0, 0.92));`}
      gl_FragColor.a = clamp(gl_FragColor.a, 0.0, 1.0);
    `);
  };
  return material;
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
  const palette = shell.palette ?? [];
  material.customProgramCacheKey = () => 'lichera-veil-smoke-v1';
  material.onBeforeCompile = shader => {
    shader.uniforms.resinDeep = { value: new Color(palette[0] ?? '#09382C') };
    shader.uniforms.resinJade = { value: new Color(palette[1] ?? '#146652') };
    shader.uniforms.resinMint = { value: new Color(palette[2] ?? '#2F9E7E') };
    shader.uniforms.resinPigmentTint = { value: new Color(shell.pigmentTint ?? '#76CCB2') };
    shader.uniforms.resinPearl = { value: new Color(shell.pearlColor ?? '#C6EFE2') };
    shader.uniforms.resinPearlHighlight = { value: new Color(shell.pearlHighlight ?? '#F4FFFB') };
    shader.uniforms.resinVeilOpacityLow = { value: lowOpacity };
    shader.uniforms.resinVeilOpacityHigh = { value: highOpacity };
    shader.fragmentShader = `
      uniform vec3 resinDeep, resinJade, resinMint, resinPigmentTint, resinPearl, resinPearlHighlight;
      uniform float resinVeilOpacityLow, resinVeilOpacityHigh;
      vec3 resinVeilRamp(float s) {
        vec3 color = mix(resinDeep, resinJade, smoothstep(0.0, 0.30, s));
        color = mix(color, resinMint, smoothstep(0.30, 0.49, s));
        color = mix(color, resinPigmentTint, smoothstep(0.49, 0.68, s));
        color = mix(color, resinPearl, smoothstep(0.68, 0.88, s));
        color = mix(color, resinPearlHighlight, smoothstep(0.88, 1.0, s));
        return color;
      }
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      float density = 0.0;
      #ifdef USE_MAP
        density = clamp(texture2D(map, vMapUv).a, 0.0, 1.0);
      #endif
      float s = smoothstep(0.05, 0.88, pow(clamp(density, 0.0, 1.0), 1.08));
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
  material.customProgramCacheKey = () => `lichera-inlay-v4:${kind}:${variant}`;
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
    shader.vertexShader = 'varying vec3 resinInlayNormal;\nvarying vec3 vViewDir;\nvarying vec3 vLocalPos;\n'
      + shader.vertexShader
        .replace('#include <begin_vertex>',
          '#include <begin_vertex>\nresinInlayNormal = normalMatrix * normal;\nvLocalPos = position;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvViewDir = -mvPosition.xyz;');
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
        float metalMask = smoothstep(0.40, 0.56, rawMetal);
        vec3 goldColor = resinGoldFoil(inlaySample.rgb, perturbNormal, viewDir);
        float inlayOpacity = mix(resinInlayOpacityLow, resinInlayOpacityHigh, metalMask);
        diffuseColor.rgb = goldColor;
        ${variant === 'main' ? `
        float baseAlpha = step(0.12, texAlpha) * smoothstep(0.18, 0.46, texAlpha) * inlayOpacity;
        diffuseColor.a = baseAlpha * metalMask;
        ` : `
        float sparseNoise = resinFbm(vLocalPos.xy * 140.0 + inlayUv * 6.0);
        float sparseVariation = 0.35 + 0.65 * smoothstep(0.30, 0.75, sparseNoise);
        float sliceAlpha = step(0.12, texAlpha) * smoothstep(0.18, 0.46, texAlpha) * inlayOpacity;
        sliceAlpha *= smoothstep(0.42, 0.75, rawMetal) * sparseVariation;
        diffuseColor.a = sliceAlpha;
        `}
      `,
      'rose-split': `
        vec3 goldColor = resinGoldFoil(inlaySample.rgb, perturbNormal, viewDir);
        diffuseColor.rgb = goldColor;
        float metalMask = smoothstep(0.14, 0.52, rawMetal);
        float inlayOpacity = mix(resinInlayOpacityLow, resinInlayOpacityHigh, metalMask);
        ${variant === 'main' ? `
        diffuseColor.a = smoothstep(0.14, 0.52, texAlpha) * inlayOpacity;
        ` : `
        float sliceField = sin(inlayUv.x * 31.0 - inlayUv.y * 23.0
            + vLocalPos.x * 310.0 + vLocalPos.y * 140.0)
          * cos(vLocalPos.y * 280.0 - vLocalPos.x * 170.0 + inlayUv.y * 19.0);
        float sliceFragment = smoothstep(0.18, 0.55, sliceField);
        float sliceAlpha = smoothstep(0.45, 0.85, texAlpha) * sliceFragment * inlayOpacity;
        diffuseColor.a = sliceAlpha;
        `}
      `,
    }[kind];
    shader.fragmentShader = `
      uniform vec3 resinFloralColor, resinFloralHighlight;
      uniform float resinInlayOpacityLow, resinInlayOpacityHigh;
      uniform sampler2D resinMetalnessMap;
      varying vec3 resinInlayNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      ${goldFoilSparkleGlsl}
      ${kind === 'rose-split' ? '' : resinNoiseGlsl}
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      vec4 inlaySample = vec4(1.0);
      float texAlpha = 0.0;
      float rawMetal = 0.0;
      vec2 inlayUv = vec2(0.5);
      #ifdef USE_MAP
        inlayUv = ${inlayUv};
        inlaySample = texture2D(map, inlayUv);
        texAlpha = clamp(inlaySample.a, 0.0, 1.0);
        rawMetal = clamp(texture2D(resinMetalnessMap, inlayUv).b, 0.0, 1.0);
      #endif
      float texLuma = dot(inlaySample.rgb, vec3(0.2126, 0.7152, 0.0722));
      vec3 viewDir = normalize(vViewDir);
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
  let seed = offset;
  for (const char of letter + colorId) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

interface Placement {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly scale: number;
  readonly angle: number;
  readonly color: string;
}

export function inclusionPlacements(
  productId: string, colorId: string, spec: NonNullable<LicheraRecipe['inclusions']>, geometries: readonly BufferGeometry[],
) {
  const cavity = letterCavity(productId);
  const random = seededRandom(letterForProduct(productId), colorId, spec.seedOffset);
  const groups: Placement[][] = geometries.map(() => []);
  const radius = geometries.map(geometry => {
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    return {
      xy: Math.hypot(Math.max(-box.min.x, box.max.x), Math.max(-box.min.y, box.max.y)),
      z: Math.max(-box.min.z, box.max.z),
      sphere: geometry.boundingSphere!.radius + geometry.boundingSphere!.center.length(),
    };
  });
  for (const point of cavity[spec.source]) {
    const [u, v] = toUv(point.x, point.y);
    if (spec.diagonalFilter === 'clear-half-plus-seam' && !onClearSide(u + SEAM, v)) continue;
    const model = Math.floor(random() * groups.length);
    const extent = radius[model];
    const [min, max] = spec.scaleRange ?? [.8, 1];
    const desired = min + random() * (max - min);
    // Keep the parts clear of the back layer and the inside of the front shell.
    const depth = Math.min(point.z - cavity.backZMaxMeters, .0045 - point.z);
    const cap = point.clearanceMm / 1000 * (spec.maxRadiusToClearanceRatio ?? .9);
    const scale = Math.min(desired, cap / (spec.source === 'clouds' ? extent.sphere : extent.xy), depth / extent.z);
    if (scale <= 0) continue;
    groups[model].push({ ...point, scale, angle: random() * Math.PI * 2,
      color: spec.palette[Math.floor(random() * spec.palette.length)] });
  }
  return groups;
}

export function createHybridBatches() {
  const empty = new BufferGeometry();
  const placeholder = new MeshStandardMaterial();
  const idle = new Map<string, InstancedMesh>();
  let closed = false;
  return {
    acquire(path: string, geometry: BufferGeometry, material: MeshStandardMaterial, placements: readonly Placement[]) {
      const mesh = idle.get(path) ?? new InstancedMesh(empty, placeholder, maxInclusionPoints);
      idle.delete(path);
      mesh.name = 'lichera-inclusions';
      mesh.geometry = geometry;
      mesh.material = material;
      mesh.count = placements.length;
      mesh.renderOrder = letterRenderOrder.inclusions;
      mesh.raycast = () => {};
      mesh.userData.isLicheraInclusion = true;
      const point = new Object3D();
      placements.forEach(({ x, y, z, scale, angle, color }, index) => {
        point.position.set(x,y,z);
        point.rotation.z = angle;
        point.scale.setScalar(scale);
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
    release(path: string, mesh: InstancedMesh) {
      mesh.removeFromParent();
      mesh.count = 0;
      mesh.geometry = empty;
      mesh.material = placeholder;
      if (closed || idle.has(path)) mesh.dispose();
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
  const veilSmoke = shell.wrap === 'emerald-smoke';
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
  const materials = {
    top_eye_pin: new MeshPhysicalMaterial({ color: pin.hex, metalness: pin.metalness, roughness: pin.roughness }),
    letter_back: new MeshPhysicalMaterial({
      color: back.color ?? '#ffffff', opacity: back.opacity ?? 1, roughness: back.roughness, metalness: back.metalness,
      map: textures.get(paths.split ?? ref('back')) ?? null, transparent: true,
      depthWrite: back.opacity === 1, side: DoubleSide, forceSinglePass: true,
    }),
    letter_mid: swirl && showMid
      ? createSwirlMaterial(shell, midMap, mid.opacity ?? .92)
      : veilSmoke && showMid
        ? createVeilSmokeMaterial(shell, midMap, .76, mid.opacity ?? .96)
        : inlayKind && showMid
          ? createInlayMaterial(inlayKind, 'main', shell, midMap, midMetalnessMap, mainInlayOpacity, mainInlayOpacity)
          : new MeshStandardMaterial({
            map: midMap,
            metalnessMap: midMetalnessMap,
            roughness: mid.roughness ?? .5, metalness: mid.metalness ?? 0, opacity: mid.opacity ?? 1,
            transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
          }),
    letter_front_shell: createShell(shell, colorId, shellMap, shellMetalnessMap, recipe.sideWall,
      recipe.letterMid.wrapping === 'mirrored-repeat'),
  };
  const cutoff = { value: nodes.letter_front_shell.geometry.boundingBox!.max.y - .0001 };
  nodes.top_eye_pin.userData.resinPinCutoffY = cutoff;
  clipPin(materials.top_eye_pin, cutoff);
  nodes.letter_back.visible = !wrapped;
  nodes.letter_mid.visible = showMid;
  nodes.letter_front_shell.visible = true;
  for (const name of Object.keys(nodes) as (keyof typeof nodes)[]) {
    nodes[name].material = materials[name];
    nodes[name].renderOrder = letterRenderOrder[name];
  }
  const extraMeshes: Mesh[] = [];
  const extraMaterials: Material[] = [];
  const extraGeometries: BufferGeometry[] = [];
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
    const sliceMaterial = createVeilSmokeMaterial(shell, midMap, .16, .34);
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
  } else if (inlayKind && showMid && nodes.letter_mid.parent) {
    const parent = nodes.letter_mid.parent;
    const sliceLow = crystalEpoxy ? .42 : .55;
    const sliceHigh = crystalEpoxy ? .58 : .55;
    const sliceMaterial = createInlayMaterial(inlayKind, 'slice', shell, midMap, midMetalnessMap, sliceLow, sliceHigh);
    extraMaterials.push(sliceMaterial);
    const depths = crystalEpoxy
      ? [{ z: 0.0020, du: 0.035, dv: -0.025 }, { z: -0.0020, du: -0.03, dv: 0.03 }]
      : pearlIvory
        ? [{ z: 0.0020, du: 0.018, dv: -0.015 }, { z: -0.0020, du: -0.015, dv: 0.018 }]
        : [{ z: 0.0018, du: 0.025, dv: -0.02 }, { z: -0.0018, du: -0.02, dv: 0.025 }];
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
  const spec = recipe.inclusions;
  if (spec) {
    const group = new Group();
    const positions = inclusionPlacements(productId, colorId, spec, inclusions);
    spec.models.forEach((model, index) => {
      if (!positions[index].length) return;
      const material = new MeshStandardMaterial({
        roughness: spec.roughness, metalness: spec.metalness, transparent: true, depthWrite: true,
      });
      const path = inclusionPath(model);
      const mesh = batches.acquire(path, inclusions[index], material, positions[index]);
      group.add(mesh);
      allocated.push({ path, mesh, material });
    });
    // GLB coordinates and inclusion translations share the normalised root.
    object.add(group);
  }
  return () => {
    for (const mesh of extraMeshes) mesh.removeFromParent();
    for (const material of extraMaterials) material.dispose();
    for (const geometry of extraGeometries) geometry.dispose();
    for (const { path, mesh, material } of allocated) {
      batches.release(path, mesh);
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
