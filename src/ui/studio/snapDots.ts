import type { AvailableAnchor } from '../../domain/occupancy';
import type { StudioPort } from '../../application/studioController';
import { samePort } from './placement';

export type SnapDotsMode = 'selected' | 'all';

/** Cycles the Titik Sambung control between the selected part and every connection point. */
export function cycleSnapDotsMode(mode: SnapDotsMode): SnapDotsMode {
  return mode === 'selected' ? 'all' : 'selected';
}

export function snapDotsLabel(mode: SnapDotsMode, labels: { readonly selectedDots: string; readonly allDots: string }) {
  return mode === 'all' ? labels.allDots : labels.selectedDots;
}

export function visibleSnapDots(ports: readonly AvailableAnchor[], mode: SnapDotsMode,
  selectedInstanceId: string | null, target: StudioPort | null): readonly AvailableAnchor[] {
  if (mode === 'all') return ports;
  return ports.filter(port => port.instanceId === selectedInstanceId || samePort(port, target));
}
