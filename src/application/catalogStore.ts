import type { Diagnostic, ValidatedReferenceContext } from '../domain/controlledData';
import type { CatalogAvailability, CatalogData, CatalogSource, ModelPreparer } from './catalogPorts';

export const CATALOG_POLL_MS = 15_000;
export const CATALOG_MAX_POLL_MS = 120_000;
export const CATALOG_FIRST_TIMEOUT_MS = 5_000;
export const CATALOG_REFRESH_TIMEOUT_MS = 10_000;

export interface ReadyCatalog {
  readonly phase: 'ready';
  /** `fallback` is bundled data shown because the server gave nothing valid since the page opened. */
  readonly origin: 'api' | 'fallback' | 'fixture';
  readonly context: ValidatedReferenceContext;
  /** Same object until something visible in 3D changes, so new prices never reload a scene. */
  readonly sceneContext: ValidatedReferenceContext;
  /** Null when unknown: every product counts as sold and stock is not shown. */
  readonly availability: CatalogAvailability | null;
  /** Set while the last check failed: when the shown server data was last confirmed. */
  readonly staleSince: number | null;
  /** True only for server data confirmed by the last check. */
  readonly canOrder: boolean;
}

export type CatalogSnapshot =
  | { readonly phase: 'loading' }
  | { readonly phase: 'blocked'; readonly diagnostics: readonly Diagnostic[] }
  | ReadyCatalog;

/** Everything a 3D view depends on. Names, prices, sizes and materials are left out on purpose. */
function sceneKey({ catalog, starter }: ValidatedReferenceContext, modelKey: string): string {
  return JSON.stringify([
    modelKey, starter, catalog.rules, catalog.decorativePlacementPolicy, catalog.coordinateSystem,
    catalog.products.map(({ id, role, glbPath, variantPaths, chainLinks, anchors, allowedColors }) => [
      id, role, glbPath, variantPaths, chainLinks, anchors,
      allowedColors.map(({ colorId, hex, metalness, roughness }) => [colorId, hex, metalness, roughness]),
    ]),
  ]);
}

/** A new identity, so that 3D views notice the change even when only a model file differs. */
function sceneCopy(context: ValidatedReferenceContext): ValidatedReferenceContext {
  return Object.freeze({ ...context, catalog: Object.freeze({ ...context.catalog }) });
}

export function createCatalogStore({ source, models }: {
  readonly source: CatalogSource;
  readonly models: ModelPreparer;
}) {
  let snapshot: CatalogSnapshot = { phase: 'loading' };
  const listeners = new Set<() => void>();
  let running = false;
  let visible = true;
  let failures = 0;
  let confirmedAt = 0;
  let latest: CatalogData | null = null;
  let scene: { readonly key: string; readonly context: ValidatedReferenceContext } | null = null;
  let modelKey = '';
  let modelRun = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let inFlight: Promise<boolean> | null = null;

  function publish(next: CatalogSnapshot) {
    snapshot = next;
    listeners.forEach(listener => listener());
  }

  function firstScene(context: ValidatedReferenceContext) {
    scene ??= { key: sceneKey(context, modelKey), context: sceneCopy(context) };
    return scene.context;
  }

  function schedule() {
    clearTimeout(timer);
    if (!running || !visible || source.mode === 'fixture') return;
    timer = setTimeout(() => { void check(); }, Math.min(CATALOG_POLL_MS * 2 ** failures, CATALOG_MAX_POLL_MS));
  }

  async function withinTimeout(timeoutMs: number) {
    let limit: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<{ readonly ok: false }>(resolve => {
      limit = setTimeout(() => resolve({ ok: false }), timeoutMs);
    });
    try {
      return await Promise.race([source.fetchLatest(timeoutMs), late]);
    } catch {
      return { ok: false } as const;
    } finally {
      clearTimeout(limit);
    }
  }

  /** New files are ready before the scene is replaced, so a 3D view never waits for a download. */
  async function updateScene(data: CatalogData) {
    const run = ++modelRun;
    const prepared = await models.prepare(data.assets);
    if (run !== modelRun || snapshot.phase !== 'ready') return;
    const key = sceneKey(data.context, prepared.key);
    if (key === scene?.key) return;
    prepared.activate();
    modelKey = prepared.key;
    scene = { key, context: sceneCopy(data.context) };
    publish({ ...snapshot, sceneContext: scene.context });
  }

  function accept(data: CatalogData) {
    failures = 0;
    confirmedAt = Date.now();
    const changed = latest?.signature !== data.signature;
    if (changed) latest = data;
    const current = latest!;
    if (changed || snapshot.phase !== 'ready' || !snapshot.canOrder) {
      publish({
        phase: 'ready', origin: 'api', context: current.context, sceneContext: firstScene(current.context),
        availability: current.availability, staleSince: null, canOrder: true,
      });
    }
    // Also when nothing changed: a model that failed to download may be available now.
    void updateScene(current);
  }

  async function showBundled(origin: 'fallback' | 'fixture') {
    const bundled = await source.loadBundled();
    // Server data that arrived in the meantime always wins.
    if (snapshot.phase === 'ready') return;
    publish(bundled.status === 'READY'
      ? { phase: 'ready', origin, context: bundled.context, sceneContext: firstScene(bundled.context),
          availability: null, staleSince: null, canOrder: false }
      : { phase: 'blocked', diagnostics: bundled.diagnostics });
  }

  async function run(): Promise<boolean> {
    clearTimeout(timer);
    const result = await withinTimeout(snapshot.phase === 'loading' ? CATALOG_FIRST_TIMEOUT_MS : CATALOG_REFRESH_TIMEOUT_MS);
    if (result.ok) {
      accept(result.data);
      return true;
    }
    failures += 1;
    if (snapshot.phase !== 'ready') void showBundled('fallback');
    else if (snapshot.origin === 'api' && snapshot.canOrder) publish({ ...snapshot, staleSince: confirmedAt, canOrder: false });
    return false;
  }

  /** Resolves true once the server confirmed the catalog. Callers share a request that is already running. */
  function check(): Promise<boolean> {
    if (source.mode === 'fixture') return Promise.resolve(false);
    inFlight ??= run().finally(() => {
      inFlight = null;
      schedule();
    });
    return inFlight;
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    start() {
      if (running) return;
      running = true;
      if (source.mode === 'fixture') void showBundled('fixture');
      else void check();
    },
    stop() {
      running = false;
      clearTimeout(timer);
    },
    /** Hidden pages ask nothing; a page that becomes visible asks at once. */
    setVisible(next: boolean) {
      if (visible === next) return;
      visible = next;
      if (!running) return;
      if (visible) void check();
      else clearTimeout(timer);
    },
    /** The connection is back. */
    online() {
      if (running && visible) void check();
    },
    refresh: check,
  };
}

export type CatalogStore = ReturnType<typeof createCatalogStore>;
