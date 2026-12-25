import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { decodeCatalog } from '../data/catalogSource';
import { catalogBody, editedCatalog, type CatalogBody } from '../test/catalogApi';
import { wp5Context } from '../test/wp5Reference';
import type { BundledCatalog, CatalogFetchResult, ModelPreparer, PreparedModels } from './catalogPorts';
import { CATALOG_FIRST_TIMEOUT_MS, CATALOG_POLL_MS, createCatalogStore } from './catalogStore';

beforeEach(() => { vi.useFakeTimers({ now: new Date('2026-12-25T10:00:00Z') }); });
afterEach(() => { vi.useRealTimers(); });

const priced = (price: number) => editedCatalog((_, product) => { product('base-04-lobster-clasp').unitPriceIdr = price; });
const never = () => new Promise<never>(() => {});

function setup({ mode = 'api' as 'api' | 'fixture', body = catalogBody() as CatalogBody | null } = {}) {
  const server = { body, hang: false, running: 0, maxRunning: 0 };
  const fetchLatest = vi.fn(async (): Promise<CatalogFetchResult> => {
    server.maxRunning = Math.max(server.maxRunning, ++server.running);
    try {
      if (server.hang) await never();
      await new Promise(resolve => setTimeout(resolve, 100));
      return server.body ? { ok: true, data: decodeCatalog(structuredClone(server.body)) } : { ok: false };
    } finally { server.running--; }
  });
  const loadBundled = vi.fn(async (): Promise<BundledCatalog> => ({ status: 'READY', context: wp5Context }));
  const models = { key: '', activate: vi.fn(), prepare: vi.fn<ModelPreparer['prepare']>() };
  models.prepare.mockImplementation(async (): Promise<PreparedModels> => ({ key: models.key, activate: models.activate }));
  const store = createCatalogStore({ source: { mode, fetchLatest, loadBundled }, models });
  const origins: string[] = [];
  store.subscribe(() => {
    const state = store.getSnapshot();
    origins.push(state.phase === 'ready' ? state.origin : state.phase);
  });
  function ready() {
    const state = store.getSnapshot();
    if (state.phase !== 'ready') throw new Error(`catalog is ${state.phase}`);
    return state;
  }
  const price = () => ready().context.catalog.productById['base-04-lobster-clasp'].unitPriceIdr;
  return { server, fetchLatest, loadBundled, models, store, origins, ready, price };
}

it('waits for the server and never shows or loads bundled data while it answers', async () => {
  const { store, ready, origins, loadBundled } = setup({ body: priced(9000) });
  store.start();
  expect(store.getSnapshot()).toEqual({ phase: 'loading' });
  await vi.advanceTimersByTimeAsync(5 * CATALOG_POLL_MS);
  expect(ready()).toMatchObject({ origin: 'api', canOrder: true, staleSince: null });
  expect(new Set(origins)).toEqual(new Set(['api']));
  expect(loadBundled).not.toHaveBeenCalled();
});

it('shows the bundled catalog after a failed or slow first answer, without stock or ordering', async () => {
  for (const problem of [{ body: null }, { hang: true }]) {
    const { store, server, ready } = setup();
    Object.assign(server, problem);
    store.start();
    await vi.advanceTimersByTimeAsync(CATALOG_FIRST_TIMEOUT_MS);
    expect(ready()).toMatchObject({ origin: 'fallback', availability: null, canOrder: false, context: wp5Context });
    store.stop();
  }
});

it('replaces the fallback by itself once the server answers', async () => {
  const { store, server, ready, price } = setup({ body: null });
  store.start();
  await vi.advanceTimersByTimeAsync(1000);
  expect(ready().origin).toBe('fallback');
  const scene = ready().sceneContext;
  server.body = priced(9000);
  await vi.advanceTimersByTimeAsync(31_000);
  expect(ready()).toMatchObject({ origin: 'api', canOrder: true });
  expect(price()).toBe(9000);
  expect(ready().sceneContext).toBe(scene);
});

it('stays blocked when the bundled data fails its integrity check, until the server answers', async () => {
  const { store, server, loadBundled, ready } = setup({ body: null });
  loadBundled.mockResolvedValue({ status: 'BLOCKED', diagnostics: [] });
  store.start();
  await vi.advanceTimersByTimeAsync(1000);
  expect(store.getSnapshot().phase).toBe('blocked');
  server.body = catalogBody();
  await vi.advanceTimersByTimeAsync(31_000);
  expect(ready().origin).toBe('api');
});

it('lets server data win over bundled data that finishes loading later', async () => {
  const { store, server, loadBundled, ready, origins } = setup({ body: null });
  loadBundled.mockImplementation(() => new Promise(resolve => setTimeout(() => resolve({ status: 'READY', context: wp5Context }), 5000)));
  store.start();
  await vi.advanceTimersByTimeAsync(200);
  server.body = catalogBody();
  void store.refresh();
  await vi.advanceTimersByTimeAsync(6000);
  expect(ready().origin).toBe('api');
  expect(origins).not.toContain('fallback');
});

