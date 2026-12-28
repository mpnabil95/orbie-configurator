import { createPhysicsSession, type PhysicsSession, type PhysicsSessionInput } from './physicsSession';
import { loadRapier, type Rapier } from './rapierLoader';

export type PhysicsStatus = 'loading' | 'running' | 'stopped' | 'failed';

export interface PhysicsRuntime {
  step(delta: number): void;
  shake(): void;
  /** Idempotent and synchronous: the edit pose is back when this returns. */
  stop(): void;
}

export function startPhysics({ input, attach, onStatus, load = loadRapier }: {
  readonly input: () => PhysicsSessionInput;
  /** Connects pointer input to a running session and returns its disposer. */
  readonly attach: (session: PhysicsSession) => () => void;
  readonly onStatus: (status: PhysicsStatus) => void;
  readonly load?: () => Promise<Rapier>;
}): PhysicsRuntime {
  let session: PhysicsSession | undefined;
  let detach: (() => void) | undefined;
  let ended = false;

  function end(status: 'stopped' | 'failed') {
    if (ended) return;
    ended = true;
    detach?.();
    session?.stop();
    session = undefined;
    onStatus(status);
  }
  function fail(error: unknown) {
    console.error(error);
    end('failed');
  }

  onStatus('loading');
  void load().then(rapier => {
    if (ended) return;
    session = createPhysicsSession(rapier, input());
    detach = attach(session);
    onStatus('running');
  }).catch(fail);

  return {
    step(delta) {
      if (session && !session.step(delta)) end('failed');
    },
    shake() {
      session?.shake();
    },
    stop() {
      end('stopped');
    },
  };
}
