import { subtreeInstanceIds } from '../domain/semanticCommands';
import { equalDesign } from '../app/designHistory';
import type { ValidatedReferenceContext } from '../domain/controlledData';
import { restoreSavedDesignV3 } from '../domain/savedDesignRestore';
import { serializeSavedDesignV3 } from '../domain/savedDesignSerializer';
import type { SemanticDesignState } from '../domain/semanticState';
import { calculateSimulatedPricing } from '../domain/simulatedPricing';
import {
  isThumbnail, validName, type CloudId, type DesignId, type DesignRepository, type RepoError, type SaveDraft,
  type SlotId, type SlotMetadata as Metadata, type SlotRead as Read, type SlotTarget as Target,
} from '../persistence/designRepository';
import { createStudioState, reduceStudioState, type StudioAction, type StudioState } from './studioController';
import type { CatalogAvailability } from './catalogPorts';

type SlotMetadata = Metadata<DesignId>;
type SlotRead = Read<DesignId>;
type SlotTarget = Target<DesignId>;
/** Browser slots or cloud designs; the controller treats both alike except where `remote` matters. */
export type AnyDesignRepository = DesignRepository | DesignRepository<CloudId>;

export type SlotSummary =
  | { kind: 'empty'; slotId: DesignId }
  | {
      kind: 'occupied';
      slotId: DesignId;
      metadata: SlotMetadata;
      price: number;
      design: SemanticDesignState;
    }
  | { kind: 'corrupt' | 'incompatible'; slotId: DesignId; target: SlotTarget };

type Destination =
  | { kind: 'reset' }
  | { kind: 'open'; target: SlotTarget }
  /** Start an unsaved, unlinked draft from someone else's design. */
  | { kind: 'copy'; design: SemanticDesignState; name: string }
  /** Run `leave`, and clear the Studio only if it succeeds. */
  | { kind: 'leave'; leave: () => Promise<boolean> };
type Dialog =
  | { kind: 'guard'; destination: Destination }
  | { kind: 'overwrite'; destination?: Destination }
  | { kind: 'delete'; target: SlotTarget }
  /** The cloud holds a newer version; `target` is that version. */
  | { kind: 'conflict'; target: SlotTarget; lastSavedAt: string }
  | { kind: 'delete-component'; instanceId: string; descendantCount: number };
type Notice = RepoError | 'corrupt' | 'incompatible' | 'saved' | 'deleted' | 'cloud-changed';
export interface SaveOptions {
  readonly defaultNames: SaveDraft['defaultNames'];
  readonly fallbackName?: string;
  readonly capture: () => Promise<string | null>;
}

interface Session {
  readonly studio: StudioState;
  readonly displayName: string;
  /** True while designs are saved to the cloud account. */
  readonly remote: boolean;
  readonly linkedSlotId: DesignId | null;
  readonly linkedRevisionToken: string | null;
  readonly isDirty: boolean;
  readonly busy: boolean;
  readonly slots: readonly SlotSummary[] | null;
  readonly loadError: boolean;
  readonly dialog: Dialog | null;
  readonly notice: Notice | null;
}

export function slotTarget(slot: Exclude<SlotSummary, { kind: 'empty' }>): SlotTarget {
  return slot.kind === 'occupied'
    ? { slotId: slot.slotId, expectedRevision: slot.metadata.revisionToken }
    : slot.target;
}

