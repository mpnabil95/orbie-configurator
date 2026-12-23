import { cloneDesignState } from '../domain/semanticState';
import type { CommandResult, SemanticDesignState } from '../domain/semanticState';
import type { AvailableAnchor } from '../domain/occupancy';

export type DesignHistory = Readonly<{
  past: readonly SemanticDesignState[];
  present: SemanticDesignState;
  future: readonly SemanticDesignState[];
}>;

export function createDesignHistory(present: SemanticDesignState): DesignHistory {
  return { past: [], present, future: [] };
}

export function equalDesign(left: SemanticDesignState, right: SemanticDesignState): boolean {
  return left === right || JSON.stringify(cloneDesignState(left)) === JSON.stringify(cloneDesignState(right));
}

export function commitDesign(history: DesignHistory, result: CommandResult): DesignHistory {
  if (!result.ok) return history;
  const { past, present } = history;
  const next = result.nextState;
  // Compare the v3 fields in a fixed order, independent of input object key order.
  if (equalDesign(present, next)) {
    return history;
  }
  return { past: [...past.slice(-49), present], present: next, future: [] };
}

export function undoDesign(history: DesignHistory): DesignHistory {
  const { past, present, future } = history;
  const previous = past.at(-1);
  if (!previous) return history;
  return { past: past.slice(0,-1), present: previous, future: [present,...future] };
}

export function redoDesign(history: DesignHistory): DesignHistory {
  const { past, present, future } = history;
  if (!future.length) return history;
  return { past: [...past,present], present: future[0], future: future.slice(1) };
}

type Port = Pick<AvailableAnchor, 'instanceId' | 'anchorId'>;

export function reconcileSelection(state: SemanticDesignState, selected: string | null,
  port: Port | null, available: readonly Port[]) {
  return {
    selected: selected && !state.instances.some(i => i.id === selected) ? 'instance-base' : selected,
    port: available.some(a => a.instanceId === port?.instanceId && a.anchorId === port.anchorId) ? port : null,
  };
}

export function historyShortcut(event: Pick<KeyboardEvent,'key'|'ctrlKey'|'metaKey'|'shiftKey'|'altKey'>,
  target: Pick<HTMLElement,'tagName'|'isContentEditable'> | null) {
  if (target && (target.isContentEditable || ['INPUT','TEXTAREA','SELECT'].includes(target.tagName))) return;
  if (event.altKey || !(event.ctrlKey || event.metaKey)) return;
  const key = event.key.toLowerCase();
  if (key === 'z') return event.shiftKey ? redoDesign : undoDesign;
  if (key === 'y' && event.ctrlKey && !event.shiftKey) return redoDesign;
}
