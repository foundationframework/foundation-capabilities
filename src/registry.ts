// @ottili/foundation-capabilities — the registry capability surface.
//
// Real implementation of the module that shipped as a D0 identity-only scaffold (see
// GAP_AUDIT.md). Wired against the real, running gateway routes in
// ottili-platform/services/gateway/src/domains/registry.mjs -- read there for the exact
// request/response shapes this file mirrors.
//
// The registry stores manifests of many different `kind`s (product manifests, capability
// contributions, etc.) under one signed, chained, verifiable log. `record` and `manifest` are
// deliberately typed as records of unknown JSON rather than a fixed shape: the registry's own
// contract makes no promise about what a given `kind` contains, only that whatever was submitted
// is what a caller reading it back gets, chained and signed. A capability surface that invented a
// narrower type here would be asserting a shape the mechanism never guaranteed.

import { describeCapability, invoke } from './capability.js';
import type { CapabilityDescriptor, CapabilityPort, CapabilityResult } from './capability.js';
import type { ModuleDescriptor } from './dashboard.js';

export const MODULE_ID = 'ottili.foundation.capabilities/registry' as const;

export interface RegistryRecord {
  readonly kind: string;
  readonly record_id: string;
  readonly manifest: Readonly<Record<string, unknown>>;
  readonly revision_id: string;
  readonly created_at: string;
}

export interface RegistryRevision {
  readonly revision_id: string;
  readonly manifest: Readonly<Record<string, unknown>>;
  readonly created_at: string;
  readonly created_by: { readonly actor_type: string; readonly actor_id: string };
}

export interface RegistrySubmitResult {
  readonly ok: boolean;
  readonly revision: RegistryRevision | null;
  readonly reason_code: string | null;
  readonly detail: string | null;
}

export interface RegistryAuditEntry {
  readonly kind: string;
  readonly record_id: string;
  readonly accepted: boolean;
  readonly reason_code: string | null;
  readonly at: string;
}

export interface RegistryVerifyProblem {
  readonly kind: string;
  readonly record_id: string;
  readonly detail: string;
}

export interface RegistryCapability {
  /** The current, live record of one kind and id — null once it is revoked. */
  read(kind: string, recordId: string): Promise<CapabilityResult<RegistryRecord | null>>;
  /** Every revision ever submitted for one record, oldest first. */
  history(kind: string, recordId: string): Promise<CapabilityResult<readonly RegistryRevision[]>>;
  /** Submits a manifest; the wiring signs it with the registry's configured key before storing it. */
  submit(input: {
    readonly kind: string;
    readonly manifest: Readonly<Record<string, unknown>>;
    readonly expected_revision_id?: string | null;
    readonly operation?: string | null;
    readonly idempotencyKey: string;
  }): Promise<CapabilityResult<RegistrySubmitResult>>;
  /** The audit trail of every submission this registry process has seen, accepted or not. */
  audit(): Promise<CapabilityResult<readonly RegistryAuditEntry[]>>;
  /** Verifies every chain, every signature and every stored manifest in the registry. */
  verify(): Promise<CapabilityResult<readonly RegistryVerifyProblem[]>>;
}

const OPERATIONS = [
  'registry.record.read',
  'registry.record.history.read',
  'registry.record.submit',
  'registry.audit.read',
  'registry.verify.run',
];

export function registryCapability(port: CapabilityPort): RegistryCapability {
  const capability: RegistryCapability = {
    read: async (kind, recordId) => {
      const result = await invoke<{ record: RegistryRecord | null }>(port, {
        operation: 'registry.record.read',
        body: { kind, record_id: recordId },
      });
      return result.ok ? { ok: true, value: result.value.record } : result;
    },
    history: async (kind, recordId) => {
      const result = await invoke<{ revisions: readonly RegistryRevision[] }>(port, {
        operation: 'registry.record.history.read',
        body: { kind, record_id: recordId },
      });
      return result.ok ? { ok: true, value: result.value.revisions } : result;
    },
    submit: ({ idempotencyKey, ...body }) =>
      invoke(port, { operation: 'registry.record.submit', body, idempotencyKey }),
    audit: async () => {
      const result = await invoke<{ entries: readonly RegistryAuditEntry[] }>(port, {
        operation: 'registry.audit.read',
      });
      return result.ok ? { ok: true, value: result.value.entries } : result;
    },
    verify: async () => {
      const result = await invoke<{ problems: readonly RegistryVerifyProblem[] }>(port, {
        operation: 'registry.verify.run',
        body: {},
      });
      return result.ok ? { ok: true, value: result.value.problems } : result;
    },
  };
  return Object.freeze(capability);
}

export function describe(): CapabilityDescriptor {
  return describeCapability({
    capability_id: 'platform.registry',
    module_id: MODULE_ID,
    contract: 'contract://platform/registry/v2',
    wire_tag: 'registry.v2',
    operations: OPERATIONS,
    owner: 'platform.registry',
  });
}

// ------------------------------------------------------------------------------------ D0 surface
//
// The D0 registry scaffold shipped with a `describe` capability descriptor but no module-level
// description, and the fresh-consumer matrix imports `describeModule` from this subpath. A D0
// package that cannot describe itself cannot be part of a consumer that asserts on the result,
// so the description is added here alongside the existing `describe` rather than by hand-editing
// the generated client. `stage` stays 'D0': contract-bound behavior (record, verify, chain) is
// D1, and this function declares no behavior it does not have.

export function describeModule(): ModuleDescriptor {
  return Object.freeze({
    module_id: MODULE_ID,
    package: '@ottili/foundation-capabilities',
    version: '3.0.0-alpha.1',
    stage: 'D0' as const,
    declared_dependencies: Object.freeze([
      '@ottili/foundation-contracts',
      '@ottili/foundation-core',
      '@ottili/foundation-client',
    ]),
  });
}
