import type { SavedDesignV3, ValidatedReferenceContext } from '../domain/controlledData';
import { restoreSavedDesignV3 } from '../domain/savedDesignRestore';
import { serializeSavedDesignV3 } from '../domain/savedDesignSerializer';
import type { CloudId, DesignRepository, SlotId, SlotMetadata, SlotTarget } from '../persistence/designRepository';
import type { CloudError, CloudServices } from './cloudPorts';

/** `kept` and `changed` are safe in the cloud but also still in the browser. */
export type MigrationResult = 'moved' | 'kept' | 'changed' | 'rejected' | 'failed';

export interface MigrationState {
  readonly phase: 'closed' | 'offer' | 'running' | 'done';
  /** Usable designs still in the browser. */
  readonly count: number;
  /** Corrupt or incompatible slots, which are never touched. */
  readonly skipped: number;
  readonly rows: readonly { readonly slotId: SlotId; readonly name: string; readonly result: MigrationResult }[];
  readonly error: CloudError | null;
}

export type LocalMigration = ReturnType<typeof createLocalMigration>;

/**
 * Moves browser slots to the cloud. A slot is deleted only after the server named it as imported,
 * and only if it still holds the revision that was sent.
 */
export function createLocalMigration(
  { catalog, starter }: ValidatedReferenceContext, local: DesignRepository, cloud: CloudServices,
  onImported: (slot: SlotTarget, design: SlotTarget<CloudId>) => void = () => {},
) {
  let state: MigrationState = { phase: 'closed', count: 0, skipped: 0, rows: [], error: null };
  const listeners = new Set<() => void>();

  function publish(patch: Partial<MigrationState>) {
    state = { ...state, ...patch };
    listeners.forEach(listener => listener());
  }

  async function scan() {
    const result = await local.list().catch(() => null);
    const usable: { metadata: SlotMetadata; payload: SavedDesignV3 }[] = [];
    let skipped = 0;
    for (const slot of result?.ok ? result.value : []) {
      if (slot.kind === 'empty') continue;
      const restored = slot.kind === 'occupied' ? restoreSavedDesignV3(starter, slot.payload, catalog) : null;
      const payload = restored?.ok ? serializeSavedDesignV3(restored.design, catalog) : null;
      if (slot.kind === 'occupied' && payload?.ok) usable.push({ metadata: slot.metadata, payload: payload.design });
      else skipped++;
    }
    publish({ count: usable.length, skipped });
    return usable;
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    refresh: async () => { if (state.phase !== 'running') await scan(); },
    async offer() {
      if (state.phase === 'running') return;
      const usable = await scan();
      if (usable.length) publish({ phase: 'offer', rows: [], error: null });
    },
    close() { if (state.phase !== 'running') publish({ phase: 'closed', rows: [], error: null }); },
    async run() {
      if (state.phase !== 'offer' && state.phase !== 'done') return;
      publish({ phase: 'running', error: null });
      const sent = await scan();
      if (!sent.length) { publish({ phase: 'closed', rows: [] }); return; }
      const report = await cloud.importLocal(sent.map(({ metadata, payload }) => ({
        localSlotId: metadata.slotId, localRevisionToken: metadata.revisionToken, displayName: metadata.displayName,
        payload, thumbnail: metadata.thumbnail, lastSavedAt: metadata.lastSavedAt,
      })));
      const rows: { slotId: SlotId; name: string; result: MigrationResult }[] = [];
      for (const { metadata: { slotId, displayName, revisionToken } } of sent) {
        const imported = report.ok ? report.value.imported.find(item => item.localSlotId === slotId) : undefined;
        let result: MigrationResult = report.ok && report.value.rejected.includes(slotId) ? 'rejected' : 'failed';
        if (imported) {
          const slot = { slotId, expectedRevision: revisionToken };
          const deleted = await local.delete(slot).catch(() => ({ ok: false, code: 'storage-error' } as const));
          result = deleted.ok ? 'moved' : deleted.code === 'conflict' ? 'changed' : 'kept';
          if (!imported.alreadyImported) onImported(slot, { slotId: imported.cloudId, expectedRevision: imported.revisionToken });
        }
        rows.push({ slotId, name: displayName, result });
      }
      await scan();
      publish({ phase: 'done', rows, error: report.ok ? null : report.code });
    },
  };
}