it('shows a new price without a reload and keeps the 3D catalog', async () => {
  const { store, server, ready, price } = setup();
  store.start();
  await vi.advanceTimersByTimeAsync(100);
  const { sceneContext, context } = ready();
  await vi.advanceTimersByTimeAsync(CATALOG_POLL_MS + 100);
  expect(ready().context).toBe(context);
  server.body = editedCatalog((data, product) => {
    Object.assign(product('base-04-lobster-clasp'), { unitPriceIdr: 9000, nameId: 'Klip Baru' });
    data.products['base-01-star-ring'].stockQty = 0;
    data.products['base-02-round-spring-ring'].status = 'archived';
  });
  await vi.advanceTimersByTimeAsync(CATALOG_POLL_MS + 100);
  expect(price()).toBe(9000);
  expect(ready().availability!['base-01-star-ring'].stockQty).toBe(0);
  expect(ready().sceneContext).toBe(sceneContext);
});

it('replaces the 3D catalog when a color look changes', async () => {
  const { store, server, ready } = setup();
  store.start();
  await vi.advanceTimersByTimeAsync(100);
  const { sceneContext } = ready();
  server.body = editedCatalog((_, product) => { product('charm-03-mini-star').allowedColors[0].hex = '#123456'; });
  await vi.advanceTimersByTimeAsync(CATALOG_POLL_MS + 100);
  expect(ready().sceneContext).not.toBe(sceneContext);
  expect(ready().sceneContext.catalog.productById['charm-03-mini-star'].allowedColors[0].hex).toBe('#123456');
});

it('replaces the 3D catalog only after a changed model is prepared', async () => {
  const { store, ready, models } = setup();
  store.start();
  await vi.advanceTimersByTimeAsync(100);
  const { sceneContext } = ready();
  let finish = () => {};
  models.prepare.mockImplementation(() => new Promise(resolve => {
    finish = () => resolve({ key: 'new-model', activate: models.activate });
  }));
  await vi.advanceTimersByTimeAsync(CATALOG_POLL_MS + 100);
  expect(ready().sceneContext).toBe(sceneContext);
  expect(models.activate).not.toHaveBeenCalled();
  finish();
  await vi.advanceTimersByTimeAsync(0);
  expect(models.activate).toHaveBeenCalledTimes(1);
  expect(ready().sceneContext.catalog).not.toBe(sceneContext.catalog);
});

it('does not ask while the page is hidden and asks at once when it is visible again', async () => {
  const { store, fetchLatest } = setup();
  store.start();
  await vi.advanceTimersByTimeAsync(1000);
  store.setVisible(false);
  store.online();
  await vi.advanceTimersByTimeAsync(10 * CATALOG_POLL_MS);
  expect(fetchLatest).toHaveBeenCalledTimes(1);
  store.setVisible(true);
  expect(fetchLatest).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(1000);
  store.online();
  expect(fetchLatest).toHaveBeenCalledTimes(3);
});

it('asks less often while requests fail and returns to 15 seconds after a success', async () => {
  const { store, server, fetchLatest } = setup();
  const times: number[] = [];
  store.start();
  await vi.advanceTimersByTimeAsync(100);
  server.body = null;
  fetchLatest.mockClear();
  const started = Date.now();
  const inner = fetchLatest.getMockImplementation()!;
  fetchLatest.mockImplementation(() => { times.push(Date.now() - started); return inner(); });
  await vi.advanceTimersByTimeAsync(420_000);
  expect(times).toEqual([15_000, 45_100, 105_200, 225_300, 345_400]);
  server.body = catalogBody();
  await vi.advanceTimersByTimeAsync(60_000);
  const after = times.length;
  await vi.advanceTimersByTimeAsync(CATALOG_POLL_MS + 100);
  expect(times).toHaveLength(after + 1);
});

it('never runs two requests at once', async () => {
  const { store, server, fetchLatest } = setup();
  store.start();
  const answers = [store.refresh(), store.refresh()];
  store.online();
  store.setVisible(false);
  store.setVisible(true);
  await vi.advanceTimersByTimeAsync(100);
  expect(await Promise.all(answers)).toEqual([true, true]);
  expect(fetchLatest).toHaveBeenCalledTimes(1);
  expect(server.maxRunning).toBe(1);
});

it('keeps the last server data when the connection is lost and refuses orders until a check succeeds', async () => {
  const { store, server, ready, price, loadBundled } = setup({ body: priced(9000) });
  store.start();
  await vi.advanceTimersByTimeAsync(CATALOG_POLL_MS + 200);
  const confirmed = Date.now();
  server.body = null;
  await vi.advanceTimersByTimeAsync(CATALOG_POLL_MS + 100);
  expect(ready()).toMatchObject({ origin: 'api', canOrder: false, staleSince: confirmed });
  expect(price()).toBe(9000);
  expect(loadBundled).not.toHaveBeenCalled();
  server.body = priced(9000);
  const refreshed = store.refresh();
  await vi.advanceTimersByTimeAsync(100);
  expect(await refreshed).toBe(true);
  expect(ready()).toMatchObject({ canOrder: true, staleSince: null });
});

it('uses the bundled catalog without any request in fixture mode', async () => {
  const { store, fetchLatest, ready } = setup({ mode: 'fixture' });
  store.start();
  await vi.advanceTimersByTimeAsync(10 * CATALOG_POLL_MS);
  expect(ready()).toMatchObject({ origin: 'fixture', canOrder: false });
  expect(await store.refresh()).toBe(false);
  expect(fetchLatest).not.toHaveBeenCalled();
});
