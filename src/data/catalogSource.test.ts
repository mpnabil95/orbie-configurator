import { expect, it, vi } from 'vitest';
import { catalogBody, editedCatalog } from '../test/catalogApi';
import { wp5Context } from '../test/wp5Reference';
import { catalogMode, createCatalogSource } from './catalogSource';

const env = { DEV: false, VITE_API_BASE_URL: 'http://api.test' };
const answer = (body: unknown, status = 200) => async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });

function source(respond: () => Promise<Response>) {
  const send = vi.fn(respond);
  return { send, source: createCatalogSource(env, { fetch: send as unknown as typeof fetch }) };
}

it('uses the API by default and the fixture only when asked for in development', () => {
  expect(catalogMode({ DEV: true })).toBe('api');
  expect(catalogMode({ DEV: true, VITE_CATALOG_SOURCE: '' })).toBe('api');
  expect(catalogMode({ DEV: true, VITE_CATALOG_SOURCE: 'fixture' })).toBe('fixture');
  expect(catalogMode({ DEV: false, VITE_CATALOG_SOURCE: 'fixture' })).toBe('api');
});

it('asks without cookies and always revalidates', async () => {
  const { send, source: catalog } = source(answer(catalogBody()));
  expect((await catalog.fetchLatest(5000)).ok).toBe(true);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0]).toMatchObject(['http://api.test/api/v1/catalog/active', { method: 'GET', credentials: 'omit', cache: 'no-cache' }]);
});

it('returns the server names, prices and sales data', async () => {
  const body = editedCatalog((data, product) => {
    Object.assign(product('base-04-lobster-clasp'), { nameId: 'Klip Baru', unitPriceIdr: 7777 });
    Object.assign(data.products['charm-lichera-letter-k'], { status: 'archived', fulfillmentType: 'preorder_resin', poLeadTimeDays: 14 });
    Object.assign(data.products['base-04-lobster-clasp'], { stockQty: 3, archivedColorIds: ['gold'] });
  });
  const result = await source(answer(body)).source.fetchLatest(5000);
  if (!result.ok) throw new Error('expected a catalog');
  const { context, availability } = result.data;
  expect(context.catalog.productById['base-04-lobster-clasp']).toMatchObject({ nameId: 'Klip Baru', unitPriceIdr: 7777 });
  expect(context.starterSimulatedPriceIdr).toBe(wp5Context.starterSimulatedPriceIdr - 1500 + 7777);
  expect(availability['charm-lichera-letter-k']).toEqual(
    { archived: true, stockQty: null, preorder: true, leadTimeDays: 14, archivedColorIds: [] });
  expect(availability['base-04-lobster-clasp']).toMatchObject({ archived: false, stockQty: 3, archivedColorIds: ['gold'] });
  expect(Object.isFrozen(context)).toBe(true);
});

it('gives equal content an equal signature', async () => {
  const read = async (body: unknown) => {
    const result = await source(answer(body)).source.fetchLatest(5000);
    return result.ok ? result.data.signature : null;
  };
  const stock = editedCatalog(data => { data.products['base-01-star-ring'].stockQty = 2; });
  expect(await read(catalogBody())).toBe(await read(catalogBody()));
  expect(await read(stock)).not.toBe(await read(catalogBody()));
});

it.each([
  ['an unavailable catalog', answer({ error: { code: 'CATALOG_UNAVAILABLE' } }, 503)],
  ['too many requests', answer({ error: { code: 'RATE_LIMITED' } }, 429)],
  ['broken JSON', answer('{"data":')],
  ['no connection', async () => { throw new TypeError('failed'); }],
])('fails on %s', async (_, respond) => {
  expect(await source(respond).source.fetchLatest(5000)).toEqual({ ok: false });
});

it.each<[string, unknown]>([
  ['an empty answer', {}],
  ['another catalog version', editedCatalog(data => {
    data.manifest.fixtureIdentity = { ...data.manifest.fixtureIdentity, catalogVersion: '1.5.0' };
  })],
  ['a missing product', editedCatalog(data => { data.manifest.products.pop(); })],
  ['a price that is not a number', editedCatalog((_, product) => { product('base-01-star-ring').unitPriceIdr = '9' as unknown as number; })],
  ['a color without a label', editedCatalog((_, product) => { product('base-01-star-ring').allowedColors[0].labelId = null as unknown as string; })],
  ['sales data without a product', editedCatalog(data => { delete data.products['base-01-star-ring']; })],
  ['an unknown status', editedCatalog(data => { data.products['base-01-star-ring'].status = 'draft'; })],
  ['negative stock', editedCatalog(data => { data.products['base-01-star-ring'].stockQty = -1; })],
  ['an unknown archived color', editedCatalog(data => { data.products['base-01-star-ring'].archivedColorIds = ['nope']; })],
  ['a missing model entry', editedCatalog(data => { delete data.assets['assets/glb/Base_01.glb']; })],
  ['a model address that is not HTTP', editedCatalog(data => { data.assets['assets/glb/Base_01.glb'].url = 'javascript:alert(1)'; })],
])('rejects %s as a whole', async (_, body) => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(await source(answer(body)).source.fetchLatest(5000)).toEqual({ ok: false });
  expect(warn).toHaveBeenCalledTimes(1);
});

it('explains a missing API address in the console and never sends a request', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const send = vi.fn();
  const catalog = createCatalogSource({ DEV: false }, { fetch: send });
  expect(catalog.mode).toBe('api');
  expect(await catalog.fetchLatest(5000)).toEqual({ ok: false });
  expect(await catalog.fetchLatest(5000)).toEqual({ ok: false });
  expect(error).toHaveBeenCalledTimes(1);
  expect(error.mock.calls[0][0]).toContain('VITE_API_BASE_URL');
  expect(send).not.toHaveBeenCalled();
});
