// @ottili/foundation-capabilities — module "./capabilities/view-model"
//
// The decision half of the capability-aware surface: what the control is, what it says and
// what it offers, derived from the state and the meter without touching the DOM.
//
// The split is deliberate. A decision that can only be made by a browser cannot be tested
// without a browser, so the decisions live here and the renderer draws what they say.

import type { CapabilityCatalogueKey, CapabilityComponentState, ComponentStateEntry } from './contracts.js';
import { CAPABILITY_STATES, DISABLED_STATES } from './contracts.js';
import type { UpgradeEligibility } from './can.js';
import type { MeterState, UsageMeter } from './meters.js';
import { meterAggregateState, meterFill, meterWarningKey } from './meters.js';
import { actionKeyForStateName, blockedReasonKey } from './states.js';

/** Resolves a catalogue key to the text of the active locale. */
export type CapabilityTranslate = (
  key: CapabilityCatalogueKey,
  values?: Readonly<Record<string, string | number>>,
) => string;

/** What the view is asked to draw. */
export interface CapabilityViewInput {
  /** The capability the control belongs to. Never rendered as text. */
  readonly capability_id: string;
  /** The state the control is in. */
  readonly state: CapabilityComponentState;
  /** The product's own label for the control. The product owns its words. */
  readonly label: string;
  /** The usage meter of the capability, when there is one. */
  readonly meter?: UsageMeter;
  /** The upgrade prompt of the capability, when there is one. */
  readonly upgrade?: UpgradeEligibility;
  /** Whether the control is selected. */
  readonly selected?: boolean;
  /** Whether the control holds an invalid value. */
  readonly invalid?: boolean;
  /** Whether the control is busy for a reason of its own. */
  readonly busy?: boolean;
}

/** One dimension of a meter, as the view draws it. */
export interface CapabilityMeterDimensionModel {
  readonly key: string;
  readonly display_key: CapabilityCatalogueKey;
  readonly percent: number;
  readonly used: number;
  readonly limit: number | null;
}

/** The usage meter, as the view draws it. */
export interface CapabilityMeterModel {
  readonly capability_id: string;
  readonly state: MeterState;
  readonly percent: number;
  readonly used: number;
  readonly limit: number | null;
  readonly warning_key: CapabilityCatalogueKey | null;
  readonly dimensions: readonly CapabilityMeterDimensionModel[];
}

/** The upgrade prompt, as the view draws it. */
export interface CapabilityUpgradeModel {
  readonly available: boolean;
  readonly title_key: CapabilityCatalogueKey;
  readonly body_key: CapabilityCatalogueKey;
  readonly cta_key: CapabilityCatalogueKey;
  readonly later_key: CapabilityCatalogueKey;
  readonly plans: readonly { readonly plan_id: string; readonly display_key: CapabilityCatalogueKey }[];
}

/** Everything the view decided, before a single node is created. */
export interface CapabilityViewModel {
  readonly state: CapabilityComponentState;
  readonly disabled: boolean;
  readonly busy: boolean;
  readonly invalid: boolean;
  readonly selected: boolean;
  readonly reason_key: CapabilityCatalogueKey | null;
  readonly action_key: CapabilityCatalogueKey | null;
  readonly status_key: CapabilityCatalogueKey | null;
  readonly meter: CapabilityMeterModel | null;
  readonly upgrade: CapabilityUpgradeModel | null;
}

/** The action a person triggered on a capability-aware control. */
export interface CapabilityViewAction {
  readonly kind: 'request_access' | 'retry' | 'reconnect' | 'view_entitlement';
  readonly key: CapabilityCatalogueKey;
  readonly capability_id: string;
}

/** The contract entry of a state, or undefined when the state is not in the contract. */
export function stateEntry(state: CapabilityComponentState): ComponentStateEntry | undefined {
  return CAPABILITY_STATES.find((entry) => entry.state === state);
}

function meterModel(meter: UsageMeter): CapabilityMeterModel {
  const dimensions = meter.dimensions.map((dimension) => ({
    key: dimension.key,
    display_key: dimension.display_key,
    percent: meterFill(dimension),
    used: dimension.used,
    limit: dimension.limit,
  }));
  const state = meterAggregateState(meter);
  const first = dimensions[0];
  return Object.freeze({
    capability_id: meter.capability_id,
    state,
    percent: first?.percent ?? 0,
    used: first?.used ?? 0,
    limit: first?.limit ?? null,
    warning_key: meterWarningKey(state),
    dimensions: Object.freeze(dimensions),
  });
}

function upgradeModel(upgrade: UpgradeEligibility): CapabilityUpgradeModel {
  return Object.freeze({
    available: upgrade.available,
    title_key: 'foundation.capability.upgrade.title',
    body_key: upgrade.reason_key,
    cta_key: upgrade.cta_key,
    later_key: upgrade.later_key,
    plans: upgrade.plans,
  });
}

function statusKeyFor(state: CapabilityComponentState): CapabilityCatalogueKey | null {
  switch (state) {
    case 'no_data':
      return 'foundation.capability.chart.no_data';
    case 'request_access_pending':
      return 'foundation.capability.request_access.pending';
    case 'request_access_success':
      return 'foundation.capability.request_access.success';
    default:
      return null;
  }
}

/**
 * Derive the whole view from the state, without touching the DOM.
 *
 * The renderer is a pure function of its input on purpose: a decision that cannot be tested
 * without a browser is a decision nobody will test.
 */
export function capabilityViewModel(input: CapabilityViewInput): CapabilityViewModel {
  const disabled = DISABLED_STATES.includes(input.state);
  const reason_key = blockedReasonKey(input.state);
  const meter = input.meter ? meterModel(input.meter) : null;
  const status_key = reason_key ?? (meter ? meter.warning_key : null) ?? statusKeyFor(input.state);
  return Object.freeze({
    state: input.state,
    disabled,
    busy: input.busy === true || input.state === 'loading',
    invalid: input.invalid === true,
    selected: input.selected === true,
    reason_key,
    action_key: actionKeyForStateName(input.state),
    status_key,
    meter,
    upgrade: input.upgrade ? upgradeModel(input.upgrade) : null,
  });
}
