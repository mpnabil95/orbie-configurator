import {
  Component, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState,
  type ReactNode, type Ref, type RefObject,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Color, Group, MOUSE, TOUCH, Vector3, PerspectiveCamera, PMREMGenerator, type Scene, type WebGLRenderer } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CatalogProjection } from '../domain/controlledData';
import type { SemanticDesignState } from '../domain/semanticState';
import { createAssetProvider, type AssetProvider, type AssetReservation } from './assetProvider';
import { resolveTransforms, type WorldTransform } from './resolveTransforms';
import type { AvailableAnchor } from '../domain/occupancy';
import { anchorPosition, presentationPoses } from './presentationPoses';
import { pickAnchor, assemblyBounds, captureFrame, createAssembly, frameAssembly, pickInstance } from './sceneView';
import { createCameraFollow } from './cameraFollow';
import { attachDrag } from './physics/physicsDragController';
import { startPhysics, type PhysicsRuntime, type PhysicsStatus } from './physics/physicsRuntime';

export type { PhysicsStatus };

export const previewBackgrounds = {
  Dark: '#232732',
  Neutral: '#C9CCD4',
  Light: '#F6F7FC',
} as const;

export interface SceneAdapterProps {
  readonly background?: keyof typeof previewBackgrounds;
  readonly cameraInteractionMode?: 'orbit' | 'pan';
  readonly availableAnchors?: readonly AvailableAnchor[];
  readonly selectedAnchor?: Pick<AvailableAnchor, 'instanceId' | 'anchorId'> | null;
  readonly onSelectAnchor?: (instanceId: string, anchorId: string) => void;
  readonly designState: SemanticDesignState;
  readonly catalog: CatalogProjection;
  readonly selectedInstanceId: string | null;
  readonly onSelectInstance: (instanceId: string) => void;
  /** View-only physics. It never changes the design; capture always ends it first. */
  readonly physics?: boolean;
  readonly onPhysicsStatus?: (status: PhysicsStatus) => void;
  /** Shown until the first models are ready. */
  readonly loading?: ReactNode;
}
export interface CameraViewController { resetView(): void }
export interface PreviewCaptureOptions { readonly useDefaultView?: boolean }
export interface PreviewCaptureHandle { capturePreview(options?: PreviewCaptureOptions): string | null }
export interface SceneAdapterHandle extends CameraViewController, PreviewCaptureHandle {
  getRendererInfo(): Readonly<{
    geometries: number; textures: number; programs: number; drawCalls: number; triangles: number;
  }> | null;
  shake?(): void;
}

export function applyPreviewBackground(scene: Scene,
  preset: keyof typeof previewBackgrounds, invalidate: () => void) {
  const previous = scene.background;
  scene.background = new Color(previewBackgrounds[preset]);
  invalidate();
  return () => { scene.background = previous; };
}

type ViewProps = SceneAdapterProps & {
  provider: AssetProvider;
  poses: ReadonlyMap<string, WorldTransform>;
  handle: RefObject<SceneAdapterHandle | null>;
  committed: RefObject<SemanticDesignState | null>;
};

export function configureControls(controls: OrbitControls, mode: 'orbit' | 'pan') {
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.zoomToCursor = true;
  controls.mouseButtons.LEFT = mode === 'pan' ? MOUSE.PAN : MOUSE.ROTATE;
  controls.touches.ONE = mode === 'pan' ? TOUCH.PAN : TOUCH.ROTATE;
}

export function resetCamera(group: Group, camera: PerspectiveCamera, controls: OrbitControls, invalidate: () => void) {
  frameAssembly(group, camera, controls);
  invalidate();
}

export function captureScenePreview(gl: WebGLRenderer, scene: Scene, group: Group, camera: PerspectiveCamera,
  controls: OrbitControls, invalidate: () => void, options?: PreviewCaptureOptions): string | null {
  try {
    if (!options?.useDefaultView) return captureFrame(gl, scene, camera);
    // Frame a detached camera so the live gesture, damping and matrices stay intact.
    const previewCamera = camera.clone();
    const previewControls = new OrbitControls(previewCamera);
    previewControls.target.copy(controls.target);
    frameAssembly(group, previewCamera, previewControls);
    return captureFrame(gl, scene, previewCamera);
  } finally { invalidate(); }
}

