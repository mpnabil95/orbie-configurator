import { chainAssemblyFixture } from '../test/chainAssemblyFixture';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { Box3, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, type MeshPhysicalMaterial, type BufferGeometry, type MeshStandardMaterial, FrontSide, ShaderLib, SRGBColorSpace, NoColorSpace, ClampToEdgeWrapping, RepeatWrapping, MirroredRepeatWrapping, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, type Material, Object3D, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildCatalogProjection } from '../domain/catalogProjection';
import { attachComponent, setInstanceColor } from '../domain/semanticCommands';
import { restoreSavedDesignV3 } from '../domain/savedDesignRestore';
import { createAssembly } from './sceneView';
import { letterCavity, licheraRecipe } from '../data/licheraHybridData';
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

it('Pass 17 hooks the real WebGL2 templates for Jasmine Pass A/B/interior and Golden Flower shell', async () => {
  const { provider } = setup();
  const productId = 'charm-lichera-letter-a';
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
float resinMilkyTap(vec2 uv, vec2 uvMin, vec2 uvMax) {`);
      expect(passAShader.fragmentShader).toContain(
        'float faceWeight = smoothstep(0.35, 0.72, abs(vLocalNormal.z));',
      );
      expect(passAShader.fragmentShader).toContain(
        'vec2 uvMin = mix(vec2(0.10), vec2(0.06), faceWeight);',
      );
      expect(passAShader.fragmentShader).toContain(
        'vec2 uvMax = mix(vec2(0.90), vec2(0.94), faceWeight);',
      );
      expect(passAShader.fragmentShader).toContain(
        'float frontMilkyMask = resinMilkyMask(vMapUv, uvMin, uvMax, 0.014);',
      );
      expect(passAShader.fragmentShader).toContain(
        'float sideMilkyMask = resinMilkyMask(vMapUv, vec2(0.12), vec2(0.88), 0.065);',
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
        'float goldGlint = pow(clamp(abs(dot(normalize(normal), normalize(geometryViewDir))), 0.0, 1.0), 10.0);',
      );
      expect(passAShader.fragmentShader).toContain(
        'outgoingLight += resinFoilGlint * (clamp(0.30 * goldGlint, 0.0, 0.55) * resinGoldWeight);',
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
float resinMilkyTap(vec2 uv, vec2 uvMin, vec2 uvMax) {`);
      expect(passBShader.fragmentShader).toContain(
        'float faceWeight = smoothstep(0.35, 0.72, abs(vLocalNormal.z));',
      );
      expect(passBShader.fragmentShader).toContain(
        'vec2 uvMin = mix(vec2(0.10), vec2(0.06), faceWeight);',
      );
      expect(passBShader.fragmentShader).toContain(
        'vec2 uvMax = mix(vec2(0.90), vec2(0.94), faceWeight);',
      );
      expect(passBShader.fragmentShader).toContain(
        'float frontMilkyMask = resinMilkyMask(vMapUv, uvMin, uvMax, 0.014);',
      );
      expect(passBShader.fragmentShader).toContain(
        'float sideMilkyMask = resinMilkyMask(vMapUv, vec2(0.12), vec2(0.88), 0.065);',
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
      expect(midShader.vertexShader).toContain('vViewDir = -mvPosition.xyz;');
      for (const name of ['vLocalPos', 'resinInlayNormal', 'vViewDir']) assertVarying(midShader, name);
      expect(midShader.fragmentShader).not.toContain('#include <map_fragment>');
      expect(midShader.fragmentShader).toContain('vec4 inlaySample = vec4(1.0);');
      expect(midShader.fragmentShader).toContain('vec3 viewDir = normalize(vViewDir);');
      for (const name of [
        'resinFoilShadow', 'resinFoilAmber', 'resinFoilGold', 'resinFoilGlint',
        'resinFloralColor', 'resinFloralHighlight',
      ]) expect(midShader.uniforms[name].value).toBeInstanceOf(Color);
      expect(midShader.uniforms.resinInlayOpacityLow.value).toBe(.96);
      expect(midShader.uniforms.resinInlayOpacityHigh.value).toBe(.96);
      expect(midShader.uniforms.resinMetalnessMap.value).toBe(shell.material.metalnessMap);
      for (const mesh of [shell, mid]) {
        const uv = mesh.geometry.getAttribute('uv');
        const position = mesh.geometry.getAttribute('position');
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
      for (const { colorId } of product.allowedColors) {
        const lease = provider.acquire(product.id, colorId);
        const disposeSpies: ReturnType<typeof vi.fn>[] = [];
        const sliceGeometrySpies: ReturnType<typeof vi.fn>[] = [];
        try {
          const shell = lease.object.getObjectByName('letter_front_shell') as ResinMesh;
          const solid = lease.object.getObjectByName('letter_front_shell_solid') as ResinMesh | undefined;
          const back = lease.object.getObjectByName('letter_back') as ResinMesh;
          const mid = lease.object.getObjectByName('letter_mid') as ResinMesh;
          expect(shell.geometry).toBe(shellGeometry ?? shell.geometry);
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
          const wrapped = opaque || colorId === 'lichera-mystic-veil' || colorId === 'lichera-mystic-smoke' || suspendedInlay;
          expect(shell.renderOrder).toBe(3);
          expect(shell.visible).toBe(true);
          expect(shell.material).toMatchObject({ side: FrontSide, clearcoat: 1,
            clearcoatRoughness: ['lichera-mystic-smoke', 'lichera-mystic-veil', 'lichera-golden-flower',
              'lichera-jasmine-lumire', 'lichera-golden-crystal', 'lichera-dark-galaxy'].includes(colorId) ? .015 : .02,
            ior: 1.54, transparent: !opaque, depthWrite: opaque });
          if (wrapped) {
            expect(back.visible).toBe(false);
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
              const midShader = { ...ShaderLib.basic, uniforms: {} as Record<string, { value: unknown }> };
              midMaterial.onBeforeCompile(
                midShader as Parameters<Material["onBeforeCompile"]>[0], undefined as never,
              );
              for (const name of [
                'resinDeep', 'resinJade', 'resinMint', 'resinPigmentTint', 'resinPearl', 'resinPearlHighlight',
              ]) expect(midShader.uniforms[name].value).toBeInstanceOf(Color);
              const uniform = (name: string) => (midShader.uniforms[name].value as { getHexString(): string }).getHexString();
              expect(uniform('resinDeep')).toBe('09382c');
              expect(uniform('resinJade')).toBe('146652');
              expect(uniform('resinMint')).toBe('2f9e7e');
              expect(uniform('resinPigmentTint')).toBe('76ccb2');
              expect(uniform('resinPearl')).toBe('c6efe2');
              expect(uniform('resinPearlHighlight')).toBe('f4fffb');
              expect(midShader.uniforms.resinVeilOpacityLow.value).toBe(.76);
              expect(midShader.uniforms.resinVeilOpacityHigh.value).toBe(.96);
              expect(midShader.fragmentShader).toContain(
                'float s = smoothstep(0.05, 0.88, pow(clamp(density, 0.0, 1.0), 1.08));',
              );
              expect(midShader.fragmentShader).toContain(
                'vec3 color = mix(resinDeep, resinJade, smoothstep(0.0, 0.30, s));',
              );
              expect(midShader.fragmentShader).toContain(
                'color = mix(color, resinMint, smoothstep(0.30, 0.49, s));',
              );
              expect(midShader.fragmentShader).toContain(
                'color = mix(color, resinPigmentTint, smoothstep(0.49, 0.68, s));',
              );
              expect(midShader.fragmentShader).toContain(
                'color = mix(color, resinPearl, smoothstep(0.68, 0.88, s));',
              );
              expect(midShader.fragmentShader).toContain(
                'color = mix(color, resinPearlHighlight, smoothstep(0.88, 1.0, s));',
              );
              expect(midShader.fragmentShader).toContain('diffuseColor.rgb = resinVeilRamp(s);');
              expect(midShader.fragmentShader).toContain(
                'diffuseColor.a = mix(resinVeilOpacityLow, resinVeilOpacityHigh, s);',
              );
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
                expect(sliceShader.uniforms.resinVeilOpacityLow.value).toBe(.16);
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
              expect(inlayShader.vertexShader).toContain('varying vec3 vViewDir;');
              expect(inlayShader.vertexShader).toContain('varying vec3 vLocalPos;');
              expect(inlayShader.vertexShader).toContain('resinInlayNormal = normalMatrix * normal;');
              expect(inlayShader.vertexShader).toContain('vLocalPos = position;');
              expect(inlayShader.vertexShader).toContain('vViewDir = -mvPosition.xyz;');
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
              expect(inlayShader.fragmentShader).toContain('vec3 viewDir = normalize(vViewDir);');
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
                expect(inlayShader.fragmentShader).toContain('float metalMask = smoothstep(0.40, 0.56, rawMetal);');
                expect(inlayShader.fragmentShader).toContain('diffuseColor.rgb = goldColor;');
                expect(inlayShader.fragmentShader).toContain(
                  'float baseAlpha = step(0.12, texAlpha) * smoothstep(0.18, 0.46, texAlpha) * inlayOpacity;',
                );
                expect(inlayShader.fragmentShader).toContain('diffuseColor.a = baseAlpha * metalMask;');
                expect(inlayShader.fragmentShader).not.toContain('seamNoise');
                expect(inlayShader.fragmentShader).not.toContain('seamBand');
                expect(inlayShader.fragmentShader).not.toContain('seamWisp');
                expect(inlayShader.fragmentShader).not.toContain('creamEdge');
                expect(inlayShader.fragmentShader).not.toContain('seamAlpha');
                expect(inlayShader.fragmentShader).not.toContain('resinMarbleLight');
                expect(inlayShader.fragmentShader).not.toContain('marbleLift');
                expect(inlayShader.fragmentShader).not.toContain('marbleColor');
                expect(inlayShader.fragmentShader).not.toContain('#EFE8DC');
                expect(inlayShader.fragmentShader).not.toContain('#FAF6EE');
              } else {
                expect(mid.material).toMatchObject({ opacity: .96, transparent: true, depthWrite: false, side: DoubleSide });
                expect(inlayShader.uniforms.resinInlayOpacityLow.value).toBe(.96);
                expect(inlayShader.uniforms.resinInlayOpacityHigh.value).toBe(.96);
                expect(inlayShader.fragmentShader).toContain(
                  'diffuseColor.a = smoothstep(0.14, 0.52, texAlpha) * inlayOpacity;',
                );
                expect(inlayShader.fragmentShader).not.toContain('step(0.06, texAlpha)');
              }
              const depths = colorId === 'lichera-golden-flower'
                ? [[0.0020, .035, -.025], [-0.0020, -.03, .03]] as const
                : colorId === 'lichera-jasmine-lumire'
                  ? [[0.0020, .018, -.015], [-0.0020, -.015, .018]] as const
                  : [[0.0018, .025, -.02], [-0.0018, -.02, .025]] as const;
              const sliceLow = colorId === 'lichera-golden-flower' ? .42 : .55;
              const sliceHigh = colorId === 'lichera-golden-flower' ? .58 : .55;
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
                if (colorId === 'lichera-golden-flower') {
                  expect(sliceShader.fragmentShader).toContain('sliceAlpha *= step(0.45, rawMetal);');
                  expect(sliceShader.fragmentShader).toContain('float sparseVariation = 0.42 + 0.58 * flakeNoise;');
                  expect(sliceShader.fragmentShader).toContain('diffuseColor.rgb = goldColor;');
                } else if (colorId === 'lichera-jasmine-lumire') {
                  expect(sliceShader.fragmentShader).toContain(
                    'float sparseNoise = resinFbm(vLocalPos.xy * 140.0 + inlayUv * 6.0);',
                  );
                  expect(sliceShader.fragmentShader).toContain(
                    'float sparseVariation = 0.35 + 0.65 * smoothstep(0.30, 0.75, sparseNoise);',
                  );
                  expect(sliceShader.fragmentShader).toContain(
                    'float sliceAlpha = step(0.12, texAlpha) * smoothstep(0.18, 0.46, texAlpha) * inlayOpacity;',
                  );
                  expect(sliceShader.fragmentShader).toContain(
                    'sliceAlpha *= smoothstep(0.42, 0.75, rawMetal) * sparseVariation;',
                  );
                  expect(sliceShader.fragmentShader).toContain('diffuseColor.rgb = goldColor;');
                  expect(sliceShader.fragmentShader).not.toContain('marbleLift');
                } else {
                  expect(sliceShader.fragmentShader).toContain('float sliceField =');
                  expect(sliceShader.fragmentShader).toContain('float sliceFragment = smoothstep(0.18, 0.55, sliceField);');
                  expect(sliceShader.fragmentShader).toContain(
                    'float sliceAlpha = smoothstep(0.45, 0.85, texAlpha) * sliceFragment * inlayOpacity;',
                  );
                  expect(sliceShader.fragmentShader).not.toContain('smoothstep(0.14, 0.52, texAlpha)');
                }
              }
              expect(mid.material.map?.wrapT).toBe(ClampToEdgeWrapping);
            } else {
              expect(mid.material.map).toBeNull();
            }
            expect(shell.material.map).toMatchObject({ flipY: false, colorSpace: SRGBColorSpace,
              wrapS: colorId === 'lichera-mystic-smoke' ? MirroredRepeatWrapping
                : wave2 ? ClampToEdgeWrapping : RepeatWrapping });
            if (wave2) expect(shell.material.map?.wrapT).toBe(ClampToEdgeWrapping);
            if (colorId === 'lichera-black-forest') {
              expect(shell.material.metalness).toBe(.95);
              expect(shell.material.metalnessMap?.colorSpace).toBe(NoColorSpace);
              expect(shell.material.color.getHexString()).toBe('0b0c10');
            } else if (colorId === 'lichera-mystic-veil') {
              expect(shell.material.color.getHexString()).toBe('9ee6ce');
            } else if (wave2) {
              expect(shell.material.color.getHexString()).toBe(
                colorId === 'lichera-golden-flower' ? 'e8bd5b' : 'ffffff',
              );
              expect(shell.material.metalness).toBe(0);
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
            expect(solidShader.fragmentShader).toContain('float resinMilkyTap(vec2 uv, vec2 uvMin, vec2 uvMax)');
            expect(solidShader.fragmentShader).toContain('float resinMilkyRaw(vec2 uv, vec2 uvMin, vec2 uvMax)');
            expect(solidShader.fragmentShader).toContain(
              'float resinMilkyMask(vec2 uv, vec2 uvMin, vec2 uvMax, float radius)',
            );
            expect(solidShader.fragmentShader).toContain(
              'float texAlpha = clamp(texture2D(map, clampedUv).a, 0.0, 1.0);',
            );
            expect(solidShader.fragmentShader).toContain(
              'return texAlpha * (1.0 - smoothstep(0.25, 0.65, metalSample));',
            );
            expect(solidShader.fragmentShader).toContain(
              'resinMilkyTap(uv + vec2(radius, 0.0), uvMin, uvMax)',
            );
            expect(solidShader.fragmentShader).toContain(
              'resinMilkyTap(uv - vec2(radius, 0.0), uvMin, uvMax)',
            );
            expect(solidShader.fragmentShader).toContain(
              'resinMilkyTap(uv + vec2(0.0, radius), uvMin, uvMax)',
            );
            expect(solidShader.fragmentShader).toContain(
              'resinMilkyTap(uv - vec2(0.0, radius), uvMin, uvMax)',
            );
            expect(solidShader.fragmentShader).toContain('float diagonal = radius * 0.7071068;');
            expect(solidShader.fragmentShader).toContain('vec2(diagonal, diagonal)');
            expect(solidShader.fragmentShader).toContain('vec2(diagonal, -diagonal)');
            expect((solidShader.fragmentShader.match(/resinMilkyTap\(uv/g) ?? []).length).toBe(9);
            expect(solidShader.fragmentShader).toContain(
              'float faceWeight = smoothstep(0.35, 0.72, abs(vLocalNormal.z));',
            );
            expect(solidShader.fragmentShader).toContain(
              'vec2 uvMin = mix(vec2(0.10), vec2(0.06), faceWeight);',
            );
            expect(solidShader.fragmentShader).toContain(
              'vec2 uvMax = mix(vec2(0.90), vec2(0.94), faceWeight);',
            );
            expect(solidShader.fragmentShader).toContain(
              'float frontMilkyMask = resinMilkyMask(vMapUv, uvMin, uvMax, 0.014);',
            );
            expect(solidShader.fragmentShader).toContain(
              'float sideMilkyMask = resinMilkyMask(vMapUv, vec2(0.12), vec2(0.88), 0.065);',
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
              expect(sideWall).toEqual({ motifStrength: .34, opacity: .34, baseColor: '#3D9A7E',
                metalnessScale: 0, fresnelBoost: .52 });
              expect(shellRecipe).not.toHaveProperty('milkyLift');
              expect(shellRecipe).toMatchObject({ color: '#9EE6CE', opacity: .09, roughness: .03,
                clearcoat: 1, clearcoatRoughness: .015, ior: 1.54, envMapIntensity: 2,
                specularIntensity: 1, edgeColor: '#B8F2DF', wrap: 'emerald-smoke', opaque: false });
              expect(shellRecipe.palette).toEqual(['#09382C', '#146652', '#2F9E7E']);
              expect(shellRecipe.pigmentTint).toBe('#76CCB2');
              expect(shellRecipe.pearlColor).toBe('#C6EFE2');
              expect(shellRecipe.pearlHighlight).toBe('#F4FFFB');
              expect(shell.material).toMatchObject({ opacity: .09, roughness: .03,
                clearcoat: 1, clearcoatRoughness: .015, ior: 1.54, envMapIntensity: 2,
                specularIntensity: 1, transparent: true, depthWrite: false, side: FrontSide });
              for (const name of [
                'resinDeep', 'resinJade', 'resinMint', 'resinPigmentTint', 'resinPearl',
                'resinPearlHighlight', 'resinSideWallBase', 'resinEdge',
              ]) expect(shader.uniforms[name].value).toBeInstanceOf(Color);
              expect(uniformColor('resinDeep')).toBe('09382c');
              expect(uniformColor('resinJade')).toBe('146652');
              expect(uniformColor('resinMint')).toBe('2f9e7e');
              expect(uniformColor('resinPigmentTint')).toBe('76ccb2');
              expect(uniformColor('resinPearl')).toBe('c6efe2');
              expect(uniformColor('resinPearlHighlight')).toBe('f4fffb');
              expect(uniformColor('resinEdge')).toBe('b8f2df');
              expect(shader.fragmentShader).toContain('float sideDensity = clamp(sideTexAlpha, 0.0, 1.0);');
              expect(shader.fragmentShader).toContain(
                'float sw = smoothstep(0.05, 0.88, pow(clamp(sideDensity, 0.0, 1.0), 1.08));',
              );
              expect(shader.fragmentShader).toContain('vec3 sideSmoke = resinVeilRamp(sw);');
              expect(shader.fragmentShader).toContain(
                'vec3 color = mix(resinDeep, resinJade, smoothstep(0.0, 0.30, s));',
              );
              expect(shader.fragmentShader).toContain(
                'color = mix(color, resinMint, smoothstep(0.30, 0.49, s));',
              );
              expect(shader.fragmentShader).toContain(
                'color = mix(color, resinPigmentTint, smoothstep(0.49, 0.68, s));',
              );
              expect(shader.fragmentShader).toContain(
                'color = mix(color, resinPearl, smoothstep(0.68, 0.88, s));',
              );
              expect(shader.fragmentShader).toContain(
                'color = mix(color, resinPearlHighlight, smoothstep(0.88, 1.0, s));',
              );
              expect(shader.fragmentShader).toContain('float sideCoverage = smoothstep(0.05, 0.42, sideArtifact.a) * sideBlend;');
              expect(shader.fragmentShader).toContain('diffuseColor.rgb = mix(diffuseColor.rgb, sideSmoke, sideCoverage);');
              expect(shader.fragmentShader).toContain(
                'diffuseColor.a = mix(max(diffuseColor.a, 0.04), max(diffuseColor.a, resinSideWallOpacity), sideCoverage);',
              );
              expect(shader.fragmentShader).not.toContain('vec3 faceColor');
              expect(shader.fragmentShader).not.toContain('vec3 sideColor');
              expect(shader.fragmentShader).not.toContain('vec3(0.05, 0.24, 0.16)');
              expect(shader.fragmentShader).not.toContain('vec3(0.22, 0.26, 0.24)');
              expect(shader.fragmentShader).not.toContain('resinMilkyLift');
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
              expect(shader.fragmentShader).toContain('float resinMilkyTap(vec2 uv, vec2 uvMin, vec2 uvMax)');
              expect(shader.fragmentShader).toContain('float resinMilkyRaw(vec2 uv, vec2 uvMin, vec2 uvMax)');
              expect(shader.fragmentShader).toContain(
                'float resinMilkyMask(vec2 uv, vec2 uvMin, vec2 uvMax, float radius)',
              );
              expect(shader.fragmentShader).toContain(
                'float texAlpha = clamp(texture2D(map, clampedUv).a, 0.0, 1.0);',
              );
              expect(shader.fragmentShader).toContain(
                'return texAlpha * (1.0 - smoothstep(0.25, 0.65, metalSample));',
              );
              expect(shader.fragmentShader).toContain(
                'resinMilkyTap(uv + vec2(radius, 0.0), uvMin, uvMax)',
              );
              expect(shader.fragmentShader).toContain(
                'resinMilkyTap(uv - vec2(radius, 0.0), uvMin, uvMax)',
              );
              expect(shader.fragmentShader).toContain(
                'resinMilkyTap(uv + vec2(0.0, radius), uvMin, uvMax)',
              );
              expect(shader.fragmentShader).toContain(
                'resinMilkyTap(uv - vec2(0.0, radius), uvMin, uvMax)',
              );
              expect(shader.fragmentShader).toContain('float diagonal = radius * 0.7071068;');
              expect(shader.fragmentShader).toContain('vec2(diagonal, diagonal)');
              expect(shader.fragmentShader).toContain('vec2(diagonal, -diagonal)');
              expect((shader.fragmentShader.match(/resinMilkyTap\(uv/g) ?? []).length).toBe(9);
              expect(shader.fragmentShader).toContain(
                'float faceWeight = smoothstep(0.35, 0.72, abs(vLocalNormal.z));',
              );
              expect(shader.fragmentShader).toContain(
                'vec2 uvMin = mix(vec2(0.10), vec2(0.06), faceWeight);',
              );
              expect(shader.fragmentShader).toContain(
                'vec2 uvMax = mix(vec2(0.90), vec2(0.94), faceWeight);',
              );
              expect(shader.fragmentShader).toContain(
                'float frontMilkyMask = resinMilkyMask(vMapUv, uvMin, uvMax, 0.014);',
              );
              expect(shader.fragmentShader).toContain(
                'float sideMilkyMask = resinMilkyMask(vMapUv, vec2(0.12), vec2(0.88), 0.065);',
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
              expect(sideWall).toEqual({ motifStrength: .3, opacity: .58, baseColor: '#F47DB0',
                metalnessScale: 0, fresnelBoost: .58 });
              expect(shellRecipe).toMatchObject({ color: '#FFFFFF', opacity: .04, roughness: .03,
                clearcoat: 1, clearcoatRoughness: .015, ior: 1.54, envMapIntensity: 2,
                specularIntensity: 1, edgeColor: '#FFB5D6', wrap: 'rose-split', opaque: false,
                pigmentTint: '#F47DB0', pigmentOpacity: .34, clearRim: '#FFF6E5',
                roseGlowColor: '#E86BA0', roseGlowRimColor: '#FFA8CE' });
              expect(shellRecipe.palette).toEqual(['#D9930C', '#FFD64F']);
              expect(shellRecipe.foilPalette).toEqual(['#4E2802', '#8F5105', '#D9930C', '#FFD64F']);
              expect(shell.material).toMatchObject({ opacity: .04, roughness: .03,
                clearcoat: 1, clearcoatRoughness: .015, ior: 1.54, envMapIntensity: 2,
                specularIntensity: 1, transparent: true, depthWrite: false, side: FrontSide });
              for (const name of [
                'resinGoldBase', 'resinGoldHighlight', 'resinPigmentTint', 'resinSideWallBase',
                'resinEdge', 'resinEdgeClear', 'resinRoseGlow', 'resinRoseGlowRim',
              ]) expect(shader.uniforms[name].value).toBeInstanceOf(Color);
              expect(uniformColor('resinGoldBase')).toBe('d9930c');
              expect(uniformColor('resinGoldHighlight')).toBe('ffd64f');
              expect(uniformColor('resinPigmentTint')).toBe('f47db0');
              expect(uniformColor('resinSideWallBase')).toBe('f47db0');
              expect(uniformColor('resinEdge')).toBe('ffb5d6');
              expect(uniformColor('resinEdgeClear')).toBe('fff6e5');
              expect(uniformColor('resinRoseGlow')).toBe('e86ba0');
              expect(uniformColor('resinRoseGlowRim')).toBe('ffa8ce');
              expect(shader.uniforms.resinPigmentOpacity.value).toBe(.34);
              expect(shader.uniforms.resinSideWallOpacity.value).toBe(.58);
              expect(shader.uniforms.resinSideWallFresnelBoost.value).toBe(.58);
              expect(shader.fragmentShader).toContain('float splitVal = planarUv.y - planarUv.x;');
              expect(shader.fragmentShader).toContain('float roseMask = smoothstep(-0.14, 0.14, splitVal);');
              expect(shader.fragmentShader).toContain('float faceAlpha = mix(opacity, resinPigmentOpacity, roseMask);');
              expect(shader.fragmentShader).toContain('float sideAlpha = mix(0.22, resinSideWallOpacity, roseMask);');
              expect(shader.fragmentShader).toContain(
                'mix(resinEdgeClear, resinEdge, resinRoseMask) * (0.16 * resinReflectivity * resinFresnel + mix(0.50, resinSideWallFresnelBoost, resinRoseMask) * resinFresnel * sideWeight)',
              );
              expect(shader.fragmentShader).toContain(
                'float roseGlowMix = clamp(resinFresnel + 0.85 * sideWeight, 0.0, 1.0);',
              );
              expect(shader.fragmentShader).toContain(
                'outgoingLight += mix(resinRoseGlow * 0.28, resinRoseGlowRim * 0.42, roseGlowMix) * resinRoseMask;',
              );
              expect(shader.fragmentShader).not.toContain('resinPigmentTint * (0.08 * resinRoseMask)');
              expect(shader.fragmentShader).not.toContain('#F47DB0');
              expect(shader.fragmentShader).not.toContain('#FFB5D6');
              expect(shader.fragmentShader).not.toContain('#E86BA0');
              expect(shader.fragmentShader).not.toContain('#FFA8CE');
              expect(shader.fragmentShader).not.toContain('#FFF6E5');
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
          if (colorId === 'lichera-golden-crystal') expect(back.material.map).toBeNull();
          if (colorId === 'lichera-broken-crystal') {
            expect(back.material.map?.image).toMatchObject({ width: 128, height: 128 });
          }
          const spec = licheraRecipe(colorId)?.inclusions;
          if (spec) expect(lease.object.getObjectByName('lichera-inclusions')).toBeInstanceOf(InstancedMesh);
          lease.object.traverse(child => {
            if (!(child instanceof InstancedMesh)) return;
            expect(child.count).toBeGreaterThan(0);
            expect(child.renderOrder).toBe(2);
            expect(child.material).toMatchObject({ depthWrite: true });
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
        expect(lease.object.getObjectByName('letter_front_shell_solid')).toBeUndefined();
        expect(lease.object.getObjectByName('letter_mid_depth_1')).toBeUndefined();
        expect(lease.object.getObjectByName('letter_mid_depth_2')).toBeUndefined();
      }
      expect(disposeShell).not.toHaveBeenCalled();
      prepared.release();
      expect(disposeShell).toHaveBeenCalledOnce();
      expect(read.mock.calls.filter(([path]) => path === product.glbPath)).toHaveLength(1);
    }
    expect(verify.count).toBe(286);
    console.info('LICHÉRA render combinations', verify.count);
  } finally {
    provider.dispose();
  }
}, 60_000);
