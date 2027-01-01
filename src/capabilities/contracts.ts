// @ottili/foundation-capabilities — subpath "./capabilities/contracts"
//
// Machine-readable twin of docs/capabilities/CONTRACT.md.
//
// Every entry in that document has a matching exported interface here. Where the two disagree
// the TypeScript types win for compilation and the document wins for human review; a drift
// between them is a defect in this job, caught by the contract-consistency test.
//
// These types are the public API the React/DOM bindings (owned by `@ottili/foundation-react`)
// implement against. They are framework-free on purpose: the decision logic and the contract
// live here so the web renderer, the terminal renderer and the test harness all read one
// implementation, and a binding is a thin wrapper that drags no framework in here.

import type { FeatureState } from '@ottili/foundation-contracts/renderer';
import type { CapabilityPort } from '../capability.js';

// ---------------------------------------------------------------------------
// 1. Catalogue keys
// ---------------------------------------------------------------------------

/** Every string this job renders must resolve to one of these keys. */
export type CapabilityCatalogueKey =
  | 'foundation.blocked.permission_denied'
  | 'foundation.blocked.entitlement_locked'
  | 'foundation.blocked.approval_pending'
  | 'foundation.blocked.read_only'
  | 'foundation.blocked.rate_limited'
  | 'foundation.blocked.maintenance'
  | 'foundation.blocked.degraded'
  | 'foundation.blocked.offline'
  | 'foundation.blocked.failed'
  | 'foundation.action.request_access'
  | 'foundation.action.retry'
  | 'foundation.action.view_entitlement'
  | 'foundation.action.reconnect'
  | 'foundation.action.close'
  | 'foundation.capability.meter.used'
  | 'foundation.capability.meter.limit'
  | 'foundation.capability.meter.remaining'
  | 'foundation.capability.meter.unlimited'
  | 'foundation.capability.upgrade.title'
  | 'foundation.capability.upgrade.body'
  | 'foundation.capability.upgrade.cta'
  | 'foundation.capability.upgrade.later'
  | 'foundation.capability.upgrade.not_available'
  | 'foundation.capability.warning.near_limit'
  | 'foundation.capability.warning.at_limit'
  | 'foundation.capability.warning.over_limit'
  | 'foundation.capability.request_access.title'
  | 'foundation.capability.request_access.body'
  | 'foundation.capability.request_access.cta'
  | 'foundation.capability.request_access.success'
  | 'foundation.capability.request_access.error'
  | 'foundation.capability.request_access.pending'
  | 'foundation.capability.flag.enabled'
  | 'foundation.capability.flag.disabled'
  | 'foundation.capability.chart.no_data';

/** The complete, ordered key set. The pseudo-locale test asserts exact equality. */
export const CAPABILITY_CATALOGUE_KEYS: readonly CapabilityCatalogueKey[] = Object.freeze([
  'foundation.blocked.permission_denied',
  'foundation.blocked.entitlement_locked',
  'foundation.blocked.approval_pending',
  'foundation.blocked.read_only',
  'foundation.blocked.rate_limited',
  'foundation.blocked.maintenance',
  'foundation.blocked.degraded',
  'foundation.blocked.offline',
  'foundation.blocked.failed',
  'foundation.action.request_access',
  'foundation.action.retry',
  'foundation.action.view_entitlement',
  'foundation.action.reconnect',
  'foundation.action.close',
  'foundation.capability.meter.used',
  'foundation.capability.meter.limit',
  'foundation.capability.meter.remaining',
  'foundation.capability.meter.unlimited',
  'foundation.capability.upgrade.title',
  'foundation.capability.upgrade.body',
  'foundation.capability.upgrade.cta',
  'foundation.capability.upgrade.later',
  'foundation.capability.upgrade.not_available',
  'foundation.capability.warning.near_limit',
  'foundation.capability.warning.at_limit',
  'foundation.capability.warning.over_limit',
  'foundation.capability.request_access.title',
  'foundation.capability.request_access.body',
  'foundation.capability.request_access.cta',
  'foundation.capability.request_access.success',
  'foundation.capability.request_access.error',
  'foundation.capability.request_access.pending',
  'foundation.capability.flag.enabled',
  'foundation.capability.flag.disabled',
  'foundation.capability.chart.no_data',
]);

