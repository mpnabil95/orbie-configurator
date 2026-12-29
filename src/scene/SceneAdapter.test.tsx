import { chainAssemblyFixture } from '../test/chainAssemblyFixture';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import {
  Color, MOUSE, TOUCH, BoxGeometry, Group, Mesh, MeshStandardMaterial, ShaderMaterial, type Material, PerspectiveCamera, Raycaster, Scene, Vector3,
  type WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildValidatedContext } from '../domain/catalogProjection';
import { addDecorativeCharm, removeDecorativeCharm, setInstanceColor, swapBase, swapChain } from '../domain/semanticCommands';
import type { CommandResult, SemanticDesignState } from '../domain/semanticState';
import { serializeSavedDesignV3Json } from '../domain/savedDesignSerializer';
import { applyPreviewBackground, previewBackgrounds, resetCamera, configureControls, captureScenePreview, SceneAdapter, sceneHandle, type SceneAdapterHandle } from './SceneAdapter';
import { resolveTransforms } from './resolveTransforms';
import { assemblyBounds, captureFrame, createAssembly, frameAssembly, pickAnchor, pickInstance } from './sceneView';

const starter = chainAssemblyFixture();

const { catalog } = buildValidatedContext(
  JSON.parse(readFileSync('src/data/fixtures/real-assets-v1/real-assets-v1_manifest.json','utf8')),
  { verifiedFiles: 59, totalBytes: 7280703 },
);

function setup() {
  const root = new Group();
  const release = vi.fn();
  const model = createAssembly(root, {
    prepare: async () => ({ diagnostics: [], release() {} }),
    dispose() {},
    acquire() {
      const object = new Group();
      object.add(new Mesh(new BoxGeometry(.01,.01,.01),new MeshStandardMaterial()));
      return { object, release };
    },
  });
  function update(state: SemanticDesignState, selected: string | null = null) {
    const result = resolveTransforms(state,catalog);
    if (!result.ok) throw Error('Invalid test state');
    model.update(state,result.byInstanceId,selected);
    root.updateMatrixWorld(true);
  }
  update(starter);
  return { root, release, update, model };
}

it('WP4-SC-01 pending assets and invalid graphs render without canvas', () => {
  const props = { catalog, selectedInstanceId: null, onSelectInstance: vi.fn() };
  expect(renderToStaticMarkup(<SceneAdapter {...props} designState={starter} />)).toContain('Loading');
  const invalid = { ...starter, instances: [] };
  expect(renderToStaticMarkup(<SceneAdapter {...props} designState={invalid} />)).toContain('role="alert"');
});

it('shows the given loading content until the models are ready', () => {
  const props = { catalog, selectedInstanceId: null, onSelectInstance: vi.fn(), designState: starter };
  const html = renderToStaticMarkup(<SceneAdapter {...props} loading={<p role="status">Memuat pratinjau 3D…</p>} />);
  expect(html).toBe('<p role="status">Memuat pratinjau 3D…</p>');
  expect(renderToStaticMarkup(<SceneAdapter {...props} />)).toBe('<p role="status">Loading 3D assets…</p>');
});

it('WP4-SC-04/07 real rays prefer geometry, proxy catches misses and disposes once', () => {
  const { root, model } = setup();
  const proxy = root.children[1].children.find(o => o.userData.isPickProxy) as Mesh;
  expect(proxy.visible).toBe(true);
  expect(proxy.material).toMatchObject({ transparent:true, opacity:0, depthWrite:false, colorWrite:false });
  const geometry = vi.spyOn(proxy.geometry,'dispose');
  const material = vi.spyOn(proxy.material as Material,'dispose');
  function cast(x: number) {
    return new Raycaster(new Vector3(x,-.21,1),new Vector3(0,0,-1)).intersectObject(root);
  }
  expect(pickInstance(cast(.03))).toBe('instance-connector-top');
  expect(pickInstance(cast(.06))).toBeUndefined();
  root.children[0].position.set(.03,-.21,-.1);
  root.updateMatrixWorld();
  expect(cast(.03)[0].object).toBe(proxy);
  expect(pickInstance(cast(.03))).toBe('instance-base');
  model.dispose();
  model.dispose();
  expect(geometry).toHaveBeenCalledTimes(1);
  expect(material).toHaveBeenCalledTimes(1);
  expect(cast(.03)).toHaveLength(0);
});

