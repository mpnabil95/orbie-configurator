import { afterEach, expect, it, vi } from 'vitest';
import { BoxGeometry, Group, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { attachDrag, grabTarget } from './physicsDragController';

afterEach(() => vi.unstubAllGlobals());

function setup() {
  const root = new Group();
  const group = new Group();
  group.userData.instanceId = 'charm';
  group.add(new Mesh(new BoxGeometry(.2, .2, .2)));
  root.add(group);
  const host = new EventTarget();
  const canvas = Object.assign(new EventTarget(), {
    parentElement: host, setPointerCapture: vi.fn(),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
  });
  const window = new EventTarget();
  vi.stubGlobal('window', window);
  const camera = new PerspectiveCamera(35, 1, .001, 100);
  camera.position.set(0, 0, 2);
  const controls = { enabled: true };
  const session = { grab: vi.fn(), dragTo: vi.fn(), release: vi.fn() };
  const detach = attachDrag({ canvas: canvas as unknown as HTMLElement, root, camera, controls, session,
    parts: [{ id: 'charm', group }] });
  // EventTarget has no tree, so the host listener receives a canvas-targeted event directly.
  const down = (x: number, button = 0) => {
    const event = Object.assign(new Event('pointerdown'), { clientX: x, clientY: 50, button, pointerId: 1 });
    Object.defineProperty(event, 'target', { value: canvas });
    host.dispatchEvent(event);
  };
  const send = (target: EventTarget, type: string, x = 50) =>
    target.dispatchEvent(Object.assign(new Event(type), { clientX: x, clientY: 50, pointerId: 1 }));
  return { canvas, window, controls, session, detach, down, send };
}

it.each(['pointerup', 'pointercancel', 'lostpointercapture'])('hands the camera back on %s', type => {
  const { canvas, controls, session, down, send } = setup();
  down(50);
  expect(controls.enabled).toBe(false);
  expect(session.grab).toHaveBeenCalledWith('charm', undefined, expect.any(Vector3));
  send(canvas, 'pointermove', 60);
  expect(session.dragTo.mock.calls[0][0].x).toBeGreaterThan(0);
  send(canvas, type);
  expect(controls.enabled).toBe(true);
  expect(session.release).toHaveBeenCalledTimes(1);
});

it('leaves empty space and other buttons to the camera', () => {
  const { controls, session, down } = setup();
  down(2);
  down(50, 2);
  expect(controls.enabled).toBe(true);
  expect(session.grab).not.toHaveBeenCalled();
});

it('releases on window blur and on detach, then stops listening', () => {
  const { window, controls, session, detach, down, send } = setup();
  down(50);
  send(window, 'blur');
  expect(controls.enabled).toBe(true);
  down(50);
  detach();
  expect(controls.enabled).toBe(true);
  down(50);
  expect(session.grab).toHaveBeenCalledTimes(2);
  expect(session.release).toHaveBeenCalledTimes(2);
});

it('names the chain link and prefers real geometry over pick proxies', () => {
  const chain = new Group();
  chain.userData.instanceId = 'chain';
  const link = new Group();
  link.name = 'link-07';
  const mesh = new Mesh();
  chain.add(link.add(mesh));
  const ring = new Group();
  ring.userData.instanceId = 'ring';
  const proxy = new Mesh();
  proxy.userData.isPickProxy = true;
  ring.add(proxy);
  const parts = [{ id: 'chain', group: chain, linksById: new Map([['link-07', link]]) }, { id: 'ring', group: ring }];
  const point = new Vector3();
  expect(grabTarget([{ object: proxy, point }, { object: mesh, point }], parts))
    .toMatchObject({ instanceId: 'chain', linkId: 'link-07' });
  expect(grabTarget([{ object: proxy, point }], parts)).toMatchObject({ instanceId: 'ring', linkId: undefined });
});