// ---------------------------------------------------------------------------
// 2. Rendering states
// ---------------------------------------------------------------------------

/** The states a capability-aware control may present to the person. */
export type CapabilityComponentState =
  | 'ready'
  | 'loading'
  | 'entitlement_locked'
  | 'permission_denied'
  | 'approval_pending'
  | 'rate_limited'
  | 'maintenance'
  | 'degraded'
  | 'offline'
  | 'failed'
  | 'read_only'
  | 'conflict'
  | 'near_limit'
  | 'at_limit'
  | 'over_limit'
  | 'flag_enabled'
  | 'flag_disabled'
  | 'request_access_pending'
  | 'request_access_success'
  | 'request_access_error'
  | 'upgrade_available'
  | 'upgrade_unavailable'
  | 'no_data';

/** States in which a control is disabled and MUST carry a reason. */
export const BLOCKING_STATES: readonly CapabilityComponentState[] = Object.freeze([
  'entitlement_locked',
  'permission_denied',
  'approval_pending',
  'read_only',
  'rate_limited',
  'maintenance',
  'degraded',
  'offline',
  'failed',
  'at_limit',
  'over_limit',
  'flag_disabled',
  'request_access_error',
  'upgrade_unavailable',
]);

/** States in which the control may still be keyboard-focusable (disabled-with-reason). */
export const DISABLED_STATES: readonly CapabilityComponentState[] = Object.freeze([
  ...BLOCKING_STATES,
]);

// ---------------------------------------------------------------------------
// 3. Design tokens
// ---------------------------------------------------------------------------

export type { TokenConsumption } from './tokens.js';
export { CAPABILITY_TOKENS } from './tokens.js';

/** Minimum interactive target in physical pixels; WCAG 2.2 AA. */
export const MIN_TARGET_PX = 24;

// ---------------------------------------------------------------------------
// 4. Keyboard maps
// ---------------------------------------------------------------------------

/** One key in a component's keyboard map. */
export interface KeyboardMapEntry {
  readonly key: string;
  readonly when: CapabilityComponentState | 'always';
  readonly action: string;
  readonly announces: boolean;
}

/** The complete keyboard map for one component. */
export interface KeyboardMap {
  readonly component: string;
  readonly entries: readonly KeyboardMapEntry[];
  /** Every key that must be reachable without a pointer. */
  readonly coversAllInteractiveControls: true;
}

// ---------------------------------------------------------------------------
// 5. Component contracts
// ---------------------------------------------------------------------------

/** One action a component may offer; `label` and `tooltip` are catalogue keys, never raw text. */
export interface ComponentAction {
  readonly id: string;
  readonly label: CapabilityCatalogueKey;
  readonly tooltip?: CapabilityCatalogueKey;
  readonly variant?: 'primary' | 'secondary' | 'danger';
  readonly keyboard?: string;
}

/** One slot a component exposes for composition. */
export interface ComponentSlot {
  readonly name: string;
  readonly required: boolean;
  readonly description: string;
}

/** One ref a component exposes to its parent. */
export interface ComponentRef {
  readonly name: string;
  readonly type: string;
  readonly description: string;
}

/** One public prop with its contract. */
export interface ComponentProp {
  readonly name: string;
  readonly type: string;
  readonly required: boolean;
  readonly default?: string;
  readonly description: string;
}

/** One state the component renders, with the roles/aria it uses in that state. */
export interface ComponentStateEntry {
  readonly state: CapabilityComponentState;
  readonly role: string;
  readonly aria: readonly string[];
  readonly description: string;
}