it('WP4-SC-05 excludes proxy and helpers, resets orbit/zoom and keeps all seven fields', () => {
  const { root, update, model } = setup();
  const before = serializeSavedDesignV3Json(starter,catalog);
  const helper = new Mesh(new BoxGeometry(100,100,100));
  helper.userData.isHighlight = true;
  root.add(helper);
  expect(assemblyBounds(root).getSize(new Vector3()).x).toBeCloseTo(.022352464567630355, 8);
  const camera = new PerspectiveCamera(35,1.5,.001,100);
  const canvas = Object.assign(new EventTarget(), {
    ownerDocument: new EventTarget(), style: {}, clientWidth: 600, clientHeight: 400,
    getBoundingClientRect: () => ({left:0,top:0,width:600,height:400}),
    setPointerCapture: vi.fn(), releasePointerCapture: vi.fn(),
  });
  const controls = new OrbitControls(camera,canvas as unknown as HTMLElement);
  frameAssembly(root,camera,controls);
  const initial = camera.position.clone();
  const target = controls.target.clone();
  configureControls(controls, 'pan');
  expect([controls.enablePan,controls.screenSpacePanning,controls.zoomToCursor]).toEqual([true,true,true]);
  expect([controls.mouseButtons.LEFT,controls.touches.ONE]).toEqual([MOUSE.PAN,TOUCH.PAN]);
  const pointer = (type: string, clientX: number) => Object.assign(new Event(type), {
    button:0, pointerId:1, pointerType:'mouse', clientX, clientY:200,
  });
  canvas.dispatchEvent(pointer('pointerdown',300));
  canvas.ownerDocument.dispatchEvent(pointer('pointermove',360));
  canvas.ownerDocument.dispatchEvent(pointer('pointerup',360));
  expect(controls.target.distanceTo(target)).toBeGreaterThan(0);
  const distance = camera.position.distanceTo(controls.target);
  canvas.dispatchEvent(Object.assign(new Event('wheel'), {deltaY:-100,deltaMode:0,clientX:400,clientY:100}));
  expect(camera.position.distanceTo(controls.target)).toBeLessThan(distance);
  const moved = camera.position.clone();
  configureControls(controls,'orbit');
  expect([controls.mouseButtons.LEFT,controls.touches.ONE,controls.mouseButtons.RIGHT])
    .toEqual([MOUSE.ROTATE,TOUCH.ROTATE,MOUSE.PAN]);
  expect(camera.position).toEqual(moved);
  controls.update();
  update(starter,'instance-base');
  expect((root.children[0].children[0].children[0] as Mesh<BoxGeometry,MeshStandardMaterial>)
    .material.emissive.getHex()).toBe(0);
  const invalidate = vi.fn();
  resetCamera(root,camera,controls,invalidate);
  expect(invalidate).toHaveBeenCalledOnce();
  controls.dispose();
  expect(controls.target.distanceTo(target)).toBeLessThan(1e-9);
  expect(camera.position.distanceTo(initial)).toBeLessThan(1e-9);
  expect(Object.keys(starter)).toHaveLength(7);
  expect(serializeSavedDesignV3Json(starter,catalog)).toEqual(before);
  model.dispose();
});

it('WP4-SC-08 stable groups across all five commands with no stale descendants', () => {
  const { root, release, model, update } = setup();
  const original = [...root.children];
  expect(original).toHaveLength(4);
  expect(model.parts().map(part => part.group)).toEqual(original);
  let state = starter;
  function commit(result: CommandResult) {
    if (!result.ok) throw Error(result.message);
    state = result.nextState;
    update(state);
    expect(root.children.map(g => g.userData.instanceId)).toEqual(state.instances.map(i => i.id));
    original.forEach((group,i) => expect(root.children[i]).toBe(group));
  }
  commit(addDecorativeCharm(state,catalog,{ productId:catalog.products[7].id, createInstanceId: () => 'test' }));
  const added = root.children[4];
  const oldBase = original[0].children[0];
  const oldChain = original[2].children[0];
  commit(swapBase(state,catalog,{ targetProductId:catalog.products[0].id }));
  commit(swapChain(state,catalog,{ targetProductId:catalog.products[4].id }));
  commit(setInstanceColor(state,catalog,{ instanceId:'instance-chain', targetColorId:'gold' }));
  expect(root.children[4]).toBe(added);
  expect(oldBase.parent).toBeNull();
  expect(oldChain.parent).toBeNull();
  commit(removeDecorativeCharm(state,catalog,{ instanceId:'test' }));
  expect(added.parent).toBeNull();
  expect(release).toHaveBeenCalledTimes(4);
  model.dispose();
  expect(release).toHaveBeenCalledTimes(8);
});

