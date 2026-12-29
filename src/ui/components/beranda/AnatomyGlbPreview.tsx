import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ACESFilmicToneMapping, DirectionalLight, Group, PerspectiveCamera,
  PMREMGenerator, Scene, WebGLRenderer, type Vector3,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { AllowedColor, CatalogProjection, Product } from '../../../domain/controlledData';
import { createAssetProvider, type AssetProvider, type AssetLease } from '../../../scene/assetProvider';
import RakitCharm from '../shared/RakitCharm';
import { fitAnatomyCamera, normalizeAnatomyScene } from './anatomyPreviewMath';

export interface AnatomyGlbPreviewProps {
  readonly catalog: CatalogProjection;
  readonly product: Product;
  readonly color: AllowedColor;
  readonly previewAria: string;
  readonly loadingLabel: string;
  readonly fallbackLabel: string;
  readonly fallbackVisual: ReactNode;
}

interface PreviewView {
  readonly provider: AssetProvider;
  readonly root: Group;
  frame(size: Vector3): void;
  render(): void;
}

export default function AnatomyGlbPreview({
  catalog, product, color, previewAria, loadingLabel, fallbackLabel, fallbackVisual,
}: AnatomyGlbPreviewProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<PreviewView>();
  const [webglFailed, setWebglFailed] = useState(false);
  const [model, setModel] = useState<{ key: string; ready: boolean }>();
  const showing = useRef<{ view: PreviewView; object: Group; lease: AssetLease } | null>(null);
  const key = `${product.id}/${color.colorId}`;

  useEffect(() => {
    const host = viewport.current;
    if (!host) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      setWebglFailed(true);
      return;
    }

    const scene = new Scene();
    const root = new Group();
    const camera = new PerspectiveCamera(32, 1, 0.01, 100);
    camera.position.set(0, 0, 5);
    scene.add(root);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0, 0);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.style.touchAction = 'none';
    host.append(renderer.domElement);

    const provider = createAssetProvider(catalog, import.meta.env.BASE_URL);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    let active = true;
    let environment: ReturnType<PMREMGenerator['fromScene']> | undefined;
    const render = () => { if (active) renderer.render(scene, camera); };
    const resize = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      render();
    };
    const lost = (event: Event) => {
      event.preventDefault();
      setWebglFailed(true);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    controls.addEventListener('change', render);
    renderer.domElement.addEventListener('webglcontextlost', lost);

    try {
      const pmrem = new PMREMGenerator(renderer);
      const room = new RoomEnvironment();
      try {
        environment = pmrem.fromScene(room, 0.04);
        scene.environment = environment.texture;
      } finally {
        room.dispose();
        pmrem.dispose();
      }
      const light = new DirectionalLight(0xffffff, 2.1);
      light.position.set(4, 5, 6);
      scene.add(light);
      resize();
      if (active) setView({ provider, root, render, frame(size) {
        fitAnatomyCamera(camera, size, host.clientWidth, host.clientHeight);
        controls.target.set(0, 0, 0);
        controls.update();
        render();
      } });
    } catch {
      setWebglFailed(true);
    }

    return () => {
      active = false;
      observer.disconnect();
      controls.removeEventListener('change', render);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', lost);
      renderer.domElement.remove();
      environment?.dispose();
      if (showing.current?.view.provider === provider) {
        showing.current.lease.release();
        showing.current = null;
      }
      provider.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [catalog]);

  useEffect(() => {
    if (!view || webglFailed) return;
    let active = true;
    void view.provider.prepare([{ productId: product.id, colorId: color.colorId }]).then(reservation => {
      let lease: AssetLease | undefined;
      try {
        if (!active) return;
        lease = view.provider.acquire(product.id, color.colorId);
        const framed = normalizeAnatomyScene(lease.object, false);
        const previous = showing.current;
        previous?.object.removeFromParent();
        previous?.lease.release();
        view.root.add(framed.object);
        showing.current = { view, object: framed.object, lease };
        view.frame(framed.size);
        setModel({ key, ready: true });
        lease = undefined;
      } catch {
        if (active) setModel({ key, ready: false });
      } finally {
        lease?.release();
        reservation.release();
      }
    }, () => { if (active) setModel({ key, ready: false }); });
    return () => { active = false; };
  }, [view, webglFailed, key, product.id, color.colorId]);

  const failed = webglFailed || (model?.key === key && !model.ready);
  const loading = !failed && model?.key !== key;
  return <div data-anatomy-preview={failed ? 'fallback' : 'glb'} className="absolute inset-0">
    <div ref={viewport} className="absolute inset-0" aria-hidden="true" />
    <span className="sr-only">{previewAria}</span>
    {(loading || failed) && <div className="pointer-events-none absolute inset-0 grid content-center justify-items-center gap-3 p-4 text-center">
      {fallbackVisual}
      <p className="inline-flex items-center gap-2 rounded-pill bg-paper-white/90 px-4 py-2 text-xs text-deep-ink" role="status">
        {!failed && <RakitCharm mini className="h-5 w-5" />}
        {failed ? fallbackLabel : loadingLabel}
      </p>
    </div>}
  </div>;
}
