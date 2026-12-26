import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { ValidatedReferenceContext } from '../../domain/controlledData';
import { selectStudioDerivedView } from '../../application/studioController';
import { createStudioPersistenceController } from '../../application/studioPersistenceController';
import type { DesignRepository } from '../../persistence/designRepository';
import { IndexedDbDesignRepository } from '../../persistence/indexedDbDesignRepository';
import { useAvailability } from '../catalog/catalogContext';

export function useStudioController(context: ValidatedReferenceContext, repository?: DesignRepository) {
  const [local] = useState<DesignRepository>(() => repository ?? new IndexedDbDesignRepository(context.catalog));
  const [controller] = useState(() => createStudioPersistenceController(context, local));
  const session = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  const availability = useAvailability();
  useEffect(() => controller.updateContext(context), [controller, context]);
  useEffect(() => controller.updateAvailability(availability), [controller, availability]);
  const state = session.studio;
  const derived = useMemo(() => selectStudioDerivedView(state, context.catalog), [state, context]);
  return { state, derived, dispatch: controller.dispatch, session, controller, local };
}

export type StudioControllerHandle = ReturnType<typeof useStudioController>;
