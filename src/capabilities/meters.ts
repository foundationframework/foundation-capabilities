// @ottili/foundation-capabilities — subpath "./capabilities/meters"
//
// Usage meters, limit states and quota warnings.
//
// Framework-free on purpose. The arithmetic and the state transitions live here so the web
// renderer, the terminal renderer and the test harness all read one implementation; a binding is
// a thin wrapper that drags no framework in here. Money is integer minor units and quantities
// are integer milli-units (see `@ottili/foundation-contracts`); this module never divides by a
// floating-point quantity, it works on the raw integers and only formats for display.

import type { CapabilityCatalogueKey } from './contracts.js';

/** One dimension of a usage meter, as the entitlements service reports it. */
export interface MeterDimension {
  readonly key: string;
  readonly display_key: CapabilityCatalogueKey;
  readonly used: number;
  readonly limit: number | null;
  /** Integer milli-units when the dimension is a quantity; integer minor units when money. */
  readonly unit: 'milli' | 'minor';
}

/** The state a meter presents, derived from used/limit alone. */
export type MeterState =
  | 'unlimited'
  | 'ok'
  | 'near_limit'
  | 'at_limit'
  | 'over_limit';

/** The threshold below which a meter warns. 10% of the headroom, matching the contract. */
export const NEAR_LIMIT_FRACTION = 0.1;

/**
 * Derive the meter state from a used/limit pair.
 *
 * `null` limit means the dimension is unlimited and the state is `unlimited`; the renderer then
 * shows the "unlimited" key rather than a bar. A limit of zero with a non-zero usage is
 * `over_limit`, not `at_limit`, because "at the limit" implies the boundary was reachable.
 */
export function meterState(dimension: MeterDimension): MeterState {
  if (dimension.limit === null) return 'unlimited';
  if (dimension.limit <= 0) return dimension.used > 0 ? 'over_limit' : 'at_limit';
  if (dimension.used >= dimension.limit) return 'over_limit';
  if (dimension.used === dimension.limit) return 'at_limit';
  const headroom = dimension.limit - dimension.used;
  if (headroom <= dimension.limit * NEAR_LIMIT_FRACTION) return 'near_limit';
  return 'ok';
}

/** The catalogue key for the state, or null when the meter needs no warning text. */
export function meterWarningKey(state: MeterState): CapabilityCatalogueKey | null {
  switch (state) {
    case 'near_limit':
      return 'foundation.capability.warning.near_limit';
    case 'at_limit':
      return 'foundation.capability.warning.at_limit';
    case 'over_limit':
      return 'foundation.capability.warning.over_limit';
    default:
      return null;
  }
}

/** Percentage of the bar filled, clamped to [0, 100], safe for unlimited dimensions. */
export function meterFill(dimension: MeterDimension): number {
  if (dimension.limit === null || dimension.limit <= 0) return 0;
  const ratio = dimension.used / dimension.limit;
  if (ratio <= 0) return 0;
  if (ratio >= 1) return 100;
  return Math.round(ratio * 100);
}

/** Human-readable remaining, formatted by the i18n layer. Returns the raw integer here. */
export function meterRemaining(dimension: MeterDimension): number | null {
  if (dimension.limit === null) return null;
  return Math.max(0, dimension.limit - dimension.used);
}

/** The action a person can take from a meter in a given state. */
export type MeterAction =
  | { readonly kind: 'none' }
  | { readonly kind: 'upgrade'; readonly capability_id: string }
  | { readonly kind: 'request_access'; readonly capability_id: string };

/** What a meter offers, derived from its state and the capability it belongs to. */
export function meterAction(
  state: MeterState,
  capabilityId: string,
): MeterAction {
  switch (state) {
    case 'over_limit':
    case 'at_limit':
      return Object.freeze({ kind: 'upgrade' as const, capability_id: capabilityId });
    case 'near_limit':
      return Object.freeze({ kind: 'none' as const });
    default:
      return Object.freeze({ kind: 'none' as const });
  }
}

/** A complete usage meter, as surfaced by the entitlements service. */
export interface UsageMeter {
  readonly capability_id: string;
  readonly product_id?: string;
  readonly dimensions: readonly MeterDimension[];
  readonly policy_version: string;
  readonly evaluated_at: string;
}

/** The aggregate state of a meter across all its dimensions. */
export function meterAggregateState(meter: UsageMeter): MeterState {
  let worst: MeterState = 'ok';
  const rank: Record<MeterState, number> = {
    unlimited: 0,
    ok: 1,
    near_limit: 2,
    at_limit: 3,
    over_limit: 4,
  };
  for (const dimension of meter.dimensions) {
    const s = meterState(dimension);
    if (rank[s] > rank[worst]) worst = s;
  }
  return worst;
}
