import { useEffect, useRef, useState } from 'react';
import {
  ACESFilmicToneMapping, DirectionalLight, Group, PerspectiveCamera,
  PMREMGenerator, Scene, WebGLRenderer, type Vector3,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { AllowedColor, CatalogProjection, Product } from '../../../domain/controlledData';
import { createAssetProvider, type AssetProvider } from '../../../scene/assetProvider';
import { fitAnatomyCamera, normalizeAnatomyScene } from './anatomyPreviewMath';

export interface AnatomyGlbPreviewProps {
  readonly catalog: CatalogProjection;
  readonly product: Product;
  readonly color: AllowedColor;
  readonly previewAria: string;
  readonly loadingLabel: string;
  readonly fallbackLabel: string;
  readonly fallbackImage: string;
}

interface PreviewView {
  readonly provider: AssetProvider;
  readonly root: Group;
  frame(size: Vector3): void;
  render(): void;
}

export default function AnatomyGlbPreview({
  catalog, product, color, previewAria, loadingLabel, fallbackLabel, fallbackImage,
}: AnatomyGlbPreviewProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<PreviewView>();
  const [webglFailed, setWebglFailed] = useState(false);
  const [model, setModel] = useState<{ key: string; ready: boolean }>();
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
      void provider.preload().then(() => {
        if (!active) return;
        setView({ provider, root, render, frame(size) {
          fitAnatomyCamera(camera, size, host.clientWidth, host.clientHeight);
          controls.target.set(0, 0, 0);
          controls.update();
          render();
        } });
      }, () => { if (active) setWebglFailed(true); });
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
      provider.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [catalog]);

  useEffect(() => {
    if (!view || webglFailed) return;
    let lease;
    try {
      lease = view.provider.acquire(product.id, color.colorId);
      const framed = normalizeAnatomyScene(lease.object);
      view.root.add(framed.object);
      view.frame(framed.size);
      setModel({ key, ready: true });
      const acquired = lease;
      return () => {
        view.root.remove(framed.object);
        acquired.release();
        view.render();
      };
    } catch {
      view.root.clear();
      lease?.release();
      setModel({ key, ready: false });
    }
  }, [view, webglFailed, key, product.id, color.colorId]);

  const failed = webglFailed || (model?.key === key && !model.ready);
  const loading = !failed && model?.key !== key;
  return <div data-anatomy-preview={failed ? 'fallback' : 'glb'} className="absolute inset-0">
    <div ref={viewport} className="absolute inset-0" aria-hidden="true" />
    <span className="sr-only">{previewAria}</span>
    {(loading || failed) && <div className="pointer-events-none absolute inset-0 grid content-center justify-items-center gap-3 p-4 text-center">
      <img src={fallbackImage} alt="" className="h-28 w-28 object-contain" />
      <p className="rounded-pill bg-paper-white/90 px-4 py-2 text-xs text-deep-ink" role="status">
        {failed ? fallbackLabel : loadingLabel}
      </p>
    </div>}
  </div>;
}
