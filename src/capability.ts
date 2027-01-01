// @ottili/foundation-capabilities — what every capability surface has in common.
//
// A capability surface is the typed edge between a product's UI and a platform mechanism. It is
// not a component and not a transport: Foundation owns the renderer (workstream E) and
// `@ottili/foundation-client` owns the wire. What lives here is the part in between — the calls a
// capability offers, and the translation of every outcome into the state vocabulary the
// renderer already knows how to draw.
//
// That translation is the reason these modules exist. Without it, every product writes its own
// `catch` and decides for itself whether a 403 is "forbidden" or "something went wrong", and the
// two products then disagree in front of the same person.

import type { FeatureState } from '@ottili/foundation-contracts/renderer';

export const CAPABILITY_MODULE_PREFIX = 'ottili.foundation.capabilities' as const;

/** What a capability call returns: either a value or a state the renderer can draw. */
export type CapabilityResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly state: FeatureState };

export function ok<T>(value: T): CapabilityResult<T> {
  return Object.freeze({ ok: true as const, value });
}

export function failed<T>(state: FeatureState): CapabilityResult<T> {
  return Object.freeze({ ok: false as const, state });
}

/**
 * The transport a capability surface is given.
 *
 * One function. A capability that took a `fetch` would be a capability that could talk to
 * anything; taking a call port means the host decides what the base URL, the credentials and the
 * retry policy are, and a surface cannot quietly reach past them.
 */
export interface CapabilityPort {
  call<T>(request: {
    readonly operation: string;
    readonly body?: unknown;
    readonly idempotencyKey?: string;
  }): Promise<CapabilityCallOutcome<T>>;
}

export type CapabilityCallOutcome<T> =
  | { readonly kind: 'ok'; readonly value: T }
  | {
      readonly kind: 'problem';
      readonly code: string;
      readonly status: number;
      readonly detail?: string;
      readonly retry_after_seconds?: number;
      readonly capability_id?: string;
      readonly approval_id?: string;
      readonly expected_revision?: string;
      readonly actual_revision?: string;
      readonly service_id?: string;
    }
  | { readonly kind: 'offline' };

/**
 * One problem code to one state, in one table.
 *
 * The table is the whole point. Every product that mapped errors itself produced a different
 * answer for the same code, and the difference was visible to the person using both products.
 * A code that is not in the table becomes `failed` with its own reason attached, which is honest;
 * inventing a friendlier state for an unrecognised code is how a permission error becomes a
 * spinner.
 */
export function stateForProblem(
  outcome: Extract<CapabilityCallOutcome<unknown>, { kind: 'problem' }>,
): FeatureState {
  switch (outcome.code) {
    case 'permission_denied':
    case 'forbidden':
      return Object.freeze({
        state: 'permission_denied',
        reason_key: 'foundation.state.permission_denied.body',
      });
    case 'entitlement_missing':
      return Object.freeze({
        state: 'entitlement_locked',
        capability_id: outcome.capability_id ?? 'unknown',
      });
    case 'approval_required':
    case 'approval_pending':
      return Object.freeze({
        state: 'approval_pending',
        approval_id: outcome.approval_id ?? 'unknown',
      });
    case 'rate_limited':
      return Object.freeze({
        state: 'rate_limited',
        retry_after_seconds: outcome.retry_after_seconds ?? 30,
      });
    case 'maintenance':
      return Object.freeze({ state: 'maintenance' });
    case 'dependency_degraded':
      return Object.freeze({
        state: 'degraded',
        service_id: outcome.service_id ?? 'unknown',
        retryable: true,
      });
    case 'dependency_unavailable':
      return Object.freeze({
        state: 'degraded',
        service_id: outcome.service_id ?? 'unknown',
        retryable: true,
      });
    case 'conflict':
    case 'revision_conflict':
      return Object.freeze({
        state: 'conflict',
        expected_revision: outcome.expected_revision ?? 'unknown',
        actual_revision: outcome.actual_revision ?? 'unknown',
      });
    case 'contract_violation':
      return Object.freeze({ state: 'contract_mismatch', reason: 'contract_violation' });
    case 'read_only':
      return Object.freeze({ state: 'read_only', reason_key: 'foundation.state.read_only.body' });
    default:
      return Object.freeze({
        state: 'failed',
        request_id: outcome.detail ?? outcome.code,
        retryable: outcome.status >= 500,
      });
  }
}

/** Run one capability call and turn every outcome into a result the renderer can use. */
export async function invoke<T>(
  port: CapabilityPort,
  request: {
    readonly operation: string;
    readonly body?: unknown;
    readonly idempotencyKey?: string;
  },
): Promise<CapabilityResult<T>> {
  const outcome = await port.call<T>(request);
  if (outcome.kind === 'ok') return ok(outcome.value);
  if (outcome.kind === 'offline') return failed(Object.freeze({ state: 'offline' }));
  return failed(stateForProblem(outcome));
}

/**
 * The descriptor a capability surface publishes about itself.
 *
 * Read by the Foundation shell to decide what a product may contribute, and by the design gate to
 * check that every capability a manifest names actually exists. It is derived from the module
 * rather than hand-written, so a surface cannot advertise an operation it does not have.
 */
export interface CapabilityDescriptor {
  readonly capability_id: string;
  readonly module_id: string;
  readonly contract: string;
  readonly wire_tag: string;
  readonly operations: readonly string[];
  readonly owner: string;
}

export function describeCapability(input: CapabilityDescriptor): CapabilityDescriptor {
  return Object.freeze({
    ...input,
    operations: Object.freeze([...input.operations].sort()),
  });
}
