// @ottili/foundation-capabilities — subpath "./capabilities/can"
//
// Capability-aware UI primitives: <Can>, useCapability, disabled-with-reason, upgrade prompts,
// request-access, usage meters.
//
// Until now every product rendered features conditionally and duplicated its own entitlement
// logic, so two products disagreed about the same grant and a control that the person lacked
// simply vanished - leaving them unsure why. This module is the single place that turns an
// entitlement question into a state the renderer already knows how to draw, and into the
// reason a disabled control shows.
//
// Framework-free on purpose. The decision logic lives here so the web renderer, the terminal
// renderer and the test harness all read one implementation; the React binding is a thin
// wrapper in can-react.ts and drags no framework in here.

import type { FeatureState } from '@ottili/foundation-contracts/renderer';
import type { CapabilityCatalogueKey } from './contracts.js';
import type { CapabilityPort, CapabilityResult } from '../capability.js';
import { actionKeyForStateName, blockedReasonKey } from './states.js';

export interface CapabilityCheck {
  readonly capability_id: string;
  readonly product_id?: string;
}

/** What a capability check returns: a state the renderer can draw, or a value. */
export type CanResult =
  | { readonly ok: true; readonly state: null }
  | { readonly ok: false; readonly state: FeatureState };

/**
 * Ask one entitlement question through the capability port.
 *
 * Reads through the same `invoke()` path every other capability surface uses, so the retry,
 * offline and problem-to-state behaviour is inherited rather than re-decided here. Until the
 * gateway exposes `entitlements.decide` this operation name is a single constant in this file;
 * one edit moves the whole surface when the route lands.
 */
export async function checkCapability(
  port: CapabilityPort,
  check: CapabilityCheck,
): Promise<CanResult> {
  const { invoke } = await import('../capability.js');
  const result = await invoke<{ entitled: boolean }>(port, {
    operation: 'entitlements.decide',
    body: {
      capability_id: check.capability_id,
      ...(check.product_id !== undefined ? { product_id: check.product_id } : {}),
    },
  });
  if (result.ok) {
    return result.value.entitled
      ? { ok: true, state: null }
      : { ok: false, state: { state: 'entitlement_locked', capability_id: check.capability_id } };
  }
  return { ok: false, state: result.state };
}

/**
 * The catalogue key for the reason a control is disabled, or null when the control may run.
 *
 * Blocked states are normalised through `@ottili/foundation-core/blocked-state-safety` before
 * display, so the raw capability id in an `entitlement_locked` state never reaches a person.
 * This function returns the state; the rendering layer owns the normalisation.
 */
export function disabledReason(state: FeatureState): string | null {
  switch (state.state) {
    case 'permission_denied':
    case 'entitlement_locked':
    case 'approval_pending':
    case 'read_only':
      return blockedReasonKey(state.state);
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// 6. Actions: what a person can do from a blocked state
// ---------------------------------------------------------------------------

/** The stable action catalogue key for a blocked state, or null when there is no action. */
export function actionKeyForState(state: FeatureState): CapabilityCatalogueKey | null {
  return actionKeyForStateName(state.state);
}

/** Whether a state is one in which the control is disabled and must show a reason. */
export function isBlockingState(state: FeatureState): boolean {
  return disabledReason(state) !== null;
}

/** The stable reason a capability is unavailable, for the upgrade prompt. */
export interface UpgradeEligibility {
  readonly capability_id: string;
  readonly product_id?: string;
  readonly available: boolean;
  readonly reason_key: CapabilityCatalogueKey;
  readonly cta_key: CapabilityCatalogueKey;
  readonly later_key: CapabilityCatalogueKey;
  readonly plans: readonly { readonly plan_id: string; readonly display_key: CapabilityCatalogueKey }[];
}

/**
 * Ask the entitlements service which plans carry a capability, so the upgrade prompt can list
 * them rather than guessing. Until the marketplace exposes `entitlements.plans_for_capability`
 * this is a single constant here; one edit moves the whole surface when the route lands.
 */
export async function upgradeEligibility(
  port: CapabilityPort,
  input: { readonly capability_id: string; readonly product_id?: string },
): Promise<UpgradeEligibility> {
  const { invoke } = await import('../capability.js');
  const result = await invoke<UpgradeEligibility>(port, {
    operation: 'entitlements.plans_for_capability',
    body: {
      capability_id: input.capability_id,
      ...(input.product_id !== undefined ? { product_id: input.product_id } : {}),
    },
  });
  if (result.ok) return result.value;
  return Object.freeze({
    capability_id: input.capability_id,
    ...(input.product_id !== undefined ? { product_id: input.product_id } : {}),
    available: false,
    reason_key: 'foundation.capability.upgrade.not_available',
    cta_key: 'foundation.capability.upgrade.cta',
    later_key: 'foundation.capability.upgrade.later',
    plans: Object.freeze([]),
  });
}

/** The request a request-access flow submits. */
export interface RequestAccessInput {
  readonly capability_id: string;
  readonly product_id?: string;
  readonly reason?: string;
}

/** The outcome of a request-access submission. */
export interface RequestAccessResult {
  readonly request_id: string;
  readonly state: 'pending' | 'granted' | 'denied';
  readonly decided_at: string | null;
}

/** Submit an audited entitlement request through the approvals surface. */
export async function requestAccess(
  port: CapabilityPort,
  input: RequestAccessInput,
): Promise<CapabilityResult<RequestAccessResult>> {
  const { invoke } = await import('../capability.js');
  return invoke<RequestAccessResult>(port, {
    operation: 'approvals.request_entitlement',
    body: {
      capability_id: input.capability_id,
      ...(input.product_id !== undefined ? { product_id: input.product_id } : {}),
      ...(input.reason !== undefined ? { reason: input.reason } : {}),
    },
    idempotencyKey: `req:${input.capability_id}:${input.product_id ?? 'all'}`,
  });
}

/** The catalogue key for the state a request-access flow is in. */
export function requestAccessStateKey(
  state: RequestAccessResult['state'],
): CapabilityCatalogueKey {
  switch (state) {
    case 'granted':
      return 'foundation.capability.request_access.success';
    case 'denied':
      return 'foundation.capability.request_access.error';
    default:
      return 'foundation.capability.request_access.pending';
  }
}
