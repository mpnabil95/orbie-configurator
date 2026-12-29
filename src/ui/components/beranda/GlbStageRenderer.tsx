import { STAGE_SPIN_SPEED, stageDragDelta } from './stageCamera';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type * as Three from 'three';
import type { ValidatedReferenceContext } from '../../../domain/controlledData';
import { eyePinFinish } from '../../../scene/sceneView';
import { createAssetProvider, type AssetLease, type AssetProvider, type AssetReservation } from '../../../scene/assetProvider';
import { presentationPoses } from '../../../scene/presentationPoses';
import { resolveTransforms } from '../../../scene/resolveTransforms';
import type { StagePartId } from '../../config/stageParts';
import { GLB_CAMERA, STAGE_PARTS } from '../../config/stageParts';
import type { SiteCopy } from '../../i18n/id';
import type { StageCameraRef } from './useStageController';
import RakitCharm from '../shared/RakitCharm';

const PIXEL_RATIO_MAX = 2;
const EXPLODE_LAMBDA = 7;

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export type HeroMotifResult =
  | { context: ValidatedReferenceContext; kind: 'ready'; shownColorId: string }
  | { context: ValidatedReferenceContext; kind: 'failed'; colorId: string; shownColorId: string }
  | { context: ValidatedReferenceContext; kind: 'unavailable' };

interface MotifView {
  readonly context: ValidatedReferenceContext;
  readonly instanceId: string;
  readonly productId: string;
  readonly group: Three.Group;
  readonly provider: AssetProvider;
  lease: AssetLease;
  colorId: string;
}

export interface GlbStageRendererProps {
  readonly context: ValidatedReferenceContext;
  readonly copy: SiteCopy['home']['stage'];
  readonly exploded: boolean;
  readonly autoRotate: boolean;
  readonly reducedMotion: boolean;
  readonly cameraRef: StageCameraRef;
  readonly nudgeCamera: (deltaYaw: number, deltaPitch: number) => void;
  readonly spinCamera: (deltaYaw: number) => void;
  readonly callouts: Partial<Record<StagePartId, string>>;
  readonly motifInstanceId: string | undefined;
  readonly motifColorId: string | undefined;
  readonly motifAttempt: number;
  readonly onMotifResult: (result: HeroMotifResult) => void;
  readonly onFallback: () => void;
}

