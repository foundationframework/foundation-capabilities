// @ottili/foundation-capabilities — module "./capabilities/states"
//
// The two tables the capability surface answers its two questions with:
//
//   BLOCKED_REASON_KEYS   — why is this control disabled?        (a catalogue key)
//   CAPABILITY_ACTION_KEYS — what can a person do about that?    (a catalogue key)
//
// They live here and not in the decision module and not in the renderer, because the web
// renderer, the terminal renderer and the measurement harness must answer the same question
// the same way. A renderer that decides for itself is a second authority, and the blueprint
// (ch. 12) allows exactly one.
//
// Every value is a catalogue key, never a sentence. A raw capability id, a plan name or a
// permission name must never reach a person, so the table carries the pointer to the text and
// the i18n layer resolves it in the active locale.

import type { FeatureStateName } from '@ottili/foundation-contracts/renderer';
import type { CapabilityCatalogueKey, CapabilityComponentState } from './contracts.js';

/** Every state name the surface knows: the component states plus the transport states. */
export type CapabilityStateName = CapabilityComponentState | FeatureStateName;

/**
 * The reason a control is disabled, per state.
 *
 * A state that is not in the table does not block the control: it is ready, loading, busy or
 * it carries its own reason (a meter warning, an upgrade hint) that the renderer reads from
 * the meter and the upgrade prompt.
 */
export const BLOCKED_REASON_KEYS: Readonly<
  Partial<Record<CapabilityStateName, CapabilityCatalogueKey>>
> = Object.freeze({
  permission_denied: 'foundation.blocked.permission_denied',
  entitlement_locked: 'foundation.blocked.entitlement_locked',
  approval_pending: 'foundation.blocked.approval_pending',
  read_only: 'foundation.blocked.read_only',
  rate_limited: 'foundation.blocked.rate_limited',
  maintenance: 'foundation.blocked.maintenance',
  degraded: 'foundation.blocked.degraded',
  offline: 'foundation.blocked.offline',
  failed: 'foundation.blocked.failed',
  at_limit: 'foundation.capability.warning.at_limit',
  over_limit: 'foundation.capability.warning.over_limit',
  near_limit: 'foundation.capability.warning.near_limit',
  flag_disabled: 'foundation.capability.flag.disabled',
  request_access_error: 'foundation.capability.request_access.error',
  upgrade_unavailable: 'foundation.capability.upgrade.not_available',
});

/**
 * The action a person can take from a blocked state, per state.
 *
 * `request_access` asks for the entitlement, `retry` repeats a failed call, `reconnect`
 * restores the connection and `view_entitlement` shows the plan. A state without an entry
 * offers no action: an offer that cannot be honoured is worse than no offer.
 */
export const CAPABILITY_ACTION_KEYS: Readonly<
  Partial<Record<CapabilityStateName, CapabilityCatalogueKey>>
> = Object.freeze({
  permission_denied: 'foundation.action.request_access',
  entitlement_locked: 'foundation.action.request_access',
  approval_pending: 'foundation.action.request_access',
  rate_limited: 'foundation.action.retry',
  offline: 'foundation.action.reconnect',
  failed: 'foundation.action.retry',
  degraded: 'foundation.action.retry',
  read_only: 'foundation.action.view_entitlement',
});

/** The catalogue key that explains a blocked state, or null when the state does not block. */
export function blockedReasonKey(state: CapabilityStateName): CapabilityCatalogueKey | null {
  return BLOCKED_REASON_KEYS[state] ?? null;
}

/** The catalogue key of the action a blocked state offers, or null when it offers none. */
export function actionKeyForStateName(state: CapabilityStateName): CapabilityCatalogueKey | null {
  return CAPABILITY_ACTION_KEYS[state] ?? null;
}