/** The complete contract for one component, hook or utility. */
export interface ComponentContract {
  readonly name: string;
  readonly version: string;
  readonly summary: string;
  readonly props: readonly ComponentProp[];
  readonly controlled: boolean;
  readonly uncontrolled: boolean;
  readonly events: readonly { readonly name: string; readonly payload: string; readonly description: string }[];
  readonly slots: readonly ComponentSlot[];
  readonly refs: readonly ComponentRef[];
  readonly polymorphism: readonly string[];
  readonly states: readonly ComponentStateEntry[];
  readonly tokens: readonly string[];
  readonly a11y: {
    readonly keyboard: KeyboardMap;
    readonly focusOrder: readonly string[];
    readonly focusRestoration: string;
    readonly liveRegions: readonly string[];
    readonly minTargetPx: number;
    readonly forcedColour: string;
    readonly reducedMotion: string;
    readonly logicalCss: string;
  };
  readonly i18n: { readonly keys: readonly CapabilityCatalogueKey[]; readonly localeFormatting: string };
  readonly versioning: { readonly public: readonly string[]; readonly internal: readonly string[]; readonly breakingChannel: string };
}

const STATES_READY: ComponentStateEntry = {
  state: 'ready',
  role: 'button',
  aria: ['aria-expanded="false"', 'aria-haspopup="dialog"'],
  description: 'The control is entitled and may be activated.',
};

const STATES_LOADING: ComponentStateEntry = {
  state: 'loading',
  role: 'status',
  aria: ['aria-busy="true"', 'aria-live="polite"'],
  description: 'The entitlement check is in flight; the control is inert and announces itself.',
};

const STATES_LOCKED: ComponentStateEntry = {
  state: 'entitlement_locked',
  role: 'button',
  aria: ['aria-disabled="true"', 'aria-describedby="cap-disabled-reason"'],
  description: 'The control is disabled and carries a reason pointing at the catalogue key.',
};

const STATES_DENIED: ComponentStateEntry = {
  state: 'permission_denied',
  role: 'button',
  aria: ['aria-disabled="true"', 'aria-describedby="cap-disabled-reason"'],
  description: 'The actor lacks the permission; the control is disabled with reason.',
};

const STATES_APPROVAL: ComponentStateEntry = {
  state: 'approval_pending',
  role: 'button',
  aria: ['aria-disabled="true"', 'aria-describedby="cap-disabled-reason"'],
  description: 'An approval is outstanding; the control shows the approval id.',
};

const STATES_READ_ONLY: ComponentStateEntry = {
  state: 'read_only',
  role: 'button',
  aria: ['aria-disabled="true"', 'aria-describedby="cap-disabled-reason"'],
  description: 'The capability is available but not writable.',
};

const STATES_RATE: ComponentStateEntry = {
  state: 'rate_limited',
  role: 'button',
  aria: ['aria-disabled="true"', 'aria-describedby="cap-disabled-reason"'],
  description: 'Rate limited; the control shows the retry-after duration.',
};

const STATES_MAINT: ComponentStateEntry = {
  state: 'maintenance',
  role: 'status',
  aria: ['aria-disabled="true"', 'aria-live="polite"'],
  description: 'The capability is under maintenance.',
};

const STATES_DEGRADED: ComponentStateEntry = {
  state: 'degraded',
  role: 'button',
  aria: ['aria-disabled="true"', 'aria-describedby="cap-disabled-reason"'],
  description: 'A dependency is degraded; the control is disabled with reason.',
};

const STATES_OFFLINE: ComponentStateEntry = {
  state: 'offline',
  role: 'button',
  aria: ['aria-disabled="true"', 'aria-describedby="cap-disabled-reason"'],
  description: 'The client is offline; the control is disabled with a reconnect action.',
};

const STATES_FAILED: ComponentStateEntry = {
  state: 'failed',
  role: 'button',
  aria: ['aria-disabled="true"', 'aria-describedby="cap-disabled-reason"'],
  description: 'The capability call failed; the control is disabled with a retry action.',
};

