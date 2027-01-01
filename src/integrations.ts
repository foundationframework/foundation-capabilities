// @ottili/foundation-capabilities — the integrations capability surface.
//
// Connecting a company to an external provider, and nothing else. There is no operation here for
// a developer API key, a developer OAuth application or an event-webhook subscription: those
// belong to the Developer Platform, and a surface that offered them would put a second authority
// in front of a tenant.
//
// No operation returns a credential. `beginAuthorization` returns a URL to send the person to,
// `completeAuthorization` happens server-side from the provider's redirect, and the connection a
// UI reads carries a reference and a state.

import type {
  IntegrationsProviderConnection,
  IntegrationsProviderProfile,
} from '@ottili/contracts-core/integrations';
import { INTEGRATIONS_WIRE_TAG } from '@ottili/contracts-core/integrations';
import { describeCapability, invoke } from './capability.js';
import type { CapabilityDescriptor, CapabilityPort, CapabilityResult } from './capability.js';

export const MODULE_ID = 'ottili.foundation.capabilities/integrations' as const;

export interface IntegrationsCapability {
  providers(): Promise<CapabilityResult<readonly IntegrationsProviderProfile[]>>;
  connections(): Promise<CapabilityResult<readonly IntegrationsProviderConnection[]>>;
  beginAuthorization(input: {
    readonly provider_id: string;
    readonly requested_scopes: readonly string[];
  }): Promise<CapabilityResult<{ readonly authorize_url: string; readonly connection_id: string }>>;
  revoke(connectionId: string): Promise<CapabilityResult<IntegrationsProviderConnection>>;
  /** The audit trail a tenant can read: rotations, revocations and rejected callbacks. */
  history(
    connectionId: string,
  ): Promise<CapabilityResult<readonly { readonly event: string; readonly occurred_at: string }[]>>;
}

const OPERATIONS = [
  'integrations.providers',
  'integrations.connections',
  'integrations.begin_authorization',
  'integrations.revoke',
  'integrations.history',
];

export function integrationsCapability(port: CapabilityPort): IntegrationsCapability {
  // Annotated before freezing: `Object.freeze` on a bare literal loses the contextual
  // type, and the arrow parameters then infer as `any` — which is exactly the typing
  // this surface exists to provide.
  const capability: IntegrationsCapability = {
    providers: () => invoke(port, { operation: 'integrations.providers' }),
    connections: () => invoke(port, { operation: 'integrations.connections' }),
    beginAuthorization: (body) =>
      invoke(port, { operation: 'integrations.begin_authorization', body }),
    revoke: (connectionId) =>
      invoke(port, {
        operation: 'integrations.revoke',
        body: { connection_id: connectionId },
        idempotencyKey: connectionId,
      }),
    history: (connectionId) =>
      invoke(port, { operation: 'integrations.history', body: { connection_id: connectionId } }),
  };
  return Object.freeze(capability);
}

export function describe(): CapabilityDescriptor {
  return describeCapability({
    capability_id: 'platform.integrations',
    module_id: MODULE_ID,
    contract: 'contract://platform/integrations/v2',
    wire_tag: INTEGRATIONS_WIRE_TAG,
    operations: OPERATIONS,
    owner: 'platform.integrations',
  });
}
