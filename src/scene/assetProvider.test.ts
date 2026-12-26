import { chainAssemblyFixture } from '../test/chainAssemblyFixture';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { Box3, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, type BufferGeometry, type MeshStandardMaterial, FrontSide, ShaderLib, SRGBColorSpace, NoColorSpace, ClampToEdgeWrapping, RepeatWrapping, MirroredRepeatWrapping, InstancedMesh, type Material, Object3D, Vector3 } from 'three';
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
  expect(map).toMatchObject({flipY:false,colorSpace:SRGBColorSpace,image:{width:512,height:512}});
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
          const back = lease.object.getObjectByName('letter_back') as ResinMesh;
          const mid = lease.object.getObjectByName('letter_mid') as ResinMesh;
          expect(shell.geometry).toBe(shellGeometry ?? shell.geometry);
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
          const opaque = colorId === 'lichera-black-forest';
          const wrapped = opaque || colorId === 'lichera-mystic-veil' || colorId === 'lichera-mystic-smoke';
          expect(shell.renderOrder).toBe(3);
          expect(shell.material).toMatchObject({ side: FrontSide, clearcoat: 1,
            clearcoatRoughness: ['lichera-mystic-smoke', 'lichera-mystic-veil'].includes(colorId) ? .015 : .02,
            ior: 1.54, transparent: !opaque, depthWrite: opaque });
          if (wrapped) {
            expect(back.visible).toBe(false);
            const suspendedSmoke = colorId === 'lichera-mystic-smoke' || colorId === 'lichera-mystic-veil';
            expect(mid.visible).toBe(suspendedSmoke);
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
              expect(midShader.fragmentShader).toContain('swirlColor = pow(swirlColor, vec3(1.18));');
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
            } else {
              expect(mid.material.map).toBeNull();
            }
            expect(shell.material.map).toMatchObject({ flipY: false, colorSpace: SRGBColorSpace,
              wrapS: colorId === 'lichera-mystic-smoke' ? MirroredRepeatWrapping : RepeatWrapping });
            if (colorId === 'lichera-black-forest') {
              expect(shell.material.metalness).toBe(.95);
              expect(shell.material.metalnessMap?.colorSpace).toBe(NoColorSpace);
              expect(shell.material.color.getHexString()).toBe('0b0c10');
            } else if (colorId === 'lichera-mystic-veil') {
              expect(shell.material.color.getHexString()).toBe('9ee6ce');
            }
          }
          const shader = { ...ShaderLib.physical, uniforms: {} as Record<string, { value: unknown }> };
          shell.material.onBeforeCompile(shader as Parameters<Material["onBeforeCompile"]>[0], undefined as never);
          if (wrapped) {
            const recipe = licheraRecipe(colorId)!;
            const shellRecipe = recipe.letterFrontShell;
            const sideWall = recipe.sideWall!;
            expect(sideWall).toBeDefined();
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
            expect(shader.fragmentShader).toContain('smoothstep(0.25, 0.60, abs(vLocalNormal.z))');
            expect(shader.fragmentShader).toContain('float sideWeight = 1.0 - faceWeight;');
            expect(shader.fragmentShader).toContain('diffuseColor.rgb = mix(diffuseColor.rgb, resinSideWallBase, sideWeight);');
            expect(shader.fragmentShader).toContain('vec2(vLocalPos.z / 0.05 + 0.35, vLocalPos.y / 0.05 + 0.5)');
            expect(shader.fragmentShader).toContain('vec2(vLocalPos.x / 0.05 + 0.5, vLocalPos.z / 0.05 + 0.35)');
            expect(shader.fragmentShader).not.toContain('/ 0.01');
            expect(shader.fragmentShader).not.toContain('/ 0.018');
            expect(shader.fragmentShader).toContain('vec2 repeated = fract(uv);');
            expect(shader.fragmentShader).toContain('vec2 mirrored = 1.0 - abs(mod(uv, 2.0) - 1.0);');
            expect(shader.fragmentShader).toContain('vec4 sideArtifact = vec4(sideSample.rgb, sideSample.a * resinSideWallOpacity);');
            expect(shader.fragmentShader).toContain('float sideBlend = sideWeight * resinSideWallMotifStrength;');
            expect(shader.fragmentShader).not.toContain('sideSample.rgb * 0.62');
            expect(shader.fragmentShader).toContain('metalnessFactor *= mix(resinSideWallMetalnessScale, 1.0, faceWeight);');
            expect(shader.fragmentShader).toContain('resinSideWallFresnelBoost * resinFresnel * sideWeight');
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
          if (colorId === 'lichera-dark-galaxy') expect(back.material.map?.wrapS).toBe(ClampToEdgeWrapping);
          if (['lichera-golden-crystal', 'lichera-broken-crystal'].includes(colorId)) {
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