const STATES_CONFLICT: ComponentStateEntry = {
  state: 'conflict',
  role: 'button',
  aria: ['aria-describedby="cap-disabled-reason"'],
  description: 'A revision conflict; the control shows the expected and actual revisions.',
};

const STATES_NEAR: ComponentStateEntry = {
  state: 'near_limit',
  role: 'status',
  aria: ['aria-live="polite"'],
  description: 'The usage meter is within 10% of its limit; a warning is announced.',
};

const STATES_AT: ComponentStateEntry = {
  state: 'at_limit',
  role: 'status',
  aria: ['aria-disabled="true"', 'aria-describedby="cap-disabled-reason"', 'aria-live="polite"'],
  description: 'The usage meter is at its limit; the control is disabled with reason.',
};

const STATES_OVER: ComponentStateEntry = {
  state: 'over_limit',
  role: 'status',
  aria: ['aria-disabled="true"', 'aria-describedby="cap-disabled-reason"', 'aria-live="polite"'],
  description: 'The usage meter is over its limit; the control is disabled with reason.',
};

const STATES_FLAG_ON: ComponentStateEntry = {
  state: 'flag_enabled',
  role: 'switch',
  aria: ['aria-checked="true"'],
  description: 'A feature flag is enabled.',
};

const STATES_FLAG_OFF: ComponentStateEntry = {
  state: 'flag_disabled',
  role: 'switch',
  aria: ['aria-checked="false"', 'aria-disabled="true"', 'aria-describedby="cap-disabled-reason"'],
  description: 'A feature flag is disabled; the toggle is disabled with reason.',
};

const STATES_REQ_PENDING: ComponentStateEntry = {
  state: 'request_access_pending',
  role: 'status',
  aria: ['aria-live="polite"'],
  description: 'An access request is pending; the form is read-only.',
};

const STATES_REQ_SUCCESS: ComponentStateEntry = {
  state: 'request_access_success',
  role: 'status',
  aria: ['aria-live="polite"'],
  description: 'The access request was submitted.',
};

const STATES_REQ_ERROR: ComponentStateEntry = {
  state: 'request_access_error',
  role: 'alert',
  aria: ['aria-disabled="true"', 'aria-describedby="cap-disabled-reason"', 'aria-live="assertive"'],
  description: 'The access request failed; a retry action is offered.',
};

const STATES_UPGRADE: ComponentStateEntry = {
  state: 'upgrade_available',
  role: 'dialog',
  aria: ['aria-modal="true"', 'aria-labelledby="cap-upgrade-title"'],
  description: 'An upgrade prompt is open; focus is trapped inside.',
};

const STATES_UPGRADE_UNAVAIL: ComponentStateEntry = {
  state: 'upgrade_unavailable',
  role: 'alert',
  aria: ['aria-disabled="true"', 'aria-describedby="cap-disabled-reason"', 'aria-live="polite"'],
  description: 'No plan offers the capability; the control is disabled with reason.',
};

const STATES_NO_DATA: ComponentStateEntry = {
  state: 'no_data',
  role: 'status',
  aria: ['aria-live="polite"'],
  description: 'There is no data to render.',
};

export const CAPABILITY_STATES: readonly ComponentStateEntry[] = Object.freeze([
  STATES_READY,
  STATES_LOADING,
  STATES_LOCKED,
  STATES_DENIED,
  STATES_APPROVAL,
  STATES_READ_ONLY,
  STATES_RATE,
  STATES_MAINT,
  STATES_DEGRADED,
  STATES_OFFLINE,
  STATES_FAILED,
  STATES_CONFLICT,
  STATES_NEAR,
  STATES_AT,
  STATES_OVER,
  STATES_FLAG_ON,
  STATES_FLAG_OFF,
  STATES_REQ_PENDING,
  STATES_REQ_SUCCESS,
  STATES_REQ_ERROR,
  STATES_UPGRADE,
  STATES_UPGRADE_UNAVAIL,
  STATES_NO_DATA,
]);