it('WP4-CAP-01 renders synchronously before PNG readback, handles loss and failure', () => {
  const before = serializeSavedDesignV3Json(starter,catalog);
  const scene = new Scene();
  const { root, model } = setup();
  scene.add(root);
  const camera = new PerspectiveCamera();
  const render = vi.fn();
  const toDataURL = vi.fn(() => 'data:image/png;base64,test');
  const isContextLost = vi.fn(() => false);
  const gl = { render, domElement: { width: 100, height: 100, toDataURL },
    getContext: () => ({ isContextLost }) } as unknown as WebGLRenderer;
  const invalidate = vi.fn();
  for (const preset of ['Dark','Neutral','Light'] as const) {
    const restore = applyPreviewBackground(scene,preset,invalidate);
    render.mockImplementationOnce(() => {
      expect(scene.background).toBeInstanceOf(Color);
      expect((scene.background as Color).getHexString()).toBe(previewBackgrounds[preset].slice(1).toLowerCase());
    });
    expect(captureFrame(gl,scene,camera)).toBe('data:image/png;base64,test');
    restore();
    expect(scene.background).toBeNull();
  }
  expect(invalidate).toHaveBeenCalledTimes(3);
  expect(render).toHaveBeenCalledBefore(toDataURL);
  expect(toDataURL).toHaveBeenCalledWith('image/png');
  isContextLost.mockReturnValueOnce(true);
  expect(captureFrame(gl,scene,camera)).toBeNull();
  toDataURL.mockImplementationOnce(() => { throw Error('read failed'); });
  expect(captureFrame(gl,scene,camera)).toBeNull();
  expect(serializeSavedDesignV3Json(starter,catalog)).toEqual(before);
  model.dispose();
});

it('WP4-CAP-01 retained ref is unavailable before load and after teardown', () => {
  let view: SceneAdapterHandle | null = null;
  const handle = sceneHandle(() => view);
  expect(handle.capturePreview()).toBeNull();
  view = { resetView: vi.fn(), capturePreview: () => 'ready', getRendererInfo: () => null };
  expect(handle.capturePreview()).toBe('ready');
  view = null;
  expect(handle.capturePreview()).toBeNull();
  expect(handle.getRendererInfo()).toBeNull();
});

it('borrows outline geometry, leaves PBR intact and disposes only the hull material', () => {
  const { root, model, update } = setup();
  const mesh = root.children[0].children[0].children[0] as Mesh<BoxGeometry,MeshStandardMaterial>;
  mesh.material.color.set('#1E1F24');
  const geometry = vi.spyOn(mesh.geometry, 'dispose');
  update(starter,'instance-base');
  const hull = mesh.children[0] as Mesh;
  expect(hull.geometry).toBe(mesh.geometry);
  expect(hull.userData.isHighlight).toBe(true);
  expect(mesh.material.color.getHexString()).toBe('1e1f24');
  expect(mesh.material.emissive.getHex()).toBe(0);
  expect(new Raycaster(new Vector3(0,0,1),new Vector3(0,0,-1)).intersectObject(hull)).toEqual([]);
  const release = vi.spyOn(hull.material as Material,'dispose');
  update(starter,'instance-chain');
  expect(hull.parent).toBeNull();
  expect(release).toHaveBeenCalledTimes(1);
  const proxies = root.children.flatMap(group => group.children.filter(c => c.userData.isPickProxy));
  expect(proxies).toHaveLength(2);
  expect(proxies[0]).not.toBe(proxies[1]);
  model.dispose();
  expect(geometry).not.toHaveBeenCalled();
});

it('picks snap-dots separately and restores helper visibility after capture, failure and context loss', () => {
  const { root, model, update } = setup();
  update(starter,'instance-base');
  const hull = root.children[0].children[0].children[0].children[0];
  const dot = new Mesh(new BoxGeometry(10,10,10));
  dot.userData = { isSnapDot: true, instanceId: 'instance-chain', anchorId: 'link-01' };
  root.add(dot);
  const hits = new Raycaster(new Vector3(0,0,6),new Vector3(0,0,-1)).intersectObject(dot);
  expect(pickAnchor(hits)).toEqual({ instanceId: 'instance-chain', anchorId: 'link-01' });
  expect(pickInstance(hits)).toBeUndefined();
  expect(assemblyBounds(root).getSize(new Vector3()).x).toBeCloseTo(.022352464567630355, 8);
  const scene = new Scene();
  scene.add(root);
  const visibility: boolean[][] = [];
  const gl = {
    getContext: () => ({ isContextLost: () => false }),
    render: () => visibility.push([dot.visible,hull.visible]),
    domElement: { width: 5, height: 5, toDataURL: vi.fn(() => 'data:image/png;base64,ok') },
  };
  function capture() {
    return captureFrame(gl as unknown as WebGLRenderer, scene, new PerspectiveCamera());
  }
  expect(capture()).toBe('data:image/png;base64,ok');
  expect([dot.visible,hull.visible]).toEqual([true,true]);
  gl.domElement.toDataURL.mockImplementationOnce(() => { throw Error('readback'); });
  expect(capture()).toBeNull();
  expect(visibility).toEqual([[false,false],[false,false]]);
  expect([dot.visible,hull.visible]).toEqual([true,true]);
  gl.getContext = () => ({ isContextLost: () => true });
  dot.visible = false;
  expect(capture()).toBeNull();
  expect([dot.visible,hull.visible]).toEqual([false,true]);
  model.dispose();
  dot.geometry.dispose();
  (dot.material as Material).dispose();
});

