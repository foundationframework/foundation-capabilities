// @ottili/foundation-capabilities — the approvals capability surface.
//
// The surface deliberately has no "approve" that takes only a request id. Every call carries the
// input digest, because an approval authorizes one exact thing and a UI that forgot to send what
// it was approving would be asking the mechanism to trust it.

import type { ApprovalsApprovalRequest, ApprovalsReceipt } from '@ottili/contracts-core/approvals';
import { APPROVALS_WIRE_TAG } from '@ottili/contracts-core/approvals';
import { describeCapability, invoke } from './capability.js';
import type { CapabilityDescriptor, CapabilityPort, CapabilityResult } from './capability.js';

export const MODULE_ID = 'ottili.foundation.capabilities/approvals' as const;

export interface ApprovalsCapability {
  pending(): Promise<CapabilityResult<readonly ApprovalsApprovalRequest[]>>;
  read(requestId: string): Promise<CapabilityResult<ApprovalsApprovalRequest>>;
  decide(input: {
    readonly request_id: string;
    readonly verdict: 'grant' | 'deny';
    readonly comment?: string;
    /** Present when the requirement asked for step-up. The mechanism verifies it, not the UI. */
    readonly step_up_challenge_id?: string;
  }): Promise<CapabilityResult<ApprovalsApprovalRequest>>;
  receipt(requestId: string): Promise<CapabilityResult<ApprovalsReceipt>>;
}

const OPERATIONS = ['approvals.pending', 'approvals.read', 'approvals.decide', 'approvals.receipt'];

export function approvalsCapability(port: CapabilityPort): ApprovalsCapability {
  // Annotated before freezing: `Object.freeze` on a bare literal loses the contextual
  // type, and the arrow parameters then infer as `any` — which is exactly the typing
  // this surface exists to provide.
  const capability: ApprovalsCapability = {
    pending: () => invoke(port, { operation: 'approvals.pending' }),
    read: (requestId) =>
      invoke(port, { operation: 'approvals.read', body: { request_id: requestId } }),
    decide: (body) =>
      invoke(port, { operation: 'approvals.decide', body, idempotencyKey: body.request_id }),
    receipt: (requestId) =>
      invoke(port, { operation: 'approvals.receipt', body: { request_id: requestId } }),
  };
  return Object.freeze(capability);
}

export function describe(): CapabilityDescriptor {
  return describeCapability({
    capability_id: 'platform.approvals',
    module_id: MODULE_ID,
    contract: 'contract://platform/approvals/v2',
    wire_tag: APPROVALS_WIRE_TAG,
    operations: OPERATIONS,
    owner: 'platform.approvals',
  });
}
