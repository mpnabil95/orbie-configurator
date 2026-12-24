import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createAccountController } from '../../application/accountController';
import type { CloudServices } from '../../application/cloudPorts';
import { createLocalMigration } from '../../application/localMigration';
import type { ValidatedReferenceContext } from '../../domain/controlledData';
import type { AccountHandle } from './accountContext';
import type { StudioControllerHandle } from './useStudioController';

const noStore = { subscribe: () => () => {}, getSnapshot: () => null };

export function useAccount(
  cloud: CloudServices | null, studio: StudioControllerHandle, context: ValidatedReferenceContext,
): AccountHandle | null {
  const { controller: studioController, local } = studio;
  const [parts] = useState(() => {
    if (!cloud) return null;
    const mover = createLocalMigration(context, local, cloud, studioController.relinkImported);
    return { mover, controller: createAccountController(cloud, studioController, local, () => void mover.offer()) };
  });
  const controller = parts?.controller ?? null;
  const mover = parts?.mover ?? null;
  const store = controller ?? noStore;
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const moverStore = mover ?? noStore;
  const migration = useSyncExternalStore(moverStore.subscribe, moverStore.getSnapshot, moverStore.getSnapshot);
  useEffect(() => controller?.start(), [controller]);
  return useMemo(() => cloud && controller && state && mover && migration ? {
    cloud, controller, state,
    signOut: () => {
      // A dead session has nothing to end on the server.
      if (state.status === 'expired') controller.continueAsGuest();
      else void studioController.leave(() => controller.signOut());
    },
    migration: {
      state: migration,
      offer: () => void mover.offer(),
      refresh: () => void mover.refresh(),
      start: () => void mover.run().then(() => studioController.refresh()),
      close: mover.close,
    },
  } : null, [cloud, controller, state, mover, migration, studioController]);
}