it('captures the Reset View from a detached camera and preserves the live view on success and failure', () => {
  const scene = new Scene();
  const group = new Group();
  scene.add(group);
  group.add(new Mesh(new BoxGeometry(1, 2, 1)));
  const camera = new PerspectiveCamera(35, 1.6, .001, 100);
  camera.position.set(-2, 3, 4);
  const controls = new OrbitControls(camera);
  controls.target.set(.1, .2, .3);
  controls.enableDamping = true;
  controls.update();
  camera.updateMatrixWorld();
  const oldPosition = camera.position.clone();
  const oldQuaternion = camera.quaternion.clone();
  const oldMatrix = camera.matrixWorld.clone();
  const oldProjection = camera.projectionMatrix.clone();
  const oldTarget = controls.target.clone();
  const expectedCamera = camera.clone();
  const expectedControls = new OrbitControls(expectedCamera);
  frameAssembly(group, expectedCamera, expectedControls);
  const invalidate = vi.fn();
  const render = vi.fn();
  const read = vi.fn(() => 'data:image/png;base64,test');
  const renderer = {
    render, getContext: () => ({ isContextLost: () => false }),
    domElement: { width: 800, height: 500, toDataURL: read },
  } as unknown as WebGLRenderer;
  expect(captureScenePreview(renderer, scene, group, camera, controls, invalidate, { useDefaultView: true }))
    .toBe('data:image/png;base64,test');
  const captureCamera = render.mock.calls[0][1] as PerspectiveCamera;
  expect(captureCamera).not.toBe(camera);
  expect(captureCamera.position.distanceTo(expectedCamera.position)).toBeLessThan(1e-9);
  expect(captureCamera.quaternion.angleTo(expectedCamera.quaternion)).toBeLessThan(1e-7);
  read.mockImplementationOnce(() => { throw Error('thumbnail failed'); });
  expect(captureScenePreview(renderer, scene, group, camera, controls, invalidate, { useDefaultView: true })).toBeNull();
  expect(camera.position).toEqual(oldPosition);
  expect(camera.quaternion.toArray()).toEqual(oldQuaternion.toArray());
  expect(camera.matrixWorld).toEqual(oldMatrix);
  expect(camera.projectionMatrix).toEqual(oldProjection);
  expect(controls.target).toEqual(oldTarget);
  expect(controls.enableDamping).toBe(true);
  expect(invalidate).toHaveBeenCalledTimes(2);
  captureScenePreview(renderer, scene, group, camera, controls, invalidate);
  expect(render).toHaveBeenLastCalledWith(scene, camera);
});


it('clips the selected pin outline with the same local-Y uniform as the resin pin', () => {
  const root = new Group();
  const assets = new Group();
  assets.userData.licheraHybrid = true;
  const pin = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
  const shell = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
  pin.name = 'top_eye_pin';
  shell.name = 'letter_front_shell';
  const cutoff = { value: .0183 };
  pin.userData.resinPinCutoffY = cutoff;
  assets.add(pin, shell);
  const model = createAssembly(root, {
    prepare: async () => ({ diagnostics: [], release() {} }),
    dispose() {},
    acquire: () => ({ object: assets, release() {} }),
  });
  const design = { ...starter, instances: [{ id: 'letter', productId: 'charm-lichera-letter-a', colorId: 'lichera-mystic-smoke' }],
    attachments: [] };
  model.update(design, new Map([['letter', { position: [0, 0, 0], rotation: [0, 0, 0, 1] }]]), 'letter');
  const pinOutline = (pin.children[0] as Mesh).material as ShaderMaterial;
  const shellOutline = (shell.children[0] as Mesh).material as ShaderMaterial;
  expect(pinOutline.uniforms.resinPinCutoffY).toBe(cutoff);
  expect(pinOutline.fragmentShader).toContain('resinPinLocalY < resinPinCutoffY');
  expect(shellOutline.uniforms.resinPinCutoffY).toBeUndefined();
  const dispose = vi.spyOn(pinOutline, 'dispose');
  model.dispose();
  expect(dispose).toHaveBeenCalledOnce();
});