export default function GlbStageRenderer({
  context,
  copy,
  exploded,
  autoRotate,
  reducedMotion,
  cameraRef,
  nudgeCamera,
  spinCamera,
  onFallback,
  callouts,
  motifInstanceId,
  motifColorId,
  motifAttempt,
  onMotifResult,
}: GlbStageRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const calloutRefs = useRef<Partial<Record<StagePartId, HTMLDivElement | null>>>({});
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const paramsRef = useRef({ exploded, autoRotate, reducedMotion });
  const callbacksRef = useRef({ nudgeCamera, spinCamera, onFallback });
  const [loading, setLoading] = useState(true);
  const [motifView, setMotifView] = useState<MotifView>();

  useEffect(() => {
    paramsRef.current = { exploded, autoRotate, reducedMotion };
  }, [exploded, autoRotate, reducedMotion]);

  useEffect(() => {
    callbacksRef.current = { nudgeCamera, spinCamera, onFallback };
  }, [nudgeCamera, spinCamera, onFallback]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;

    let disposed = false;
    let rafId = 0;
    let renderer: Three.WebGLRenderer | null = null;
    let envRenderTarget: Three.WebGLRenderTarget | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let intersectionObserver: IntersectionObserver | null = null;
    let provider: AssetProvider | undefined;
    let reservation: AssetReservation | undefined;
    const leases = new Set<AssetLease>();
    let replaceable: MotifView | undefined;
    let visible = true;
    let lastTime = 0;
    let width = 1;
    let height = 1;
    let explodeMix = 0;
    const disposables: Array<{ dispose: () => void }> = [];
    const partGroups: Partial<Record<StagePartId, Three.Group>> = {};
    const explodeState: Partial<Record<StagePartId, number>> = {};

    const handleContextLoss = (event: Event) => {
      event.preventDefault();
      if (!disposed) callbacksRef.current.onFallback();
    };
    canvas.addEventListener('webglcontextlost', handleContextLoss);
    const boot = async () => {
      try {
        const THREE = await import('three');
        const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js');
        if (disposed) return;

        renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PIXEL_RATIO_MAX));
        // Let the CSS studio spotlight show through the transparent canvas.
        renderer.setClearColor(0x232732, 0);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(GLB_CAMERA.fov, 1, 0.1, 80);

        // Environment prosedural untuk refleksi krom (material metalik tanpa tekstur).
        const pmrem = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
        scene.environment = envRenderTarget.texture;
        pmrem.dispose();
        roomEnv.dispose();

        const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
        keyLight.position.set(3, 4, 6);
        scene.add(keyLight);
        const lilacRim = new THREE.DirectionalLight(0xbda9ff, 1.15);
        lilacRim.position.set(-4, 2, -3);
        scene.add(lilacRim);
        const cyanRim = new THREE.DirectionalLight(0x83e7f2, 1.0);
        cyanRim.position.set(4, -2, -3);
        scene.add(cyanRim);

        const root = new THREE.Group();
        scene.add(root);

        const { catalog, starter } = context;
        const resolved = resolveTransforms(starter, catalog);
        if (!resolved.ok) throw new Error(resolved.diagnostics[0].code);
        const poses = presentationPoses(starter, catalog, resolved.byInstanceId);

        provider = createAssetProvider(catalog, import.meta.env.BASE_URL);
        reservation = await provider.prepare(starter.instances);
        if (disposed) {
          reservation.release();
          return;
        }

        const pivots = new Set<StagePartId>();
        for (const part of STAGE_PARTS) {
          if (!starter.instances.some(instance => catalog.productById[instance.productId].role === part.id)) continue;
          const group = new THREE.Group();
          partGroups[part.id] = group;
          root.add(group);
          explodeState[part.id] = 0;
          group.userData.exploded = part.exploded;
        }
        for (const { id, productId, colorId } of starter.instances) {
          const pose = poses.get(id);
          if (!pose) throw new Error('Missing hero pose for ' + id);
          const role = catalog.productById[productId].role;
          const group = partGroups[role]!;
          if (!pivots.has(role)) {
            group.position.fromArray(pose.position);
            group.userData.assembled = pose.position;
            pivots.add(role);
          }
          const lease = provider.acquire(productId, colorId, eyePinFinish(starter, id, productId));
          leases.add(lease);
          const instance = new THREE.Group();
          instance.position.fromArray(pose.position).sub(group.position);
          instance.quaternion.fromArray(pose.rotation);
          instance.add(lease.object);
          group.add(instance);
          if (id === motifInstanceId) {
            leases.delete(lease);
            replaceable = { context, instanceId: id, productId, group: instance, provider, lease, colorId };
          }
        }
        reservation.release();
        const bounds = new THREE.Box3().setFromObject(root);
        const center = bounds.getCenter(new THREE.Vector3());
        const size = bounds.getSize(new THREE.Vector3());
        const scale = 4 / Math.max(size.x, size.y, size.z);
        root.scale.setScalar(scale);
        root.position.copy(center).multiplyScalar(-scale);
        // Ornamen lintasan orbit tipis (dekoratif, ≤10% detail).
        const orbitMaterialA = new THREE.MeshBasicMaterial({
          color: 0xbda9ff,
          transparent: true,
          opacity: 0.6,
        });
        const orbitMaterialB = new THREE.MeshBasicMaterial({
          color: 0x83e7f2,
          transparent: true,
          opacity: 0.55,
        });
        const orbitGeometry = new THREE.TorusGeometry(2.35, 0.01, 6, 96);
        disposables.push(orbitMaterialA, orbitMaterialB, orbitGeometry);
        const orbitGroup = new THREE.Group();
        const orbitA = new THREE.Mesh(orbitGeometry, orbitMaterialA);
        orbitA.rotation.set(1.22, 0.2, 0.35);
        const orbitB = new THREE.Mesh(orbitGeometry, orbitMaterialB);
        orbitB.scale.setScalar(1.08);
        orbitB.rotation.set(1.08, -0.35, -0.42);
        orbitGroup.add(orbitA, orbitB);
        scene.add(orbitGroup);

        setMotifView(replaceable);
        setLoading(false);

        const resize = () => {
          const nextWidth = Math.max(1, container.clientWidth);
          const nextHeight = Math.max(1, container.clientHeight);
          width = nextWidth;
          height = nextHeight;
          renderer?.setPixelRatio(Math.min(window.devicePixelRatio || 1, PIXEL_RATIO_MAX));
          renderer?.setSize(nextWidth, nextHeight, false);
          camera.aspect = nextWidth / nextHeight;
          camera.updateProjectionMatrix();
        };
        resize();

        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(container);

        intersectionObserver = new IntersectionObserver(
          (entries) => {
            visible = entries.some((entry) => entry.isIntersecting);
          },
          { threshold: 0.02 },
        );
        intersectionObserver.observe(container);

        const target = new THREE.Vector3(...GLB_CAMERA.target);
        const anchorVec = new THREE.Vector3();

        const updateCamera = () => {
          const { yaw, pitch } = cameraRef.current;
          const distance = THREE.MathUtils.lerp(
            GLB_CAMERA.distance,
            GLB_CAMERA.explodedDistance,
            explodeMix,
          );
          const targetY = THREE.MathUtils.lerp(
            GLB_CAMERA.target[1],
            GLB_CAMERA.explodedTarget[1],
            explodeMix,
          );
          const cosPitch = Math.cos(pitch);
          camera.position.set(
            target.x + distance * cosPitch * Math.sin(yaw),
            targetY + distance * Math.sin(pitch),
            target.z + distance * cosPitch * Math.cos(yaw),
          );
          camera.lookAt(target.x, targetY, target.z);
        };

        const tick = (time: number) => {
          rafId = requestAnimationFrame(tick);
          if (!visible || document.hidden) {
            lastTime = time;
            return;
          }
          const dt = lastTime ? Math.min(0.05, (time - lastTime) / 1000) : 0.016;
          lastTime = time;
          const params = paramsRef.current;
          const goal = params.exploded ? 1 : 0;

          if (params.autoRotate && !params.reducedMotion && !dragRef.current) {
            callbacksRef.current.spinCamera(dt * STAGE_SPIN_SPEED);
          }

          explodeMix = params.reducedMotion
            ? goal
            : damp(explodeMix, goal, EXPLODE_LAMBDA, dt);
          updateCamera();

          for (const part of STAGE_PARTS) {
            const group = partGroups[part.id];
            if (!group) continue;
            const previous = explodeState[part.id] ?? 0;
            const next = params.reducedMotion ? goal : damp(previous, goal, EXPLODE_LAMBDA, dt);
            explodeState[part.id] = next;
            group.position.set(
              group.userData.assembled[0] + group.userData.exploded[0] * next / scale,
              group.userData.assembled[1] + group.userData.exploded[1] * next / scale,
              group.userData.assembled[2] + group.userData.exploded[2] * next / scale,
            );
          }

          if (!params.reducedMotion) orbitGroup.rotation.y += dt * 0.22;
          renderer?.render(scene, camera);

          for (const part of STAGE_PARTS) {
            const element = calloutRefs.current[part.id];
            const group = partGroups[part.id];
            if (!element || !group) continue;
            anchorVec.set(...part.anchor).divideScalar(scale);
            group.localToWorld(anchorVec);
            anchorVec.project(camera);
            if (anchorVec.z < -1 || anchorVec.z > 1) {
              element.style.visibility = 'hidden';
              continue;
            }
            const screenX = (anchorVec.x * 0.5 + 0.5) * width;
            const screenY = (-anchorVec.y * 0.5 + 0.5) * height;
            element.style.visibility = 'visible';
            element.style.transform = `translate3d(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px, 0)`;
            const label = element.querySelector<HTMLElement>('[data-callout-label]');
            if (label) {
              const labelWidth = label.offsetWidth || 0;
              const labelLeft = part.callout.side === 'right' ? screenX + part.callout.dx : screenX + part.callout.dx - labelWidth;
              const labelRight = labelLeft + labelWidth;
              const flipLeft = labelLeft < 8;
              const flipRight = labelRight > width - 8;
              let transform: string;
              if (part.callout.side === 'right') {
                transform = flipRight && !flipLeft ? 'translateX(-100%) translateY(-50%)' : 'translateY(-50%)';
              } else {
                transform = flipLeft && !flipRight ? 'translateY(-50%)' : 'translateX(-100%) translateY(-50%)';
              }
              label.style.transform = transform;
              label.style.left = part.callout.side === 'right' && flipRight && !flipLeft ? `${-part.callout.dx}px` : `${part.callout.dx}px`;
              if (part.callout.side === 'left' && flipLeft && !flipRight) {
                label.style.left = `${-part.callout.dx}px`;
              }

              const labelHeight = label.offsetHeight || 22;
              const desiredCenterY = screenY + part.callout.dy;
              const clampedCenterY = Math.min(
                height - labelHeight / 2 - 8,
                Math.max(labelHeight / 2 + 8, desiredCenterY),
              );
              const clampedDy = clampedCenterY - screenY;
              label.style.top = `${clampedDy.toFixed(1)}px`;
              const calloutLine = element.querySelector('line');
              calloutLine?.setAttribute('y2', clampedDy.toFixed(1));
            }
          }
        };

        rafId = requestAnimationFrame(tick);
      } catch (error) {
        if (!disposed) {
          console.warn('[ORBIÉ] Stage GLB gagal dimuat, beralih ke mode ilustrasi.', error);
          callbacksRef.current.onFallback();
        }
      }
    };

    void boot();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      for (const item of disposables) {
        item.dispose();
      }
      canvas.removeEventListener('webglcontextlost', handleContextLoss);
      reservation?.release();
      leases.forEach(lease => lease.release());
      replaceable?.lease.release();
      provider?.dispose();
      envRenderTarget?.dispose();
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss();
      }
    };
  }, [cameraRef, context, motifInstanceId]);

  useEffect(() => {
    if (!motifView || motifView.context !== context || !motifColorId) return;
    if (motifView.colorId === motifColorId) {
      onMotifResult({ context, kind: 'ready', shownColorId: motifColorId });
      return;
    }

    let current = true;
    const { provider, productId, instanceId, group } = motifView;
    const showFailure = () => {
      if (current) onMotifResult({ context, kind: 'failed', colorId: motifColorId, shownColorId: motifView.colorId });
    };
    void provider.prepare([{ productId, colorId: motifColorId }]).then(reservation => {
      try {
        if (!current) return;
        const lease = provider.acquire(productId, motifColorId, eyePinFinish(context.starter, instanceId, productId));
        group.add(lease.object);
        group.remove(motifView.lease.object);
        motifView.lease.release();
        motifView.lease = lease;
        motifView.colorId = motifColorId;
        onMotifResult({ context, kind: 'ready', shownColorId: motifColorId });
      } catch {
        showFailure();
      } finally {
        reservation.release();
      }
    }, showFailure);
    return () => { current = false; };
  }, [context, motifColorId, motifAttempt, motifView, onMotifResult]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    const delta = stageDragDelta('glb', dx, dy);
    callbacksRef.current.nudgeCamera(delta.yaw, delta.pitch);
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (
      typeof event.currentTarget.releasePointerCapture === 'function' &&
      typeof event.currentTarget.hasPointerCapture === 'function' &&
      event.currentTarget.hasPointerCapture(event.pointerId)
    ) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div
      className="absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd}
    >
      <div ref={containerRef} className="hero-capsule-viewport">
        <canvas ref={canvasRef} className="block h-full w-full" aria-hidden="true" />

        {loading && (
          <div className="rakit-tunda pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3">
            <RakitCharm className="h-32 w-32" />
            <span className="hero-stage-callout rounded-pill border px-3 py-1 text-xs font-medium">
              {copy.loading}
            </span>
          </div>
        )}

        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {STAGE_PARTS.filter(part => callouts[part.id]).map((part) => {
            const callout = part.callout;
            const onRight = callout.side === 'right';
            const lineEndX = callout.dx + (onRight ? -3 : 3);
            return (
              <div
                key={part.id}
                ref={(element) => {
                  calloutRefs.current[part.id] = element;
                }}
                className="absolute left-0 top-0 will-change-transform"
                style={{ visibility: 'hidden' }}
              >
                <span className="absolute -left-1 -top-1 h-2 w-2 rounded-full bg-deep-ink ring-2 ring-paper-white" />
                <svg className="absolute left-0 top-0 overflow-visible" width="1" height="1">
                  <line
                    x1="0"
                    y1="0"
                    x2={lineEndX}
                    y2={callout.dy}
                    stroke="#B8C3D5"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                </svg>
                <span
                  data-callout-label=""
                  className="hero-stage-callout absolute whitespace-nowrap rounded-pill border px-2 py-1 text-[10px] font-semibold leading-none"
                  style={{
                    left: callout.dx,
                    top: callout.dy,
                    transform: onRight
                      ? 'translateY(-50%)'
                      : 'translateX(-100%) translateY(-50%)',
                  }}
                >
                  {callouts[part.id]}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
