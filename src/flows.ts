// @ottili/foundation-capabilities — the flows capability surface.
//
// A product's UI starts runs and watches them; it does not publish definitions here. Publishing
// goes through the editor contract in `@ottili/flows-sdk/editor`, which refuses a definition with
// findings — and a capability surface that offered a second publish path would be a second place
// that check could be skipped.

import type { FlowsFlowRun } from '@ottili/contracts-core/flows';
import { FLOWS_WIRE_TAG } from '@ottili/contracts-core/flows';
import { describeCapability, invoke } from './capability.js';
import type { CapabilityDescriptor, CapabilityPort, CapabilityResult } from './capability.js';

export const MODULE_ID = 'ottili.foundation.capabilities/flows' as const;

export interface FlowsCapability {
  /** The idempotency key is required: a double-clicked "run" must start one run. */
  start(input: {
    readonly flow_id: string;
    readonly idempotency_key: string;
  }): Promise<CapabilityResult<{ readonly run: FlowsFlowRun; readonly replayed: boolean }>>;
  read(runId: string): Promise<CapabilityResult<FlowsFlowRun>>;
  cancel(input: {
    readonly run_id: string;
    readonly reason?: string;
  }): Promise<CapabilityResult<FlowsFlowRun>>;
  replay(runId: string): Promise<CapabilityResult<{ readonly run: FlowsFlowRun }>>;
}

const OPERATIONS = ['flows.start', 'flows.read', 'flows.cancel', 'flows.replay'];

export function flowsCapability(port: CapabilityPort): FlowsCapability {
  // Annotated before freezing: `Object.freeze` on a bare literal loses the contextual
  // type, and the arrow parameters then infer as `any` — which is exactly the typing
  // this surface exists to provide.
  const capability: FlowsCapability = {
    start: (body) =>
      invoke(port, { operation: 'flows.start', body, idempotencyKey: body.idempotency_key }),
    read: (runId) => invoke(port, { operation: 'flows.read', body: { run_id: runId } }),
    cancel: (body) =>
      invoke(port, { operation: 'flows.cancel', body, idempotencyKey: body.run_id }),
    replay: (runId) => invoke(port, { operation: 'flows.replay', body: { run_id: runId } }),
  };
  return Object.freeze(capability);
}

export function describe(): CapabilityDescriptor {
  return describeCapability({
    capability_id: 'platform.flows',
    module_id: MODULE_ID,
    contract: 'contract://platform/flows/v2',
    wire_tag: FLOWS_WIRE_TAG,
    operations: OPERATIONS,
    owner: 'platform.flows',
  });
}
