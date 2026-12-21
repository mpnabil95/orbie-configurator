/**
 * WP-2 pure semantic contracts and result shapes.
 * The semantic state is the exact seven-key Saved-Design v3 envelope;
 * manifest metadata and pricing remain outside that state.
 */
import type {
  SavedDesignV3,
  SavedDesignV3Attachment,
  SavedDesignV3Instance,
} from './controlledData';

export type SemanticDesignState = SavedDesignV3;
export type SemanticInstance = SavedDesignV3Instance;
export type SemanticAttachment = SavedDesignV3Attachment;

/** O-WP2-01 identity quaternion in [x, y, z, w] order. */
export const IDENTITY_ROTATION_OFFSET = [0, 0, 0, 1] as const;

export type SemanticReasonCode =
  | 'WP2-INSTANCE-LIMIT'
  | 'WP2-DEPTH-LIMIT'
  | 'WP2-SCHEMA-INVALID'
  | 'WP2-IDENTITY-MISMATCH'
  | 'WP2-DUPLICATE-INSTANCE-ID'
  | 'WP2-INVALID-INSTANCE-ID'
  | 'WP2-INSTANCE-NOT-FOUND'
  | 'WP2-PRODUCT-NOT-FOUND'
  | 'WP2-INVALID-PRODUCT-ROLE'
  | 'WP2-PRODUCT-NOT-SELECTABLE'
  | 'WP2-COLOR-NOT-ALLOWED'
  | 'WP2-ANCHOR-NOT-FOUND'
  | 'WP2-RULE-NOT-ALLOWED'
  | 'WP2-ANCHOR-OCCUPIED'
  | 'WP2-STRUCTURAL-INTEGRITY'
  | 'WP2-ORPHAN-OR-CYCLE'
  | 'WP2-NO-AVAILABLE-ANCHOR'
  | 'WP2-STRUCTURAL-REMOVE-FORBIDDEN'
  | 'WP2-DEPENDENT-ATTACHMENTS'
  | 'WP2-CHAIN-CAPACITY-EXCEEDED'
  | 'WP2-PRICING-UNKNOWN-PRODUCT';

export interface SemanticDiagnostic {
  readonly code: SemanticReasonCode;
  readonly path?: string;
  readonly message: string;
}

export interface CommandFailure {
  readonly ok: false;
  readonly reasonCode: SemanticReasonCode;
  readonly message: string;
  readonly stateUnchanged: true;
}

export interface CommandSuccessBase {
  readonly ok: true;
  readonly nextState: SemanticDesignState;
  readonly affectedInstanceId: string;
}

export type CommandSuccess<Extra extends object = Record<never, never>> = CommandSuccessBase & Extra;

export type CommandResult<Extra extends object = Record<never, never>> =
  | CommandSuccess<Extra>
  | CommandFailure;

export function commandFailure(reasonCode: SemanticReasonCode, message: string): CommandFailure {
  return {
    ok: false,
    reasonCode,
    message,
    stateUnchanged: true,
  };
}

/** Pure manual clone of the exact v3 envelope (new objects and arrays). */
export function cloneDesignState(state: SemanticDesignState): SemanticDesignState {
  return {
    designSchemaVersion: state.designSchemaVersion,
    starterId: state.starterId,
    fixtureVersion: state.fixtureVersion,
    catalogId: state.catalogId,
    catalogVersion: state.catalogVersion,
    instances: state.instances.map((instance) => ({
      id: instance.id,
      productId: instance.productId,
      colorId: instance.colorId,
    })),
    attachments: state.attachments.map((attachment) => ({
      parentInstance: attachment.parentInstance,
      parentAnchor: attachment.parentAnchor,
      childInstance: attachment.childInstance,
      childAnchor: attachment.childAnchor,
      rotationOffset: [...attachment.rotationOffset],
    })),
  };
}
