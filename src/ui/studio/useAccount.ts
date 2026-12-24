import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createAccountController, type AccountController } from '../../application/accountController';
import type { CloudServices } from '../../application/cloudPorts';
import type { AccountHandle } from './accountContext';
import type { StudioControllerHandle } from './useStudioController';

const noStore = { subscribe: () => () => {}, getSnapshot: () => null };

export function useAccount(cloud: CloudServices | null, studio: StudioControllerHandle): AccountHandle | null {
  const { controller: studioController, local } = studio;
  const [controller] = useState<AccountController | null>(() => cloud && createAccountController(cloud, studioController, local));
  const store = controller ?? noStore;
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  useEffect(() => controller?.start(), [controller]);
  return useMemo(() => cloud && controller && state ? {
    cloud, controller, state,
    signOut: () => {
      // A dead session has nothing to end on the server.
      if (state.status === 'expired') controller.continueAsGuest();
      else void studioController.leave(() => controller.signOut());
    },
  } : null, [cloud, controller, state, studioController]);
}
