import { expect, it, vi } from 'vitest';
import { startPhysics } from './physicsRuntime';
import { createPhysicsSession, type PhysicsSession, type PhysicsSessionInput } from './physicsSession';
import type { Rapier } from './rapierLoader';

vi.mock('./physicsSession', () => ({ createPhysicsSession: vi.fn() }));

const settle = () => new Promise(resolve => setTimeout(resolve));
const rapier = {} as Rapier;

function setup(load: () => Promise<Rapier> = async () => rapier) {
  const session = { step: vi.fn(() => true), stop: vi.fn(), shake: vi.fn(), setAnchor: vi.fn() };
  vi.mocked(createPhysicsSession).mockReturnValue(session as unknown as PhysicsSession);
  const detach = vi.fn();
  const statuses: string[] = [];
  const attach = vi.fn(() => detach);
  const runtime = startPhysics({ input: () => ({}) as PhysicsSessionInput, attach, load,
    onStatus: status => statuses.push(status) });
  return { runtime, session, detach, attach, statuses };
}

it('loads, runs and stops exactly once', async () => {
  const { runtime, session, detach, statuses } = setup();
  await settle();
  runtime.step(.016);
  runtime.shake();
  runtime.stop();
  runtime.stop();
  runtime.step(.016);
  expect(statuses).toEqual(['loading', 'running', 'stopped']);
  expect(session.step).toHaveBeenCalledTimes(1);
  expect(session.stop).toHaveBeenCalledTimes(1);
  expect(detach).toHaveBeenCalledTimes(1);
});

it('never builds a world when stopped while Rapier is still loading', async () => {
  vi.mocked(createPhysicsSession).mockClear();
  const { runtime, attach, statuses } = setup();
  runtime.stop();
  await settle();
  expect(createPhysicsSession).not.toHaveBeenCalled();
  expect(attach).not.toHaveBeenCalled();
  expect(statuses).toEqual(['loading', 'stopped']);
});

it('forwards the held part only while running', async () => {
  const { runtime, session } = setup();
  runtime.setAnchor('loading');
  await settle();
  expect(session.setAnchor).not.toHaveBeenCalled();
  runtime.setAnchor('instance-chain');
  runtime.stop();
  runtime.setAnchor('stopped');
  expect(session.setAnchor.mock.calls).toEqual([['instance-chain']]);
});

it('starts over with a fresh session, but not while loading or stopped', async () => {
  vi.mocked(createPhysicsSession).mockClear();
  const { runtime, session, detach, attach, statuses } = setup();
  runtime.restart();
  await settle();
  runtime.restart();
  expect(createPhysicsSession).toHaveBeenCalledTimes(2);
  expect(session.stop).toHaveBeenCalledTimes(1);
  expect(detach).toHaveBeenCalledTimes(1);
  expect(attach).toHaveBeenCalledTimes(2);
  runtime.stop();
  runtime.restart();
  expect(createPhysicsSession).toHaveBeenCalledTimes(2);
  expect(statuses).toEqual(['loading', 'running', 'stopped']);
});

it('reports a failed load or a failed step', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const offline = setup(() => Promise.reject(new Error('offline')));
  await settle();
  expect(offline.statuses).toEqual(['loading', 'failed']);
  const broken = setup();
  await settle();
  broken.session.step.mockReturnValue(false);
  broken.runtime.step(.016);
  expect(broken.statuses).toEqual(['loading', 'running', 'failed']);
  expect(broken.detach).toHaveBeenCalledTimes(1);
  error.mockRestore();
});