export function createStudioPersistenceController(initialContext: ValidatedReferenceContext, initial: AnyDesignRepository) {
  let context = initialContext;
  let { catalog } = context;
  let availability: CatalogAvailability | null = null;
  let repository = initial as DesignRepository<DesignId>;
  let queuedSwitch: (() => void) | null = null;
  /** Browser slot the draft came from, remembered across a login so an import can re-link it. */
  let localOrigin: SlotTarget | null = null;
  const { starter } = context;
  let baseline = { design: starter, name: '' };
  let state: Session = {
    studio: createStudioState(context), displayName: '', linkedSlotId: null, linkedRevisionToken: null,
    isDirty: false, busy: false, remote: !!repository.remote, slots: null, loadError: false, dialog: null, notice: null,
  };
  const listeners = new Set<() => void>();
  let refreshId = 0;

  function publish(patch: Partial<Session>) {
    const next = { ...state, ...patch };
    state = {
      ...next,
      isDirty: !equalDesign(next.studio.history.present, baseline.design) || next.displayName.trim() !== baseline.name,
    };
    listeners.forEach(listener => listener());
  }

  function summary(row: SlotRead): SlotSummary {
    if (row.kind === 'empty') return row;
    if (row.kind === 'corrupt') return {
      kind: 'corrupt', slotId: row.slotId,
      target: { slotId: row.slotId, expectedRevision: row.revisionToken },
    };
    const { metadata, payload } = row;
    const restored = restoreSavedDesignV3(starter, payload, catalog);
    const target = { slotId: metadata.slotId, expectedRevision: metadata.revisionToken };
    if (!restored.ok) return {
      kind: restoreNotice(restored.reasonCode), slotId: metadata.slotId, target,
    };
    const price = calculateSimulatedPricing(restored.design, catalog);
    return price.ok
      ? {
          kind: 'occupied',
          slotId: metadata.slotId,
          metadata,
          price: price.totalIdr,
          design: restored.design,
        }
      : { kind: 'corrupt', slotId: metadata.slotId, target };
  }

  const unlink = { linkedSlotId: null, linkedRevisionToken: null } as const;

  async function refreshSlots() {
    const id = ++refreshId;
    const result = await repository.list().catch(() => ({ ok: false, code: 'storage-error' } as const));
    if (id !== refreshId) return;
    if (!result.ok) { publish({ loadError: true, notice: result.code }); return; }
    const slots = result.value.map(summary);
    const link = slots.find(slot => slot.slotId === state.linkedSlotId);
    if (repository.remote && state.linkedSlotId !== null) {
      // Keep the old revision when the cloud moved on: the next save must run into the conflict.
      const moved = link?.kind === 'occupied' && link.metadata.revisionToken !== state.linkedRevisionToken;
      publish({ slots, loadError: false, ...(!link ? { ...unlink, notice: 'gone' as const }
        : moved ? { notice: 'cloud-changed' as const } : {}) });
      return;
    }
    const lost = state.linkedSlotId !== null &&
      (link?.kind !== 'occupied' || link.metadata.revisionToken !== state.linkedRevisionToken);
    publish({ slots, loadError: false, ...(lost ? { ...unlink, notice: 'conflict' as const } : {}) });
  }

  async function run(work: () => Promise<boolean>): Promise<boolean> {
    if (state.busy) return false;
    refreshId++;
    publish({ busy: true, notice: null });
    try { return await work(); }
    catch { publish({ notice: 'storage-error', dialog: null }); return false; }
    finally {
      publish({ busy: false });
      const next = queuedSwitch;
      queuedSwitch = null;
      next?.();
      if (!state.slots && !state.loadError) void refreshSlots();
    }
  }

  async function complete(destination: Destination): Promise<boolean> {
    publish({ dialog: null });
    if (destination.kind === 'reset') {
      baseline = { design: starter, name: '' };
      publish({ ...unlink, displayName: '', studio: createStudioState(context) });
      localOrigin = null;
      return false;
    }
    if (destination.kind === 'leave') {
      if (await destination.leave()) await complete({ kind: 'reset' });
      return false;
    }
    if (destination.kind === 'copy') {
      // Compared with the starter, so the copy counts as unsaved work.
      baseline = { design: starter, name: '' };
      localOrigin = null;
      publish({ ...unlink, displayName: destination.name, studio: createStudioState(context, destination.design), notice: null });
      return true;
    }
    const { slotId, expectedRevision } = destination.target;
    const result = await repository.read(slotId);
    if (!result.ok) { publish({ notice: result.code }); return false; }
    const row = result.value;
    if (row.kind !== 'occupied' || row.metadata.revisionToken !== expectedRevision) {
      await refreshSlots();
      publish({ notice: row.kind === 'corrupt' ? 'corrupt' : !repository.remote ? 'conflict'
        : row.kind === 'empty' ? 'gone' : 'cloud-changed' });
      return false;
    }
    const restored = restoreSavedDesignV3(state.studio.history.present, row.payload, catalog);
    if (!restored.ok) {
      await refreshSlots();
      publish({ notice: restoreNotice(restored.reasonCode) });
      return false;
    }
    baseline = { design: restored.design, name: row.metadata.displayName };
    localOrigin = null;
    publish({
      studio: createStudioState(context, restored.design), displayName: row.metadata.displayName,
      linkedSlotId: slotId, linkedRevisionToken: expectedRevision,
    });
    return true;
  }

  async function save(
    mode: 'update' | 'new' | SlotTarget, options: SaveOptions, destination?: Destination,
  ): Promise<boolean> {
    publish({ dialog: null });
    const { displayName, linkedSlotId, linkedRevisionToken } = state;
    const serialized = serializeSavedDesignV3(state.studio.history.present, catalog);
    if (!serialized.ok || !validName(displayName)) { publish({ notice: 'invalid-input' }); return false; }
    if (mode === 'update' && (!linkedSlotId || !linkedRevisionToken || !state.isDirty)) return false;
    const capture = await options.capture().catch(() => null);
    const draft: SaveDraft = {
      payload: serialized.design, displayName, defaultNames: options.defaultNames, fallbackName: options.fallbackName,
      thumbnail: isThumbnail(capture) ? capture : null,
    };
    let result = mode === 'update' && linkedSlotId && linkedRevisionToken
      ? await repository.update(linkedSlotId, linkedRevisionToken, draft)
      : typeof mode === 'object' ? await repository.replace(mode, draft) : await repository.saveNew(draft);
    if (!result.ok && result.code === 'conflict' && repository.remote && mode === 'update' && linkedSlotId) {
      const latest = await repository.read(linkedSlotId);
      if (!latest.ok) { publish({ notice: latest.code }); return false; }
      const row = latest.value;
      if (row.kind === 'occupied') {
        const restored = restoreSavedDesignV3(starter, row.payload, catalog);
        const { metadata } = row;
        const sent = displayName.trim() || options.fallbackName?.trim();
        // Our own earlier save arrived but its answer did not: nothing is in conflict.
        if (restored.ok && metadata.displayName === sent && equalDesign(restored.design, serialized.design)) {
          result = { ok: true, value: metadata };
        } else {
          publish({ dialog: { kind: 'conflict', lastSavedAt: metadata.lastSavedAt,
            target: { slotId: metadata.slotId, expectedRevision: metadata.revisionToken } } });
          return false;
        }
      } else if (row.kind === 'empty') {
        result = { ok: false, code: 'gone' };
      } else { publish({ notice: 'cloud-changed' }); return false; }
    }
    if (!result.ok) {
      if (mode === 'update' && (result.code === 'conflict' || result.code === 'gone')) publish(unlink);
      if (result.code === 'conflict' || result.code === 'full' || result.code === 'gone') await refreshSlots();
      if (result.code === 'full' && !state.loadError) publish({ dialog: { kind: 'overwrite', destination } });
      else if (!state.loadError || result.code !== 'full') publish({ notice: result.code });
      return false;
    }
    const { slotId, displayName: name, revisionToken } = result.value;
    baseline = { design: serialized.design, name };
    localOrigin = null;
    publish({ displayName: name, linkedSlotId: slotId, linkedRevisionToken: revisionToken, notice: 'saved' });
    await refreshSlots();
    if (!destination) return false;
    const next = destination.kind === 'open' && mode === 'update' && destination.target.slotId === slotId
      ? { kind: 'open' as const, target: { slotId, expectedRevision: revisionToken } }
      : destination;
    return complete(next);
  }

  function request(destination: Destination): Promise<boolean> {
    if (state.busy || state.dialog) return Promise.resolve(false);
    if (state.isDirty) {
      publish({ dialog: { kind: 'guard', destination }, notice: null });
      return Promise.resolve(false);
    }
    return run(() => complete(destination));
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    /** New names and prices for the same catalog structure. The draft, its history and its name stay as they are. */
    updateContext(next: ValidatedReferenceContext) {
      if (next === context) return;
      context = next;
      catalog = next.catalog;
      if (!state.slots) return;
      publish({
        slots: state.slots.map(slot => {
          if (slot.kind !== 'occupied') return slot;
          const price = calculateSimulatedPricing(slot.design, catalog);
          return price.ok ? { ...slot, price: price.totalIdr } : slot;
        }),
      });
    },
    updateAvailability(next: CatalogAvailability | null) {
      if (next === availability) return;
      availability = next;
    },
    dispatch(action: StudioAction) {
      if (!state.busy && !state.dialog) publish({ studio: reduceStudioState(state.studio, catalog, action, availability) });
    },
    requestComponentDelete() {
      const { studio } = state;
      const instanceId = studio.selectedInstanceId;
      if (state.busy || state.dialog || !instanceId || instanceId === 'instance-base' ||
          !studio.history.present.instances.some(instance => instance.id === instanceId)) return false;
      const descendantCount = subtreeInstanceIds(studio.history.present, instanceId).length - 1;
      if (descendantCount) publish({ dialog: { kind: 'delete-component', instanceId, descendantCount } });
      else publish({ studio: reduceStudioState(studio, catalog,
        { type: 'REMOVE_COMPONENT', instanceId, cascadeSubtree: false }) });
      return true;
    },
    confirmComponentDelete() {
      const { studio, dialog } = state;
      if (state.busy || dialog?.kind !== 'delete-component') return;
      if (studio.selectedInstanceId !== dialog.instanceId ||
          subtreeInstanceIds(studio.history.present, dialog.instanceId).length - 1 !== dialog.descendantCount) {
        publish({ dialog: null });
        return;
      }
      publish({ dialog: null, studio: reduceStudioState(studio, catalog,
        { type: 'REMOVE_COMPONENT', instanceId: dialog.instanceId, cascadeSubtree: true }) });
    },
    editName(displayName: string) {
      if (!state.busy && !state.dialog) publish({ displayName });
    },
    refresh: () => state.busy ? Promise.resolve() : refreshSlots(),
    /** Like refresh, but the current list is known to be outdated and must not stay visible. */
    reload() {
      publish({ slots: null });
      return state.busy ? Promise.resolve() : refreshSlots();
    },
    dismissNotice: () => publish({ notice: null }),
    cancel() { if (!state.busy) publish({ dialog: null }); },
    save(mode: 'update' | 'new', options: SaveOptions) {
      return state.dialog ? Promise.resolve(false) : run(() => save(mode, options));
    },
    reset: () => request({ kind: 'reset' }),
    open: (target: SlotTarget) => request({ kind: 'open', target }),
    openCopy: (design: SemanticDesignState, name: string) => request({ kind: 'copy', design, name }),
    leave: (leave: () => Promise<boolean>) => request({ kind: 'leave', leave }),
    /**
     * Save to another place from now on. The draft always stays; the link to a saved design is kept
     * only when the same account comes back. Waits for a running operation to finish.
     */
    useRepository(next: AnyDesignRepository, { keepLink = false } = {}) {
      const apply = () => {
        const { linkedSlotId, linkedRevisionToken } = state;
        if (!keepLink) {
          localOrigin = !repository.remote && next.remote && linkedSlotId !== null
            ? { slotId: linkedSlotId, expectedRevision: linkedRevisionToken } : null;
        }
        repository = next as DesignRepository<DesignId>;
        refreshId++;
        publish({ ...(keepLink ? {} : unlink), remote: !!next.remote, slots: null, loadError: false, dialog: null, notice: null });
        void refreshSlots();
      };
      if (state.busy) queuedSwitch = apply;
      else apply();
    },
    /** The browser slot this draft came from now lives in the cloud. */
    relinkImported(local: Target<SlotId>, cloud: SlotTarget) {
      if (!repository.remote || state.busy || state.linkedSlotId !== null || localOrigin?.slotId !== local.slotId ||
          localOrigin.expectedRevision !== local.expectedRevision) return;
      localOrigin = null;
      publish({ linkedSlotId: cloud.slotId, linkedRevisionToken: cloud.expectedRevision });
    },
    resolveConflict(choice: 'load' | 'save-new', options: SaveOptions) {
      const dialog = state.dialog;
      if (dialog?.kind !== 'conflict') return Promise.resolve(false);
      return run(() => choice === 'load' ? complete({ kind: 'open', target: dialog.target }) : save('new', options));
    },
    guard(choice: 'discard' | 'save', options: SaveOptions) {
      const dialog = state.dialog;
      if (dialog?.kind !== 'guard') return Promise.resolve(false);
      return run(() => choice === 'discard' ? complete(dialog.destination)
        : save(state.linkedSlotId ? 'update' : 'new', options, dialog.destination));
    },
    overwrite(target: SlotTarget, options: SaveOptions) {
      const dialog = state.dialog;
      if (dialog?.kind !== 'overwrite' ||
          (dialog.destination?.kind === 'open' && dialog.destination.target.slotId === target.slotId)) {
        return Promise.resolve(false);
      }
      return run(() => save(target, options, dialog.destination));
    },
    askDelete(target: SlotTarget) {
      if (!state.busy && !state.dialog) publish({ dialog: { kind: 'delete', target }, notice: null });
    },
    confirmDelete() {
      const dialog = state.dialog;
      if (dialog?.kind !== 'delete') return Promise.resolve(false);
      return run(async () => {
        publish({ dialog: null });
        const result = await repository.delete(dialog.target);
        if (result.ok && state.linkedSlotId === dialog.target.slotId) publish(unlink);
        await refreshSlots();
        publish({ notice: result.ok ? (state.loadError ? state.notice : 'deleted')
          : result.code === 'conflict' && repository.remote ? 'cloud-changed' : result.code });
        return false;
      });
    },
  };
}

function restoreNotice(code: string) {
  return code === 'WP3-LEGACY-SCHEMA' || code === 'WP3-IDENTITY-MISMATCH' ? 'incompatible' : 'corrupt';
}

export type StudioPersistenceController = ReturnType<typeof createStudioPersistenceController>;
export type PersistenceNotice = NonNullable<Session['notice']>;