function View({ background = 'Dark', cameraInteractionMode = 'orbit', catalog, availableAnchors, selectedAnchor, onSelectAnchor, provider, poses, designState, selectedInstanceId, onSelectInstance, handle, committed, physics = false, onPhysicsStatus }: ViewProps) {
  const { gl, scene, camera, invalidate } = useThree();
  const root = useRef<Group>(null);
  const assembly = useRef<ReturnType<typeof createAssembly> | null>(null);
  const framed = useRef(false);
  const controlsRef = useRef<OrbitControls | null>(null);
  const dots = useRef<Group>(null);
  const depth = useMemo(() => new Vector3(), []);
  const runtime = useRef<PhysicsRuntime | null>(null);
  const report = useRef(onPhysicsStatus);
  useLayoutEffect(() => { report.current = onPhysicsStatus; }, [onPhysicsStatus]);
  const follow = useMemo(() => createCameraFollow(), []);
  const centre = useMemo(() => new Vector3(), []);
  // Read by the physics session; selection must never restart the simulation.
  const selected = useRef(selectedInstanceId);
  const moving = useRef(false);
  const select = useRef(onSelectInstance);
  useLayoutEffect(() => { select.current = onSelectInstance; }, [onSelectInstance]);
  useFrame(({ size }, delta) => {
    runtime.current?.step(delta);
    if (follow.active && controlsRef.current && root.current) {
      follow.step(delta, assemblyBounds(root.current).getCenter(centre), camera, controlsRef.current);
      // Keeps OrbitControls in step without reading as a gesture.
      moving.current = true;
      controlsRef.current.update();
      moving.current = false;
    }
    if (!(camera instanceof PerspectiveCamera)) return;
    camera.updateMatrixWorld();
    const scale = 2 * Math.tan(camera.fov * Math.PI / 360) / size.height;
    dots.current?.children.forEach(dot => {
      const distance = -depth.copy(dot.position).applyMatrix4(camera.matrixWorldInverse).z;
      dot.scale.setScalar(Math.max(0,distance) * scale);
    });
  });
  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) throw new Error('Perspective camera required');
    const group = root.current!;
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enableDamping = false;
    controls.autoRotate = false;
    controlsRef.current = controls;
    const redraw = () => invalidate();
    controls.addEventListener('change', redraw);
    // A real orbit, pan or zoom takes over from the automatic follow; a plain click moves nothing.
    let gesture = false;
    const began = () => { gesture = true; };
    const ended = () => { gesture = false; };
    const takeOver = () => { if (gesture && !moving.current) follow.cancel(); };
    controls.addEventListener('start', began);
    controls.addEventListener('end', ended);
    controls.addEventListener('change', takeOver);
    const room = new RoomEnvironment();
    const generator = new PMREMGenerator(gl);
    const environment = generator.fromScene(room);
    room.dispose();
    generator.dispose();
    scene.environment = environment.texture;
    const previousIntensity = scene.environmentIntensity;
    scene.environmentIntensity = .85;
    const model = createAssembly(group, provider);
    assembly.current = model;
    framed.current = false;
    handle.current = {
      resetView() {
        // With physics on, "reset" also puts every part back and holds the base again.
        if (runtime.current) {
          selected.current = 'instance-base';
          runtime.current.restart();
          select.current('instance-base');
        }
        resetCamera(group, camera, controls, invalidate);
      },
      capturePreview(options) {
        // Every capture shows the edit pose, never a part mid-swing.
        runtime.current?.stop();
        return captureScenePreview(gl, scene, group, camera, controls, invalidate, options);
      },
      shake() {
        runtime.current?.shake();
      },
      getRendererInfo() {
        if (gl.getContext().isContextLost()) return null;
        const { memory, programs, render } = gl.info;
        return { geometries: memory.geometries, textures: memory.textures, programs: programs?.length ?? 0,
          drawCalls: render.calls, triangles: render.triangles };
      },
    };
    return () => {
      handle.current = null;
      committed.current = null;
      assembly.current = null;
      model.dispose();
      controls.removeEventListener('change', redraw);
      controls.removeEventListener('start', began);
      controls.removeEventListener('end', ended);
      controls.removeEventListener('change', takeOver);
      controlsRef.current = null;
      controls.dispose();
      scene.environment = null;
      scene.environmentIntensity = previousIntensity;
      environment.dispose();
    };
  }, [provider, handle, committed, gl, camera, scene, invalidate, follow]);

  // Declared before the assembly update: React runs this cleanup first, so an edit starts from the edit pose.
  useLayoutEffect(() => {
    if (!physics) return;
    const canvas = gl.domElement;
    const current = startPhysics({
      input: () => {
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        follow.begin(reducedMotion);
        return { state: designState, catalog, poses, parts: assembly.current!.parts(), reducedMotion,
          anchorId: selected.current, onAnchorMove: follow.start };
      },
      attach: session => attachDrag({ canvas, root: root.current!, camera, controls: controlsRef.current!,
        session: { grab: session.grab, release: session.release,
          dragTo: point => {
            follow.cancel();
            session.dragTo(point);
          } },
        parts: assembly.current!.parts() }),
      onStatus: status => {
        // Synchronous with stop(), so a capture right after it sees the edit view.
        if (status === 'stopped' || status === 'failed') {
          follow.restore(camera, controlsRef.current);
          controlsRef.current?.update();
        }
        report.current?.(status);
        invalidate();
      },
    });
    runtime.current = current;
    const lost = () => current.stop();
    canvas.addEventListener('webglcontextlost', lost);
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      current.stop();
      runtime.current = null;
    };
  }, [physics, designState, poses, catalog, provider, gl, camera, invalidate, follow, centre]);

  useLayoutEffect(() => {
    selected.current = selectedInstanceId;
    runtime.current?.setAnchor(selectedInstanceId);
  }, [selectedInstanceId]);

  useLayoutEffect(() => applyPreviewBackground(scene, background, invalidate), [background, scene, invalidate]);

  // Snap-dot visibility and highlighting can change without touching the design, so the
  // demand-driven canvas needs an explicit redraw for the new meshes and their scale pass.
  const snapDotsKey = availableAnchors?.map(({ instanceId, anchorId }) => `${instanceId}/${anchorId}`).join('|') ?? '';
  const activeAnchorKey = selectedAnchor ? `${selectedAnchor.instanceId}/${selectedAnchor.anchorId}` : '';
  useLayoutEffect(() => {
    invalidate();
  }, [snapDotsKey, activeAnchorKey, invalidate]);

  useLayoutEffect(() => {
    configureControls(controlsRef.current!, cameraInteractionMode);
    invalidate();
  }, [cameraInteractionMode, provider, handle, gl, camera, scene, invalidate]);

  useLayoutEffect(() => {
    assembly.current!.update(designState, poses, selectedInstanceId);
    committed.current = designState;
    if (!framed.current) {
      handle.current!.resetView();
      framed.current = true;
    }
    invalidate();
  }, [designState, poses, selectedInstanceId, invalidate, handle, committed, provider, camera, gl, scene]);

  return <><group ref={root} dispose={null} onClick={event => {
    if (event.delta > 3) return;
    if (pickAnchor(event.intersections)) return;
    event.stopPropagation();
    const id = pickInstance(event.intersections);
    if (id) onSelectInstance(id);
  }} />
    <group ref={dots}>{availableAnchors?.map(({ instanceId, anchorId }) => {
      const instance = designState.instances.find(i => i.id === instanceId);
      const anchor = instance && catalog.productById[instance.productId].anchors.find(a => a.id === anchorId);
      const frame = poses.get(instanceId);
      if (!frame || !anchor) return null;
      const active = selectedAnchor?.instanceId === instanceId && selectedAnchor.anchorId === anchorId;
      return <mesh key={JSON.stringify([instanceId, anchorId])}
        position={anchorPosition(frame, anchor.position)} renderOrder={100}
        userData={{ isSnapDot: true, instanceId, anchorId }}
        onClick={event => {
          if (event.delta > 3) return;
          event.stopPropagation();
          onSelectAnchor?.(instanceId, anchorId);
        }}>
        <sphereGeometry args={[active ? 6 : 4, 16, 12]} />
        <meshBasicMaterial color={active ? '#ff7900' : '#008bdb'} depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>;
    })}</group>
  </>;
}

class SceneBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <p role="alert">3D preview unavailable</p> : this.props.children;
  }
}

// The canvas can complete its teardown after the parent ref is detached.
export function sceneHandle(currentView: () => SceneAdapterHandle | null): SceneAdapterHandle {
  return {
    resetView: () => currentView()?.resetView(),
    capturePreview: options => currentView()?.capturePreview(options) ?? null,
    getRendererInfo: () => currentView()?.getRendererInfo() ?? null,
    shake: () => currentView()?.shake?.(),
  };
}

export function SceneAdapter({ ref, ...props }: SceneAdapterProps & { ref?: Ref<SceneAdapterHandle> }) {
  const { catalog, designState } = props;
  const result = useMemo(() => resolveTransforms(designState, catalog), [designState, catalog]);
  const poses = useMemo(() => result.ok ? presentationPoses(designState, catalog, result.byInstanceId) : null,
    [result, designState, catalog]);
  const handle = useRef<SceneAdapterHandle | null>(null);
  const [assets, setAssets] = useState<{
    catalog: CatalogProjection; design: SemanticDesignState; provider: AssetProvider; poses: ReadonlyMap<string, WorldTransform>;
  }>();
  const [failed, setFailed] = useState<SemanticDesignState>();
  const providerRef = useRef<AssetProvider | null>(null);
  const [simulating, setSimulating] = useState(false);
  const ready = assets?.catalog === catalog && assets.design === designState && result.ok;
  const committed = useRef<SemanticDesignState | null>(null);
  const available = useRef<SemanticDesignState | null>(null);
  useLayoutEffect(() => {
    available.current = ready ? designState : null;
    return () => { available.current = null; };
  }, [ready, designState]);
  useImperativeHandle(ref, () => sceneHandle(() => available.current && available.current === committed.current
    ? handle.current : null), []);
  useEffect(() => {
    const provider = createAssetProvider(catalog, import.meta.env.BASE_URL);
    providerRef.current = provider;
    return () => {
      providerRef.current = null;
      provider.dispose();
    };
  }, [catalog]);
  useEffect(() => {
    const provider = providerRef.current;
    if (!provider || !poses) return;
    let active = true;
    let reservation: AssetReservation | undefined;
    void provider.prepare(designState.instances).then(prepared => {
      if (!active) {
        prepared.release();
        return;
      }
      reservation = prepared;
      if (prepared.diagnostics.length) console.info('Optional GLB anchor diagnostics', prepared.diagnostics);
      setFailed(undefined);
      setAssets({ catalog, design: designState, provider, poses });
    }, () => {
      if (active) setFailed(designState);
    });
    return () => {
      active = false;
      reservation?.release();
    };
  }, [catalog, designState, poses]);

  if (!result.ok) return <p role="alert">{result.diagnostics[0].code}</p>;
  if (!assets) return failed === designState ? <p role="alert">3D assets unavailable</p>
    : props.loading ?? <p role="status">Loading 3D assets…</p>;
  const physics = !!props.physics && ready;
  function physicsStatus(status: PhysicsStatus) {
    setSimulating(status === 'running');
    props.onPhysicsStatus?.(status);
  }
  return <><SceneBoundary>
    {/* The frame loop must be a Canvas prop: Canvas re-applies it on every render. */}
    <Canvas frameloop={physics && simulating ? 'always' : 'demand'} gl={{ preserveDrawingBuffer: false }}
      camera={{ fov: 35, near: 0.001, far: 100 }} fallback={<p>WebGL 2 unavailable</p>}>
      <View {...props} physics={physics} onPhysicsStatus={physicsStatus} catalog={assets.catalog} designState={assets.design}
        availableAnchors={ready ? props.availableAnchors : undefined} provider={assets.provider} poses={assets.poses} handle={handle} committed={committed} />
    </Canvas>
  </SceneBoundary>{!ready && failed === designState && <p role="alert">3D assets unavailable</p>}</>;
}
