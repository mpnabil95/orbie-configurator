import { useCallback, useMemo, useState } from 'react';
import type { ValidatedReferenceContext } from '../../domain/controlledData';
import {
  createStudioState,
  reduceStudioState,
  selectStudioDerivedView,
  type StudioAction,
  type StudioDerivedView,
  type StudioState,
} from '../../application/studioController';

export interface StudioControllerHandle {
  readonly state: StudioState;
  readonly derived: StudioDerivedView;
  readonly dispatch: (action: StudioAction) => void;
}

/**
 * Thin React binding around the pure Studio application controller.
 * All semantic mutations happen through the WP-2 commands inside the reducer.
 */
export function useStudioController(
  context: ValidatedReferenceContext,
): StudioControllerHandle {
  const [state, setState] = useState<StudioState>(() => createStudioState(context));
  const dispatch = useCallback(
    (action: StudioAction) => {
      setState((previous) => reduceStudioState(previous, context.catalog, action));
    },
    [context],
  );
  const derived = useMemo(
    () => selectStudioDerivedView(state, context.catalog),
    [state, context],
  );

  return { state, derived, dispatch };
}
