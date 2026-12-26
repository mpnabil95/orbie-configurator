import {
  BufferGeometry, Float32BufferAttribute, CanvasTexture, ClampToEdgeWrapping, Color, DoubleSide, FrontSide, Group, InstancedMesh,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, MirroredRepeatWrapping, NoColorSpace, Object3D,
  RepeatWrapping, SRGBColorSpace, Texture, Vector3,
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
  readonly wrap?: 'emerald-smoke' | 'pastel-smoke' | 'flowers-and-foil';
  readonly opaque?: boolean;
  readonly palette?: readonly string[];
  readonly pigmentOpacity?: number;
  readonly pigmentTint?: string;
  readonly metalness?: number;
  readonly pearlColor?: string;
  readonly pearlHighlight?: string;
}
type LicheraRecipeShell = LicheraRecipe['letterFrontShell'];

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
  material.customProgramCacheKey = () => 'lichera-epoxy-v4:' + colorId;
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
      }[shell.wrap];
      shader.fragmentShader = `
        varying vec3 vLocalPos;
        varying vec3 vLocalNormal;
        uniform vec3 resinDeep, resinJade, resinMint, resinPigmentTint, resinPearl, resinPearlHighlight, resinSideWallBase;
        uniform float resinPigmentOpacity, resinSideWallMotifStrength, resinSideWallOpacity,
          resinSideWallMetalnessScale, resinSideWallFresnelBoost, resinSideWallMirrored;
        vec2 resinWrapSideUv(vec2 uv) {
          vec2 repeated = fract(uv);
          vec2 mirrored = 1.0 - abs(mod(uv, 2.0) - 1.0);
          return mix(repeated, mirrored, resinSideWallMirrored);
        }
        ${shell.wrap === 'emerald-smoke' ? `
        vec3 resinVeilRamp(float s) {
          vec3 color = mix(resinDeep, resinJade, smoothstep(0.0, 0.30, s));
          color = mix(color, resinMint, smoothstep(0.30, 0.49, s));
          color = mix(color, resinPigmentTint, smoothstep(0.49, 0.68, s));
          color = mix(color, resinPearl, smoothstep(0.68, 0.88, s));
          color = mix(color, resinPearlHighlight, smoothstep(0.88, 1.0, s));
          return color;
        }` : ''}
      ` + shader.fragmentShader.replace('#include <map_fragment>', `
        float faceWeight = smoothstep(0.25, 0.60, abs(vLocalNormal.z));
        float resinFace = faceWeight;
        float sideWeight = 1.0 - faceWeight;
        diffuseColor.rgb = mix(diffuseColor.rgb, resinSideWallBase, sideWeight);
        #ifdef USE_MAP
          vec4 frontSample = texture2D(map, vMapUv);
          vec2 sideUv = abs(vLocalNormal.x) >= abs(vLocalNormal.y)
            ? vec2(vLocalPos.z / 0.05 + 0.35, vLocalPos.y / 0.05 + 0.5)
            : vec2(vLocalPos.x / 0.05 + 0.5, vLocalPos.z / 0.05 + 0.35);
          sideUv = resinWrapSideUv(sideUv);
          vec4 sideSample = texture2D(map, sideUv);
          vec4 sideArtifact = vec4(sideSample.rgb, sideSample.a * resinSideWallOpacity);
          float sideBlend = sideWeight * resinSideWallMotifStrength;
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
      float resinFresnel = pow(1.0 - clamp(abs(dot(normal, geometryViewDir)), 0.0, 1.0), 2.4);
      ${shell.opaque ? '' : 'diffuseColor.a = mix(diffuseColor.a, max(diffuseColor.a, resinEdgeAlpha), resinFresnel);'}
      outgoingLight += ${shell.wrap
        ? 'resinEdge * (0.16 * resinReflectivity * resinFresnel + resinSideWallFresnelBoost * resinFresnel * sideWeight)'
        : 'resinEdge * (0.16 * resinReflectivity * resinFresnel)'};
      vec3 resinSpecular = totalSpecular;
      #ifdef USE_CLEARCOAT
        resinSpecular += (clearcoatSpecularDirect + clearcoatSpecularIndirect) * material.clearcoat;
      #endif
      #include <opaque_fragment>
      ${shell.opaque ? '' : `float specLum = dot(resinSpecular, vec3(0.2126, 0.7152, 0.0722));
      gl_FragColor.a = max(gl_FragColor.a, clamp(specLum * 0.95, 0.0, 0.92));`}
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
      swirlColor = pow(swirlColor, vec3(1.18));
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
  const midMap = showMid ? textures.get(ref('mid')) ?? null : null;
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
        : new MeshStandardMaterial({
          map: midMap,
          metalnessMap: showMid ? textures.get(ref('metalness')) ?? null : null,
          roughness: mid.roughness ?? .5, metalness: mid.metalness ?? 0, opacity: mid.opacity ?? 1,
          transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
        }),
    letter_front_shell: createShell(shell, colorId, wrapped ? textures.get(ref('mid')) ?? null : null,
      wrapped ? textures.get(ref('metalness')) ?? null : null, recipe.sideWall,
      recipe.letterMid.wrapping === 'mirrored-repeat'),
  };
  const cutoff = { value: nodes.letter_front_shell.geometry.boundingBox!.max.y - .0001 };
  nodes.top_eye_pin.userData.resinPinCutoffY = cutoff;
  clipPin(materials.top_eye_pin, cutoff);
  nodes.letter_back.visible = !wrapped;
  nodes.letter_mid.visible = showMid;
  for (const name of Object.keys(nodes) as (keyof typeof nodes)[]) {
    nodes[name].material = materials[name];
    nodes[name].renderOrder = letterRenderOrder[name];
  }
  const extraMeshes: Mesh[] = [];
  const extraMaterials: MeshBasicMaterial[] = [];
  const extraGeometries: BufferGeometry[] = [];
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
