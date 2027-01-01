// @ottili/foundation-capabilities — the actions capability surface.
//
// The two-step shape is the point. A UI preflights, gets a plan and renders what the plan says —
// allowed, challenged, awaiting approval or denied — and then executes *that plan*. A surface
// that offered a single `run` would be a surface in which the client decides whether it is
// permitted, and the plan digest exists precisely so it cannot.

import type { ActionPreflightResult, ActionReceipt } from '@ottili/contracts-core/action';
import { describeCapability, invoke } from './capability.js';
import type { CapabilityDescriptor, CapabilityPort, CapabilityResult } from './capability.js';

export const MODULE_ID = 'ottili.foundation.capabilities/actions' as const;

export interface ActionSummary {
  readonly action_id: string;
  readonly version: string;
  readonly owner: string;
  readonly supports_dry_run: boolean;
}

export interface ActionsCapability {
  /** Semantic discovery, so a caller that knows its intent can find the action without its id. */
  discover(query: {
    readonly text?: string;
    readonly mutation?: string;
    readonly externality?: string;
  }): Promise<CapabilityResult<readonly ActionSummary[]>>;
  preflight(input: {
    readonly action_id: string;
    readonly action_version?: string;
    readonly input_digest: string;
    readonly idempotency_key?: string;
    readonly dry_run?: boolean;
  }): Promise<CapabilityResult<ActionPreflightResult>>;
  execute(input: {
    readonly plan_digest: string;
    readonly input_digest: string;
  }): Promise<CapabilityResult<ActionReceipt>>;
  receipt(receiptId: string): Promise<CapabilityResult<ActionReceipt>>;
}

const OPERATIONS = ['actions.discover', 'actions.preflight', 'actions.execute', 'actions.receipt'];

export function actionsCapability(port: CapabilityPort): ActionsCapability {
  // Annotated before freezing: `Object.freeze` on a bare literal loses the contextual
  // type, and the arrow parameters then infer as `any` — which is exactly the typing
  // this surface exists to provide.
  const capability: ActionsCapability = {
    discover: (body) => invoke(port, { operation: 'actions.discover', body }),
    preflight: (body) => invoke(port, { operation: 'actions.preflight', body }),
    // The plan digest is the idempotency key. Two clicks on one button present one plan and
    // produce one execution, without the UI having to generate a key of its own.
    execute: (body) =>
      invoke(port, { operation: 'actions.execute', body, idempotencyKey: body.plan_digest }),
    receipt: (receiptId) =>
      invoke(port, { operation: 'actions.receipt', body: { receipt_id: receiptId } }),
  };
  return Object.freeze(capability);
}

export function describe(): CapabilityDescriptor {
  return describeCapability({
    capability_id: 'platform.actions',
    module_id: MODULE_ID,
    contract: 'contract://platform/action/v1',
    wire_tag: 'ottili.action/v1',
    operations: OPERATIONS,
    owner: 'platform.contracts',
  });
}
